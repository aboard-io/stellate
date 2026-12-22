"""PLUCK LAB: the hand drums as they were (build/lab/probe_before), on the strokes drumfit.py holds out, each at the DAMP
that suits it best."""
import sys, numpy as np, lab, drumfit as d
OLD = dict(conga=16, bongo=17, dayan=18, bayan=19, djembe=20, frame=21, shaker=22, tambourine=23)
for name in sys.argv[1:] or OLD:
    S = dict(d.SKIN[name], name=name); N = lab.noise_floor(d.strokes(S)); H = [n for n in N if n['held']] or N; best = None
    for damp in (0, 15, 30, 50):
        for tune in (0, -12, 12) if name in ('shaker', 'tambourine') else (0,):
            sp = [dict(type='PHYS', model=OLD[name], key=S['key'] + tune, vel=n['vel'], posY=127 * n['place'], damp=damp, snap=0, secs=2.7, seed=i + 1) for i, n in enumerate(H)]
            r = [lab.compare(n['x'], y, n['len'], n.get('noise')) for n, y in zip(H, lab.render(sp, 'probe_before'))]
            g = np.array([q['gain'] for q in r])
            for q, v in zip(r, g - np.median(g)): q['LEV'] = abs(float(v))
            e = np.median([q['E'] for q in r])
            if best is None or e < best[0]: best = (e, damp, d.summary(r))
    print('%-11s before (damp %d): %s' % (name, best[1], best[2]), flush=True)
