"""One unattended fit for an instrument played through the whole engine (docs/FIT.md 9).

    tonefit.py INSTRUMENT [--gens 60] [--pop 14] [--apply] [--seed N]
    tonefit.py INST,INST.. --tune -26 | keep    (then build, and again until the cents are gone)

Renders the instrument's preset at the recorded notes' keys and dynamics and compares (windkit.py). What the instrument
sends to the listener by frequency (Radiation.h) is linear, so each candidate has it solved outright; only the player's
and the reed's constants (tools/fit/fitted/*.json, through FITP) are searched (CMA-ES). Every third recorded key is
fitted, the rest are held out: a fit is kept only if the held-out notes come out better and none dies. --apply writes
the constants, the radiation's bands and each key's tuning; build again to hear them.
"""
import argparse, json, pickle, subprocess, sys, time
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from scipy.optimize import least_squares
import windkit as w, wind_score as ws

FITTED = w.ROOT / 'tools/fit/fitted'
BIN = w.ROOT / 'build/engine/s88playfit'
PATCHES = w.WORK / 'patches.json'  # (every preset, written by tools/fit/patches.mjs when it is not there)
DYNS = ('pp', 'mf', 'ff')

SAX = dict(table='WIND', rad='REED_RAD', params={ # name: (low, high, a line over the keys?)
    'apex': (.35, 1.8, 1), 'gams': (.6, 1.5, 1), 'gamv': (0, 3, 0), 'dynv': (.6, 2.2, 0), 'zdyn': (.5, 2.5, 0), 'zeta': (.5, 1.8, 1), 'damp': (.4, 3, 0),
    'fc': (.5, 1.6, 1), 'hiref': (.1, .85, 0), 'reedf': (.5, 1.5, 0), 'noise': (0, 1.5, 0), 'leak': (0, 1.5, 0)})
BRS = dict(table='BRASS', rad='BRASS_RAD', params={
    'pm': (.5, 1.8, 1), 'pmv': (0, 5, 0), 'lvlv': (0, 1, 0), 'steep': (.2, 3.5, 1), 'lipq': (.5, 3, 0), 'width': (.5, 2.5, 1), 'areap': (.7, 1.8, 0),
    'close': (0, 1.2, 0), 'air': (0, 3, 0), 'leak': (0, 1.5, 0), 'hall': (0, 1, 0)})
INST = {
    'soprano': dict(SAX, row=0, low=56, hi=88), 'alto': dict(SAX, row=1, low=49, hi=81), 'tenor': dict(SAX, row=2, low=44, hi=76),
    'baritone': dict(SAX, row=3, low=37, hi=69),
    'oboe': dict(SAX, row=4, low=58, hi=90), 'englishhorn': dict(SAX, row=5, low=52, hi=84), 'bassoon': dict(SAX, row=6, low=34, hi=66), 'contrabassoon': dict(SAX, row=7, low=22, hi=54),
    'trumpet': dict(BRS, row=0, low=52, hi=84), 'flugelhorn': dict(BRS, row=1, low=52, hi=84), 'trombone': dict(BRS, row=2, low=40, hi=77), 'horn': dict(BRS, row=3, low=35, hi=77), 'tuba': dict(BRS, row=4, low=26, hi=65, params=BRS['params'] | {'lipq': (.5, 1.6, 0), 'air': (0, 1, 0), 'leak': (0, .5, 0), 'steep': (.2, 5, 1), 'edge': (0, 20, 1), 'beam': (.2, 3, 1), 'lvlv': (-1.5, 1, 0)}),  # (its recordings' hiss is the room's)
}
FLU = dict(table='FLUE', rad='FLUE_RAD', params={
    'jg': (.6, 6, 1), 'tj': (.03, .25, 1), 'xi': (0, .5, 0), 'off': (0, 1.2, 1), 'kd': (.2, 1.6, 0), 'kv': (0, 1.5, 0), 'fj': (.8, 4, 1), 'fc': (.4, 2, 1), 'mixe': (0, 1, 0),
    'nj': (0, .15, 1), 'nd': (0, .2, 1), 'uv': (0, 1.5, 0), 'lvlv': (0, 1.5, 0)})
FRE = dict(table='FREE', rad='FREE_RAD', op={'posZ': 127}, params={
    'uv': (0, 2, 0), 'lvlv': (0, 1.5, 0), 'rest': (-1.2, 1.2, 1), 'thick': (0, 1.5, 0), 'leakw': (0, .2, 0), 'size': (.4, 2.5, 1), 'grow': (.04, .5, 0), 'mass': (1, 60, 1), 'cut': (.5, 12, 0), 'hiss': (0, 1, 1)})
INST |= {
    'accordion': dict(FRE, row=0, low=28, hi=108), 'harmonica': dict(FRE, row=1, low=48, hi=101), 'harmonium': dict(FRE, row=2, low=36, hi=88), 'melodica': dict(FRE, row=3, low=53, hi=89),
    'clarinet': dict(SAX, row=8, low=50, hi=94, params={k: v for k, v in SAX['params'].items() if k != 'apex'}), 'bassclarinet': dict(SAX, row=9, low=34, hi=78, params={k: v for k, v in SAX['params'].items() if k != 'apex'}),
    'flute': dict(FLU, row=0, low=59, hi=98), 'piccolo': dict(FLU, row=1, low=74, hi=110), 'recorder': dict(FLU, row=2, low=53, hi=98), 'panpipes': dict(FLU, row=3, low=55, hi=91),
    'shakuhachi': dict(FLU, row=4, low=62, hi=89), 'ocarina': dict(FLU, row=5, low=72, hi=98), 'bottle': dict(FLU, row=6, low=38, hi=76), 'whistle': dict(FLU, row=7, low=67, hi=105),
    'bagpipe': dict(SAX, row=10, low=62, hi=86), 'shehnai': dict(SAX, row=11, low=57, hi=86),
}
org = lambda i: {n + i: v for n, v in {'jg': (.8, 6, 1), 'tj': (.03, .2, 0), 'off': (0, 1, 0), 'kd': (.2, 1.5, 0), 'kv': (0, 1.5, 0), 'fj': (.8, 4, 1), 'fc': (.3, 3, 1), 'nj': (0, .1, 0)}.items()}
INST |= {'organ8': dict(table='ORGAN', rad='ORGAN_RAD', row=0, radrow=0, low=36, hi=108, params=org('0')), 'organ4': dict(table='ORGAN', rad='ORGAN_RAD', row=0, radrow=0, low=36, hi=108, params=org('0'))}
# (the principals: the chorus of them alone, against a church organ's open diapasons)
INST |= {'principal': dict(table='ORGAN', rad='ORGAN_RAD', row=1, radrow=1, low=36, hi=108, params=org('1'), ref='churchloud', const={'only': 10}, tuned={'only': 1})}
# (the bowed strings: recordings from stringkit.py; a wooden body is lumpier than a horn, so its curve has more knots and bands)
BOW = dict(table='BOWED', rad='BOWED_RAD', bow=1, knots=30, bands=8, params={
    'beta': (.045, .2, 1), 'betav': (-.1, .6, 0), 'phi': (.1, .55, 1), 'phiv': (-.4, .8, 0), 'pacev': (-.2, .7, 0), 'lvlv': (-.3, .8, 0), 'v0': (.02, .5, 0),
    'slide': (.1, .6, 0), 'twist': (0, .5, 0), 'cut': (3, 60, 1), 'climb': (-1.2, .6, 0), 'loss': (.001, .03, 1), 'shine': (-.2, 1.4, 0), 'knee': (400, 5000, 1), 'grit': (0, .25, 0), 'hiss': (0, .15, 1)})
INST |= {n: dict(BOW, row=i, low=lo, hi=lo + span) for i, (n, lo, span) in enumerate((('violin', 55, 43), ('viola', 48, 38), ('cello', 36, 45), ('doublebass', 28, 39)))}
KNOTS = np.log2(np.geomspace(60, 14000, 13))


LEVEL = .012
SMOOTH = 0
KEYS = {'leakw': 'LEAK'}  # (FITP names that are not their table's)


def key_of(n): return KEYS.get(n, n.rstrip('0123456789').upper())


def basis(f):
    """Linear B-splines over log frequency, held flat past the ends."""
    x = np.clip(np.log2(f), KNOTS[0], KNOTS[-1]); s = KNOTS[1] - KNOTS[0]
    return np.maximum(0, 1 - np.abs(x[:, None] - KNOTS[None]) / s)


def set_knots(c):
    global KNOTS
    if c.get('bow'): KNOTS = np.log2(np.geomspace(45, 14000, c['knots']))


def quick(x, key, sr=w.SR, t0=.05, a=.55, b=1.0):
    """What a fit needs of a note played at t0: cheaper than windkit.measure."""
    seg = x[int(a * sr):int(b * sr)]
    if np.sqrt(np.mean(seg ** 2)) < 1e-5: return None
    f, q = w.pitch(seg, w.hz(key), sr, 1.5)
    h, n = w.spectrum(x, f, sr, at=a, until=b)
    e = w.envelope(x[:int(b * sr)], sr)
    L = np.median(e[int(a / .005):]); on = np.argmax(e > L - 3) * .005 - t0
    wob = np.std(e[int(a / .005):int(b / .005) - 3])
    return dict(key=key, f0=f, cents=1200 * np.log2(f / w.hz(key)), clear=q, harm=h, noise=n, total=10 * np.log10(np.sum(10 ** (h / 10)) + 1e-14), speak=on, wob=wob)


def chunk(a):
    jobs, bin_ = a
    r = subprocess.run([str(bin_), '-', '1'], input=json.dumps({'sr': w.SR, 'jobs': jobs}).encode(), capture_output=True)
    x = np.frombuffer(r.stdout, np.float32).astype(float)
    n = len(x) // len(jobs)
    return [quick(x[i * n:(i + 1) * n], j['notes'][0][1]) for i, j in enumerate(jobs)]


LADDER = [20, 36, 48, 58, 68, 78, 90, 104, 118]


def rungs(a):
    """Each note of a velocity ladder: its level and its cents (None when it is silent)."""
    jobs, bin_ = a
    r = subprocess.run([str(bin_), '-', '1'], input=json.dumps({'sr': w.SR, 'jobs': jobs}).encode(), capture_output=True)
    x = np.frombuffer(r.stdout, np.float32).astype(float).reshape(len(jobs), -1); o = []
    for y, j in zip(x, jobs):
        y = y[int(.35 * w.SR):int(.6 * w.SR)]; l = 20 * np.log10(np.sqrt(np.mean(y ** 2)) + 1e-9); hz = w.hz(j['notes'][0][1])
        f, q = w.pitch(y, hz, w.SR); o.append((l, 1200 * np.log2(max(1., f) / hz), q) if l > -90 else None)
    return o


def settled(a):
    """Pairs of a note tongued and the same note slurred to: how far apart they settle (dB of the second partial over the
    first, cents, level)."""
    jobs, bin_ = a
    r = subprocess.run([str(bin_), '-', '1'], input=json.dumps({'sr': w.SR, 'jobs': jobs}).encode(), capture_output=True)
    x = np.frombuffer(r.stdout, np.float32).astype(float).reshape(len(jobs), -1)[:, int(.95 * w.SR):int(1.25 * w.SR)]; o = []
    N = 1 << 16; f = np.arange(N // 2 + 1) * w.SR / N; X = np.abs(np.fft.rfft(x * np.hanning(x.shape[1]), N))
    for y, z, j in zip(x, X, jobs):
        hz = w.hz(j['notes'][-1][1]); q = [(f > h * hz * .97) & (f < h * hz * 1.03) for h in (1, 2)]; a, b = z[q[0]].max() + 1e-9, z[q[1]].max() + 1e-9
        o.append((20 * np.log10(b / a), 1200 * np.log2(f[q[1]][np.argmax(z[q[1]])] / hz / 2), 10 * np.log10(np.mean(y ** 2) + 1e-12)))
    return [max(0, abs(p[0] - q[0]) - 3) + .2 * max(0, abs(p[1] - q[1]) - 4) + max(0, abs(p[2] - q[2]) - 1.5) for p, q in zip(o[::2], o[1::2])]


class Fit:
    def __init__(s, inst, pool, bin_=BIN):
        s.inst, s.c, s.pool, s.bin = inst, INST[inst], pool, bin_
        set_knots(s.c)
        import stringkit as sk
        s.patch = json.load(open(PATCHES))[sk.PRESET[inst] if s.c.get('bow') else ws.PRESETS[inst]]
        for k, v in s.c.get('op', {}).items(): s.patch['ops'][0][k] = v  # (the recording's registration: one bank of an accordion's two)
        s.refs = sk.level(inst) if s.c.get('bow') else [r for r in ws.notes_of(s.c.get('ref', inst), w.refs()) if s.c['low'] <= r['key'] <= s.c['hi'] + 2]
        keys = sorted({r['key'] for r in s.refs})
        s.train_keys = set(keys[1::3]) | {keys[0], keys[-1], keys[-2]}  # (and the ends, where a note first fails to speak)
        s.train = [r for r in s.refs if r['key'] in s.train_keys]
        s.held = [r for r in s.refs if r['key'] not in s.train_keys]
        s.names = []
        for n, (lo, hi, line) in s.c['params'].items():
            s.names += [(n, 0, lo, hi), (n, 1, lo, hi)] if line else [(n, None, lo, hi)]
        s.t = json.load(open(FITTED / (s.c['table'] + '.json')))

    def current(s):
        v = []
        for n, e, lo, hi in s.names:
            N = key_of(n); row = s.t['params'][N]['rows'][s.c['row']] if N in s.t['params'] else [1, 1]
            v.append((row[e or 0] - lo) / (hi - lo))
        return np.clip(np.array(v), 0, 1)

    def values(s, v):
        out = {}
        for (n, e, lo, hi), x in zip(s.names, v): out.setdefault(n, [0, 0]); out[n] = [lo + x * (hi - lo)] * 2 if e is None else [lo + x * (hi - lo) if e == i else out[n][i] for i in (0, 1)]
        return out

    def setting(s, v, key):
        x = np.clip((key - s.c['low']) / (s.c['hi'] - s.c['low']), 0, 1)
        return {n: a + (b - a) * x for n, (a, b) in s.values(v).items()} | {'radoff': 1} | s.c.get('const', {})

    def render(s, vs, refs, off=True):
        jobs = [{'patch': s.patch, 'notes': [[.05, r['key'], ws.VEL[r['dyn']], 1.0]], 'secs': 1.03, 'set': s.setting(v, r['key']) if v is not None else {}} for v in vs for r in refs]
        k = max(4, len(jobs) // 36 + 1)
        flat = [m for c in s.pool.map(chunk, [(jobs[i:i + k], s.bin) for i in range(0, len(jobs), k)]) for m in c]
        return [flat[i * len(refs):(i + 1) * len(refs)] for i in range(len(vs))]

    def ladder(s, vs, held=False):
        """How far each setting is from growing evenly: the recordings have three dynamics, and a reed (or lips) can change its
        way of moving between two of them, quieter and flat for a harder touch. A key's mean dB fallen, and cents over 6 a step."""
        lo, hi = s.c['low'], s.c['hi']; K = [int(round(lo + (hi - lo) * q)) for q in ((.12, .3, .47, .63, .8, .95) if held else (.03, .2, .38, .55, .72, .88))]
        jobs = [{'patch': s.patch, 'notes': [[.05, k, q, .6]], 'secs': .62, 'set': s.setting(v, k) if v is not None else {}} for v in vs for k in K for q in LADDER]
        n = len(LADDER) * 2
        flat = [m for c in s.pool.map(rungs, [(jobs[i:i + n], s.bin) for i in range(0, len(jobs), n)]) for m in c]; out = []
        for i in range(len(vs)):
            t = 0
            for j in range(len(K)):
                q = [m for m in flat[(i * len(K) + j) * len(LADDER):][:len(LADDER)] if m]
                t += sum(max(0, a[0] - b[0]) + .1 * max(0, abs(a[1] - b[1]) - 6) + .3 * max(0, b[0] - a[0] - 6) for a, b in zip(q, q[1:]))
            if s.c.get('bow'): t += sum(4 + 30 * (.93 - q[2]) for q in flat[i * len(K) * len(LADDER):][:len(K) * len(LADDER)] if q and q[2] < .93) + sum(10 for q in flat[i * len(K) * len(LADDER):][:len(K) * len(LADDER)] if not q)
            out.append(t / len(K))
        if s.c['table'] == 'WIND':  # (a reed slurred to can stay in the way of moving it came from)
            K = [(lo + round((hi - lo) * a) + (1 if held else 0), d) for a, d in ((.1, 12), (.2, 5), (.3, 10), (.42, 8), (.5, -5), (.65, 3), (.8, -7))]
            mk = lambda v, k, ns: {'patch': s.patch, 'mono': 1, 'notes': ns, 'secs': 1.27, 'set': s.setting(v, k) if v is not None else {}}
            jobs = [j for v in vs for k, d in K for q in (55, 100) for j in (mk(v, k, [[.5, k, q, 1.4]]), mk(v, k, [[.05, k + d, q, .55], [.5, k, q, 1.4]]))]; n = 4 * len(K)
            for i, m in enumerate(s.pool.map(settled, [(jobs[i:i + n], s.bin) for i in range(0, len(jobs), n)])): out[i] += .5 * float(np.mean(m))
        return out

    def rows(s, refs, ms):
        """The harmonics compared: frequency, model less recording (dB), weight, note; both floored where nothing is known."""
        F, D, W, I, A = [], [], [], [], []
        for i, (r, m) in enumerate(zip(refs, ms)):
            if m is None: continue
            h, fl, fr, band = ws.rel(r); g = m['harm'] - m['total']
            n = max(1, min(len(h), len(g), int(12000 / r['f0'])))
            c = np.bincount(band[:n], minlength=len(w.THIRD)); wt = 1 / c[band[:n]]; wt /= wt.sum()
            F.append(fr[:n]); D.append(np.maximum(h[:n], fl[:n])); W.append(wt); I.append(np.full(n, i)); A.append((np.maximum(g[:n], -95), fl[:n]))
        return np.concatenate(F), np.concatenate(D), np.concatenate(W), np.concatenate(I), np.concatenate([a[0] for a in A]), np.concatenate([a[1] for a in A])

    def solve(s, R, n, lev=None):
        """The radiation (dB at KNOTS) and each note's offset that bring the model's harmonics nearest the recording's.
        lev: (each note's level as rendered less the level wanted, its dynamic): a weak pull that evens the keyboard."""
        F, D, W, I, G, fl = R
        B = basis(F); K = B.shape[1]
        eq = np.zeros(K); off = np.zeros(n)
        S = np.zeros((K - 2, K));
        for i in range(K - 2): S[i, i:i + 3] = 1, -2, 1
        for it in range(3):
            y = G + B @ eq + off[I]
            use = (y > fl) | (D > fl + .1)      # (under the floor in both: nothing to learn)
            e = D - y; rob = 1 / np.maximum(1, np.abs(e) / 8)
            ww = W * use * rob
            M = np.zeros((K + n, K + n)); v = np.zeros(K + n)
            Bw = B * ww[:, None]
            M[:K, :K] = Bw.T @ B
            for k in range(K): M[k, K:] = np.bincount(I, Bw[:, k], n)
            M[K:, :K] = M[:K, K:].T
            M[range(K, K + n), range(K, K + n)] = np.bincount(I, ww, n) + 1e-3
            t = D - G
            v[:K] = Bw.T @ t; v[K:] = np.bincount(I, ww * t, n)
            M[:K, :K] += n * (.0015 * (K / 13) ** SMOOTH * S.T @ S + .0002 * 13 / K * np.eye(K))
            if lev is None: z = np.linalg.solve(M, v)
            else: # (off_i = lev_i + a constant a dynamic, with weight LEVEL)
                dy = sorted(set(lev[1])); J = np.array([dy.index(q) for q in lev[1]]); m = len(dy); N = K + n + m; A = np.zeros((N, N)); A[:K + n, :K + n] = M; V = np.zeros(N); V[:K + n] = v
                i = np.arange(n); A[K + i, K + i] += LEVEL; A[K + n + np.arange(m), K + n + np.arange(m)] = LEVEL * np.bincount(J, minlength=m) + 1e-6
                A[K + i, K + n + J] = -LEVEL; A[K + n + J, K + i] = -LEVEL; V[K + i] += LEVEL * lev[0]; V[K + n:] = -LEVEL * np.bincount(J, lev[0], m)
                z = np.linalg.solve(A, V)[:K + n]
            eq, off = z[:K], z[K:]
        return eq

    def want(s, r):
        """The level a note should have beside its neighbours: half the recording's own rise or fall along the keys."""
        if not hasattr(s, 'line'):
            s.line = {q: np.polyfit([a['key'] for a in s.refs if a['dyn'] == q], [a['total'] for a in s.refs if a['dyn'] == q], 1)[0] for q in {a['dyn'] for a in s.refs}}
        return float(np.clip(.5 * s.line[r['dyn']], -.2, .2)) * (r['key'] - 64)

    def score(s, refs, ms, eq=None, parts=False, eqf=None):
        n = len(refs)
        if sum(m is not None for m in ms) < 3 and not parts: return 200.  # (silent)
        R = s.rows(refs, ms)
        if eq is None and eqf is None:
            L = np.array([(m['total'] if m else -40) - s.want(r) for r, m in zip(refs, ms)])
            eq = s.solve(R, n, (L, [r['dyn'] for r in refs]))
        F, D, W, I, G, fl = R
        resp = (lambda f: basis(f) @ eq) if eqf is None else eqf
        y = G + resp(F)
        # each note at the recording's power again
        P = np.bincount(I, 10 ** (y / 10), n); y = y - 10 * np.log10(P + 1e-12)[I]
        e = np.minimum(np.abs(np.maximum(y, fl) - D), 40)
        spec = np.sqrt(np.bincount(I, W * e * e, n))
        lev = np.full(n, np.nan); nz = np.full(n, np.nan); dead = np.zeros(n); cents = np.full(n, np.nan); late = np.zeros(n); wob = np.zeros(n)
        for i, (r, m) in enumerate(zip(refs, ms)):
            if m is None or m['clear'] < .8 or abs(m['cents']) > 70: dead[i] = 1
            if m is None: spec[i] = 25; continue
            fr = m['f0'] * np.arange(1, len(m['harm']) + 1)
            lev[i] = 10 * np.log10(np.sum(10 ** ((m['harm'] + resp(fr)) / 10)) + 1e-12)
            nb = m['noise'] + resp(w.THIRD) - lev[i]; rb = r['noise'] - r['total']
            ok = np.isfinite(nb) & np.isfinite(rb) & (w.THIRD > max(250, r['f0'] * .7)) & (w.THIRD < 12000)
            if s.c.get('bow') and r['src'] != 'iowa': ok[:] = False  # (the other's noise is its room's)
            if ok.any(): nz[i] = np.mean(np.maximum(nb[ok], -75) - np.maximum(rb[ok], -75))
            cents[i] = m['cents']; late[i] = max(0, m['speak'] - max(.16, min(.35, 1.2 * r['speak']))); wob[i] = max(0, m['wob'] - .8)
        rng = 0; un = 0; ts = 0; import warnings; warnings.simplefilter('ignore')
        k = np.array([r['key'] for r in refs]); d = np.array([r['dyn'] for r in refs])
        have = [q for q in DYNS if (d == q).sum() >= 3]
        if 'ff' in have and 'pp' in have:
            q = float(np.median([r['total'] for r in refs if r['dyn'] == 'ff']) - np.median([r['total'] for r in refs if r['dyn'] == 'pp']))
            want = float(np.clip(q, 6, 10)) + .25 * float(np.clip(q - 10, 0, 16))  # (the recorded range up to 10 dB, a wider one drawn in: a mix must hold it)
            rng = abs(np.nanmedian(lev[d == 'ff']) - np.nanmedian(lev[d == 'pp']) - want)
        wl = np.array([s.want(r) for r in refs])
        for q in have:
            g = np.isfinite(lev) & (d == q)
            un += max(0, np.std(lev[g] - np.polyval(np.polyfit(k[g], lev[g], 1), k[g])) - 1) / len(have) if g.sum() > 3 else 0
            un += .25 * max(0, abs(np.polyfit(k[g], lev[g] - wl[g], 1)[0]) * 12 - 1) / len(have) if g.sum() > 3 else 0
        for q in set(k):
            c = cents[(k == q) & np.isfinite(cents)]
            if len(c) > 1: ts += np.std(c) / len(set(k))
        nzm = np.nanmean(np.abs(nz)) if np.isfinite(nz).any() else 0
        loss = np.mean(spec) + .15 * nzm + .3 * rng + .5 * un + .08 * ts + 40 * dead.mean() + 20 * late.mean() + .8 * wob.mean()
        if not np.isfinite(loss): loss = 99.
        if parts: return dict(loss=round(float(loss), 2), spec=round(float(np.mean(spec)), 2), by={q: round(float(np.mean(spec[d == q])), 2) for q in have}, noise=round(float(np.nanmean(nz)), 1), noiseabs=round(float(nzm), 1), range=round(float(rng), 1), uneven=round(float(un), 2), tune=round(float(ts), 1), dead=[(int(a), str(b)) for a, b, c in zip(k, d, dead) if c], late=round(float(late.mean()), 3), wob=round(float(wob.mean()), 3)), eq, lev
        return loss


def cma(f, x0, pop, gens, sigma=.18, seed=1, say=print):
    """CMA-ES in the unit box (Hansen's tutorial); f takes a list, returns their losses."""
    rng = np.random.default_rng(seed); n = len(x0); mu = pop // 2
    wt = np.log(mu + .5) - np.log(np.arange(1, mu + 1)); wt /= wt.sum(); me = 1 / (wt ** 2).sum()
    cc, cs = (4 + me / n) / (n + 4 + 2 * me / n), (me + 2) / (n + me + 5)
    c1 = 2 / ((n + 1.3) ** 2 + me); cm = min(1 - c1, 2 * (me - 2 + 1 / me) / ((n + 2) ** 2 + me)); ds = 1 + 2 * max(0, np.sqrt((me - 1) / (n + 1)) - 1) + cs
    chi = np.sqrt(n) * (1 - 1 / (4 * n) + 1 / (21 * n * n))
    m = x0.copy(); C = np.eye(n); pc = np.zeros(n); ps = np.zeros(n); s = sigma
    best = (f([x0])[0], x0.copy()); t0 = time.time(); say(f'  start {best[0]:.2f}')
    for g in range(gens):
        L, Q = np.linalg.eigh(C); L = np.sqrt(np.maximum(L, 1e-12))
        Y = [(Q * L) @ rng.standard_normal(n) for _ in range(pop)]
        X = [np.clip(m + s * y, 0, 1) for y in Y]; Y = [(x - m) / s for x in X]
        v = np.array(f(X)); o = np.argsort(v)
        if v[o[0]] < best[0]: best = (v[o[0]], X[o[0]].copy())
        yw = sum(a * Y[i] for a, i in zip(wt, o)); m = m + s * yw
        ps = (1 - cs) * ps + np.sqrt(cs * (2 - cs) * me) * (Q @ ((Q.T @ yw) / L)); s *= np.exp(cs / ds * (np.linalg.norm(ps) / chi - 1)); s = min(s, .4)
        hs = np.linalg.norm(ps) < (1.4 + 2 / (n + 1)) * chi * np.sqrt(1 - (1 - cs) ** (2 * (g + 1)))
        pc = (1 - cc) * pc + hs * np.sqrt(cc * (2 - cc) * me) * yw
        C = (1 - c1 - cm) * C + c1 * np.outer(pc, pc) + cm * sum(a * np.outer(Y[i], Y[i]) for a, i in zip(wt, o))
        if g % 10 == 9: say(f'  gen {g+1} best {best[0]:.2f} mean of gen {v.mean():.2f} sigma {s:.3f} {time.time()-t0:.0f} s')
        if s < .008: break
    return best


def shelf(bands, f, sr=48000.):
    """The bands' response in dB (Radiation.h's designs)."""
    z = np.exp(-2j * np.pi * np.asarray(f) / sr); out = np.zeros(len(z))
    for ty, hz, db, q in bands:
        A = 10 ** (db / 40); o = 2 * np.pi * min(hz, .45 * sr) / sr; c, a = np.cos(o), np.sin(o) / (2 * q); r = 2 * np.sqrt(A) * a
        if ty == 0: b = (1 + a * A, -2 * c, 1 - a * A); d = (1 + a / A, -2 * c, 1 - a / A)
        elif ty == 1: b = (A * ((A + 1) - (A - 1) * c + r), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - r)); d = ((A + 1) + (A - 1) * c + r, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - r)
        elif ty == 2: b = (A * ((A + 1) + (A - 1) * c + r), -2 * A * ((A - 1) + (A + 1) * c), A * ((A + 1) + (A - 1) * c - r)); d = ((A + 1) - (A - 1) * c + r, 2 * ((A - 1) - (A + 1) * c), (A + 1) - (A - 1) * c - r)
        else: b = ((1 - c) / 2, 1 - c, (1 - c) / 2); d = (1 + a, -2 * c, 1 - a)
        H = (b[0] + b[1] * z + b[2] * z * z) / (d[0] + d[1] * z + d[2] * z * z); out += 20 * np.log10(np.abs(H) + 1e-9)
    return out


def unpack_bands(p, peaks):
    """Map free coordinates to the table, including its fixed types and shelf Qs."""
    return [(1, np.exp(p[1]), p[2], .7), (2, np.exp(p[3]), p[4], .7)] + [(0, np.exp(p[5 + 3 * i]), p[6 + 3 * i], np.exp(p[7 + 3 * i])) for i in range(peaks)]


def bands_of(eq, F, peaks=4):
    """The solved curve as biquads: a shelf at each end and `peaks` peaks, least squares over the frequencies heard."""
    f = np.geomspace(max(50, F.min()), min(13000, F.max()), 80); y = basis(f) @ eq
    dens = np.histogram(np.log(F), np.linspace(np.log(f[0]), np.log(f[-1]) + 1e-6, 81))[0]; ww = np.sqrt(.15 + dens / dens.max())
    lf = np.log(f); best = None
    for seed in range(8):
        rng = np.random.default_rng(seed)
        res = y - y.mean(); p = [0., np.log(f[4]), res[0] * .7, np.log(f[-6]), res[-1] * .7]
        cs = np.linspace(lf[0], lf[-1], peaks + 2)[1:-1] + rng.normal(0, .25, peaks)
        for c in cs: p += [c, float(np.interp(c, lf, res)) * .6, np.log(1.0)]
        lo = [-60, lf[0], -24, lf[len(lf) // 2], -36] + [lf[0], -20, np.log(.5)] * peaks; hi = [60, lf[len(lf) // 2], 24, lf[-1], 24] + [lf[-1], 20, np.log(4)] * peaks
        un = lambda p: unpack_bands(p, peaks)
        fn = lambda p: np.concatenate([ww * (shelf(un(p), f) + p[0] - y), .02 * np.array([p[2], p[4], *p[6::3]])])
        s = least_squares(fn, np.clip(p, np.array(lo) + 1e-6, np.array(hi) - 1e-6), bounds=(lo, hi), max_nfev=200)
        if best is None or s.cost < best[0]: best = (s.cost, un(s.x), float(np.sqrt(np.mean((shelf(un(s.x), f) + s.x[0] - y) ** 2))))
    return best[1], best[2]


def write_rad(winds_only=False):
    J = json.load(open(FITTED.parent / 'radiation.json'))
    if winds_only:
        from wind_tables import merge
        merge(J)
    n = lambda v: (lambda s: s if '.' in s or 'e' in s else s + '.')(f'{v:.5g}') + 'f'
    o = ['// RadiationTables.h: written by tools/model_lab/tonefit.py from tools/fit/radiation.json. Not edited by hand.']
    for name, rows in J.items():
        o.append(f'constexpr Table {name}[{len(rows)}] = {{ // ' + ', '.join(r['name'] for r in rows))
        for r in rows: o.append(f"    {{ {len(r['bands'])}, {n(r['gain'])}, {{ " + ', '.join(f'{{ {int(t)}, {n(h)}, {n(d)}, {n(q)} }}' for t, h, d, q in r['bands']) + ' } },')
        o.append('};')
    path = w.ROOT / 'src/stellate88/RadiationTables.h'
    if winds_only:
        # Non-wind JSON can be ahead of its shipped table. Leave those rows byte-identical.
        old = path.read_text().splitlines()
        for i,line in enumerate(o):
            if line.startswith('constexpr Table '):
                table = line.split('[')[0]
            if i and table not in ('constexpr Table REED_RAD','constexpr Table BRASS_RAD','constexpr Table MUTE_RAD','constexpr Table OPEN_REED','constexpr Table OPEN_BRASS'):
                o[i] = old[i]
        # Round two is archived. Keep both experimental headers out of the engine.
        path = w.ROOT/'build/winds2/RadiationTables.h'
    path.write_text('\n'.join(o) + '\n')


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('inst'); ap.add_argument('--gens', type=int, default=60); ap.add_argument('--pop', type=int, default=14); ap.add_argument('--seed', type=int, default=1)
    ap.add_argument('--apply', action='store_true'); ap.add_argument('--procs', type=int, default=6); ap.add_argument('--fix', default='', help='name=value,... held there'); ap.add_argument('--start', default='')
    ap.add_argument('--bin'); ap.add_argument('--patches'); ap.add_argument('--tune', help='no fit: tunes each key of INST,INST.. and brings the middle to this level (dB) or keep')
    a = ap.parse_args()
    if any(i in INST and INST[i]["table"] in ("WIND", "BRASS") and i not in ("clarinet", "bassclarinet", "bagpipe", "shehnai", "flugelhorn") for i in a.inst.split(",")):
        ap.error("Use fit_winds.py with the locked wind split")
    global PATCHES
    if a.patches: PATCHES = a.patches
    elif not PATCHES.exists() or a.tune is not None: subprocess.run(['node', 'tools/fit/patches.mjs', str(PATCHES)], cwd=w.ROOT, check=True, capture_output=True)
    if a.tune is not None: return tune(a.inst.split(','), a.bin or BIN, PATCHES, level=None if a.tune == 'keep' else float(a.tune))
    with ProcessPoolExecutor(a.procs) as pool:
        F = Fit(a.inst, pool, a.bin or BIN)
        x0 = F.current(); fix = {k: float(v) for k, v in (p.split('=') for p in a.fix.split(',') if p)}
        free = [i for i, n in enumerate(F.names) if n[0] not in fix]
        for i, (n, e, lo, hi) in enumerate(F.names):
            if n in fix: x0[i] = (fix[n] - lo) / (hi - lo)
        if a.start:
            st = json.load(open(a.start))['values']
            for i, (n, e, lo, hi) in enumerate(F.names):
                if n in st and i in free: x0[i] = np.clip((st[n][e or 0] - lo) / (hi - lo), 0, 1)
        full = lambda y: (lambda x: (x.__setitem__(free, y), x)[1])(x0.copy())
        sc = lambda refs, ms, **k: F.score(refs, ms, parts=True, **k)
        # as it is shipped now (its own radiation, no solving): the figure to beat
        shipped = F.render([None], F.refs)[0]
        idx = {id(r): i for i, r in enumerate(F.refs)}; pick = lambda ms, refs: [ms[idx[id(r)]] for r in refs]
        flat = lambda f: np.zeros(len(f))
        b_tr, _, _ = sc(F.train, pick(shipped, F.train), eqf=flat); b_he, _, b_lev = sc(F.held, pick(shipped, F.held), eqf=flat)
        LAD = .6; b_he['ladder'] = round(float(F.ladder([None], True)[0]), 2); b_he['loss'] = round(b_he['loss'] + LAD * b_he['ladder'], 2)
        print(f'{a.inst}: {len(F.train)} notes fitted, {len(F.held)} held out'); print('  shipped fitted ', b_tr); print('  shipped held   ', b_he, flush=True)
        f = lambda X: (lambda Z: [F.score(F.train, m) + LAD * l for m, l in zip(F.render(Z, F.train), F.ladder(Z))])([full(y) for y in X])
        v, y = cma(f, x0[free], a.pop, a.gens, seed=a.seed, say=lambda s: print(s, flush=True))
        x = full(y)
        ms = F.render([x], F.refs)[0]
        _, eq, _ = sc(F.train, pick(ms, F.train))
        bands, err = bands_of(eq, F.rows(F.train, pick(ms, F.train))[0], F.c.get('bands', 6) - 2)
        eqf = lambda q: shelf(bands, q)
        tr, _, _ = sc(F.train, pick(ms, F.train), eqf=eqf); he, _, lev = sc(F.held, pick(ms, F.held), eqf=eqf)
        he['ladder'] = round(float(F.ladder([x], True)[0]), 2); he['loss'] = round(he['loss'] + LAD * he['ladder'], 2)
        # the loudness as it was: the held-out notes' median at mf and ff
        L = np.array([r['dyn'] != 'pp' for r in F.held]); gain = float(np.nanmedian(b_lev[L]) - np.nanmedian(lev[L]))
        keep = he['loss'] < b_he['loss'] - .1 and len(he['dead']) <= len(b_he['dead'])
        print('  fitted fitted  ', tr); print('  fitted held    ', he); print('  radiation', [(t, round(float(h)), round(float(d), 1), round(float(q), 2)) for t, h, d, q in bands], f'off the solved curve {err:.2f} dB, gain {gain:.1f} dB')
        vals = F.values(x); print('  values', {k: [round(float(q), 3) for q in v] for k, v in vals.items()}); print('  KEPT' if keep else '  REJECTED', flush=True)
        # each key's tuning off, the median of its dynamics
        cents = {}
        for r, m in zip(F.refs, ms):
            if m is not None and m['clear'] > .8 and abs(m['cents']) < 70: cents.setdefault(r['key'], []).append(m['cents'])
        out = dict(inst=a.inst, values=vals, bands=bands, gain=gain, cents={k: float(np.median(v)) for k, v in cents.items()}, before=b_he, after=he, kept=bool(keep))
        json.dump(out, open(w.WORK / f'fit-{a.inst}.json', 'w'), indent=1, default=float)
        if a.apply and keep: apply(out)


def apply(o):
    c = INST[o['inst']]; p = FITTED / (c['table'] + '.json'); t = json.load(open(p))
    for n, v in o['values'].items():
        n = key_of(n)
        if n in t['params']: t['params'][n]['rows'][c['row']] = [float(f'{q:.4g}') for q in v]
    p.write_text(json.dumps(t, indent=1) + '\n')
    R = json.load(open(FITTED.parent / 'radiation.json')); row = R[c['rad']][c.get('radrow', c['row'])]
    row['bands'] = [[int(a), float(f'{b:.4g}'), round(float(d), 2), float(f'{q:.3g}')] for a, b, d, q in o['bands']]; row['gain'] = float(f"{10 ** (o['gain'] / 20):.4g}")
    json.dump(R, open(FITTED.parent / 'radiation.json', 'w'), indent=1); write_rad()
    subprocess.run(['node', '-e', "import('./tools/fit/fit.mjs').then(m=>m.writeTables())"], cwd=w.ROOT, check=True)






def tune(insts, play, patches, passes=1, level=-27., procs=6):
    """Each key of a built engine measured (velocity 80) and its cents taken off in the TUNE tables; `level`: the
    loudness (dB, the harmonics' power at mf over the middle of the range) a new instrument is brought to."""
    import stringkit as sk
    P = json.load(open(patches)); R = json.load(open(FITTED.parent / 'radiation.json'))
    with ProcessPoolExecutor(procs) as pool:
        for inst in insts:
            c = INST[inst]; step = 2 if c['table'] == 'ORGAN' else 1; first = 24 if step == 2 else c['low']
            p = FITTED / (c['table'] + '.json'); t = json.load(open(p)); K = t.get('keys', {}).get('TUNE', {}).get('keys', [[]] * 9)[c['row']]
            ks = [first + step * i for i in range(max(1, len(K)))] if K else list(range(c['low'], c['hi'], 4)); ks = [k for k in ks if k <= min(c['hi'] + 6, 112)]
            jobs = [{'patch': P[sk.PRESET[inst] if c.get('bow') else ws.PRESETS[inst]], 'notes': [[.05, k, v, 1.0]], 'secs': 1.03, 'set': c.get('tuned', {})} for k in ks for v in (60, 80, 110)]
            m = [q for g in pool.map(chunk, [(jobs[i:i + 8], play) for i in range(0, len(jobs), 8)]) for q in g]
            c3 = [[q['cents'] for q in m[3 * i:3 * i + 3] if q and q['clear'] > .85 and abs(q['cents']) < 90] for i in range(len(ks))]
            good = [i for i in range(len(ks)) if c3[i]]; ce = np.array([np.median(c3[i]) for i in good])
            mid = [m[3 * i + 1]['total'] for i in good if c['low'] + 5 <= ks[i] <= c['hi'] - 8]
            print(f"{inst}: {len(good)}/{len(ks)} keys, cents median {np.median(np.abs(ce)):.1f} worst {np.abs(ce).max():.0f}, level {np.median(mid):.1f}, spread {np.std(mid):.1f}, silent {[ks[i] for i in range(len(ks)) if i not in good]}", flush=True)
            if K:
                fix = np.interp(np.arange(len(K)), [(ks[i] - first) / step for i in good], ce)
                t['keys']['TUNE']['keys'][c['row']] = [round(float(np.clip(a + b, -300, 300)), 1) for a, b in zip(K, fix)]
                p.write_text(json.dumps(t, indent=1) + '\n')
            if level is not None:
                row = R[c['rad']][c.get('radrow', c['row'])]; row['gain'] = float(f"{row['gain'] * 10 ** ((level - np.median(mid)) / 20):.4g}")
    json.dump(R, open(FITTED.parent / 'radiation.json', 'w'), indent=1); write_rad()
    subprocess.run(['node', '-e', "import('./tools/fit/fit.mjs').then(m=>m.writeTables())"], cwd=w.ROOT, check=True)


if __name__ == '__main__': main()
