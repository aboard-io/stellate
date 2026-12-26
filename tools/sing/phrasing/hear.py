"""What a singer did, from the sound: notes, vibrato, slides, loudness, breaths.

Everything is held at 5 ms a frame. Pitch is in semitones (MIDI), level in dB. What a tracker cannot be sure of it
leaves out: a note with too little voice in it, a vibrato that is not regular, a breath that may be an S.
`test_phrasing.py` holds each tracker to sounds whose answers are known."""
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter1d, median_filter, minimum_filter1d
from scipy.signal import butter, sosfiltfilt

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from vocoder.pitch import runs, track  # noqa: E402

HOP, RATE = 0.005, 24000
FEWEST = 14              # frames: 70 ms, the shortest note believed
PHRASE = 0.18            # s: a silence of the voice as long as this ends a phrase
CYCLE = (3.8, 8.5)       # Hz: slower is a wander, faster is a shake of the tracker's
LEAST = 0.12             # semitones each way: under this it is not called vibrato


def load(path, start=0, long=None):
    """A recording, one channel at 24 kHz."""
    cut = ['-ss', str(start)] + (['-t', str(long)] if long else [])
    raw = subprocess.run(['ffmpeg', '-v', 'error', *cut, '-i', str(path), '-ac', '1', '-ar', str(RATE), '-f', 'f32le',
                          '-'], stdin=subprocess.DEVNULL, capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<f4').astype(float)


def level(x, low, high, long=0.02, rate=RATE):
    """dB in a band at each frame."""
    y = sosfiltfilt(butter(3, [low, min(high, 0.49 * rate)], 'bandpass', fs=rate, output='sos'), x) ** 2
    n = int(len(x) / rate / HOP) + 1
    total = np.concatenate([[0], np.cumsum(y)])
    at = np.round(np.arange(n) * HOP * rate).astype(int)
    a, b = np.clip(at - int(long / 2 * rate), 0, len(x)), np.clip(at + int(long / 2 * rate), 0, len(x))
    return 10 * np.log10((total[b] - total[a]) / np.maximum(b - a, 1) + 1e-10)


def tracks(x, rate=RATE):
    """What is measured once a frame."""
    n = int(len(x) / rate / HOP) + 1
    f0, voiced = track(x, rate, n)
    return {'pitch': 69 + 12 * np.log2(f0 / 440), 'voiced': voiced, 'level': level(x, 90, 6000, rate=rate),
            'open': level(x, 350, 3200, rate=rate), 'low': level(x, 900, 4000, rate=rate),
            'high': level(x, 5000, 11000, rate=rate)}


def steps(pitch, voiced, change=9.0):
    """The note sung at each frame, to the nearest third of a semitone, or -1. The cheapest path: a note costs what
    it is away from the voice, smoothed over a cycle of vibrato, and a new note costs `change`."""
    out = np.full(len(pitch), np.nan)
    for a, b in runs(voiced):
        if b - a < FEWEST:
            continue
        p = pitch[a:b]
        smooth = gaussian_filter1d(p, 9, mode='nearest')
        grid = np.arange(np.floor(p.min()) - 1, np.ceil(p.max()) + 1.01, 1 / 3)
        own = np.minimum(np.abs(smooth[:, None] - grid) / 0.6, 2.0) ** 1.5 * 0.5
        cost, back = own[0].copy(), []
        for j in range(1, b - a):
            best = int(cost.argmin())
            fresh = cost[best] + change
            stay = cost <= fresh
            back.append(np.where(stay, np.arange(len(grid)), best))
            cost = np.where(stay, cost, fresh) + own[j]
        s = int(cost.argmin())
        out[b - 1] = grid[s]
        for j in range(b - a - 2, -1, -1):
            s = back[j][s]
            out[a + j] = grid[s]
    return out


def cuts(t, a, b):
    """Where, inside a stretch of one pitch, a consonant starts a new note: a dip in the open band."""
    lv = gaussian_filter1d(t['open'], 1.5)
    here = lv[a:b]
    out, last = [], a
    if b - a < 2 * FEWEST:
        return out
    around = np.array([max(here[max(0, j - 30):j + 1].max() - here[j], 0) for j in range(b - a)])
    after = np.array([max(here[j:j + 30].max() - here[j], 0) for j in range(b - a)])
    dip = np.minimum(around, after)
    for c, d in runs(dip > 8):
        j = a + c + int(dip[c:d].argmax())
        if j - last >= FEWEST and b - j >= FEWEST:
            out.append(j)
            last = j
    return out


def passing(p):
    """A piece of pitch that is on its way somewhere, and not a note: short, and moving one way all through."""
    if len(p) > 50:
        return 0
    third = max(len(p) // 3, 1)
    moved = np.median(p[-third:]) - np.median(p[:third])
    straight = abs(np.corrcoef(np.arange(len(p)), p)[0, 1]) if np.ptp(p) > 0 else 0
    return np.sign(moved) if abs(moved) * 1.5 > 0.5 + 0.008 * len(p) and straight > 0.93 else 0


def notes(t):
    """[{a, b, midi, joined}] in frames. joined: the voice did not stop between this note and the one before."""
    path = steps(t['pitch'], t['voiced'])
    out = []
    for a, b in runs(~np.isnan(path)):
        edge = [a, *(a + 1 + np.flatnonzero(np.diff(path[a:b]))), b]
        whole = [[c, d] for c, d in zip(edge, edge[1:])]
        solid = [(c, d) for c, d in whole if d - c >= FEWEST and not passing(t['pitch'][c:d])]
        if not solid:
            continue
        # what lies between two notes is the way from one to the other: they meet half way
        meet = [a]
        for (c, d), (e, f) in zip(solid, solid[1:]):
            here, there = np.median(t['pitch'][c:d]), np.median(t['pitch'][e:f])
            past = np.abs(t['pitch'][d:e] - there) < np.abs(t['pitch'][d:e] - here)
            meet.append(d + int(np.argmax(past)) if past.any() else (d + e) // 2)
        meet.append(b)
        for c, d in zip(meet, meet[1:]):
            if out and out[-1]['b'] == c and abs(np.median(t['pitch'][c:d]) - out[-1]['midi']) < 0.5 and c != a:
                c = out.pop()['a']
            inner = [c, *cuts(t, c, d), d]
            for e, f in zip(inner, inner[1:]):
                if f - e < FEWEST:
                    continue
                mid = t['pitch'][e + (f - e) // 5:f - (f - e) // 5]
                out.append({'a': int(e), 'b': int(f), 'midi': float(np.median(mid)),
                            'joined': bool(out and out[-1]['b'] >= e - 2)})
    return phrased(out)


def phrased(out):
    """Which phrase a note is in, and how far through."""
    k = 0
    for i, n in enumerate(out):
        if i and (n['a'] - out[i - 1]['b']) * HOP > PHRASE:
            k += 1
        n['phrase'] = k
    for p in range(k + 1):
        some = [n for n in out if n['phrase'] == p]
        for i, n in enumerate(some):
            n['nth'], n['of'] = i, len(some)
    return out


def vibrato(pitch, a, b):
    """The half turns of a note's vibrato, or None: {turns: [(s after the note began, semitones either way)], rate}.

    A turn is a crest or a trough of the pitch with its slow movement taken away. It is a vibrato when four or more
    come one after the other, each 60 to 130 ms after the last and none more than twice another beside it."""
    p = pitch[a:b]
    if len(p) < 60:
        return None
    pad = np.pad(p, 60, mode='reflect', reflect_type='odd')
    slow = gaussian_filter1d(pad, 17)
    y = gaussian_filter1d(pad - slow, 1.5)[60:-60]
    crest = [j for j in range(1, len(y) - 1) if (y[j] - y[j - 1]) * (y[j + 1] - y[j]) <= 0 and y[j] != y[j - 1]]
    kept = []
    for j in crest:                                     # crests and troughs by turns, small ripples dropped
        if kept and np.sign(y[j]) == np.sign(y[kept[-1]]):
            if abs(y[j]) > abs(y[kept[-1]]):
                kept[-1] = j
        elif abs(y[j]) > 0.05:
            kept.append(j)
    best, run = [], []
    for j in kept:
        gap = (j - run[-1]) * HOP if run else 0
        size = abs(y[j] - y[run[-1]]) / 2 if run else 0
        if run and 0.5 / CYCLE[1] < gap < 0.5 / CYCLE[0] and size > LEAST:
            run.append(j)
        else:
            run = [j]
        if len(run) > len(best):
            best = list(run)
    if len(best) < 5:
        return None
    sizes = np.abs(np.diff(y[best])) / 2
    # the filter rings half a turn before a sudden start, and after a sudden end
    while len(sizes) > 4 and sizes[0] < 0.5 * np.median(sizes[1:4]):
        best, sizes = best[1:], sizes[1:]
    while len(sizes) > 4 and sizes[-1] < 0.5 * np.median(sizes[-4:-1]):
        best, sizes = best[:-1], sizes[:-1]
    if np.median(np.maximum(sizes[1:], sizes[:-1]) / np.minimum(sizes[1:], sizes[:-1])) > 1.6:
        return None
    # the slow movement's filter takes this share of a wave of that speed away with it
    rate = (len(best) - 1) / 2 / ((best[-1] - best[0]) * HOP)
    kept_share = 1 - np.exp(-2 * (np.pi * rate * 17 * HOP) ** 2)
    kept_share *= np.exp(-2 * (np.pi * rate * 1.5 * HOP) ** 2)
    return {'turns': [((best[i] + best[i + 1]) / 2 * HOP, float(s / kept_share), (best[i + 1] - best[i]) * HOP)
                      for i, s in enumerate(sizes)],
            'rate': float(rate), 'first': best[0] * HOP, 'last': best[-1] * HOP}


def slide(t, one, two):
    """How the voice went from one note to the next, where it did not stop: {size, long, middle} or None.

    long: the time from a tenth to nine tenths of the way, times 1.25. middle: when half way, in frames."""
    if two['a'] - one['b'] > 2 or not two['joined']:
        return None
    a, b = max(one['a'], one['b'] - 60), min(two['b'], two['a'] + 60)
    p = median_filter(t['pitch'][a:b], 5)
    size = two['midi'] - one['midi']
    if abs(size) < 0.7:
        return None
    way = (p - one['midi']) / size
    mid = two['a'] - a
    half = [j for j in range(1, len(way)) if way[j - 1] < 0.5 <= way[j]]
    if not half:
        return None
    h = min(half, key=lambda j: abs(j - mid))
    s, e = h, h
    while s > 0 and way[s] > 0.1:
        s -= 1
    while e < len(way) - 1 and way[e] < 0.9:
        e += 1
    if s == 0 or e == len(way) - 1:
        return None
    dip = t['open'][a + s:a + e + 1]
    beside = min(np.median(t['open'][one['a']:one['b']]), np.median(t['open'][two['a']:two['b']]))
    return {'size': float(size), 'long': (e - s) * HOP * 1.25, 'middle': int(a + h),
            'dip': float(beside - dip.min()), 'start': int(a + s), 'end': int(a + e)}


def scoop(t, n):
    """How a note that follows a stop of the voice begins: {under (semitones, minus is below), long} or None."""
    if n['b'] - n['a'] < 40:
        return None
    p = gaussian_filter1d(t['pitch'][n['a']:n['a'] + 60], 1.5)
    own = np.median(t['pitch'][n['a'] + 30:min(n['b'], n['a'] + 70)])
    # the first 15 ms are the tracker's, not the singer's
    under = float(p[3] - own)
    if abs(under) > 7:
        return None
    there = np.flatnonzero(np.abs(p[3:] - own) < max(0.2, 0.15 * abs(under)))
    return {'under': under, 'long': (int(there[0]) if len(there) else 57) * HOP}


def breaths(t, some):
    """The breaths taken between phrases: [{a, b (frames), loud (dB against the voice), before, gap}].

    A breath is a noise of 0.1 s or more in a stop of the voice, over the silence by 8 dB, stronger at 1 to 4 kHz than
    over 5 kHz as an S never is, and not run into the voice before it as an F or a T is."""
    voice = np.quantile(t['level'][t['voiced']], 0.6) if t['voiced'].any() else 0
    out = []
    for one, two in zip(some, some[1:]):
        a, b = one['b'], two['a']
        if (b - a) * HOP < 0.15 or (b - a) * HOP > 2.5:
            continue
        low, high = gaussian_filter1d(t['low'], 3), gaussian_filter1d(t['high'], 3)
        floor = min(np.quantile(low[a:b], 0.08), minimum_filter1d(low, 401)[(a + b) // 2] + 6)
        noisy = (low[a:b] > floor + 8) & (low[a:b] > high[a:b] - 3) & ~t['voiced'][a:b]
        found = [(c, d) for c, d in runs(noisy) if (d - c) * HOP >= 0.1 and c > 3]
        if found:
            c, d = max(found, key=lambda r: r[1] - r[0])
            out.append({'a': int(a + c), 'b': int(a + d), 'loud': float(t['level'][a + c:a + d].max() - voice),
                        'gap': (b - a) * HOP, 'to': (b - a - d) * HOP, 'from': c * HOP})
    return out


def vowel_onsets(t):
    """When each vowel opens, in frames: half way (in dB) up the rise of the open band out of a consonant."""
    lv = gaussian_filter1d(t['open'], 1.2)
    top = np.quantile(lv[t['voiced']], 0.8) if t['voiced'].any() else 0
    out, j, n = [], 0, len(lv)
    low, at = lv[0], 0
    high, up, peak = -999.0, False, 0
    for j in range(n):
        if not up:
            if lv[j] < low:
                low, at = lv[j], j
            if lv[j] > low + 6 and lv[j] > top - 22 and t['voiced'][j]:
                up, high, peak = True, lv[j], j
        else:
            if lv[j] > high:
                high = lv[j]
                if high > low + 6:
                    peak = j
            if lv[j] < high - 5 or j == n - 1:
                early = max(lv[at:min(at + 40, peak + 1)].max(), low + 6)      # as high as it is 0.2 s on
                half = early - min(6.0, 0.5 * (early - low))
                rise = at + int(np.argmax(lv[at:peak + 1] >= half))
                out.append((rise, float(early - low)))
                up, low, at = False, lv[j], j
    return out
