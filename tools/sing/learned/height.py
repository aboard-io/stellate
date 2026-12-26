"""What a singer does with a vowel as she climbs. `height.py` measures it (after singers.py) and writes height.json.

Nine women of VocalSet, each held note against the same woman's same vowel near middle C, at the same frequency, so
that only the change is taken and nobody's spectrum. In an octave every level over the voice's own loudness grows
evenly, and the change is nearly a straight line in octaves:

- the first harmonic of EE and OO, whose resonance lies under a high note, comes up with the note;
- the middle fills in more than the top; and the top (2.6 kHz and up) keeps pace with the whole.

A voice whose top is left behind has nothing but its first harmonic up there: it is heard as a whistle.
"""
import json
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter1d

import where
from phones import ALL, INDEX, NASALS
from sheet import places
from vocoder.grid import GRID, read

HERE = Path(__file__).resolve().parent
TABLE = HERE / 'height.json'
FROM, FAR = 262.0, 1.4          # Hz where nothing is changed; octaves over it where the change stops growing
BANDS = [(700, 1200), (1200, 1800), (1800, 2600), (2600, 3600), (3600, 5000), (5000, 7000)]
MIDDLES = [float(np.sqrt(a * b)) for a, b in BANDS]
# which of the five sung vowels each sound is like
LIKE = dict(IY='i', IH='ie', EY='e', EH='e', AE='ea', AA='a', AH='a', AO='o', OW='o', UH='uo', UW='u', ER='eo',
            AY='a', AW='a', OY='o', Y='i', W='u', L='o', R='eo')
HUM = 6.0                       # dB an octave, all levels alike, for M, N and NG: a shut mouth cannot follow the pitch
LOUDER = 3.0                    # dB an octave that is left of how much louder a high note is; the plan has the rest
BLUR = 2                        # frames: how one sound's change passes into the next's. It looks 8 frames ahead


def slopes():
    """{sound: (its first harmonic's change, each level's)}, dB an octave."""
    told = json.loads(TABLE.read_text())
    at = np.log(GRID)
    each = {v: (row[0], np.interp(at, np.log(MIDDLES), row[1:])) for v, row in told.items()}
    out = {}
    for ph in ALL:
        kin = [each[v] for v in LIKE.get(ph, '')]
        out[ph] = (np.mean([k[0] for k in kin]), np.mean([k[1] for k in kin], 0)) if kin else \
            (HUM * (ph in NASALS), np.full(len(GRID), HUM * (ph in NASALS)))
    return out


class Height:
    """Applies it to frames. `usual` is {sound: her own held envelope}: from it comes how much louder each vowel would
    be an octave up, and that is taken off again. How loud a high note is, is the plan's business."""

    def __init__(self, usual):
        self.slopes = slopes()
        self.first = np.array([self.slopes[p][0] for p in ALL])
        self.rest = np.stack([self.slopes[p][1] for p in ALL])
        self.growth = np.zeros(len(ALL))
        for i, ph in enumerate(ALL):
            if ph in usual:
                env = usual[ph][None]
                shares = np.eye(len(ALL))[i:i + 1]
                grown = [(whole(self.change(env, np.array([hz]), shares), hz) - whole(env, FROM)) / np.log2(hz / FROM)
                         for hz in (370.0, 440.0, 523.0)]
                self.growth[i] = np.mean(grown) - LOUDER

    def __call__(self, env, f0, phones):
        kinds = np.array([INDEX[p['ph']] for p in phones])[places(phones, len(f0))]
        shares = gaussian_filter1d(np.eye(len(ALL))[kinds], BLUR, axis=0, mode='nearest')
        return self.change(env, np.asarray(f0, float), shares)

    def change(self, env, f0, shares):
        """env (frames, levels); shares (frames, sounds): how much each frame is of each sound."""
        up = np.clip(np.log2(f0 / FROM), 0, FAR)[:, None]
        over = np.clip(np.log2(GRID[None] / f0[:, None]), 0, 1)        # 0 at the first harmonic, 1 from the second
        first, rest = shares @ self.first, shares @ self.rest
        return env + up * (first[:, None] * (1 - over) + rest * over - (shares @ self.growth)[:, None])


def whole(env, hz):
    """The power of all its harmonics, dB."""
    return float(10 * np.log10(np.sum(10 ** (read(env, hz * np.arange(1, int(7000 / hz) + 1)[None]) / 10))))


def main():

    with np.load(where.MADE / 'singers.npz') as f:
        hz, sizes, vowel, who, way = (f[k] for k in ('hz', 'sizes', 'vowel', 'who', 'way'))
    kind = np.array([w.split('_')[-1].split('/')[-1] for w in way])
    fine = np.log(np.geomspace(250, 7000, 80))
    count = np.arange(1, sizes.shape[1] + 1)
    out = {}
    for v in 'iueoa':
        singers = []
        for w in np.unique(who):
            rows = []
            for k in np.unique(kind):
                here = (who == w) & (vowel == v) & (kind == k)
                low, high = here & (hz < 300), here & (hz > 340) & (hz < 700)
                if not low.any():
                    continue
                own = np.median([np.interp(fine, np.log(h * count), s) for h, s in zip(hz[low], sizes[low])], 0)
                for h, s in zip(hz[high], sizes[high]):
                    d = (s - np.interp(np.log(h * count), fine, own)) / np.log2(h / np.median(hz[low]))
                    at = h * count
                    rows.append([d[0], *[d[1:][(at[1:] >= a) & (at[1:] < b)].mean() if
                                         ((at[1:] >= a) & (at[1:] < b)).any() else np.nan for a, b in BANDS]])
            if len(rows) >= 5:
                singers.append(np.nanmedian(rows, 0))
        out[v] = [round(float(x), 1) for x in np.nanmedian(singers, 0)]
        print(v, len(singers), 'singers', out[v], 'quarters', np.nanpercentile(singers, [25, 75], 0).round())
    TABLE.write_text(json.dumps(out, indent=1) + '\n')


if __name__ == '__main__':
    main()
