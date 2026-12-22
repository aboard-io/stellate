"""PLUCK LAB: a worked-out instrument against the machine's own samples, by band and window. python dlook.py koto dulcimer"""
import sys, json, numpy as np, derive, fit, look, lab
for n in sys.argv[1:]:
    d = derive.I[n]; ref = derive.samples(d['sample'], *d['key']); prof = json.load(open('fitted/%s.json' % n))['prof']
    J = dict(name=n, model=d['model'], open=d['open'], frets=d['frets'], every=d.get('every'), scale=prof['scale'][0], len=prof['len'], course=d['course'])
    r = fit.score(J, ref, prof, tag='_dl'); print(fit.summary(r)); look.table(r, n)
    for q, z in zip(r, ref):
        X = np.abs(np.fft.rfft(z['x'][480 + 1000:480 + 1000 + 16384] * np.hanning(len(z['x'][480 + 1000:480 + 1000 + 16384])), 32768)) if len(z['x']) > 18000 else None
        e = np.sqrt(np.convolve(z['x'] ** 2, np.ones(960) / 960)[::4800]) + 1e-9
        print('  key', z['key'], 'E %.1f' % q['E'], 'len %.2f' % z['len'], 'env', ' '.join('%.0f' % v for v in 20 * np.log10(e / e.max())[:16]))
