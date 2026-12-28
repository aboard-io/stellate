"""One layer of the shortest path per pair of phones."""

from collections import defaultdict
from dataclasses import dataclass
import json
import re

import numpy as np

from inventory import OUT, VOWELS, STOPS, LIQUIDS, distance
from stress import pronunciation
from vocoder import HOP
from vocoder.grid import GRID


@dataclass
class Target:
    ph: str
    start: int
    end: int
    hz: float
    stress: bool = False
    glide: int | None = None

    @property
    def length(self):
        return self.end - self.start


def targets(plan, baseline=False):
    if plan['hop'] != HOP:
        raise ValueError('Expected 5 ms plan')
    f0 = np.asarray(plan['f0'])
    if not len(f0) or not np.isfinite(f0).all() or np.any(f0 < 0):
        raise ValueError('Invalid pitch track')
    spans = [Target('PAU', 0, 0, 0)]

    def append(ph, end, stress=False, glide=None):
        if spans[-1].ph == ph:
            spans[-1].end = end
            spans[-1].stress |= stress
        else:
            spans.append(Target(ph, spans[-1].end, end, 0, stress, glide))

    for p in plan['phones']:
        a, b = [round(p[t] / HOP) for t in ('t0', 't1')]
        if a < spans[-1].end or b <= a or b > len(f0):
            raise ValueError(f'Bad phone times {p}')
        if a > spans[-1].end:
            append('PAU', a)
        ph = re.sub('[012]$', '', p['ph'].upper())
        stress = int(p.get('stress', 0))
        if baseline:
            append(ph, b, stress == 1)
        else:
            glide = round(p['glide'] / HOP) if 'glide' in p else None
            append(pronunciation(ph, stress), b, bool(stress), glide)
    append('PAU', len(f0))
    for span in spans:
        hz = f0[span.start:span.end]
        if np.any(hz > 0):
            span.hz = np.median(hz[hz > 0])
    return spans


@dataclass
class Phone:
    ph: str
    src: str
    before: str
    after: str
    start: int
    mid: int
    end: int
    burst: int
    quality: float
    hz: float
    stress: int | None

    def tail(self, baseline):
        if self.burst < 0:
            return 0
        return self.end - self.burst + (3 if baseline else 2)


def power(level):
    return 10 * np.log10(np.sum(10 ** (level / 10), axis=-1) + 1e-12)


def vowel_cost(frame, t):
    # A strong formant may fall between two harmonics of a high note.
    # Judge this candidate at the written pitch, including its breath.
    if not t.hz:
        return 0
    hz = np.arange(t.hz, 7500, t.hz)
    tone = power(np.interp(hz, GRID, frame[:64])) - 3
    air = power(frame[64:84]) - tone
    return .55 * abs(tone + (18 if t.stress else 21)) + .8 * abs(air + 23)


class Voice:
    def __init__(self, exclude=(), baseline=False):
        self.baseline = baseline
        index = json.loads((OUT / 'index.json').read_text())
        phones = [Phone(**p) for p in index['phones']]
        self.offsets = index['offsets']
        self.pool = defaultdict(list)
        self.pairs = defaultdict(list)
        for p in phones:
            if p.src not in exclude:
                self.pool[p.ph].append(p)
        for i, j in index['movements']:
            a, b = phones[i], phones[j]
            if a.src not in exclude:
                self.pairs[a.ph, b.ph].append((a, b))
        with np.load(OUT / 'speaker.npz') as data:
            self.frames = np.column_stack([data[k] for k in
                                           ('env', 'noise', 'voiced')])
            self.spec = data['spectra']
            self.jumps = data['jumps']
        self.middle = {}
        self.typical = {}
        self.vowels = {}
        for ph, pool in self.pool.items():
            mid = [p.mid for p in pool]
            if ph in VOWELS:
                self.vowels[ph] = np.median(self.frames[mid, :64], axis=0)
            self.typical[ph] = np.median(self.spec[mid], axis=0)
            self.middle[ph] = np.sort(distance(self.spec[mid],
                                               self.spec[np.subtract(mid, 1)]))

    def release_level(self, p):
        end = min(p.end, p.burst + 3)
        return self.frames[p.burst:end, 74:82].max()

    def cost(self, p, t, context, incoming):
        if t.ph == 'PAU':
            return 0
        match = p.before if not incoming else p.after
        context_cost = .8 if self.baseline else 4.8
        cost = context_cost * (context != match) + 3 * (1 - p.quality)
        width = p.end - p.start
        if p.hz and t.hz:
            cost += 3 * abs(np.log2(p.hz / t.hz))
        s = self.spec[p.mid]
        if t.ph in VOWELS:
            cost += .43 * distance(s, self.typical[t.ph])
            cost += .32 * abs(s.max() + (18 if t.stress else 21))
            cost += max(0, min(t.length, 24) - width) * .14
            cost += 8 * (1 - self.frames[p.mid, 84])
            if not self.baseline:
                cost += vowel_cost(self.frames[p.mid], t)
                # A good midpoint may hide aspiration on the beat or
                # a closure starting well before the end of the vowel.
                side = (slice(p.start, p.mid) if incoming
                        else slice(p.mid, p.end))
                unvoiced = np.sum(1 - self.frames[side, 84])
                cost += 3 * max(0, unvoiced - (1 if incoming else 2))
                if p.stress is None:
                    cost += 4
                elif bool(p.stress) != t.stress:
                    cost += 8
                if t.stress and t.length >= 24:
                    cost += .45 * max(0, 17 - width)
                    cost += .7 * max(0, -22 - s.max())
        elif t.ph in LIQUIDS:
            cost += 9 * (1 - self.frames[p.mid, 84])
            cost += .22 * distance(s, self.typical[t.ph])
            if t.ph == 'R' and not self.baseline:
                # Keep the low third formant audible through a short R.
                cost += .9 * max(0, -35 - s[9:12].max())
                cost += 2 * max(0, 5 - width // 2)
        elif t.ph in ('TH', 'F', 'S', 'SH') and not self.baseline:
            cost += .8 * max(0, -42 - s[12:].max())
            cost += 8 * self.frames[p.mid, 84]
            if context in ('S', 'SH', 'TH', 'F', 'P', 'T', 'K'):
                # Do not carry a piece of an unrelated vowel into a cluster.
                side = slice(p.mid, p.end) if incoming else slice(p.start, p.mid)
                cost += 5 * self.frames[side, 84].sum()
        if t.ph in STOPS and not incoming:
            cost += 5 * max(0, p.tail(self.baseline) - t.length)
            if not self.baseline:
                cost += 10 * max(0, p.tail(False) + 2 - t.length)
                # A quiet closure is cheap to join even on a weak stop.
                # Score the release itself, including the first 15 ms.
                cost += .35 * max(0, -38 - self.release_level(p))
        if t.ph not in VOWELS:
            cost += 2 * abs(np.log(width / t.length))
        return cost

    def rhotic(self, p, t):
        # A speech R can lose its resonance between the sung harmonics.
        # Check the harmonics themselves, through the exit into the vowel.
        hz = np.arange(t.hz, 2200, t.hz)
        hz = hz[hz >= 1400]
        if not len(hz):
            return 0
        levels = [power(np.interp(hz, GRID, x[:64])) - 3
                  for x in self.frames[p.mid:p.end]]
        return 2 * max(0, -28 - np.median(levels))

    def options(self, ts, i):
        left, right = ts[i:i+2]
        before = ts[i-1].ph if i else ''
        after = ts[i+2].ph if i+2 < len(ts) else ''
        pairs = self.pairs[left.ph, right.ph]

        def score(a, b):
            cost = self.cost(a, left, before, False)
            cost += self.cost(b, right, after, True)
            if (not self.baseline and a.ph in ('P', 'T', 'K')
                    and b.ph in VOWELS and right.stress):
                # The P of "spin" has too little breath for "pin".
                cost += 8 * ((before == 'S') != (a.before == 'S'))
                if before != 'S':
                    cost += 1.3 * max(0, -37 - self.release_level(a))
                    if before == 'PAU':
                        cost += 2 * max(0, 5 + a.end - a.burst - left.length)
                    want = min(left.length - 3, 9)
                    cost += 2 * max(0, want - (a.end - a.burst))
            if (not self.baseline and a.ph == 'R' and left.hz
                    and b.ph in VOWELS and before in VOWELS | {'PAU'}):
                cost += self.rhotic(a, left)
            if a.ph in LIQUIDS and right.stress and b.ph in VOWELS:
                # Prefer an audible change of vowel colour on a downbeat.
                change = distance(self.spec[a.mid], self.spec[b.mid])
                cost += max(0, 8 - change) * 1.4
            return cost

        if not self.baseline and left.ph in STOPS:
            pairs = [(a, b) for a, b in pairs
                     if a.tail(False) <= left.length]
        if not self.baseline and left.ph in ('P', 'T', 'K'):
            pairs = [(a, b) for a, b in pairs if self.release_level(a) > -55]
        if not self.baseline:
            for side, t in enumerate((left, right)):
                if t.ph in VOWELS:
                    exact = [pair for pair in pairs
                             if pair[side].stress is not None
                             and bool(pair[side].stress) == t.stress]
                    # Keep the movement if the stress is all that is wrong.
                    pairs = exact or pairs
        exact = [(a, b, score(a, b)) for a, b in pairs]
        if (not self.baseline and right.ph == 'R' and after in VOWELS
                and 0 < len(pairs) <= 8 and left.ph in VOWELS | {'PAU'}):
            # Some pairs have only a fragment of an R. Offer a whole
            # R-to-vowel movement, starting in its voiced centre.
            for a, _ in pairs:
                for r, _ in self.pairs['R', after]:
                    jump = distance(self.spec[a.end-1], self.spec[r.mid])
                    if left.ph == 'PAU':
                        jump = 0
                    exact.append((a, r, score(a, r) + .6 * jump))
        # Rare clusters sometimes offer only a near-silent fricative.
        # Let an audible substitute compete at a cost for the extra seam.
        if exact and (self.baseline or 'TH' not in (left.ph, right.ph)):
            return exact

        # Missing transition. Keep the two requested phones, matching
        # the spectra at their outer edges as well as the middle joins.
        def shortlist(t, context, incoming):
            def rank(p):
                k = p.start if incoming else p.end - 1
                score = self.cost(p, t, context, incoming)
                if t.ph in VOWELS:
                    region = (slice(p.start, p.mid) if incoming
                              else slice(p.mid, p.end))
                    score += 2 * np.sum(1 - self.frames[region, 84])
                return score + .07 * self.spec[k].max()

            pool = self.pool.get(t.ph)
            if not pool:
                raise ValueError(f'Unknown phone {t.ph}')
            if t.ph in STOPS and not incoming:
                fits = [p for p in pool if p.tail(self.baseline) <= t.length]
                pool = fits or pool
            return sorted(pool, key=rank)[:16]

        options = []
        starts = shortlist(right, after, True)
        for a in shortlist(left, before, False):
            for b in starts:
                jump = distance(self.spec[a.end-1], self.spec[b.start])
                if 'PAU' in (a.ph, b.ph):
                    jump = 0
                options.append((a, b, score(a, b) + jump + 4))
        return exact + sorted(options, key=lambda x: x[2])[:60]

    def join_cost(self, prev, layer, t):
        incoming = [b for _, b, _ in prev]
        outgoing = [a for a, _, _ in layer]
        a = np.array([p.mid for p in incoming])[:, None]
        b = np.array([p.mid for p in outgoing])
        jump = distance(self.spec[a], self.spec[b])
        cost = .24 * jump ** 2 + 2 * (a != b)
        if t.ph == 'PAU':
            return np.zeros_like(cost)
        left = np.array([p.mid - p.start for p in incoming])[:, None]
        right = np.array([p.end - p.mid for p in outgoing])
        # Retiming now visits both centres even when the phone shrinks.
        # Penalise squeezing the two movements into a very short slot.
        if not self.baseline:
            cost -= 6 * (a == b)
        cost += .25 * np.maximum(0, left + right - t.length)
        return cost

    def choose(self, ts):
        layers = [self.options(ts, i) for i in range(len(ts)-1)]
        if not layers:
            return []
        back = []
        scores = np.array([c for _, _, c in layers[0]])
        for i, (prev, layer) in enumerate(zip(layers, layers[1:])):
            cost = scores[:, None] + self.join_cost(prev, layer, ts[i+1])
            cost += np.array([c for _, _, c in layer])
            back.append(cost.argmin(axis=0))
            scores = cost.min(axis=0)
        path = [scores.argmin()]
        for link in reversed(back):
            path.append(link[path[-1]])
        return [layer[k][:2] for layer, k in zip(layers, reversed(path))]
