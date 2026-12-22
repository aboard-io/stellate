"""PLUCK LAB: where a fit is wrong. python look.py NAME [PROBE]: the model less the recording, dB, the median over the notes, by
five bands and window; PROBE (probe_before) judges the shipped values instead."""
import json, os, sys, pickle
import numpy as np
import lab, fit
from refs import notes


def table(r, title=''):
    D = np.array([q['diff'] for q in r]); D = np.where(D == 0, np.nan, D)
    print(title, 'Hz \\ ms ', ' '.join('%6d' % (e * 1000) for e in lab.EDGES[1:]))
    for b in range(0, lab.NB, 5):
        with np.errstate(all='ignore'): print('%16d  ' % lab.CEN[b + 2], ' '.join('%6.1f' % v for v in np.nanmedian(D[:, b:b + 5].reshape(len(r) * 5, -1), 0)))


if __name__ == '__main__':
    name = sys.argv[1]; I = dict(fit.INST[name], name=name); N = []
    for s in I['sets']: N += lab.noise_floor(notes(s, most=I.get('most', 110), secs=I.get('secs', 5.0)))
    M = pickle.load(open(os.path.join(lab.LAB, 'meas_%s.pkl' % name), 'rb'))
    for n, m in zip(N, M):
        c = 1200 * np.log2(m['f1'] / 440) - 100 * (m['key'] - 69); n['cents'] = float(c) if abs(c) < 90 else 0.
    old = len(sys.argv) > 2 and sys.argv[2] != '-n'
    prof = None if old else json.load(open(os.path.join(lab.LAB, 'fit_%s.json' % name)))['prof']
    r = fit.score(I, N, prof, probe=sys.argv[2] if old else 'probe', tag='look')
    print(fit.summary(r)); table(r, name)
    ks = sorted({n['key'] // 6 for n in N}); print('by key ', ' '.join('%d:%.1f' % (k * 6, np.median([q['E'] for q, n in zip(r, N) if n['key'] // 6 == k])) for k in ks))
    vs = sorted({n['vel'] for n in N}); print('by vel ', ' '.join('%.2f:%.1f(%+.1f)' % (v, np.median([q['E'] for q, n in zip(r, N) if n['vel'] == v]), np.median([q['gain'] for q, n in zip(r, N) if n['vel'] == v])) for v in vs))
    if '-n' in sys.argv or len(N) < 30:
        print('  '.join('%d%s/%.2f %.1f' % (n['key'], '*' if n['held'] else '', n['vel'], q['E']) for q, n in zip(r, N)))
