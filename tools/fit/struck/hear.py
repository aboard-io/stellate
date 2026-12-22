"""What is compared: a note's loudness in third octaves over time, each cell against the loudest, down to the
recording's own floor. No model here: the same numbers for any two sounds."""
import numpy as np
SR = 48000
EDGES = [0, .008, .02, .045, .09, .18, .35, .7, 1.4, 2.8, 5.0]
BANDS = 40 * 2 ** (np.arange(0, 28) / 3)  # 40 Hz to 20 kHz


def cells(x, edges=EDGES):
    """dB in each frame and band (nan where the note has ended)."""
    out = np.full((len(edges) - 1, len(BANDS) - 1), np.nan)
    for i, (a, b) in enumerate(zip(edges[:-1], edges[1:])):
        lo, hi = int(a * SR), int(b * SR)
        if hi > len(x) * 1.02 and i > 3:
            break
        w = np.asarray(x[lo:min(hi, len(x))], np.float64)
        if len(w) < 64:
            break
        n = len(w)
        f = max(8, min(n // 6, 480))
        env = np.ones(n)
        if i:
            env[:f] = 0.5 - 0.5 * np.cos(np.pi * np.arange(f) / f)
        env[-f:] = 0.5 + 0.5 * np.cos(np.pi * np.arange(f) / f)
        N = 1 << int(np.ceil(np.log2(max(n, 4096))))
        P = np.abs(np.fft.rfft(w * env, N)) ** 2
        c = np.concatenate([[0], np.cumsum(P)])
        e = np.interp(BANDS * N / SR, np.arange(len(c)), c)
        out[i] = 10 * np.log10(np.maximum(np.diff(e), 0) / N / n * 2 + 1e-24)
    return out


def target(x, depth=60):
    """A recording's cells, the floor under each, and how much each matters."""
    L = cells(x)
    top = np.nanmax(L)
    tail = L[~np.isnan(L[:, 0])][-1]
    floor = np.maximum(top - depth, np.minimum(tail + 3, top - 25))
    return dict(L=L, top=top, floor=floor)


def differ(T, M, gain=0.0):
    """The model's cells less the recording's, dB, both sitting on the recording's floor; and the weights."""
    f = T['floor'][None, :]
    a = 10 * np.log10(10 ** (T['L'] / 10) + 10 ** (f / 10))
    b = 10 * np.log10(10 ** ((M + gain) / 10) + 10 ** (f / 10))
    d = np.clip(b - a, -30, 30)
    w = np.clip((np.maximum(a, b) - T['top'] + 60) / 45, 0.02, 1)
    w = np.where(np.isnan(d), 0, w)
    return np.where(np.isnan(d), 0, d), w


def score(T, M, gain=0.0):
    d, w = differ(T, M, gain)
    return float(np.sqrt(np.sum(w * d * d) / np.sum(w)))
