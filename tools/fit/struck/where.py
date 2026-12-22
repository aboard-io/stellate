"""Where a fit still differs: the mean of model less recording, by register, time and height above the note; and how far
apart two neighbouring recorded notes are (what no model can be asked to beat). python3 where.py <instrument> [file]"""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import recordings, model, hear
from instruments import INSTRUMENTS
import fit
import multiprocessing as mp


def main():
    name = sys.argv[1]
    f = sys.argv[2] if len(sys.argv) > 2 else os.path.join(fit.HERE, 'fitted', name + '.json')
    D = INSTRUMENTS[name]
    model.lib()
    rows = sum((recordings.rows(n) for n in D['recordings']), [])
    if 'use' in D: rows = [r for r in rows if D['use'](r)]
    pool = mp.get_context('fork').Pool(6)
    j = json.load(open(f))
    S = model.Spec.load(j['spec'])
    S.vel = j.get('vel', {})
    J = fit.Judge(pool, rows, D)
    al = list(range(len(rows)))
    c = J.render(S, al)
    g = J.gains(c, al)
    ks = sorted(set(r['key'] for r in rows))
    cut = [ks[0] - 1, ks[len(ks) // 3], ks[2 * len(ks) // 3], ks[-1]]
    near = []
    for i in al:
        for j in al:
            if rows[i]['layer'] == rows[j]['layer'] and 0 < rows[j]['key'] - rows[i]['key'] <= 2:
                a = 10 * np.log10(np.nansum(10 ** (J.T[i]['L'][:6] / 10))); b = 10 * np.log10(np.nansum(10 ** (J.T[j]['L'][:6] / 10)))
                near.append(hear.score(J.T[i], J.T[j]['L'], a - b))
    print('neighbouring recorded notes differ by %.2f dB' % np.mean(near) if near else 'no neighbours')
    for reg in range(3):
        print(f'keys {cut[reg] + 1}..{cut[reg + 1]}   semitone bands over the note: <-12 | -12..6 | 6..18 | 18..30 | 30..42 | 42..54 | 54..')
        for lay in sorted(set(r['layer'] for r in rows)):
            acc = np.zeros((c[0].shape[0], 7)); wt = np.zeros_like(acc)
            for i in al:
                if rows[i]['layer'] != lay or not cut[reg] < rows[i]['key'] <= cut[reg + 1]: continue
                d, w = hear.differ(J.T[i], c[i], g[J.group[i]])
                mid = 69 + 12 * np.log2(hear.BANDS[:-1] * 2 ** (1 / 6) / 440) - rows[i]['key']
                b = np.digitize(mid, [-12, 6, 18, 30, 42, 54])
                for t in range(d.shape[0]):
                    for q in range(7):
                        acc[t, q] += np.sum((d * w)[t, b == q]); wt[t, q] += np.sum(w[t, b == q])
            for t in range(acc.shape[0]):
                print(f'  {lay:>4} {hear.EDGES[t] * 1000:5.0f} ms ' + ' '.join(f'{acc[t, q] / wt[t, q]:+6.1f}({wt[t, q] / max(1e-9, wt.sum()) * 100:2.0f})' if wt[t, q] > .5 else '     .    ' for q in range(7)))


if __name__ == '__main__':
    main()
