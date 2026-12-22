"""PLUCK LAB: how even an instrument is up the keys: each key's level (loudest 200 ms), the recording's where its levels are
real, and the largest step between neighbours. python even.py NAMES"""
import sys, numpy as np, lab, fit
from refs import notes
W = 9600
loud = lambda x: 10 * np.log10(np.convolve(np.asarray(x, float) ** 2, np.ones(W) / W, 'valid')[::480].max() + 1e-12)
for a in sys.argv[1:]:
    n, _, pr = a.partition(':'); I = fit.INST.get(n) or dict(model=dict(mandolin=10, oud=11, koto=12, dulcimer=13)[n]); lo, hi = dict(nylon=(40, 83), steel=(40, 88), electric=(40, 88), bass=(28, 67), picked=(28, 67), upright=(28, 67), harp=(24, 103), ukulele=(60, 84), banjo=(50, 84), sitar=(48, 84), mandolin=(55, 88), oud=(36, 72), koto=(50, 90), dulcimer=(43, 96)).get(n, (40, 84))
    K = range(lo, hi + 1); L = [loud(y) for y in lab.render([dict(type='GUITAR', model=I['model'], key=k, vel=.63, held=1.5, secs=1.5, seed=7) for k in K], pr or 'probe')]
    print(a, ' '.join('%d:%.0f' % (k, l) for k, l in zip(K, L))); d = np.abs(np.diff(L)); print('  steps: median %.1f, largest %.1f at %d' % (np.median(d), d.max(), K[int(d.argmax())]))
    if 'sets' in I:
        R = {}
        for q in [q for s in I['sets'] for q in notes(s, most=I.get('most', 110), secs=2)]:
            if abs(q['vel'] - .63) < .1: R.setdefault(q['key'], []).append(loud(q['x']))
        ks = sorted(R); print('  recorded', ' '.join('%d:%.0f' % (k, np.median(R[k])) for k in ks))
        if len(ks) > 3: r = np.abs(np.diff([np.median(R[k]) for k in ks])); print('  its steps: median %.1f, largest %.1f' % (np.median(r), r.max()))
