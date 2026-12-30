"""PLUCK LAB: a fit judged and kept. python ship.py NAME ...: build/lab/fit_NAME.json (skin_NAME.json) goes to tools/pluck/fitted
if its held-out notes come nearer the recordings than what is there, both judged now, on the recordings as now read; or
(first time) than the model as it was. --what: only what is there, judged."""
import sys, os, json, pickle, numpy as np, lab, fit, drumfit as D
from refs import notes
FIT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fitted'); os.makedirs(FIT, exist_ok=True)
mid = lambda r: float(np.median([q['E'] for q in r]))


def held(n):
    """(the held-out notes, how to score a profile on them)"""
    if n in D.SKIN:
        S = dict(D.SKIN[n], name=n); N = lab.noise_floor(D.strokes(S)); H = [q for q in N if q['held']] or N
        return lambda p, **k: D.score(S, H, p, '_ship'), D.summary
    I = dict(fit.INST[n], name=n); N = []
    for s in I['sets']: N += lab.noise_floor(notes(s, most=I.get('most', 110), secs=I.get('secs', 5.0)))
    if 'filter' in I: N = [q for q in N if I['filter'](q)]
    for i, q in enumerate(N):
        if 'held' not in q: q['held'] = (q.get('split') != 'fit') if 'split' in q else (i % 5 == 2)
    import hashlib
    sig = hashlib.sha256(json.dumps([(q.get('src', ''), q['key'], round(q['vel'], 4), bool(q['held'])) for q in N]).encode()).hexdigest()[:12]
    for q, m in zip(N, pickle.load(open(os.path.join(lab.LAB, 'meas_%s_%s.pkl' % (n, sig)), 'rb'))):
        c = 1200 * np.log2(m['f1'] / 440) - 100 * (m['key'] - 69); q['cents'] = float(c) if abs(c) < 90 else 0.
    H = [q for q in N if q['held']]
    return lambda p, **k: fit.score(I, H, p, tag='_ship', **k), fit.summary


if __name__ == '__main__':
    for n in [a for a in sys.argv[1:] if a[0] != '-']:
        a = next((p for p in (os.path.join(lab.LAB, q + n + '.json') for q in ('fit_', 'skin_')) if os.path.exists(p)), None); o = os.path.join(FIT, n + '.json')
        sc, say = held(n); was = sc(json.load(open(o))['prof']) if os.path.exists(o) else sc(None, probe='probe_before') if fit.INST.get(n, {}).get('was') else None
        if '--what' in sys.argv: print('%-11s %s' % (n, say(was)), '| as it was: ' + say(sc(None, probe='probe_before')) if fit.INST.get(n, {}).get('was') else ''); continue
        if not a: print(n, 'no fit'); continue
        j = json.load(open(a)); now = sc(j['prof']); ok = was is None or mid(now) < mid(was) - .02
        print('%-11s %s -> %.2f %s' % (n, was and '%.2f' % mid(was), mid(now), 'kept' if ok else 'NOT kept'), flush=True)
        if ok: j['after'] = say(now); json.dump(j, open(o, 'w'))
