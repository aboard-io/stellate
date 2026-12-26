"""One recording to rows: a note, a breath or a slide to a row, with where it stood in its phrase.

    python -I tools/sing/phrasing/gather.py OUT.json KIND FILE [START]      START: seconds of talk to pass over

The rows are for `pool.py`. They stay outside the repository; only what `pool.py` makes of many singers goes in."""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter1d

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from phrasing import hear  # noqa: E402
from phrasing.hear import HOP  # noqa: E402

ALONG = np.linspace(0.05, 0.95, 10)


def letting_go(t, n):
    """How a phrase's last note ends: seconds from 3 dB under its level to 20 under, and what the pitch did then."""
    lv = gaussian_filter1d(t['level'], 2)
    a, b = n['a'], n['b']
    top = np.quantile(lv[a:b], 0.7)
    end = min(b + 60, len(lv))
    under = np.flatnonzero(lv[a:end] < top - 20)
    under = under[under > (b - a) * 0.6]
    if not len(under):
        return None
    e = a + int(under[0])
    s = e
    while s > a and lv[s] < top - 3:
        s -= 1
    p = gaussian_filter1d(t['pitch'][a:b], 2)
    return {'fall': (e - s) * HOP, 'pitch': [float(p[-1 - k] - n['midi']) for k in (4, 10, 20, 30) if k < len(p)]}


def ripple(t, a, v):
    """How far the loudness goes up and down with a vibrato, dB either way."""
    a, b = a + int(v['first'] / HOP), a + int(v['last'] / HOP)
    if b - a < 100:
        return None
    y = t['level'][max(a - 40, 0):b + 40]
    y = (gaussian_filter1d(y, 1.5) - gaussian_filter1d(y, 17))[40:-40]
    return round(float(np.std(y) * 2 ** 0.5), 2)


def rows(t):
    """All that is known of one recording."""
    some = hear.notes(t)
    if not some:
        return {'notes': [], 'breaths': []}
    lv = gaussian_filter1d(t['level'], 2)
    loud = np.median(np.concatenate([lv[n['a']:n['b']] for n in some]))
    middle = float(np.average([n['midi'] for n in some], weights=[n['b'] - n['a'] for n in some]))
    out = []
    for i, n in enumerate(some):
        a, b = n['a'], n['b']
        before = some[i - 1] if i and some[i - 1]['phrase'] == n['phrase'] else None
        shape = np.interp(a + ALONG * (b - a), np.arange(len(lv)), lv)
        r = {'t': a * HOP, 'dur': (b - a) * HOP, 'midi': round(n['midi'], 3), 'high': round(n['midi'] - middle, 2),
             'nth': n['nth'], 'of': n['of'], 'phrase': n['phrase'], 'joined': n['joined'],
             'loud': round(float(np.median(lv[a:b]) - loud), 2),
              'shape': [round(float(v - shape.max()), 1) for v in shape],
             'step': round(n['midi'] - before['midi'], 2) if before else None,
             'stop': round((a - before['b']) * HOP, 3) if before else None}
        v = hear.vibrato(t['pitch'], a, b)
        if v:
            r['vib'] = {'rate': round(v['rate'], 2), 'first': round(v['first'], 3), 'last': round(v['last'], 3),
                        'ripple': ripple(t, a, v),
                        'turns': [[round(float(x), 3) for x in q] for q in v['turns']]}
        p = t['pitch'][a:b]
        slow = gaussian_filter1d(p, 17, mode='nearest')[len(p) // 5:len(p) - len(p) // 5]
        m = len(p)
        r['moves'] = [round(float(np.median(p[m // 3:2 * m // 3]) - np.mean(p[2:max(m // 5, 4)])), 2),
                      round(float(np.median(p[int(.6 * m):int(.85 * m)]) - np.median(p[int(.15 * m):int(.4 * m)])), 2)]
        r['stray'] = round(float(np.std(slow)), 3)
        if before:
            s = hear.slide(t, some[i - 1], n)
            if s:
                r['slide'] = {k: round(float(v), 3) for k, v in s.items()}
                r['slide']['middle'] = round((s['middle'] - a) * HOP, 3)
        if not n['joined']:
            s = hear.scoop(t, n)
            if s:
                r['scoop'] = {k: round(v, 3) for k, v in s.items()}
        if n['nth'] == n['of'] - 1:
            r['end'] = letting_go(t, n)
        out.append(r)
    return {'notes': out, 'breaths': hear.breaths(t, some), 'middle': middle}


if __name__ == '__main__':
    target, kind, path, *start = sys.argv[1:]
    kept = Path(target).with_suffix('.npz')
    if kept.exists():                               # the tracks take a minute, the rows a second
        with np.load(kept) as f:
            seen = {k: f[k].astype(float) for k in f.files}
        seen['voiced'] = seen['voiced'] > 0.5
    else:
        seen = hear.tracks(hear.load(path, *map(float, start)))
        np.savez_compressed(kept, **{k: v.astype('f4') for k, v in seen.items()})
    made = {'kind': kind, 'file': Path(path).name, **rows(seen)}
    Path(target).write_text(json.dumps(made))
    print(f"{Path(path).name}: {len(made['notes'])} notes, {sum('vib' in n for n in made['notes'])} with vibrato, "
          f"{len(made['breaths'])} breaths")
