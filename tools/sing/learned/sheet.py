"""What the net is told, frame by frame. The trainer and the singer both ask here, so they cannot disagree.

Nothing reaches further than two sounds either way. Time is told only near an edge, and the sounds on either side
fade from hearing away from it. So in the middle of a long note every frame is told the same, the vowel and nothing
more: it cannot drift, and it is the same vowel whatever stands beside it.
"""
import numpy as np

from phones import BURSTING, INDEX, PARTS

HOP = 0.005
AROUND = (-2, -1, 0, 1, 2)
NEAR = 0.125                             # s: further from an edge than this is "the middle"
FADES = (0.004, 0.010, 0.025, 0.060)           # s: how the edges fade
BURST_FADES = (0.005, 0.015, 0.040)
BESIDE = 0.050                           # s: how the sounds on either side fade
NUMBERS = 2 * len(FADES) + 2 + 2 + 2 * len(BURST_FADES) + 1 + 2
REST = dict(ph='PAU', stress=0, part='none', t0=0, t1=0.25)


def ids(phones):
    """(sounds, 3): which sound, its stress, its part of the syllable."""
    return np.array([(INDEX[p['ph']], int(p['stress'] > 0), PARTS[p['part']]) for p in phones])


def places(phones, frames):
    """Which sound each frame is in."""
    t = (np.arange(frames) + 0.5) * HOP
    return np.clip(np.searchsorted([p['t1'] for p in phones], t, 'right'), 0, len(phones) - 1)


def told(phones, frames):
    """(names: frames x 5 x 3 whole numbers; numbers: frames x NUMBERS)."""
    at = places(phones, frames)
    t = np.arange(frames) * HOP
    padded = np.concatenate([ids([REST, REST]), ids(phones), ids([REST, REST])])
    names = np.stack([padded[at + 2 + k] for k in AROUND], 1)
    begin = np.array([p['t0'] for p in phones])[at]
    end = np.array([p['t1'] for p in phones])[at]
    since, left = np.maximum(t - begin, 0), np.maximum(end - t, 0)
    lasts = np.array([0.25] + [min(p['t1'] - p['t0'], 0.25) for p in phones] + [0.25]) / 0.25
    a, b = np.minimum(since, NEAR), np.minimum(left, NEAR)
    out = [np.exp(-since / f) for f in FADES] + [np.exp(-left / f) for f in FADES]
    out += [a / NEAR, b / NEAR]
    before, after = np.exp(-since / BESIDE), np.exp(-left / BESIDE)
    out += [lasts[at] * before, lasts[at + 2] * after]
    burst = np.array([p.get('burst') if p.get('burst') is not None else np.nan for p in phones], float)
    # a frame hears of the burst of its own sound, or of the one just gone
    own, gone = burst[at], np.append(np.nan, burst[:-1])[at]
    # counted in whole frames: a burst stands on one, and 0.88 + 0.28 is not quite 1.16
    d = (np.arange(frames) - np.rint(np.where(np.isnan(own), gone, own) / HOP)) * HOP
    for f in BURST_FADES:
        out += [np.where(d >= 0, np.exp(-np.abs(d) / f), 0), np.where(d < 0, np.exp(-np.abs(d) / f), 0)]
    out += [np.where(np.isin(names[:, 2, 0], [INDEX[p] for p in BURSTING]) & np.isnan(own), 1.0, 0)]
    out += [before, after]                # the net takes these two off the end: see Net.forward
    return names, np.nan_to_num(np.stack(out, 1)).astype('f4')
