"""PLUCK LAB: a fit judged and kept. python ship.py NAME ...: build/lab/fit_NAME.json goes to tools/pluck/fitted if its held-out
notes come nearer the recordings than what tools/pluck/fitted has, or (first time) than the model as it was."""
import sys, os, json, re, lab
FIT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fitted'); os.makedirs(FIT, exist_ok=True)
num = lambda s: float(re.match(r'E ([\d.]+)', s).group(1))
for n in sys.argv[1:]:
    a = next((p for p in (os.path.join(lab.LAB, q + n + '.json') for q in ('fit_', 'skin_')) if os.path.exists(p)), None)
    if not a: print(n, 'no fit'); continue
    j = json.load(open(a)); o = os.path.join(FIT, n + '.json'); was = json.load(open(o))['after'] if os.path.exists(o) else j.get('before')
    ok = was is None or num(j['after']) < num(was); print('%-11s %s -> %s %s' % (n, was and num(was), num(j['after']), 'kept' if ok else 'NOT kept'))
    if ok: json.dump(j, open(o, 'w'))
