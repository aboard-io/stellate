"""Pool VocalSet's straight scales and long notes. Run after learned/singers.py for each register.
Only aggregate statistics enter a card. The note analyses stay in build/.
"""
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent / 'learned'), str(HERE.parent)]
import where
from singers import HOME
from phrasing import hear

# Each singer counts once. The two mezzos borrow from the sopranos, the bass from the baritones.
S, M = [1, 2, 3, 4, 6, 7, 9], [5, 8]
T, B, L = [2, 3, 11], [1, 5, 6, 10], [8]
POOLS = {
    'mezzo-soprano': (M, S, .42), 'contralto': (M, S, .25),
    'tenor': (T, B, .22), 'baritone': (B, T + L, .22), 'bass': (B + L, T, .06)
}


def weights(name):
    main, neighbors, share = POOLS[name]
    group = 'female' if main == M else 'male'
    return {group + str(i): w / len(ids) for ids, w in ((main, 1 - share), (neighbors, share)) for i in ids}


def pool(name, rows):
    w = weights(name)
    ids = [k for k in w if k in rows]
    if len(ids) < 3:
        raise ValueError('too few singers')
    return np.average([rows[k] for k in ids], axis=0, weights=[w[k] for k in ids])


def measure(folder):
    vib, joins, swell = [], [], []
    for way in ('long_tones/messa', 'long_tones/forte', 'long_tones/straight', 'scales/straight'):
        for p in sorted((folder / way).glob('*.wav')):
            t = hear.tracks(hear.load(p))
            notes = hear.notes(t)
            if way.startswith('scales'):
                for a, b in zip(notes, notes[1:]):
                    move = hear.slide(t, a, b)
                    if move and abs(move['size']) < 3:
                        joins.append(move['long'])
            for n in notes:
                a, b = n['a'], n['b']
                if b - a < 180:
                    continue
                v = hear.vibrato(t['pitch'], a, b)
                if v:
                    vib.append([v['rate'], np.median([r[1] for r in v['turns']]), v['first']])
                if way.endswith('messa'):
                    db = t['level'][a:b]
                    swell.append(np.percentile(db, 90) - np.percentile(db, 15))
    return np.r_[np.median(vib, 0) if vib else [np.nan] * 3, np.median(joins or [np.nan]), np.median(swell or [np.nan])]


if __name__ == '__main__':
    singers = sorted(set().union(*(weights(k) for k in POOLS)))
    rows = {k: measure(HOME / k) for k in singers}
    for name in POOLS:
        print(name, [round(float(pool(name, {k: row[i] for k, row in rows.items() if np.isfinite(row[i])})), 4)
                     for i in range(5)])


# Order is the saved number in SingerList.h. The speech source, bottom, passaggio,
# throat length ratio, resting phoneme, opening, anchoring, phase spread and gain trim.
VOICES = {
    'soprano': ('slt', 55, 72, 1, 'AA', 0, 0, 0, 0),
    'mezzo-soprano': ('clb', 53, 69, 1, 'AO', .13, .12, .08, 0),
    'contralto': ('slt', 50, 66, 1.106, 'UW', .17, .22, .15, 0),
    'tenor': ('bdl', 48, 65, 1, 'AA', .20, .26, .26, -1.5),
    'baritone': ('rms', 43, 63, .97, 'AO', .24, .19, .24, 0),
    'bass': ('rms', 38, 60, 1.082, 'UW', .18, .38, .50, 0),
}
# Output of this script. Hz, semitones, onset and join in seconds, messa di voce excursion in dB.
MEASURED = {
    'mezzo-soprano': (5.3375, .7751, .2812, .0862, 13.96),
    'contralto': (5.3075, .7613, .304, .0829, 14.45),
    'tenor': (5.256, .5323, .3807, .1239, 11.53),
    'baritone': (5.2622, .5896, .5859, .0943, 10.68),
    'bass': (5.2267, .5728, .6115, .0886, 10.28),
}


def manner(name):
    from phones import ALL
    _, low, _, throat, vowel, opens, home, spread, _ = VOICES[name]
    hz, width, onset, join, swell = MEASURED[name]
    # Retain variation within each style. Give the higher parts a little more of
    # SONG's faster vibrato. A phrase already has a swell and much of its attack.
    rate = (hz + (low - 38) * .032) / 6.4
    return [throat, opens, home, spread, rate, .4 + .68 * width,
            .6 + onset, .55 + 4 * join, swell, ALL.index(vowel)]


def trained(name, singer):
    """Replace the pitch correction, leaving articulation and local movement to the speaker.
    Average within each person before pooling. Widen sparse pitch windows at the edges.
    """
    from scipy.ndimage import gaussian_filter1d
    from height import GRID, KEYS, LIKE, whole
    _, low, passage, throat, *_ = VOICES[name]
    start = 440 * 2 ** ((low - 69) / 12)
    keys = low + 2 * np.arange(13)
    with np.load(where.BASE / f"singers-{where.ME['kind']}.npz") as data:
        hz, sizes, vowels, who, way = (data[k] for k in ('hz', 'sizes', 'vowel', 'who', 'way'))
    midi = 69 + 12 * np.log2(hz / 440)
    harmonics = np.arange(1, sizes.shape[1] + 1)
    curves = []
    for h, levels in zip(hz, sizes):
        f = h * harmonics
        ok = f < 7000
        relative = levels[ok] - 10 * np.log10(np.sum(10 ** (levels[ok] / 10)))
        curves.append(np.interp(np.log(GRID), np.log(f[ok]), relative))
    curves = np.array(curves)
    rows = {}
    for v in 'aeiou':
        rows[v] = []
        for key in keys:
            chest = np.clip((passage - key + 2) / 7, 0, 1)
            # More chest below the passage. Above it use the covered, lighter scales.
            weight = np.where(np.char.endswith(way, 'belt'), .03 + .75 * chest, 1)
            for radius in (2, 4, 7, 12, 18):
                near = (vowels == v) & (abs(midi - key) < radius)
                people = set(who[near]) & weights(name).keys()
                if len(people) >= 4:
                    break
            per = {}
            for person in sorted(people):
                m = near & (who == person)
                per[person] = np.average(curves[m], 0, weights=weight[m] / (1 + ((midi[m] - key) / 2) ** 2))
            rows[v].append(pool(name, per))
        rows[v] = gaussian_filter1d(rows[v], .85, axis=0)
    usual = singer.usual()
    table = np.zeros((len(KEYS), len(keys), len(GRID)))
    for i, ph in enumerate(KEYS):
        own = usual[ph]
        for k, key in enumerate(keys):
            f = start * 2 ** (k / 6)
            if ph in LIKE:
                target = np.mean([rows[v][k] for v in LIKE[ph]], axis=0)
                # Retain the speaker's broad color. Narrow speech resonances
                # become unreliable as the harmonics move further apart.
                diff = own - target
                broad = gaussian_filter1d(diff, 4)
                personal = 5 * np.tanh((broad - np.mean(diff[(GRID > 200) & (GRID < 4000)])) / 5)
                cover = np.clip((key - passage + 5) / 7, 0, 1)
                goal = target + personal + (.33 - .26 * cover) * (diff - broad)
                # The upper partials gather over the vowel, then fall away.
                ring = -3 if ph == 'IY' else 0 if ph in ('IH', 'EY') else 3
                if ph in ('UW', 'UH'):
                    ring += 3 * chest
                if name == 'bass' and ph in ('AA', 'AH'):
                    goal += 4 * cover * np.exp(-.5 * ((GRID - 660) / 300) ** 2)
                goal += ring * np.exp(-.5 * ((GRID - 2940) / 390) ** 2) - cover * np.clip((GRID - 3300) / 650, 0, 4)
                table[i, k] = goal - own
            heard = np.interp(GRID * throat, GRID, own + table[i, k])
            # Keep the low notes present when the fundamental falls below the speaker's range.
            lift = (4 if name in ('bass', 'contralto') else 1.5) * max(0, 1 - k / 5)
            table[i, k] += whole(own, where.ME['height']) + lift + 3 * np.log2(f / where.ME['height']) - whole(heard, f)
    singer.height.table = np.clip(table, -45, 45)
    singer.height.start = start
