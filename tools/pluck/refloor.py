"""PLUCK LAB: fit.floor laid on the fits already kept, each judged again on its held-out notes. (once)"""
import json, sys, numpy as np, fit, ship, derive
for n in sys.argv[1:]:
    f = 'fitted/%s.json' % n; j = json.load(open(f)); p = j['prof']; ns = int(p['strings'][0]); I = fit.INST.get(n) or dict(least=(.2, 1e-3) if n == 'oud' else (.12, 3e-4)); q = fit.floor(I, p); q = dict(p, la=[*q['la'][:ns], *[0.] * (6 - ns)], lb=[*q['lb'][:ns], *[0.] * (6 - ns)])
    if n in fit.INST: sc, say = ship.held(n); print(n, say(sc(p)), '->', say(sc(q)), flush=True); j['after'] = say(sc(q))
    j['prof'] = q; json.dump(j, open(f, 'w'))
