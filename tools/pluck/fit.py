"""PLUCK LAB, the fit: one plucked instrument fitted to its recordings, unattended.

  python fit.py NAME [--budget SECONDS] [--ship]

What is linear is measured and solved: the stiffness, each string's losses, the bridge's share of them by frequency, the
slow polarisation's level, the body's response at the partials (measure.py), and that response then drawn as the body's
own damped modes, which also ring at the pluck. What is left (the pluck's hardness by dynamic, its noise, how damped the
box is, the glide) is searched by rendering, against the judge (lab.compare). Every fifth note is held out: never fitted.
A fit is shipped (tools/pluck/fitted/NAME.json; table.py writes GuitarTables.h from them) only if the held-out notes
come out nearer the recordings than the values shipped before."""
import json, os, pickle, sys, time
import numpy as np
from scipy.optimize import lsq_linear, minimize
import scipy.sparse as sp
import scipy.sparse.linalg as spl
import lab
from refs import ROOT, SR, notes
from instruments import INST
from measure import measure_all

NSTR, NG, NH, NBODY, NBURST = 6, 49, 217, 96, 7
GHZ = 50 * 2 ** (np.arange(NG) / 6)
HHZ = 25 * 2 ** (np.arange(NH) / 24)
FIT = os.path.join(ROOT, 'tools/pluck/fitted')


# ---------------------------------------------------------------- the model's own rules (Guitar.cpp)
def place(I, key, string):
    if I.get('every'): return None, 0
    op, fr = I['open'], I['frets']
    if string is not None and 0 <= key - op[string] <= fr + 2: return string, key - op[string]
    best = [(abs(key - o), -s, s) for s, o in enumerate(op) if 0 <= key - o <= fr]
    if best: s = min(best)[2]
    else: s = 0 if key < op[0] else len(op) - 1
    return s, key - op[s]


def basis(I, key, s):
    """the note's strings: one, or the two anchors it lies between"""
    w = np.zeros(NSTR); op = I['open']
    if not I.get('every'): w[s] = 1; return w
    k = np.clip(key, op[0], op[-1]); i = min(max(np.searchsorted(op, k, 'right') - 1, 0), len(op) - 2)
    x = (k - op[i]) / (op[i + 1] - op[i]); w[i], w[i + 1] = 1 - x, x
    return w


def length(I, key, s, fret):
    if not I.get('every'): return I['scale'] * 2 ** (-fret / 12)
    w = basis(I, key, s)[:len(I['len'])]; return float(np.exp((w * np.log(I['len'])).sum()))


def grid_row(f, hz0, per, n):
    x = np.clip(per * np.log2(max(f, 1) / hz0), 0, n - 1.0001); i = int(x)
    return i, x - i


# ---------------------------------------------------------------- the linear parts
def slow(q):
    """is a partial's slow decay really there: it takes over well before the partial is lost in the noise"""
    a1, s1, a2, s2, end = q[2:7]
    if s1 < 1.25 * s2 or a2 < a1 - 40: return False
    over = max((a1 - a2) / 8.686 / (s1 - s2), 0)
    return over < .6 * end and (end - over) * s2 * 8.686 > 4


def prepare(I, M):
    for m in M:
        s, fr = place(I, m['key'], m['string'])
        m['s'], m['fret'], m['W'] = s, fr, basis(I, m['key'], s)
        m['L'] = length(I, m['key'], s, fr)
        m['fw'] = 1.0 if I.get('every') else 2 ** (np.clip(fr, -12, 36) / 12)
        p = m['p']
        ok = (p[:, 6] > .15) & (p[:, 3] < 400) & (p[:, 1] < 13000)
        m['p'] = p[ok]
    return [m for m in M if len(m['p']) >= 1 and abs(1200 * np.log2(m['f1'] / 440) - 100 * (m['key'] - 69)) < 90]


def stiffness(I, M, P):
    ns = len(I['open'])
    A, y, w = [], [], []
    for m in M:
        if len(m['p']) < 6 or not (2e-6 < m['B'] < 5e-3): continue
        A.append(m['W'][:ns]); y.append(np.log(m['B'] / (1 if I.get('every') else 2 ** (m['fret'] / 6)))); w.append(np.sqrt(len(m['p'])))
    prior = np.log(np.array(I['B0'][:ns]))
    A, y, w = np.array(A).reshape(-1, ns), np.array(y), np.array(w)
    x = prior.copy()
    for _ in range(8):
        r = np.abs(A @ x - y) if len(y) else y
        q = w / (1 + (r / .5) ** 2)
        G = np.vstack([A * q[:, None], np.eye(ns)]); h = np.concatenate([y * q, prior])
        x = np.linalg.lstsq(G, h, rcond=None)[0]
    P['B0'] = np.exp(x)


def losses(I, M, P):
    """each partial's two rates against la + lb f + lc f^2 + w G(f) (the slow one's bridge share hG of it)"""
    ns = len(I['open']); rows = []
    for m in M:
        top = m['p'][:, 7].max()
        for q in m['p']:
            lvl = np.clip((q[7] - top + 45) / 25, 0, 1)
            if lvl <= 0: continue
            two = slow(q)
            # (one decay: its slope over all of it that was seen)
            e = lambda t: 10 * np.log10(10 ** (q[2] / 10) * np.exp(-2 * q[3] * t) + 10 ** (q[4] / 10) * np.exp(-2 * q[5] * t))
            rows.append((m, q[1], q[3] if two else max((e(0) - e(q[6])) / 8.686 / q[6], .02), q[5] if two else None, lvl))
    wst = np.array(I.get('w', [1.0] * ns), float)
    best = None
    for hG in (0.0, 0.05, 0.12, 0.25, 0.45):
        w = wst.copy()
        for it in range(4):
            R, C, V, Y, Q = [], [], [], [], []
            r = 0
            for m, f, s1, s2, lvl in rows:
                for val, share in ((s1, 1.0), (s2, hG)):
                    if val is None: continue
                    q = lvl / (val + .6)
                    for j in np.nonzero(m['W'][:ns])[0]:
                        a = m['W'][j]
                        R += [r] * 3; C += [j, ns + j, 2 * ns + j]; V += [a * q, a * f / 1000 * q, a * f * f / 1e6 * q]
                    i, x = grid_row(f, 50, 6, NG); ww = float((w * m['W'][:ns]).sum()) * m['fw'] * share
                    R += [r, r]; C += [3 * ns + i, 3 * ns + i + 1]; V += [(1 - x) * ww * q, x * ww * q]
                    st = max(m['fw'] - 1, 0) * q; R += [r, r]; C += [3 * ns + NG, 3 * ns + NG + 1]; V += [st, st * f / 1000]
                    Y.append(val * q); Q.append(q); r += 1
            lam = .12 * np.sqrt(r / NG)
            for i in range(1, NG - 1):
                R += [r] * 3; C += [3 * ns + i - 1, 3 * ns + i, 3 * ns + i + 1]; V += [lam, -2 * lam, lam]; Y.append(0); r += 1
            for i in range(NG):  # (over 3.5 kHz the string's own losses take over; a whisper of ridge under it)
                R.append(r); C.append(3 * ns + i); V.append(lam * (6 if GHZ[i] > 3500 else .02)); Y.append(0); r += 1
            if I.get('every') and ns > 2:
                for c, z in ((0, .5), (1, .5), (2, .5)):
                    for j in range(1, ns - 1):
                        R += [r] * 3; C += [c * ns + j - 1, c * ns + j, c * ns + j + 1]; V += [z, -2 * z, z]; Y.append(0); r += 1
            A = sp.csr_matrix((V, (R, C)), shape=(r, 3 * ns + NG + 2)); y = np.array(Y)
            u = np.ones(r)
            for _ in range(4):
                sol = lsq_linear(sp.diags(u) @ A, u * y, bounds=(0, np.inf), max_iter=60)
                e = np.abs(A @ sol.x - y); u = 1 / np.sqrt(1 + (e / .45) ** 2)
            x = sol.x; G = x[3 * ns:3 * ns + NG]; FL = x[3 * ns + NG:]
            if I.get('every'): break
            # each string's tension: how much of G it gives
            for j in range(ns):
                num = den = 0
                for m, f, s1, s2, lvl in rows:
                    if m['s'] != j: continue
                    i, z = grid_row(f, 50, 6, NG); g = ((1 - z) * G[i] + z * G[i + 1]) * m['fw']
                    own = x[j] + x[ns + j] * f / 1000 + x[2 * ns + j] * f * f / 1e6 + (m['fw'] - 1) * (FL[0] + FL[1] * f / 1000)
                    q = lvl / (s1 + .6); d = s1 - own
                    if abs(d - g * w[j]) > 3 * (s1 + .6): continue
                    num += q * q * g * d; den += q * q * g * g
                if den > 0: w[j] = np.clip(num / den, .6 * wst[j], 1.6 * wst[j])
        cost = float(np.sum(u * u * e * e))
        if best is None or cost < best[0]: best = (cost, hG, x.copy(), w.copy())
    _, hG, x, w = best
    P['hG'] = hG; P['w'] = w; P['la'] = x[:ns]; P['lb'] = x[ns:2 * ns] / 1000; P['lc'] = x[2 * ns:3 * ns] / 1e6; P['G'] = x[3 * ns:3 * ns + NG]; P['fretLoss'] = x[3 * ns + NG:]
    # the slow polarisation's level against the fast one's, by frequency
    f, d = [], []
    for m in M:
        for q in m['p']:
            if q[7] < m['p'][:, 7].max() - 35: continue
            if slow(q): f.append(q[1]); d.append(min(q[4] - q[2], 9))
            elif q[3] * q[6] * 8.686 > 18: f.append(q[1]); d.append(-26)  # (seen falling 18 dB with one slope: the other is well under)
    f, d = np.array(f), np.array(d); r = np.full(NG, -12.0)
    if len(f) > 20:
        for i, c in enumerate(GHZ):
            q = np.exp(-.5 * (np.log2(f / c) / .35) ** 2)
            if q.sum() > 2:
                o = np.argsort(d); cs = np.cumsum(q[o]); r[i] = d[o][np.searchsorted(cs, cs[-1] / 2)]
            else: r[i] = np.median(d)
    P['R'] = np.clip(r, -30, 9); print('  losses: hG %.2f, stopped %.1f + %.1f a kHz, slow dB' % (P['hG'], *P['fretLoss']), ' '.join('%.0f:%.0f' % (GHZ[i], P['R'][i]) for i in range(3, NG, 6)))


def pluck(I, M, P):
    """the pluck's place and corners, the response H and each note's level"""
    rows = []
    for i, m in enumerate(M):
        top = m['p'][:, 7].max()
        for q in m['p']:
            lvl = np.clip((q[7] - top + 55) / 30, 0, 1)
            if lvl > 0: rows.append((i, int(q[0]), q[1], q[7], lvl, 0))
        # a partial not found is under the weakest that was: heard from only where the model would have it over that
        lo = float(np.quantile(m['p'][:, 7], .08)); seen = {int(q[0]) for q in m['p']}; B = float(np.dot(m['W'][:len(I['open'])], P['B0'])) * (1 if I.get('every') else 2 ** (m['fret'] / 6))
        for k in range(1, 81):
            f = m['f1'] * k * np.sqrt(1 + B * k * k)
            if f > 13000: break
            if k not in seen: rows.append((i, k, f, lo, .35, 1))
    ni = np.array([r[0] for r in rows]); n = np.array([r[1] for r in rows]); f = np.array([r[2] for r in rows]); y = np.array([r[3] for r in rows]); lv = np.array([r[4] for r in rows]); cen = np.array([r[5] for r in rows]) == 1
    L = np.array([m['L'] for m in M])[ni]; vel = np.array([m['vel'] for m in M])
    v127 = vel * 127; u = np.where(v127 < 80, (v127 - 33) / 47, 1 + (v127 - 80) / 32)[ni]
    cw = np.array([2 * m['L'] * m['f1'] / 250 for m in M])[ni]
    x = np.clip(24 * np.log2(f / 25), 0, NH - 1.001); gi = x.astype(int); gx = x - gi
    R = len(rows); elec = I.get('pickup') is not None
    have = np.zeros(NH); np.add.at(have, gi, lv * ~cen)
    lam = I.get('smooth', 1.6)
    D = sp.diags([1, -2, 1], [0, 1, 2], shape=(NH - 2, NH)) * lam
    A = sp.csr_matrix((np.concatenate([1 - gx, gx, np.ones(R)]), (np.tile(np.arange(R), 3), np.concatenate([gi, gi + 1, NH + ni]))), shape=(R, NH + len(M)))
    reg = sp.vstack([sp.hstack([D, sp.csr_matrix((NH - 2, len(M)))]), sp.hstack([sp.eye(NH) * .03, sp.csr_matrix((NH, len(M)))])])
    single = len(set(np.round(vel, 2))) == 1

    def comb(p, full=False):
        beta = np.clip(p[0] / L * (L / .4) ** p[-1], .015, .5); lf = np.where(u < 1, p[1] + (p[2] - p[1]) * u, p[2] + (p[3] - p[2]) * (u - 1)); fc = np.exp(lf) * cw ** p[6]
        s = np.sin(np.pi * n * beta); s = np.sqrt((s * s + p[5] ** 2) / (1 + p[5] ** 2)); c = 20 * np.log10(s / (1 if I.get('struck') else n)) - 10 * p[4] * np.log10(1 + (f / fc) ** 2)
        q = lv * np.clip(np.abs(s) / .2, .1, 1)
        if elec:
            t = np.abs(np.sin(np.pi * n * np.clip(p[7] / L, 0, 1))); c = c + 20 * np.log10(np.maximum(t, .03)); q = q * np.clip(t / .2, .1, 1)
        return c, q

    def solve(p, its=3):
        c, q = comb(p); w = q * np.where(cen, 0, 1)
        for _ in range(its):
            G = sp.vstack([sp.diags(w) @ A, reg]).tocsr(); h = np.concatenate([w * (y - c), np.zeros(reg.shape[0])])
            z = spl.spsolve((G.T @ G + 1e-6 * sp.eye(G.shape[1])).tocsc(), G.T @ h)
            e = A @ z - (y - c); e = np.where(cen, np.maximum(e, 0), e); w = q / np.sqrt(1 + (e / 5) ** 2) * np.where(cen & (e <= 0), 0, 1)
        return z, e, q
    fc0 = np.log(np.array(I['fc'], float))

    def cost(p):
        if not (I['pluck'][0] < p[0] < I['pluck'][2]) or np.any(np.array(p[1:4]) < np.log(60)) or np.any(np.array(p[1:4]) > np.log(20000)): return 1e6
        if not .6 < p[4] < 4 or not .01 < p[5] < .5 or not -.3 < p[6] < 1.3: return 1e6
        if elec and not (I['pickup'][0] < p[7] < I['pickup'][2]): return 1e6
        if not -.3 < p[-1] < 1.2: return 1e6
        z, e, q = solve(p, 2)
        pr = .02 * (p[2] - fc0[2 - 1]) ** 2 + (.3 if single else .02) * ((p[1] - p[2] - fc0[0] + fc0[1]) ** 2 + (p[3] - p[2] - fc0[2] + fc0[1]) ** 2)
        return float((q * np.minimum(np.abs(e), 15)).sum() / q.sum() + pr)
    best = None
    for b in I['pluck'][1] if isinstance(I['pluck'][1], (list, tuple)) else [I['pluck'][1]]:
        for pk in ([I['pickup'][1]] if elec and not isinstance(I['pickup'][1], (list, tuple)) else (I['pickup'][1] if elec else [0])):
            p0 = [b, *fc0, 1.2, .1, .3] + ([pk] if elec else []) + [.5]
            sx = [p0]
            for k in range(len(p0)): z = list(p0); z[k] = z[k] * 1.25 if k in (0, 4, 7, 8) else z[k] * 2 if k == 5 else z[k] + .35; sx.append(z)
            o = minimize(cost, p0, method='Nelder-Mead', options=dict(maxfev=I.get('pluckev', 260), initial_simplex=sx))
            if best is None or o.fun < best.fun: best = o
    p = best.x; z, e, q = solve(p, 6)
    P['pluckM'] = p[0]; P['steep'], P['blur'], P['wide'] = p[4:7]; P['fc'] = np.exp(p[1:4]); P['H'] = z[:NH]
    if elec: P['pickupM'] = p[7]
    P['follow'] = p[-1]
    if I.get('struck'): P['struck'] = 1 # (a hammer, not a plectrum: no 1 / k, as Guitar.cpp has it)
    P['Hhave'] = have
    lev = z[NH:]
    print('  pluck %.3f m, corners %s Hz, steep %.2f, blur %.2f, wide %.2f%s; the partials fit to %.2f dB' % (p[0], ' '.join('%.0f' % v for v in P['fc']), *p[4:7], (', pickup %.3f m' % p[7] if elec else '') + ', follow %.2f' % p[-1], best.fun))
    # the notes' levels: by dynamic and by string (or anchor)
    ns = len(I['open']); K = [min(range(3), key=lambda i: abs([33, 80, 112][i] - a)) for a in v127]
    uu = np.where(v127 < 80, (v127 - 33) / 47, 1 + (v127 - 80) / 32)
    T = np.zeros((len(M), 3 + ns))
    for i, m in enumerate(M):
        t = np.clip(uu[i], 0, 2)
        T[i, 0], T[i, 1], T[i, 2] = max(0, 1 - t), 1 - abs(t - 1), max(0, t - 1)
        T[i, 3:] = m['W'][:ns]
    if single or I.get('levels') is False:
        P['lev'] = np.array(I['lev'], float); g = np.zeros(ns)
        for j in range(ns):
            w = T[:, 3 + j]
            if w.sum() > .3 and I.get('levels') is not False: g[j] = np.average(lev, weights=w)
        g -= np.median(g)
        P['gain'] = np.clip(g, -6, 6) * I.get('gaintrust', .5)
    else:
        w = np.ones(len(M))
        for _ in range(5):
            Z = np.vstack([T * w[:, None], np.hstack([np.zeros((ns, 3)), np.eye(ns) * .8]), np.hstack([np.eye(3) * 1e-3, np.zeros((3, ns))])])
            s = np.linalg.lstsq(Z, np.concatenate([lev * w, np.zeros(ns + 3)]), rcond=None)[0]; w = 1 / np.sqrt(1 + (np.abs(T @ s - lev) / 3) ** 2)
        P['lev'] = s[:3] - s[1] - 27; P['gain'] = s[3:]
        if P['lev'][0] > P['lev'][1] - 3: P['lev'][0] = P['lev'][1] - 3
        if P['lev'][2] < P['lev'][1] + 2: P['lev'][2] = P['lev'][1] + 2


def body(I, P, K=None, Q=None, seeds=3):
    """the response H drawn as damped modes of the box: each mode's frequency, damping and signed size, by gradient on
    log|H|. Dampings stay in what a box has (Q between I['Q'] of its lowest and highest modes)"""
    import torch
    torch.set_num_threads(4); torch.manual_seed(1)
    H = P['H']; have = P['Hhave'] > .15
    lo, hi = np.nonzero(have)[0][[0, -1]]; lo = max(lo, 6)
    f = HHZ[lo:hi + 1]; y = torch.tensor(H[lo:hi + 1]); w = torch.tensor(np.clip(np.convolve(P['Hhave'], np.ones(5) / 5, 'same')[lo:hi + 1], .1, 1))
    K = K or I.get('modes', 80)
    s = 2j * np.pi * torch.tensor(f)
    q0, q1, q2 = I.get('Q', (12, 28, 45))   # (the lowest a mode may have, where they start, the highest)
    best = None
    for seed in range(seeds):
        torch.manual_seed(seed)
        f0 = torch.tensor(np.geomspace(max(f[0] * .9, 40), f[-1] * 1.05, K))
        step = float(np.log(f[-1] * 1.05 / max(f[0] * .9, 40)) / K)
        a = torch.zeros(K, dtype=torch.float64, requires_grad=True); b = torch.zeros(K, dtype=torch.float64, requires_grad=True)
        amp = np.interp(np.log(f0.numpy()), np.log(f), H[lo:hi + 1])
        sg = torch.where(torch.rand(K) < .5, -1.0, 1.0).double()
        g = (sg * torch.tensor(10 ** (amp / 20)) * .8).clone().requires_grad_(True)
        opt = torch.optim.Adam([dict(params=[a, b], lr=.03), dict(params=[g], lr=float(g.abs().median()) * .02)])

        def build():
            fk = f0 * torch.exp(step * torch.tanh(a)); qk = q0 + (q2 - q0) * torch.sigmoid(b + np.log((q1 - q0) / (q2 - q1)))
            d = np.pi * fk / qk
            return fk, d
        for it in range(900):
            opt.zero_grad(); fk, d = build(); w0 = 2 * np.pi * fk
            Hm = ((2 * d * g)[None] * s[:, None] / (s[:, None] ** 2 + 2 * d[None] * s[:, None] + w0[None] ** 2)).sum(1)
            e = 20 * torch.log10(Hm.abs() + 1e-9) - y
            loss = (w * torch.sqrt(e * e + .25)).sum() / w.sum() + 2e-3 * (b ** 2).mean()
            loss.backward(); opt.step()
        v = float(loss)
        if best is None or v < best[0]: fk, d = build(); best = (v, fk.detach().numpy(), d.detach().numpy(), (2 * d * g).detach().numpy())
    v, fk, d, g = best
    o = np.argsort(fk)
    P['mHz'], P['mLoss'], P['mG'] = fk[o], d[o], g[o]; P['nMode'] = K
    print('  body: %d modes, the response to %.2f dB' % (K, v))


def glide(I, M, P):
    """cents sharp at the pluck of an mf note: the note's glide against its size squared"""
    c = [(m['glide'], 10 ** ((np.interp(m['vel'] * 127, [33, 80, 112], P['lev']) - P['lev'][1]) / 10), m['key']) for m in M if m['glide'] is not None and -5 < m['glide'] < 120 and len(m['p']) > 5]
    if len(c) < 5: P['glide'] = I.get('glide', 0); return
    g, s, k = map(np.array, zip(*c))
    r = np.median(g[s > .8] / s[s > .8]) if (s > .8).sum() > 3 else np.median(g / s)
    P['glide'] = float(np.clip(r, 0, 60)) if r > 1.0 else 0.0
    print('  glide: %.1f cents at mf' % P['glide'])


# ---------------------------------------------------------------- the numbers as the engine reads them
def floor(I, P):
    """every string loses to the air and inside itself, more the higher: where no partial was heard a fit is free to say it does
    not, and a silent fifty rang for ever. The least there may be, 1/s and 1/s a hertz"""
    a, b = I.get('least', (.12, 3e-4)); return dict(P, la=np.maximum(np.asarray(P['la'], float), a), lb=np.maximum(np.asarray(P['lb'], float), b))


def full(I, P):
    ns = len(I['open']); P = floor(I, P)
    pad = lambda a, n=NSTR: list(np.concatenate([np.asarray(a, float), np.zeros(n - len(a))])[:n])
    d = dict(strings=[ns], open=pad(I['open']), scale=[I.get('scale', .65)], frets=[I.get('frets', 0)], B0=pad(P['B0']), la=pad(P['la']), lb=pad(P['lb']), lc=pad(P['lc']),
             w=pad(P['w']), gain=pad(P['gain']), G=list(P['G']), hG=[P['hG']], H=list(P['H']), R=list(P['R']), polCents=[P.get('polCents', I.get('polCents', 1.0))],
             pluckM=[P['pluckM']], fc=list(P['fc']), lev=list(P['lev']), nBody=[0], bHz=[0] * 6, bQ=[0] * 6, bDb=[0] * 6,
             pickupM=[P.get('pickupM', 0)], pickHz=[P.get('pickHz', I.get('pickHz', 0))], pickQ=[P.get('pickQ', I.get('pickQ', 1))],
             symp=[P.get('symp', I.get('symp', 1))], relLoss=[I.get('relLoss', 30)], relMs=[I.get('relMs', 25)],
             burstDb=list(P.get('burstDb', [-200] * NBURST)), burstMs=[P.get('burstMs', 6)], burstDyn=list(P.get('burstDyn', [0, 0, 0])), riseK=[1],
             nMode=[int(P.get('nMode', 0))], mHz=pad(P.get('mHz', []), NBODY), mLoss=pad(P.get('mLoss', []), NBODY), mG=pad(P.get('mG', []), NBODY),
             course=[I.get('course', 1)], courseCents=[P.get('courseCents', I.get('courseCents', 0))], steep=[P.get('steep', 1)], struck=[P.get('struck', 0)], feed=list(P.get('feed', [0, 0, 0, 1, 0])), follow=[P.get('follow', 0)], fretLoss=list(P.get('fretLoss', [0, 0])), wide=[P.get('wide', 0)], blur=[P.get('blur', 0)], under=[P.get('under', 0)], glide=[P.get('glide', 0)], every=[1 if I.get('every') else 0], len=pad(I.get('len', [])), buzz=pad(P.get('buzz', [])), octave=pad(P.get('octave', [])))
    return {k: [float('%.5g' % v) for v in a] for k, a in d.items()}


def text(d, path):
    with open(path, 'w') as f:
        for k, a in d.items(): f.write('%s %d %s\n' % (k, len(a), ' '.join('%.7g' % v for v in a)))


def specs(I, N, M=None):
    out = []
    cents = {id(m): 0 for m in (M or [])}
    for i, n in enumerate(N):
        s = n.get('string'); neck = 0
        if s is not None and not I.get('every') and I.get('frets'): neck = float(np.clip((n['key'] - I['open'][s]) / I['frets'], 0, 1) * 127)
        out.append(dict(type='GUITAR', model=I['model'], key=n['key'], vel=n['vel'], posZ=neck, seed=i + 1, cents=n.get('cents', 0)))
    return out


def score(I, N, prof=None, probe='probe', secs=2.7, tag=''):
    args = []
    if prof is not None:
        p = os.path.join(lab.LAB, 'prof_%s%s.txt' % (I['name'], tag)); text(prof, p); args = ['--prof', str(I['model']), p]
    sps = specs(I, N)
    for s in sps: s['secs'] = secs
    R = lab.render(sps, probe, args=args)
    with lab.ThreadPoolExecutor(lab.JOBS) as ex: return list(ex.map(lambda a: lab.compare(a[0]['x'], a[1], a[0]['len'], a[0].get('noise')), zip(N, R)))


def summary(r): return ' '.join('%s %.2f' % (k, np.median([q[k] for q in r])) for k in ('E', 'ATT', 'SUS', 'TAIL', 'ENV', 'BAL'))


# ---------------------------------------------------------------- the search
def search(I, N, P, budget, verbose=True):
    """the pluck's corners and noise, the box's damping and tilt, the losses' scale: a small CMA-ES over renders"""
    fit = [n for n in N if not n['held']]
    rng = np.random.default_rng(1)
    if len(fit) > 42: fit = [fit[i] for i in np.linspace(0, len(fit) - 1, 42).astype(int)]
    names = ['fc0', 'fc1', 'fc2'] + ['b%d' % i for i in range(NBURST)] + ['bms', 'bd0', 'bd2', 'q', 'tilt', 'loss', 'hloss', 'R', 'glide', 'low', 'Rhi', 'hG', 'under', 'steep', 'symp', 'where']
    first = len(names); names += ['H%d' % i for i in range(9)] + ['G%d' % i for i in range(5)]
    tilts = 3 if I.get('tilts') else 0 # (losses that lean from the low strings to the high, where one scale for all will not do)
    if tilts: names += ['laT', 'lbT', 'wT']
    if I.get('feed'): names[first:first] = ['f0', 'f1', 'f2', 'f3', 'f4']; first += 5
    if I.get('buzz'): names[first:first] = ['z0', 'z2', 'z3', 'z4', 'z5']; first += 5  # (what the string touches: its swing, how far off that is, where, its loss, its softness)
    b0 = P.get('burstDb') if P.get('burstDb') is not None else [-34, -34, -36, -40, -44, -48, -54]
    # held: the contact stays near where it was set by hand. A search that takes a note's average has an easy way to be no
    # worse, which is to lift the string out of reach
    touch = [.12, .12, .06, .3, .2] if I.get('touch') == 'held' else [.4, .4, .3, .8, .7]
    x0 = np.zeros(first); at = lambda f, v: np.interp(np.log2(np.asarray(f, float) / 50), np.linspace(0, 8, len(v)), v)
    sig = np.array([.5] * 3 + [6.0] * NBURST + [.5, 3, 3, .35, 1.5, .25, .4, 4, .4, 4, 2, .5, 4, .3, .8, .15] + ([6, 3, .7, .4, .4] if I.get('feed') else []) + (touch if I.get('buzz') else []) + [2.0] * 9 + [.3] * 5 + [.5] * tilts)

    def apply(x):
        Q = dict(P); z = dict(zip(names, x * sig))
        Q['fc'] = np.clip(np.array(P['fc']) * np.exp([z['fc0'], z['fc1'], z['fc2']]), 80, 20000)
        Q['burstDb'] = np.clip(np.array(b0) + [z['b%d' % i] for i in range(NBURST)], -110, -14)
        Q['burstMs'] = float(np.clip(P.get('burstMs', 6) * np.exp(z['bms']), 2.5, 40)); Q['burstDyn'] = np.clip(np.array(P.get('burstDyn', [0, 0, 0])) + [z['bd0'], 0, z['bd2']], -12, 12)
        t = z['tilt'] * np.log2(HHZ / 1000) + z['low'] * np.clip(np.log2(200 / HHZ), 0, 2) + at(HHZ, [z['H%d' % i] for i in range(9)]); Q['H'] = P['H'] + t
        if P.get('nMode'):
            k = np.exp(z['q']); Q['mLoss'] = P['mLoss'] * k
            Q['mG'] = P['mG'] * k ** .5 * 10 ** (np.interp(np.log(P['mHz']), np.log(HHZ), t) / 20)
        if I.get('feed'): a = P['feed']; Q['feed'] = [float(a[0] * 10 ** (z['f0'] / 20)), a[1] + z['f1'], float(np.clip(a[2] * np.exp(z['f2']), 1, 300)), float(np.clip(a[3] + z['f3'], .1, 3)), float(np.clip(a[4] + z['f4'], 0, 2))]
        if I.get('buzz'): a = P['buzz']; Q['buzz'] = [float(np.clip(a[0] * np.exp(z['z0']), .02, 12)), a[1], float(np.clip(a[2] * np.exp(z['z2']), .01, 8)), float(np.clip(a[3] * np.exp(z['z3']), 0, .5)), float(np.clip(a[4] * np.exp(z['z4']), 0, 3)), float(np.clip(a[5] * np.exp(z['z5']), .02, 3))]
        Q['symp'] = float(np.clip(P.get('symp', I.get('symp', 1)) * np.exp(z['symp']), 0, 12)); Q['pluckM'] = float(P['pluckM'] * np.exp(z['where']))
        l = np.exp(z['loss']); h = np.exp(z['hloss'])
        Q['la'], Q['G'] = P['la'] * l, P['G'] * l * np.exp(at(GHZ, [z['G%d' % i] for i in range(5)])); Q['lb'], Q['lc'] = P['lb'] * h, P['lc'] * h
        if tilts: a = np.linspace(-1, 1, len(P['la'])); Q['la'], Q['lb'], Q['w'] = Q['la'] * np.exp(a * z['laT']), Q['lb'] * np.exp(a * z['lbT']), np.array(P['w']) * np.exp(a * z['wT'])
        Q['under'] = float(np.clip(P.get('under', 0) + 2 + z['under'], 0, 24)) if P.get('nMode') else 0; Q['steep'] = float(np.clip(P.get('steep', 1) + z['steep'], .6, 3))
        Q['R'] = np.clip(P['R'] + z['R'] + z['Rhi'] * np.maximum(np.log2(GHZ / 800), 0), -36, 12); Q['hG'] = float(np.clip((P['hG'] + .03) * np.exp(z['hG']), 0, 1)); Q['glide'] = P.get('glide', 0) * np.exp(z['glide'])
        return Q

    def cost(x, tag='a'):
        if len(x) < len(names): x = np.concatenate([x, np.zeros(len(names) - len(x))])
        r = score(I, fit, full(I, apply(x)), tag='_s%s' % tag)
        e = np.array([q['E'] + .25 * q['ATT'] for q in r])
        return float(np.mean(np.minimum(e, 25)) + .01 * (x ** 2).sum() + .02 * np.maximum(np.abs(x) - 3, 0).sum())
    d = len(x0); lam = 4 + int(3 * np.log(d)); mu = lam // 2
    w = np.log(mu + .5) - np.log(np.arange(1, mu + 1)); w /= w.sum(); mue = 1 / (w ** 2).sum()
    cc, cs = (4 + mue / d) / (d + 4 + 2 * mue / d), (mue + 2) / (d + mue + 5)
    c1 = 2 / ((d + 1.3) ** 2 + mue); cmu = min(1 - c1, 2 * (mue - 2 + 1 / mue) / ((d + 2) ** 2 + mue)); damp = 1 + 2 * max(0, np.sqrt((mue - 1) / (d + 1)) - 1) + cs
    m, s, C, pc, ps = x0.copy(), .5, np.eye(d), np.zeros(d), np.zeros(d); chi = np.sqrt(d) * (1 - 1 / (4 * d) + 1 / (21 * d * d))
    f0 = cost(x0, 'a'); best = (f0, x0.copy()); t0 = time.time(); gen = 0; ev = 1
    while time.time() - t0 < budget * .6:
        D, Bm = np.linalg.eigh(C); D = np.sqrt(np.maximum(D, 1e-12))
        Z = rng.standard_normal((lam, d)); Y = Z * D @ Bm.T; X = m + s * Y
        F = np.array([cost(x, 'a') for x in X]); o = np.argsort(F); ev += lam
        if F[o[0]] < best[0]: best = (F[o[0]], X[o[0]].copy())
        yw = w @ Y[o[:mu]]; m = m + s * yw
        ps = (1 - cs) * ps + np.sqrt(cs * (2 - cs) * mue) * (Bm @ ((Bm.T @ yw) / D))
        hs = np.linalg.norm(ps) / np.sqrt(1 - (1 - cs) ** (2 * (gen + 1))) < (1.4 + 2 / (d + 1)) * chi
        pc = (1 - cc) * pc + hs * np.sqrt(cc * (2 - cc) * mue) * yw
        C = (1 - c1 - cmu) * C + c1 * np.outer(pc, pc) + cmu * (Y[o[:mu]].T * w) @ Y[o[:mu]]
        s *= np.exp((cs / damp) * (np.linalg.norm(ps) / chi - 1)); gen += 1
        if s < .02: break
    fm = cost(m, 'a')
    if fm < best[0]: best = (fm, m)
    from drumfit import polish
    x = np.concatenate([best[1], np.zeros(len(names) - first)]); _, v, x = polish(cost, x, np.arange(len(names)), budget * .4); best = (v, x)
    if verbose: print('  search: %.2f to %.2f in %d renders (%d generations): %s' % (f0, best[0], ev, gen, ' '.join('%s %+.1f' % (a, b) for a, b in zip(names, best[1]) if abs(b) > 1)))
    return apply(best[1])


def loudness(I, N, P):
    """the levels moved together so a mf note over the instrument's middle is as loud as it should be (rms over the first half second)"""
    ks = np.linspace(I['open'][0] + 3, (I['open'][-1] + (I.get('frets') or 0) * .5), 9).astype(int)
    if I.get('every'): ks = np.linspace(np.quantile(I['open'], .2), np.quantile(I['open'], .85), 9).astype(int)
    sp_ = [dict(type='GUITAR', model=I['model'], key=int(k), vel=.63, secs=.6) for k in ks]
    p = os.path.join(lab.LAB, 'prof_%s_l.txt' % I['name']); text(full(I, P), p)
    now = [10 * np.log10((y[480:24480] ** 2).mean() + 1e-12) for y in lab.render(sp_, args=['--prof', str(I['model']), p])]
    want = I.get('loud', -26.0)
    if want == 'before': want = np.median([10 * np.log10((y[480:24480] ** 2).mean() + 1e-12) for y in lab.render(sp_, 'probe_before')])
    P['lev'] = np.array(P['lev']) + want - np.median(now)
    return want


def unheard(vels, P, soft=.45, hard=2.0):
    """a dynamic with no recording: the hand's corner goes as it does on the instruments recorded at every dynamic (their middle: under
    half of mf's at pp, twice at ff), what was heard kept where it was heard; and pp no more than 14 dB under mf"""
    v = np.asarray(vels); l = np.log(np.array(P['fc'], float)); u = float(np.median(np.clip(1 + (v[v > .55] * 127 - 80) / 32, 1, 2))) - 1 if (v > .55).any() else 0
    at = l[1] + (l[2] - l[1]) * u
    if (v > .8).sum() < 5: l[1] = at - u * np.log(hard); l[2] = l[1] + np.log(hard)
    if (v < .5).sum() < 5: l[0] = l[1] + np.log(soft); P['lev'] = list(P['lev']); P['lev'][0] = max(P['lev'][0], P['lev'][1] - 14)
    P['fc'] = np.exp(l); return P


def run(name, budget=240, ship=False):
    I = dict(INST[name], name=name); t0 = time.time()
    print('==', name, flush=True)
    N = []
    for s in I['sets']: N += lab.noise_floor(notes(s, most=I.get('most', 110), secs=I.get('secs', 5.0)))
    if 'filter' in I: N = [n for n in N if I['filter'](n)]
    for i, n in enumerate(N):
        if 'held' not in n: n['held'] = (n.get('split') != 'fit') if 'split' in n else (i % 5 == 2)
    import hashlib
    sig = hashlib.sha256(json.dumps([(n.get('src', ''), n['key'], round(n['vel'], 4), bool(n['held'])) for n in N]).encode()).hexdigest()[:12]
    pk = os.path.join(lab.LAB, 'meas_%s_%s.pkl' % (name, sig))
    if os.path.exists(pk) and '--again' not in sys.argv: M = pickle.load(open(pk, 'rb'))
    else: M = measure_all(N); pickle.dump(M, open(pk, 'wb'))
    for n, m in zip(N, M):
        c = 1200 * np.log2(m['f1'] / 440) - 100 * (m['key'] - 69); n['cents'] = float(c) if abs(c) < 90 else 0.0
    use = prepare(I, [m for m in M if not m['held']])
    P = {}
    stiffness(I, use, P); losses(I, use, P); pluck(I, use, P)
    P['H'] = P['H'] - np.interp(np.log2(500), np.log2(HHZ), P['H'])
    if I.get('modes', 80): body(I, P)
    glide(I, use, P)
    if I.get('feed'): P['feed'] = list(I['feed'])
    if I.get('buzz'): P['buzz'] = list(I['buzz'])
    P.update(I.get('fixed', {}))
    P['H'] = np.array(P['H'])
    if '--on' in sys.argv: # (from the fit already kept)
        q = json.load(open(os.path.join(FIT, name + '.json')))['prof']; m = int(q['nMode'][0]); P = {k: (np.array(v, float) if len(v) > 1 else v[0]) for k, v in q.items()}
        for k in ('mHz', 'mLoss', 'mG'): P[k] = P[k][:m]
        for k in ('la', 'lb', 'lc', 'w', 'gain', 'B0'): P[k] = P[k][:len(I['open'])]
        P['under'] -= 2; P['hG'] -= .03; P['open'] = I['open']
    if '--quiet' in sys.argv: P['buzz'] = []; I.pop('buzz', None)  # (the same instrument touching nothing: what the contact is worth)
    loudness(I, N, P)
    hold = [n for n in N if n['held']]
    before = score(I, hold, probe='probe_before') if I.get('was') else None
    if before: print('  held out, before:', summary(before), flush=True)
    print('  held out, measured:', summary(score(I, hold, full(I, P))), flush=True)
    P = unheard([n['vel'] for n in N], search(I, N, P, budget)); loudness(I, N, P)
    after = score(I, hold, full(I, P)); print('  held out, after:   ', summary(after)); print('  fitted, after:     ', summary(score(I, [n for n in N if not n['held']], full(I, P))), '(%.0f s)' % (time.time() - t0), flush=True)
    out = dict(name=name, model=I['model'], notes=[len(N) - len(hold), len(hold)], sets=I['sets'], before=summary(before) if before else None, after=summary(after), prof=full(I, P))
    if '--out' in sys.argv or not ship: json.dump(out, open(os.path.join(lab.LAB, 'fit_%s.json' % name), 'w'))
    if ship:
        old = os.path.join(FIT, name + '.json')
        ok = before is None or np.median([q['E'] for q in after]) < np.median([q['E'] for q in before])
        print('  ' + ('shipped' if ok else 'NOT shipped: the held-out notes are no nearer'))
        if ok: os.makedirs(FIT, exist_ok=True); json.dump(out, open(old, 'w'))
    return out


if __name__ == '__main__':
    a = sys.argv[1:]; b = float(a[a.index('--budget') + 1]) if '--budget' in a else 240
    for n in a:
        if n in INST: run(n, b, '--ship' in a)
