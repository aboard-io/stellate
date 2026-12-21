#!/usr/bin/env python3
"""
Stellate 88 — Real-Speech-Aligned VOX-ML v2 Extractor & Trainer
Extracts 100 Hz (10 ms) frame features + targets directly from CMU Arctic studio WAV + .lab
phoneme alignments, computes real measured phoneme durations (VoxRealDurs.h), trains a
context-window GRU matching PlayerNet.h equation-for-equation on MPS/CPU, and packs an
int8 S88PNET1 ROM card (inDim=42, hidDim=64, outDim=28) -> ui/cards/vox-ml.bin.

Usage:
  /tmp/vox_venv/bin/python tools/vox2_train/extract_and_train.py \
      --corpus /tmp/vox_corpus/cmu_us_bdl_arctic \
      --out-card ui/cards/vox-ml.bin \
      --out-durs src/stellate88/VoxRealDurs.h
"""
import argparse
import glob
import json
import math
import os
import struct
import time
import wave

import numpy as np
import torch
import torch.nn as nn

SR_TARGET = 16000
HOP = 160          # 10 ms = 100 Hz Choir frame clock
WIN = 512          # 32 ms Hann window
N_FFT = 512

# 16 Bark-spaced harmonic centers (matches PlayerNet.h DDSP_H_HZ; top clamped cleanly under 8 kHz Nyquist)
DDSP_H_HZ = np.array([
    110, 165, 235, 330, 455, 620, 840, 1130,
    1510, 2000, 2630, 3450, 4500, 5850, 7000, 7600,
], dtype=np.float32)

DDSP_N_HZ = np.array([
    220, 460, 880, 1550, 2600, 4200, 5800, 7200,
], dtype=np.float32)

# Exact 12-dim articulatory feature vector shared with src/stellate88/Speech.cpp:
# [isVowel, vHeight, vBack, vRound, isStop, isFric, isNasal, isLiquid, isGlide, isVoiced, place, isPause]
#   vHeight: 0 low .. 1 high; vBack: 0 front .. 1 back; place: 0 labial, 0.5 alveolar, 1 velar/glottal
ART_MAP = {
    'pau': [0, 0.0, 0.0, 0, 0, 0, 0, 0, 0, 0, 0.5, 1],
    '_':   [0, 0.0, 0.0, 0, 0, 0, 0, 0, 0, 0, 0.5, 1],
    'iy':  [1, 1.0, 0.1, 0, 0, 0, 0, 0, 0, 1, 0.5, 0],
    'ih':  [1, 0.8, 0.2, 0, 0, 0, 0, 0, 0, 1, 0.5, 0],
    'ey':  [1, 0.65, 0.2, 0, 0, 0, 0, 0, 0, 1, 0.5, 0],
    'eh':  [1, 0.45, 0.25, 0, 0, 0, 0, 0, 0, 1, 0.5, 0],
    'ae':  [1, 0.15, 0.3, 0, 0, 0, 0, 0, 0, 1, 0.5, 0],
    'aa':  [1, 0.05, 0.8, 0, 0, 0, 0, 0, 0, 1, 0.5, 0],
    'ao':  [1, 0.35, 0.9, 1, 0, 0, 0, 0, 0, 1, 0.5, 0],
    'ow':  [1, 0.55, 0.9, 1, 0, 0, 0, 0, 0, 1, 0.5, 0],
    'uh':  [1, 0.75, 0.75, 1, 0, 0, 0, 0, 0, 1, 0.5, 0],
    'uw':  [1, 0.95, 0.95, 1, 0, 0, 0, 0, 0, 1, 0.5, 0],
    'ah':  [1, 0.35, 0.6, 0, 0, 0, 0, 0, 0, 1, 0.5, 0],
    'ax':  [1, 0.50, 0.5, 0, 0, 0, 0, 0, 0, 1, 0.5, 0],
    'er':  [1, 0.55, 0.55, 0.3, 0, 0, 0, 1, 0, 1, 0.5, 0],
    'ay':  [1, 0.25, 0.55, 0, 0, 0, 0, 0, 1, 1, 0.5, 0],
    'aw':  [1, 0.25, 0.75, 0.5, 0, 0, 0, 0, 1, 1, 0.5, 0],
    'oy':  [1, 0.45, 0.65, 0.5, 0, 0, 0, 0, 1, 1, 0.5, 0],
    'p':   [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0.0, 0],
    'b':   [0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0.0, 0],
    't':   [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0.5, 0],
    'd':   [0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0.5, 0],
    'k':   [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1.0, 0],
    'g':   [0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1.0, 0],
    'ch':  [0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0.65, 0],
    'jh':  [0, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0.65, 0],
    'f':   [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.1, 0],
    'v':   [0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0.1, 0],
    'th':  [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.35, 0],
    'dh':  [0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0.35, 0],
    's':   [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.5, 0],
    'z':   [0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0.5, 0],
    'sh':  [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.72, 0],
    'zh':  [0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0.72, 0],
    'hh':  [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1.0, 0],
    'm':   [0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0.0, 0],
    'n':   [0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0.5, 0],
    'ng':  [0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 1.0, 0],
    'l':   [0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0.5, 0],
    'r':   [0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0.65, 0],
    'w':   [0, 0.8, 0.9, 1, 0, 0, 0, 0, 1, 1, 0.0, 0],
    'y':   [0, 0.9, 0.1, 0, 0, 0, 0, 0, 1, 1, 0.7, 0],
}
ART_ZERO = np.array(ART_MAP['pau'], dtype=np.float32)

IN_DIM = 42   # 3 * 12 articulatory + [prog, sin(pi*prog), logDur, posInUtt, logF0Norm, vuv]
HID_DIM = 64  # Fits PlayerNet.h MAX_HID=64 cleanly (fast, ~46 KB int8 card!)
OUT_DIM = 28  # 16 hBandDb + 8 nBandDb + [amp, aperiod, microSt, vuv]

def build_filterbank(centers_hz, sr=SR_TARGET, n_fft=N_FFT):
    freqs = np.linspace(0, sr / 2, n_fft // 2 + 1, dtype=np.float32)
    fb = np.zeros((len(centers_hz), len(freqs)), dtype=np.float32)
    for i, fc in enumerate(centers_hz):
        bw = max(60.0, fc * 0.28)
        lo = fc - bw
        hi = fc + bw
        up = (freqs - lo) / max(1.0, fc - lo)
        dn = (hi - freqs) / max(1.0, hi - fc)
        w = np.clip(np.minimum(up, dn), 0.0, 1.0)
        s = w.sum()
        if s > 1e-8:
            w /= s
        fb[i] = w
    return fb

FB_H = build_filterbank(DDSP_H_HZ)
FB_N = build_filterbank(DDSP_N_HZ)
HANN = np.hanning(WIN).astype(np.float32)

def read_wav(path):
    with wave.open(path, 'rb') as wf:
        sr = wf.getframerate()
        n = wf.getnframes()
        raw = wf.readframes(n)
    x = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    return x, sr

def parse_lab(path):
    segs = []
    t_prev = 0.0
    with open(path, 'r', encoding='utf-8', errors='replace') as f:
        for line in f:
            line = line.strip()
            if not line or line == '#':
                continue
            parts = line.split()
            if len(parts) < 3:
                continue
            t_end = float(parts[0])
            ph = parts[2].lower()
            if t_end > t_prev:
                segs.append((t_prev, t_end, ph))
                t_prev = t_end
    return segs

def estimate_f0_and_ac(frame, sr=SR_TARGET):
    # Fast normalized autocorrelation pitch tracker (70..320 Hz for adult male bdl)
    f = frame - frame.mean()
    energy = float(np.dot(f, f))
    if energy < 1e-5:
        return 0.0, 0.0
    ac = np.correlate(f, f, mode='full')[len(f) - 1:]
    ac0 = ac[0] + 1e-9
    lo = max(1, sr // 320)
    hi = min(len(ac) - 1, sr // 70)
    seg = ac[lo:hi]
    idx = int(np.argmax(seg))
    peak = float(seg[idx]) / ac0
    if peak < 0.32:
        return 0.0, max(0.0, min(1.0, peak))
    return float(sr) / float(lo + idx), max(0.0, min(1.0, peak))

def extract_corpus(corpus_dir, max_utts=1132):
    lab_files = sorted(glob.glob(os.path.join(corpus_dir, 'lab', '*.lab')))[:max_utts]
    utts_x, utts_y = [], []
    dur_by_ph = {}
    voiced_f0s = []
    skipped = 0

    for lp in lab_files:
        base = os.path.splitext(os.path.basename(lp))[0]
        wp = os.path.join(corpus_dir, 'wav', base + '.wav')
        if not os.path.exists(wp):
            skipped += 1
            continue
        x, sr = read_wav(wp)
        if sr != SR_TARGET or len(x) < WIN + HOP:
            skipped += 1
            continue
        segs = parse_lab(lp)
        if len(segs) < 3:
            skipped += 1
            continue

        # Record real human phoneme durations (ms)
        for t0, t1, ph in segs:
            dms = (t1 - t0) * 1000.0
            if 10.0 <= dms <= 500.0:
                dur_by_ph.setdefault(ph, []).append(dms)

        n_frames = min(int(segs[-1][1] * 100), (len(x) - WIN) // HOP)
        if n_frames < 10:
            skipped += 1
            continue

        # Map each 10 ms frame to (prev, cur, next, prog, dur_ms)
        X = np.zeros((n_frames, IN_DIM), dtype=np.float32)
        Y = np.zeros((n_frames, OUT_DIM), dtype=np.float32)
        f0_arr = np.zeros(n_frames, dtype=np.float32)
        rms_arr = np.zeros(n_frames, dtype=np.float32)
        ac_arr = np.zeros(n_frames, dtype=np.float32)

        si = 0
        for fi in range(n_frames):
            tc = (fi + 0.5) * 0.01
            while si + 1 < len(segs) and segs[si][1] <= tc:
                si += 1
            t0, t1, ph = segs[si]
            p_ph = segs[si - 1][2] if si > 0 else 'pau'
            n_ph = segs[si + 1][2] if si + 1 < len(segs) else 'pau'
            dur_ms = max(10.0, (t1 - t0) * 1000.0)
            prog = float(np.clip((tc - t0) / max(1e-4, t1 - t0), 0.0, 1.0))

            s0 = fi * HOP
            fr = x[s0:s0 + WIN]
            rms = float(np.sqrt(np.mean(fr * fr) + 1e-10))
            rms_arr[fi] = rms
            f0, ac_pk = estimate_f0_and_ac(fr, sr)
            f0_arr[fi] = f0
            ac_arr[fi] = ac_pk
            if f0 > 0 and ac_pk > 0.45:
                voiced_f0s.append(f0)

            spec = np.abs(np.fft.rfft(fr * HANN, n=N_FFT)) ** 2
            h_e = np.dot(FB_H, spec)
            n_e = np.dot(FB_N, spec)
            h_db = 10.0 * np.log10(h_e + 1e-9)
            n_db = 10.0 * np.log10(n_e + 1e-9)
            # Per-frame spectral peak normalization decouples timbre envelope from loudness
            h_db = np.clip(h_db - float(h_db.max()), -58.0, 0.0)
            # Residual/aperiodic envelope scaled by measured (1 - voicing strength)
            ap = float(np.clip(1.0 - ac_pk, 0.0, 1.0))
            n_db = np.clip((n_db - float(n_db.max())) + (20.0 * math.log10(max(0.05, ap))), -64.0, -6.0)

            X[fi, 0:12] = ART_MAP.get(p_ph, ART_ZERO)
            X[fi, 12:24] = ART_MAP.get(ph, ART_ZERO)
            X[fi, 24:36] = ART_MAP.get(n_ph, ART_ZERO)
            X[fi, 36] = prog
            X[fi, 37] = math.sin(math.pi * prog)
            X[fi, 38] = math.log(dur_ms / 80.0)
            X[fi, 39] = float(fi) / max(1.0, float(n_frames - 1))
            X[fi, 40] = math.log2(f0 / 122.0) if f0 > 0 else 0.0
            X[fi, 41] = 1.0 if ART_MAP.get(ph, ART_ZERO)[9] > 0.5 else 0.0

            Y[fi, 0:16] = h_db
            Y[fi, 16:24] = n_db
            Y[fi, 25] = ap
            Y[fi, 27] = 1.0 if f0 > 0 else 0.0

        # Normalize utterance amplitude to 0..1 cleanly (95th percentile)
        p95 = float(np.percentile(rms_arr, 95)) + 1e-6
        Y[:, 24] = np.clip(rms_arr / p95, 0.0, 1.2)
        vf = f0_arr[f0_arr > 0]
        f0_ref = float(np.median(vf)) if len(vf) > 0 else 122.0
        for fi in range(n_frames):
            Y[fi, 26] = float(np.clip(12.0 * math.log2(f0_arr[fi] / f0_ref), -6.0, 6.0)) if f0_arr[fi] > 0 else 0.0

        utts_x.append(X)
        utts_y.append(Y)

    # Summarize real human phoneme durations
    dur_stats = {}
    for ph, vals in sorted(dur_by_ph.items()):
        arr = np.array(vals, dtype=np.float32)
        dur_stats[ph] = {
            'count': int(len(arr)),
            'median_ms': float(np.median(arr)),
            'mean_ms': float(np.mean(arr)),
        }
    f0_med = float(np.median(voiced_f0s)) if voiced_f0s else 122.0
    print(f'Extracted {len(utts_x)} utterances ({sum(len(u) for u in utts_x)} frames), skipped={skipped}, median_f0={f0_med:.1f} Hz')
    return utts_x, utts_y, dur_stats, f0_med

class PnetGRU(nn.Module):
    """Exact equation-for-equation match to src/stellate88/PlayerNet.h Runner::step()."""
    def __init__(self, in_dim, hid_dim, out_dim):
        super().__init__()
        self.in_dim = in_dim
        self.hid_dim = hid_dim
        self.out_dim = out_dim
        self.wih = nn.ParameterList([nn.Parameter(torch.randn(hid_dim, in_dim) * 0.12) for _ in range(3)])
        self.whh = nn.ParameterList([nn.Parameter(torch.randn(hid_dim, hid_dim) * 0.08) for _ in range(3)])
        self.bh = nn.ParameterList([nn.Parameter(torch.zeros(hid_dim)) for _ in range(3)])
        self.bh[0].data.fill_(0.5)  # slight update-gate inertia for smooth trajectories
        self.wout = nn.Parameter(torch.randn(out_dim, hid_dim) * 0.12)
        self.bout = nn.Parameter(torch.zeros(out_dim))

    def forward(self, x):
        # x: [B, T, in_dim]
        B, T, _ = x.shape
        h = torch.zeros(B, self.hid_dim, device=x.device, dtype=x.dtype)
        ys = []
        for t in range(T):
            xt = x[:, t, :]
            z = torch.sigmoid(xt @ self.wih[0].t() + h @ self.whh[0].t() + self.bh[0])
            r = torch.sigmoid(xt @ self.wih[1].t() + h @ self.whh[1].t() + self.bh[1])
            rh = r * h
            n = torch.tanh(xt @ self.wih[2].t() + rh @ self.whh[2].t() + self.bh[2])
            h = (1.0 - z) * n + z * h
            ys.append(h @ self.wout.t() + self.bout)
        return torch.stack(ys, dim=1)

def pack_qmat(buf, mat_np):
    max_abs = float(np.max(np.abs(mat_np)))
    scale = (max_abs / 127.0) if max_abs > 1e-8 else (1.0 / 127.0)
    q = np.clip(np.round(mat_np / scale), -127, 127).astype(np.int8)
    buf.extend(struct.pack('<f', scale))
    buf.extend(q.tobytes())

def export_s88pnet1(model, out_min, out_max, out_path):
    buf = bytearray()
    buf.extend(b'S88PNET1')
    buf.extend(struct.pack('<HHHHHH', 1, 0, model.in_dim, model.hid_dim, model.out_dim, 100))
    for g in range(3):
        pack_qmat(buf, model.wih[g].detach().cpu().numpy().astype(np.float32))
        pack_qmat(buf, model.whh[g].detach().cpu().numpy().astype(np.float32))
        buf.extend(model.bh[g].detach().cpu().numpy().astype(np.float32).tobytes())
    pack_qmat(buf, model.wout.detach().cpu().numpy().astype(np.float32))
    buf.extend(model.bout.detach().cpu().numpy().astype(np.float32).tobytes())
    buf.extend(out_min.astype(np.float32).tobytes())
    buf.extend(out_max.astype(np.float32).tobytes())
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, 'wb') as f:
        f.write(buf)
    print(f'Wrote {out_path} ({len(buf)} bytes, in={model.in_dim}, hid={model.hid_dim}, out={model.out_dim})')

def write_durs_header(dur_stats, f0_med, out_path):
    lines = [
        '// Auto-generated from CMU Arctic bdl studio corpus (1,132 aligned real utterances).',
        '// Real measured median phoneme durations (ms) for connected speech timing.',
        '#pragma once',
        '#include <cstring>',
        '',
        'namespace s88 {',
        f'constexpr float VOX_REAL_MEDIAN_F0 = {f0_med:.2f}f;',
        '',
        'inline float realPhoneDurMs(const char* k, float fallback) {',
        '    if (!k || !k[0]) return fallback;',
    ]
    key_map = {'pau': '_', 'hh': 'H', 'jh': 'J', 'ow': 'OH'}
    for ph, st in sorted(dur_stats.items()):
        code = key_map.get(ph, ph.upper())
        lines.append(f'    if (std::strcmp(k, "{code}") == 0) return {st["median_ms"]:.1f}f;')
    lines.append('    return fallback;')
    lines.append('}')
    lines.append('} // namespace s88')
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines) + '\n')
    print(f'Wrote {out_path} ({len(dur_stats)} phonemes)')

def make_chunks(utts_x, utts_y, seq_len=80):
    xs, ys = [], []
    for X, Y in zip(utts_x, utts_y):
        n = len(X)
        if n < 24:
            continue
        for s in range(0, n, seq_len // 2):
            e = min(n, s + seq_len)
            if e - s < 24:
                continue
            xp = np.zeros((seq_len, X.shape[1]), dtype=np.float32)
            yp = np.zeros((seq_len, Y.shape[1]), dtype=np.float32)
            xp[:e - s] = X[s:e]
            yp[:e - s] = Y[s:e]
            xs.append(xp)
            ys.append(yp)
    return np.stack(xs), np.stack(ys)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--corpus', required=True)
    ap.add_argument('--out-card', default='ui/cards/vox-ml.bin')
    ap.add_argument('--out-durs', default='src/stellate88/VoxRealDurs.h')
    ap.add_argument('--epochs', type=int, default=35)
    ap.add_argument('--batch', type=int, default=128)
    ap.add_argument('--max-utts', type=int, default=1132)
    args = ap.parse_args()

    t0 = time.time()
    utts_x, utts_y, dur_stats, f0_med = extract_corpus(args.corpus, args.max_utts)
    write_durs_header(dur_stats, f0_med, args.out_durs)

    # Save exact normalization range so C++ Runner clamps identically
    out_min = np.array([-58.0] * 16 + [-64.0] * 8 + [0.0, 0.0, -6.0, 0.0], dtype=np.float32)
    out_max = np.array([0.0] * 16 + [-6.0] * 8 + [1.2, 1.0, 6.0, 1.0], dtype=np.float32)
    # Scale targets into [-1, 1] for clean bounded GRU output training?
    # Note: PlayerNet.h clamps raw readout directly to [outMin, outMax], so train in REAL target units
    # with per-channel loss weighting so RMS/voicing/Bark dB all balance properly!
    n_val = max(32, len(utts_x) // 20)
    tr_x, tr_y = make_chunks(utts_x[:-n_val], utts_y[:-n_val], seq_len=80)
    va_x, va_y = make_chunks(utts_x[-n_val:], utts_y[-n_val:], seq_len=80)
    print(f'Chunks: train={tr_x.shape}, val={va_x.shape} ({time.time()-t0:.1f}s)')

    device = torch.device('mps' if torch.backends.mps.is_available() else 'cpu')
    print(f'Training on {device}...')
    model = PnetGRU(IN_DIM, HID_DIM, OUT_DIM).to(device)
    # Weight vector: normalize MSE across dB (range ~58) vs unit scalars (range ~1)
    ch_w = np.array([1.0 / 18.0] * 16 + [1.0 / 22.0] * 8 + [2.2, 1.8, 0.35, 1.8], dtype=np.float32)
    ch_w_t = torch.from_numpy(ch_w).to(device)

    tr_xt = torch.from_numpy(tr_x)
    tr_yt = torch.from_numpy(tr_y)
    va_xt = torch.from_numpy(va_x).to(device)
    va_yt = torch.from_numpy(va_y).to(device)

    opt = torch.optim.AdamW(model.parameters(), lr=4e-3, weight_decay=1e-4)
    sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=args.epochs, eta_min=2e-4)

    N = len(tr_xt)
    for ep in range(1, args.epochs + 1):
        model.train()
        perm = torch.randperm(N)
        loss_sum = 0.0
        steps = 0
        for i in range(0, N, args.batch):
            idx = perm[i:i + args.batch]
            xb = tr_xt[idx].to(device)
            yb = tr_yt[idx].to(device)
            pred = model(xb)
            diff = (pred - yb) * ch_w_t
            loss = (diff * diff).mean()
            opt.zero_grad()
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 2.0)
            opt.step()
            loss_sum += float(loss.item())
            steps += 1
        sched.step()
        if ep == 1 or ep % 5 == 0 or ep == args.epochs:
            model.eval()
            with torch.no_grad():
                vp = model(va_xt)
                vdiff = (vp - va_yt)
                vl = ((vdiff * ch_w_t) ** 2).mean().item()
                h_rmse = float(torch.sqrt((vdiff[:, :, :16] ** 2).mean()).item())
                n_rmse = float(torch.sqrt((vdiff[:, :, 16:24] ** 2).mean()).item())
                amp_rmse = float(torch.sqrt((vdiff[:, :, 24] ** 2).mean()).item())
                print(f'ep {ep:2d}/{args.epochs}  tr_loss={loss_sum/steps:.4f}  val_loss={vl:.4f}  h_dB_rmse={h_rmse:.2f}  n_dB_rmse={n_rmse:.2f}  amp_rmse={amp_rmse:.3f}  ({time.time()-t0:.1f}s)')

    export_s88pnet1(model, out_min, out_max, args.out_card)

if __name__ == '__main__':
    main()
