"""PLUCK LAB: how even an instrument is up the keys: each key's level (loudest 200 ms) and the largest step between neighbours.
A fit takes each note's level out before it judges the note, so nothing in it holds a string to its neighbour. --fix sets each
string's level, and its slope up the string, so that the keys follow the recordings' own trend (a line bent once, through the mf
notes) where their levels are real, and a gentle fall (3 dB an octave; none for a pickup) where they were normalised. What the
body's resonances do from key to key stays. python even.py [--fix] NAMES (NAME:probe_before, the model as it was)"""
import sys, os, json, numpy as np, lab, fit
from refs import notes
W = 9600; HERE = os.path.dirname(os.path.abspath(__file__))
SPAN = dict(nylon=(40, 83), steel=(40, 88), electric=(40, 88), bass=(28, 67), picked=(28, 67), upright=(28, 67), harp=(24, 103), ukulele=(60, 84), banjo=(50, 84), sitar=(48, 84), mandolin=(55, 88), oud=(36, 72), koto=(50, 90), dulcimer=(43, 96), muted=(40, 84), harmonics=(52, 88), fretless=(28, 67), slap=(28, 67), pop=(28, 67), shamisen=(48, 84),
            pipa=(45, 88), biwa=(40, 76), guqin=(36, 72), guzheng=(38, 86), qanun=(45, 88), bouzouki=(48, 86), tres=(55, 82), cavaquinho=(62, 88), charango=(67, 92),
            saz=(50, 80), theorbo=(31, 69), cello=(36, 76), resonator=(43, 84), pedalsteel=(47, 90), tumbi=(60, 76))
REAL = ('nylon', 'steel', 'bass', 'upright', 'harp'); FLAT = ('electric', 'picked', 'muted', 'harmonics', 'fretless', 'slap', 'pop', 'pedalsteel')
WORKED = dict(mandolin=10, oud=11, koto=12, dulcimer=13, slap=17, pop=18, shamisen=19, pipa=20, biwa=21, guqin=22, guzheng=23, qanun=24, bouzouki=25, tres=26, cavaquinho=27, charango=28, saz=29, theorbo=30,
              cello=31, resonator=32, pedalsteel=33, tumbi=34)
run = lambda x: np.concatenate([[0], np.cumsum(np.asarray(x, float) ** 2)])
loud = lambda x: 10 * np.log10((run(x)[W:] - run(x)[:-W])[::480].max() / W + 1e-12)


def levels(model, K, probe='probe', prof=None, name=''):
    sp = [dict(type='GUITAR', model=model, key=int(k), vel=.63, held=1.5, secs=1.5, seed=s) for k in K for s in (7, 8)]
    if prof: p = os.path.join(lab.LAB, 'prof_%s_even.txt' % name); fit.text(prof, p); y = lab.render(sp, args=['--prof', str(model), p])
    else: y = lab.render(sp, probe)
    return np.array([loud(v) for v in y]).reshape(-1, 2).mean(1)


def recorded(n):
    I = fit.INST[n]; R = [(q['key'], loud(q['x'])) for s in I['sets'] for q in notes(s, most=400, secs=2) if abs(q['vel'] - .63) < .1]
    return np.array(R, float).T


def trend(K, k, l): # a hinge line by least absolute deviations
    c = np.quantile(k, .5); A = lambda q: np.stack([np.ones(len(q)), (q - c) / 12, np.maximum((q - c) / 12, 0)], 1); w = np.ones(len(k))
    for _ in range(30): x = np.linalg.lstsq(np.concatenate([A(k) * w[:, None], np.diag([0, .3, .6])]), np.concatenate([l * w, [0, 0, 0]]), rcond=None)[0]; w = 1 / np.sqrt(np.abs(A(k) @ x - l) + .5)
    return A(np.clip(K, k.min(), k.max())) @ x


def fix(n):
    f = os.path.join(HERE, 'fitted', n + '.json'); j = json.load(open(f)); p = dict(j['prof']); model = fit.INST[n]['model'] if n in fit.INST else WORKED[n]
    K = np.arange(SPAN[n][0], SPAN[n][1] + 1); ns = int(p['strings'][0]); op = np.array(p['open'][:ns]); g0 = np.array(p['gain'], float); g, u = g0.copy(), np.zeros(6)
    t = trend(K, *recorded(n)) if n in REAL else (0 if n in FLAT else -3.) * (K - K[0]) / 12.
    A = np.zeros((len(K), 2 * ns))
    for i, k in enumerate(K):
        if p['every'][0]:
            a = int(np.clip(np.searchsorted(op, k, 'right') - 1, 0, ns - 2)); x = np.clip((k - op[a]) / (op[a + 1] - op[a]), 0, 1); A[i, a] = 1 - x; A[i, a + 1] = x
        else:
            fr = np.where(k - op >= 0, k - op, 99); s = int(fr.argmin()) if fr.min() < 99 else int(op.argmin()); A[i, s] = 1; A[i, ns + s] = min(max(k - op[s], 0), p['frets'][0]) / 12
    L0 = L = levels(model, K, prof=dict(p, gainUp=[0] * 6), name=n); mid = None
    for _ in range(3):
        r = t - L; r = r - np.median(t - L0); w = np.ones(len(K)); x = np.zeros(2 * ns)
        for _ in range(20): x = np.linalg.lstsq(np.concatenate([A * w[:, None], np.diag([.5] * ns + [1.2] * ns)]), np.concatenate([r * w, np.zeros(2 * ns)]), rcond=None)[0]; w = 1 / np.sqrt(np.abs(A @ x - r) + 1)
        g[:ns] = np.clip(g[:ns] + x[:ns], g0[:ns] - 12, g0[:ns] + 12); u[:ns] = np.clip(u[:ns] + x[ns:], -9, 9); L = levels(model, K, prof=dict(p, gain=list(g), gainUp=list(u)), name=n)
    d = lambda L: (np.sqrt(np.mean((L - t - np.median(L - t)) ** 2)), np.abs(np.diff(L)).max())
    print('%-9s off its trend %.1f -> %.1f dB rms, largest step %.1f -> %.1f | strings' % (n, d(L0)[0], d(L)[0], d(L0)[1], d(L)[1]), ' '.join('%+.1f' % v for v in (g - g0)[:ns]), '| an octave up', ' '.join('%+.1f' % v for v in u[:ns]))
    j['even'] = dict(gain=[round(float(v), 2) for v in g], gainUp=[round(float(v), 2) for v in u]); json.dump(j, open(f, 'w'))


if __name__ == '__main__':
    A = sys.argv[1:]
    if A[0] == '--fix': [fix(n) for n in A[1:]]; sys.exit()
    for a in A:
        n, _, pr = a.partition(':'); K = np.arange(SPAN[n][0], SPAN[n][1] + 1); L = levels(fit.INST[n]['model'] if n in fit.INST else WORKED[n], K, pr or 'probe'); d = np.abs(np.diff(L))
        print(a, ' '.join('%d:%.0f' % z for z in zip(K, L)), '| steps: median %.1f, largest %.1f at %d' % (np.median(d), d.max(), K[d.argmax()]))
