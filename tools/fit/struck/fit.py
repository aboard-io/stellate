"""One struck or plucked instrument fitted to its recordings, unattended (docs/STRUCK.md).

    python3 fit.py <instrument> [--seconds 600] [--jobs 6] [--from fitted/<instrument>.json] [--out DIR]

1. The recordings are cut into notes; every fifth key is held out and never fitted.
2. Each note's modes are measured (modes.py). Those that keep their place from key to key are the instrument's: a line of
   pitch and a line of decay each. Those lines are not searched.
3. The rest (the blow, each mode's reach, the knock, the tube, the pickup) is moved by damped least squares until the
   model's notes, rendered by the engine's own code, match the recordings in third octaves over time (hear.py).
4. The held-out keys judge it. fitted/<instrument>.json holds the values and the scores; tables.py writes them into
   src/stellate88/StruckKeysTables.inc."""
import argparse, json, os, sys, time, hashlib
import multiprocessing as mp
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import recordings, modes, strings, model, hear
from instruments import INSTRUMENTS
HERE = os.path.dirname(os.path.abspath(__file__))
NK = model.NK


def _measure(a):
    row, lo, hi, drop, seconds = a
    p = os.path.join(recordings.CACHE, 'modes-' + hashlib.sha1(json.dumps([row, lo, hi, drop, seconds, 4]).encode()).hexdigest()[:16] + '.json')
    if os.path.exists(p):
        return json.load(open(p))
    x = recordings.note(row, seconds)
    try:
        m = modes.bar_modes(x, lo, hi, drop)
    except Exception as e:
        m = []
    json.dump(m, open(p, 'w'))
    return m


def _string(a):
    row, seconds = a
    p = os.path.join(recordings.CACHE, 'string-' + hashlib.sha1(json.dumps([row, seconds, 2]).encode()).hexdigest()[:16] + '.json')
    if os.path.exists(p):
        return json.load(open(p))
    try:
        m = strings.partials(recordings.note(row, seconds), model.hz(row['key']))
    except Exception:
        m = (0, 0, [])
    json.dump(m, open(p, 'w'))
    return m


def _rings(a):
    """How long each known mode of a note rings, read off its own band's level: (mode, 60 dB decay, how far it fell)."""
    row, fs, seconds = a
    p = os.path.join(recordings.CACHE, 'rings-' + hashlib.sha1(json.dumps([row, fs, seconds, 2]).encode()).hexdigest()[:16] + '.json')
    if os.path.exists(p):
        return json.load(open(p))
    x, SR, N, out = recordings.note(row, seconds), 48000, 1 << 18, []
    w = x[240:240 + SR // 2]
    X, b = np.abs(np.fft.rfft(w * np.hanning(len(w)), N)), SR / N
    for m, f in enumerate(fs):
        if f > 18000: continue
        lo, hi = int(f * .98 / b), int(f * 1.02 / b) + 1
        k = lo + int(np.argmax(X[lo:hi]))
        if X[k] < 8 * np.median(X[int(f * .8 / b):int(f * 1.25 / b)]): continue
        d = modes.envelope_decay(x, k * b, max(12, min(60, .03 * f)), lo=.02)
        if d and .3 < d['t60'] < 59 and d['seconds'] * 60 / d['t60'] > 6:
            out.append((m, d['t60'], d['seconds'] * 60 / d['t60']))
    json.dump(out, open(p, 'w'))
    return out


def string_lines(S, rows, M, lo, hi, log):
    """Stiffness and loss straight from the recordings, before anything is searched."""
    ok = [(r['key'], np.log(max(1e-7, B))) for r, (B, f, ps) in zip(rows, M) if len(ps) >= 6 and B > 2e-6]
    if len(ok) >= 6:
        S.line['STIFF'] = np.exp(onto([k for k, _ in ok], [b for _, b in ok], np.ones(len(ok)), lo, hi, .6))
    at = np.linspace(lo, hi, NK)
    for i, k in enumerate(at):
        ps = [(f, t) for r, (B, f1, q) in zip(rows, M) if abs(r['key'] - k) <= (hi - lo) / 9 for _, f, te, t, lev in q]
        if len(ps) >= 8:
            c = strings.law(ps)
            for j in range(3): S.line[f'LOSS{j}'][i] = c[j]
        elif i:
            for j in range(3): S.line[f'LOSS{j}'][i] = S.line[f'LOSS{j}'][i - 1]
    for n in ('STIFF', 'LOSS0', 'LOSS1', 'LOSS2'): log(f"  measured {n}: {' '.join(f'{v:.3g}' for v in S.line[n])}")


def measure(pool, rows, D):
    f = [model.hz(r['key']) for r in rows]
    return pool.map(_measure, [(r, D.get('fmin', .5) * h, min(18000, D.get('fmax', 40) * h), D.get('drop', 55), D.get('seconds', 5.0)) for r, h in zip(rows, f)], chunksize=1)


def tracks(rows, M, D, want):
    """The modes that hold their place over the keys, as quadratics of log ratio, the most heard first."""
    pts = []
    for i, (r, ms) in enumerate(zip(rows, M)):
        for m in ms:
            pts.append((r['key'], np.log(m['f'] / model.hz(r['key'])), m['db'], np.log(m['t60']), i))
    P = np.array(pts)
    av = D.get('avoid')
    if av:  # (what crowds the lowest mode is its tube, and the bar rocking on its cords: not modes of the bar)
        r = np.exp(P[:, 1])
        P = P[(np.abs(P[:, 1]) < .012) | (r < av[0]) | (r > av[1])]
    if D['shape'] in ('TINE', 'REED'):  # (whole multiples are the pickup's doing)
        r = np.exp(P[:, 1])
        P = P[(np.abs(P[:, 1]) < .02) | (np.abs(r - np.round(r)) > .035)]
    lo, hi = min(r['key'] for r in rows), max(r['key'] for r in rows)
    u = (P[:, 0] - lo) / max(1, hi - lo) * 2 - 1
    free = np.ones(len(P), bool)
    out = []
    rng = np.random.default_rng(1)
    first = [np.array([np.log(x), 0, 0]) if np.isscalar(x) else np.array([np.log(x[1]), np.log(x[2] / x[0]) / 2, np.log(x[0] * x[2] / x[1] ** 2) / 2]) for x in D.get('expect', [1.0])]
    wt = np.clip((P[:, 2] + 55) / 40, .05, 1.3)
    while len(out) < want:
        best = None
        if len(out) < len(first):
            trials, tol = [first[len(out)]], (D.get('near', .10) if len(out) else .03)
        elif D.get('only'):
            break
        else:
            tol = .012
            idx = np.flatnonzero(free)
            if len(idx) < 6:
                break
            trials = []
            for _ in range(4000):
                a = rng.choice(idx, p=wt[idx] / wt[idx].sum())
                near = idx[(np.abs(P[idx, 1] - P[a, 1]) < .5) & (np.abs(u[idx] - u[a]) > .15)]
                if len(near) < 3:
                    continue
                b, c = rng.choice(near, 2)
                V = np.array([[1, u[k], u[k] ** 2] for k in (a, b, c)])
                if abs(np.linalg.det(V)) < 1e-3:
                    trials.append(np.array([P[a, 1], 0, 0]))
                    continue
                q = np.linalg.solve(V, P[[a, b, c], 1])
                if abs(q[1]) < D.get('slant', .22) and abs(q[2]) < .12:
                    trials.append(q)
        for q in trials:
            r = np.abs(P[:, 1] - (q[0] + q[1] * u + q[2] * u * u))
            ok = free & (r < tol)
            s = 0
            if ok.any():
                notes = {}
                for k in np.flatnonzero(ok):
                    notes[P[k, 4]] = max(notes.get(P[k, 4], 0), wt[k] * (1 - .5 * r[k] / tol))
                s = sum(notes.values())
            if best is None or s > best[0]:
                best = (s, q, ok)
        s, q, ok = best
        if len(out) >= len(first) and s < D.get('least', .16) * len(rows):
            break
        for _ in range(4):
            if ok.sum() < 4:
                break
            deg = 2 if np.ptp(u[ok]) > .8 and ok.sum() > 6 else 0
            sig = .5
            q = np.zeros(3)
            c = np.polyfit(u[ok], P[ok, 1], deg, w=np.sqrt(wt[ok]))[::-1]
            q[:len(c)] = c
            r = np.abs(P[:, 1] - (q[0] + q[1] * u + q[2] * u * u))
            ok = free & (r < max(tol * .7, .008))
        if len(out) < len(first) and ok.sum() < 6:
            q = first[len(out)]
        keys = P[ok, 0]
        out.append(dict(q=q, keys=keys, t=P[ok, 3], db=P[ok, 2], score=float(s), span=(float(keys.min()), float(keys.max())) if ok.sum() >= 3 else (lo, hi), n=len(set(P[ok, 4]))))
        r = np.abs(P[:, 1] - (q[0] + q[1] * u + q[2] * u * u))
        free &= r >= .02
    return out, lo, hi


def onto(keys, y, w, lo, hi, smooth=.3, prior=None):
    """A line of NK knots through scattered points, robustly."""
    x = np.clip((np.asarray(keys, float) - lo) / max(1, hi - lo) * (NK - 1), 0, NK - 1)
    i = np.minimum(NK - 2, x.astype(int))
    f = x - i
    A = np.zeros((len(x), NK))
    A[np.arange(len(x)), i] = 1 - f
    A[np.arange(len(x)), i + 1] = f
    D2 = np.diff(np.eye(NK), 2, axis=0) * smooth * np.sqrt(len(x) / NK + 1)
    D1 = np.diff(np.eye(NK), 1, axis=0) * .05 * smooth * np.sqrt(len(x) / NK + 1)
    y, w = np.asarray(y, float), np.asarray(w, float).copy()
    w0 = w.copy()
    for _ in range(8):
        W = np.sqrt(w)[:, None]
        k = np.linalg.lstsq(np.vstack([A * W, D2, D1]), np.concatenate([y * W[:, 0], np.zeros(len(D2) + len(D1))]), rcond=None)[0]
        r = np.abs(A @ k - y)
        s = np.median(r) * 1.5 + 1e-6
        w2 = 1 / (1 + (r / (2 * s)) ** 2)
        w = w0 * w2
    return k


def basis(kind):
    x = np.linspace(-1, 1, NK)
    if kind == 'const': return np.ones((1, NK))
    if kind == 'slope': return np.array([np.ones(NK), x])
    if kind == 'curve': return np.array([np.ones(NK), x, x * x - .4])
    return np.eye(NK)


class Params:
    """The searched values: each a combination of knots, on a log scale where it says so, with a rail and a pull home."""
    def __init__(self, spec, D):
        self.p, self.spec0 = [], spec
        x0, s, lo, hi = [], [], [], []
        for name, o in D['search'].items():
            B = basis(o.get('over', 'const'))
            v = spec.line[name]
            y = np.log(np.maximum(v, 1e-6)) if o.get('log') else v
            c = np.linalg.lstsq(B.T, y, rcond=None)[0]
            for j in range(len(B)):
                self.p.append(('line', name, B[j], o.get('log', False), o['rail']))
                x0.append(c[j]); s.append(o.get('pull', .7 if o.get('log') else (o['rail'][1] - o['rail'][0]) / 4))
        for m in range(spec.modes):
            for k in range(NK):
                self.p.append(('gain', m, np.eye(NK)[k], False, (-90, 45)))
                x0.append(spec.gain[m][k]); s.append(D.get('gainpull', 14))
            if m < D.get('freet60', 0):
                for k in range(NK):
                    self.p.append(('t60', m, np.eye(NK)[k], True, (.003, 60)))
                    x0.append(np.log(spec.t60[m][k])); s.append(.25)
        self.blows = [b for b in D.get('blows', []) if b in D['velocity']]
        for b in self.blows:  # (how hard 'pp' was, on our scale: nobody wrote it down)
            self.p.append(('vel', b, None, False, (.03, .97)))
            x0.append(D['velocity'][b]); s.append(.12)
        if D.get('board'):
            for k in range(model.NBOARD):
                self.p.append(('board', k, None, False, (-40, 30)))
                x0.append(spec.board[k]); s.append(8)
        self.x0, self.s = np.array(x0), np.array(s)

    def spec(self, x):
        S = self.spec0.copy()
        done = set()
        acc = {}
        S.vel = {}
        for (kind, name, b, log, rail), v in zip(self.p, x):
            if kind == 'vel':
                S.vel[name] = float(np.clip(v, *rail))
                continue
            if kind == 'board':
                S.board[name] = np.clip(v, *rail)
                continue
            key = (kind, name)
            if key not in acc:
                acc[key] = [np.zeros(NK), log, rail]
            acc[key][0] = acc[key][0] + b * v
        for (kind, name), (y, log, rail) in acc.items():
            y = np.exp(np.clip(y, -14, 14)) if log else y
            y = np.clip(y, *rail)
            if kind == 'line': S.line[name] = y
            elif kind == 'gain': S.gain[name] = y
            else: S.t60[name] = y
        return S

    def reaches(self, i, keys, lo, hi, layers):
        """Which keys a value touches."""
        kind, name, b, _, _ = self.p[i]
        if kind == 'vel':
            return np.array([l == name for l in layers])
        if b is None:
            return np.ones(len(keys), bool)
        x = np.clip((np.asarray(keys, float) - lo) / max(1, hi - lo) * (NK - 1), 0, NK - 1)
        nz = np.flatnonzero(b)
        return (x > nz.min() - 1) & (x < nz.max() + 1)


_T = None


def _cells(a):
    flat, key, vel, secs, seed, held = a
    return hear.cells(model.note(flat, key, vel, secs, held, seed=seed))


SOFT, MOST = (.1, .55), (38, 21)


def _drops(a):
    """How far the ring falls from the hardest blow to a soft and a middling one, over what an instrument falls: dB.

    A recording says little here (a soft note is under its own noise, or was made as loud as the rest), and without it
    a fit may leave a soft note nearly silent under its knock."""
    flat, key = a
    l = [10 * np.log10(np.mean(model.note(flat, key, v, .1, 99)[600:] ** 2) + 1e-22) for v in (1.,) + SOFT]
    return np.array([max(0., l[0] - q - m) for q, m in zip(l[1:], MOST)])


def _target(a):
    row, seconds, depth = a
    x = recordings.note(row, seconds)
    t = hear.target(x, depth)
    t['secs'] = min(seconds, len(x) / 48000 + .02)
    return t


class Judge:
    def __init__(self, pool, rows, D):
        self.pool, self.rows, self.D = pool, rows, D
        self.T = pool.map(_target, [(r, D.get('hear', 2.9), D.get('depth', 60)) for r in rows], chunksize=2)
        self.group = [r['layer'] if D.get('levels', 'played') == 'layer' else (i if D.get('levels') == 'each' else 0) for i, r in enumerate(rows)]

    def render(self, spec, which):
        flat, vel = spec.flat(), getattr(spec, 'vel', {})
        return self.pool.map(_cells, [(flat, self.rows[i]['key'], vel.get(self.rows[i]['layer'], self.rows[i]['vel']), self.T[i]['secs'], 1, self.T[i]['secs'] + 1) for i in which],
                             chunksize=max(1, len(which) // 24))

    def gains(self, cells, which):
        """The recordings' unknown gain: one for all that were recorded at one setting."""
        g = {}
        for k in set(self.group[i] for i in which):
            v, w = [], []
            for c, i in zip(cells, which):
                if self.group[i] != k: continue
                a = 10 * np.log10(np.nansum(10 ** (self.T[i]['L'] / 10)[:6]) + 1e-22)
                n = min(6, c.shape[0])
                ok = ~np.isnan(self.T[i]['L'][:6])
                b = 10 * np.log10(np.nansum((10 ** (c[:6] / 10))[ok]) + 1e-22)
                v.append(a - b)
            g[k] = float(np.median(v)) if v else 0.0
        return g

    def residual(self, cells, which, gain):
        R = []
        for c, i in zip(cells, which):
            g = gain[self.group[i]]
            d, w = hear.differ(self.T[i], c, g)
            n = np.sum(w)
            R.append((np.sqrt(w / n) * d).ravel())
        return R

    def scores(self, spec, which):
        c = self.render(spec, which)
        g = self.gains(c, which)
        return [float(np.sqrt(np.sum(r * r))) for r in self.residual(c, which, g)], g


def fit(pool, judge, P, x, which, lo, hi, seconds, log, steps=99):
    keys = np.array([judge.rows[i]['key'] for i in which])
    t0 = time.time()
    n = len(P.p)
    ref = P.x0.copy()
    cell = lambda x: judge.render(P.spec(x), which)
    struck = P.spec0.line['PLUCK'][0] < .5
    at = [int(round(lo + (hi - lo) * q)) for q in (.05, .35, .65, .95)] if struck else []
    much = .5 * np.sqrt(len(which) / 4)
    falls = lambda xs: [much * np.concatenate(q) if q else np.zeros(0) for q in (lambda o: [o[i * len(at):(i + 1) * len(at)] for i in range(len(xs))])(pool.map(_drops, [(P.spec(y).flat(), k) for y in xs for k in at], chunksize=2))]
    c = cell(x)
    g = judge.gains(c, which)
    smooth = []
    for i in range(n - 2):  # neighbours on a mode's line
        a, b, d = P.p[i], P.p[i + 1], P.p[i + 2]
        if a[0] in ('gain', 't60') and a[:2] == b[:2] == d[:2]:
            r = np.zeros(n); r[[i, i + 1, i + 2]] = [1, -2, 1]
            smooth.append(r * (1 / 9. if a[0] == 'gain' else 1 / .5))
        if a[0] == b[0] == d[0] == 'board':
            r = np.zeros(n); r[[i, i + 1, i + 2]] = [1, -2, 1]
            smooth.append(r / 7.)
    smooth = np.array(smooth) if smooth else np.zeros((0, n))
    reg = np.sqrt(len(which)) * judge.D.get('stiff', 1.0) / np.sqrt(max(1, n))

    def cost(R, x):
        rr = np.concatenate(R)
        hub = 6.0
        w = 1.0
        return float(np.sum(rr * rr) + reg ** 2 * (np.sum(((x - ref) / P.s) ** 2) + np.sum((smooth @ x) ** 2)))
    R = judge.residual(c, which, g) + falls([x])
    J0 = cost(R, x)
    lam = .3
    it = 0
    jobs_all = [(i, np.flatnonzero(P.reaches(i, keys, lo, hi, [judge.rows[k]['layer'] for k in which]))) for i in range(n)]
    stale = 0
    while time.time() - t0 < seconds and it < steps:
        step = np.array([.6 if P.p[i][0] in ('gain', 'board') else (.06 if P.p[i][3] else .06 * P.s[i]) for i in range(n)])
        args, where = [], []
        for i, ks in jobs_all:
            y = x.copy(); y[i] += step[i]
            sp = P.spec(y); f = sp.flat()
            for k in ks:
                r = judge.rows[which[k]]
                args.append((f, r['key'], sp.vel.get(r['layer'], r['vel']), judge.T[which[k]]['secs'], 1, 99)); where.append((i, k))
        res = pool.map(_cells, args, chunksize=max(4, len(args) // 200))
        off = np.concatenate([[0], np.cumsum([len(r) for r in R])])
        JT = np.zeros((off[-1], n))
        for (i, k), cc in zip(where, res):
            r = judge.residual([cc], [which[k]], g)[0]
            JT[off[k]:off[k + 1], i] = (r - R[k]) / step[i]
        lines = [i for i in range(n) if P.p[i][0] == 'line'] if at else []
        for i, q in zip(lines, falls([x + step * (np.arange(n) == i) for i in lines])):
            JT[off[-2]:off[-1], i] = (q - R[-1]) / step[i]
        rr = np.concatenate(R)
        s2 = np.median(np.abs(rr[np.abs(rr) > 1e-9])) * 3 + 1e-9
        A = JT.T @ JT + reg ** 2 * (np.diag(1 / P.s ** 2) + smooth.T @ smooth)
        b = JT.T @ rr + reg ** 2 * ((x - ref) / P.s ** 2 + smooth.T @ (smooth @ x))
        better = False
        for _ in range(6):
            dx = -np.linalg.solve(A + lam * np.diag(np.diag(A) + 1e-3 / P.s ** 2), b)
            dx = np.clip(dx, -1.2 * P.s, 1.2 * P.s)
            y = x + dx
            c2 = cell(y); g2 = judge.gains(c2, which); R2 = judge.residual(c2, which, g2) + falls([y]); J2 = cost(R2, y)
            if J2 < J0:
                gainj = (J0 - J2) / J0
                x, c, g, R, J0 = y, c2, g2, R2, J2
                lam = max(1e-3, lam / 3); better = True
                break
            lam *= 4
        it += 1
        log(f'  step {it}: {np.mean([np.sqrt(np.sum(r * r)) for r in R[:len(which)]]):.3f} dB, cost {J0:.1f}, damping {lam:.3g}, {time.time() - t0:.0f} s')
        if not better or gainj < .003:
            stale += 1
            if stale >= 2 or not better: break
        else:
            stale = 0
    fit.cost = J0
    return x


def held(rows, every=5):
    keys = sorted(set(r['key'] for r in rows))
    if len(keys) < 6: return set()  # (too few to spare one: nothing is held out, and nothing is proved)
    out = set(keys[i] for i in range(every // 2, len(keys), every))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('instrument')
    ap.add_argument('--seconds', type=float, default=600)
    ap.add_argument('--jobs', type=int, default=6)
    ap.add_argument('--start')
    ap.add_argument('--tracks', action='store_true')
    ap.add_argument('--tag', default='')
    a = ap.parse_args()
    D = INSTRUMENTS[a.instrument]
    log = lambda s: print(s, flush=True)
    model.lib()
    rows = []
    for name in D['recordings']:
        rows += recordings.rows(name)
    if 'use' in D:
        rows = [r for r in rows if D['use'](r)]
    D['velocity'] = {r['layer']: r['vel'] for r in rows}
    if a.start: D['velocity'].update(json.load(open(a.start)).get('vel', {}))
    pool = mp.get_context('fork').Pool(a.jobs)
    out = held(rows)
    IN = [i for i, r in enumerate(rows) if r['key'] not in out]
    OUT = [i for i, r in enumerate(rows) if r['key'] in out] or IN
    log(f"{a.instrument}: {len(rows)} notes, {len(IN)} fitted, {len(OUT)} held out (keys {sorted(out)})")
    lo, hi = min(r['key'] for r in rows), max(r['key'] for r in rows)
    if a.start:
        S = model.Spec.load(json.load(open(a.start))['spec'])
        if 'patch' in D: D['patch'](S)
    else:
        S = model.Spec(D['shape'], lo, hi, 0)
        for k, v in D.get('begin', {}).items():
            S.line[k][:] = v if np.isscalar(v) else np.interp(np.linspace(0, 1, NK), np.linspace(0, 1, len(v)), v)
        if D.get('given'):
            pass
        elif D['shape'] == 'STRING':
            fitrows = [rows[i] for i in IN]
            string_lines(S, fitrows, pool.map(_string, [(r, D.get('seconds', 5.0)) for r in fitrows], chunksize=1), lo, hi, log)
        else:
            fitrows = [rows[i] for i in IN]
            M = measure(pool, fitrows, D)
            tr, _, _ = tracks(fitrows, M, D, D.get('modes', 12))
            u = np.linspace(-1, 1, NK)
            tune = tr[0]
            S.modes = len(tr)
            # (narrow bands cut a pair of close modes, or a long ring, short: what rings is measured again, whole)
            U = [(r['key'] - lo) / max(1, hi - lo) * 2 - 1 for r in fitrows]
            long = pool.map(_rings, [(r, [float(model.hz(r['key']) * np.exp(t['q'] @ np.array([1, v, v * v]))) for t in tr], D.get('seconds', 5.0)) for r, v in zip(fitrows, U)], chunksize=1)
            for m, t in enumerate(tr):
                o = [(r['key'], np.log(q[1]), min(3, q[2] / 15)) for r, l in zip(fitrows, long) for q in l if q[0] == m]
                have = {k for k, _, _ in o}
                rest = [(k, v, .5) for k, v in zip(t['keys'], t['t']) if k not in have]
                t['ring'] = o + rest if len(o) >= 3 else [(k, v, 1.) for k, v in zip(t['keys'], t['t'])]
            q0 = tr[0]['q']
            S.line['TUNE'][:] = 0
            for m, t in enumerate(tr):
                q = t['q'] - (q0 if m else 0)
                S.ratio[m] = np.exp(q[0] + q[1] * u + q[2] * u * u)
                if m == 0:
                    S.line['TUNE'] = 0 * u  # (the player's keys are in tune; the recorded bars' few cents are not the model's)
                    S.ratio[0] = 1
                if len(t['keys']) >= 3:
                    S.t60[m] = np.exp(onto([q[0] for q in t['ring']], [q[1] for q in t['ring']], [q[2] for q in t['ring']], lo, hi, .6))
                    S.gain[m] = np.clip(onto(t['keys'], t['db'], np.clip((t['db'] + 55) / 30, .1, 1), lo, hi, .3) - 2, -50, float(np.max(t['db'])))
                    x = (np.linspace(lo, hi, NK) < t['span'][0] - 9) | (np.linspace(lo, hi, NK) > t['span'][1] + 9)
                    S.gain[m][x] = -60
                else:
                    S.gain[m] = D.get('unheard', -40)
                    S.t60[m] = np.interp(np.linspace(0, 1, NK), [0, 1], D.get('t60', {}).get(m, (.4, .05)))
                log(f"  mode {m}: ratio {' '.join(f'{v:.3f}' for v in S.ratio[m])}  t60 {' '.join(f'{v:.2f}' for v in S.t60[m])}  dB {' '.join(f'{v:.0f}' for v in S.gain[m])}  in {t['n']} notes")
    if a.tracks and True:
        return
    if 'after' in D and not a.start: D['after'](S)
    J = Judge(pool, rows, D)
    P = Params(S, D)
    x = P.x0.copy()
    s0, g0 = J.scores(P.spec(x), list(range(len(rows))))
    log(f'  before: fitted {np.mean([s0[i] for i in IN]):.2f} dB, held out {np.mean([s0[i] for i in OUT]):.2f} dB; {len(P.p)} values')
    FIT = IN if len(IN) <= 72 else [IN[int(i)] for i in np.linspace(0, len(IN) - 1, 72)]  # (enough of them; every one is scored after)
    tries = []
    for st in ([{}] if a.start else [{}] + D.get('starts', [])):  # (the blow has more than one valley: a few steps down each)
        S1 = S.copy()
        for k, v in st.items():
            if k == 'HUSH':  # (the upper modes that much weaker than measured: the bend is to make them)
                S1.gain[2:7] -= v
                continue
            S1.line[k][:] = v if np.isscalar(v) else np.interp(np.linspace(0, 1, NK), np.linspace(0, 1, len(v)), v)
        P = Params(S1, D)
        y = fit(pool, J, P, P.x0.copy(), FIT, lo, hi, a.seconds, lambda s: None, 99 if a.start else 5)
        log(f'  from {st}: cost {fit.cost:.0f}')
        tries.append((fit.cost, P, y))
    _, P, x = min(tries, key=lambda t: t[0])
    x = fit(pool, J, P, x, FIT, lo, hi, a.seconds, log)
    S = P.spec(x)
    s1, g1 = J.scores(S, list(range(len(rows))))
    res = dict(instrument=a.instrument, fitted=float(np.mean([s1[i] for i in IN])), held_out=float(np.mean([s1[i] for i in OUT])),
               start_held_out=float(np.mean([s0[i] for i in OUT])), held_keys=sorted(out), gain=[g1[k] for k in g1], vel=S.vel, spec=S.json())
    log(f"  after: fitted {res['fitted']:.2f} dB, held out {res['held_out']:.2f} dB")
    log(f'  blows: {S.vel}')
    if S.line['PLUCK'][0] < .5: log('  a soft and a middling blow fall further than they should by, dB: ' + '; '.join(f'{k}: ' + ' '.join('%.0f' % q for q in _drops((S.flat(), k))) for k in np.linspace(S.lo, S.hi, 6).round().astype(int)))
    lay = {}
    for i in OUT: lay.setdefault(rows[i]['layer'], []).append(s1[i])
    log('  held out by dynamic: ' + ', '.join(f'{k} {np.mean(v):.2f}' for k, v in sorted(lay.items())))
    for k in S.line:
        if k in D['search']: log(f"  {k}: {' '.join(f'{v:.3g}' for v in S.line[k])}")
    os.makedirs(os.path.join(HERE, 'fitted'), exist_ok=True)
    json.dump(res, open(os.path.join(HERE, 'fitted', a.instrument + a.tag + '.json'), 'w'), indent=1)


if __name__ == '__main__':
    main()
