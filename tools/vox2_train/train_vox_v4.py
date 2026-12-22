#!/usr/bin/env python3
"""
Stellate 88 — VOX-ML v4 ("Studio Native Voice", S88VOX4) Extractor & Trainer
5-speaker CMU Arctic (~4.8 hrs, hand-aligned .lab + .utt stress/word/punctuation):
  - Speakers: 0=bdl (Tenor M), 1=slt (Soprano F), 2=rms (Bass M), 3=clb (Alto F), 4=jmk (Male)
  - Phrase Encoder: 4 dilated non-causal Conv1D layers (k=5, dil=1,2,4,8, enc=192)
                    + proj (tanh -> 80) + learned phoneme duration head (logDur ms)
  - Frame Decoder:  2-layer GRU (hid=256, exact rh = r * h matching PlayerNet.h)
                    -> 36 sharp ERB harmonic bands + 12 clean ERB noise bands
                    + [amp, ap, f0St, vuv] = 52 outputs (ZERO F0 input leak!)
  - The targets are the ENGINE's (docs/VOICE.md 10): the voice's envelope read at its harmonics, where the engine will
    put them, and not in the valleys between; breath, voicing and level as PlayerNet.h mixes them; no pause before a
    phrase. Recordings at 32 kHz (an orig/ folder beside wav/) teach the bands to 12 kHz; the engine reads the centres
    from the card
  - A discriminator on the bands (from --adv-from on) and each band's own variance matched: a plain regression averages
    the vowels, and AA, OW and UW lose their second formant
  - Composite anti-over-smoothing loss (L1+MSE + spectral slope L1 + temporal delta L1 + voiced F0 + dur L1)
  - Exports quantized int8 S88VOX4 card (~1.27 MB) + checks held-out arctic_a0003 (bdl & slt).
"""
import argparse
import glob
import math
import os
import re
import struct
import sys
import time
import wave

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extract_and_train import ART_MAP, ART_ZERO, read_wav, parse_lab

SR, HOP, WIN, N_FFT, HANN = 16000, 160, 512, 512, np.hanning(512).astype(np.float32)   # (10 ms frames, 32 ms windows; use_rate)

SPEAKERS = [
    ('bdl', 'cmu_us_bdl_arctic', 65.0,  260.0),
    ('slt', 'cmu_us_slt_arctic', 110.0, 380.0),
    ('rms', 'cmu_us_rms_arctic', 55.0,  200.0),
    ('clb', 'cmu_us_clb_arctic', 110.0, 380.0),
    ('jmk', 'cmu_us_jmk_arctic', 65.0,  260.0),
]

# 36 sharp ERB harmonic centers (75..7800 Hz)
VOX4_H_HZ = np.array([
    75, 100, 128, 160, 196, 236, 282, 333, 390, 454,
    525, 605, 694, 793, 903, 1025, 1160, 1310, 1475, 1658,
    1860, 2085, 2335, 2610, 2915, 3250, 3620, 4030, 4480, 4970,
    5480, 6000, 6500, 6980, 7420, 7800,
], dtype=np.float32)

# 12 calibrated ERB noise centers (180..7400 Hz) matching PlayerNet.h hiNHz
VOX4_N_HZ = np.array([
    180, 320, 520, 800, 1180, 1680, 2300, 3050, 3950, 5000, 6200, 7400,
], dtype=np.float32)

P_DIM = 25          # 12 ART + [stress, wStart, wEnd, sStart, sEnd, p1, p2, p3] + 5 spk one-hot
ENC_DIM = 192
PROJ_DIM = 80
N_CONV = 4
K_SIZE = 5
FRAME_EXTRA = 8     # [prog, sin, cos, logDur, posInUtt, isPause, isVoicedArt, singingFlag=0]
DEC_IN = PROJ_DIM + FRAME_EXTRA  # 88
DEC_HID = 256
DEC_LAYERS = 2
N_H = len(VOX4_H_HZ)  # 36
N_N = len(VOX4_N_HZ)  # 12
OUT_DIM = N_H + N_N + 4  # 52: 36 h + 12 n + [amp, ap, f0St, vuv]
N_SPK = len(SPEAKERS)    # 5

VOX4_H_32K = np.array([
    100, 160, 230, 300, 375, 450, 530, 610, 700, 800,
    910, 1030, 1160, 1310, 1475, 1658, 1860, 2085, 2335, 2610,
    2915, 3250, 3620, 4030, 4480, 4970, 5480, 6000, 6600, 7250,
    7950, 8700, 9500, 10300, 11100, 12000,
], dtype=np.float32)
SONOR = set('iy ih ey eh ae aa ao ow uh uw ah ax er ay aw oy m n ng l r w y'.split())
STOP = set('p t k b d g pau'.split())

def use_rate(sr):
    """Everything that depends on the recordings' rate."""
    global SR, HOP, WIN, N_FFT, HANN, VOX4_H_HZ, VOX4_N_HZ, FB_H, FB_N
    SR, HOP, WIN = sr, sr // 100, sr * 32 // 1000
    N_FFT, HANN = WIN, np.hanning(WIN).astype(np.float32)
    if sr >= 32000:
        VOX4_H_HZ = VOX4_H_32K
        VOX4_N_HZ = np.array([250, 600, 1100, 1750, 2500, 3400, 4500, 5800, 7300, 8900, 10700, 12800], dtype=np.float32)
    FB_H = build_fb(VOX4_H_HZ, bw_frac=0.12, bw_min=42.0); FB_N = build_fb(VOX4_N_HZ, bw_frac=0.22, bw_min=65.0)

def voice_env(spec, f0):
    """The envelope at the band centres through the harmonics' own peaks, in dB of power: what PlayerNet.h's
    sampleBandsDb reads back at k * f0."""
    ks = np.arange(1, int(min(VOX4_H_HZ[-1] * 1.05, SR * 0.48) / f0) + 1)
    if len(ks) < 3:
        return None
    hz = SR / N_FFT
    lo = np.maximum(0, np.floor((ks - 0.35) * f0 / hz).astype(int)); hi = np.ceil((ks + 0.35) * f0 / hz).astype(int) + 1
    pk = np.array([spec[a:b].max() for a, b in zip(lo, hi)])
    return np.interp(np.log(VOX4_H_HZ), np.log(ks * f0), 10.0 * np.log10(pk + 1e-9))

def engine_targets(Y, names, f0):
    """Breath, voicing and level as the engine wants them. Its noise is 6.5 dB hotter than its voice (docs/VOICE.md 10)."""
    son = np.array([n in SONOR for n in names]); stop = np.array([n in STOP for n in names])
    amp, ap, vuv = Y[:, N_H + N_N].copy(), Y[:, N_H + N_N + 1], Y[:, N_H + N_N + 3]
    nf = np.where(son, np.clip(ap - 0.10, 0, 1) * 0.35, ap)             # (a sonorant's: mostly pitch moving in the frame)
    rho = nf / np.maximum(1 - nf, 0.02)
    a = np.clip(rho * 0.423 / (1.158 + 0.3046 * rho), 0, 1)
    Y[:, N_H + N_N + 1] = np.where(son, a, a * 0.5)
    Y[:, N_H + N_N + 3] = np.where(son & (amp > 0.03), 1.0, vuv)
    amp = np.where(son, amp, amp * 0.6)
    Y[:, N_H + N_N] = np.where(stop, np.maximum(0, amp - 0.03), amp)

def build_fb(centers, bw_frac=0.12, bw_min=42.0):
    freqs = np.linspace(0, SR / 2, N_FFT // 2 + 1, dtype=np.float32)
    fb = np.zeros((len(centers), len(freqs)), dtype=np.float32)
    for i, fc in enumerate(centers):
        bw = max(bw_min, fc * bw_frac)
        w = np.clip(np.minimum((freqs - (fc - bw)) / bw, ((fc + bw) - freqs) / bw), 0.0, 1.0)
        s = float(w.sum())
        if s > 1e-8:
            w /= s
        fb[i] = w
    return fb

FB_H = build_fb(VOX4_H_HZ, bw_frac=0.12, bw_min=42.0)
FB_N = build_fb(VOX4_N_HZ, bw_frac=0.22, bw_min=65.0)

_RE_NAME = re.compile(r'\bname\s+([^;]+?)\s*;')
_RE_STRESS = re.compile(r'\bstress\s+(\d+)\s*;')
_RE_PUNC = re.compile(r'\bpunc\s+([^;]+?)\s*;')
_RE_END = re.compile(r'\bend\s+([0-9.eE+-]+)\s*;')

def parse_utt_ling(utt_path):
    """Parse Festival .utt Stream_Items + SylStructure -> list of (ph_name, end_s, stress, ws, we, ss, se, punct)."""
    if not os.path.exists(utt_path):
        return None
    items = {}
    syl_rows = {}
    tok_rows = {}
    seg_order = []
    mode = None
    with open(utt_path, 'r', encoding='utf-8', errors='replace') as f:
        for raw in f:
            line = raw.strip()
            if line == 'Stream_Items':
                mode = 'items'; continue
            if line == 'End_of_Stream_Items':
                mode = None; continue
            if line.startswith('Relation SylStructure'):
                mode = 'syl'; continue
            if line.startswith('Relation Token'):
                mode = 'tok'; continue
            if line.startswith('Relation Segment'):
                mode = 'seg'; continue
            if line == 'End_of_Relation':
                mode = None; continue
            if mode == 'items':
                sp = line.find(' ')
                if sp <= 0 or not line[:sp].isdigit():
                    continue
                iid = int(line[:sp])
                mn = _RE_NAME.search(line)
                ms = _RE_STRESS.search(line)
                mp = _RE_PUNC.search(line)
                me = _RE_END.search(line)
                items[iid] = {
                    'name': mn.group(1).strip().strip('"').lower() if mn else '',
                    'stress': int(ms.group(1)) if ms else 0,
                    'punc': mp.group(1).strip().strip('"') if mp else '',
                    'end': float(me.group(1)) if me else -1.0,
                }
            elif mode == 'syl':
                parts = line.split()
                if len(parts) >= 6 and parts[0].isdigit():
                    nid, iid, par, fd, ns, ps = (int(parts[i]) for i in range(6))
                    syl_rows[nid] = (iid, par, fd, ns, ps)
            elif mode == 'tok':
                parts = line.split()
                if len(parts) >= 6 and parts[0].isdigit():
                    nid, iid, par, fd, ns, ps = (int(parts[i]) for i in range(6))
                    tok_rows[nid] = (iid, par, fd, ns, ps)
            elif mode == 'seg':
                parts = line.split()
                if len(parts) >= 2 and parts[1].isdigit():
                    seg_order.append(int(parts[1]))

    # Map Token -> Word punctuation (Festival attaches punc to the Token item, not Word item)
    word_punct = {}
    for nid, (iid, par, fd, ns, ps) in tok_rows.items():
        if par != 0:
            continue
        punc_str = items.get(iid, {}).get('punc', '')
        punct = 0
        if punc_str:
            lc = punc_str[-1]
            if lc in ',;:': punct = 1
            elif lc in '.!': punct = 2
            elif lc == '?': punct = 3
        if punct == 0:
            continue
        # Walk daughter word nodes (assign punct to the LAST word under this token)
        w_iids = []
        wc = fd
        while wc != 0 and wc in tok_rows:
            wiid = tok_rows[wc][0]
            wnm = items.get(wiid, {}).get('name', '')
            if any(ch.isalnum() for ch in wnm):
                w_iids.append(wiid)
            wc = tok_rows[wc][3]
        if w_iids:
            word_punct[w_iids[-1]] = punct

    # Walk SylStructure: word(parent==0) -> syl -> seg
    seg_meta = {}
    for nid, (iid, par, fd, ns, ps) in syl_rows.items():
        if par != 0:
            continue
        w_item = items.get(iid)
        if not w_item:
            continue
        punct = word_punct.get(iid, 0)
        # Gather syllables of this word in forward order
        syl_nids = []
        cur = fd
        while cur != 0 and cur in syl_rows:
            syl_nids.append(cur)
            cur = syl_rows[cur][3]
        # Walk backwards? Festival stores first_daughter at head -> check next_sib/prev_sib
        word_segs = []
        for s_nid in syl_nids:
            s_iid, _, s_fd, _, _ = syl_rows[s_nid]
            stress = 1 if items.get(s_iid, {}).get('stress', 0) > 0 else 0
            ph_iids = []
            pc = s_fd
            while pc != 0 and pc in syl_rows:
                ph_iids.append(syl_rows[pc][0])
                pc = syl_rows[pc][3]
            for j, piid in enumerate(ph_iids):
                word_segs.append((piid, stress, 1 if j == 0 else 0, 1 if j == len(ph_iids) - 1 else 0))
        for j, (piid, stress, ss, se) in enumerate(word_segs):
            ws = 1 if j == 0 else 0
            we = 1 if j == len(word_segs) - 1 else 0
            seg_meta[piid] = (stress, ws, we, ss, se, punct if we else 0)

    # Return in reverse-corrected chronological order (Festival Relation Segment is stored tail->head!)
    segs_list = []
    for iid in seg_order:
        it = items.get(iid)
        if not it:
            continue
        meta = seg_meta.get(iid, (0, 0, 0, 0, 0, 0))
        segs_list.append((it['name'], it['end'], *meta))
    segs_list.sort(key=lambda r: r[1])
    return segs_list

def estimate_f0_ac_spk(frame, fmin, fmax):
    f = frame - frame.mean()
    e = float(np.dot(f, f))
    if e < 1e-5:
        return 0.0, 0.0
    ac = np.correlate(f, f, mode='full')[len(f) - 1:]
    ac0 = ac[0] + 1e-9
    lo = max(1, int(SR / fmax))
    hi = min(len(ac) - 2, int(SR / fmin))
    seg = ac[lo:hi]
    idx = int(np.argmax(seg))
    pk = float(seg[idx]) / ac0
    if pk < 0.30:
        return 0.0, max(0.0, min(1.0, pk))
    # Parabolic sub-sample lag refinement (eliminates high-pitch quantization stepping!)
    lag = lo + idx
    a0, a1, a2 = float(ac[lag - 1]), float(ac[lag]), float(ac[lag + 1])
    denom = a0 - 2.0 * a1 + a2
    delta = 0.5 * (a0 - a2) / denom if abs(denom) > 1e-9 else 0.0
    lag_r = max(float(lo), min(float(hi), lag + max(-0.5, min(0.5, delta))))
    # (the peak of a frame of N at a lag L is at most (N - L) / N, a clean voice's: taken out, or every voice is learned breathy)
    return float(SR) / lag_r, max(0.0, min(1.0, pk * len(f) / max(1.0, len(f) - lag_r)))

def interp_f0_st(f0_arr, f0_ref):
    n = len(f0_arr)
    idx = np.where(f0_arr > 0)[0]
    if len(idx) == 0:
        return np.zeros(n, dtype=np.float32)
    vals = np.clip(12.0 * np.log2(f0_arr[idx] / f0_ref), -9.0, 9.0)
    if len(vals) >= 3:
        v_sm = vals.copy()
        for k in range(1, len(vals) - 1):
            v_sm[k] = np.median(vals[k - 1:k + 2])
        vals = v_sm
    return np.interp(np.arange(n), idx, vals).astype(np.float32)

def read_speech(sdir, base):
    """The 32 kHz original where there is one (its second channel is the larynx's signal), else the 16 kHz."""
    for folder in ('orig', 'wav'):
        p = os.path.join(sdir, folder, base + '.wav')
        if not os.path.exists(p):
            continue
        with wave.open(p, 'rb') as w:
            sr, ch = w.getframerate(), w.getnchannels()
            x = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(np.float32).reshape(-1, ch) / 32768.0
        if ch > 1:   # speech has the treble
            hf = [np.square(np.diff(x[:, c])).sum() / (np.square(x[:, c]).sum() + 1e-9) for c in range(ch)]
            x = x[:, int(np.argmax(hf))]
        else:
            x = x[:, 0]
        return x, sr
    return None, 0

def corpus_rate(corpus_root):
    rates = []
    for _, dirname, _, _ in SPEAKERS:
        labs = sorted(glob.glob(os.path.join(corpus_root, dirname, 'lab', 'arctic_*.lab')))   # (rms has a stray file named *.lab)
        if labs:
            rates.append(read_speech(os.path.join(corpus_root, dirname), os.path.splitext(os.path.basename(labs[0]))[0])[1])
    if not rates or not min(rates):
        raise SystemExit(f'No CMU Arctic recordings under {corpus_root}: see tools/vox2_train/retrain.sh')
    return min(rates)

def extract_all(corpus_root, cache_path):
    if cache_path and os.path.exists(cache_path):
        print(f'Loading cached features from {cache_path}...')
        return torch.load(cache_path, weights_only=False)

    t0 = time.time()
    records = []
    spk_f0_meds = np.zeros(N_SPK, dtype=np.float32)

    for spk_id, (short, dirname, fmin, fmax) in enumerate(SPEAKERS):
        sdir = os.path.join(corpus_root, dirname)
        lab_files = sorted(glob.glob(os.path.join(sdir, 'lab', '*.lab')))
        print(f'Extracting speaker {spk_id} ({short}): {len(lab_files)} labs, f0=[{fmin:.0f},{fmax:.0f}] Hz', flush=True)
        spk_f0s = []
        spk_recs = []

        for lp in lab_files:
            base = os.path.splitext(os.path.basename(lp))[0]
            up = os.path.join(sdir, 'festival', 'utts', base + '.utt')
            x, sr = read_speech(sdir, base)
            if x is None:
                continue
            if sr > SR and sr % SR == 0:   # (one speaker's originals finer than another's: a plain low-pass and every nth)
                q = sr // SR; k = np.sinc(np.arange(-16 * q, 16 * q + 1) / q) * np.hanning(32 * q + 1); x, sr = np.convolve(x, k / k.sum(), 'same')[::q].astype(np.float32), SR
            if sr != SR or len(x) < WIN + HOP:
                continue
            segs = parse_lab(lp)
            if len(segs) < 4:
                continue
            if segs[0][2] == 'pau':   # the engine begins on the first sound
                x = x[int(segs[0][1] * SR):]; segs = [(a - segs[0][1], b - segs[0][1], p) for a, b, p in segs[1:]]
            utt_meta = parse_utt_ling(up)
            # Align lab segments to .utt linguistic metadata (exact name match walk)
            ph_meta = []
            ui = 0
            for t0s, t1s, ph in segs:
                matched = (0, 0, 0, 0, 0, 0)
                if utt_meta:
                    for off in range(0, min(4, len(utt_meta) - ui)):
                        if utt_meta[ui + off][0] == ph:
                            matched = utt_meta[ui + off][2:]
                            ui = ui + off + 1
                            break
                ph_meta.append(matched)

            n_ph = len(segs)
            n_fr = min(int(segs[-1][1] * 100), (len(x) - WIN) // HOP)
            if n_fr < 16 or n_ph > 220:
                continue

            # Phoneme features [n_ph, 25] + target log duration [n_ph]
            P = np.zeros((n_ph, P_DIM), dtype=np.float32)
            dur_ms_arr = np.zeros(n_ph, dtype=np.float32)
            for pi, (t0s, t1s, ph) in enumerate(segs):
                dms = max(15.0, min(450.0, (t1s - t0s) * 1000.0))
                dur_ms_arr[pi] = dms
                stress, ws, we, ss, se, punct = ph_meta[pi]
                P[pi, 0:12] = ART_MAP.get(ph, ART_ZERO)
                P[pi, 12] = float(stress)
                P[pi, 13] = float(ws)
                P[pi, 14] = float(we)
                P[pi, 15] = float(ss)
                P[pi, 16] = float(se)
                P[pi, 17] = 1.0 if punct == 1 else 0.0
                P[pi, 18] = 1.0 if punct == 2 else 0.0
                P[pi, 19] = 1.0 if punct == 3 else 0.0
                P[pi, 20 + spk_id] = 1.0

            ph_idx = np.zeros(n_fr, dtype=np.int16)
            fr_extra = np.zeros((n_fr, FRAME_EXTRA), dtype=np.float32)
            Y = np.zeros((n_fr, OUT_DIM), dtype=np.float32)
            f0_arr = np.zeros(n_fr, dtype=np.float32)
            rms_arr = np.zeros(n_fr, dtype=np.float32)

            si = 0
            for fi in range(n_fr):
                tc = (fi + 0.5) * 0.01
                while si + 1 < n_ph and segs[si][1] <= tc:
                    si += 1
                t0s, t1s, ph = segs[si]
                prog = float(np.clip((tc - t0s) / max(1e-4, t1s - t0s), 0.0, 1.0))
                ph_idx[fi] = si
                art = ART_MAP.get(ph, ART_ZERO)
                fr_extra[fi, 0] = prog
                fr_extra[fi, 1] = math.sin(math.pi * prog)
                fr_extra[fi, 2] = math.cos(math.pi * prog)
                fr_extra[fi, 3] = math.log(dur_ms_arr[si] / 80.0)
                fr_extra[fi, 4] = float(fi) / max(1.0, float(n_fr - 1))
                fr_extra[fi, 5] = art[11]  # isPause
                fr_extra[fi, 6] = art[9]   # isVoicedArt
                fr_extra[fi, 7] = 0.0      # singingFlag (0 spoken)

                fr = x[fi * HOP:fi * HOP + WIN]
                rms_arr[fi] = float(np.sqrt(np.mean(fr * fr) + 1e-10))
                f0, ac_pk = estimate_f0_ac_spk(fr, fmin, fmax)
                f0_arr[fi] = f0
                if f0 > 0 and ac_pk > 0.45:
                    spk_f0s.append(f0)

                spec = np.abs(np.fft.rfft(fr * HANN, n=N_FFT)) ** 2
                he = np.dot(FB_H, spec)
                ne = np.dot(FB_N, spec)
                h_db = 10.0 * np.log10(he + 1e-9)
                n_db = 10.0 * np.log10(ne + 1e-9)
                env = voice_env(spec, f0) if f0 > 0 and ac_pk > 0.45 else None
                if env is not None:
                    h_db = env
                Y[fi, 0:N_H] = np.clip(h_db - float(h_db.max()), -58.0, 0.0)
                Y[fi, N_H:N_H + N_N] = np.clip(n_db - float(n_db.max()), -58.0, 0.0)
                Y[fi, N_H + N_N + 1] = float(np.clip(1.0 - ac_pk, 0.0, 1.0))
                Y[fi, N_H + N_N + 3] = 1.0 if f0 > 0 else 0.0

            p95 = float(np.percentile(rms_arr, 95)) + 1e-6
            Y[:, N_H + N_N] = np.clip(rms_arr / p95, 0.0, 1.2)
            engine_targets(Y, [segs[i][2] for i in ph_idx], f0_arr)
            spk_recs.append((base, spk_id, P, np.log(dur_ms_arr).astype(np.float32), ph_idx, fr_extra, Y, f0_arr))

        f0_med = float(np.median(spk_f0s)) if spk_f0s else 124.0
        spk_f0_meds[spk_id] = f0_med
        print(f'  -> {short}: {len(spk_recs)} utts, median_f0={f0_med:.1f} Hz ({time.time()-t0:.1f}s)', flush=True)
        for base, sid, P, log_dur, ph_idx, fr_extra, Y, f0_arr in spk_recs:
            Y[:, N_H + N_N + 2] = interp_f0_st(f0_arr, f0_med)
            records.append((base, sid, P, log_dur, ph_idx, fr_extra, Y))

    data = {'records': records, 'spk_f0': spk_f0_meds}
    if cache_path:
        torch.save(data, cache_path)
        print(f'Cached {len(records)} utterances -> {cache_path} ({time.time()-t0:.1f}s)', flush=True)
    return data

class Vox4Net(nn.Module):
    """Exact bit-for-bit architecture match to PlayerNet.h Vox4Model."""
    def __init__(self):
        super().__init__()
        self.convs = nn.ModuleList()
        for l in range(N_CONV):
            inc = P_DIM if l == 0 else ENC_DIM
            dil = 1 << l
            pad = (K_SIZE // 2) * dil
            self.convs.append(nn.Conv1d(inc, ENC_DIM, K_SIZE, dilation=dil, padding=pad))
        self.drop = nn.Dropout(0.15)
        self.proj = nn.Linear(ENC_DIM, PROJ_DIM)
        self.dur_head = nn.Linear(ENC_DIM, 1)

        self.wih = nn.ModuleList()
        self.whh = nn.ModuleList()
        self.bh = nn.ModuleList()
        for l in range(DEC_LAYERS):
            lin = DEC_IN if l == 0 else DEC_HID
            self.wih.append(nn.ParameterList([nn.Parameter(torch.randn(DEC_HID, lin) * (1.0 / math.sqrt(lin))) for _ in range(3)]))
            self.whh.append(nn.ParameterList([nn.Parameter(torch.randn(DEC_HID, DEC_HID) * (0.5 / math.sqrt(DEC_HID))) for _ in range(3)]))
            b = nn.ParameterList([nn.Parameter(torch.zeros(DEC_HID)) for _ in range(3)])
            b[0].data.fill_(0.5)
            self.bh.append(b)
        self.wout = nn.Parameter(torch.randn(OUT_DIM, DEC_HID) * (0.8 / math.sqrt(DEC_HID)))
        self.bout = nn.Parameter(torch.zeros(OUT_DIM))

    def encode_phrase(self, P):
        # P: [B, Pmax, P_DIM]
        x = P.transpose(1, 2)  # [B, P_DIM, Pmax]
        for l, conv in enumerate(self.convs):
            y = torch.tanh(conv(x))
            y = self.drop(y)
            x = (y + x) if l >= 1 else y
        enc = x.transpose(1, 2)  # [B, Pmax, ENC_DIM]
        proj = torch.tanh(self.proj(enc))
        log_dur = self.dur_head(enc).squeeze(-1)  # [B, Pmax]
        return proj, log_dur

    def forward(self, P, ph_idx, fr_extra):
        # P: [B, Pmax, P_DIM], ph_idx: [B, Tmax], fr_extra: [B, Tmax, 8]
        proj, log_dur = self.encode_phrase(P)
        B, T, _ = fr_extra.shape
        gather_idx = ph_idx.unsqueeze(-1).expand(-1, -1, PROJ_DIM)
        up = torch.gather(proj, 1, gather_idx)  # [B, Tmax, PROJ_DIM]
        xin = torch.cat([up, fr_extra], dim=-1)  # [B, Tmax, DEC_IN]

        hs = [torch.zeros(B, DEC_HID, device=P.device, dtype=P.dtype) for _ in range(DEC_LAYERS)]
        cur_seq = xin  # [B, T, DEC_IN]
        for l in range(DEC_LAYERS):
            # Fuse all 3 gate input projections across all T timesteps in ONE MPS GEMM (10x faster, identical math!)
            wih_all = torch.cat([self.wih[l][0], self.wih[l][1], self.wih[l][2]], dim=0)  # [3H, inD]
            bh_all = torch.cat([self.bh[l][0], self.bh[l][1], self.bh[l][2]], dim=0)     # [3H]
            whh_zr = torch.cat([self.whh[l][0], self.whh[l][1]], dim=0)                  # [2H, H]
            whh_n = self.whh[l][2]                                                       # [H, H]
            gx = torch.add(torch.matmul(cur_seq, wih_all.t()), bh_all)                   # [B, T, 3H]
            gx_z, gx_r, gx_n = gx.split(DEC_HID, dim=-1)
            gx_z_u = gx_z.unbind(dim=1)
            gx_r_u = gx_r.unbind(dim=1)
            gx_n_u = gx_n.unbind(dim=1)
            h = hs[l]
            h_list = []
            for t in range(T):
                zr = torch.matmul(h, whh_zr.t())
                hz, hr = zr.split(DEC_HID, dim=-1)
                z = torch.sigmoid(gx_z_u[t] + hz)
                r = torch.sigmoid(gx_r_u[t] + hr)
                n = torch.tanh(gx_n_u[t] + torch.matmul(r * h, whh_n.t()))
                h = (1.0 - z) * n + z * h
                h_list.append(h)
            hs[l] = h
            out_seq = torch.stack(h_list, dim=1)
            cur_seq = self.drop(out_seq) if (self.training and l < DEC_LAYERS - 1) else out_seq
        return cur_seq @ self.wout.t() + self.bout, log_dur

class Critic(nn.Module):
    """Tells recorded bands from the model's: patches of time and frequency, given the phonemes' own code."""
    def __init__(self):
        super().__init__()
        sn = nn.utils.parametrizations.spectral_norm
        self.cond = nn.Linear(PROJ_DIM, N_H + N_N)
        self.c = nn.ModuleList([sn(nn.Conv2d(2 if i == 0 else 32, 32, (5, 5), stride=(1 if i == 0 else 2, 2), padding=2)) for i in range(4)])
        self.out = sn(nn.Conv2d(32, 1, 3, padding=1))
    def forward(self, bands, code):
        x = torch.stack([bands / 20.0 + 1.0, self.cond(code)], 1); feats = []
        for c in self.c:
            x = F.leaky_relu(c(x), 0.2); feats.append(x)
        return self.out(x), feats

def variance_loss(pred, gt, tm):
    """Each band's own spread over the batch, as recorded: an averaged spectrum moves too little."""
    m = tm.unsqueeze(-1); n = m.sum() + 1e-6; k = N_H + N_N
    sd = lambda y: (((y - (y * m).sum((0, 1)) / n) ** 2 * m).sum((0, 1)) / n + 1e-3).sqrt()
    return ((sd(pred[:, :, :k]) - sd(gt[:, :, :k])).abs() / 6.0).mean()

def pack_qmat(buf, mat_np):
    max_abs = float(np.max(np.abs(mat_np)))
    scale = (max_abs / 127.0) if max_abs > 1e-8 else (1.0 / 127.0)
    q = np.clip(np.round(mat_np / scale), -127, 127).astype(np.int8)
    buf.extend(struct.pack('<f', scale))
    buf.extend(q.tobytes())

def export_s88vox4(model, spk_f0, out_min, out_max, out_path):
    buf = bytearray()
    buf.extend(b'S88VOX4\x00')
    buf.extend(struct.pack('<16H',
        4, 0, P_DIM, ENC_DIM, PROJ_DIM, N_CONV, K_SIZE,
        DEC_IN, DEC_HID, DEC_LAYERS, OUT_DIM, N_H, N_N, N_SPK, 100, 1))
    buf.extend(VOX4_H_HZ.astype(np.float32).tobytes())
    buf.extend(VOX4_N_HZ.astype(np.float32).tobytes())
    buf.extend(spk_f0.astype(np.float32).tobytes())
    for l in range(N_CONV):
        # Permute [outC, inC, K] -> [outC, K, inC] so C++ inner loop over inC is contiguous!
        w = model.convs[l].weight.detach().cpu().permute(0, 2, 1).contiguous().numpy().astype(np.float32)
        pack_qmat(buf, w.reshape(ENC_DIM, K_SIZE * w.shape[2]))
        buf.extend(model.convs[l].bias.detach().cpu().numpy().astype(np.float32).tobytes())
    pack_qmat(buf, model.proj.weight.detach().cpu().numpy().astype(np.float32))
    buf.extend(model.proj.bias.detach().cpu().numpy().astype(np.float32).tobytes())
    pack_qmat(buf, model.dur_head.weight.detach().cpu().numpy().astype(np.float32))
    buf.extend(model.dur_head.bias.detach().cpu().numpy().astype(np.float32).tobytes())
    for l in range(DEC_LAYERS):
        for g in range(3):
            pack_qmat(buf, model.wih[l][g].detach().cpu().numpy().astype(np.float32))
            pack_qmat(buf, model.whh[l][g].detach().cpu().numpy().astype(np.float32))
            buf.extend(model.bh[l][g].detach().cpu().numpy().astype(np.float32).tobytes())
    pack_qmat(buf, model.wout.detach().cpu().numpy().astype(np.float32))
    buf.extend(model.bout.detach().cpu().numpy().astype(np.float32).tobytes())
    buf.extend(out_min.astype(np.float32).tobytes())
    buf.extend(out_max.astype(np.float32).tobytes())
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, 'wb') as f:
        f.write(buf)
    print(f'Wrote {out_path} ({len(buf)} bytes, {len(buf)/1048576:.2f} MB)', flush=True)

def collate_batch(batch):
    B = len(batch)
    p_max = max(len(r[2]) for r in batch)
    t_max = max(len(r[6]) for r in batch)
    P = np.zeros((B, p_max, P_DIM), dtype=np.float32)
    ld = np.zeros((B, p_max), dtype=np.float32)
    pm = np.zeros((B, p_max), dtype=np.float32)
    pi = np.zeros((B, t_max), dtype=np.int64)
    fe = np.zeros((B, t_max, FRAME_EXTRA), dtype=np.float32)
    Y = np.zeros((B, t_max, OUT_DIM), dtype=np.float32)
    tm = np.zeros((B, t_max), dtype=np.float32)
    for i, (_, _, p, log_dur, ph_idx, fr_extra, y) in enumerate(batch):
        np_, nt_ = len(p), len(y)
        P[i, :np_] = p
        ld[i, :np_] = log_dur
        pm[i, :np_] = 1.0
        pi[i, :nt_] = ph_idx
        fe[i, :nt_] = fr_extra
        Y[i, :nt_] = y
        tm[i, :nt_] = 1.0
    return (torch.from_numpy(P), torch.from_numpy(ld), torch.from_numpy(pm),
            torch.from_numpy(pi), torch.from_numpy(fe), torch.from_numpy(Y), torch.from_numpy(tm))

def compute_loss(pred, gt, pred_ld, gt_ld, tm, pm):
    # tm: [B, T], pm: [B, P]
    t_den = tm.sum() + 1e-6
    p_den = pm.sum() + 1e-6
    tm3 = tm.unsqueeze(-1)
    # 1) Harmonic 36 ERB bands: 0.6*L1 + 0.4*MSE + spectral slope L1 + temporal delta L1
    ph_ = pred[:, :, :N_H]; gh_ = gt[:, :, :N_H]
    dh = ph_ - gh_
    lh = ((0.6 * dh.abs() / 14.0 + 0.4 * (dh / 14.0) ** 2) * tm3).sum() / (t_den * N_H)
    slope_d = (ph_[:, :, 1:] - ph_[:, :, :-1]) - (gh_[:, :, 1:] - gh_[:, :, :-1])
    l_slope = (slope_d.abs() * tm3).sum() / (t_den * (N_H - 1) * 8.0)
    td_m = (tm[:, 1:] * tm[:, :-1]).unsqueeze(-1)
    td_den = td_m.sum() + 1e-6
    h_td = (ph_[:, 1:] - ph_[:, :-1]) - (gh_[:, 1:] - gh_[:, :-1])
    l_htd = (h_td.abs() * td_m).sum() / (td_den * N_H * 8.0)
    # 2) Noise 12 calibrated ERB bands
    pn_ = pred[:, :, N_H:N_H + N_N]; gn_ = gt[:, :, N_H:N_H + N_N]
    dn = pn_ - gn_
    ln = ((0.6 * dn.abs() / 16.0 + 0.4 * (dn / 16.0) ** 2) * tm3).sum() / (t_den * N_N)
    # 3) Scalars: amp (+ temporal delta), ap, voiced-weighted f0St, vuv
    iA, iAp, iF, iV = N_H + N_N, N_H + N_N + 1, N_H + N_N + 2, N_H + N_N + 3
    da = pred[:, :, iA] - gt[:, :, iA]
    la = ((da.abs() + da * da) * tm).sum() / t_den
    a_td = (pred[:, 1:, iA] - pred[:, :-1, iA]) - (gt[:, 1:, iA] - gt[:, :-1, iA])
    l_atd = (a_td.abs() * td_m.squeeze(-1)).sum() / td_den
    lap = (((pred[:, :, iAp] - gt[:, :, iAp]) ** 2) * tm).sum() / t_den
    v_w = (1.0 + 2.0 * gt[:, :, iV]) * tm
    df = pred[:, :, iF] - gt[:, :, iF]
    lf = ((0.5 * df.abs() / 3.0 + 0.5 * (df / 3.0) ** 2) * v_w).sum() / (v_w.sum() + 1e-6)
    lv = (((pred[:, :, iV] - gt[:, :, iV]) ** 2) * tm).sum() / t_den
    # 4) Phoneme-level log duration loss
    l_dur = ((pred_ld - gt_ld).abs() * pm).sum() / p_den

    return lh + 0.45 * l_slope + 0.35 * l_htd + ln + 2.6 * la + 1.0 * l_atd + 2.2 * lap + 0.75 * lf + 2.4 * lv + 0.65 * l_dur

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--corpus-root', default='/tmp/vox_corpus')
    ap.add_argument('--cache', default='/tmp/vox_corpus/v5_cache.pt')
    ap.add_argument('--out-card', default='ui/cards/vox-ml-v4.bin')
    ap.add_argument('--epochs', type=int, default=45)
    ap.add_argument('--batch', type=int, default=32)
    ap.add_argument('--lr', type=float, default=2.5e-3)
    ap.add_argument('--eta-min', type=float, default=1.2e-4)
    ap.add_argument('--resume', default='')
    ap.add_argument('--adv', type=float, default=0.12)
    ap.add_argument('--adv-from', type=int, default=12)
    ap.add_argument('--seconds', type=float, default=0, help='stop after this long, and keep the best so far')
    args = ap.parse_args()

    t0 = time.time()
    use_rate(corpus_rate(args.corpus_root)); print(f'Recordings at {SR} Hz: bands to {VOX4_H_HZ[-1]:.0f} Hz', flush=True)
    data = extract_all(args.corpus_root, args.cache)
    records = data['records']
    spk_f0 = data['spk_f0']

    # Hold out arctic_a0003 for ALL speakers + last 40 utts per speaker
    by_spk = {i: [] for i in range(N_SPK)}
    for r in records:
        by_spk[r[1]].append(r)
    tr_recs, va_recs = [], []
    for sid, rs in by_spk.items():
        tail_set = set(r[0] for r in rs[-40:]) | {'arctic_a0003'}
        for r in rs:
            if r[0] in tail_set:
                va_recs.append(r)
            else:
                tr_recs.append(r)
    # Sort train by utterance length buckets slightly via noisy length sort inside each epoch
    if len(tr_recs) < args.batch:
        raise SystemExit(f'Too few sentences: {len(tr_recs)} left to train on, a batch is {args.batch}')
    print(f'Split: train={len(tr_recs)}, val={len(va_recs)}, spk_f0={[round(float(x),1) for x in spk_f0]}', flush=True)

    device = torch.device('mps' if torch.backends.mps.is_available() else 'cpu')
    print(f'Training S88VOX4 (4x{ENC_DIM} Conv1D + 2x{DEC_HID} GRU) on {device}...', flush=True)
    model = Vox4Net().to(device)
    if args.resume and os.path.exists(args.resume):
        print(f'Resuming weights from {args.resume}...', flush=True)
        ck = torch.load(args.resume, map_location='cpu', weights_only=False)
        model.load_state_dict(ck['state'])
    n_params = sum(p.numel() for p in model.parameters())
    print(f'Parameters: {n_params:,} (~{n_params/1048576:.2f} MB int8)', flush=True)

    out_min = np.array([-58.0] * N_H + [-58.0] * N_N + [0.0, 0.0, -9.0, 0.0], dtype=np.float32)
    out_max = np.array([0.0] * N_H + [0.0] * N_N + [1.2, 1.0, 9.0, 1.0], dtype=np.float32)

    critic = Critic().to(device); copt = torch.optim.AdamW(critic.parameters(), lr=2e-4, betas=(0.5, 0.9))
    opt = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=2e-4)
    sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=args.epochs, eta_min=args.eta_min)

    best_vl = 1e9
    best_state = None
    rng = np.random.default_rng(42)

    for ep in range(1, args.epochs + 1):
        model.train()
        # Length-bucketed random order reduces padding waste by ~40% (huge MPS speedup!)
        order = sorted(range(len(tr_recs)), key=lambda i: len(tr_recs[i][6]) + int(rng.integers(-40, 41)))
        batches = [order[i:i + args.batch] for i in range(0, len(order), args.batch)]
        rng.shuffle(batches)

        tr_loss = 0.0; steps = 0
        for b_idx in batches:
            P, ld, pm, pi, fe, Y, tm = [x.to(device) for x in collate_batch([tr_recs[i] for i in b_idx])]
            pred, pred_ld = model(P, pi, fe)
            loss = compute_loss(pred, Y, pred_ld, ld, tm, pm) + 0.5 * variance_loss(pred, Y, tm)
            if args.adv > 0 and ep >= args.adv_from:
                k = N_H + N_N; m = tm.unsqueeze(-1)
                with torch.no_grad():
                    code = torch.gather(model.encode_phrase(P)[0], 1, pi.unsqueeze(-1).expand(-1, -1, PROJ_DIM))
                real, fake = Y[:, :, :k] * m, pred[:, :, :k] * m
                dr, _ = critic(real, code); df, _ = critic(fake.detach(), code)
                dl = ((dr - 1) ** 2).mean() + (df ** 2).mean()
                copt.zero_grad(); dl.backward(); copt.step()
                dg, ff = critic(fake, code)
                with torch.no_grad():
                    fr = critic(real, code)[1]
                loss = loss + args.adv * (((dg - 1) ** 2).mean() + 2.0 * sum((a - b).abs().mean() for a, b in zip(ff, fr)))
            if not torch.isfinite(loss):
                print('ERROR: non-finite loss!', flush=True)
                sys.exit(2)
            opt.zero_grad()
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 2.0)
            opt.step()
            tr_loss += float(loss.item()); steps += 1
        sched.step()
        late = args.seconds and time.time() - t0 > args.seconds

        if ep == 1 or ep % 5 == 0 or ep == args.epochs or late:
            model.eval()
            vl_sum = 0.0; vb = 0
            se_h = se_n = se_a = se_f = ae_dur = v_ok = t_cnt = p_cnt = v_cnt = 0.0
            iA, iF, iV = N_H + N_N, N_H + N_N + 2, N_H + N_N + 3
            with torch.no_grad():
                for i in range(0, len(va_recs), args.batch):
                    P, ld, pm, pi, fe, Y, tm = [x.to(device) for x in collate_batch(va_recs[i:i + args.batch])]
                    pred, pred_ld = model(P, pi, fe)
                    vl_sum += float(compute_loss(pred, Y, pred_ld, ld, tm, pm).item()); vb += 1
                    tm3 = tm.unsqueeze(-1)
                    se_h += float(((pred[:, :, :N_H] - Y[:, :, :N_H]) ** 2 * tm3).sum().item())
                    se_n += float(((pred[:, :, N_H:N_H + N_N] - Y[:, :, N_H:N_H + N_N]) ** 2 * tm3).sum().item())
                    se_a += float(((pred[:, :, iA] - Y[:, :, iA]) ** 2 * tm).sum().item())
                    vm = tm * Y[:, :, iV]
                    se_f += float(((pred[:, :, iF] - Y[:, :, iF]) ** 2 * vm).sum().item())
                    v_cnt += float(vm.sum().item())
                    v_ok += float((((pred[:, :, iV] > 0.5).float() == Y[:, :, iV]).float() * tm).sum().item())
                    ae_dur += float(((pred_ld.exp().clamp(18, 420) - ld.exp()).abs() * pm).sum().item())
                    t_cnt += float(tm.sum().item())
                    p_cnt += float(pm.sum().item())
            vl = vl_sum / max(1, vb)
            # (the critic makes the bands livelier and the plain error a little larger: from there the last is the best)
            if vl < best_vl or (args.adv > 0 and ep >= args.adv_from):
                best_vl = vl
                best_state = {k: v.detach().cpu().clone() for k, v in model.state_dict().items()}
            h_r = math.sqrt(se_h / (t_cnt * N_H + 1e-6))
            n_r = math.sqrt(se_n / (t_cnt * N_N + 1e-6))
            a_r = math.sqrt(se_a / (t_cnt + 1e-6))
            f_r = math.sqrt(se_f / (v_cnt + 1e-6))
            d_mae = ae_dur / (p_cnt + 1e-6)
            print(f'ep {ep:2d}/{args.epochs}  tr={tr_loss/steps:.4f}  val={vl:.4f}  h_dB={h_r:.2f}  n_dB={n_r:.2f}  amp={a_r:.3f}  f0_st={f_r:.2f}  dur={d_mae:.1f}ms  vuv={100*v_ok/t_cnt:.1f}%  ({time.time()-t0:.1f}s)', flush=True)
        if late:
            break

    if best_state is not None:
        model.load_state_dict(best_state)
    export_s88vox4(model, spk_f0, out_min, out_max, args.out_card)

    # Also save float checkpoint for quick quantized parity & inspection
    torch.save({'state': best_state, 'spk_f0': spk_f0}, os.path.splitext(args.cache)[0] + '_best.pt')
    print(f'Best val={best_vl:.4f}  total={time.time()-t0:.1f}s', flush=True)

if __name__ == '__main__':
    main()
