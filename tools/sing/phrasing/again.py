"""The same words sung twice by the same person, on another day: what differs, and by how much.

    python -I tools/sing/phrasing/again.py VOICE_A.wav VOICE_B.wav [...pairs]       prints; nothing is kept

The two are laid along each other by the shape of the sound (dynamic time warping, 10 ms), which knows no tune and no
beat. The slow part of the path is the difference in tempo. What is left, vowel by vowel, is the singer's."""
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter1d

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from phrasing import hear  # noqa: E402

STEP = 240                                   # samples: 10 ms


def shape(x):
    """(frames, 24): how the sound is spread over the spectrum, whatever its loudness and mostly whatever its pitch."""
    n = len(x) // STEP
    w = np.pad(x, 512)[np.arange(n)[:, None] * STEP + np.arange(1024)] * np.hanning(1024)
    power = np.abs(np.fft.rfft(w)) ** 2
    edges = np.geomspace(150, 9000, 25) / hear.RATE * 1024
    bands = np.stack([power[:, int(a):max(int(b), int(a) + 1)].sum(1) for a, b in zip(edges, edges[1:])], 1)
    lv = 10 * np.log10(bands + 1e-7)
    loud = lv.max(1, keepdims=True)
    return np.hstack([np.maximum(lv - loud, -40) / 12, np.maximum(loud - np.quantile(loud, 0.9), -40) / 12])


def path(a, b, band=600):
    """[(i, j)]: the cheapest way through, never further than 6 s from the straight line."""
    n, m = len(a), len(b)
    cost, back = np.full(m + 1, np.inf), []
    cost[0] = 0
    for i in range(n):
        lo, hi = max(0, int(i * m / n) - band), min(m, int(i * m / n) + band)
        d = np.sqrt(((b[lo:hi] - a[i]) ** 2).sum(1))
        new, came = np.full(m + 1, np.inf), np.zeros(m + 1, np.int8)
        slant, down = cost[lo:hi] + d, cost[lo + 1:hi + 1] + 1.15 * d
        took = np.where(slant <= down, 0, 1)
        best = np.minimum(slant, down)
        run = np.inf
        for k in range(hi - lo):                          # and along the other song
            along = run + 1.15 * d[k]
            if along < best[k]:
                best[k], took[k] = along, 2
            run = best[k]
        new[lo + 1:hi + 1], came[lo + 1:hi + 1] = best, took
        cost = new
        back.append(came)
    out, i, j = [], n - 1, m
    while i >= 0 and j > 0:
        out.append((i, j - 1))
        t = back[i][j]
        i, j = (i - 1, j - 1) if t == 0 else (i - 1, j) if t == 1 else (i, j - 1)
    return np.array(out[::-1])


def compare(one, two):
    xs = [hear.load(p) for p in (one, two)]
    ts = [hear.tracks(x) for x in xs]
    way = path(*map(shape, xs))
    to = np.interp(np.arange(len(ts[0]['level'])) / 2, way[:, 0], way[:, 1]) * 2
    slow = gaussian_filter1d(to, 300)                     # 1.5 s either way: the tempo
    others = np.array([j for j, _ in hear.vowel_onsets(ts[1])])
    rows = []
    onsets = [j for j, s in hear.vowel_onsets(ts[0]) if s > 9]
    for j, after in zip(onsets, onsets[1:]):
        near = others[np.abs(others - to[j]).argmin()]
        if abs(near - to[j]) > 12:
            continue
        end = others[others > near + 8]
        if after - j > 160 or not len(end) or abs(end[0] - to[after]) > 16:
            continue
        speed = max((slow[min(j + 100, len(slow) - 1)] - slow[max(j - 100, 0)]) / 200, 0.3)
        a, b = slice(j + 4, j + 24), slice(near + 4, near + 24)
        if not (ts[0]['voiced'][a].all() and ts[1]['voiced'][b].all()):
            continue
        rows.append(((near - slow[j]) * 5, np.log((end[0] - near) / speed / (after - j)),
                     np.median(ts[1]['level'][b]) - np.median(ts[0]['level'][a]),
                     np.median(ts[1]['pitch'][b]) - np.median(ts[0]['pitch'][a])))
    return np.array(rows)


if __name__ == '__main__':
    given, every = sys.argv[1:], []
    for one, two in zip(given[::2], given[1::2]):
        r = compare(one, two)
        if len(r) < 20:
            print(Path(one).parent.name, 'not followed')
            continue
        r = r - np.median(r, 0)
        every.append(r)
        print(Path(one).parent.name[:30], len(r))
    r = np.concatenate(every)
    for name, v in zip(('vowel, ms from the tempo', 'length, log', 'level, dB', 'pitch, semitones'), r.T):
        print(f'{name}: middle of the differences {np.median(np.abs(v)):.2f}, three quarters under '
              f'{np.quantile(np.abs(v), 0.75):.2f} (n={len(v)})')
