"""Build an index of adjacent phone centres into the speaker's frames."""

from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import json
import shutil

import numpy as np
from scipy import ndimage as ndi
from stress import dictionary, stresses
from vocoder import HOP, analyse, read_wav
from vocoder.grid import EDGES, GRID
from vocoder.pitch import windows

SLT = Path('build/sing/slt')
OUT = Path('build/sing/joined')
VOWELS = set('AA AE AH AO AW AX AY EH ER EY IH IY OW OY UH UW'.split())
STOPS = set('B D G K P T CH JH'.split())
LIQUIDS = set('L R W Y M N NG'.split())


def spectra(env, noise, voiced):
    # Compare level as well as colour. A fixed pitch keeps the score
    # independent of the melody. Ignore bands beyond the source bandwidth.
    width = np.diff(EDGES)[:18]
    centers = (EDGES[1:19] + EDGES[:18]) / 2
    tonal = np.array([np.interp(centers, GRID, row) for row in env])
    power = 10 ** (tonal / 10) * voiced[:, None] ** 2 * width / 400
    power += 10 ** (noise[:, :18] / 10)
    return (10 * np.log10(power + 1e-7)).astype('f')


def distance(a, b):
    return np.mean((a - b) ** 2, axis=-1) ** .5


def labels(path, size):
    names, edges = [], [0]
    for line in path.read_text().splitlines()[1:]:
        t, _, ph = line.split()
        end = min(round(float(t) / HOP), size)
        ph = ph.upper()
        if names and names[-1] == ph:
            edges[-1] = end
        else:
            names.append(ph)
            edges.append(end)
    return names, np.array(edges)


def align(names, edges, x, v, spec, stats):
    y = windows(x, np.arange(len(v)) * 80, 160)
    level = 10 * np.log10(np.mean(y ** 2, axis=1) + 1e-12)
    high = 10 * np.log10(np.mean(np.diff(y) ** 2, axis=1) + 1e-12)
    sonority = v * ((level + 46) / 27).clip(0, 1)
    rise = ndi.gaussian_filter1d(sonority, 1, order=1)
    flux = distance(np.roll(spec, 2, 0), np.roll(spec, -2, 0))
    old = edges.copy()
    release = np.full(len(names), -1)
    for i, ph in enumerate(names):
        if not i or ph not in VOWELS:
            continue
        start = old[i]
        lo = max(edges[i-1] + 3, start - 13, 2)
        hi = min(old[i+1] - 3, start + 13, len(v) - 3)
        k = np.arange(lo, hi + 1)
        if not len(k):
            continue
        score = rise[k] + .003 * flux[k] - .008 * abs(k - start)
        best = k[score.argmax()]
        if rise[best] > .032 and sonority[best + 2] > .28:
            edges[i] = best
            stats['vowel_starts_moved'] += int(start != best)

    attack = high - ndi.minimum_filter1d(high, 6, origin=2)
    for i, ph in enumerate(names):
        if ph not in STOPS:
            continue
        a, b = edges[i:i+2]
        k = np.arange(max(3, a + 1), min(len(v)-2, b + 3))
        if not len(k):
            continue
        score = attack[k] - .45 * abs(k - b + 5) - 12 * v[k]
        j = k[score.argmax()]
        if attack[j] < 8 or high[j] < -55 or v[j] > .75:
            continue
        while j > a + 1 and high[j-1] > high[j] - 5:
            j -= 1
        release[i] = j
        stats['bursts_located'] += 1
        if j >= b - 1 and i+1 < len(names) and names[i+1] not in VOWELS:
            edges[i+1] = min(j + 2, edges[i+2] - 2)
        if i and names[i-1] == 'PAU' and j - a < 5:
            edges[i] = max(edges[i-1] + 3, j - 6)
    return level, release


def inspect(names, edges, level, release, frames, spec, stats):
    v, hz = frames[:, 84:86].T
    change = distance(spec, np.roll(spec, 1, 0))
    motion = ndi.gaussian_filter1d(change, 1.2)
    phones = []
    for i, ph in enumerate(names):
        a, b = edges[i:i+2]
        width = b - a
        burst = release[i]
        if width < 4 or a < 0 or b > len(v):
            stats['too_short'] += 1
            phones.append(None)
            continue
        center = a + width * (.41 if ph in ('OW','AW','AY','EY','OY') else .5)
        k = np.arange(a + 1, b - 1)
        cost = motion[k] + 12 * ((k - center) / width) ** 2
        if ph in VOWELS or ph in LIQUIDS:
            cost += 6 * (1 - v[k]) + .16 * np.maximum(-22 - level[k], 0)
        if ph in STOPS:
            cost += .22 * (level[k] + 50)
            if burst >= 0:
                cost += 18 * (k >= burst)
        m = k[cost.argmin()]
        quality = 1 / (1 + motion[m] / 4)
        reason = ''
        if ph in VOWELS:
            if v[m] < .73 or level[m] < -33 or width < 6:
                reason = 'weak_vowel'
            elif np.mean(v[m-1:m+2]) < .76 or motion[m] > 6:
                reason = 'unstable_vowel'
            quality *= min(1, width / 17) * v[m]
        elif ph in STOPS:
            if not m < burst < b:
                reason = 'no_clear_release'
        elif ph in LIQUIDS and (v[m] < .55 or level[m] < -38):
            reason = 'weak_sonorant'
        elif ph == 'PAU':
            if level[m] > -35:
                reason = 'loud_pause'
        elif level[m] < -51 or motion[m] > 9:
            reason = 'weak_or_unstable'
        if burst >= 0 and i+1 < len(names) and names[i+1] == 'PAU':
            if b - burst < 4:
                reason = 'cut_off_release'
        if reason:
            stats[reason] += 1
            phones.append(None)
            continue
        phones.append(dict(ph=ph, start=int(a), mid=int(m), end=int(b),
                           burst=int(burst), quality=round(float(quality), 3),
                           hz=round(float(hz[m]), 1) if v[m] > .45 else 0))
    return phones


def sentence(path):
    x, rate = read_wav(SLT / 'wav' / path.with_suffix('.wav').name)
    assert rate == 16000
    data, hz = analyse(x, rate)
    frames = np.column_stack((data['env'], data['noise'], data['voiced'], hz))
    return path, frames.astype('f')


def build():
    paths = sorted((SLT / 'lab').glob('*.lab'))
    with ProcessPoolExecutor(max_workers=8) as workers:
        collect(workers.map(sentence, paths))


def collect(sentences):
    OUT.mkdir(exist_ok=True, parents=True)
    shutil.copyfile(SLT / 'COPYING', OUT / 'COPYING')
    stats = Counter()
    records, units, bank, features, jumps = [], [], [], [], []
    offsets = {}
    expected = dictionary(SLT)
    offset = 0
    for path, frames in sentences:
        key = path.stem
        offsets[key] = offset
        x, _ = read_wav(SLT / 'wav' / (key + '.wav'))
        v = frames[:, 84]
        spec = spectra(frames[:, :64], frames[:, 64:84], v)
        names, edges = labels(path, len(v))
        level, release = align(names, edges, x, v, spec, stats)
        phones = inspect(names, edges, level, release, frames, spec, stats)
        stats['labels'] += len(names)
        stats['stops'] += sum(p in STOPS for p in names)
        stats['vowels'] += sum(p in VOWELS for p in names)
        stress = stresses(names, expected.get(key, []))
        ids = []
        for i, p in enumerate(phones):
            if p is None:
                ids.append(None)
                continue
            p.update(src=key, stress=stress[i],
                     before=names[i-1] if i else '',
                     after=names[i+1] if i+1 < len(names) else '')
            for field in ('start', 'mid', 'end', 'burst'):
                if p[field] >= 0:
                    p[field] += offset
            ids.append(len(records))
            records.append(p)
        for a, b in zip(ids, ids[1:]):
            if a is not None and b is not None:
                units.append((a, b))
        bank.append(frames)
        features.append(spec)
        jumps.append(distance(spec[1:], spec[:-1]))
        offset += len(v)
        if len(bank) % 100 == 0:
            print(len(bank), 'sentences', flush=True)
    stats.update(sentences=len(bank), frames=offset, accepted=len(records),
                 movements=len(units))
    print(stats)
    e = np.vstack(bank)
    np.savez(OUT / 'speaker.npz', env=e[:, :64], noise=e[:, 64:84],
             voiced=e[:, 84], hop=HOP, f0=e[:, 85], spectra=np.vstack(features),
             jumps=np.sort(np.concatenate(jumps)))
    data = dict(source='Modified CMU Arctic slt. See COPYING.', stats=stats,
                phones=records, movements=units, offsets=offsets)
    (OUT / 'index.json').write_text(json.dumps(data))


if __name__ == '__main__':
    build()
