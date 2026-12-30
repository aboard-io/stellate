"""PLUCK LAB, the measurements: what each recorded note's string does, read straight off it.

For a note: f1 and B by least squares on (f_n / n)^2 against n^2 over the partials found (f_n = n f1 sqrt(1 + B n^2));
each partial demodulated to its own envelope (a Hann window of three periods, at least 20 ms), and that fitted as two
decays by power, a1^2 e^(-2 s1 t) + a2^2 e^(-2 s2 t) (the string's two polarisations), down to 6 dB over its floor; the
glide: the fundamental's pitch at the start against later, cents."""
import numpy as np
from scipy.optimize import least_squares
from concurrent.futures import ProcessPoolExecutor
from refs import SR, notes


def spectrum(x, a, n, N=1 << 18):
    w = np.blackman(n); s = x[a:a + n]
    if len(s) < n: s = np.pad(s, (0, n - len(s)))
    return np.abs(np.fft.rfft(s * w, N)) * 2 / w.sum()


def peak(S, k, r):
    lo, hi = max(1, int(k - r)), min(len(S) - 2, int(k + r) + 1)
    if hi <= lo: return None
    j = lo + int(np.argmax(S[lo:hi + 1]))
    if j in (lo, hi) and not (S[j] >= S[j - 1] and S[j] >= S[j + 1]): return None
    a, b, c = np.log(S[j - 1] + 1e-12), np.log(S[j] + 1e-12), np.log(S[j + 1] + 1e-12)
    d = 0.5 * (a - c) / (a - 2 * b + c) if a - 2 * b + c < 0 else 0
    return j + np.clip(d, -.5, .5), S[j]


def partials(x, key, length, most=80, fmax=12000):
    """f1, B and the partials' frequencies found"""
    n = int(min(max(8 / 440 * 2 ** ((69 - key) / 12) * SR * 6, .35 * SR), .9 * length * SR, 1.4 * SR))
    S = spectrum(x, 480 + int(.02 * SR), n)
    hz = SR / (2 * (len(S) - 1))
    f0 = 440 * 2 ** ((key - 69) / 12)
    # the fundamental region: the comb of the first six harmonics that sums best, within a semitone
    best = max(np.arange(-70, 71, 2), key=lambda c: sum(min(np.log(S[idx] + 1e-7), 0) for m in range(1, 7) if (idx := int(f0 * 2 ** (c / 1200) * m / hz + .5)) < len(S)))
    f1, B = f0 * 2 ** (best / 1200), 1e-5
    fs, amps = {}, {}
    for m in range(1, most + 1):
        fp = m * f1 * np.sqrt(1 + B * m * m)
        if fp > min(fmax, SR * .45): break
        p = peak(S, fp / hz, max(2, min(.18 * f1, 6 + .012 * fp) / hz))
        loc = S[int(max(1, (fp - .45 * f1) / hz)):int((fp + .45 * f1) / hz) + 1]
        if p is None or p[1] < 5 * np.median(loc): continue
        fs[m] = p[0] * hz; amps[m] = p[1]
        if len(fs) >= 4 and m >= 5:
            k = np.array(sorted(fs)); y = (np.array([fs[i] for i in k]) / k) ** 2
            w = np.sqrt(np.array([amps[i] for i in k])) * k ** .5
            for _ in range(3):
                A = np.stack([np.ones(len(k)), k.astype(float) ** 2], 1) * w[:, None]
                c, *_ = np.linalg.lstsq(A, y * w, rcond=None)
                e = np.abs(c[0] + c[1] * k ** 2 - y) / y
                w = w / (1 + (e / 3e-4) ** 2)
            if c[0] > 0:
                f1n = np.sqrt(c[0]); Bn = max(c[1] / c[0], 0)
                if abs(f1n / f0 - 1) < .06 and Bn < 6e-3: f1, B = f1n, Bn
    return f1, B, fs


def envelope(x, f, L, hop=240):
    n = len(x); t = np.arange(n) / SR
    z = x * np.exp(-2j * np.pi * f * t)
    w = np.hanning(L + 2)[1:-1]; w /= w.sum()
    from scipy.signal import fftconvolve
    e = 2 * fftconvolve(z, w, 'same')
    return e[480::hop]


def two(t, d, floor):
    """two decays fitted to an envelope in dB: (a1 dB, s1, a2 dB, s2), s1 >= s2"""
    ok = d > floor + 6
    k = int(np.argmin(ok)) if not ok.all() else len(d)
    if k < 6: return None
    t, d = t[:k], d[:k]
    w = 1 / np.sqrt(1 + 3 * t)
    def mod(p): return 10 * np.log10(10 ** (p[0] / 10) * np.exp(-2 * np.exp(p[1]) * t) + 10 ** (p[2] / 10) * np.exp(-2 * np.exp(p[3]) * t) + 1e-15)
    sl = max((d[0] - d[-1]) / max(t[-1], 1e-3) / 8.686, .05)
    best = None
    for r, q in ((3, .4), (1.2, .8)):
        p0 = [d[0], np.log(sl * r), d[0] - 9, np.log(sl * q)]
        p0 = np.clip(p0, [-139, -3.9, -139, -3.9], [29, 6.4, 29, 6.4])
        s = least_squares(lambda p: w * (mod(p) - d), p0, bounds=([-140, -4, -140, -4], [30, 6.5, 30, 6.5]), loss='soft_l1', f_scale=2, max_nfev=60)
        if best is None or s.cost < best.cost: best = s
    a1, s1, a2, s2 = best.x; s1, s2 = np.exp(s1), np.exp(s2)
    if s1 < s2: a1, s1, a2, s2 = a2, s2, a1, s1
    return a1, s1, a2, s2, t[-1]


def measure(n):
    x, L = n['x'].astype(np.float64), n['len']
    f1, B, fs = partials(x, n['key'], L)
    w = int(max(3 / f1, .02) * SR)
    e1 = min(int((L - .02) * SR / 240), (len(x) - 480) // 240)
    t = np.arange(e1) * .005
    out = []
    for m in sorted(fs):
        e = np.abs(envelope(x, fs[m], w)[:e1]); d = 20 * np.log10(e + 1e-9)
        fl = max(np.percentile(d, 3), d.max() - 75) if L > 4.5 else max(d[-10:].mean() - 3, d.max() - 70)
        i0 = int(w / 2 / 240) + 1
        r = two(t[i0:], d[i0:], fl)
        if r: out.append((m, fs[m], *r, float(d[:i0 + 40].max())))
    # the glide: the lowest strong partials' phase speed early against later
    g = []
    for m in sorted(fs, key=lambda m: -max([o[2] for o in out if o[0] == m] or [-200]))[:5]:
        z = envelope(x, fs[m], w)[:e1]
        dph = np.angle(z[1:] * np.conj(z[:-1])) / (2 * np.pi * .005)
        a = np.abs(z[1:]); i0 = int(w / 2 / 240) + 1
        if len(dph) < i0 + 120: continue
        W = lambda i, j: (dph[i:j] * a[i:j] ** 2).sum() / (a[i:j] ** 2).sum()
        g.append(1200 * np.log2((fs[m] + W(i0, i0 + 8)) / (fs[m] + W(i0 + 80, i0 + 120))))
    # what comes before the release: 10 ms against the first 40 after
    pre = 10 * np.log10((x[96:432] ** 2).mean() + 1e-12) - 10 * np.log10((x[480:2400] ** 2).mean() + 1e-12) if np.abs(x[96:300]).max() > 0 else None
    return dict(key=n['key'], vel=n['vel'], string=n.get('string'), held=n['held'], len=L, f1=f1, B=B, p=np.array(out).reshape(-1, 8), glide=float(np.median(g)) if g else None,
                pre=pre, rms=10 * np.log10((x[480:480 + 24000] ** 2).mean() + 1e-12), file=n['file'])


def measure_all(N, jobs=6):
    with ProcessPoolExecutor(jobs) as p: return list(p.map(measure, N, chunksize=2))


if __name__ == '__main__':
    import sys
    for s in sys.argv[1:]:
        M = measure_all(notes(s, most=40))
        print(s)
        for m in M:
            p = m['p']; f = lambda c: ' '.join('%.1f' % v for v in p[:6, c])
            print('%3d v%.2f s%s f1 %+.0fc B %.1e n%d glide %s pre %s | s1 %s | s2 %s | a2-a1 %s' % (m['key'], m['vel'], m['string'], 1200 * np.log2(m['f1'] / 440) - 100 * (m['key'] - 69),
                  m['B'], len(p), None if m['glide'] is None else '%.1f' % m['glide'], None if m['pre'] is None else '%.0f' % m['pre'], f(3), f(5), ' '.join('%.0f' % v for v in (p[:6, 4] - p[:6, 2]))))
