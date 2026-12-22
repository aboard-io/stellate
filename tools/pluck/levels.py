"""PLUCK LAB: how loud the struck models are, before and now (dB rms of the first 100 ms, and the peak), at a velocity of .8."""
import numpy as np, lab, listen as L, drumfit as D
q = lambda y: '%6.1f / %.2f' % (10 * np.log10((np.asarray(y[480:5280], float) ** 2).mean() + 1e-12), np.abs(y).max())
lab.build('probe') if 0 else None
for n in L.KIT: print('%-11s old %s   new %s' % (n, q(np.concatenate([np.zeros(480), L.kit('old', n, .8)])), q(np.concatenate([np.zeros(480), L.kit('new', n, .8)]))))
for n, s in D.SKIN.items():
    if n in L.KIT: continue
    m = 16 + s['at'] if s['at'] < 8 else 5 + s['at']; sp = lambda m: [dict(type='PHYS', model=m, key=s['key'], vel=.8, posY=100, damp=50, snap=0, secs=1)]
    print('%-11s old %s   new %s' % (n, q(lab.render(sp(m), 'probe_before')[0]) if n in L.OLD else '-', q(lab.render(sp(m))[0])))
