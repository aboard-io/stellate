"""What a living singer does that no plan writes down. Small, and never a gesture: nothing here starts, bends or ends
a note. Two that sing the same word twice do not sing it twice alike, for each walk goes on through the song.

The sizes are from the steadiest held notes of women in VocalSet: the pitch strays 10 cents, the level 0.8 dB, and
both are forgotten in about an eighth of a second."""
import numpy as np

from data import wander
from sheet import HOP

STRAY = (6.0, 5.0)        # cents: quick and slow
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


def pitch(f0, rng):
    quick, slow = wander(len(f0), 1, rng, 0.12)[:, 0], wander(len(f0), 1, rng, 1.0)[:, 0]
    return f0 * 2 ** ((quick * STRAY[0] + slow * STRAY[1]) / 1200)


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


def lean(level, bins):
    """A softer voice is duller too: the top changes about twice as much as the bottom."""
    return level[:, None] * np.linspace(0.7, 1.4, bins)


def taken(phones, count, shape):
    """The breath taken in each long rest: noise in dB (count, bands), from the shape of her own H."""
    out = np.full((count, len(shape)), -120.0)
    for p in phones[1:-1]:
        long = p['t1'] - p['t0']
        if p['ph'] != 'PAU' or long < REST:
            continue
        lasts = min(0.4, long - 0.1)
        b = round((p['t1'] - 0.05) / HOP)
        a = b - round(lasts / HOP)
        w = np.linspace(0, 1, b - a)
        swell = np.sin(np.pi * w ** 1.5) ** 2
        out[a:b] = shape + 10 * np.log10(swell + 1e-6)[:, None]
    return out
