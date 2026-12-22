"""PLUCK LAB: a skin's worst strokes, by band and window. python ears.py NAME"""
import sys, json, os, numpy as np, lab, drumfit as d, look
name = sys.argv[1]; S = dict(d.SKIN[name], name=name); N = lab.noise_floor(d.strokes(S)); prof = json.load(open(os.path.join(lab.LAB, 'skin_%s.json' % name)))['prof']
r = d.score(S, N, prof, '_ears'); print(d.summary(r)); look.table(r, name)
for s in sorted({n['stroke'] for n in N}): print('stroke', s, S['strokes'][s][0].split('/')[-1], ' '.join('%.2f:%.1f(%+.0f)' % (v, np.median([q['E'] for q, n in zip(r, N) if n['vel'] == v and n['stroke'] == s]), np.median([q['gain'] for q, n in zip(r, N) if n['vel'] == v and n['stroke'] == s])) for v in sorted({n['vel'] for n in N if n['stroke'] == s})))
