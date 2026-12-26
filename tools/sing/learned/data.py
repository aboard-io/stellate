"""Her sentences, cut in pieces to learn from, with some of the vowels made long."""
import json

import numpy as np
from scipy.signal import lfilter

import where
from phones import GLIDING, NASALS
from sheet import HOP, told

KEPT = ('env', 'noise', 'voiced', 'f0')


class Movement:
    """How she moves about a held sound: a few directions, and a filter of noise for each that moves as she does."""

    def __init__(self, ways, filters, sizes):
        self.ways, self.filters, self.sizes = ways, filters, sizes     # (6, 84), (6, 4), (6,)

    def draw(self, frames, rng, much=1.0):
        warm = 200
        out = []
        for a, s in zip(self.filters, self.sizes):
            x = lfilter([1], np.concatenate([[1], -a]), rng.standard_normal(frames + warm))[warm:]
            out.append(x * s)
        return (np.stack(out, 1) * much).astype('f4')


def load(refused=False):
    labels = json.loads((where.MADE / 'labels.json').read_text())
    names = sorted(labels)
    held = where.held_back([n for n in names if not labels[n]['refused']])
    out = {}
    for name in names:
        if labels[name]['refused'] and not refused:
            continue
        with np.load(where.MADE / 'frames' / f'{name}.npz') as f:
            one = {k: f[k] for k in KEPT}
        one.update(phones=labels[name]['phones'], held=name in held, name=name)
        out[name] = one
    return out


def steady(one, p):
    """The frame of a sound where she holds the stillest. A gliding vowel is held on its first half."""
    a, b = round(p['t0'] / HOP), round(p['t1'] / HOP)
    long = b - a
    lo = a + max(4, int(0.25 * long))
    hi = a + int((0.5 if p['ph'] in GLIDING else 0.7) * long)
    if long < 12 or hi - lo < 1:
        return None
    env = one['env']
    at = np.arange(lo, hi + 1)
    at = at[(at >= 3) & (at < len(env) - 4)]
    at = at[one['voiced'][at] > 0.5]
    if not len(at):
        return None
    return int(at[np.abs(env[at + 3] - env[at - 3])[:, :50].mean(1).argmin()])


def stretched(one, movement, rng, chance=0.35):
    """The same sentence with some of its vowels held, and her own small movements going on through them."""
    pieces = {k: [] for k in (*KEPT, 'moves', 'manner')}
    phones, late, done = [], 0.0, 0
    for p in one['phones']:
        q = dict(p, t0=p['t0'] + late)
        if q.get('burst') is not None:
            q['burst'] += late
        sings = p['part'] == 'nucleus' or p['ph'] in NASALS or p['ph'] == 'L'
        s = steady(one, p) if sings and rng.random() < chance * (1 if p['part'] == 'nucleus' else 0.4) else None
        if s is not None:
            more = int(np.exp(rng.uniform(np.log(12), np.log(240 if p['part'] == 'nucleus' else 60))))
            for k in pieces:
                pieces[k].append(one[k][done:s + 1])
            w = (np.arange(1, more + 1) / (more + 1))[:, None]
            z = movement.draw(more, rng)
            z0, z1 = one['moves'][s], one['moves'][s + 1]
            edge = np.minimum(1, np.minimum(np.arange(1, more + 1), np.arange(more, 0, -1)) / 8)[:, None]
            z = z * edge + (z0 * (1 - w) + z1 * w) * (1 - edge)
            about = {}
            for k, ways in (('env', movement.ways[:, :64]), ('noise', movement.ways[:, 64:])):
                a, b = one[k][s] - z0 @ ways, one[k][s + 1] - z1 @ ways
                if k == 'noise':      # one frame's noise is a rough guess of itself: take the middle's
                    a = b = one[k][s - 2:s + 4].mean(0) - one['moves'][s - 2:s + 4].mean(0) @ ways
                about[k] = a * (1 - w) + b * w + z @ ways
            pieces['env'].append(about['env'])
            pieces['noise'].append(about['noise'])
            pieces['voiced'].append(np.ones(more, 'f4'))
            pieces['f0'].append(one['f0'][s] * (1 - w[:, 0]) + one['f0'][s + 1] * w[:, 0])
            pieces['moves'].append(z)
            pieces['manner'].append(np.repeat(one['manner'][s:s + 1], more, 0))
            done = s + 1
            late += more * HOP
        q['t1'] = p['t1'] + late
        phones.append(q)
    out = {k: np.concatenate(v + [one[k][done:]]).astype('f4') for k, v in pieces.items()}
    return dict(out, phones=phones, whole=late == 0)


def piece(one, frames, rng):
    """A cut of so many frames, with what the net is told of it. Short sentences are filled out with their end."""
    names, numbers = told(one['phones'], len(one['env']))
    n = len(names)
    a = int(rng.integers(0, max(n - frames, 0) + 1))
    at = np.minimum(np.arange(a, a + frames), n - 1)
    out = {k: one[k][at] for k in (*KEPT, 'moves', 'manner')}
    return dict(out, names=names[at], numbers=numbers[at], start=a)
