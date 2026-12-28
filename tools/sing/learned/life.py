"""What a living singer does that no plan writes down. Small, and never a gesture: nothing here starts, bends or ends
a note. Two that sing the same word twice do not sing it twice alike, for each walk goes on through the song.

The sizes are from the held notes of women in VocalSet. The pitch and the timing stray in the plan, not here."""
import os

import numpy as np
from scipy.signal import lfilter

from data import wander
from sheet import HOP
from vocoder.grid import BANDS, CENTRES, GRID

SWAY = 0.7                # dB
SPENT = 2.5               # dB: how much softer a breath's end is than its middle
AIRY = 3.0                # dB: how much breathier
INTAKE = -27.0            # dB: a breath, against the voice
VOICE = -24.0             # dB: a little under a sung vowel of hers (-16.5), where a listener put it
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
    """(level, breathiness), dB at each frame, for a plan that does not say (tools/sing/phrasing gives `loud` and
    `airy`, and then nothing here is added to them)."""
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


SHADE = np.clip(np.log2(GRID / 500) / 2, -0.4, 1)        # how much of the plan's `shade` each level has


TILT = np.clip(np.log2(CENTRES / 1500), -2, 2) / 2     # -1 low, 1 high
COLOURS, FURTHER = 3.0, 6.0                              # dB at the top: how breaths differ; how far off they all are


# What has been tried here and is not in the engine yet (docs/SINGER.md). With none of them this is the engine's voice.
# hurried, clearer, onceshut: sing.py; breaths: `taken`. MENDS=hurried,onceshut in the environment turns some on.
MENDS = set(filter(None, os.environ.get('MENDS', '').split(',')))


def hump(rng):
    """Somewhere in the middle of the bands, a little more or a little less."""
    return np.exp(-0.5 * (np.log2(CENTRES / 1000 / 2 ** rng.uniform(-1, 1.5)) / 0.5) ** 2)


# A held note of a real voice is never the same wave twice: its harmonics turn against one another, slowly, by 0.25 to
# 0.3 radians where ours turned 0.1 (docs/SINGER.md, "Joins and held vowels"). The lowest hardly do
TURN = 0.47                              # radians put in, for 0.28 found again by the same measure
TURNS = TURN * np.clip(np.log2(GRID / 250), 0, 1)


def turning(count, rng):
    """(count, levels) radians: smooth from level to level, and forgotten in half a second."""
    few = wander(count, 9, rng, 0.5)
    at = np.linspace(0, 8, len(GRID))
    i = np.minimum(at.astype(int), 7)
    w = at - i
    return (few[:, i] * (1 - w) + few[:, i + 1] * w) / np.sqrt((1 - w) ** 2 + w ** 2) * TURNS


THROUGH = 2.0


def through(f0, swing):
    """The pitch at which the envelope is read. In a vibrato each harmonic sweeps through the resonances of the throat,
    and its level and its phase go with it: by twice as much as over our 64 levels, which are wider than they are."""
    return f0 * 2 ** ((THROUGH - 1) * np.asarray(swing) / 12)


def breaths(plan):
    """[(start, end, dB)]: where the plan says a breath is taken, or in each long rest if it does not say. The dB are
    against the voice's ordinary loudness (`intakes`)."""
    if 'breaths' in plan:
        return [(*b, g) for b, g in zip(plan['breaths'], plan.get('intakes') or [INTAKE] * len(plan['breaths']))]
    rests = [p for p in plan['phones'][1:-1] if p['ph'] == 'PAU' and p['t1'] - p['t0'] >= REST]
    return [(p['t1'] - 0.05 - min(0.4, p['t1'] - p['t0'] - 0.1), p['t1'] - 0.05, INTAKE) for p in rests]


def taken(plan, count, shape_before, rng):
    """The breaths as noise in dB (count, bands). The mouth is already set for what comes next, so each breath has the
    colour of her own H before that vowel (`shape_before`: vowel to bands, their whole at 0 dB). A quick one is
    snatched, and loudest at its end; a long one fills slowly and eases off."""
    out = np.full((count, BANDS), -120.0)
    for start, end, level in breaths(plan):
        a, b = round(start / HOP), min(round(end / HOP), count)
        if b - a < 4:
            continue
        vowel = next((p['ph'] for p in plan['phones'] if p['t0'] >= end - 0.03 and p['part'] == 'nucleus'), 'AH')
        late = np.clip(1.9 - 1.6 * (end - start) + 0.25 * rng.standard_normal(), 0.8, 2.2)
        swell = np.sin(np.pi * np.linspace(0, 1, b - a) ** late) ** rng.uniform(1.2, 2.2)
        # no two alike: one darker, one brighter, one with more of the throat in it. And further off: less of the top
        shape = shape_before(vowel)
        if 'breaths' in MENDS:
            shape = shape + COLOURS * rng.standard_normal() * TILT + 2.0 * rng.standard_normal() * hump(rng)
            shape = shape - FURTHER * np.clip(TILT, 0, None)
            shape = shape - 10 * np.log10(np.sum(10 ** (shape / 10)))
        out[a:b] = shape + VOICE + level + 10 * np.log10(swell + 1e-6)[:, None]
    return out


HUMP, LACKS = (1850, 11.0, 3.4), (3600, 7.0, 2.8)       # Hz, dB, levels either side


def rounder(phones, f0):
    """(frames, levels) dB for a long low OH. Held at 260 Hz hers has 11 dB too much at 1.8 kHz, as an EH has, and 7
    too little at 3.6, against seven women; `your` beside it has not, so the two sounded like two people."""
    n = np.arange(len(GRID))
    shape = sum(way * size * np.exp(-0.5 * ((n - np.interp(hz, GRID, n)) / wide) ** 2)
                for way, (hz, size, wide) in ((-1, HUMP), (1, LACKS)))
    much, t = np.zeros(len(f0)), np.arange(len(f0)) * HOP
    for p in phones:
        if p['ph'] == 'OW' and p['part'] == 'nucleus' and p['t1'] - p['t0'] >= 0.25:
            much = np.maximum(much, np.clip(np.minimum(t - p['t0'], p['t1'] - t) / 0.06 + 0.5, 0, 1))
    return (much * np.clip((400 - f0) / 80, 0, 1))[:, None] * shape
