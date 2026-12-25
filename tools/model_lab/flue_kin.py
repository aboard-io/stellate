"""The voices of the flutes that were never recorded (Flue.cpp, KIN and KIN_RAD): a search for the jet, the edge and the
radiation that give each the harmonics asked for below, soft, middling and loud, with the pitch steady from soft to loud.
  python3 tools/model_lab/flue_kin.py NAME [rounds]     (built: cmake --build build/engine --target s88playfit)
WANT: harmonics 2 up, in dB against the first, at velocity 80, by key. Where they come from: the quena's at A4 are read off a
measured spectrum (Diaz and Mendes, DAFx-15, fig. 6: -10, -22, -30, -40). The others are shaped by what players write of them
(the ney's strong octave and twelfth over a thin first register; the kaval's hollow voice, the odd ones forward) and held to
what a recorded alto flute does: they are guesses, not measurements."""
import json, os, subprocess, sys, tempfile
import numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); SR = 48000
WANT = {
    'Ney': dict(lo=57, hi=93, keys={57: (3, 0, -10, -17, -24), 64: (0, -4, -14, -22, -28), 69: (-4, -8, -19, -26, -32), 76: (-9, -13, -25, -32, -38), 81: (-12, -17, -30, -37, -43)}),
    'Kaval': dict(lo=60, hi=96, keys={62: (-7, 1, -14, -9, -22), 69: (-9, -4, -18, -16, -27), 74: (-12, -9, -23, -22, -33), 81: (-16, -14, -28, -30, -40), 86: (-19, -18, -34, -36, -45)}),
    'Quena': dict(lo=67, hi=100, keys={67: (-8, -20, -27, -37, -42), 71: (-9, -20, -28, -38, -43), 76: (-9, -18, -27, -36, -42), 81: (-11, -19, -30, -39, -45), 88: (-14, -23, -36, -45, -50)})}
SOFT, LOUD = np.array([-5, -7, -9, -10, -11]), np.array([2, 4, 6, 7, 8])
WEIGH = np.array([1, .9, .6, .4, .25])
# name, low, high, step at first; each a line over the range
P = [('off', .02, 1.4, .15), ('jg', 1.5, 9, .8), ('tj', .03, .25, .03), ('fj', 1.2, 4, .3), ('kv', .1, 1.4, .15), ('mixe', 0, .9, .1), ('fc', .4, 1.8, .2)]
START = dict(off=(.6, .3), jg=(5, 4.5), tj=(.08, .14), fj=(1.8, 2), kv=(.8, .8), mixe=(.4, .4), fc=(.8, .7))
E = [('ls', -8, 6, 2), ('p1f', 500, 1500, 120), ('p1', -9, 9, 2), ('p2f', 1500, 4000, 250), ('p2', -9, 9, 2), ('hs', -12, 4, 2)] # the radiation: a shelf at 420, two peaks, a shelf at 5500


def bands(e): return [(1, 420, e[0], .7), (0, e[1], e[2], .9), (0, e[3], e[4], 1.1), (2, 5500, e[5], .7)]


def gain(b, f): # dB of one band (Radiation.h design)
    t, hz, db, q = b; A = 10 ** (db / 40); w = 2 * np.pi * hz / SR; c = np.cos(w); a = np.sin(w) / (2 * q); r = 2 * A ** .5 * a
    if t == 0: n, d = (1 + a * A, -2 * c, 1 - a * A), (1 + a / A, -2 * c, 1 - a / A)
    else:
        s = 1 if t == 1 else -1
        n = (A * ((A + 1) - s * (A - 1) * c + r), s * 2 * A * ((A - 1) - s * (A + 1) * c), A * ((A + 1) - s * (A - 1) * c - r))
        d = ((A + 1) + s * (A - 1) * c + r, -s * 2 * ((A - 1) + s * (A + 1) * c), (A + 1) + s * (A - 1) * c - r)
    z = np.exp(-2j * np.pi * np.asarray(f) / SR); return 20 * np.log10(np.abs((n[0] + n[1] * z + n[2] * z * z) / (d[0] + d[1] * z + d[2] * z * z)))


def renders(jobs, threads=4):
    with tempfile.TemporaryDirectory() as d:
        J = [dict(j, out='%s/%d.wav' % (d, i)) for i, j in enumerate(jobs)]; json.dump(dict(sr=SR, jobs=J), open(d + '/j.json', 'w'))
        subprocess.run([ROOT + '/build/engine/s88playfit', d + '/j.json', str(threads)], check=True, stdout=subprocess.DEVNULL)
        return [np.frombuffer(open(j['out'], 'rb').read()[44:], '<f4').astype(float) for j in J]


def heard(x, key): # the harmonics (dB), cents off, level, the time to within 3 dB of the steady note
    f = 440 * 2 ** ((key - 69) / 12); s = x[int(.5 * SR):int(.95 * SR)]; N = 1 << 17; X = np.abs(np.fft.rfft(s * np.blackman(len(s)), N)); fr = SR / N
    k = lambda h, w: slice(int(h * f * 2 ** (-w / 12) / fr), int(h * f * 2 ** (w / 12) / fr) + 2)
    j = k(1, .7); i = j.start + X[j].argmax(); f1 = i * fr; hh = np.array([X[int(h * f1 / fr * .997):int(h * f1 / fr * 1.003) + 2].max() for h in range(1, 7)])
    e = np.sqrt(np.convolve(x * x, np.ones(480) / 480, 'same'))[::48]; on = np.argmax(e > .7 * np.median(e[500:950])) / 1000 - .05
    return 20 * np.log10(hh + 1e-9), 1200 * np.log2(max(f1, 1) / f), 10 * np.log10((s * s).mean() + 1e-12), on


def score(vs, W, patch, show=False):
    jobs, keys, nP = [], list(W['keys']), len(P)
    for v in vs:
        for key in keys:
            x = (key - W['lo']) / (W['hi'] - W['lo']); st = {p[0]: float(v[2 * i] + (v[2 * i + 1] - v[2 * i]) * x) for i, p in enumerate(P)}
            st.update(nj=0, nd=0, bore=.002, radoff=1)
            for vel in (36, 80, 120): jobs.append(dict(patch=patch['p'], mono=0, secs=1.05, notes=[[.05, key, vel, 1.0]], set=st))
    X = iter(renders(jobs)); out = []
    for v in vs:
        c = 0; B = bands(v[2 * nP:])
        for key in keys:
            hz = 440 * 2 ** ((key - 69) / 12) * np.arange(1, 7); eq = sum(gain(b, hz) for b in B); cents = []
            for vel, more in ((36, SOFT), (80, 0), (120, LOUD)):
                h, ct, lev, on = heard(next(X), key); h = h + eq; h = (h - h[0])[1:]; want = np.array(W['keys'][key]) + more; cents.append(ct)
                c += (WEIGH * np.minimum(np.abs(h - want), 25) ** 2).sum() / WEIGH.sum() / 15 + (30 if lev < -65 else 0) + 40 * max(0, on - (.42 if vel == 36 else .24))
                if show: print('%3d v%3d %6.1f dB %+5.1f c %.2f s |' % (key, vel, lev, ct, on), ' '.join('%4.0f (%3.0f)' % t for t in zip(h, want)))
            c += (cents[2] - cents[0]) ** 2 * .02
        out.append(c + .02 * (np.array(v[2 * nP:])[[0, 2, 4, 5]] ** 2).sum())
    return np.array(out)


def main(name, rounds=60):
    W = WANT[name]; q = next(p['patch'] for p in json.load(open(ROOT + '/ui/presets/patches.json')) if p['name'] == name + ', model'); q = json.loads(json.dumps(q)); q['ops'][0]['posZ'] = 0
    patch = dict(p=q); rng = np.random.default_rng(5)
    lo = np.array([p[1] for p in P for _ in (0, 1)] + [e[1] for e in E], float); hi = np.array([p[2] for p in P for _ in (0, 1)] + [e[2] for e in E], float)
    sd = np.array([p[3] for p in P for _ in (0, 1)] + [e[3] for e in E], float); m = np.array([v for p in P for v in START[p[0]]] + [0, 800, 0, 2500, 0, -4], float)
    n = len(m); lam, mu = 16, 6; w = np.log(mu + .5) - np.log(np.arange(1, mu + 1)); w /= w.sum(); C = np.eye(n); s = 1.; best = (1e9, m)
    for g in range(rounds): # (an evolution strategy: the best six of sixteen, their spread learnt)
        L = np.linalg.cholesky(C + 1e-9 * np.eye(n)); Z = rng.standard_normal((lam, n)); Y = Z @ L.T; V = np.clip(m + s * sd * Y, lo, hi); c = score(V, W, patch); o = np.argsort(c)[:mu]
        if c[o[0]] < best[0]: best = (c[o[0]], V[o[0]]); s *= 1.05
        else: s *= .93
        y = (V[o] - m) / (s * sd); m = m + w @ (V[o] - m); C = .85 * C + .15 * (y.T * w) @ y; C *= n / np.trace(C)
        if g % 10 == 9: print(g + 1, 'best %.2f' % best[0], 'step %.2f' % s, flush=True)
    v = best[1]; score([v], W, patch, True)
    print(name, ', '.join('%s { %.4g, %.4g }' % (p[0], v[2 * i], v[2 * i + 1]) for i, p in enumerate(P)), '| radiation', ', '.join('{ %d, %.0f, %.1f, %.1f }' % b for b in bands(v[2 * len(P):])))


if __name__ == '__main__': main(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 60)
