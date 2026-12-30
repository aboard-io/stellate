"""PLUCK LAB, the tabla: each stroke's modes from fifty recordings of it (tabla-zenodo, read only), and how one stroke differs
from the next (src/stellate88/Struck.h: ph, wander, vary...).

  python tabla.py [NAME...]      writes fitted/tabla_NAME.json for each; then table.py tabla_NAME...

A drum owns its modes and a stroke their sizes. So the poles are found once, in all fifty at once (ESPRIT over one covariance),
and then every recording's own sizes and phases by least squares. What is written: the median size of each mode, its phase in
the most typical stroke, the way the fifty differ most (their first principal axis: PLACE 0, .5 and 1 are 1.5 deviations to
either side of the middle), and what is left of the difference as deviations. No sample of a recording is kept."""
import glob, json, os, re, sys
import numpy as np
import scipy.fft as sfft
from scipy.signal import butter, hilbert, sosfiltfilt
from refs import reference_root, SR, load
HERE = os.path.dirname(os.path.abspath(__file__)); K = 64; U = 440 * 2 ** (-8 / 12)     # (key 61: the note the dayan's 2nd, 3rd... stand over)
# the recordings (bol, first, last: one drum in one room), what their pitch is read from, and what is under the drum: the table and the room
BOLS = dict(na=dict(at=53, bol='Na', take=(6, 50), read=(790, 850), h=3, low=150),
            tin=dict(at=54, bol='N', take=(1, 50), read=(790, 825), h=3, low=150),
            tun=dict(at=30, bol='Di', take=(6, 30), read=(290, 325), h=1.1375, low=90),
            te=dict(at=31, bol='Ti', take=(1, 50), unit=263.5, low=120),
            re=dict(at=52, bol='Tr', take=(1, 50), unit=259., low=130),
            ta=dict(at=55, bol='Ta', take=(1, 50), unit=263.5, low=130),
            ge=dict(at=56, bol='Ge', take=(6, 50), unit=262., low=60, bend=(70, 150)),
            ke=dict(at=57, bol='Ka', take=(6, 50), unit=262., low=75))


def cut(x, n=24000):                    # from the blow: the first sample past a thirtieth of the peak
    x = sosfiltfilt(butter(2, 45, 'high', fs=SR, output='sos'), np.pad(np.asarray(x, float), (4800, 100)))[4800:-100]; a = np.abs(x); p = a.max()
    j = int(np.argmax(a > .15 * p)); i = j
    while j > 0 and i - j < 240 and a[max(0, j - 24):j].max() > .03 * p: j -= 8
    j = max(0, j); y = x[j:j + n]; return np.pad(y, (0, n - len(y))), len(y)


def peak(x, lo, hi):
    y = x[1440:13440]; X = abs(sfft.rfft(y * np.hanning(24000)[12000:], 1 << 19)); f = np.arange(len(X)) * SR / (1 << 19); return f[np.argmax(X * ((f > lo) & (f < hi)))]


def takes(S):
    Y, L, B = [], [], []
    for f in sorted(glob.glob(os.path.join(reference_root(), 'drums/tabla-zenodo', S['bol'] + '_Test*.wav'))):
        if S['take'][0] <= int(re.search(r'(\d+)\.wav', f)[1]) <= S['take'][1]: y, l = cut(load(f)); Y.append(y); L.append(l)
    Y, L = np.array(Y), np.array(L); u = np.array([peak(y, *S['read']) / S['h'] if 'read' in S else S['unit'] for y in Y])
    if 'bend' in S:                     # (the heel of the hand: each stroke's own glide, taken out before its modes are sought)
        so = butter(3, S['bend'], 'band', fs=SR, output='sos'); t = np.arange(24000) / SR; q = np.arange(int(.02 * SR), int(.4 * SR), 48); C = []
        for i, y in enumerate(Y):
            z = np.unwrap(np.angle(hilbert(sosfiltfilt(so, np.pad(y, 4800)))[4800:-4800])); f = (z[q + 480] - z[q - 480]) / (2 * np.pi * 960 / SR); C.append(f)
        C = 1200 * np.log2(np.array(C) / 100); m = np.median(C, 0); best = None
        for tau in np.arange(.03, .2, .005):
            A = np.stack([np.ones(len(q)), np.exp(-q / SR / tau)], 1); p = np.linalg.lstsq(A, m, rcond=None)[0]; r = np.abs(A @ p - m).sum()
            if best is None or r < best[0]: best = (r, tau, p)
        tau = best[1]; A = np.stack([np.ones(len(q)), np.exp(-q / SR / tau)], 1); G = np.linalg.lstsq(A, C.T, rcond=None)[0]; B = [float(np.median(G[1])), tau * 1000, float(G[0].std()), float(G[1].std())]
        for i, y in enumerate(Y):
            ph = np.cumsum(2 ** ((np.clip(G[1][i], 0, 400) * np.exp(-t / tau) + G[0][i] - np.median(G[0])) / 1200)) / SR; Y[i] = np.interp(t, ph, y, right=0); L[i] = min(L[i], int(ph[L[i] - 1] * SR))
    Z = []
    for y, l, v in zip(Y, L, u): r = v / U; Z.append(np.interp(np.arange(24000) * (1 / r), np.arange(24000), y, right=0)) # (every drum at one pitch)
    return np.array(Z), (L * u / U).astype(int), B, u


def poles(Y, L, lo=45, hi=15000, most=8, tol=.02):
    N = 1 << 17; F = sfft.fft(Y, N, axis=1); C = []; c = lo * 1.25
    while c < hi:
        w = max(80., .16 * c); k = int(round(c * N / SR)); M = int(2 ** np.ceil(np.log2(3 * w * N / SR)))
        if k - M // 2 < 1: M = 2 * (k - 1)
        f = np.arange(-(M // 2), M - M // 2) * SR / N; fs = SR * M / N
        z = sfft.ifft(sfft.ifftshift(F[:, k - M // 2:k - M // 2 + M] * np.exp(-.5 * (f / (.62 * w)) ** 4), axes=1), axis=1) * M / N * 2
        m = int(np.clip(.03 * fs * (1 if w > 300 else 1.6), 10, 90)); q = int(.18 / w * fs); R = np.zeros((m + 1, m + 1), complex)
        for y, l in zip(z, L):
            y = y[q:max(q + 2 * m + 4, int(min(l / SR - .01, .48) * fs))]; H = np.lib.stride_tricks.sliding_window_view(y, m + 1) / (np.linalg.norm(y) + 1e-9); R += H.conj().T @ H
        ev, V = np.linalg.eigh(R); ev, V = ev[::-1], V[:, ::-1]; V = V[:, :int(np.clip((ev > ev[0] * tol ** 2).sum(), 1, most))].conj()
        for v in np.linalg.eigvals(np.linalg.lstsq(V[:-1], V[1:], rcond=None)[0]):
            if abs(v) < 1e-6: continue
            fr = k * SR / N + np.angle(v) * fs / 2 / np.pi; d = -np.log(abs(v)) * fs
            if c - w / 2 <= fr < c + w / 2 and -1 < d < 1500: C.append((fr, max(d, 2.)))
        c += w
    return np.array(sorted(C))


def sizes(Y, P, n, ridge=1e-3):         # each stroke's own: cosines, then sines
    t = np.arange(n) / SR; E = np.exp(-np.outer(t, P[:, 1])); ph = 2 * np.pi * np.outer(t, P[:, 0]); A = np.concatenate([E * np.cos(ph), E * np.sin(ph)], 1)
    G = A.T @ A; s = np.sqrt(np.diag(G)) + 1e-12; a = np.linalg.solve(G / np.outer(s, s) + ridge * np.eye(len(s)), (A.T @ Y[:, :n].T) / s[:, None]) / s[:, None]; return a.T, (A @ a).T


def choose(Y, P, n):
    while True:                         # (two that lie closer than their own width are one)
        a, _ = sizes(Y, P, n); m = len(P); E = np.median((a ** 2).reshape(len(Y), 2, m).sum(1) / (2 * P[:, 1] + 8), 0) / (24.7 * (1 + .00437 * P[:, 0])); out = None
        for i in range(m - 1):
            if P[i + 1, 0] - P[i, 0] < .06 * (P[i, 1] + P[i + 1, 1]): out = i if E[i] < E[i + 1] else i + 1; break
        if out is None: break
        P = np.delete(P, out, 0)
    while len(P) > K:
        a, _ = sizes(Y, P, n); m = len(P); E = np.median((a ** 2).reshape(len(Y), 2, m).sum(1) / (2 * P[:, 1] + 8), 0) / (24.7 * (1 + .00437 * P[:, 0])); P = P[np.sort(np.argsort(-E)[:max(K, int(m * .85))])]
    return P


def dust(Y, P, g, n):
    """what the modes leave out, where they lie too close to be told apart: the nail and the skin's slap over 700 Hz. By half octaves,
    the median power of the strokes less the modes' own, as one fall: gone in some milliseconds, as measured, and no hiss after"""
    N = 1 << 16; X = sfft.rfft(Y, N, axis=1); f = np.arange(X.shape[1]) * SR / N; E = np.array([0, 2, 5, 10, 18, 30, 50, 80]) * 48; t = (E[1:] + E[:-1]) / 2 / SR; band, fast = [], []
    for b in 125 * 2 ** (np.arange(16) / 2):
        lo, hi = b * 2 ** -.25, b * 2 ** .25
        if not 700 < b < 15000: band.append(-200.); fast.append(60.); continue
        z = sfft.irfft(X * ((f >= lo) & (f < hi)), N, axis=1)[:, :E[-1]] ** 2; real = np.median([np.diff(np.concatenate([[0], np.cumsum(q)])[E]) / np.diff(E) for q in z], 0)
        i = (P[:, 0] >= lo) & (P[:, 0] < hi); have = np.array([(g[i] ** 2 / 2 * np.exp(-2 * P[i, 1] * v)).sum() for v in t]); need = np.maximum(real - have, real * .02); w = need * np.diff(E)
        if ((np.minimum(have, real) * np.diff(E)).sum() > .6 * (real * np.diff(E)).sum()): band.append(-200.); fast.append(60.); continue  # (partials, and quiet between them)
        best = min((((w / w.sum()) * np.abs(o := np.log(need) + 2 * d * t - np.average(np.log(need) + 2 * d * t, weights=w))).sum(), d, np.average(np.log(need) + 2 * d * t, weights=w)) for d in np.geomspace(20, 700, 60))
        fast.append(float(best[1])); band.append(float(10 * best[2] / np.log(10) + 3))
    return band, fast


def windows(Y):                          # median dB by half octave, 0-4, 4-10, 10-20 and 20-40 ms, each stroke at one loudness
    N = 1 << 16; Y = np.array([y[:9600] / np.sqrt((y[:7200] ** 2).sum()) for y in Y]); X = sfft.rfft(np.pad(Y, ((0, 0), (480, 0))), N, axis=1); f = np.arange(X.shape[1]) * SR / N; E = 480 + np.array([0, 4, 10, 20, 40]) * 48; out = []
    for b in 125 * 2 ** (np.arange(16) / 2):
        z = np.cumsum(sfft.irfft(X * ((f >= b * 2 ** -.25) & (f < b * 2 ** .25)), N, axis=1) ** 2, 1)[:, E]; out.append(np.median(10 * np.log10(np.diff(z, axis=1) / np.diff(E) + 1e-13), 0))
    return np.array(out)


def hear(S, prof, n=16):
    import drumfit as d, lab
    f = os.path.join(lab.LAB, 'skin_tabla_%s.txt' % S['bol']); d.text(prof, f)
    return [cut(y[480:])[0] for y in lab.render([dict(type='STRUCK', model=S['at'], key=61, vel=.63, posY=63.5, damp=50, secs=.6, seed=i + 1) for i in range(n)], probe='probe_d', args=['--skin', str(S['at']), f])]


def level(S, prof, Y):
    """the dust's bands and the modes' sizes brought to the recordings by listening to the whole: a band's skirt lies over its neighbours"""
    from likeness import TW, picture
    tone = lambda Z: np.median([picture(y)[1] for y in Z], 0); fine = tone(Y); prof = json.loads(prof); real = windows(Y); hz = np.array(prof['hz']); m = int(prof['nMode'][0]); best = None
    for turn in range(12):
        H = hear(S, dict(prof, glide=[0.])); ours = windows(H); off = fine - tone(H); d = real - ours; w = np.clip((real - real.max() + 50) / 25, 0, 1); v = np.clip((fine + 40) / 25, 0, 1); score = float((w * np.abs(d)).sum() / w.sum() + (v * np.abs(off)).sum() / v.sum())
        if best is None or score < best[0]: best = (score, json.dumps(prof))
        for b in range(16):
            f = 125 * 2 ** (b / 2); e = d[b]; u = w[b] + .02; low = float((e[:3] * u[:3]).sum() / u[:3].sum())
            if prof['band'][b] > -150:
                for i in range(3): prof['band'][i * 16 + b] = float(np.clip(prof['band'][i * 16 + b] + np.clip(.6 * low, -8, 6), -90, 20))
                slope = (e[2] - e[0]) if real[b][2] > real.max() - 48 else 0; prof['fast'][b] = float(np.clip(prof['fast'][b] * np.exp(-np.clip(.04 * slope, -.3, .3)), 25, 900)); prof['slow'][b] = prof['fast'][b]
        for j in range(m):              # (each mode by its own twelfth of an octave)
            t = float(np.interp(np.log2(hz[j]), np.log2(TW), off)) if hz[j] < 5000 else float(np.interp(np.log2(hz[j] / 125) * 2, np.arange(16), d[:, 0]))
            for i in range(3): prof['g'][i * K + j] *= 10 ** (np.clip(.4 * t, -3, 3) / 20)
    return best


def make(name):
    S = BOLS[name]; Y, L, B, u = takes(S); lvl = np.sqrt((Y[:, :7200] ** 2).mean(1)); Y = Y / lvl[:, None] * .1
    so = butter(4, S['low'] * U / np.median(u), 'high', fs=SR, output='sos'); from scipy.signal import sosfilt; Y = sosfilt(so, Y)
    n = int(np.clip(np.percentile(L, 20) - 200, 3000, 21000)); P = choose(Y, poles(Y, L), n); a, R = sizes(Y, P, n); m = len(P); Q = np.hypot(a[:, :m], a[:, m:]); left = lambda i, j: float(np.median(10 * np.log10(((Y[:, i:j] - R[:, i:j]) ** 2).sum(1) / (Y[:, i:j] ** 2).sum(1))))
    q = 20 * np.log10(Q + 1e-7); mid = np.median(q, 0); D = np.clip(q - mid, -14, 14); w = np.clip((mid - mid.max() + 36) / 24, 0, 1)
    Z = D * w; Z = Z - Z.mean(0); _, s, V = np.linalg.svd(Z, full_matrices=False); score = Z @ V[0]; axis = (D * score[:, None]).sum(0) / (score ** 2).sum() * score.std(); rest = D - np.outer(score / score.std(), axis)
    if (axis * w * np.log2(P[:, 0] / 700)).sum() > 0: axis = -axis                                # (PLACE 1 is the darker side)
    dev = float(np.sqrt((w[None] * rest ** 2).sum() / (w.sum() * len(D)))); typ = int(np.argmin(((D * w) ** 2).sum(1)))
    ph = np.arctan2(a[typ, :m], a[typ, m:]); ph = np.where(np.abs(ph) < 1e-3, 1e-3, ph); g = np.array([10 ** ((mid + e * 1.5 * axis) / 20) for e in (-1, 0, 1)])
    band, fast = dust(Y, P, g[1], n)
    # how long it rings, from stroke to stroke
    T = np.array([np.sum(np.arange(n) * y[:n] ** 2) / np.sum(y[:n] ** 2) for y in Y]); slack = float((20 * np.log10(T)).std())
    pad = lambda v: np.concatenate([v, np.zeros(K - m)]).tolist()
    prof = dict(key=[61], nMode=[m], nStroke=[3], hz=pad(P[:, 0]), loss=pad(P[:, 1]), g=sum([pad(x) for x in g], []), dead=[1, 1, 1], band=band * 3, rise=[.05] * 16, fast=fast, slow=fast, slowDb=[-60.] * 16,
                fc=[1400., 2400., 3600.], lev=[-14., 0., 5.5], tilt=[0], glide=[B[0] if B else 0], wire=[0], grains=[0], gain=[1], contact=[0],
                ph=pad(ph), wander=[1 / 3], vary=[dev * .5], varyLoss=[min(slack, 1.5)], varyCents=[B[2] * .5 if B else 3.], top=[0.], glideMs=[B[1] if B else 0])
    best = min(((*level(S, json.dumps(dict(prof, top=[v])), Y), v) for v in (0., 4200., 6000., 8500., 12000.)), key=lambda b: b[0]); prof = json.loads(best[1]); print('     bands and tone: %.1f dB off, top %d Hz' % (best[0], best[2]))
    prof = {k: [float('%.5g' % x) for x in v] for k, v in prof.items()}
    json.dump(dict(name='tabla_' + name, at=S['at'], note='%d strokes of %s, tools/pluck/tabla.py' % (len(Y), S['bol']), prof=prof), open(os.path.join(HERE, 'fitted/tabla_%s.json' % name), 'w'))
    print('%-4s %d strokes, %d modes; left over 0-5 ms %.1f, 5-30 %.1f, 30-150 %.1f dB; axis %.1f dB, rest %.1f dB, ring sd %.1f dB, glide %s' % (name, len(Y), m, left(0, 240), left(240, 1440), left(1440, min(n, 7200)), np.sqrt((w * axis ** 2).sum() / w.sum()), dev, slack, np.round(B, 1)))


if __name__ == '__main__':
    for name in sys.argv[1:] or BOLS: make(name)
