"""PLUCK LAB: a few notes' partials, the recording's against the model's. python cmpn.py NAME [n]"""
import sys, json, os, numpy as np, lab, fit
from refs import notes
from measure import measure
name = sys.argv[1]; I = dict(fit.INST[name], name=name); N = lab.noise_floor(notes(I['sets'][0], most=I.get('most', 110), secs=I.get('secs', 5.)))
prof = json.load(open(os.path.join(lab.LAB, 'fit_%s.json' % name)))['prof']; lo = int(sys.argv[3]) if len(sys.argv) > 3 else 0; N = [n for n in N if n['key'] >= lo]; pick = [N[i] for i in np.linspace(0, len(N) - 1, int(sys.argv[2]) if len(sys.argv) > 2 else 4).astype(int)]
M = [measure(n) for n in pick]
for n, m in zip(pick, M): n['cents'] = 1200 * np.log2(m['f1'] / 440) - 100 * (m['key'] - 69)
p = os.path.join(lab.LAB, 'prof_c.txt'); fit.text(prof, p); sp = fit.specs(I, pick); [s.update(secs=4) for s in sp]
for n, m, y in zip(pick, M, lab.render(sp, args=['--prof', str(I['model']), p])):
    c = lab.compare(n['x'], y[:len(n['x'])], n['len'], n['noise']); r = measure(dict(n, x=np.concatenate([y, np.zeros(100000, np.float32)])[:len(n['x'])]))
    a = {int(q[0]): q for q in m['p']}; b = {int(q[0]): q for q in r['p']}
    print('key %d vel %.2f len %.1f' % (n['key'], n['vel'], n['len']), fit.summary([c]), 'cents %.0f' % n['cents'], 'B %.1e/%.1e' % (m['B'], r['B']))
    f = lambda t, k: ('%5.0f' % (t[k][7]) if k in t else '    .'); g = lambda t, k, j: ('%5.1f' % t[k][j] if k in t else '    .')
    ks = [k for k in range(1, 41) if k in a or k in b][:22]
    print('  Hz   ', ' '.join('%5.0f' % (m['f1'] * k) for k in ks)); print('  rec  ', ' '.join(f(a, k) for k in ks)); print('  model', ' '.join('%5.0f' % (b[k][7] + c['gain']) if k in b else '    .' for k in ks))
    print('  s1   ', ' '.join(g(a, k, 3) for k in ks)); print('       ', ' '.join(g(b, k, 3) for k in ks)); print('  s2   ', ' '.join(g(a, k, 5) for k in ks)); print('       ', ' '.join(g(b, k, 5) for k in ks))
