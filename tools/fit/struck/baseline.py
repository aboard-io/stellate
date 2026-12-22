"""The engine's present sounds judged as a fit is (hear.py), against the same recordings, on every key and on the held-out
ones. python3 baseline.py <instrument> "PRESET" "@patch.json" ..."""
import os, subprocess, sys, tempfile
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import recordings, model, hear, fit
from instruments import INSTRUMENTS
import multiprocessing as mp


def _c(a):
    x = np.fromfile(a[0], np.float32)
    k = recordings.onset(x) if np.max(np.abs(x)) > 1e-6 else 24
    return hear.cells(x[max(0, k - 24):][:int(a[1] * 48000)])


def main():
    name, presets = sys.argv[1], sys.argv[2:]
    D = INSTRUMENTS[name]
    model.lib()
    rows = sum((recordings.rows(n) for n in D['recordings']), [])
    if 'use' in D: rows = [r for r in rows if D['use'](r)]
    pool = mp.get_context('fork').Pool(int(os.environ.get("JOBS", "6")))
    J = fit.Judge(pool, rows, D)
    out = fit.held(rows)
    for p in presets:
        with tempfile.TemporaryDirectory(dir=os.environ.get('TMPDIR')) as T:
            say = ''.join(f'note {T}/{i}.f32 "{p}" {r["key"]} {max(1, int(r["vel"] * 127))} 20 {J.T[i]["secs"] + .1:.2f}\n' for i, r in enumerate(rows))
            subprocess.run([model.ROOT + '/build/struckplay', model.ROOT + '/ui'], input=say.encode(), check=True)
            c = pool.map(_c, [(f'{T}/{i}.f32', J.T[i]['secs']) for i in range(len(rows))])
        g = J.gains(c, range(len(rows)))
        s = np.array([np.sqrt(np.sum(r * r)) for r in J.residual(c, range(len(rows)), g)])
        h = np.array([r['key'] in out for r in rows])
        lay = {l: np.mean([s[i] for i in range(len(rows)) if h[i] and rows[i]['layer'] == l]) for l in sorted(set(r['layer'] for r in rows))}
        print(f'{name}: {p}: all {s.mean():.2f} dB, held out {s[h].mean():.2f} dB  ' + ' '.join(f'{k} {v:.2f}' for k, v in lay.items()))


if __name__ == '__main__':
    main()
