"""The pitch of a recording: how well each frame repeats at each lag (YIN), then the cheapest path through."""
import numpy as np

from .grid import HOP

UNVOICED = 0.32      # what an unvoiced frame costs: a frame that repeats worse than this is not voiced
TURN = 0.35          # the cost of starting or stopping the voice
LEAP = 1.2           # the cost of an octave's move in one frame
CHOICES = 8


def windows(x, centres, length):
    """(len(centres), length) of x about each centre, silence past the ends."""
    padded = np.pad(x, length)
    start = np.asarray(centres) - length // 2 + length
    return padded[np.clip(start, 0, len(padded) - length)[:, None] + np.arange(length)]


def repeats(x, rate, centres, low, high):
    """YIN's measure, 0 for a perfect repeat, at lags 0 .. rate / low."""
    most = int(rate / low) + 2
    held = int(0.0232 * rate)
    w = windows(x, centres, held + most)
    n = 1 << int(np.ceil(np.log2(held + most + 1)))
    cross = np.fft.irfft(np.conj(np.fft.rfft(w[:, :held], n)) * np.fft.rfft(w, n), n)[:, :most]
    sums = np.pad(np.cumsum(w ** 2, 1), ((0, 0), (1, 0)))
    power = sums[:, held:held + most] - sums[:, :most]
    d = np.maximum(power[:, :1] + power - 2 * cross, 0)
    total = np.cumsum(d[:, 1:], 1)
    out = np.ones_like(d)
    out[:, 1:] = d[:, 1:] * np.arange(1, most) / np.maximum(total, 1e-12)
    return out


def choices(measure, rate, high):
    """The best few dips of one frame: (Hz, cost). A longer lag costs a little, or every multiple would do."""
    first = max(2, int(rate / high))
    d = measure
    i = np.arange(first, len(d) - 1)
    i = i[(d[i] <= d[i - 1]) & (d[i] < d[i + 1])]
    i = i[np.argsort(d[i] + 0.04 * np.log2(i))[:CHOICES]]
    a, b, c = d[i - 1], d[i], d[i + 1]
    shift = 0.5 * (a - c) / np.maximum(a - 2 * b + c, 1e-9)
    hz = rate / (i + np.clip(shift, -1, 1))
    return hz, b + 0.04 * np.log2(high / hz)


def under(x, rate, hz=2500.0):
    """x with its highs taken off: breath lives there, and hides the voice's repeats."""
    f = np.fft.rfftfreq(len(x), 1 / rate)
    return np.fft.irfft(np.fft.rfft(x) / np.sqrt(1 + (f / hz) ** 6), len(x))


def track(x, rate, frames, low=65.0, high=1100.0):
    """(f0 at every frame, voiced or not). An unvoiced frame's f0 is drawn between its voiced neighbours'."""
    centres = np.round(np.arange(frames) * HOP * rate).astype(int)
    level = 10 * np.log10(np.mean(windows(x, centres, int(0.02 * rate)) ** 2, 1) + 1e-12)
    quiet = level < level.max() - 45
    x = under(x, rate)
    found = []
    for s in range(0, frames, 2000):
        measure = repeats(x, rate, centres[s:s + 2000], low, high)
        found += [choices(m, rate, high) for m in measure]
    back, cost, before = [], np.array([0.0]), np.array([])
    for j, (hz, own) in enumerate(found):
        if quiet[j]:
            hz, own = hz[:0], own[:0]
        # the last state of each frame is "no voice"
        move = np.full((len(hz) + 1, len(before) + 1), TURN)
        move[-1, -1] = 0
        if len(hz) and len(before):
            move[:-1, :-1] = np.minimum(LEAP * np.abs(np.log2(hz[:, None] / before)), 2 * TURN)
        whole = move + cost
        back.append(whole.argmin(1))
        cost = whole.min(1) + np.append(own, UNVOICED)
        before = hz
    f0, voiced = np.zeros(frames), np.zeros(frames, bool)
    s = int(cost.argmin())
    for j in range(frames - 1, -1, -1):
        hz = found[j][0] if not quiet[j] else []
        if s < len(hz):
            f0[j], voiced[j] = hz[s], True
        s = back[j][s]
    voiced = without_short(voiced, 6)
    f0, voiced = to_the_edges(x, rate, f0, voiced, high)
    f0 = between(f0, voiced)
    return f0, over_the_joins(x, rate, f0, voiced)


ALIKE = 0.75         # how like the next period a stretch must be, to be the voice's first or last
FURTHEST = 10        # frames: how far the voice is followed past where the track found it


def to_the_edges(x, rate, f0, voiced, high):
    """The voice followed out to its first and last periods.

    The track looks at 23 ms at a time, and starts and stops some 20 ms inside the voice. Left so, those periods
    would be made again as noise. Here a single period is held against its neighbour on the voice's side, whatever
    their sizes, and as long as the two are alike the voice is there."""
    f0, voiced = f0.copy(), voiced.copy()
    loud = np.sqrt(np.mean(x * x)) * 0.01
    for a, b in runs(voiced):
        for j, way in ((a, -1), (b - 1, 1)):
            for _ in range(FURTHEST):
                near, j = j, j + way
                if j < 0 or j >= len(f0) or voiced[j]:
                    break
                hz = beside(x, rate, int(round(j * HOP * rate)), f0[near], -way, loud)
                if not hz or hz > high:
                    break
                f0[j], voiced[j] = hz, True
    return f0, voiced


def over_the_joins(x, rate, f0, voiced):
    """Where a hum opens into a vowel, one period is not like the next, and the voice seems to stop for a frame or
    four. If the sound is as strong there as before and after, and the pitch goes on, so does the voice."""
    voiced = voiced.copy()
    at = np.round(np.arange(len(f0)) * HOP * rate).astype(int)
    level = np.sqrt(np.mean(windows(x, at, int(0.01 * rate)) ** 2, 1))
    for a, b in runs(~voiced):
        if 0 < a and b < len(f0) and b - a <= 4 and abs(np.log2(f0[b] / f0[a - 1])) < 0.2:
            if level[a:b].min() > 0.5 * min(level[a - 1], level[b]):
                voiced[a:b] = True
    return voiced


def beside(x, rate, at, hz, way, loud):
    """The pitch at `at`, from the period about it and the one after (way 1) or before (-1); 0 if they differ."""
    period = rate / hz
    long = int(round(period))
    lags = np.arange(int(period * 0.88), int(period * 1.12) + 2)
    first = at - long // 2
    if min(first, first + way * lags[-1]) < 0 or max(first, first + way * lags[-1]) + long > len(x):
        return 0
    one = x[first:first + long]
    size = np.sqrt(np.mean(one * one))
    others = x[first + way * lags[:, None] + np.arange(long)]
    like = others @ one / (np.sqrt(np.sum(others ** 2, 1)) * size * np.sqrt(long) + 1e-12)
    best = int(like.argmax())
    return rate / lags[best] if like[best] > ALIKE and size > loud else 0


def runs(mask):
    """The [start, end) of each stretch that is true."""
    edge = np.flatnonzero(np.diff(np.concatenate([[0], mask.astype(int), [0]])))
    return edge.reshape(-1, 2)


def without_short(voiced, least):
    out = voiced.copy()
    for a, b in runs(voiced):
        if b - a < least:
            out[a:b] = False
    return out


def between(f0, voiced):
    if not voiced.any():
        return np.full(len(f0), 150.0)
    at = np.flatnonzero(voiced)
    return np.exp(np.interp(np.arange(len(f0)), at, np.log(f0[at])))
