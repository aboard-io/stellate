"""A stiff string's measures from a recorded note: its inharmonicity, the decay of each partial, and a law of loss fitted
to them (a constant, a part that grows with the frequency, a part with its square)."""
import numpy as np
import modes
SR = 48000


def partials(x, f0, most=60, seconds=2.0):
    """(B, f1, [(n, f, t60 early, t60, dB)]) of a struck or plucked string."""
    n = min(len(x), int(seconds * SR))
    a = int(.03 * SR)
    w = x[a:n] * np.blackman(n - a)
    N = 1 << 19
    X = np.abs(np.fft.rfft(w, N))
    hz = SR / N
    top = 20 * np.log10(np.max(X) + 1e-12)
    f1, B = f0, 1e-5 * (f0 / 100) ** 1.0
    got = []

    def peak(f, wide):
        i0, i1 = int((f - wide) / hz), int((f + wide) / hz) + 1
        if i1 >= len(X) - 1 or i0 < 1: return None
        k = i0 + int(np.argmax(X[i0:i1]))
        if k in (i0, i1 - 1): return None
        y0, y1, y2 = np.log(X[k - 1:k + 2] + 1e-15)
        k2 = k + .5 * (y0 - y2) / (y0 - 2 * y1 + y2)
        lev = 20 * np.log10(X[k] + 1e-12) - top
        ring = np.concatenate([X[max(0, i0 - (i1 - i0)):i0], X[i1:i1 + (i1 - i0)]])
        if lev < -75 or X[k] < 5 * np.median(ring): return None
        return k2 * hz, lev
    miss = 0
    for k in range(1, most + 1):
        f = k * f1 * np.sqrt(1 + B * k * k)
        if f > 16000: break
        p = peak(f, max(3., f1 * (.09 if k < 6 else .16)))
        if p is None:
            miss += 1
            if miss > 8: break
            continue
        miss = 0
        got.append((k, *p))
        if len(got) >= 3:
            g = np.array(got)[-40:]
            y = (g[:, 1] / g[:, 0]) ** 2
            A = np.stack([np.ones(len(g)), g[:, 0] ** 2], 1)
            w = np.ones(len(g))
            for _ in range(12):
                c = np.linalg.lstsq(A * w[:, None], y * w, rcond=None)[0]
                r = np.abs(A @ c - y); s = np.median(r) * 1.5 + 1e-9
                w = 1 / (1 + (r / 2 / s) ** 2)
            if c[0] > 0:
                f1 = np.sqrt(c[0]); B = max(0, c[1] / c[0])
    out = []
    for k, f, lev in got:
        e = modes.envelope_decay(x, f, max(10., min(60., f1 * .35)), lo=.03)
        if e: out.append((k, f, e['t60early'], e['t60'], e['level']))
    return float(B), float(f1), out


def law(ps):
    """The loss law through many notes' partials: least squares on the log of the decay, robustly, nonnegative."""
    P = np.array([(f / 1000, 6.9078 / max(.02, t)) for f, t in ps])
    f, y = P[:, 0], np.log(P[:, 1])
    c = np.log(np.array([np.percentile(P[:, 1], 20), np.median(P[:, 1]) * .3, .05]))
    for _ in range(60):
        e = np.exp(c)
        m = e[0] + e[1] * f + e[2] * f * f
        r = y - np.log(m)
        s = np.median(np.abs(r)) * 1.5 + 1e-6
        w = 1 / (1 + (r / 2 / s) ** 2)
        J = np.stack([e[0] / m, e[1] * f / m, e[2] * f * f / m], 1)
        A = (J * w[:, None]).T @ J + 1e-2 * np.eye(3)
        c = np.clip(c + np.clip(np.linalg.solve(A, (J * w[:, None]).T @ r), -.5, .5), -9, 6)
    return np.exp(c)
