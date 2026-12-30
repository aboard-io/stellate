"""PLUCK LAB, the struck fit: one drum, cymbal or rattle fitted to its recordings, unattended (src/stellate88/Struck.h).

  python drumfit.py NAME [--budget SECONDS] [--ship]

Measured: the modes of each stroke (its loudest partials taken out one by one, each a frequency, a loss and a size), and
what the modes leave, as the dense part's bands with their rise and two falls. Searched by rendering, against the judge:
the blow's corners and levels by dynamic, the tension's glide, the dense part's size, tilt and falls. One stroke in four
is held out: never fitted."""
import glob, json, os, re, sys, time
import numpy as np
import scipy.fft as sfft
from scipy.signal import butter, sosfilt, sosfiltfilt
import lab
from refs import reference_root, SR, ROOT, load, onset, clean
from skins import SKIN

NMODE, NBAND, NSTROKE = 64, 16, 3
BHZ = 125 * 2 ** (np.arange(NBAND) / 2)
WORD = dict(ppp=.14, pp=.26, p=.35, mp=.45, mf=.63, f=.76, ff=.88, fff=1.0)
FIT = os.path.join(ROOT, 'tools/pluck/fitted')


def unhum(x, hz=50.):
    """the mains' hum taken out: its steady harmonics, by least squares over the end of the stroke, where the skin has nearly died"""
    n = len(x); a = int(max(.12 * SR, n - .3 * SR)); b = n - int(.03 * SR)
    if b - a < .2 * SR: return x
    t = np.arange(n) / SR; w = 2 * np.pi * hz * np.outer(t, [1, 2, 3, 5, 7, 9]); A = np.concatenate([np.cos(w), np.sin(w)], 1)
    return (x - A @ np.linalg.lstsq(A[a:b], x[a:b], rcond=None)[0]).astype(np.float32)


def strokes(S):
    out = []
    n = len(S['strokes'])
    for si, (pat, rx) in enumerate(S['strokes']):
        fs = sorted({f for p in pat.split('|') for f in glob.glob(os.path.join(reference_root(), 'drums', p), recursive=True)})
        lay = []
        for f in fs:
            m = re.search(rx, os.path.basename(f)) if rx else None
            lay.append(next((g for g in m.groups() if g), None) if m else None)
        nums = sorted({int(l) for l in lay if l and l.isdigit()})
        take = []
        for f, l in zip(fs, lay):
            if rx and l is None: continue
            v = .63 if l is None else (WORD[l] if not l.isdigit() else (.26 + .62 * nums.index(int(l)) / max(1, len(nums) - 1)))
            take.append((v, f))
        take.sort()
        if len(take) > 34: take = [take[i] for i in np.linspace(0, len(take) - 1, 34).astype(int)]
        for i, (v, f) in enumerate(take):
            x = clean(load(f), 60); x = unhum(x) if S.get('hum') else x; x = sosfilt(butter(4, S['low'], 'high', fs=SR, output='sos'), x).astype(np.float32) if S.get('low') else x; # (low: under it is the room's, not the thing's)
            o = onset(x); a = max(0, o - 480); L = int(S.get('secs', 1.6) * SR) + 480
            y = np.zeros(L, np.float32); z = x[a:a + L - (480 - (o - a))]; y[480 - (o - a):][:len(z)] = z
            out.append(dict(x=y, vel=v, stroke=si, place=si / (n - 1) if n > 1 else .5, held=i % 4 == 2 if len(take) > 3 else (len(take) == 3 and False), len=min(len(z) / SR + S.get('quiet', 0), L / SR - .02), file=os.path.basename(f)))
    return out


def pursue(x, K, lo=35, hi=16000, secs=2.0):
    """the K strongest damped partials: taken out one by one from 1.5 ms after the blow"""
    y = np.array(x[480 + 72:480 + 72 + int(secs * SR)], float); n = len(y); t = np.arange(n) / SR
    N = 1 << 18; out = []
    y0 = np.abs(y).max() + 1e-9
    # (the ear's weight: partials in the same band compete, not a low one with a high one)
    f = np.arange(N // 2 + 1) * SR / N; bw = 24.7 * (1 + .00437 * f); wt = 1 / np.sqrt(bw)
    dead = np.zeros(len(f), bool)
    fade = np.exp(-t * 3)
    for _ in range(K * 2):
        if len(out) >= K: break
        Y = np.abs(sfft.rfft(y * fade, N)) * wt; Y[(f < lo) | (f > hi) | dead] = 0
        k = int(np.argmax(Y)); f0 = f[k]
        if Y[k] <= 0: break
        b = max(14., .018 * f0); q = max(1, int(SR / (8 * b)))
        z = y * np.exp(-2j * np.pi * f0 * t)
        win = np.hanning(2 * q + 1); win /= win.sum()
        L = min(n, int(1.2 * SR)); z = np.convolve(z[:L], win, 'same')[::max(1, q // 2)]; dt = max(1, q // 2) / SR
        e = np.abs(z); i0 = min(int(np.argmax(e[:max(4, len(e) // 8)])), len(e) - 4); z = z[i0:]; e = e[i0:]
        good = int(np.argmax(e < e[0] * .05)) or len(e)
        good = max(good, 4); z = z[:good]
        if len(z) < 3: dead |= np.abs(f - f0) < b * .3; continue
        r = (z[1:] * z[:-1].conj()).sum() / (np.abs(z[:-1]) ** 2).sum()
        d = float(np.clip(-np.log(max(abs(r), 1e-6)) / dt, .15, 900)); f1 = f0 + np.angle(r) / (2 * np.pi * dt)
        if not lo * .9 < f1 < hi * 1.05 or abs(f1 - f0) > b: f1 = f0
        env = np.exp(-d * t); c, s = env * np.cos(2 * np.pi * f1 * t), env * np.sin(2 * np.pi * f1 * t)
        G = np.array([[c @ c, c @ s], [c @ s, s @ s]]); g = np.linalg.solve(G + 1e-12 * np.eye(2), [c @ y, s @ y])
        new = y - g[0] * c - g[1] * s
        if (new ** 2).sum() > (y ** 2).sum() * (1 - 1e-6): dead |= np.abs(f - f0) < b * .3; continue
        y = new; a = float(np.hypot(*g)) * np.exp(d * 72 / SR)
        if sum(abs(f1 - o[0]) < .02 * f1 for o in out) >= 2: dead |= np.abs(f - f0) < .02 * f0; continue
        out.append((f1, d, a * (1 if g[1] >= 0 else -1)))
    return out, y


def esprit(x, K, lo=35, hi=15000, secs=2.0):
    """the K loudest damped partials (f, d, signed size) from 1.5 ms after the blow: the sound in bands, each band's poles by
    ESPRIT (two that beat are two, not one that fades early), then every size at once by least squares"""
    y = np.array(x[552:552 + int(secs * SR)], float); n = len(y); T = np.arange(n) / SR; C = []; Y = sfft.fft(y, 1 << 18); N = len(Y)
    c = lo * 1.25
    while c < hi:
        w = max(70., .16 * c); b0, b1 = c - w / 2, c + w / 2                                  # (its core; twice that is let through)
        k = int(round((c) * N / SR)); M = int(2 ** np.ceil(np.log2(3 * w * N / SR))); f = np.arange(-M // 2, M // 2) * SR / N
        if k - M // 2 < 1: M = 2 * (k - 1); f = np.arange(-M // 2, M - M // 2) * SR / N
        g = np.exp(-.5 * (f / (.62 * w)) ** 4); z = sfft.ifft(sfft.ifftshift(Y[k - M // 2:k - M // 2 + M] * g)) * M / N * 2; fs = SR * M / N
        e = np.abs(z); L = min(int(n / SR * fs), int(1.2 * fs)); q = int(.35 / w * fs) + 1; e = e[q:L]; z = z[q:L]
        end = len(z) - int(np.argmax(e[::-1] > e.max() * .03)); z = z[:max(end, 24)][:420]
        if len(z) >= 16:
            m = min(len(z) // 2, 120); H = np.lib.stride_tricks.sliding_window_view(z, m + 1); U, sv, Vh = np.linalg.svd(H, full_matrices=False)
            r = int(np.clip((sv > sv[0] * .03).sum(), 1, 7)); V = Vh[:r].T; ph = np.linalg.lstsq(V[:-1], V[1:], rcond=None)[0]; p = np.linalg.eigvals(ph)
            for v in p:
                if abs(v) < 1e-6: continue
                fr = (c // (SR / N) * 0 + k * SR / N) + np.angle(v) * fs / 2 / np.pi; d = -np.log(abs(v)) * fs
                if b0 <= fr < b1 and -.5 < d < 700: C.append((fr, max(d, .2)))
        c += w
    C = sorted(C)
    if not C: return [], y
    for _ in range(3):
        F, D = np.array(C).T; dec = 1
        A = np.exp(-np.outer(T, D)); ph = 2 * np.pi * np.outer(T, F); A = np.concatenate([A * np.cos(ph), A * np.sin(ph)], 1)
        G = A.T @ A; s = np.sqrt(np.diag(G)); G = G / np.outer(s, s); a = np.linalg.solve(G + 1e-3 * np.eye(len(s)), A.T @ y / s) / s; k = len(F)
        size = np.hypot(a[:k], a[k:]); E = size ** 2 / (2 * D + 2) / (24.7 * (1 + .00437 * F))
        if k <= K: break
        C = [C[i] for i in sorted(np.argsort(-E)[:max(K, int(k * .7) if _ == 0 else K)])]
    left = y - A @ a; g = size * np.exp(D * 72 / SR) * np.where(a[k:] >= 0, 1, -1)
    return [(float(f), float(d), float(v)) for f, d, v in zip(F, D, g)], left


def unbend(x, lo=40, hi=1200):
    """the tension's glide, from the strongest low mode's own pitch: cents at the blow, its fall (s), and the stroke with it taken out"""
    y = np.array(x[480:480 + int(.8 * SR)], float); N = 1 << 17; f = np.arange(N // 2 + 1) * SR / N
    Y = np.abs(sfft.rfft(y * np.exp(-np.arange(len(y)) / SR * 6), N)); Y[(f < lo) | (f > hi)] = 0; f0 = f[int(np.argmax(Y))]
    w = int(2.5 * SR / f0); win = np.hanning(w); win /= win.sum(); z = np.convolve(y * np.exp(-2j * np.pi * f0 * np.arange(len(y)) / SR), win, 'same')
    st = max(8, w // 8); z = z[::st]; dt = st / SR; e = np.abs(z); i0 = 3; good = np.nonzero(e > e.max() * .06)[0]; i1 = good[-1] if len(good) else 0
    if i1 - i0 < 8: return 0., .1, x, f0
    inst = f0 + np.angle(z[i0 + 1:i1] * z[i0:i1 - 1].conj()) / (2 * np.pi * dt); q = e[i0:i1 - 1] ** 2; t = (np.arange(i0, i1 - 1) + .5) * dt; best = None
    c = 1200 * np.log2(np.clip(inst, f0 * .7, f0 * 1.5) / f0)
    for tau in (.012, .02, .035, .06, .1, .17, .3):
        A = np.stack([np.ones_like(t), np.exp(-t / tau)], 1); u = q ** .5
        for _ in range(4): p = np.linalg.lstsq(A * u[:, None], c * u, rcond=None)[0]; r = A @ p - c; u = q ** .5 / np.sqrt(1 + (r / 15) ** 2)
        v = float((u * np.abs(r)).sum() / u.sum())
        if best is None or v < best[0]: best = (v, p[1], tau, p[0])
    _, g, tau, off = best; g = float(np.clip(g, 0, 400))
    if g < 4: return 0., tau, x, f0
    # (each moment read at the clock the settled pitch would have had)
    n = len(x); t = np.arange(n - 480) / SR; ph = np.cumsum(2 ** (g * np.exp(-t / tau) / 1200)) / SR
    y = np.array(x, np.float32); y[480:] = np.interp(t, ph, x[480:]); return g, tau, y, f0 * 2 ** (off / 1200)


def bandpow(x, pre=480):
    """the dense part's bands: power by half octave in 40 windows, log spaced from the blow"""
    X = sfft.rfft(x, 1 << 17); f = np.arange(len(X)) * SR / (1 << 17); c = []
    for b in BHZ:
        w = np.where((f > b * 2 ** -.25) & (f <= b * 2 ** .25), 1., 0.)
        c.append(np.cumsum(sfft.irfft(X * w)[:len(x)].astype(float) ** 2))
    return np.array(c)


EDG = np.unique(np.concatenate([[0, 96, 192, 384], (SR * np.geomspace(.012, 2.6, 22)).astype(int)]))


def cells(c, L):
    e = EDG[EDG + 480 < min(L, c.shape[1])] + 480
    return (c[:, e[1:]] - c[:, e[:-1]]) / np.diff(e), (e[1:] + e[:-1]) / 2 / SR - .01


def synth(modes, n):
    t = np.arange(n - 480) / SR; y = np.zeros(n)
    for f, d, a in modes: y[480:] += a * np.exp(-d * t) * np.sin(2 * np.pi * f * t)
    return y


def hiss(N):
    """the recordings' own noise by half octave: the last 50 ms of each, the quietest tenth"""
    L = []
    for m in N:
        e = min(int(m['len'] * SR) + 480, len(m['x'])) - 300
        if e > 6000: c = bandpow(m['x']); L.append((c[:, e] - c[:, e - 2400]) / 2400)
    return np.quantile(np.array(L), .1, 0) if len(L) > 2 else np.full(NBAND, 1e-13)


def dense(S, N, by, P):
    """the bands' levels by stroke, and their shared rise and falls: what the recordings hold over the modes"""
    from scipy.optimize import minimize
    n = len(S['strokes']); P['band'] = np.full((NSTROKE, NBAND), -200.); P['rise'] = np.full(NBAND, .3); P['fast'] = np.full(NBAND, 60.); P['slow'] = np.full(NBAND, 12.); P['slowDb'] = np.full(NBAND, -20.)
    rows = []; own = hiss(N)[:, None]
    for si in range(n):
        T = []
        for m in [q for q in N if q['stroke'] == si and 'left' in q]:
            A, t = cells(bandpow(m['left']), min(len(m['left']), int(m['len'] * SR) + 480))
            g = np.sqrt((m['x'][480:5280] ** 2).mean() + 1e-12); T.append(np.where(A > 2 * own, A - own, A * 1e-3) / g ** 2)
        k = min(a.shape[1] for a in T); A = np.exp(np.mean([np.log(a[:, :k] + 1e-13) for a in T], 0))
        rows.append((A, t[:k], A))
    for b in range(NBAND):
        if BHZ[b] > 20000: continue

        def model(p, t):
            r, f, s, q = np.exp(p[0]), np.exp(p[1]), np.exp(p[2]), 10 ** (p[3] / 20)
            q = q / (1 + q); return ((1 - np.exp(-t * 1000 / r)) * ((1 - q) * np.exp(-f * t) + q * np.exp(-s * t))) ** 2

        def cost(p, full=False):
            if not (-3 < p[0] < 4.4 and p[2] <= p[1] < 6.7 and p[2] > -1.2 and -60 < p[3] < 6): return 1e6
            tot = 0; lv = []
            for A, t, raw in rows:
                a = 10 * np.log10(A[b] + 1e-13); m = 10 * np.log10(model(p, t) + 1e-13); w = np.clip((a - a.max() + 45) / 25, 0, 1) + 1e-6
                o = np.average(a - m, weights=w); lv.append(o); e = np.abs(a - m - o); tot += (w * np.minimum(e, 12)).sum() / w.sum()
            return lv if full else tot
        best = None
        for p0 in ([-1, 4.5, 2.5, -20], [-1, 3.5, 1.5, -12], [1.5, 3, 1, -10]):
            o = minimize(cost, p0, method='Nelder-Mead', options=dict(maxfev=400, initial_simplex=[p0] + [[v + (d if i == j else 0) for i, v in enumerate(p0)] for j, d in enumerate((.8, .8, .8, 8))]))
            if best is None or o.fun < best.fun: best = o
        p = best.x; lv = cost(p, True)
        P['rise'][b], P['fast'][b], P['slow'][b], P['slowDb'][b] = np.exp(p[0]), np.exp(p[1]), np.exp(p[2]), p[3]
        for si in range(n): P['band'][si][b] = lv[si] + 3 + 20 * np.log10(P['ref'][si] / P['scale'])


def bound(S, N, prof):
    """no mode and no wash rings on past what its recordings can say: a mode falls 26 dB at least over the length of the stroke it is
    loudest in, unless the thing is bronze that rings on (leastslow under 1)"""
    lo = S.get('leastslow', 4.); q = dict(prof, slow=[max(v, lo) for v in prof['slow']]); n = int(prof['nStroke'][0]); w = len(prof['g']) // NSTROKE
    T = [np.median([z['len'] for z in N if z['stroke'] == s]) for s in range(n)]; L = list(prof['loss'])
    for i in range(int(prof['nMode'][0])):
        s = int(np.argmax([abs(prof['g'][k * w + i]) for k in range(n)])); L[i] = max(L[i], lo / 4 if lo < 1 or T[s] > 1.2 else 3 / T[s] / prof['dead'][s])
    q['loss'] = L; return q


def full(S, P):
    n = len(S['strokes']); M = P['table']
    pad = lambda a, k: list(np.concatenate([np.asarray(a, float), np.zeros(k - len(a))]))
    d = dict(key=[S['key']], nMode=[len(M)], nStroke=[n], hz=pad([m[0] * S.get('scale', 1) for m in M], NMODE), loss=pad([max(m[1], S.get('leastslow', 4.) / 4) for m in M], NMODE),
             g=sum([pad([m[2][s] if s < n and m[0] >= S.get('rumble', [0] * n)[s] else 0 for m in M], NMODE) for s in range(NSTROKE)], []), dead=pad(P['dead'], NSTROKE) if n == NSTROKE else list(P['dead']) + [1] * (NSTROKE - n),
             band=list(np.asarray(P['band']).ravel()), rise=list(P['rise']), fast=list(P['fast']), slow=list(np.maximum(P['slow'], S.get('leastslow', 4.))),  # (a recording cut short does not say its wash goes on for ever)
              slowDb=list(P['slowDb']),
             fc=list(P['fc']), lev=list(P['lev']), tilt=[P.get('tilt', 1)], glide=[P.get('glide', 0)], wire=[P.get('wire', 0)], grains=[P.get('grains', 0)], gain=[P.get('gain', 1)], contact=[S.get('contact', 0)])
    return {k: [float('%.5g' % v) for v in a] for k, a in d.items()}


def text(d, path):
    with open(path, 'w') as f:
        for k, a in d.items(): f.write('%s %d %s\n' % (k, len(a), ' '.join('%.7g' % v for v in a)))


def score(S, N, prof, tag='', probe='probe_d', before=None):
    if before: sp = [dict(type=before[0], model=before[1], key=S['key'] + before[2], vel=n['vel'], posY=127 * n['place'] if before[0] == 'PHYS' else 64, damp=50, snap=0, seed=i + 1) for i, n in enumerate(N)]; args = []
    else:
        p = os.path.join(lab.LAB, 'skin_%s%s.txt' % (S['name'], tag)); text(prof, p); args = ['--skin', str(S['at']), p]
        sp = [dict(type='STRUCK', model=S['at'], key=S['key'], vel=n['vel'], posY=127 * n['place'], damp=50, cons=50, seed=i + 1, cents=-1200 * np.log2(S.get('scale', 1))) for i, n in enumerate(N)]
    for s in sp: s['secs'] = 2.7
    R = lab.render(sp, probe, args=args)
    with lab.ThreadPoolExecutor(lab.JOBS) as ex: r = list(ex.map(lambda a: lab.compare(a[0]['x'], a[1], a[0]['len'], a[0].get('noise')), zip(N, R)))
    # (the levels between dynamics and strokes: the gains the judge gave, about their middle)
    g = np.array([q['gain'] for q in r]); 
    for q, v in zip(r, g - np.median(g)): q['LEV'] = abs(float(v))
    return r


def summary(r): return ' '.join('%s %.2f' % (k, np.median([q[k] for q in r])) for k in ('E', 'ATT', 'SUS', 'TAIL', 'ENV', 'BAL', 'LEV'))


def cma(cost, d, budget, s=.5, seed=1):
    rng = np.random.default_rng(seed); lam = 4 + int(3 * np.log(d)); mu = lam // 2
    w = np.log(mu + .5) - np.log(np.arange(1, mu + 1)); w /= w.sum(); mue = 1 / (w ** 2).sum()
    cc, cs = (4 + mue / d) / (d + 4 + 2 * mue / d), (mue + 2) / (d + mue + 5); c1 = 2 / ((d + 1.3) ** 2 + mue)
    cmu = min(1 - c1, 2 * (mue - 2 + 1 / mue) / ((d + 2) ** 2 + mue)); damp = 1 + 2 * max(0, np.sqrt((mue - 1) / (d + 1)) - 1) + cs
    m, C, pc, ps = np.zeros(d), np.eye(d), np.zeros(d), np.zeros(d); chi = np.sqrt(d) * (1 - 1 / (4 * d) + 1 / (21 * d * d))
    f0 = cost(m); best = (f0, m.copy()); t0 = time.time(); gen = 0
    while time.time() - t0 < budget and s > .02:
        D, Bm = np.linalg.eigh(C); D = np.sqrt(np.maximum(D, 1e-12)); Y = rng.standard_normal((lam, d)) * D @ Bm.T; X = m + s * Y
        F = np.array([cost(x) for x in X]); o = np.argsort(F)
        if F[o[0]] < best[0]: best = (F[o[0]], X[o[0]].copy())
        yw = w @ Y[o[:mu]]; m = m + s * yw; ps = (1 - cs) * ps + np.sqrt(cs * (2 - cs) * mue) * (Bm @ ((Bm.T @ yw) / D))
        hs = np.linalg.norm(ps) / np.sqrt(1 - (1 - cs) ** (2 * (gen + 1))) < (1.4 + 2 / (d + 1)) * chi
        pc = (1 - cc) * pc + hs * np.sqrt(cc * (2 - cc) * mue) * yw
        C = (1 - c1 - cmu) * C + c1 * np.outer(pc, pc) + cmu * (Y[o[:mu]].T * w) @ Y[o[:mu]]
        s *= np.exp((cs / damp) * (np.linalg.norm(ps) / chi - 1)); gen += 1
    fm = cost(m)
    return (f0, *(best if best[0] < fm else (fm, m)), gen)


def polish(cost, x, idx, budget, step=1.0):
    """one number at a time, up or down, kept if better; the steps halved when none is"""
    x = x.copy(); f = cost(x); f0 = f; t0 = time.time(); st = np.full(len(x), step)
    while time.time() - t0 < budget:
        moved = False
        for i in idx:
            if time.time() - t0 > budget or st[i] < .12: continue
            ok = False
            for sg in (1, -1):
                y = x.copy(); y[i] += sg * st[i]; v = cost(y)
                if v < f - 1e-4: f, x, ok = v, y, True; break
            if ok: moved = True
            else: st[i] *= .5
        if not moved and st[idx].max() < .12: break
    return f0, f, x


def measure(S, N):
    n = len(S['strokes']); P = dict(modes=[], ref=[]); bent = []; K = S.get('modes', 56)
    for si in range(n):
        c = sorted([q for q in N if q['stroke'] == si and not q['held']], key=lambda q: abs(q['vel'] - .66)); near = [q for q in c if abs(q['vel'] - .66) < abs(c[0]['vel'] - .66) + .08]
        if len(near) > 3: # (the strokes most like the others: one of another drum, or a slip, is not measured for all of them)
            near = [near[i] for i in np.linspace(0, len(near) - 1, min(len(near), 10)).astype(int)]; c = sorted(near, key=lambda q: sum(lab.compare(z['x'], q['x'], min(z['len'], q['len']))['E'] for z in near if z is not q))
        c = c[:3]
        best = None
        for q in c:
            g, tau, flat, f0 = unbend(q['x']) if S.get('glide', 1) else (0., .05, q['x'], 0.); q['bent'] = (g, tau, f0)
            for bend, z in ([(0., q['x'])] if g < 4 else [(0., q['x']), (g, flat)]): # (the glide is believed only where steady modes fit better with it taken out)
                m1, l1 = esprit(z, max(1, (K if n == 1 else int(K * .8))), secs=min(2., q['len'])) if K else ([], q['x'][552:])
                e1 = lab.compare(z, synth(m1, len(z)).astype(np.float32), q['len'])['E'] if K else 0
                if not bend or e1 < e - .3: e, ms, left, q['bent'] = e1, m1, l1, (bend, tau, f0)
            q['left'] = np.concatenate([q['x'][:552], left]).astype(np.float32)
            if best is None or e < best[0]: best = (e, ms, q)
        bent.append(np.median([q['bent'][0] for q in c])); P['modes'].append(best[1]); P['ref'].append(float(np.sqrt((best[2]['x'][480:5280] ** 2).mean())))
    P['scale'] = max(P['ref'])
    # one table: a mode of one stroke and another's within 2.5% are the same mode of the skin
    T = []
    for si, ms in enumerate(P['modes']):
        for f, d, a in ms:
            hit = [t for t in T if abs(np.log2(t[0] / f)) < .036 and t[2][si] == 0]
            if hit: t = min(hit, key=lambda t: abs(t[0] - f)); w = abs(a) / (abs(a) + max(map(abs, t[2]))); t[0] = t[0] ** (1 - w) * f ** w; t[3][si] = d; t[2][si] = a / P['scale']
            else: g = [0.] * NSTROKE; dd = [0.] * NSTROKE; g[si] = a / P['scale']; dd[si] = d; T.append([f, d, g, dd])
    bw = lambda f: 24.7 * (1 + .00437 * f)
    big = [max([abs(t[2][s]) / np.sqrt(bw(t[0]) * (t[1] + 5)) for t in T] or [1]) + 1e-12 for s in range(n)]  # (a quiet stroke's modes count as a loud one's do)
    T.sort(key=lambda t: -max(abs(t[2][s]) / big[s] for s in range(n)) / np.sqrt(bw(t[0]) * (t[1] + 5))); T = T[:min(NMODE, max(K, 1) + 8)] if K else []
    # each stroke's damping against the last (the open one): the median of its modes' losses over the shared ones'
    dead = np.ones(max(n, 1)); ref = n - 1
    for si in range(n):
        r = [np.log(t[3][si] / t[3][ref]) for t in T if t[3][si] > 0 and t[3][ref] > 0]
        if si != ref and len(r) >= 3: dead[si] = np.clip(np.exp(np.median(r)), .3, 12)
    P['dead'] = dead
    P['table'] = [[t[0], float(np.exp(np.average([np.log(t[3][s] / dead[s]) for s in range(n) if t[3][s] > 0], weights=[abs(t[2][s]) + 1e-9 for s in range(n) if t[3][s] > 0]))), t[2]] for t in T]
    dense(S, N, None, P)
    # levels by dynamic
    v = np.array([q['vel'] * 127 for q in N if not q['held']]); l = np.array([20 * np.log10(np.sqrt((q['x'][480:5280] ** 2).mean()) / P['ref'][q['stroke']] + 1e-9) for q in N if not q['held']])
    u = np.where(v < 80, (v - 33) / 47, 1 + (v - 80) / 32); Tm = np.stack([np.clip(1 - u, 0, None), 1 - np.abs(u - 1), np.clip(u - 1, 0, None)], 1)
    prior = np.array([-15., 0, 7]); s = np.linalg.lstsq(np.vstack([Tm, .5 * np.eye(3)]), np.concatenate([l, .5 * prior]), rcond=None)[0]
    P['lev'] = [min(s[0] - s[1], -4), 0, max(s[2] - s[1], 2.5)]; P['fc'] = S.get('fc', [1500, 3000, 6000]); P['tilt'] = 1.; P['glide'] = S.get('glide', float(bent[-1])); P['wire'] = S.get('wire', 0); P['gain'] = 1
    return P


def run(name, budget, ship):
    S = dict(SKIN[name], name=name); t0 = time.time(); N = lab.noise_floor(strokes(S)); hold = [n for n in N if n['held']]; fit = [n for n in N if not n['held']]
    print('==', name, len(fit), 'strokes fitted,', len(hold), 'held out', flush=True)
    P = measure(S, N); hs = hold or fit
    print('  glide %.0f cents;' % P['glide'], len(P['table']), 'modes, lowest', ' '.join('%.0f' % m[0] for m in sorted(P['table'])[:8]), '| dead', np.round(P['dead'], 2), '\n  held out, measured:', summary(score(S, hs, full(S, P))), flush=True)
    names = ['fc0', 'fc1', 'fc2', 'lev0', 'lev2', 'tilt', 'glide', 'n0', 'n1', 'n2', 'n3', 'nr', 'nf', 'ns', 'nq', 'mg', 'ml', 'mlt', 'wire'] + ['d%d' % i for i in range(len(S['strokes']) - 1)]
    first = len(names); names += ['N%d' % i for i in range(8)] + ['M%d' % i for i in range(8)] + ['F%d' % i for i in range(4)] + ['S%d' % i for i in range(3) for _ in [0] if i < len(S['strokes'])]
    sig = np.array([.5, .5, .5, 3, 2, 2, .7, 4, 4, 4, 4, .5, .3, .3, 4, 2, .25, .2, .3] + [.4] * (len(S['strokes']) - 1) + [3] * 16 + [.35] * 4 + [3] * len(S['strokes']))
    wide = lambda f, v: np.interp(np.log2(np.asarray(f, float) / 100), np.linspace(0, 7, len(v)), v)   # (100 Hz to 12.8 kHz)

    def apply(x):
        z = dict(zip(names, x * sig)); Q = dict(P)
        Q['fc'] = np.clip(np.array(P['fc']) * np.exp([z['fc0'], z['fc1'], z['fc2']]), 120, 20000)
        # (the sizes were measured at mf: the corner moved there is taken back out)
        Q['lev'] = [P['lev'][0] + z['lev0'], 0, P['lev'][2] + z['lev2']]; Q['tilt'] = float(np.clip(P['tilt'] + z['tilt'], -3, 9)); Q['glide'] = P['glide'] * np.exp(z['glide'])
        o = np.interp(np.arange(NBAND), [0, 5, 10, 15], [z['n0'], z['n1'], z['n2'], z['n3']]); o = o + wide(BHZ, [z['N%d' % i] for i in range(8)]); Q['band'] = np.where(P['band'] > -150, P['band'] + o + np.array([[z.get('S%d' % i, 0)] for i in range(NSTROKE)]), -200)
        Q['rise'] = np.clip(P['rise'] * np.exp(z['nr']), .05, 80); ff = np.exp(wide(BHZ, [z['F%d' % i] for i in range(4)])); Q['fast'] = P['fast'] * np.exp(z['nf']) * ff; Q['slow'] = P['slow'] * np.exp(z['ns']) * ff; Q['slowDb'] = P['slowDb'] + z['nq']
        gm = 10 ** (z['mg'] / 20); Q['table'] = [[f, d * np.exp(z['ml'] + z['mlt'] * np.log2(f / 1000) / 3), [g * gm * 10 ** (wide(f, [z['M%d' % i] for i in range(8)]) / 20) for g in a]] for f, d, a in P['table']]
        Q['wire'] = float(np.clip(P['wire'] + z['wire'], 0, 1)) if S.get('wires') else 0
        Q['dead'] = [P['dead'][i] * np.exp(z.get('d%d' % i, 0)) for i in range(len(P['dead']))]
        return Q

    some = fit if len(fit) <= 26 else [fit[i] for i in np.linspace(0, len(fit) - 1, 26).astype(int)]

    def cost(x):
        if len(x) < len(names): x = np.concatenate([x, np.zeros(len(names) - len(x))])
        r = score(S, some, full(S, apply(x)), '_s'); return float(np.mean([min(q['E'] + .25 * q['ATT'] + .1 * q['LEV'], 25) for q in r]) + .01 * (x ** 2).sum())
    f0, f1, x, gen = cma(cost, first, budget * .6); x = np.concatenate([x, np.zeros(len(names) - first)]); _, f1, x = polish(cost, x, np.arange(len(names)), budget * .4); P = apply(x)
    print('  search: %.2f to %.2f in %d generations: %s' % (f0, f1, gen, ' '.join('%s %+.1f' % (a, b) for a, b in zip(names, x) if abs(b) > .7)))
    # as loud as it should be: a mf stroke's rms over its first 100 ms
    p = os.path.join(lab.LAB, 'skin_%s_l.txt' % name); text(full(S, P), p)
    y = lab.render([dict(type='STRUCK', model=S['at'], key=S['key'], vel=.63, posY=127 if len(S['strokes']) > 1 else 64, damp=50, secs=.5)], probe='probe_d', args=['--skin', str(S['at']), p])[0]
    P['gain'] = P['gain'] * 10 ** ((S.get('loud', -15) - 10 * np.log10((y[480:5280] ** 2).mean() + 1e-12)) / 20); pk = np.abs(y).max() * P['gain']
    a = score(S, hs, full(S, P)); print('  held out, after:   ', summary(a), '\n  fitted, after:     ', summary(score(S, fit, full(S, P))), '(%.0f s)' % (time.time() - t0), flush=True)
    json.dump(dict(name=name, at=S['at'], strokes=[len(fit), len(hold)], after=summary(a), prof=bound(S, N, full(S, P))), open(os.path.join(FIT if ship else lab.LAB, ('' if ship else 'skin_') + name + '.json'), 'w'))


if __name__ == '__main__':
    a = sys.argv[1:]; b = float(a[a.index('--budget') + 1]) if '--budget' in a else 120
    for n in a:
        if n in SKIN: run(n, b, '--ship' in a)
