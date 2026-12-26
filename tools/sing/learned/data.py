"""Her sentences, cut in pieces to learn from, with some of the vowels made long."""
import json

import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.signal import lfilter

import where
from phones import BURSTING, GLIDING, NASALS, NEAR, kind
from sheet import HOP, told
from vocoder.grid import EDGES, GRID

HEARD = int((GRID < 0.45 * 16000).sum())                 # envelope levels, and bands of noise, that her 16 kHz
HISSED = int((EDGES[1:] <= 0.45 * 16000).sum())          # recordings hold: `widen` made up the rest
KEPT = ('env', 'noise', 'voiced', 'f0')


KEEPS = 0.12       # s: how long a movement remembers itself. Four women's held notes in VocalSet move so:
                   # 0.37, 0.76, 1.45 and 1.86 dB in 5, 25, 100 and 300 ms (measure.py)


class Movement:
    """How she moves about a held sound: a few directions, and a slow unsteady walk along each.

    The directions are hers. How fast she goes is a singer's: in speech no vowel is held for long enough to tell."""

    def __init__(self, ways):
        self.ways = ways                                   # (6, 84)
        self.targets, self.slow_ways = {}, None

    def draw(self, frames, rng, much=1.0):
        return wander(frames, len(self.ways), rng, KEEPS) * much


def wander(frames, ways, rng, long):
    """A walk about nothing, of size one, that forgets itself in so many seconds."""
    a = np.exp(-HOP / long)
    x = lfilter([np.sqrt(1 - a * a)], [1, -a], rng.standard_normal((frames + 400, ways)), axis=0)[400:]
    return gaussian_filter1d(x, 1.5, axis=0).astype('f4')


def load(refused=False):
    labels = json.loads((where.MADE / 'labels.json').read_text())
    names = sorted(labels)
    held = where.held_back()
    out = {}
    for name in names:
        if labels[name]['refused'] and not refused:
            continue
        with np.load(where.MADE / 'frames' / f'{name}.npz') as f:
            one = {k: f[k] for k in KEPT}
            pulse = f['pulse'] if 'pulse' in f.files else None
        one.update(pulse=pulse, phones=labels[name]['phones'], held=name in held, name=name)
        out[name] = one
    return out


def her_pulse(sheets):
    """How her breath swells in each period: (2, bands), the middle of all her sentences. One alone is uneven."""
    all_of = np.stack([s['pulse'] for s in sheets.values() if s['pulse'] is not None and not s['held']])
    turn = np.mean(all_of[:, 0] * np.exp(1j * all_of[:, 1]), 0)
    return np.stack([np.median(all_of[:, 0], 0), np.angle(turn)]).astype('f4')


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


def target_name(p):
    """Which held sound this is. The weak AH and ER are sounds of their own."""
    return p['ph'] + ('0' if p['ph'] in ('AH', 'ER') and not p['stress'] else '')


def targets(sheets, slow_ways):
    """For each sound that can be held, one real moment of hers: the most usual of her longest.

    It is a single moment and not a mean, for a mean of many mouths is nobody's mouth. The slow manner of that
    moment is taken off, and a sentence puts its own back on."""
    found = {}
    for one in sheets.values():
        for p in one['phones'][1:-3]:
            if p['part'] != 'nucleus' and p['ph'] not in NASALS and p['ph'] != 'L':
                continue
            s = steady(one, p)
            if s is None or (p['part'] == 'nucleus' and not p['stress'] and target_name(p)[-1] != '0'):
                continue
            both = np.concatenate([one['env'][s - 2:s + 3], one['noise'][s - 2:s + 3]], 1).mean(0)
            both = both - one['manner'][s] @ slow_ways
            found.setdefault(target_name(p), []).append((p['t1'] - p['t0'], both))
    out = {}
    for name, rows in found.items():
        rows.sort(key=lambda r: -r[0])
        x = np.stack([r[1] for r in rows[:max(16, len(rows) // 4)]])
        e = x[:, :50]
        far = np.abs(e[:, None] - e).mean(2)
        out[name] = x[np.median(far, 1).argmin()].astype('f4')
    return out


def stretched(one, movement, rng, chance=0.35):
    """The same sentence with some of its vowels held, and her own small movements going on through them.

    A sound held for longer comes nearer to the target of its kind, all the way in a tenth of a second."""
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
            i = np.arange(1, more + 1)
            there = np.clip(np.minimum(i, more + 1 - i) / 20, 0, 1)[:, None]
            there = there * there * (3 - 2 * there)
            aim = movement.targets.get(target_name(p))
            if aim is not None:
                aim = aim + one['manner'][s] @ movement.slow_ways
                aim = {'env': aim[:64], 'noise': aim[64:]}
            about = {}
            for k, ways in (('env', movement.ways[:, :64]), ('noise', movement.ways[:, 64:])):
                a, b = one[k][s] - z0 @ ways, one[k][s + 1] - z1 @ ways
                if k == 'noise':      # one frame's noise is a rough guess of itself: take the middle's
                    a = b = one[k][s - 2:s + 4].mean(0) - one['moves'][s - 2:s + 4].mean(0) @ ways
                base = a * (1 - w) + b * w
                if aim is not None:
                    base = base * (1 - there) + aim[k] * there
                about[k] = base + z @ ways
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


def care(phones, frames):
    """How much each frame counts: a stop's three times, and the frames about its burst five times."""
    out = np.ones(frames, 'f4')
    for p in phones:
        if p['ph'] in BURSTING:
            out[round(p['t0'] / HOP):round(p['t1'] / HOP)] = 3
            if p.get('burst') is not None:
                j = round(p['burst'] / HOP)
                out[max(j - 2, 0):j + 3] = 5
    return out


def stops(sheets):
    """Where each stop is, by what stands about it: {(before, stop, after): [(sentence, which sound)]}. Those that
    she lets go by unburst are among them."""
    out = {}
    for name, one in sheets.items():
        rows = one['phones']
        for i in range(1, len(rows) - 1):
            if rows[i]['ph'] in BURSTING:
                before = 'S' if rows[i - 1]['ph'] == 'S' else kind(rows[i - 1])
                after = rows[i + 1]['ph'] if rows[i + 1]['ph'] in NEAR else kind(rows[i + 1])
                out.setdefault((before, rows[i]['ph'], after), []).append((name, i))
    return out


def a_stop(places, rng):
    """One of them. A place she says a hundred times is drawn four times as often as one she says six times."""
    keys = sorted(places)
    odds = np.sqrt([len(places[k]) for k in keys])
    rows = places[keys[rng.choice(len(keys), p=odds / odds.sum())]]
    return rows[rng.integers(len(rows))]


def piece(one, frames, rng, about=None):
    """A cut of so many frames, with what the net is told of it. Short sentences are filled out with their end.
    `about` is the number of a sound that must be in it."""
    names, numbers = told(one['phones'], len(one['env']))
    n = len(names)
    most = max(n - frames, 0)
    a = int(rng.integers(0, most + 1))
    if about is not None:
        middle = round(one['phones'][about]['t0'] / HOP)
        a = int(np.clip(middle - rng.integers(frames // 4, 3 * frames // 4), 0, most))
    at = np.minimum(np.arange(a, a + frames), n - 1)
    out = {k: one[k][at] for k in (*KEPT, 'moves', 'manner')}
    return dict(out, care=care(one['phones'], n)[at], names=names[at], numbers=numbers[at], start=a)
