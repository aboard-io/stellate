#!/usr/bin/env python3.12
"""
Objective speech synthesis benchmark & acoustic phonetic probe for Stellate 88.
Uses cached offline faster-whisper (small) from the local uv/HuggingFace caches
to measure WER and per-phoneme confusions, plus pure-DFT acoustic probes on
single CVC words (burst centroids, nasal notches, fricative centroids, CV loci,
diphthong EY trajectory, soprano formant separation, click/step rate).
"""
import argparse
import glob
import math
import os
import re
import struct
import subprocess
import sys
import tempfile
import wave
from collections import Counter, defaultdict

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
S88VS = os.path.join(ROOT, "build", "s88voicesung")


def _setup_whisper_path():
    cache = os.path.expanduser("~/.cache/uv/archive-v0")
    if os.path.isdir(cache):
        dirs = [
            d for d in sorted(glob.glob(os.path.join(cache, "*")))
            if os.path.isdir(d) and not glob.glob(os.path.join(d, "**", "*cpython-313*"), recursive=True)
        ]
        sys.path = dirs + sys.path


def load_whisper(model_name="small"):
    _setup_whisper_path()
    from faster_whisper import WhisperModel
    hub = os.path.expanduser(f"~/.cache/huggingface/hub/models--Systran--faster-whisper-{model_name}/snapshots")
    snaps = sorted(os.listdir(hub))
    return WhisperModel(os.path.join(hub, snaps[-1]), device="cpu", compute_type="int8", local_files_only=True)


def norm_words(text):
    text = text.lower()
    text = re.sub(r"[^a-z0-9'\s]", " ", text)
    return [w for w in text.split() if w]


def edit_ops(ref, hyp):
    """Return (dist, ops) where ops are ('ok'|'sub'|'del'|'ins', r_word, h_word)."""
    n, m = len(ref), len(hyp)
    dp = [[0] * (m + 1) for _ in range(n + 1)]
    bt = [[None] * (m + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        dp[i][0] = i
        bt[i][0] = ("del", ref[i - 1], "")
    for j in range(1, m + 1):
        dp[0][j] = j
        bt[0][j] = ("ins", "", hyp[j - 1])
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            if ref[i - 1] == hyp[j - 1]:
                dp[i][j] = dp[i - 1][j - 1]
                bt[i][j] = ("ok", ref[i - 1], hyp[j - 1])
            else:
                choices = [
                    (dp[i - 1][j - 1] + 1, ("sub", ref[i - 1], hyp[j - 1])),
                    (dp[i - 1][j] + 1, ("del", ref[i - 1], "")),
                    (dp[i][j - 1] + 1, ("ins", "", hyp[j - 1])),
                ]
                dp[i][j], bt[i][j] = min(choices, key=lambda x: x[0])
    ops = []
    i, j = n, m
    while i > 0 or j > 0:
        op = bt[i][j]
        ops.append(op)
        if op[0] in ("ok", "sub"):
            i -= 1
            j -= 1
        elif op[0] == "del":
            i -= 1
        else:
            j -= 1
    ops.reverse()
    return dp[n][m], ops


def pron_map(words):
    uniq = sorted(set(words))
    if not uniq:
        return {}
    out = subprocess.check_output([S88VS, "pron"], input="\n".join(uniq) + "\n", text=True)
    pm = {}
    for line in out.splitlines():
        parts = line.strip().split()
        if parts:
            pm[parts[0]] = [re.sub(r"[0-2]$", "", p) for p in parts[1:]]
    return pm


def read_wav_mono(path):
    with wave.open(path, "rb") as w:
        sr = w.getframerate()
        nc = w.getnchannels()
        nf = w.getnframes()
        raw = w.readframes(nf)
    samps = struct.unpack(f"<{nf * nc}h", raw)
    if nc == 1:
        x = [v / 32768.0 for v in samps]
    else:
        x = [(samps[i * nc] + samps[i * nc + 1]) * 0.5 / 32768.0 for i in range(nf)]
    return x, sr


def band_energy(x, sr, start_s, dur_s, lo_hz, hi_hz):
    i0 = max(0, int(start_s * sr))
    n = min(len(x) - i0, int(dur_s * sr))
    if n < 32:
        return 0.0
    # Direct DFT on decimated/windowed chunk (fast enough for short probe frames)
    step = 1 if n <= 512 else max(1, n // 512)
    xs = x[i0:i0 + n:step]
    sre = sr / step
    m = len(xs)
    win = [xs[i] * (0.5 - 0.5 * math.cos(2 * math.pi * i / max(1, m - 1))) for i in range(m)]
    k0 = max(1, int(lo_hz * m / sre))
    k1 = min(m // 2, int(hi_hz * m / sre))
    tot = 0.0
    for k in range(k0, k1 + 1):
        w = 2 * math.pi * k / m
        cr = 0.0
        ci = 0.0
        for i, v in enumerate(win):
            ang = w * i
            cr += v * math.cos(ang)
            ci -= v * math.sin(ang)
        tot += cr * cr + ci * ci
    return tot


def spectral_centroid(x, sr, start_s, dur_s, lo_hz=200, hi_hz=9000):
    i0 = max(0, int(start_s * sr))
    n = min(len(x) - i0, int(dur_s * sr))
    if n < 64:
        return 0.0
    # Use 512-sample frame centered
    mid = i0 + n // 2
    m = 512
    a = max(0, mid - m // 2)
    chunk = x[a:a + m]
    if len(chunk) < m:
        chunk = chunk + [0.0] * (m - len(chunk))
    # Decimate by 2 if sr==48000 for faster DFT up to 12 kHz
    if sr == 48000:
        chunk = chunk[::2]
        sre = 24000
    else:
        sre = sr
    mc = len(chunk)
    win = [chunk[i] * (0.5 - 0.5 * math.cos(2 * math.pi * i / (mc - 1))) for i in range(mc)]
    num = 0.0
    den = 0.0
    k0 = max(1, int(lo_hz * mc / sre))
    k1 = min(mc // 2 - 1, int(hi_hz * mc / sre))
    for k in range(k0, k1 + 1):
        w = 2 * math.pi * k / mc
        cr = 0.0
        ci = 0.0
        for i, v in enumerate(win):
            ang = w * i
            cr += v * math.cos(ang)
            ci -= v * math.sin(ang)
        p = cr * cr + ci * ci
        f = k * sre / mc
        num += f * p
        den += p
    return num / den if den > 1e-18 else 0.0


def load_audio_16k(path):
    """Read WAV and downsample to 16 kHz mono float32 numpy array (bypasses PyAV)."""
    import numpy as np
    x, sr = read_wav_mono(path)
    arr = np.asarray(x, dtype=np.float32)
    if sr == 48000:
        # Simple 3-tap anti-alias average + decimate by 3 -> 16 kHz
        n = (len(arr) // 3) * 3
        arr = arr[:n].reshape(-1, 3).mean(axis=1).astype(np.float32)
    elif sr != 16000:
        n_out = int(round(len(arr) * 16000.0 / sr))
        idx = np.linspace(0, len(arr) - 1, n_out)
        arr = np.interp(idx, np.arange(len(arr)), arr).astype(np.float32)
    return arr


def eval_config(model, label, sentence_file, engine, speak_op, voices=("bass", "alto"), bpm=110, natural=False):
    with open(sentence_file) as f:
        sents = [l.strip() for l in f if l.strip()]
    with tempfile.TemporaryDirectory(prefix="s88spk_") as td:
        env = os.environ.copy()
        env["SPEAK_OP"] = speak_op
        env["BPM"] = str(bpm)
        if any(v in ("tenor", "soprano") for v in voices):
            env["ALL4"] = "1"
        if natural:
            env["NATURAL"] = "1"
        subprocess.check_call([S88VS, "sentences", td, sentence_file, str(engine)], env=env)

        by_voice = defaultdict(lambda: [0, 0])
        ph_tot = Counter()
        ph_err = Counter()
        ph_sub = defaultdict(Counter)
        all_words = set()
        for s in sents:
            all_words.update(norm_words(s))
        recs = {}
        for idx, ref_line in enumerate(sents, 1):
            ref = norm_words(ref_line)
            for v in voices:
                wav_p = os.path.join(td, f"s{idx:02d}-{v}.wav")
                audio16 = load_audio_16k(wav_p)
                segs, _ = model.transcribe(audio16, language="en", temperature=0.0, vad_filter=False, beam_size=1)
                hyp_txt = " ".join(sg.text for sg in segs).strip()
                hyp = norm_words(hyp_txt)
                all_words.update(hyp)
                dist, ops = edit_ops(ref, hyp)
                capped = min(dist, len(ref))
                by_voice[v][0] += capped
                by_voice[v][1] += len(ref)
                recs[(idx, v)] = (ref, hyp, ops, hyp_txt)

        pm = pron_map(all_words)
        for (idx, v), (ref, hyp, ops, _) in recs.items():
            for kind, rw, hw in ops:
                if rw in pm:
                    for p in pm[rw]:
                        ph_tot[p] += 1
                        if kind != "ok":
                            ph_err[p] += 1
                if kind == "sub" and rw in pm and hw in pm:
                    rph = pm[rw]
                    hph = pm[hw]
                    if len(rph) == len(hph):
                        for rp, hp in zip(rph, hph):
                            if rp != hp:
                                ph_sub[rp][hp] += 1
                    else:
                        # Mark first differing phoneme
                        for rp, hp in zip(rph, hph):
                            if rp != hp:
                                ph_sub[rp][hp] += 1
                                break

    tot_e = sum(by_voice[v][0] for v in voices)
    tot_w = sum(by_voice[v][1] for v in voices)
    parts = [f"{v}={100.0 * by_voice[v][0] / max(1, by_voice[v][1]):.1f}%" for v in voices]
    print(f"[{label}] WER={100.0 * tot_e / max(1, tot_w):.1f}% ({tot_e}/{tot_w})  " + "  ".join(parts))

    focus = ["G", "K", "B", "P", "D", "T", "M", "N", "NG", "F", "V", "TH", "DH", "S", "Z", "SH", "R", "L", "W", "EY", "AY", "OH"]
    row = []
    for p in focus:
        if ph_tot[p] >= 4:
            pct = 100.0 * ph_err[p] / ph_tot[p]
            top = ph_sub[p].most_common(1)
            tstr = f"->{top[0][0]}" if top else ""
            row.append(f"{p}:{pct:.0f}%{tstr}")
    print("   ph-err: " + " ".join(row))
    return tot_e, tot_w, by_voice, ph_tot, ph_err, ph_sub


def find_onset(x, sr, thresh_rel=0.05):
    pk = max((abs(v) for v in x), default=0.0)
    th = pk * thresh_rel
    for i, v in enumerate(x):
        if abs(v) >= th:
            return i / sr
    return 0.0


def run_acoustics(engine=5, speak_op=',"style":9'):
    words = ["ba", "da", "ga", "go", "gee", "ma", "na", "fa", "sa", "sha", "ra", "la", "bay", "bee", "boo"]
    print(f"\n=== Acoustic Probe (engine={engine} op={speak_op}) ===")
    with tempfile.TemporaryDirectory(prefix="s88ac_") as td:
        env = os.environ.copy()
        env["SPEAK_OP"] = speak_op
        env["ALL4"] = "1"
        for w in words:
            wf = os.path.join(td, f"{w}.txt")
            with open(wf, "w") as f:
                f.write(w + "\n")
            subprocess.check_call([S88VS, "sentences", td, wf, str(engine)], env=env)
            os.rename(os.path.join(td, "s01-bass.wav"), os.path.join(td, f"{w}-bass.wav"))
            os.rename(os.path.join(td, "s01-soprano.wav"), os.path.join(td, f"{w}-sop.wav"))

        # Fricative centroids
        for w in ("fa", "sa", "sha"):
            x, sr = read_wav_mono(os.path.join(td, f"{w}-bass.wav"))
            t0 = find_onset(x, sr, 0.03)
            c = spectral_centroid(x, sr, t0 + 0.015, 0.05, 400, 10000)
            print(f"  fric {w:3s} centroid: {c:6.0f} Hz (t0={t0*1000:.0f} ms)")

        # Stop burst centroids (ga vs go vs gee)
        for w in ("ba", "da", "ga", "go", "gee"):
            x, sr = read_wav_mono(os.path.join(td, f"{w}-bass.wav"))
            t0 = find_onset(x, sr, 0.06)
            # Peak burst energy in first 70ms (skip voice bar < 500 Hz)
            best_t, best_e = t0, 0.0
            for ms in range(0, 75, 5):
                e = band_energy(x, sr, t0 + ms / 1000.0, 0.012, 600, 8000)
                if e > best_e:
                    best_e = e
                    best_t = t0 + ms / 1000.0
            c = spectral_centroid(x, sr, best_t, 0.016, 600, 9000)
            print(f"  stop {w:3s} burst centroid: {c:6.0f} Hz (at +{(best_t-t0)*1000:.0f} ms)")

        # Nasal spectral notch ratio (800-1300 Hz vs 1500-2000 Hz)
        for w in ("ma", "na"):
            x, sr = read_wav_mono(os.path.join(td, f"{w}-bass.wav"))
            t0 = find_onset(x, sr, 0.04)
            e_lo = band_energy(x, sr, t0 + 0.01, 0.045, 800, 1300) + 1e-18
            e_hi = band_energy(x, sr, t0 + 0.01, 0.045, 1500, 2000) + 1e-18
            ratio_db = 10 * math.log10(e_lo / e_hi)
            print(f"  nasal {w:2s} (800-1300)/(1500-2000) dB: {ratio_db:+5.1f} dB")

        # Click / sample-jump check across all probe words
        jumps = 0
        for w in words:
            x, sr = read_wav_mono(os.path.join(td, f"{w}-bass.wav"))
            ss = sum((x[i] - x[i - 1]) ** 2 for i in range(1, len(x)))
            rms = math.sqrt(ss / max(1, len(x) - 1)) + 1e-12
            mx = max(abs(x[i] - x[i - 1]) for i in range(1, len(x)))
            if mx > 12 * rms:
                jumps += 1
        print(f"  sample-jump flags (>12x RMS diff): {jumps}/{len(words)}")

        # Diphthong EY F2 movement (first 35% vs last 35% of voiced segment in "bay")
        x, sr = read_wav_mono(os.path.join(td, "bay-bass.wav"))
        t0 = find_onset(x, sr, 0.08)
        c1 = spectral_centroid(x, sr, t0 + 0.04, 0.05, 1200, 3200)
        c2 = spectral_centroid(x, sr, t0 + 0.14, 0.05, 1200, 3200)
        print(f"  diph bay F2-band centroid: early={c1:.0f} Hz -> late={c2:.0f} Hz (delta={c2-c1:+.0f} Hz)")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--set", default="test", choices=["test", "heldout", "both"])
    ap.add_argument("--quick", action="store_true", help="Only run primary SUNG/KLATT/SOPRANO checks")
    ap.add_argument("--acoustics-only", action="store_true")
    ap.add_argument("--model", default="small")
    args = ap.parse_args()

    if args.acoustics_only:
        run_acoustics(5, ',"style":9')
        run_acoustics(0, ',"style":9')
        return

    model = load_whisper(args.model)
    test_f = os.path.join(ROOT, "tools", "model_lab", "test_sentences.txt")
    held_f = os.path.join(ROOT, "tools", "model_lab", "heldout_sentences.txt")
    files = []
    if args.set in ("test", "both"):
        files.append(("TEST", test_f))
    if args.set in ("heldout", "both"):
        files.append(("HELD", held_f))

    for tag, sf in files:
        print(f"\n================ {tag} SET ({os.path.basename(sf)}) ================")
        eval_config(model, f"{tag} SUNG SPOKEN 4v", sf, 5, ',"style":9', ("bass", "tenor", "alto", "soprano"))
        if not args.quick:
            eval_config(model, f"{tag} SUNG FLAT 2v", sf, 5, ',"style":8', ("bass", "alto"))
        eval_config(model, f"{tag} KLATT SPOKEN 2v", sf, 0, ',"style":9', ("bass", "alto"))
        if not args.quick:
            eval_config(model, f"{tag} KLATT ROBOT FLAT 2v", sf, 0, ',"style":8,"voiceType":4', ("bass", "alto"))
            eval_config(model, f"{tag} CUBE SPOKEN 2v", sf, 3, ',"style":9', ("bass", "alto"))

    run_acoustics(5, ',"style":9')
    run_acoustics(0, ',"style":9')


if __name__ == "__main__":
    main()
