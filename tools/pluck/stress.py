"""PLUCK LAB: every GUITAR model, and the struck ones, at the keys and dials nobody recorded: NaN, clipping, clicks at the start
(the first 0.5 ms against the peak), silence, energy over 18 kHz, level by key. python stress.py [probe]"""
import sys, numpy as np, lab
pr = sys.argv[1] if len(sys.argv) > 1 else 'probe'; bad = []
G = 'nylon steel electric bass picked upright harp ukulele banjo sitar mandolin oud koto dulcimer'.split()
def look(name, sp, ys):
    r = []
    for s, y in zip(sp, ys):
        y = y[480:]; pk = np.abs(y).max() if len(y) else 0; ok = np.isfinite(y).all(); r.append(10 * np.log10((y[:12000] ** 2).mean() + 1e-12))
        n = [] if ok else ['NaN']
        if pk > 1.6: n.append('peak %.2f' % pk)
        if pk < 1e-3: n.append('silent')
        if abs(y[0]) > .25 * pk: n.append('step %.2f of the peak' % (abs(y[0]) / max(pk, 1e-9)))
        if n: bad.append('%s key %d vel %.2f pos %g %g %g damp %g snap %g: %s' % (name, s['key'], s['vel'], s['pos'], s['posY'], s['posZ'], s['damp'], s['snap'], ', '.join(n)))
    return r
for i, g in enumerate(G[:6] if pr != 'probe' else G):
    K = [16, 24, 30, 36, 42, 48, 54, 60, 66, 72, 78, 84, 90, 96, 102, 108]
    sp = [dict(type='GUITAR', model=i, key=k, vel=.63, secs=1, pos=64, posY=64, posZ=0, damp=50, snap=50) for k in K]
    r = look(g, sp, lab.render(sp, pr)); print('%-9s' % g, ' '.join('%d:%.0f' % (k, v) for k, v in zip(K, r)))
    sp = [dict(type='GUITAR', model=i, key=k, vel=v, secs=.6, pos=a, posY=b, posZ=c, damp=d, snap=e) for k in (28, 52, 76, 100) for v in (.1, 1) for a, b, c, d, e in ((0, 0, 0, 0, 0), (127, 127, 127, 100, 100), (127, 0, 64, 50, 100), (0, 127, 0, 100, 0))]
    look(g, sp, lab.render(sp, pr))
if pr == 'probe':
    for m in list(range(16, 24)) + list(range(25, 32)):
        sp = [dict(type='PHYS', model=m, key=k, vel=v, secs=.6, pos=a, posY=b, posZ=c, damp=d, snap=e) for k in (24, 45, 60, 80, 110) for v in (.1, 1) for a, b, c, d, e in ((0, 0, 0, 0, 0), (127, 127, 127, 100, 100), (127, 0, 64, 50, 0), (64, 64, 0, 50, 50))]
        look('PHYS %d' % m, sp, lab.render(sp))
print(len(bad), 'to look at'); print('\n'.join(bad[:40]))
