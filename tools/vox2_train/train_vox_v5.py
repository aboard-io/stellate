#!/usr/bin/env python3
"""VOX-ML v5: the trainer, a card of version 5 (PlayerNet.h). What it is for: docs/VOICE.md 10.

The labels, bands and critic are version 4's (train_vox_v4.py). New here:
  - a pitch net of its own, and a decoder that hears the pitch it makes: a sound's colour depends on its note
  - the pitch from the corpus's own marks of the larynx where they and the tracker differ
  - where each sound is in its phrase and its word; length and pitch held to the spread the speakers have
  - a stop's burst found in the recording, learned as a place in the stop, and given to the decoder as a clock
  - a wider decoder, a scale a row, and layers the GPU has built in
"""
import argparse, glob, math, os, struct, sys, time
from concurrent.futures import ProcessPoolExecutor
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import train_vox_v4 as v4
from extract_and_train import ART_MAP, ART_ZERO, parse_lab

P_DIM, ENC, PROJ, N_CONV, K_SIZE, EXTRA, HID, PIT = 32, 192, 128, 5, 5, 10, 512, 160
NH, NN, OUT = v4.N_H, v4.N_N, v4.OUT_DIM
A, AP, ST, VV = NH + NN, NH + NN + 1, NH + NN + 2, NH + NN + 3
STOPS = set('p t k b d g ch jh'.split())

def marks(path):
    if not os.path.exists(path):
        return None
    m = np.array([float(l.split()[0]) for l in open(path, encoding='latin1').read().split('EST_Header_End')[-1].split('\n') if l.strip()])
    return m if len(m) > 8 else None

def clean_pitch(x, sr, n_fr, fmin, fmax, m):
    """Pitch and breath a frame: the tracker's where the marks agree, else whichever is nearer the pitch around it."""
    f = np.zeros(n_fr, np.float32); pk = np.zeros(n_fr, np.float32); g = np.zeros(n_fr, np.float32)
    if m is not None:
        d = np.diff(m); at = (m[1:] + m[:-1]) / 2; r = 1 / np.maximum(d, 1e-4)
    for i in range(n_fr):
        f[i], pk[i] = v4.estimate_f0_ac_spk(x[i * v4.HOP:i * v4.HOP + v4.WIN], fmin, fmax)
        if m is not None:
            k = int(np.searchsorted(at, (i * v4.HOP + v4.WIN / 2) / sr)); g[i] = np.median(r[max(0, k - 2):k + 2]) if k else 0
    on = (f > 0) & (pk > 0.45)
    if m is None or on.sum() < 10:
        return f, pk
    st = lambda a, b: 12 * np.log2(np.maximum(a, 1) / np.maximum(b, 1))
    ok = on & (g > fmin) & (g < fmax) & (abs(st(f, g)) < 1.5); idx = np.nonzero(ok)[0]
    if len(idx) < 10:
        return f, pk
    for i in np.nonzero(on & ~ok)[0]:
        near = np.median(f[idx[np.argsort(abs(idx - i))[:15]]])
        c = [v for v in (f[i], g[i]) if fmin < v < fmax and abs(st(v, near)) < 6]
        f[i] = min(c, key=lambda v: abs(st(v, near))) if c else 0
    return f, pk

def burst_at(x, sr, t0, t1):
    """The moment in a stop its level leaps, as a share of its length; None where it does not (not released)."""
    a, b = int(t0 * sr), min(len(x), int(t1 * sr) + sr // 200); s = sr // 1000
    if b - a < 24 * s:
        return None
    e = np.convolve(np.diff(x[a:b], prepend=x[a]) ** 2, np.ones(5 * s), 'valid')[::s] + 1e-9
    if len(e) < 12:
        return None
    rise = 10 * np.log10(e[6:] / e[:-6]); k = int(np.argmax(rise))
    return float(np.clip((k + 6 + 2) / 1000 / (t1 - t0), 0.05, 0.95)) if rise[k] > 6 else None

def phrase_place(P):
    """Columns 25..30: how far into the phrase and from its end, the word's length and place, the last stressed syllable."""
    n = len(P); a = 0
    while a < n:
        if P[a, 11] > .5:
            a += 1; continue
        z = a
        while z < n and P[z, 11] < .5: z += 1
        words = sum(1 for p in range(a, z) if p == a or P[p, 13] > .5); last = max([p for p in range(a, z) if P[p, 12] > .5], default=-1)
        p, w = a, -1
        while p < z:
            q = p + 1
            while q < z and P[q, 13] < .5: q += 1
            w += 1
            for i in range(p, q):
                P[i, 25:30] = np.minimum(1, [(i - a) / 30, (z - 1 - i) / 30, (q - p) / 10, w / 10, (words - 1 - w) / 10])
            p = q
        p = last
        while p >= a and P[p, 12] > .5:
            P[p, 30] = 1
            if P[p, 15] > .5: break
            p -= 1
        a = z

def one(job):
    root, sid, base = job; short, d, fmin, fmax = v4.SPEAKERS[sid]; sdir = os.path.join(root, d)
    x, sr = v4.read_speech(sdir, base)
    if x is None or sr != v4.SR: return None
    segs = parse_lab(os.path.join(sdir, 'lab', base + '.lab'))
    if len(segs) < 4: return None
    m = marks(os.path.join(sdir, 'pm', base + '.pm')); t0 = 0.0
    if segs[0][2] == 'pau':
        t0 = segs[0][1]; x = x[int(t0 * sr):]; segs = [(a - t0, b - t0, p) for a, b, p in segs[1:]]
    if m is not None: m = m[m > t0] - t0
    utt = v4.parse_utt_ling(os.path.join(sdir, 'festival', 'utts', base + '.utt')) or []; n = len(segs)
    nf = min(int(segs[-1][1] * 100), (len(x) - v4.WIN) // v4.HOP)
    if nf < 16 or n > 220: return None
    P = np.zeros((n, P_DIM), np.float32); dur = np.zeros(n, np.float32); bur = np.full(n, -1, np.float32); ui = 0
    for i, (a, b, ph) in enumerate(segs):
        meta = (0,) * 6
        for off in range(0, min(4, len(utt) - ui)):
            if utt[ui + off][0] == ph: meta = utt[ui + off][2:]; ui += off + 1; break
        dur[i] = np.clip((b - a) * 1000, 15, 450); P[i, :12] = ART_MAP.get(ph, ART_ZERO)
        P[i, 12:17] = meta[:5]; P[i, 17:20] = [meta[5] == 1, meta[5] == 2, meta[5] == 3]; P[i, 20 + sid] = 1
        if ph in STOPS: bur[i] = burst_at(x, sr, a, b) or -1
    phrase_place(P)
    f0, pk = clean_pitch(x, sr, nf, fmin, fmax, m)
    idx = np.zeros(nf, np.int64); fx = np.zeros((nf, EXTRA), np.float32); Y = np.zeros((nf, OUT), np.float32); rms = np.zeros(nf, np.float32); si = 0
    short_w = 256 * v4.SR // 16000; sh = np.hanning(short_w); names = []
    for i in range(nf):
        tc = (i + .5) * .01
        while si + 1 < n and segs[si][1] <= tc: si += 1
        a, b, ph = segs[si]; prog = float(np.clip((tc - a) / max(1e-4, b - a), 0, 1)); idx[i] = si; names.append(ph); art = P[si]
        fx[i, :7] = [prog, math.sin(math.pi * prog), math.cos(math.pi * prog), math.log(dur[si] / 80), si / max(1, n - 1), art[11], art[9]]
        if ph in STOPS:
            ms = (prog - (bur[si] if bur[si] > 0 else 1)) * dur[si]; fx[i, 8] = np.clip(ms / 40, -1, 1); fx[i, 9] = math.exp(-ms / 12) if ms >= 0 else 0
        fr = x[i * v4.HOP:i * v4.HOP + v4.WIN]; rms[i] = np.sqrt(np.mean(fr * fr) + 1e-10)
        spec = np.abs(np.fft.rfft(fr * v4.HANN, n=v4.N_FFT)) ** 2; h = 10 * np.log10(v4.FB_H @ spec + 1e-9); q = 10 * np.log10(v4.FB_N @ spec + 1e-9)
        if ph in STOPS:   # a short window on the frame itself: a burst is over in less than the long one
            c = i * v4.HOP + v4.HOP // 2; s = x[max(0, c - short_w // 2):c + short_w // 2]
            if len(s) == short_w:
                rms[i] = np.sqrt(np.mean((s * sh) ** 2) * 2.67 + 1e-10); q = 10 * np.log10(v4.FB_N @ (np.abs(np.fft.rfft(s * sh, n=v4.N_FFT)) ** 2) + 1e-9)
        env = v4.voice_env(spec, f0[i]) if f0[i] > 0 and pk[i] > .45 else None
        if env is not None: h = env
        Y[i, :NH] = np.clip(h - h.max(), -58, 0); Y[i, NH:NH + NN] = np.clip(q - q.max(), -58, 0)
        Y[i, AP] = np.clip(1 - pk[i], 0, 1); Y[i, VV] = f0[i] > 0
    Y[:, A] = np.clip(rms / (np.percentile(rms, 95) + 1e-6), 0, 1.2)
    v4.engine_targets(Y, names, f0)
    son = np.array([p in v4.SONOR for p in names]); Y[son, AP] *= .3   # (what the refit did: a clear voice)
    return dict(base=base, spk=sid, P=P, ld=np.log(dur), bur=bur, idx=idx, fx=fx, Y=Y, f0=f0, on=(f0 > 0) & (pk > .45))

def init(sr): v4.use_rate(sr)

def extract(root, cache):
    if os.path.exists(cache): return torch.load(cache, weights_only=False)
    t = time.time(); jobs = [(root, s, os.path.splitext(os.path.basename(l))[0]) for s, (_, d, _, _) in enumerate(v4.SPEAKERS) for l in sorted(glob.glob(os.path.join(root, d, 'lab', 'arctic_*.lab')))]
    with ProcessPoolExecutor(initializer=init, initargs=(v4.SR,)) as ex: R = [r for r in ex.map(one, jobs, chunksize=16) if r]
    med = np.array([np.median(np.concatenate([r['f0'][r['on']] for r in R if r['spk'] == s])) for s in range(v4.N_SPK)], np.float32)
    for r in R: r['Y'][:, ST] = v4.interp_f0_st(np.where(r['on'], r['f0'], 0), med[r['spk']])
    D = dict(records=R, spk_f0=med); torch.save(D, cache); print(f'{len(R)} sentences read in {time.time()-t:.0f} s, pitches {med.round(1)}', flush=True); return D

class Net(nn.Module):
    def __init__(self, hid=HID, drop=.1):
        super().__init__()
        self.convs = nn.ModuleList([nn.Conv1d(P_DIM if l == 0 else ENC, ENC, K_SIZE, dilation=1 << l, padding=(K_SIZE // 2) << l) for l in range(N_CONV)])
        self.proj = nn.Linear(ENC, PROJ); self.dur = nn.Linear(ENC, 2); self.drop = nn.Dropout(drop)
        self.pitch = nn.GRU(PROJ + EXTRA, PIT, 1, batch_first=True); self.pit = nn.Linear(PIT, 1)
        self.dec = nn.GRU(PROJ + EXTRA + 2, hid, 2, batch_first=True, dropout=drop); self.out = nn.Linear(hid, OUT)
    def phrase(self, P):
        x = P.transpose(1, 2)
        for l, c in enumerate(self.convs):
            y = self.drop(torch.tanh(c(x))); x = y + x if l else y
        e = x.transpose(1, 2); return torch.tanh(self.proj(e)), self.dur(e)
    def forward(self, P, idx, fx, own, st=None, trust=None):
        """st: the recorded pitch, heard by the decoder where trust is 1; else its own"""
        code, d = self.phrase(P); x = torch.cat([torch.gather(code, 1, idx.unsqueeze(-1).expand(-1, -1, PROJ)), fx], -1)
        said = self.pit(self.drop(self.pitch(x)[0])).squeeze(-1); hear = said.detach().clamp(-9, 9)
        if st is not None: hear = trust * st + (1 - trust) * hear
        y = self.out(self.drop(self.dec(torch.cat([x, (hear / 6).unsqueeze(-1), (own.unsqueeze(1) + hear / 12).unsqueeze(-1)], -1))[0]))
        return torch.cat([y[:, :, :ST], said.unsqueeze(-1), y[:, :, VV:]], -1), d, code

def collate(b, med):
    B, p, t = len(b), max(len(r['P']) for r in b), max(len(r['Y']) for r in b)
    z = lambda *s: np.zeros(s, np.float32); P, ld, bu, pm, fx, Y, tm, w = z(B, p, P_DIM), z(B, p), z(B, p) - 1, z(B, p), z(B, t, EXTRA), z(B, t, OUT), z(B, t), z(B, t); ix = np.zeros((B, t), np.int64)
    for i, r in enumerate(b):
        n, m = len(r['P']), len(r['Y']); P[i, :n] = r['P']; ld[i, :n] = r['ld']; bu[i, :n] = r['bur']; pm[i, :n] = 1; fx[i, :m] = r['fx']; Y[i, :m] = r['Y']; tm[i, :m] = 1; ix[i, :m] = r['idx']
        a = r['P'][r['idx']]; w[i, :m] = 1 + 1.5 * a[:, 4] + .7 * a[:, 5]   # (stops and fricatives, short and most wrong, count for more)
    own = np.array([math.log2(med[r['spk']] / 150) for r in b], np.float32)
    return [torch.from_numpy(v) for v in (P, ld, bu, pm, ix, fx, Y, tm, w, own)]

def losses(y, d, Y, ld, bu, pm, tm, w):
    m = tm * w; n = m.sum(); M = m.unsqueeze(-1); mean = lambda e: (e * M).sum() / (n * e.shape[-1])
    h, g = y[:, :, :NH], Y[:, :, :NH]; e = (h - g) / 14; L = mean(.6 * e.abs() + .4 * e ** 2)
    L = L + .45 * mean(((h[:, :, 1:] - h[:, :, :-1]) - (g[:, :, 1:] - g[:, :, :-1])).abs() / 8)
    q = (tm[:, 1:] * tm[:, :-1]); Q = q.unsqueeze(-1); dt = lambda v: v[:, 1:] - v[:, :-1]
    L = L + .35 * ((dt(h) - dt(g)).abs() * Q).sum() / (Q.sum() * NH * 8)
    e = (y[:, :, NH:A] - Y[:, :, NH:A]) / 16; L = L + mean(.6 * e.abs() + .4 * e ** 2)
    e = y[:, :, A] - Y[:, :, A]; L = L + 2.6 * ((e.abs() + e * e) * m).sum() / n + ((dt(y[:, :, A]) - dt(Y[:, :, A])).abs() * q).sum() / q.sum()
    L = L + 2.2 * ((y[:, :, AP] - Y[:, :, AP]) ** 2 * m).sum() / n + 2.4 * ((y[:, :, VV] - Y[:, :, VV]) ** 2 * m).sum() / n
    v = (1 + 2 * Y[:, :, VV]) * tm; s, r = y[:, :, ST], Y[:, :, ST]; e = (s - r) / 3; L = L + .75 * ((.5 * e.abs() + .5 * e ** 2) * v).sum() / v.sum() + .5 * ((dt(s) - dt(r)).abs() * q).sum() / q.sum()
    sd = lambda a, k, D: (((a - ((a * k).sum(D, True) / (k.sum(D, True) + 1e-6))) ** 2 * k).sum(D) / (k.sum(D) + 1e-6) + 1e-3).sqrt()
    vo = tm * Y[:, :, VV]; L = L + .35 * (sd(s, vo, 1) - sd(r, vo, 1)).abs().mean()         # (each sentence's pitch moves as far as it was said)
    p = d[:, :, 0]; L = L + .65 * ((p - ld).abs() * pm).sum() / pm.sum() + 1.0 * (sd(p, pm, 1) - sd(ld, pm, 1)).abs().mean()   # (and its lengths)
    k = (bu > 0).float(); return L + .8 * ((torch.sigmoid(d[:, :, 1]) - bu).abs() * k).sum() / (k.sum() + 1e-6)

CAL = (1., .22, 4., .75)   # what the engine does to it: PlayerNet.h's cal[4], set against the recordings and by ear (VOICE.md 11)

def export(net, med, path, cal=CAL, hi=None):
    s = {k: v.detach().cpu().numpy().astype(np.float32) for k, v in net.state_dict().items()}; hid = net.dec.hidden_size; o = bytearray(b'S88VOX4\0')
    o += struct.pack('<16H', 5, 0, P_DIM, ENC, PROJ, N_CONV, K_SIZE, PROJ + EXTRA + 2, hid, 2, OUT, NH, NN, v4.N_SPK, 100, 1) + struct.pack('<4H', PIT, EXTRA, 0, 0) + struct.pack('<4f', *cal)
    vec = lambda a: np.asarray(a, '<f4').tobytes()
    def mat(m):
        sc = np.maximum(abs(m).max(1), 1e-8) / 127; return vec(sc) + np.clip(np.round(m / sc[:, None]), -127, 127).astype(np.int8).tobytes()
    o += vec(v4.VOX4_H_HZ) + vec(v4.VOX4_N_HZ) + vec(med)
    for l in range(N_CONV): o += mat(s[f'convs.{l}.weight'].transpose(0, 2, 1).reshape(ENC, -1)) + vec(s[f'convs.{l}.bias'])
    o += mat(s['proj.weight']) + vec(s['proj.bias']) + mat(s['dur.weight']) + vec(s['dur.bias'])
    def gru(n, l):   # (r, z, n; the layer's own two biases are one for r and z)
        a, b = s[f'{n}.bias_ih_l{l}'], s[f'{n}.bias_hh_l{l}']; H = len(a) // 3; g = a.copy(); g[:2 * H] += b[:2 * H]
        return mat(s[f'{n}.weight_ih_l{l}']) + mat(s[f'{n}.weight_hh_l{l}']) + vec(g) + vec(b[2 * H:])
    o += gru('pitch', 0) + mat(s['pit.weight']) + vec(s['pit.bias']) + gru('dec', 0) + gru('dec', 1) + mat(s['out.weight']) + vec(s['out.bias'])
    o += vec([-72.] * (NH + NN) + [0., 0., -9., 0.]) + vec([12.] * (NH + NN) + [1.2, 1., 9., 1.]); open(path, 'wb').write(o); return len(o)

def main():
    a = argparse.ArgumentParser(); a.add_argument('--corpus-root', default='build/vox-corpus'); a.add_argument('--cache', default='build/vox-corpus/v6_cache.pt'); a.add_argument('--out-card', default='build/vox-ml-v5.bin')
    a.add_argument('--epochs', type=int, default=60); a.add_argument('--batch', type=int, default=32); a.add_argument('--lr', type=float, default=1.5e-3); a.add_argument('--hid', type=int, default=HID); a.add_argument('--adv', type=float, default=.12); a.add_argument('--adv-from', type=int, default=12); a.add_argument('--limit', type=int, default=0); a = a.parse_args()
    t0 = time.time(); v4.use_rate(v4.corpus_rate(a.corpus_root)); D = extract(a.corpus_root, a.cache); R, med = D['records'], D['spk_f0']; torch.manual_seed(1); rng = np.random.default_rng(42)
    keep = {s: set(r['base'] for r in [r for r in R if r['spk'] == s][-40:]) | {'arctic_a0003'} for s in range(v4.N_SPK)}; held = set().union(*keep.values())   # (kept back from every speaker)
    va = [r for r in R if r['base'] in held]; tr = [r for r in R if r['base'] not in held]; tr = tr[:a.limit] if a.limit else tr
    dev = 'mps' if torch.backends.mps.is_available() else 'cpu'; net = Net(a.hid).to(dev); critic = v4.Critic(); critic.cond = nn.Linear(PROJ, NH + NN); critic = critic.to(dev)
    with torch.no_grad():   # (it begins at the average frame, not at silence)
        T = torch.from_numpy(np.concatenate([r['Y'] for r in tr[::9]])); net.out.bias.copy_(T.mean(0).to(dev)); net.out.weight[:NH + NN] *= 8; net.dur.bias[0] = float(np.mean(np.concatenate([r['ld'] for r in tr[::9]])))
    print(f'{len(tr)} sentences, {len(va)} kept back; {sum(p.numel() for p in net.parameters()):,} weights on {dev}', flush=True)
    opt = torch.optim.AdamW(net.parameters(), lr=a.lr, weight_decay=2e-4); co = torch.optim.AdamW(critic.parameters(), lr=2e-4, betas=(.5, .9)); steps = a.epochs * math.ceil(len(tr) / a.batch)
    sch = torch.optim.lr_scheduler.OneCycleLR(opt, a.lr, total_steps=steps, pct_start=.06, div_factor=10, final_div_factor=30); K = NH + NN
    for ep in range(1, a.epochs + 1):
        net.train(); order = sorted(range(len(tr)), key=lambda i: len(tr[i]['Y']) + int(rng.integers(-40, 41))); bs = [order[i:i + a.batch] for i in range(0, len(order), a.batch)]; rng.shuffle(bs); tot = 0.
        for b in bs:
            P, ld, bu, pm, ix, fx, Y, tm, w, own = [v.to(dev) for v in collate([tr[i] for i in b], med)]
            trust = (torch.rand(len(b), 1, device=dev) < .7).float(); y, d, code = net(P, ix, fx, own, Y[:, :, ST] + .25 * torch.randn(len(b), 1, device=dev), trust)
            L = losses(y, d, Y, ld, bu, pm, tm, w) + .5 * v4.variance_loss(y, Y, tm)
            if a.adv > 0 and ep >= a.adv_from:
                m = tm.unsqueeze(-1); c = torch.gather(code.detach(), 1, ix.unsqueeze(-1).expand(-1, -1, PROJ)); real, fake = Y[:, :, :K] * m, y[:, :, :K] * m
                dl = ((critic(real, c)[0] - 1) ** 2).mean() + (critic(fake.detach(), c)[0] ** 2).mean(); co.zero_grad(); dl.backward(); co.step()
                g, ff = critic(fake, c)
                with torch.no_grad(): fr = critic(real, c)[1]
                L = L + a.adv * (((g - 1) ** 2).mean() + 2 * sum((p - q).abs().mean() for p, q in zip(ff, fr)))
            opt.zero_grad(); L.backward(); torch.nn.utils.clip_grad_norm_(net.parameters(), 1.); opt.step(); sch.step(); tot += float(L.detach())
        if not math.isfinite(tot): raise SystemExit('the loss is not a number')
        if ep in (1, 2) or ep % 5 == 0 or ep == a.epochs:
            print(f'ep {ep:2d}/{a.epochs} train {tot/len(bs):.3f} ' + report(net, va, med, dev) + f' ({time.time()-t0:.0f} s)', flush=True); export(net, med, a.out_card)
            torch.save(dict(state={k: v.cpu() for k, v in net.state_dict().items()}, hid=a.hid, spk_f0=med), os.path.splitext(a.out_card)[0] + '.pt')
    print('wrote', a.out_card, os.path.getsize(a.out_card), 'bytes')

def report(net, va, med, dev):
    """Its own pitch and lengths, on the sentences kept back, as the engine will say them."""
    net.eval(); y_, Y_, s_, l_, L_, B_ = [], [], [], [], [], []
    with torch.no_grad():
        for i in range(0, len(va), 32):
            P, ld, bu, pm, ix, fx, Y, tm, w, own = [v.to(dev) for v in collate(va[i:i + 32], med)]; y, d, _ = net(P, ix, fx, own); k = tm > 0; p = pm > 0; b = bu > 0
            y_.append(y[k].cpu()); Y_.append(Y[k].cpu()); s_.append(torch.gather(P[:, :, 4], 1, ix)[k].cpu()); l_.append(d[:, :, 0][p].cpu()); L_.append(ld[p].cpu()); B_.append(((torch.sigmoid(d[:, :, 1]) - bu)[b].abs() * ld[b].exp()).cpu())
    y, Y, s, l, L = map(torch.cat, (y_, Y_, s_, l_, L_)); v = (Y[:, VV] > .5) & (s < .5); st = s > .5; r = lambda e: float((e ** 2).mean().sqrt()); c = lambda a, b: float(torch.corrcoef(torch.stack([a, b]))[0, 1])
    return (f"voiced {r(y[v][:, :NH] - Y[v][:, :NH]):.2f} dB, stops' noise {r(y[st][:, NH:A] - Y[st][:, NH:A]):.2f} dB, their level {c(y[st][:, A], Y[st][:, A]):.2f}; pitch {r(y[v][:, ST] - Y[v][:, ST]):.2f} st, follows {c(y[v][:, ST], Y[v][:, ST]):.2f}, spread {float(y[v][:, ST].std() / Y[v][:, ST].std()):.2f}; "
            f"lengths follow {c(l, L):.2f}, spread {float(l.std() / L.std()):.2f}; bursts {float(torch.cat(B_).mean()):.1f} ms off")
if __name__ == '__main__': main()
