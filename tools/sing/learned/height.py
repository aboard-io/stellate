"""What a singer does with a vowel as she climbs. `height.py` measures it (after singers.py) and writes
height-women.json, or height-men.json when a man sings.

Nine women of VocalSet, five vowels, every two semitones from middle C (or eleven men, from the C under it): how
strong each harmonic is against the whole, the middle of the nine. From that comes one change for each of this
singer's vowels at each pitch, in dB, put on top of whatever she sings, so that her own small movements and her
glides go on as they were.

The change is what the nine do between the low note and the high one, and one thing more. Her narrow hills and
valleys are speech, and no singer has them: they go as she climbs, and on her low notes as far as SUNG says. And
nothing broad of hers stays further than MOST from the nine. The few harmonics of a high note do not stand where the resonances of her speech
were: one that falls into a valley is gone, and one that falls on a hill blares.

The same women also belt: they take the chest voice up with them, and at C5 the harmonics over the first are 10 to 20 dB
stronger. CHEST says how much of that she does: 0 is the light trained voice, 1 a belt.
"""
import json
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter1d

import where
from phones import ALL, NASALS, rings
from sheet import places
from vocoder.grid import GRID, read

HERE = Path(__file__).resolve().parent
TABLE = HERE / f"height-{where.ME['kind']}.json"
FROM, STEPS = where.ME['height'], where.ME['steps']     # Hz: a lower note is changed as this one is; and so many
                                # pitches from here, a tone apart
CHEST = 0.0                     # or one for each pitch, as in ONE_THROAT: little below, more as she climbs, so that
                                # the first harmonic does not end up alone and high and low sound like one person
ONE_THROAT = np.interp(np.arange(STEPS), (0, 2, 5, 8), (0.1, 0.3, 0.6, 0.6))
LEVELS = GRID[1::2]             # the table's frequencies: every other level of the envelope
# which of the five sung vowels each of hers is like
LIKE = dict(IY='i', IH='ie', EY='e', EH='e', AE='ea', AA='a', AH='a', AO='o', OW='o', UH='uo', UW='u', ER='eo')
KEYS = [*LIKE, *NASALS]         # the nasals keep their shape: a shut mouth cannot follow the pitch
ALIKE = 3.5                     # dB: vowels nearer than this to a frame have a say in what it is
BROAD = 5.0                     # levels: what is narrower than this is a hill or a valley
MOST = where.ME['own']          # dB
GONE = 0.5                      # octaves over FROM, where the hills and valleys are gone
SUNG = 0.0                      # and how much of them is gone on the low notes already (the singer in the engine: 0)
LOUDER = 3.0                    # dB an octave that is left of how much louder a high note is; the plan has the rest
BLUR = 2                        # frames: how one sound's change passes into the next's. It looks 8 frames ahead


def whole(env, hz):
    """The power of all its harmonics, dB."""
    return float(10 * np.log10(np.sum(10 ** (read(env[None], hz * np.arange(1, int(7000 / hz) + 1)[None]) / 10))))


def shape(env):
    """An envelope from 200 Hz to 5 kHz, its loudness taken away."""
    e = env[..., (GRID > 200) & (GRID < 5000)]
    return e - e.mean(-1, keepdims=True)


class Height:
    """`usual` is {sound: her own held envelope at FROM}. All that is needed later is `table`, dB for each of KEYS at
    each pitch and level, and `hers`, the shapes that say which vowel a frame is."""

    start = FROM

    def __init__(self, usual, chest=None):
        chest = np.broadcast_to(CHEST if chest is None else chest, STEPS)[:, None]
        told = json.loads(TABLE.read_text())
        self.hers = np.stack([shape(usual[v]) for v in LIKE])
        self.table = np.zeros((len(KEYS), STEPS, len(GRID)))
        for i, ph in enumerate(KEYS):
            if ph in LIKE:
                rows = np.mean([(1 - chest) * np.array(told['light'][v]) + chest * np.array(told['belt'][v])
                                for v in LIKE[ph]], 0)
                rows = np.array([np.interp(np.log(GRID), np.log(LEVELS), r) for r in rows])
                own = usual[ph] - rows[0]
                broad = gaussian_filter1d(own, BROAD, mode='nearest')
                spoken = own - MOST * np.tanh(broad / MOST)
                fade = (SUNG + (1 - SUNG) * np.clip(np.arange(STEPS) / 6 / GONE, 0, 1))[:, None]
                self.table[i] = rows - rows[0] - fade * spoken
            for k in range(STEPS):
                hz = FROM * 2 ** (k / 6)
                self.table[i, k] -= whole(usual[ph] + self.table[i, k], hz) - whole(usual[ph], FROM) - LOUDER * k / 6

    def shares(self, env, phones):
        """(frames, KEYS): what each frame is. An open sound is whatever vowels of hers it is like at that moment, not
        what it is called: the end of AY is an IY, and an R or an L passes from one vowel to the next."""
        far = np.mean((shape(env)[:, None] - self.hers) ** 2, 2)
        like = np.exp(-(far - far.min(1, keepdims=True)) / (2 * ALIKE ** 2))
        like /= like.sum(1, keepdims=True)
        out = np.zeros((len(env), len(KEYS)))
        for p, at in zip(phones, range(len(phones))):
            here = places(phones, len(env)) == at
            if p['ph'] in NASALS:
                out[here, KEYS.index(p['ph'])] = 1
            elif rings(p['ph']):
                out[here, :len(LIKE)] = like[here]
        return gaussian_filter1d(out, BLUR, axis=0, mode='nearest')

    def __call__(self, env, f0, phones):
        up = np.clip(np.log2(np.asarray(f0, float) / self.start) * 6, 0, self.table.shape[1] - 1)
        k = np.minimum(up.astype(int), self.table.shape[1] - 2)
        w = (up - k)[:, None, None]
        rows = self.table.transpose(1, 0, 2)
        return env + np.einsum('fs,fsl->fl', self.shares(env, phones), rows[k] * (1 - w) + rows[k + 1] * w)


def middle(hz, sizes, who):
    """(pitches, LEVELS): each singer's harmonics against her whole, near each pitch; then the middle of the singers."""
    count = np.arange(1, sizes.shape[1] + 1)
    curves = []
    for h, s in zip(hz, sizes):
        ok = count * h < 7000
        curves.append(np.interp(np.log(LEVELS), np.log(count[ok] * h), s[ok] - 10 * np.log10(np.sum(10 ** (s[ok] / 10)))))
    curves, out = np.array(curves), []
    for k in range(STEPS):
        near = np.abs(np.log2(hz / FROM) * 6 - k) < 0.8
        some = np.unique(who[near])
        # (few belt over D5: there the last pitch that three of them reach is held)
        out.append(np.median([np.median(curves[near & (who == w)], 0) for w in some], 0) if len(some) > 2 else out[-1])
    return gaussian_filter1d(np.array(out), 0.7, axis=0, mode='nearest').round(1).tolist()


def main():
    with np.load(where.BASE / f"singers-{where.ME['kind']}.npz") as f:
        hz, sizes, vowel, who, way = (f[k] for k in ('hz', 'sizes', 'vowel', 'who', 'way'))
    belt = np.char.endswith(way, 'belt')
    out = {name: {v: middle(hz[m], sizes[m], who[m]) for v in 'iueoa' for m in [some & (vowel == v)]}
           for name, some in (('light', ~belt), ('belt', belt))}
    TABLE.write_text(json.dumps(out).replace('], ', '],\n') + '\n')
    print(TABLE.stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
