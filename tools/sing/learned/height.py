"""What a singer does with a vowel as she climbs. `height.py` measures it (after singers.py) and writes height.json.

Nine women of VocalSet, five vowels, every two semitones from middle C: how strong each harmonic is against the whole,
the middle of the nine. The change from the low note to the high one is put on this singer's own envelope, so what she
has of her own (darker, brighter, where her resonances are) stays. Nobody's spectrum is taken, only what all do.

Only her narrow hills and valleys fade as a note leaves the pitches she speaks at. A singer moves her mouth up there,
and the few harmonics left do not stand where the spoken resonances were. Kept as they are, a harmonic that falls into
a valley is gone, and one that falls on a hill blares.

The same women also belt: they take the chest voice up with them, and at C5 the harmonics over the first are 10 to 20 dB
stronger. CHEST says how much of that she does: 0 is the light trained voice, 1 a belt.
"""
import json
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter1d

import where
from phones import ALL, INDEX
from sheet import places
from vocoder.grid import GRID, read

HERE = Path(__file__).resolve().parent
TABLE = HERE / 'height.json'
FROM, STEPS = 262.0, 9          # Hz: nothing is changed here or lower; and so many pitches from here, a tone apart
CHEST = 0.3
LEVELS = GRID[1::2]             # the table's frequencies: every other level of the envelope
# which of the five sung vowels each sound is like; the rest (M, a D's hum) keep their shape
LIKE = dict(IY='i', IH='ie', EY='e', EH='e', AE='ea', AA='a', AH='a', AO='o', OW='o', UH='uo', UW='u', ER='eo',
            AY='a', AW='a', OY='o', Y='i', W='u', L='o', R='eo')
BROAD = 5.0                     # levels: what is wider than this is her own, and stays
GONE = 0.5                      # octaves over FROM, where the narrow hills and valleys are gone
LOUDER = 3.0                    # dB an octave that is left of how much louder a high note is; the plan has the rest
BLUR = 2                        # frames: how one sound's change passes into the next's. It looks 8 frames ahead


def table(chest):
    """(sounds, pitches, 64): dB of a harmonic there, against the whole; nothing for a sound that keeps its shape."""
    told = json.loads(TABLE.read_text())
    out = np.zeros((len(ALL), STEPS, len(GRID)))
    for ph, kin in LIKE.items():
        rows = np.mean([(1 - chest) * np.array(told['light'][v]) + chest * np.array(told['belt'][v]) for v in kin], 0)
        out[INDEX[ph]] = [np.interp(np.log(GRID), np.log(LEVELS), r) for r in rows]
    return out


def whole(env, hz):
    """The power of all its harmonics, dB."""
    return float(10 * np.log10(np.sum(10 ** (read(env, hz * np.arange(1, int(7000 / hz) + 1)[None]) / 10))))


class Height:
    """Applies it to frames. `usual` is {sound: her own held envelope}: from it comes how much louder each sound would
    be an octave up, and that is taken off again. How loud a high note is, is the plan's business."""

    def __init__(self, usual, chest=CHEST):
        self.table = table(chest)
        self.moves = np.array([p in LIKE for p in ALL], float)
        self.growth = np.zeros((len(ALL), STEPS))
        for ph, env in usual.items():
            i = INDEX[ph]
            for k in range(1, STEPS):
                hz = FROM * 2 ** (k / 6)
                now = self.change(env[None], np.array([hz]), np.eye(len(ALL))[i:i + 1])
                self.growth[i, k] = whole(now, hz) - whole(env[None], FROM) - LOUDER * k / 6

    def __call__(self, env, f0, phones):
        kinds = np.array([INDEX[p['ph']] for p in phones])[places(phones, len(f0))]
        shares = gaussian_filter1d(np.eye(len(ALL))[kinds], BLUR, axis=0, mode='nearest')
        return self.change(env, np.asarray(f0, float), shares)

    def change(self, env, f0, shares):
        """env (frames, levels); shares (frames, sounds): how much each frame is of each sound."""
        up = np.clip(np.log2(f0 / FROM) * 6, 0, STEPS - 1)
        k = np.minimum(up.astype(int), STEPS - 2)
        w = (up - k)[:, None]
        low, grown = shares @ self.table[:, 0], (shares @ self.growth)
        rows = np.einsum('fs,sfl->fl', shares, self.table[:, k] * (1 - w) + self.table[:, k + 1] * w)
        at = np.arange(len(f0))
        louder = grown[at, k][:, None] * (1 - w) + grown[at, k + 1][:, None] * w
        own = env - low
        narrow = own - gaussian_filter1d(own, BROAD, axis=1, mode='nearest')
        fade = np.clip(up / 6 / GONE, 0, 1) * (shares @ self.moves)
        return env + rows - low - fade[:, None] * narrow - louder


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
    with np.load(where.MADE / 'singers.npz') as f:
        hz, sizes, vowel, who, way = (f[k] for k in ('hz', 'sizes', 'vowel', 'who', 'way'))
    belt = np.char.endswith(way, 'belt')
    out = {name: {v: middle(hz[m], sizes[m], who[m]) for v in 'iueoa' for m in [some & (vowel == v)]}
           for name, some in (('light', ~belt), ('belt', belt))}
    TABLE.write_text(json.dumps(out).replace('], ', '],\n') + '\n')
    print(TABLE.stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
