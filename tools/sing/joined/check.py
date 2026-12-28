"""Check the rendered files, including pitch measured from the WAV."""

from collections import Counter
import json

import numpy as np
from scipy.io import wavfile
from scipy.signal import find_peaks

from choose import Voice, targets
from inventory import OUT, VOWELS, STOPS, distance, spectra
from trial import CONTROLS, phrases
from vocoder import HOP, RATE


def estimate(x):
    # No reference pitch supplied. Prefer the first strong correlation peak.
    x = x.astype(float) - x.mean()
    lags = np.arange(RATE // 950, RATE // 105)
    ac = np.fft.irfft(abs(np.fft.rfft(x, 2 * len(x))) ** 2)
    energy = np.cumsum(x ** 2)
    norm = energy[-1] - energy[lags-1] + energy[-1-lags]
    r = 2 * ac[lags] / np.maximum(norm, 1)
    peaks = find_peaks(r, height=max(.4, .9 * r.max()))[0]
    if not len(peaks):
        return 0
    i = peaks[0]
    a, b, c = r[i-1:i+2]
    return RATE / (lags[i] + .5 * (c - a) / (2*b - a - c))


def check(folder, name, plan):
    joins = json.loads((folder / (name + '.joins.json')).read_text())
    f0 = np.array(plan['f0'])
    hop = round(HOP * RATE)
    for suffix in ('-wide', ''):
        sr, x = wavfile.read(folder / f'{name}{suffix}.wav')
        assert sr == RATE and x.shape == (hop * len(f0),)
        assert max(abs(x.astype(float))) == 30000
    with np.load(folder / (name + '.npz')) as data:
        assert set(data.files) == {'env', 'noise', 'voiced', 'hop'}
        assert data['hop'] == HOP
        for key, shape in [('env', (64,)), ('noise', (20,)), ('voiced', ())]:
            assert data[key].shape == (len(f0),) + shape
            assert np.isfinite(data[key]).all()
        assert np.all((data['voiced'] >= 0) & (data['voiced'] <= 1))
        spec = spectra(data['env'], data['noise'], data['voiced'])
        jump = distance(spec[1:], spec[:-1])
        for j in joins:
            i = j['peak_frame']
            assert abs(jump[i-1] - j['peak_db']) < .001
        if name == 'scale':
            mid = data['env'][80:-80]
            unique = len(np.unique(mid, axis=0))
            print('Unique AA frames', unique, '/', len(mid))
            print('AA motion dB', np.percentile(jump[80:-81], [5, 50, 95]))
    errors = []
    for p in plan['phones']:
        if p['ph'] not in VOWELS:
            continue
        a, b = [round(p[k] / HOP) for k in ('t0', 't1')]
        for i in range(a+5, b-5):
            if np.ptp(f0[i-4:i+5]) > .01:
                continue
            hz = estimate(x[(i-4)*hop:(i+4)*hop])
            errors.append(abs(1200*np.log2(hz/f0[i])) if hz else np.inf)
    good = sum(e < 35 for e in errors)
    print(name, 'within 35 cents', good, '/', len(errors))
    return errors, [dict(j, name=name) for j in joins]


def audit(voice, folder, name, plan, joins, stats):
    ts = targets(plan, voice.baseline)
    path = voice.choose(ts)
    with np.load(folder / f'{name}.npz') as data:
        noise = data['noise']
    for i, t in enumerate(ts):
        if t.ph == 'PAU':
            continue
        a, b = path[i-1][1], path[i][0]
        if t.ph in VOWELS:
            for p in (a, b):
                stats['halves'] += 1
                if p.stress is None:
                    stats['unknown'] += 1
                elif bool(p.stress) != t.stress:
                    stats['wrong'] += 1
                if t.stress and t.length >= 24:
                    stats['long'] += 1
                    stats['short'] += p.end - p.start < 12
                    stats['weak'] += int(voice.spec[p.mid].max() < -25)
        if t.ph in STOPS:
            stats['stops'] += 1
            original = voice.frames[b.burst:b.end, 64:84]
            made = noise[t.end-len(original):t.end]
            stats['intact'] += np.array_equal(original, made)
        if t.glide is not None:
            stats['glides'] += 1
            assert any(j['ph'] == t.ph and j['end'] == t.glide for j in joins)


def report(baseline=False):
    folder = OUT / 'before' if baseline else OUT
    held_out = {f'arctic_a{i:04d}' for i in CONTROLS}
    for path in (folder / 'ladder').glob('*.joins.json'):
        for j in json.loads(path.read_text()):
            assert not held_out.intersection([j['left'], j['right']])
    folder = folder / 'shared'
    rows, cents = [], []
    voice = Voice(baseline=baseline)
    stats = Counter()
    for name, plan, _ in phrases():
        errors, joins = check(folder, name, plan)
        audit(voice, folder, name, plan, joins, stats)
        cents.extend(errors)
        rows.extend(joins)
    print(stats)
    if not baseline:
        assert stats['intact'] == stats['stops']
        assert not stats['wrong']
    with np.load(OUT / 'speaker.npz') as data:
        ref = data['jumps']
        print(len(ref), 'source jumps', np.percentile(ref, [50, 95, 99]))
        hz = data['f0'][data['voiced'] > .9]
        print('Speaker Hz', np.percentile(hz, [5, 50, 95]))
    tracked = np.asarray(cents)[np.isfinite(cents)]
    print('Pitch', sum(e < 35 for e in cents), len(cents),
          'untracked', len(cents) - len(tracked),
          np.percentile(tracked, [50, 95, 100]))
    joins = [j for j in rows if j['kind'] != 'silence']
    print(len(joins), 'joins')
    for field in ('raw_db', 'seam_db', 'peak_db'):
        values = [j[field] for j in joins]
        print(field, np.percentile(values, [50, 95, 100]),
              'over speech p95', sum(values > np.percentile(ref, 95)))
    for j in sorted(joins, key=lambda j: -j['peak_db'])[:5]:
        print(j)
