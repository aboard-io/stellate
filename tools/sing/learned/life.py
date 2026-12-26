"""What a living singer does that no plan writes down. Small, and never a gesture: nothing here starts, bends or ends
a note. Two that sing the same word twice do not sing it twice alike, for each walk goes on through the song.

The sizes are from the held notes of women in VocalSet. The pitch and the timing stray in the plan, not here."""
import numpy as np
from scipy.signal import lfilter

from data import wander
from sheet import HOP
from vocoder.grid import GRID

SWAY = 0.7                # dB
SPENT = 2.5               # dB: how much softer a breath's end is than its middle
AIRY = 3.0                # dB: how much breathier
REST = 0.35               # s: a rest as long as this has a breath taken in it


def phrases(phones, least=0.15):
    """The [start, end) of each breath's worth of singing, in frames."""
    out, begin = [], None
    for p in phones:
        if p['ph'] == 'PAU' and p['t1'] - p['t0'] >= least or p is phones[-1]:
            if begin is not None:
                out.append((round(begin / HOP), round((p['t0'] if p['ph'] == 'PAU' else p['t1']) / HOP)))
            begin = None
        elif begin is None and p['ph'] != 'PAU':
            begin = p['t0']
    return out


def effort(phones, count, rng):
    """(level, breathiness), dB at each frame."""
    level = wander(count, 1, rng, 0.4)[:, 0] * SWAY
    airy = np.zeros(count)
    for a, b in phrases(phones):
        b = min(b, count)
        t = np.arange(b - a) * HOP
        left = t[::-1]
        w = np.arange(b - a) / max(b - a, 1)
        level[a:b] -= SPENT * np.clip((w - 0.4) / 0.6, 0, 1) ** 2 * min(1, (b - a) * HOP / 3)
        level[a:b] -= 1.5 * np.exp(-t / 0.4)
        airy[a:b] += AIRY * np.exp(-left / 0.25)
    return level, airy


# How far a harmonic flickers from frame to frame, dB, at so many Hz: four women's held notes, less what the slower
# movements already give. The low harmonics stand still and the high ones never do; without it a held note is an organ.
FLICKER = ((100, 700, 1100, 2000, 3200, 5000, 9000), (0.05, 0.15, 0.45, 0.4, 0.7, 1.9, 2.4))


def flicker(count, rng):
    """(count, levels) dB, each level on its own, forgotten in 8 ms."""
    size = np.interp(GRID, *FLICKER)
    keep = np.exp(-HOP / 0.008)
    x = lfilter([np.sqrt(1 - keep ** 2)], [1, -keep], rng.standard_normal((count, len(GRID))), axis=0)
    return x * size


def lean(level, bins):
    """A softer voice is duller too: the top changes about twice as much as the bottom."""
    return level[:, None] * np.linspace(0.7, 1.4, bins)


def breaths(plan):
    """[(start, end)] in seconds: where the plan says a breath is taken, or in each long rest if it does not say."""
    if 'breaths' in plan:
        return plan['breaths']
    rests = [p for p in plan['phones'][1:-1] if p['ph'] == 'PAU' and p['t1'] - p['t0'] >= REST]
    return [(p['t1'] - 0.05 - min(0.4, p['t1'] - p['t0'] - 0.1), p['t1'] - 0.05) for p in rests]


def taken(plan, count, shape):
    """The breaths as noise in dB (count, bands), from the shape of her own H."""
    out = np.full((count, len(shape)), -120.0)
    for start, end in breaths(plan):
        a, b = round(start / HOP), min(round(end / HOP), count)
        swell = np.sin(np.pi * np.linspace(0, 1, b - a) ** 1.5) ** 2
        out[a:b] = shape + 10 * np.log10(swell + 1e-6)[:, None]
    return out
