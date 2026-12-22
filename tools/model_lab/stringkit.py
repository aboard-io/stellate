"""The bowed strings' recordings, measured as windkit.py measures the winds' (docs/BOWED-STRINGS.md).

Iowa's anechoic runs (one string a file, honest levels) and TinySOL's cut notes, at pp, mf and ff. A key is recorded on
several strings: the fits use the one the model plays it on (course()).
"""
import pickle, re, sys
from concurrent.futures import ProcessPoolExecutor
import windkit as w

w.load0 = w.load
LOW = {'violin': 55, 'viola': 48, 'cello': 36, 'doublebass': 28}
HIGH = {'violin': 98, 'viola': 86, 'cello': 81, 'doublebass': 67}
PRESET = {'violin': 'violin', 'viola': 'viola', 'cello': 'cello', 'doublebass': 'arcoBass'}
STRINGS = {'violin': 'GDAE', 'viola': 'CGDA', 'cello': 'CGDA', 'doublebass': 'EADG'}


def course(inst, key):
    return max(0, min(3, (key - LOW[inst]) // (5 if inst == 'doublebass' else 7)))


def tasks():
    t = []
    S = w.REF / 'strings'
    for inst, d in (('violin', 'violin-iowa'), ('viola', 'viola-iowa'), ('cello', 'cello-iowa'), ('doublebass', 'doublebass-iowa')):
        for p in sorted((S / d / 'dynamics').glob('*.arco.*.aif*')):
            f = p.name.split('.')
            dyn = next(q for q in f if q in ('pp', 'mf', 'ff')); st = next(q for q in f if q.startswith('sul'))[3:]
            keys = w.run_keys(f[4])
            t.append((p, dyn, 'run', keys, f'{inst}|iowa|{st}'))
    names = {'violin': 'Violin', 'viola': 'Viola', 'cello': 'Violoncello', 'doublebass': 'Contrabass'}
    for inst, d in names.items():
        for p in sorted((S / 'tinysol/Strings' / d / 'ordinario').glob('*.wav')):
            m = re.match(r'\w+-ord-([A-G]#?\d)-(pp|mf|ff)-(\d)c-(\w+)\.wav', p.name)
            if m and not m[4].startswith('R'): t.append((p, m[2], 'one', w.key_of(m[1]), f'{inst}|sol|{STRINGS[inst][4 - int(m[3])]}'))
    return t


def load(path, lo=20., sr=w.SR):
    """A recording at its true rate: Iowa's viola runs are 96 kHz takes in files that say 44.1 (C3 reads 60 Hz)."""
    from scipy.signal import butter, sosfiltfilt, resample_poly
    x = w.load0(path, sr)
    if 'viola-iowa/dynamics' in str(path): x = resample_poly(x, 147, 320)
    return sosfiltfilt(butter(4, lo, 'high', fs=sr, output='sos'), x)


def job(a):
    """windkit.job on load(): the rumble under the string taken off."""
    lo = .6 * float(w.hz(min(a[3]) if isinstance(a[3], list) else a[3])); keep = w.load
    w.load = lambda p, sr=w.SR: load(p, lo, sr)
    try: return w.job(a)
    finally: w.load = keep


def refs(rebuild=False):
    p = w.WORK / 'refs-strings.pkl'
    if p.exists() and not rebuild: return pickle.load(open(p, 'rb'))
    with ProcessPoolExecutor(6) as ex: r = [n for l in ex.map(job, tasks()) for n in l]
    for n in r: n['inst'], n['src'], n['string'] = n['inst'].split('|')
    pickle.dump(r, open(p, 'wb'))
    return r


def notes(inst, src=None):
    """One recording a key, dynamic and source, on the string the model plays the key on where there is one."""
    best = {}
    for r in refs():
        if r['inst'] != inst or (src and r['src'] != src) or abs(r['cents']) > 60 or not LOW[inst] <= r['key'] <= HIGH[inst]: continue
        off = abs(STRINGS[inst].find(r['string']) - course(inst, r['key'])) if r['string'] in STRINGS[inst] else 9
        k = (r['dyn'], r['key'], r['src'])
        if k not in best or off < best[k][0]: best[k] = (off, r)
    return [best[k][1] | {'off': best[k][0]} for k in sorted(best) if best[k][0] <= 1]


def level(inst):
    """notes(), the two sources brought to one loudness (each at its own gain: the medians at mf agree)."""
    import numpy as np
    n = notes(inst); a, b = (np.median([r['total'] for r in n if r['src'] == s and r['dyn'] == 'mf']) for s in ('iowa', 'sol'))
    return [r | {q: r[q] + a - b for q in ('harm', 'noise', 'total')} if r['src'] == 'sol' else r for r in n]


if __name__ == '__main__':
    R = refs(True)
    from collections import Counter
    c = Counter((r['inst'], r['src'], r['dyn']) for r in R)
    for k in sorted(c): print(k, c[k])
    for i in LOW:
        for s in ('iowa', 'sol'):
            n = notes(i, s); print(i, s, len(n), 'on the string', sum(r['off'] == 0 for r in n), 'keys', len({r['key'] for r in n}))
