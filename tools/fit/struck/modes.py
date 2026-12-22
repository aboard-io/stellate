"""The modes of a struck sound: each one's frequency, 60 dB decay and level at the strike, by ESPRIT in narrow bands
(Roy and Kailath 1989; in subbands: Laroche 1993), the long decays then read off the band's envelope."""
import numpy as np
from scipy import signal
SR = 48000


def _band(x, fc, half, sr=SR):
    """x moved down by fc, low-passed to half Hz either side, and thinned; returns the signal and its new rate."""
    q = max(1, int(sr / (half * 5)))
    n = np.arange(len(x))
    z = x * np.exp(-2j * np.pi * fc / sr * n)
    taps = signal.firwin(min(len(x) // 3 * 2 - 1, 8 * q + 1) | 1, half * 1.15, fs=sr, window=('kaiser', 7))
    pad = len(taps) // 2
    # (the strike is a step in the envelope: what lies before it is silence, which is what the filter should see)
    y = signal.fftconvolve(np.concatenate([z, np.zeros(pad)]), taps)[pad:pad + len(x)]
    return y[::q], sr / q, pad / sr


def band_modes(x, fc, half, t0=0.0, win=0.4, order=6, floor_db=-60, ref=1.0):
    y, r, lag = _band(x, fc, half)
    a = int(np.ceil((t0 + lag * 0.6) * r))
    y = y[a:a + int(win * r)]
    if len(y) < 12:
        return []
    m = len(y) // 2
    H = np.lib.stride_tricks.sliding_window_view(y, m).T[:, :min(len(y) - m + 1, 300)]
    U, S, _ = np.linalg.svd(H, full_matrices=False)
    if S[0] == 0:
        return []
    noise = np.median(S[len(S) // 2:])
    k = int(np.sum(S > max(S[0] * 1e-3, noise * 5)))
    k = max(1, min(k, order, m - 2))
    U = U[:, :k]
    p = np.linalg.eigvals(np.linalg.lstsq(U[:-1], U[1:], rcond=None)[0])
    p = p[(np.abs(p) > 1e-3) & (np.abs(p) < 1.0005)]
    if not len(p):
        return []
    V = p[None, :] ** np.arange(len(y))[:, None]
    amp = np.linalg.lstsq(V, y, rcond=None)[0]
    out = []
    for pi, ai in zip(p, amp):
        f = fc + np.angle(pi) * r / 2 / np.pi
        t60 = -6.9078 / (np.log(min(abs(pi), 0.999999)) * r)
        a0 = 2 * abs(ai) * abs(pi) ** (-(a))
        if abs(f - fc) <= half * 0.75 and t60 > 4 / half * 0.5:
            out.append((f, t60, 20 * np.log10(a0 / ref + 1e-12), np.angle(ai)))
    return out


def envelope_decay(x, f, half, lo=0.05, floor_margin=8):
    """The decay of one band read off its level: T60 early (the first 10 dB under its level at lo) and late (to the floor)."""
    y, r, _ = _band(x, f, half)
    e = 20 * np.log10(np.abs(y) + 1e-9)
    k = max(1, int(0.02 * r))
    e = 10 * np.log10(np.convolve(10 ** (e / 10), np.ones(k) / k, 'same') + 1e-18)
    a = int(lo * r)
    if len(e) < a + 10:
        return None
    floor = np.median(e[-max(4, len(e) // 12):])
    top = np.max(e[:a + 1])
    end = a
    lim = max(floor + floor_margin, top - 50)
    while end < len(e) and np.max(e[end:end + max(1, int(0.1 * r))]) > lim:
        end += 1
    if end - a < 0.05 * r or end - a < 5:
        return None
    t = np.arange(a, end) / r
    s, _ = np.polyfit(t, e[a:end], 1)
    e10 = a + int(np.argmax(e[a:end] < e[a] - 10)) if np.any(e[a:end] < e[a] - 10) else end
    s1 = np.polyfit(np.arange(a, e10) / r, e[a:e10], 1)[0] if e10 - a >= 5 else s
    return dict(t60=-60 / s if s < 0 else 60.0, t60early=-60 / s1 if s1 < 0 else 60.0, level=float(e[a]) + 6.02, seconds=(end - a) / r)


def peaks(x, lo, hi, win=0.35, skip=0.004, drop=60, most=40):
    n = min(len(x), int(win * SR))
    a = int(skip * SR)
    w = x[a:a + n]
    w = w * signal.windows.kaiser(len(w), 10)
    N = 1 << 17
    X = 20 * np.log10(np.abs(np.fft.rfft(w, N)) / (np.sum(signal.windows.kaiser(len(w), 10)) / 2) + 1e-12)
    f = np.fft.rfftfreq(N, 1 / SR)
    i0, i1 = np.searchsorted(f, [lo, hi])
    wide = int(3.2 / (len(w) / SR) * N / SR)
    pk, _ = signal.find_peaks(X[i0:i1], distance=max(1, wide), height=np.max(X[i0:i1]) - drop, prominence=8)
    pk = pk[np.argsort(-X[i0 + pk])][:most]
    return sorted((float(f[i0 + p]), float(X[i0 + p])) for p in pk)


def bar_modes(x, lo, hi, drop=60, half=None):
    """A bar's, bell's or tine's modes: peaks looked for in a short and a long window, each then measured in its band."""
    ref = float(np.max(np.abs(x)))
    found = {}
    for win, skip in ((0.03, 0.001), (0.12, 0.002), (0.6, 0.02)):
        for f, a in peaks(x, lo, hi, win, skip, drop):
            h = half or max(35.0, min(200.0, 1.4 / win + 10))
            for m in band_modes(x, f, h, t0=0.0, win=max(0.08, min(1.0, win * 2.5)), order=4):
                if 20 * np.log10(1 / ref) + m[2] < -drop:
                    continue
                if abs(m[0] - f) > h * 0.5:
                    continue
                for g in found:
                    if abs(g - m[0]) < max(4.0, 0.006 * m[0]):
                        if m[1] > 0.4 and win > 0.1 and found[g][1] < m[1]:
                            break
                        break
                else:
                    found[m[0]] = m
    out = []
    for f, m in sorted(found.items()):
        t60 = m[1]
        if t60 > 0.35:
            d = envelope_decay(x, f, max(12.0, min(40.0, f * 0.05)))
            if d:
                t60 = d['t60']
        out.append(dict(f=float(m[0]), t60=float(t60), t60e=float(m[1]), db=float(m[2] + 20 * np.log10(1 / ref)), abs=float(m[2])))
    return out
