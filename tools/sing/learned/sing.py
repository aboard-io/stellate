"""Sing plans: sing.py [--plain] [plan.json ...]. All of tools/sing/phrases if none is named.

Each is phrased first, as tools/sing/phrasing does it (the owner chose that by ear); --plain sings the plan as it is.
The plan that was sung is kept beside the sound.

For each it writes NAME.wav and NAME.npz (docs/SINGER.md, "The frames, exactly") to build/sing/learned/sung: only
what her recordings hold, up to 7.5 kHz. NAME-wide has the top that the vocoder's `widen` makes up.
"""
import json
import sys
import time
from pathlib import Path

import numpy as np
import torch

import life
import where
from data import Movement, wander
from height import FROM, Height
from net import Net
from phones import BURSTING, NASALS, RINGING, VOWELS, stop_places
from sheet import HOP, places, told
from phrasing.phrase import phrase
from vocoder import render, save, write_wav
from vocoder.analyse import widen
from vocoder.grid import CENTRES, EDGES, FLOOR, GRID

SHUT = 0.025                 # s: the shortest closure that is heard as one
PLACE = dict(P=0, B=0, T=1, D=1, K=2, G=2, CH=1, JH=1)
PHRASED = 0.8                # how much of a singer's phrasing
LOUD = -16.0                 # dB rms of a phrase's loud half


SLT = 16000                  # her recordings' rate


def narrow(frames):
    """As `analyse` leaves a 16 kHz recording: nothing over 7.5 kHz. The net was taught a made-up top as well."""
    out = {k: np.array(v) for k, v in frames.items()}
    out['env'][:, GRID > 0.47 * SLT] -= 60
    out['noise'][:, EDGES[1:] > 0.5 * SLT] = FLOOR
    return out


TURNING = 25                 # frames: her mouth takes so long to come to a vowel, and as long to leave it
QUICKER = 1.7                # and a singer's is so much quicker


def hurried(frames, phones):
    """She speaks: her mouth is on its way to the next sound from an eighth of a second before it. A singer stays in
    the vowel and leaves it late, 50 ms or so. So the way into a long vowel and the way out of it are run through
    quicker, and the middle, where nothing moves, is longer. The edges stay where they are. It looks 11 frames ahead."""
    count = len(frames['env'])
    at = np.arange(count, dtype=float)
    for p in phones:
        a, b = round(p['t0'] / HOP), min(round(p['t1'] / HOP), count)
        if p['ph'] not in VOWELS or b - a < 38:
            continue
        x, half = np.arange(b - a), (b - a) / 2
        lead = TURNING * (1 - 1 / QUICKER) * min(1, (b - a - 36) / 34)
        near = np.minimum(x, b - a - x)
        moved = np.interp(near, (0, TURNING / QUICKER, max(half, TURNING / QUICKER + 1)), (0, lead, 0))
        at[a:b] += np.where(x < half, moved, -moved)
    i = np.minimum(at.astype(int), count - 2)
    w = (at - i)[:, None]
    return {**frames, **{k: frames[k][i] * (1 - w) + frames[k][i + 1] * w for k in ('env', 'noise')}}


# dB: the least that brings the roughness of a low held note near that of trained singers
CLEAR = 8.0 if where.ME['kind'] == 'men' else 13.0


def clearer(noise, phones):
    """In speech there is breath in her vowels: over 2.6 kHz it is as strong as the voice, where six trained women
    have it 20 dB under. Turned to a held note it is a buzz. In the sounds she sings on it is less, over 1.2 kHz."""
    sung = np.array([p['ph'] in RINGING for p in phones], float)[places(phones, len(noise))]
    # it goes after the consonant is over, and comes back before the next: never into a burst
    inside = np.convolve(np.pad(sung, 3, mode='edge') < 0.5, np.ones(7), 'valid') == 0
    share = np.convolve(np.pad(inside.astype(float), 3, mode='edge'), np.ones(7) / 7, 'valid')
    return noise - CLEAR * share[:, None] * np.clip(np.log2(CENTRES / 800) / np.log2(1.5), 0, 1)


def decide(score, phones):
    """The voice, on or off, from how sure the net is of each frame (above 0: on).

    A vowel or a nasal is sung all through. Any other sound turns the voice on or off once at the most, at the one
    moment that suits the net best: never a flicker, never a half."""
    on = np.zeros(len(score), bool)
    at = places(phones, len(score))
    for i, p in enumerate(phones):
        j = np.flatnonzero(at == i)
        if not len(j):
            continue
        if p['ph'] in VOWELS or p['ph'] in NASALS:
            on[j] = True
            continue
        so_far = np.concatenate([[0], np.cumsum(np.clip(score[j], -6, 6))])
        # on for the first k, or on from k: with k at either end, all on or all off
        first, then = so_far, so_far[-1] - so_far
        k = int(max(first.max(), then.max()) == then.max())
        cut = int((then if k else first).argmax())
        on[j[cut:] if k else j[:cut]] = True
    return on.astype('f4')


class Singer:
    def __init__(self, weights='second.pt', much=0.65, slow=0.2):
        weights = where.MADE / weights
        self.ways = weights.parent / 'ways.npz'                    # they belong together
        with np.load(self.ways) as f:
            self.movement = Movement(f['ways'])
            self.manner = f['manner']
            self.pulse = f['pulse'] if 'pulse' in f.files else None
            self.bursts = json.loads(str(f['bursts']))
        self.much, self.slow = much, slow
        self.net = Net()
        self.net.load_state_dict(torch.load(weights, map_location='cpu'))
        self.net.eval()
        self.height, self.breaths = Height(self.usual()), {}

    def timed(self, phones):
        """The plan's sounds, with each stop's burst put where she puts it.

        In speech she lets half her stops go by unburst. A song's words need theirs: every stop bursts unless
        another stop or a nasal shuts the mouth after it, and there she decides."""
        out = []
        rest = dict(ph='PAU', part='none')
        for before, p, after in zip([None, *phones], phones, [*phones[1:], rest]):
            p = dict(p, stress=int(p['stress'] > 0))
            if p['ph'] in BURSTING:
                places = stop_places(before, p, after)
                late, often = next(self.bursts[k] for k in places if k in self.bursts)
                long = p['t1'] - p['t0']
                # the mouth has to be shut before it can burst: 25 ms, or half of a short stop
                late = max(min(late, long - min(SHUT, 0.5 * long)), 2 * HOP)
                # two stops at one place, "deep blue": the mouth shuts once and opens once
                once = 'onceshut' in life.MENDS and PLACE[p['ph']] == PLACE.get(after['ph'])
                stays = once or ' shut' in places[0] and often < 0.5
                p['burst'] = None if stays else round((p['t1'] - late) / HOP) * HOP
            out.append(p)
        return out

    @torch.no_grad()
    def frames(self, phones, f0, moves=None, manner=None, seed=1):
        """Frames for sounds whose bursts are known. f0 has one value for each frame."""
        count = len(f0)
        names, numbers = told(phones, count)
        if moves is None:
            moves = self.movement.draw(count, np.random.default_rng(seed), self.much)
        if manner is None:
            manner = self.manner + self.slow * wander(count, len(self.manner), np.random.default_rng(seed + 1000), 0.5)
        t = lambda x, kind=torch.float32: torch.as_tensor(np.asarray(x), dtype=kind)[None]
        env, noise, voice = self.net(t(names, torch.long), t(numbers), t(moves), t(manner), t(f0))
        voiced = decide(voice[0].numpy(), phones)
        noise = noise[0].numpy().clip(-120, None)
        out = {'env': env[0].numpy(), 'noise': noise, 'voiced': voiced, 'hop': HOP}
        if self.pulse is not None:
            out['pulse'] = self.pulse
        return narrow(out)

    def usual(self):
        """Her envelope in the middle of each sound she can hold, at the pitch where height begins."""
        out, count = {}, 120
        rest = dict(ph='PAU', stress=0, part='none', t0=0, t1=0.1)
        for ph in RINGING:
            held = dict(ph=ph, stress=1, part='nucleus' if ph in VOWELS else 'coda', t0=0.1, t1=0.5)
            frames = self.frames([rest, held, dict(rest, t0=0.5, t1=0.6)], np.full(count, FROM, 'f4'),
                                 moves=np.zeros((count, len(self.movement.ways)), 'f4'),
                                 manner=np.tile(self.manner, (count, 1)))
            out[ph] = frames['env'][50:70].mean(0)
        return out

    def breath(self, vowel):
        """The noise of her own H before a vowel, in each band, its whole at 0 dB."""
        if vowel not in self.breaths:
            rest = dict(stress=0, part='none')
            phones = [dict(rest, ph='PAU', t0=0, t1=0.2), dict(ph='HH', stress=1, part='onset', t0=0.2, t1=0.3),
                      dict(ph=vowel, stress=1, part='nucleus', t0=0.3, t1=0.6)]
            still = np.zeros((120, len(self.movement.ways)), 'f4')
            f0 = np.full(120, where.ME['speaks'][1] * 0.77, 'f4')
            noise = self.frames(phones, f0, moves=still)['noise'][46:56].mean(0)
            self.breaths[vowel] = noise - 10 * np.log10(np.sum(10 ** (noise / 10)))
        return self.breaths[vowel]

    def sing(self, plan, seed=1, alive=True):
        """(frames, f0). Alive: with the small things of life.py. Otherwise the plan's pitch as it stands."""
        count = min(len(plan['f0']), round(plan['phones'][-1]['t1'] / HOP))
        f0, phones = np.asarray(plan['f0'][:count], 'f4'), self.timed(plan['phones'])
        if not alive:
            return self.frames(phones, f0, seed=seed), f0
        rng = np.random.default_rng(seed + 2000)
        frames = self.frames(phones, f0, seed=seed)
        if 'hurried' in life.MENDS:
            frames = hurried(frames, phones)
        if 'clearer' in life.MENDS:
            frames['noise'] = clearer(frames['noise'], phones)
        frames['env'] = self.height(frames['env'], f0, phones)
        if 'rounder' in life.MENDS:
            frames['env'] = frames['env'] + life.rounder(phones, f0)
        level, airy = (np.asarray(plan[k][:count]) for k in ('loud', 'airy')) if 'loud' in plan else \
            life.effort(phones, count, rng)
        frames['env'] = frames['env'] + life.lean(level, frames['env'].shape[1]) + life.flicker(count, rng)
        if 'shade' in plan:                 # (the phrasing at 6d8c46bc2 made one)
            frames['env'] = frames['env'] + np.asarray(plan['shade'][:count])[:, None] * life.SHADE
        if 'through' in life.MENDS and 'swing' in plan:
            frames['seen'] = life.through(f0, plan['swing'][:count])
        if 'turning' in life.MENDS:
            frames['turned'] = life.turning(count, np.random.default_rng(seed + 3000))
        sung = level + airy * frames['voiced']
        intake = life.taken(plan, count, self.breath, rng)
        frames['noise'] = np.maximum(np.maximum(frames['noise'] + sung[:, None], intake), FLOOR)
        return frames, f0


def even_loudness(x, target=LOUD):
    """One gain for the whole phrase, so that two voices can be compared. No peak goes over 1."""
    blocks = np.sqrt(np.mean(x[:len(x) // 2400 * 2400].reshape(-1, 2400) ** 2, 1))
    gain = 10 ** (target / 20) / np.sqrt(np.mean(np.sort(blocks)[len(blocks) // 2:] ** 2))
    return x * min(gain, 0.98 / np.abs(x).max())


def lower(plan, semitones):
    """The same song for a lower voice."""
    f0 = [f * 2 ** (-semitones / 12) for f in plan['f0']]
    return {**plan, 'f0': f0, 'notes': [n - semitones for n in plan['notes']]}


def vowel_plan():
    """Five vowels that are easily confused, on four notes: is each still itself, and still her?"""
    phones, f0, beats, notes, t = [], [], [], [], 0.0
    for midi in (60, 64, 67, 72):
        for vowel in 'AE IH AH UH ER'.split():
            for ph, part, lasts in (('PAU', 'none', 0.15), ('B', 'onset', 0.05), (vowel, 'nucleus', 0.7),
                                    ('D', 'coda', 0.06)):
                if part == 'nucleus':
                    beats.append(t)
                note = len(notes) if part != 'none' else -1
                phones.append(dict(ph=ph, stress=int(part != 'none'), part=part, t0=t, t1=t + lasts, note=note, word=''))
                f0 += [440 * 2 ** ((midi - 69) / 12)] * round(lasts / HOP)
                t = round(t + lasts, 3)
            notes.append(midi)
    phones.append(dict(ph='PAU', stress=0, part='none', t0=t, t1=t + 0.2, note=-1, word=''))
    return dict(hop=HOP, phones=phones, f0=f0 + f0[-1:] * 41, beats=beats, notes=notes)


def main():
    torch.set_num_threads(1)
    out = where.MADE / 'sung'
    out.mkdir(parents=True, exist_ok=True)
    (out / 'vowels.plan.json').write_text(json.dumps(vowel_plan()))
    plain = '--plain' in sys.argv
    given = [Path(a) for a in sys.argv[1:] if a != '--plain'] or \
        [*sorted((where.HERE.parent / 'phrases').glob('*.plan.json')), out / 'vowels.plan.json']
    singer = Singer()
    for path in given:
        plan = lower(json.loads(path.read_text()), where.ME['down'])
        if not plain and 'breaths' in plan:
            plan = phrase(plan, PHRASED)
        since = time.time()
        frames, f0 = singer.sing(plan)
        took = time.time() - since
        name = path.name.replace('.plan.json', '').replace('.json', '')
        (out / f'{name}.plan.json').write_text(json.dumps(plan))
        for end, some in (('', frames), ('-wide', widen(frames, SLT))):
            save(out / f'{name}{end}.npz', dict(some, f0=f0))
            write_wav(out / f'{name}{end}.wav', even_loudness(render(some, f0)))
        print(f'{name}: {len(f0) * HOP:.1f} s, the net took {took:.2f} s on one core')


if __name__ == '__main__':
    main()
