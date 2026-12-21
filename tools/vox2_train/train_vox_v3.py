#!/usr/bin/env python3
"""
Stellate 88 — Real-Speech-Aligned VOX-ML v3 Trainer (S88PNET2)
Major upgrades over v2 (driven directly by 4-way REAL vs ORACLE vs v2 measurements):
  - ZERO ground-truth F0 input leakage (model learns real prosody/intonation from text & phrasing!)
  - 28 sharp ERB harmonic bands (bw = max(48, 0.16*fc)) instead of 16 wide blurred Bark bands
  - 8 clean noise Bark bands decoupled from aperiodicity (matches PlayerNet.h DDSP_N_HZ)
  - Smooth interpolated F0 target across unvoiced gaps (eliminates pitch-break jumps)
  - 2-layer GRU (hidDim=128) trained on 1.2s phrase chunks -> ~170 KB int8 S88PNET2 ROM card!
"""
import argparse
import glob
import math
import os
import struct
import time
import wave

import numpy as np
import torch
import torch.nn as nn

import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extract_and_train import ART_MAP, ART_ZERO, read_wav, parse_lab, estimate_f0_and_ac, write_durs_header

SR = 16000
HOP = 160          # 10 ms = 100 Hz frame clock
WIN = 512          # 32 ms Hann window
N_FFT = 512
HANN = np.hanning(WIN).astype(np.float32)

# 28 ERB-spaced harmonic centers (90..7600 Hz) for sharp F1/F2/F3 vowel peaks!
VOX_H_HZ = np.array([
    90, 125, 165, 210, 260, 320, 390, 470, 560, 665,
    785, 920, 1075, 1250, 1450, 1675, 1930, 2220, 2550, 2920,
    3340, 3810, 4340, 4930, 5580, 6280, 6960, 7600,
], dtype=np.float32)

# Match PlayerNet.h DDSP_N_HZ (clamped under 8 kHz Nyquist for 16 kHz studio audio)
VOX_N_HZ = np.array([220, 460, 880, 1550, 2600, 4200, 6200, 7600], dtype=np.float32)

IN_DIM = 48    # 3*12 art + [prog, sin, cos, logDur, posInUtt, prevPau, nextPau, prevVcd, nextVcd, curStop, curFric, curVow]
HID_DIM = 128
NUM_LAYERS = 2
OUT_DIM = 40   # 28 hBandDb + 8 nBandDb + [amp, ap, microSt, vuv]

def build_fb_sharp(centers, bw_frac=0.16, bw_min=48.0):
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

FB_H = build_fb_sharp(VOX_H_HZ, bw_frac=0.16, bw_min=48.0)
FB_N = build_fb_sharp(VOX_N_HZ, bw_frac=0.28, bw_min=70.0)

def interp_f0_st(f0_arr, f0_ref):
    n = len(f0_arr)
    idx = np.where(f0_arr > 0)[0]
    if len(idx) == 0:
        return np.zeros(n, dtype=np.float32)
    vals = np.clip(12.0 * np.log2(f0_arr[idx] / f0_ref), -7.0, 7.0)
    # Smooth isolated single-frame pitch glitches via 3-tap median
    if len(vals) >= 3:
        v_sm = vals.copy()
        for k in range(1, len(vals) - 1):
            v_sm[k] = np.median(vals[k - 1:k + 2])
        vals = v_sm
    return np.interp(np.arange(n), idx, vals).astype(np.float32)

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
            skipped += 1; continue
        x, sr = read_wav(wp)
        if sr != SR or len(x) < WIN + HOP:
            skipped += 1; continue
        segs = parse_lab(lp)
        if len(segs) < 3:
            skipped += 1; continue

        for t0, t1, ph in segs:
            dms = (t1 - t0) * 1000.0
            if 10.0 <= dms <= 500.0:
                dur_by_ph.setdefault(ph, []).append(dms)

        n_fr = min(int(segs[-1][1] * 100), (len(x) - WIN) // HOP)
        if n_fr < 12:
            skipped += 1; continue

        X = np.zeros((n_fr, IN_DIM), dtype=np.float32)
        Y = np.zeros((n_fr, OUT_DIM), dtype=np.float32)
        f0_arr = np.zeros(n_fr, dtype=np.float32)
        rms_arr = np.zeros(n_fr, dtype=np.float32)

        si = 0
        for fi in range(n_fr):
            tc = (fi + 0.5) * 0.01
            while si + 1 < len(segs) and segs[si][1] <= tc:
                si += 1
            t0, t1, ph = segs[si]
            p_ph = segs[si - 1][2] if si > 0 else 'pau'
            n_ph = segs[si + 1][2] if si + 1 < len(segs) else 'pau'
            dur_ms = max(10.0, (t1 - t0) * 1000.0)
            prog = float(np.clip((tc - t0) / max(1e-4, t1 - t0), 0.0, 1.0))

            fr = x[fi * HOP:fi * HOP + WIN]
            rms_arr[fi] = float(np.sqrt(np.mean(fr * fr) + 1e-10))
            f0, ac_pk = estimate_f0_and_ac(fr, SR)
            f0_arr[fi] = f0
            if f0 > 0 and ac_pk > 0.45:
                voiced_f0s.append(f0)

            spec = np.abs(np.fft.rfft(fr * HANN, n=N_FFT)) ** 2
            h_e = np.dot(FB_H, spec)
            n_e = np.dot(FB_N, spec)
            h_db = 10.0 * np.log10(h_e + 1e-9)
            n_db = 10.0 * np.log10(n_e + 1e-9)
            h_db = np.clip(h_db - float(h_db.max()), -58.0, 0.0)
            # Clean decoupled noise spectral shape (aperiodicity predicted explicitly in Y[37])
            n_db = np.clip(n_db - float(n_db.max()), -58.0, 0.0)
            ap = float(np.clip(1.0 - ac_pk, 0.0, 1.0))

            pa = ART_MAP.get(p_ph, ART_ZERO)
            ca = ART_MAP.get(ph, ART_ZERO)
            na = ART_MAP.get(n_ph, ART_ZERO)
            X[fi, 0:12] = pa
            X[fi, 12:24] = ca
            X[fi, 24:36] = na
            X[fi, 36] = prog
            X[fi, 37] = math.sin(math.pi * prog)
            X[fi, 38] = math.cos(math.pi * prog)
            X[fi, 39] = math.log(dur_ms / 80.0)
            X[fi, 40] = float(fi) / max(1.0, float(n_fr - 1))
            X[fi, 41] = pa[11]  # prev is pause
            X[fi, 42] = na[11]  # next is pause
            X[fi, 43] = pa[9]   # prev is voiced
            X[fi, 44] = na[9]   # next is voiced
            X[fi, 45] = ca[4]   # cur is stop
            X[fi, 46] = ca[5]   # cur is fricative
            X[fi, 47] = ca[0]   # cur is vowel

            Y[fi, 0:28] = h_db
            Y[fi, 28:36] = n_db
            Y[fi, 37] = ap
            Y[fi, 39] = 1.0 if f0 > 0 else 0.0

        p95 = float(np.percentile(rms_arr, 95)) + 1e-6
        Y[:, 36] = np.clip(rms_arr / p95, 0.0, 1.2)
        f0_ref = 124.0
        Y[:, 38] = interp_f0_st(f0_arr, f0_ref)

        utts_x.append(X)
        utts_y.append(Y)

    dur_stats = {
        ph: {'count': len(v), 'median_ms': float(np.median(v)), 'mean_ms': float(np.mean(v))}
        for ph, v in sorted(dur_by_ph.items())
    }
    f0_med = float(np.median(voiced_f0s)) if voiced_f0s else 124.0
    print(f'Extracted {len(utts_x)} utterances ({sum(len(u) for u in utts_x)} frames), skipped={skipped}, median_f0={f0_med:.1f} Hz')
    return utts_x, utts_y, dur_stats, f0_med

class PnetGRUv2(nn.Module):
    """Exact 2-layer match to PlayerNet.h S88PNET2 Runner::stepLayer()."""
    def __init__(self, in_dim, hid_dim, out_dim, num_layers=2, drop=0.10):
        super().__init__()
        self.in_dim = in_dim
        self.hid_dim = hid_dim
        self.out_dim = out_dim
        self.num_layers = num_layers
        self.drop = nn.Dropout(drop)
        self.wih = nn.ModuleList()
        self.whh = nn.ModuleList()
        self.bh = nn.ModuleList()
        for l in range(num_layers):
            lin = in_dim if l == 0 else hid_dim
            self.wih.append(nn.ParameterList([nn.Parameter(torch.randn(hid_dim, lin) * (1.0 / math.sqrt(lin))) for _ in range(3)]))
            self.whh.append(nn.ParameterList([nn.Parameter(torch.randn(hid_dim, hid_dim) * (0.5 / math.sqrt(hid_dim))) for _ in range(3)]))
            b = nn.ParameterList([nn.Parameter(torch.zeros(hid_dim)) for _ in range(3)])
            b[0].data.fill_(0.5)
            self.bh.append(b)
        self.wout = nn.Parameter(torch.randn(out_dim, hid_dim) * (0.8 / math.sqrt(hid_dim)))
        self.bout = nn.Parameter(torch.zeros(out_dim))

    def forward(self, x):
        B, T, _ = x.shape
        hs = [torch.zeros(B, self.hid_dim, device=x.device, dtype=x.dtype) for _ in range(self.num_layers)]
        ys = []
        for t in range(T):
            cur = x[:, t, :]
            for l in range(self.num_layers):
                h = hs[l]
                z = torch.sigmoid(cur @ self.wih[l][0].t() + h @ self.whh[l][0].t() + self.bh[l][0])
                r = torch.sigmoid(cur @ self.wih[l][1].t() + h @ self.whh[l][1].t() + self.bh[l][1])
                n = torch.tanh(cur @ self.wih[l][2].t() + (r * h) @ self.whh[l][2].t() + self.bh[l][2])
                h = (1.0 - z) * n + z * h
                hs[l] = h
                cur = self.drop(h) if (self.training and l < self.num_layers - 1) else h
            ys.append(cur @ self.wout.t() + self.bout)
        return torch.stack(ys, dim=1)

def pack_qmat(buf, mat_np):
    max_abs = float(np.max(np.abs(mat_np)))
    scale = (max_abs / 127.0) if max_abs > 1e-8 else (1.0 / 127.0)
    q = np.clip(np.round(mat_np / scale), -127, 127).astype(np.int8)
    buf.extend(struct.pack('<f', scale))
    buf.extend(q.tobytes())

def export_s88pnet2(model, out_min, out_max, out_path):
    buf = bytearray()
    buf.extend(b'S88PNET2')
    # version=2, role=0(VOX), inDim, hidDim, outDim, rateHz=100, numLayers, flags=1(linear clamped)
    buf.extend(struct.pack('<HHHHHHHH', 2, 0, model.in_dim, model.hid_dim, model.out_dim, 100, model.num_layers, 1))
    for l in range(model.num_layers):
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
    print(f'Wrote {out_path} ({len(buf)} bytes, S88PNET2 layers={model.num_layers}, in={model.in_dim}, hid={model.hid_dim}, out={model.out_dim})')

def write_bands_header(out_path, f0_med):
    h_str = ', '.join(f'{v:.1f}f' for v in VOX_H_HZ)
    lines = [
        '// Auto-generated by tools/vox2_train/train_vox_v3.py',
        '#pragma once',
        'namespace s88 {',
        f'constexpr int VOX_V3_H_BANDS = {len(VOX_H_HZ)};',
        f'constexpr float VOX_V3_MEDIAN_F0 = {f0_med:.2f}f;',
        f'constexpr float VOX_V3_H_HZ[VOX_V3_H_BANDS] = {{ {h_str} }};',
        '} // namespace s88',
    ]
    with open(out_path, 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines) + '\n')
    print(f'Wrote {out_path}')

def make_chunks(utts_x, utts_y, seq_len=120, stride=60):
    xs, ys, ms = [], [], []
    for X, Y in zip(utts_x, utts_y):
        n = len(X)
        if n < 24: continue
        for s in range(0, n, stride):
            e = min(n, s + seq_len)
            if e - s < 24: continue
            xp = np.zeros((seq_len, X.shape[1]), dtype=np.float32)
            yp = np.zeros((seq_len, Y.shape[1]), dtype=np.float32)
            mk = np.zeros((seq_len, 1), dtype=np.float32)
            xp[:e - s] = X[s:e]
            yp[:e - s] = Y[s:e]
            mk[:e - s, 0] = 1.0
            xs.append(xp); ys.append(yp); ms.append(mk)
    return np.stack(xs), np.stack(ys), np.stack(ms)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--corpus', required=True)
    ap.add_argument('--out-card', default='ui/cards/vox-ml-v3.bin')
    ap.add_argument('--out-durs', default='src/stellate88/VoxRealDurs.h')
    ap.add_argument('--out-bands', default='src/stellate88/VoxV3Bands.h')
    ap.add_argument('--epochs', type=int, default=45)
    ap.add_argument('--batch', type=int, default=64)
    args = ap.parse_args()

    t0 = time.time()
    utts_x, utts_y, dur_stats, f0_med = extract_corpus(args.corpus)
    write_durs_header(dur_stats, f0_med, args.out_durs)
    write_bands_header(args.out_bands, f0_med)

    out_min = np.array([-58.0] * 28 + [-58.0] * 8 + [0.0, 0.0, -7.0, 0.0], dtype=np.float32)
    out_max = np.array([0.0] * 28 + [0.0] * 8 + [1.2, 1.0, 7.0, 1.0], dtype=np.float32)

    # Keep arctic_a0003 held out in val (index 2) so we can evaluate fairly on unseen speech!
    val_idx = set(range(len(utts_x) - 60, len(utts_x))) | {2}
    tr_ux = [utts_x[i] for i in range(len(utts_x)) if i not in val_idx]
    tr_uy = [utts_y[i] for i in range(len(utts_y)) if i not in val_idx]
    va_ux = [utts_x[i] for i in sorted(val_idx)]
    va_uy = [utts_y[i] for i in sorted(val_idx)]

    tr_x, tr_y, tr_m = make_chunks(tr_ux, tr_uy, seq_len=120, stride=50)
    va_x, va_y, va_m = make_chunks(va_ux, va_uy, seq_len=120, stride=60)
    print(f'Chunks: train={tr_x.shape}, val={va_x.shape} ({time.time()-t0:.1f}s)')

    device = torch.device('mps' if torch.backends.mps.is_available() else 'cpu')
    print(f'Training S88PNET2 (2x{HID_DIM}) on {device}...')
    model = PnetGRUv2(IN_DIM, HID_DIM, OUT_DIM, NUM_LAYERS, drop=0.10).to(device)

    # Masked weighted MSE balancing 28 hBands, 8 nBands, amp, ap, F0 st contour, and vuv
    ch_w = np.array([1.0 / 16.0] * 28 + [1.0 / 20.0] * 8 + [2.6, 2.0, 0.55, 2.2], dtype=np.float32)
    ch_w_t = torch.from_numpy(ch_w).to(device)

    tr_xt = torch.from_numpy(tr_x); tr_yt = torch.from_numpy(tr_y); tr_mt = torch.from_numpy(tr_m)
    va_xt = torch.from_numpy(va_x).to(device); va_yt = torch.from_numpy(va_y).to(device); va_mt = torch.from_numpy(va_m).to(device)

    opt = torch.optim.AdamW(model.parameters(), lr=3.5e-3, weight_decay=1e-4)
    sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=args.epochs, eta_min=1.5e-4)

    N = len(tr_xt)
    best_vl = 1e9
    best_state = None
    for ep in range(1, args.epochs + 1):
        model.train()
        perm = torch.randperm(N)
        loss_sum = 0.0; steps = 0
        for i in range(0, N, args.batch):
            idx = perm[i:i + args.batch]
            xb = tr_xt[idx].to(device); yb = tr_yt[idx].to(device); mb = tr_mt[idx].to(device)
            pred = model(xb)
            diff = (pred - yb) * ch_w_t
            loss = (diff * diff * mb).sum() / (mb.sum() * OUT_DIM + 1e-6)
            opt.zero_grad(); loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 2.0)
            opt.step()
            loss_sum += float(loss.item()); steps += 1
        sched.step()
        if ep == 1 or ep % 5 == 0 or ep == args.epochs:
            model.eval()
            with torch.no_grad():
                vp = model(va_xt)
                vd = (vp - va_yt)
                vl = float(((vd * ch_w_t) ** 2 * va_mt).sum().item() / (va_mt.sum().item() * OUT_DIM + 1e-6))
                if vl < best_vl:
                    best_vl = vl
                    best_state = {k: v.detach().cpu().clone() for k, v in model.state_dict().items()}
                den = va_mt.sum().item() + 1e-6
                h_rmse = math.sqrt(float((vd[:, :, :28] ** 2 * va_mt).sum().item() / (den * 28)))
                n_rmse = math.sqrt(float((vd[:, :, 28:36] ** 2 * va_mt).sum().item() / (den * 8)))
                a_rmse = math.sqrt(float((vd[:, :, 36:37] ** 2 * va_mt).sum().item() / den))
                f_rmse = math.sqrt(float((vd[:, :, 38:39] ** 2 * va_mt).sum().item() / den))
                v_acc = float((((vp[:, :, 39:40] > 0.5).float() == va_yt[:, :, 39:40]).float() * va_mt).sum().item() / den)
                print(f'ep {ep:2d}/{args.epochs}  tr={loss_sum/steps:.4f}  val={vl:.4f}  h_dB={h_rmse:.2f}  n_dB={n_rmse:.2f}  amp={a_rmse:.3f}  f0_st={f_rmse:.2f}  vuv={100*v_acc:.1f}%  ({time.time()-t0:.1f}s)', flush=True)

    if best_state is not None:
        model.load_state_dict(best_state)
    export_s88pnet2(model, out_min, out_max, args.out_card)

if __name__ == '__main__':
    main()
