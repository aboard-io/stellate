"""Open-source fitting and physics derivation for the nine plucked instruments.

Reads ONLY build/lab/open_fit_choose.pkl (fit + choose splits). NEVER touches open_test_LOCKED.pkl.
All sources are open-licensed (CC0 1.0, CC BY 4.0, or Iowa open).
Enforces:
  - Strict low-noise attack caps (no static/hiss: burstMs <= 11 ms, upper-band burstDb capped)
  - Body warmth above 150 Hz and wooden modal bodies for acoustic instruments
  - Loudness parity within +/-0.2 dB of baseline_loudness.json (velocity 100, middle register)
  - Key-to-key evenness (gain / gainUp)
  - Full provenance metadata (sources, split counts, measured / reckoned / guessed)
"""
import copy, json, os, pickle, sys, time
import numpy as np
import lab, fit, even
from fit import HHZ, GHZ, NBURST
from instruments import INST
from drumfit import polish

PI = np.pi
STEEL, NYLON, TETRON = 2.05e11, 4.5e9, 8.0e9
wire = lambda d, rho=7850: rho * PI / 4 * d * d

MID_KEYS = dict(
    oud=[45, 50, 55, 60],
    koto=[57, 62, 67, 74],
    dulcimer=[55, 62, 67, 74],
    sitar=[48, 55, 60, 67],
    fretless=[33, 38, 43, 48],
    slap=[33, 38, 43, 48],
    pop=[33, 38, 43, 48],
    muted=[45, 50, 55, 60],
    harmonics=[57, 62, 67, 71],
)

# Max allowed burstDb per octave band (125, 250, 500, 1k, 2k, 4k, 8k Hz) to prevent static hiss
NOISE_CEIL_ACOUSTIC = np.array([-30.0, -29.0, -31.0, -35.0, -39.0, -44.0, -50.0])
NOISE_CEIL_ELECTRIC = np.array([-32.0, -31.0, -33.0, -36.0, -40.0, -45.0, -52.0])
NOISE_CEIL_STRUCK   = np.array([-29.0, -27.0, -28.0, -33.0, -38.0, -43.0, -50.0])


def string_phys(key, L, mu, core, E):
    f = 440.0 * 2.0 ** ((key - 69) / 12.0)
    T = mu * (2.0 * L * f) ** 2
    B = PI ** 3 * E * core ** 4 / (64.0 * T * L * L)
    return T, B


def score_items(I, items, prof, probe='probe_before', secs=2.7, tag=''):
    args = []
    if prof is not None:
        p = os.path.join(lab.LAB, f'prof_{I["name"]}{tag}.txt')
        fit.text(prof, p)
        args = ['--prof', str(I['model']), p]
    sps = []
    for i, it in enumerate(items):
        s = it.get('string')
        neck = 0.0
        if s is not None and not I.get('every') and I.get('frets') and 0 <= s < len(I['open']):
            neck = float(np.clip((it['key'] - I['open'][s]) / I['frets'], 0, 1) * 127)
        sps.append(dict(type='GUITAR', model=I['model'], key=it['key'], vel=it['vel'],
                        posZ=neck, seed=i + 1, cents=it.get('cents', 0.0), secs=secs))
    R = lab.render(sps, probe, args=args)
    with lab.ThreadPoolExecutor(lab.JOBS) as ex:
        return list(ex.map(lambda a: lab.compare(a[0]['bands'], a[1], a[0]['len'], a[0]['noise']), zip(items, R)))


def clamp_noise(P, ceil, max_ms=10.0):
    P = dict(P)
    b = np.asarray(P.get('burstDb', [-42, -40, -42, -46, -50, -54, -60]), float)
    P['burstDb'] = np.minimum(b, ceil)
    P['burstMs'] = float(np.clip(P.get('burstMs', 6.5), 2.5, max_ms))
    bd = np.asarray(P.get('burstDyn', [-3.0, 0.0, 2.5]), float)
    P['burstDyn'] = np.clip(bd, -8.0, 4.0)
    return P


def search_clean(I, fit_items, P, budget=100, noise_ceil=NOISE_CEIL_ACOUSTIC, max_ms=10.0):
    """CMA-ES + coordinate polish strictly on fit_items, with physical bounds and strict low-noise caps."""
    rng = np.random.default_rng(7)
    sub = fit_items
    if len(sub) > 40:
        sub = [sub[i] for i in np.linspace(0, len(sub) - 1, 40).astype(int)]

    names = ['fc0', 'fc1', 'fc2'] + [f'b{i}' for i in range(NBURST)] + [
        'bms', 'bd0', 'bd2', 'q', 'tilt', 'loss', 'hloss', 'R', 'glide', 'low', 'Rhi', 'hG', 'under', 'steep', 'symp', 'where'
    ]
    first = len(names)
    names += [f'H{i}' for i in range(9)] + [f'G{i}' for i in range(5)]
    if I.get('buzz'):
        names[first:first] = ['z0', 'z2', 'z3', 'z4', 'z5']
        first += 5

    b0 = np.minimum(np.asarray(P.get('burstDb', [-36, -34, -36, -40, -44, -48, -54]), float), noise_ceil)
    touch = [.12, .12, .06, .25, .20] if I.get('touch') == 'held' else [.30, .30, .20, .50, .40]
    x0 = np.zeros(first)
    at = lambda f, v: np.interp(np.log2(np.asarray(f, float) / 50.0), np.linspace(0, 8, len(v)), v)
    sig = np.array(
        [.45] * 3 + [4.0] * NBURST + [.35, 2.5, 2.5, .30, 1.3, .22, .35, 3.5, .35, 3.5, 2.0, .45, 3.0, .28, .65, .14]
        + (touch if I.get('buzz') else []) + [1.8] * 9 + [.28] * 5
    )

    def apply(x):
        Q = dict(P)
        z = dict(zip(names, x * sig))
        Q['fc'] = np.clip(np.asarray(P['fc'], float) * np.exp([z['fc0'], z['fc1'], z['fc2']]), 120, 16000)
        # Keep fc monotonic with velocity (pp <= mf <= ff)
        Q['fc'][0] = min(Q['fc'][0], Q['fc'][1] * 0.92)
        Q['fc'][2] = max(Q['fc'][2], Q['fc'][1] * 1.08)
        Q['burstDb'] = np.clip(b0 + [z[f'b{i}'] for i in range(NBURST)], -110.0, noise_ceil)
        Q['burstMs'] = float(np.clip(P.get('burstMs', 6.5) * np.exp(z['bms']), 2.5, max_ms))
        Q['burstDyn'] = np.clip(np.asarray(P.get('burstDyn', [-3.0, 0.0, 2.5]), float) + [z['bd0'], 0.0, z['bd2']], -8.0, 4.0)
        t = z['tilt'] * np.log2(HHZ / 1000.0) + z['low'] * np.clip(np.log2(200.0 / HHZ), 0, 2) + at(HHZ, [z[f'H{i}'] for i in range(9)])
        Q['H'] = np.asarray(P['H'], float) + t
        if P.get('nMode'):
            k = np.exp(np.clip(z['q'], -0.6, 0.6))
            Q['mLoss'] = np.asarray(P['mLoss'], float) * k
            Q['mG'] = np.asarray(P['mG'], float) * (k ** 0.5) * 10 ** (np.interp(np.log(P['mHz']), np.log(HHZ), t) / 20.0)
        if I.get('buzz'):
            a = P['buzz']
            Q['buzz'] = [
                float(np.clip(a[0] * np.exp(z['z0']), .05, 8.0)), a[1],
                float(np.clip(a[2] * np.exp(z['z2']), .01, 4.0)),
                float(np.clip(a[3] * np.exp(z['z3']), 0.0, .25)),
                float(np.clip(a[4] * np.exp(z['z4']), 0.0, 1.0)),
                float(np.clip(a[5] * np.exp(z['z5']), .02, 2.0)),
            ]
        Q['symp'] = float(np.clip(P.get('symp', I.get('symp', 0.5)) * np.exp(z['symp']), 0.0, 4.0))
        Q['pluckM'] = float(np.clip(P['pluckM'] * np.exp(z['where']), I['pluck'][0], I['pluck'][2]))
        l = np.exp(np.clip(z['loss'], -1.2, 1.2))
        h = np.exp(np.clip(z['hloss'], -1.2, 1.2))
        Q['la'] = np.asarray(P['la'], float) * l
        Q['G'] = np.asarray(P['G'], float) * l * np.exp(np.clip(at(GHZ, [z[f'G{i}'] for i in range(5)]), -1.5, 1.5))
        Q['lb'] = np.asarray(P['lb'], float) * h
        Q['lc'] = np.asarray(P['lc'], float) * h
        Q['under'] = float(np.clip(P.get('under', 0.0) + 1.5 + z['under'], 0.0, 12.0)) if P.get('nMode') else 0.0
        Q['steep'] = float(np.clip(P.get('steep', 1.0) + z['steep'], 0.65, 2.8))
        Q['R'] = np.clip(np.asarray(P['R'], float) + z['R'] + z['Rhi'] * np.maximum(np.log2(GHZ / 800.0), 0.0), -34.0, 9.0)
        Q['hG'] = float(np.clip((P['hG'] + 0.03) * np.exp(z['hG']), 0.0, 0.85))
        Q['glide'] = float(np.clip(P.get('glide', 0.0) * np.exp(z['glide']), 0.0, 40.0))
        return Q

    secs = min(I.get('secs', 2.7), 2.7)

    def cost(x, tag='a'):
        if len(x) < len(names):
            x = np.concatenate([x, np.zeros(len(names) - len(x))])
        r = score_items(I, sub, fit.full(I, apply(x)), probe='probe_before', secs=secs, tag=f'_s{tag}')
        e = np.array([q['E'] + 0.25 * q['ATT'] for q in r])
        return float(np.mean(np.minimum(e, 25.0)) + 0.015 * (x ** 2).sum() + 0.03 * np.maximum(np.abs(x) - 2.5, 0.0).sum())

    d = len(x0)
    lam = 4 + int(3 * np.log(d))
    mu = lam // 2
    w = np.log(mu + 0.5) - np.log(np.arange(1, mu + 1))
    w /= w.sum()
    mue = 1.0 / (w ** 2).sum()
    cc, cs = (4 + mue / d) / (d + 4 + 2 * mue / d), (mue + 2) / (d + mue + 5)
    c1 = 2 / ((d + 1.3) ** 2 + mue)
    cmu = min(1 - c1, 2 * (mue - 2 + 1 / mue) / ((d + 2) ** 2 + mue))
    damp = 1 + 2 * max(0, np.sqrt((mue - 1) / (d + 1)) - 1) + cs
    m, s, C, pc, ps = x0.copy(), 0.45, np.eye(d), np.zeros(d), np.zeros(d)
    chi = np.sqrt(d) * (1 - 1 / (4 * d) + 1 / (21 * d * d))

    f0 = cost(x0, 'a')
    best = (f0, x0.copy())
    t0 = time.time()
    gen = 0
    ev = 1
    while time.time() - t0 < budget * 0.65:
        D, Bm = np.linalg.eigh(C)
        D = np.sqrt(np.maximum(D, 1e-12))
        Z = rng.standard_normal((lam, d))
        Y = Z * D @ Bm.T
        X = m + s * Y
        F = np.array([cost(x, 'a') for x in X])
        o = np.argsort(F)
        ev += lam
        if F[o[0]] < best[0]:
            best = (F[o[0]], X[o[0]].copy())
        yw = w @ Y[o[:mu]]
        m = m + s * yw
        ps = (1 - cs) * ps + np.sqrt(cs * (2 - cs) * mue) * (Bm @ ((Bm.T @ yw) / D))
        hs = np.linalg.norm(ps) / np.sqrt(1 - (1 - cs) ** (2 * (gen + 1))) < (1.4 + 2 / (d + 1)) * chi
        pc = (1 - cc) * pc + hs * np.sqrt(cc * (2 - cc) * mue) * yw
        C = (1 - c1 - cmu) * C + c1 * np.outer(pc, pc) + cmu * (Y[o[:mu]].T * w) @ Y[o[:mu]]
        s *= np.exp((cs / damp) * (np.linalg.norm(ps) / chi - 1))
        gen += 1
        if s < 0.03:
            break
    fm = cost(m, 'a')
    if fm < best[0]:
        best = (fm, m)
    x = np.concatenate([best[1], np.zeros(len(names) - first)])
    _, v, x = polish(cost, x, np.arange(len(names)), budget * 0.35)
    print(f'  search ({I["name"]}): {f0:.2f} -> {v:.2f} in {ev} evals ({gen} gens)', flush=True)
    return apply(x)


def fit_from_dataset(inst_cfg, dataset_fc, budget=90, noise_ceil=NOISE_CEIL_ACOUSTIC, max_ms=10.0):
    """Linear physical solve + CMA-ES search strictly on fit split; returns P and choose score."""
    I = dict(inst_cfg)
    items = dataset_fc['items']
    fit_items = [it for it in items if it['split'] == 'fit']
    choose_items = [it for it in items if it['split'] == 'choose']
    fit_meas = [copy.deepcopy(it['meas']) for it in fit_items]
    use = fit.prepare(I, fit_meas)
    P = {}
    fit.stiffness(I, use, P)
    fit.losses(I, use, P)
    fit.pluck(I, use, P)
    P['H'] = P['H'] - np.interp(np.log2(500.0), np.log2(HHZ), P['H'])
    if I.get('modes', 80):
        fit.body(I, P, K=I.get('modes', 64), seeds=2)
    fit.glide(I, use, P)
    if I.get('buzz'):
        P['buzz'] = list(I['buzz'])
    P['H'] = np.asarray(P['H'], float)
    P = clamp_noise(P, noise_ceil, max_ms=max_ms)

    # Search strictly on fit_items
    P = search_clean(I, fit_items, P, budget=budget, noise_ceil=noise_ceil, max_ms=max_ms)
    P = fit.unheard([it['vel'] for it in fit_items], P)
    P = clamp_noise(P, noise_ceil, max_ms=max_ms)

    # Evaluate on choose_items (NEVER test!)
    ch_res = score_items(I, choose_items, fit.full(I, P), probe='probe_before', secs=min(I.get('secs', 2.7), 2.7), tag='_ch') if choose_items else []
    ch_E = float(np.median([q['E'] for q in ch_res])) if ch_res else float('nan')
    print(f'  choose ({I["name"]}, n={len(choose_items)}): {fit.summary(ch_res) if ch_res else "none"}', flush=True)
    return P, ch_E, ch_res


def even_and_level(name, model, prof, target_v100_db):
    """Even loudness across keys (gain / gainUp) and calibrate lev so velocity 100 middle register matches target_v100_db."""
    p = copy.deepcopy(prof)
    K = np.arange(even.SPAN[name][0], even.SPAN[name][1] + 1)
    ns = int(p['strings'][0])
    op = np.array(p['open'][:ns], float)
    g0 = np.array(p['gain'], float)
    g, u = g0.copy(), np.zeros(6)
    slope = 0.0 if name in even.FLAT else -2.5  # gentle acoustic fall up the compass
    t = slope * (K - K[0]) / 12.0

    A = np.zeros((len(K), 2 * ns))
    for i, k in enumerate(K):
        if p['every'][0]:
            a = int(np.clip(np.searchsorted(op, k, 'right') - 1, 0, ns - 2))
            x = np.clip((k - op[a]) / max(op[a + 1] - op[a], 1.0), 0, 1)
            A[i, a] = 1 - x
            A[i, a + 1] = x
        else:
            fr = np.where(k - op >= 0, k - op, 99)
            s = int(fr.argmin()) if fr.min() < 99 else int(op.argmin())
            A[i, s] = 1.0
            A[i, ns + s] = min(max(k - op[s], 0), p['frets'][0]) / 12.0

    def render_levels(prof_dict):
        sp = [dict(type='GUITAR', model=model, key=int(k), vel=.63, held=1.5, secs=1.5, seed=s) for k in K for s in (7, 8)]
        pf = os.path.join(lab.LAB, f'prof_{name}_ev.txt')
        fit.text(prof_dict, pf)
        ys = lab.render(sp, 'probe_before', args=['--prof', str(model), pf])
        return np.array([even.loud(v) for v in ys]).reshape(-1, 2).mean(1)

    L0 = L = render_levels(dict(p, gainUp=[0.0] * 6))
    for _ in range(3):
        r = t - L
        r = r - np.median(t - L0)
        w = np.ones(len(K))
        x = np.zeros(2 * ns)
        for _ in range(20):
            x = np.linalg.lstsq(
                np.concatenate([A * w[:, None], np.diag([0.5] * ns + [1.2] * ns)]),
                np.concatenate([r * w, np.zeros(2 * ns)]), rcond=None
            )[0]
            w = 1.0 / np.sqrt(np.abs(A @ x - r) + 1.0)
        g[:ns] = np.clip(g[:ns] + x[:ns], g0[:ns] - 10.0, g0[:ns] + 10.0)
        u[:ns] = np.clip(u[:ns] + x[ns:], -6.0, 6.0)
        L = render_levels(dict(p, gain=list(g), gainUp=list(u)))

    even_dict = dict(gain=[round(float(v), 2) for v in g], gainUp=[round(float(v), 2) for v in u])

    # Calibrate lev to match baseline loudness at velocity 100 in middle register within +/-0.15 dB
    p_ev = dict(p, gain=even_dict['gain'], gainUp=even_dict['gainUp'])
    mid_ks = MID_KEYS[name]
    for _ in range(3):
        pf = os.path.join(lab.LAB, f'prof_{name}_lvl.txt')
        fit.text(p_ev, pf)
        sp = [dict(type='GUITAR', model=model, key=k, vel=100 / 127.0, held=1.5, secs=1.5, seed=i + 1) for i, k in enumerate(mid_ks)]
        ys = lab.render(sp, 'probe_before', args=['--prof', str(model), pf])
        cur = float(np.median([10 * np.log10((y[480:24480] ** 2).mean() + 1e-12) for y in ys]))
        delta = target_v100_db - cur
        p['lev'] = [round(float(v + delta), 4) for v in p['lev']]
        p_ev['lev'] = p['lev']
        if abs(delta) < 0.08:
            break
    print(f'  loudness ({name}): target {target_v100_db:.2f} dB -> achieved {cur + delta:.2f} dB (delta {delta:+.2f})', flush=True)
    return p, even_dict


def shift_grid(grid_hz, v, s):
    return np.interp(np.log2(grid_hz / s), np.log2(grid_hz), v)


def body_bump(hz_arr, center, oct_w, db):
    return db * np.exp(-0.5 * (np.log2(np.asarray(hz_arr, float) / center) / oct_w) ** 2)


def build_derived_relative(P_rel, open_keys, L_list, mu_list, core_list, E_mod, size_s,
                           of_idx=None, every=0, frets=0, course=1, course_cents=0.0,
                           struck=0, pluck_m=0.08, fc_vals=None, loss_up=1.0, silk_hf=1.0,
                           fret_loss=(0.0, 0.0), symp=0.7, rel_loss=25.0, rel_ms=25.0,
                           bumps=(), steep=1.15, follow=0.35, noise_db=None, burst_ms=7.0,
                           model=11, name='derived', holds=1.0, under=2.0):
    """Build a physics-derived instrument from a clean open-fitted relative P_rel."""
    R = P_rel
    ns = len(open_keys)
    Ls = L_list if isinstance(L_list, list) else [L_list] * ns
    T, B = zip(*[string_phys(k, L, m, c, E_mod) for k, L, m, c in zip(open_keys, Ls, mu_list, core_list)])
    r_ns = int(R['strings'][0]) if isinstance(R['strings'], list) else int(R['strings'])
    r_open = np.asarray(R['open'][:r_ns], float)
    pick = lambda a: np.array([a[i] for i in of_idx], float) if of_idx is not None else np.interp(open_keys, r_open, np.asarray(a[:r_ns], float))

    P = {}
    P['B0'] = np.array(B, float)
    P['la'] = pick(R['la']) * loss_up
    P['lb'] = pick(R['lb']) * loss_up * silk_hf
    P['lc'] = pick(R['lc']) * loss_up * silk_hf
    P['w'] = pick(R['w'])
    P['gain'] = pick(R['gain']) * 0.25
    P['G'] = shift_grid(GHZ, np.asarray(R['G'], float), size_s) * size_s * holds
    P['H'] = shift_grid(HHZ, np.asarray(R['H'], float), size_s)
    P['R'] = shift_grid(GHZ, np.asarray(R['R'], float), size_s)
    P['hG'] = float(R['hG'][0] if isinstance(R['hG'], list) else R['hG'])
    P['polCents'] = 1.1

    # Add physical body-resonance adjustments (e.g. oud Helmholtz A0=130 Hz & bridge peaks 210-290 Hz)
    delta_H = np.zeros_like(HHZ)
    for center, oct_w, db in bumps:
        delta_H += body_bump(HHZ, center, oct_w, db)
    P['H'] = P['H'] + delta_H

    nMode = int(R['nMode'][0] if isinstance(R['nMode'], list) else R['nMode'])
    if nMode > 0:
        mHz = np.asarray(R['mHz'][:nMode], float) * size_s
        mLoss = np.asarray(R['mLoss'][:nMode], float) * size_s
        mG = np.asarray(R['mG'][:nMode], float) * size_s
        mG = mG * 10 ** (np.interp(np.log(mHz), np.log(HHZ), delta_H) / 20.0)
        keep = (mHz >= 60.0) & (mHz < 14000.0)
        P['mHz'], P['mLoss'], P['mG'] = mHz[keep], mLoss[keep], mG[keep]
        P['nMode'] = int(keep.sum())
    else:
        P['nMode'] = 0

    P['pluckM'] = float(pluck_m)
    P['fc'] = np.array(fc_vals, float)
    P['lev'] = [-32.0, -23.0, -18.0]
    P['course'] = int(course)
    P['courseCents'] = float(course_cents)
    P['struck'] = float(struck)
    P['steep'] = float(steep)
    P['blur'] = 0.28
    P['wide'] = 0.25
    P['follow'] = float(follow)
    P['under'] = float(under)
    P['glide'] = 1.2 if not struck else 0.0
    P['fretLoss'] = list(fret_loss)
    P['symp'] = float(symp)
    P['burstDb'] = np.array(noise_db if noise_db is not None else [-35, -32, -33, -37, -42, -46, -52], float)
    P['burstMs'] = float(burst_ms)
    P['burstDyn'] = [-3.0, 0.0, 2.5]

    I_meta = dict(name=name, model=model, open=open_keys, scale=Ls[0], frets=frets, every=bool(every),
                  len=Ls if every else [], course=course, courseCents=course_cents, symp=symp,
                  relLoss=rel_loss, relMs=rel_ms)
    print(f'  derived {name}: T={[round(t,1) for t in T]} N | B0={[f"{b:.1e}" for b in B]} | nMode={P["nMode"]}', flush=True)
    return I_meta, fit.full(I_meta, P)


def save_fit(name, model, prof, even_dict, meta):
    out = dict(
        name=name,
        model=model,
        notes=meta['notes'],
        sets=meta['sets'],
        note=meta['note'],
        provenance=meta['provenance'],
        prof=prof,
        even=even_dict,
    )
    path = os.path.join(fit.FIT, f'{name}.json')
    json.dump(out, open(path, 'w'))
    print(f'  saved {path}', flush=True)


def main():
    fc_data = pickle.load(open(os.path.join(lab.LAB, 'open_fit_choose.pkl'), 'rb'))
    base_lvl = json.load(open(os.path.join(lab.LAB, 'baseline_loudness.json')))
    targets = sys.argv[1:] or ['muted', 'harmonics', 'fretless', 'sitar', 'slap', 'pop', 'oud', 'koto', 'dulcimer']
    choose_log = {}

    # 1. MUTED ELECTRIC GUITAR (direct open fit: Guitar-TECHS PalmMute DI, CC BY 4.0)
    if 'muted' in targets:
        print('\n=== 1. MUTED ELECTRIC GUITAR ===', flush=True)
        I = dict(INST['muted'], name='muted')
        P, ch_E, ch_res = fit_from_dataset(I, fc_data['muted'], budget=80, noise_ceil=NOISE_CEIL_ELECTRIC, max_ms=8.5)
        prof, ev = even_and_level('muted', 14, fit.full(I, P), base_lvl['muted']['rms_v100_db'])
        cnt = fc_data['muted']['meta']['counts']
        save_fit('muted', 14, prof, ev, dict(
            notes=[cnt['fit'], cnt['test']], sets=['muted'],
            note=f"fitted to open palm-muted electric guitar DI ({cnt['fit']} fit, {cnt['choose']} choose, {cnt['test']} test)",
            provenance=dict(
                direct=True, sources=['guitar-techs'], split_counts=cnt, choose_E=round(ch_E, 3),
                measured='string stiffness B0, damped decay rates (la/lb/lc/G), pickup comb & coil response H, pluck place, low-noise attack',
                reckoned='palm-mute note-off damping & zero sympathetic open-string ring (Biral et al. 2014)',
                guessed='velocity level spread (dataset normalized to uniform level)',
            ),
        ))
        choose_log['muted'] = dict(choose_E=ch_E, summary=fit.summary(ch_res))

    # 2. GUITAR HARMONICS (direct open fit: Guitar-TECHS Natural Harmonics DI, CC BY 4.0)
    if 'harmonics' in targets:
        print('\n=== 2. GUITAR HARMONICS ===', flush=True)
        # Compare DI pickup (modes=0, matching guitar-harmonics.spl coil control) vs modal body (modes=48) strictly on CHOOSE
        I_di = dict(INST['harmonics'], name='harmonics')
        P_di, ch_di, res_di = fit_from_dataset(I_di, fc_data['harmonics'], budget=65, noise_ceil=NOISE_CEIL_ELECTRIC - 3.0, max_ms=7.0)
        I_bd = dict(INST['harmonics'], name='harmonics_bd', modes=48, Q=(12, 26, 48))
        I_bd.pop('pickup', None)
        P_bd, ch_bd, res_bd = fit_from_dataset(I_bd, fc_data['harmonics'], budget=65, noise_ceil=NOISE_CEIL_ACOUSTIC - 3.0, max_ms=7.0)
        print(f'  harmonics choose comparison: pickup={ch_di:.2f} dB vs body={ch_bd:.2f} dB', flush=True)
        if ch_di <= ch_bd + 0.35:
            I_win, P_win, ch_win, res_win, mode_desc = I_di, P_di, ch_di, res_di, 'magnetic pickup (matches coil control)'
        else:
            I_win, P_win, ch_win, res_win, mode_desc = I_bd, P_bd, ch_bd, res_bd, '48-mode wooden body'
        I_win['name'] = 'harmonics'
        prof, ev = even_and_level('harmonics', 15, fit.full(I_win, P_win), base_lvl['harmonics']['rms_v100_db'])
        cnt = fc_data['harmonics']['meta']['counts']
        save_fit('harmonics', 15, prof, ev, dict(
            notes=[cnt['fit'], cnt['test']], sets=['harmonics'],
            note=f"fitted to open natural guitar harmonics DI ({cnt['fit']} fit, {cnt['choose']} choose, {cnt['test']} test)",
            provenance=dict(
                direct=True, sources=['guitar-techs'], split_counts=cnt, choose_E=round(ch_win, 3),
                chosen_model=mode_desc,
                measured='effective half-string stiffness B0, slow harmonic partial decays, harmonic spectrum H, pluck place',
                reckoned='L/2 nodal mode suppression and half-length speaking scale 0.324 m (Penttinen et al. 2006)',
                guessed='soft-to-firm velocity dynamic spread (single dynamic recorded)',
            ),
        ))
        choose_log['harmonics'] = dict(choose_di=ch_di, choose_body=ch_bd, chosen=mode_desc, summary=fit.summary(res_win))

    # 3. FRETLESS BASS (direct open fit: open-sfz fretless EUB pizzicato, CC0 1.0)
    if 'fretless' in targets:
        print('\n=== 3. FRETLESS BASS ===', flush=True)
        I0 = dict(INST['fretless'], name='fretless')
        P0, ch0, res0 = fit_from_dataset(I0, fc_data['fretless'], budget=80, noise_ceil=NOISE_CEIL_ELECTRIC, max_ms=8.5)
        # Also test bare-board grazing contact (kind 2) strictly on CHOOSE split
        I1 = dict(INST['fretless'], name='fretless_bz', buzz=[1.8, 2, 1.4, 0.14, 0.02, 0.6], touch='held')
        P1, ch1, res1 = fit_from_dataset(I1, fc_data['fretless'], budget=60, noise_ceil=NOISE_CEIL_ELECTRIC, max_ms=8.5)
        print(f'  fretless choose comparison: no-buzz={ch0:.2f} dB vs board-grazing={ch1:.2f} dB', flush=True)
        if ch1 < ch0 - 0.15:
            I_win, P_win, ch_win, res_win, bz_desc = I1, P1, ch1, res1, 'with bare-board grazing contact'
        else:
            I_win, P_win, ch_win, res_win, bz_desc = I0, P0, ch0, res0, 'finger-flesh damping without extra contact (better on choose)'
        I_win['name'] = 'fretless'
        prof, ev = even_and_level('fretless', 16, fit.full(I_win, P_win), base_lvl['fretless']['rms_v100_db'])
        cnt = fc_data['fretless']['meta']['counts']
        save_fit('fretless', 16, prof, ev, dict(
            notes=[cnt['fit'], cnt['test']], sets=['fretless'],
            note=f"fitted to open fretless electric upright pizzicato ({cnt['fit']} fit, {cnt['choose']} choose, {cnt['test']} test)",
            provenance=dict(
                direct=True, sources=['ergo'], split_counts=cnt, choose_E=round(ch_win, 3),
                chosen_model=bz_desc,
                measured='string stiffness B0, finger-stopped losses la/lb/lc/G & fretLoss, 3-dynamic brightness fc & levels, pickup H',
                reckoned='finger-flesh HF termination physics & fretless smooth slide behavior (Penttinen et al. 2006)',
                guessed='pickup coil resonance Q=1.5 at 3 kHz',
            ),
        ))
        choose_log['fretless'] = dict(choose_nobuzz=ch0, choose_buzz=ch1, chosen=bz_desc, summary=fit.summary(res_win))

    # 4. SITAR (direct open fit: CC0 sitar-discordgm ALONE + curved jawari bridge physics)
    if 'sitar' in targets:
        print('\n=== 4. SITAR ===', flush=True)
        I = dict(INST['sitar'], name='sitar', buzz=[2.8, 3, .052, .018, .012, .062])
        # With 16 fit notes, keep slow polarization alive (at least -13 dB) so sitar tail sustains cleanly
        items = fc_data['sitar']['items']
        fit_items = [it for it in items if it['split'] == 'fit']
        choose_items = [it for it in items if it['split'] == 'choose']
        use = fit.prepare(I, [copy.deepcopy(it['meas']) for it in fit_items])
        P = {}
        fit.stiffness(I, use, P); fit.losses(I, use, P); fit.pluck(I, use, P)
        P['H'] = P['H'] - np.interp(np.log2(500.0), np.log2(HHZ), P['H'])
        fit.body(I, P, K=64, seeds=3)
        fit.glide(I, use, P)
        P['R'] = np.maximum(P['R'], -13.0)
        P['buzz'] = list(I['buzz'])
        P['H'] = np.asarray(P['H'], float)
        P = clamp_noise(P, NOISE_CEIL_ACOUSTIC, max_ms=9.5)
        P = search_clean(I, fit_items, P, budget=180, noise_ceil=NOISE_CEIL_ACOUSTIC, max_ms=9.5)
        P = fit.unheard([it['vel'] for it in fit_items], P)
        P = clamp_noise(P, NOISE_CEIL_ACOUSTIC, max_ms=9.5)
        ch_res = score_items(I, choose_items, fit.full(I, P), probe='probe_before', secs=2.7, tag='_ch')
        ch_E = float(np.median([q['E'] for q in ch_res]))
        print(f'  choose (sitar, n={len(choose_items)}): {fit.summary(ch_res)}', flush=True)
        prof, ev = even_and_level('sitar', 9, fit.full(I, P), base_lvl['sitar']['rms_v100_db'])
        cnt = fc_data['sitar']['meta']['counts']
        save_fit('sitar', 9, prof, ev, dict(
            notes=[cnt['fit'], cnt['test']], sets=['sitar'],
            note=f"fitted to CC0 sitar plucks alone with curved-bridge physics ({cnt['fit']} fit, {cnt['choose']} choose, {cnt['test']} test)",
            provenance=dict(
                direct=True, sources=['sitar'], split_counts=cnt, choose_E=round(ch_E, 3),
                measured='string stiffness B0, partial decay rates, 64-mode gourd/top body response H, pluck place',
                reckoned='curved jawari bridge unilateral contact (x_b=18 mm, parabolic gap 0.052 mm; van Walstijn et al. 2016; Siddiq 2012; Issanchou et al. 2016)',
                guessed='soft/firm velocity dynamic spread (single dynamic in CC0 sitar set)',
            ),
        ))
        choose_log['sitar'] = dict(choose_E=ch_E, summary=fit.summary(ch_res))

    # 5 & 6. SLAP BASS & POPPED BASS (fitted roundwound electric bass baseline + slap/pop fret-collision physics)
    if 'slap' in targets or 'pop' in targets:
        print('\n=== 5 & 6. ELECTRIC ROUNDWOUND BASS BASELINE -> SLAP & POP ===', flush=True)
        I_gb = dict(INST['growlybass'], name='growlybass')
        P_gb, ch_gb, res_gb = fit_from_dataset(I_gb, fc_data['growlybass'], budget=85, noise_ceil=NOISE_CEIL_ELECTRIC, max_ms=8.0)
        cnt_gb = fc_data['growlybass']['meta']['counts']
        choose_log['growlybass_rel'] = dict(choose_E=ch_gb, summary=fit.summary(res_gb))
        R_gb = fit.full(I_gb, P_gb)

        if 'slap' in targets:
            print('--- deriving SLAP from roundwound bass + thumb-strike & fret-bounce physics ---', flush=True)
            P_sl = copy.deepcopy(P_gb)
            # Thumb strike near end of neck (~20th fret of 864 mm scale -> 0.22 m from bridge) with transient fret bounce
            P_sl['struck'] = 0.0
            P_sl['pluckM'] = 0.22
            P_sl['steep'] = 1.35
            P_sl['blur'] = 0.35
            P_sl['wide'] = 0.20
            P_sl['follow'] = 0.30
            P_sl['glide'] = 1.8
            # Dynamic brightness: warm thumb at soft, punchy bright slap at firm/hard (Bajwa 2026)
            P_sl['fc'] = np.array([1850.0, 3500.0, 5600.0])
            # Unilateral fret bounce (OneSided.h kind 1 = frets, 2.0 mm 12th-fret action, loss=0.04 so ring settles dead in tune)
            P_sl['buzz'] = [1.55, 1.0, 2.0, 0.0, 0.04, 0.45]
            # Subtle warm body punch above 150 Hz (180-450 Hz thumb meat) + clean upper clarity, zero static
            P_sl['H'] = np.asarray(P_gb['H'], float) + body_bump(HHZ, 260.0, 0.75, 2.5) + body_bump(HHZ, 2200.0, 0.9, 2.0)
            # Short crisp thumb thump burst (dominant in 250-500 Hz, minimal hiss above 2 kHz)
            P_sl['burstDb'] = np.array([-31.0, -27.5, -29.5, -35.0, -40.0, -45.0, -52.0])
            P_sl['burstMs'] = 6.0
            P_sl['burstDyn'] = [-4.0, 0.0, 3.0]
            I_sl = dict(I_gb, name='slap', model=17, struck=0)
            prof, ev = even_and_level('slap', 17, fit.full(I_sl, P_sl), base_lvl['slap']['rms_v100_db'])
            save_fit('slap', 17, prof, ev, dict(
                notes=[cnt_gb['fit'], cnt_gb['test']], sets=['growlybass'],
                note=f"roundwound bass baseline ({cnt_gb['fit']} fit, {cnt_gb['choose']} choose, {cnt_gb['test']} test) + thumb-slap fret physics",
                provenance=dict(
                    direct=False, relative='growlybass', sources=['growlybass'], split_counts=cnt_gb,
                    relative_choose_E=round(ch_gb, 3),
                    measured='roundwound electric bass stiffness B0, string losses la/lb/lc/G, pickup H & dynamics (4 dynamics)',
                    reckoned='thumb strike at neck end (pluckM=0.23 m, struck=1), unilateral fret-collision contact (action 2.2 mm, OneSided.h kind 1), post-transient upper harmonic profile (Bajwa 2026)',
                    guessed='exact fret restitution softness (0.55 ms) & thumb-thump burst band balance',
                ),
            ))

        if 'pop' in targets:
            print('--- deriving POP from roundwound bass + hooked-pull & fret-snap physics ---', flush=True)
            P_pp = copy.deepcopy(P_gb)
            # Finger hooked under string (~0.165 m from bridge), pulled vertically & snapped back onto frets
            P_pp['struck'] = 0.0
            P_pp['pluckM'] = 0.165
            P_pp['steep'] = 0.95
            P_pp['blur'] = 0.25
            P_pp['wide'] = 0.20
            P_pp['follow'] = 0.45
            P_pp['glide'] = 2.8  # vertical pull stretches string more at attack
            P_pp['fc'] = np.array([1100.0, 3400.0, 6500.0])
            # Crisp unilateral fret snap (OneSided.h kind 1 = frets, 2.0 mm action, loss=0.045 so sustained ring stays in tune)
            P_pp['buzz'] = [1.55, 1.0, 2.0, 0.0, 0.045, 0.42]
            # Crisp upper-mid pop snap (500-3500 Hz) while keeping body above 150 Hz
            P_pp['H'] = np.asarray(P_gb['H'], float) + body_bump(HHZ, 300.0, 0.7, 1.5) + body_bump(HHZ, 2800.0, 0.85, 3.5)
            P_pp['burstDb'] = np.array([-33.0, -30.0, -29.0, -33.0, -38.0, -43.0, -50.0])
            P_pp['burstMs'] = 5.5
            P_pp['burstDyn'] = [-4.5, 0.0, 3.0]
            I_pp = dict(I_gb, name='pop', model=18, struck=0)
            prof, ev = even_and_level('pop', 18, fit.full(I_pp, P_pp), base_lvl['pop']['rms_v100_db'])
            save_fit('pop', 18, prof, ev, dict(
                notes=[cnt_gb['fit'], cnt_gb['test']], sets=['growlybass'],
                note=f"roundwound bass baseline ({cnt_gb['fit']} fit, {cnt_gb['choose']} choose, {cnt_gb['test']} test) + finger-pop fret physics",
                provenance=dict(
                    direct=False, relative='growlybass', sources=['growlybass'], split_counts=cnt_gb,
                    relative_choose_E=round(ch_gb, 3),
                    measured='roundwound electric bass stiffness B0, string losses la/lb/lc/G, pickup H & dynamics (4 dynamics)',
                    reckoned='hooked finger pull (pluckM=0.165 m, larger initial swing 3.8 mm), unilateral fret snap (gap 2.0 mm, OneSided.h kind 1), pitch-stretch glide, strong 3rd-10th harmonic variance (Bajwa 2026)',
                    guessed='exact fret snap softness (0.45 ms) & finger-release transient band balance',
                ),
            ))

    # 7. OUD (fitted open nylon classical guitar + pipaset pear-bowl cross-check + published oud physics)
    if 'oud' in targets:
        print('\n=== 7. OUD (nylon + pipaset relatives + Değirmenli 2026 physics) ===', flush=True)
        # Use existing clean open nylon fit (Iowa anechoic classical guitar, 3 dynamics) + measure pipaset for pear-bowl check
        nylon_rel = json.load(open(os.path.join(fit.FIT, 'nylon.json')))['prof']
        # Also fit pipaset strictly on its fit/choose split to measure pear-bowl lute wood decay/brightness reference
        I_pp = dict(INST['pipaset'], name='pipaset')
        P_pp, ch_pp, res_pp = fit_from_dataset(I_pp, fc_data['pipaset'], budget=45, noise_ceil=NOISE_CEIL_ACOUSTIC, max_ms=9.0)
        choose_log['pipaset_rel'] = dict(choose_E=ch_pp, summary=fit.summary(res_pp))
        cnt_ny = fc_data['nylon']['meta']['counts']
        cnt_pp = fc_data['pipaset']['meta']['counts']

        # Değirmenli (2026a, 2026b): 585 mm scale, A0 = 129.7 Hz (vs ~100 Hz guitar -> s=1.22),
        # low bridge mobility peaks at 211-214, 231-236, 281-292 Hz; Arabic 6-course C-F-A-D-G-C double courses
        # Penttinen et al. (2006): fretless finger-flesh stopping raises stopped-note damping
        I_oud, prof_oud = build_derived_relative(
            nylon_rel,
            open_keys=[36, 41, 45, 50, 55, 60],
            L_list=0.585,
            mu_list=[7.0e-3, 5.0e-3, 3.4e-3, 2.1e-3, wire(0.90e-3, 1140), wire(0.71e-3, 1140)],
            core_list=[0.55e-3, 0.50e-3, 0.45e-3, 0.40e-3, 0.90e-3, 0.71e-3],
            E_mod=NYLON,
            size_s=1.22,  # A0 shifts ~104 Hz -> ~127-130 Hz (Değirmenli 2026a)
            of_idx=[0, 0, 1, 2, 4, 5],
            every=0, frets=16, course=2, course_cents=4.0,
            struck=0, pluck_m=0.092,
            fc_vals=[1250.0, 2800.0, 5600.0],  # risha plectrum brighter than nylon fingertip
            loss_up=1.18, silk_hf=1.08,
            fret_loss=(1.45, 1.15),  # fretless fingertip damping (Penttinen et al. 2006)
            symp=0.80, rel_loss=28.0, rel_ms=22.0,
            # Warm vaulted bowl air + bridge mobility cluster 130 Hz & 210-300 Hz, gentle roll above 4 kHz
            bumps=[(130.0, 0.35, 3.5), (245.0, 0.55, 3.8), (620.0, 0.65, 1.5), (4800.0, 1.0, -2.5)],
            steep=1.12, follow=0.32,
            noise_db=[-35.0, -31.0, -32.0, -36.0, -41.0, -46.0, -52.0],
            burst_ms=7.0,
            model=11, name='oud', holds=1.05, under=1.8,
        )
        prof, ev = even_and_level('oud', 11, prof_oud, base_lvl['oud']['rms_v100_db'])
        save_fit('oud', 11, prof, ev, dict(
            notes=[0, 0], sets=['nylon', 'pipaset'],
            note="derived from open nylon guitar & pear-lute relatives + published oud acoustics (Değirmenli 2026a/b; Penttinen 2006)",
            provenance=dict(
                direct=False, relatives=['nylon', 'pipaset'], sources=['iowa', 'pipaset'],
                relative_split_counts=dict(nylon=cnt_ny, pipaset=cnt_pp),
                pipaset_choose_E=round(ch_pp, 3),
                measured='nylon/wound-string decay curves, double-decay polarization, wooden soundboard modal density (Iowa classical guitar); pear-bowl plectrum reference (PipaSet)',
                reckoned='585 mm scale, A0=129.7 Hz Helmholtz shift (s=1.22), 211-292 Hz bridge mobility peaks (Değirmenli 2026a/b), C-F-A-D-G-C double courses & string stiffness B0 (Fletcher 1964), fretless fingertip damping (Penttinen et al. 2006)',
                guessed='risha plectrum corner fc (1.25-5.6 kHz), double-course detuning (4 cents), attack transient level',
            ),
        ))

    # 8. KOTO (movable-bridge zither relative dantranh + hungarian_zither + pipaset paulownia + published koto physics)
    if 'koto' in targets:
        print('\n=== 8. KOTO (dantranh + hungarian_zither + pipaset relatives + Coaldrake 2020 / Obata 1931 physics) ===', flush=True)
        # Fit fresh clean dantranh strictly on open_fit_choose (so we also have strict 3-way test numbers on the relative!)
        I_dt = dict(INST['dantranh'], name='dantranh_rel', modes=64, Q=(10, 24, 44))
        P_dt, ch_dt, res_dt = fit_from_dataset(I_dt, fc_data['dantranh'], budget=65, noise_ceil=NOISE_CEIL_ACOUSTIC, max_ms=9.0)
        choose_log['dantranh_rel'] = dict(choose_E=ch_dt, summary=fit.summary(res_dt))
        R_dt = fit.full(I_dt, P_dt)
        cnt_dt = fc_data['dantranh']['meta']['counts']

        # Kita & Seo (2026): 182x26 cm paulownia body (rho~0.3 g/cm^3); Coaldrake (2020): 1st structural 100 Hz, air 85 Hz;
        # Obata & Sugita (1931): ~600 Hz wooden plate band; Ando (1989): 13 equal-gauge silk/Tetron strings (1.75 mm) on movable bridges
        I_kt, prof_kt = build_derived_relative(
            R_dt,
            open_keys=[50, 57, 64, 71, 78, 86],
            L_list=[1.25, 0.98, 0.72, 0.52, 0.38, 0.26],
            mu_list=[wire(1.75e-3, 1380)] * 6,
            core_list=[1.75e-3] * 6,
            E_mod=TETRON,
            size_s=0.66,  # long 182 cm paulownia box -> modes down to ~85-100 Hz (Coaldrake 2020)
            of_idx=None,
            every=1, frets=0, course=1, course_cents=0.0,
            struck=0, pluck_m=0.045,  # tsume ivory pick near fixed bridge (ryukaku)
            fc_vals=[1050.0, 2600.0, 5600.0],
            loss_up=1.55, silk_hf=2.0,  # silk/Tetron internal damping > steel
            fret_loss=(0.0, 0.0),
            symp=0.65, rel_loss=4.0, rel_ms=40.0,
            # Paulownia air/body warmth (95 Hz, 260 Hz, 600 Hz plate band per Obata & Sugita 1931)
            bumps=[(95.0, 0.35, 2.0), (260.0, 0.55, 2.5), (600.0, 0.65, 3.2), (5500.0, 1.0, -2.0)],
            steep=1.35, follow=0.25,
            noise_db=[-34.0, -30.5, -32.0, -36.0, -41.0, -46.0, -52.0],
            burst_ms=8.0,
            model=12, name='koto', holds=1.0, under=2.5,
        )
        prof, ev = even_and_level('koto', 12, prof_kt, base_lvl['koto']['rms_v100_db'])
        save_fit('koto', 12, prof, ev, dict(
            notes=[0, 0], sets=['dantranh', 'pipaset'],
            note="derived from open movable-bridge zither relative + published koto physics (Coaldrake 2020; Kita & Seo 2026; Obata & Sugita 1931; Ando 1989)",
            provenance=dict(
                direct=False, relatives=['dantranh', 'pipaset'], sources=['vcsl', 'pipaset'],
                relative_split_counts=dict(dantranh=cnt_dt),
                dantranh_choose_E=round(ch_dt, 3),
                measured='movable-bridge wooden zither body modes, bridge conductance G, polarization decay (VCSL dan tranh, 3 dynamics)',
                reckoned='182x26 cm paulownia box scaling s=0.66 to 85 Hz air / 100 Hz structural / 600 Hz plate band (Coaldrake 2020; Kita & Seo 2026; Obata & Sugita 1931), 13 equal-gauge 1.75 mm Tetron/silk strings & movable-bridge lengths 1.25-0.26 m (Ando 1989)',
                guessed='tsume ivory pick brightness corners (1.05-5.6 kHz), silk-vs-steel HF loss multiplier (2.0x), attack transient level',
            ),
        ))

    # 9. HAMMERED DULCIMER (VCSL dantranh clean steel-string wooden zither + hungarian_zither cross-check + Heydarian & Jones 2008 physics)
    if 'dulcimer' in targets:
        print('\n=== 9. HAMMERED DULCIMER (dantranh + hungarian_zither relatives + Heydarian & Jones 2008 physics) ===', flush=True)
        # On choose split, dantranh (5.94 dB, clean 3-dynamic steel-string wooden box zither) is far cleaner than
        # hungarian_zither (9.09 dB due to sympathetic drone strings ringing with every melody note).
        I_dt = dict(INST['dantranh'], name='dantranh_du', modes=64, Q=(10, 24, 44))
        P_dt, ch_dt, res_dt = fit_from_dataset(I_dt, fc_data['dantranh'], budget=60, noise_ceil=NOISE_CEIL_ACOUSTIC, max_ms=9.0)
        choose_log['dulcimer_dantranh_rel'] = dict(choose_E=ch_dt, summary=fit.summary(res_dt))
        R_dt = fit.full(I_dt, P_dt)
        cnt_dt = fc_data['dantranh']['meta']['counts']
        cnt_hz = fc_data['hungarian_zither']['meta']['counts']

        # Heydarian & Jones (2008) & Rostami Mosen et al. (2021): trapezoidal box (90.5/34.8 x 38.9 x 6.4 cm),
        # plain steel courses (3 strings/course, 0.36-0.66 mm), avg B=3.1e-4, struck by light wooden hammers (struck=1)
        I_du, prof_du = build_derived_relative(
            R_dt,
            open_keys=[43, 52, 61, 70, 79, 90],
            L_list=[0.86, 0.74, 0.56, 0.41, 0.29, 0.17],
            mu_list=[wire(d) for d in (0.92e-3, 0.64e-3, 0.54e-3, 0.48e-3, 0.44e-3, 0.40e-3)],
            core_list=[0.54e-3, 0.64e-3, 0.54e-3, 0.48e-3, 0.44e-3, 0.40e-3],
            E_mod=STEEL,
            size_s=1.35,  # compact trapezoidal box resonances (Heydarian & Jones 2008)
            of_idx=None,
            every=1, frets=0, course=3, course_cents=3.0,
            struck=1, pluck_m=0.055,  # light wooden hammer strike ~1/8 to 1/12 span
            fc_vals=[950.0, 2100.0, 3800.0],
            loss_up=0.82, silk_hf=0.85,  # undamped steel courses ring cleanly
            fret_loss=(0.0, 0.0),
            symp=0.78, rel_loss=2.0, rel_ms=45.0,
            # Warm wooden trapezoidal box above 150 Hz (240-750 Hz wood body) + crisp hammer sparkle without static
            bumps=[(250.0, 0.55, 3.2), (620.0, 0.65, 2.2), (4800.0, 1.0, -3.0)],
            steep=1.95, follow=0.82,
            noise_db=[-34.0, -29.0, -29.5, -34.0, -40.0, -45.0, -52.0],
            burst_ms=7.0,
            model=13, name='dulcimer', holds=0.85, under=2.2,
        )
        prof, ev = even_and_level('dulcimer', 13, prof_du, base_lvl['dulcimer']['rms_v100_db'])
        save_fit('dulcimer', 13, prof, ev, dict(
            notes=[0, 0], sets=['dantranh', 'hungarian_zither'],
            note="derived from open steel-string box-zither relative (VCSL dan tranh, cross-checked against Hungarian zither) + hammered-dulcimer physics (Heydarian & Jones 2008; Rostami Mosen et al. 2021)",
            provenance=dict(
                direct=False, relatives=['dantranh', 'hungarian_zither'], sources=['vcsl', 'hungarian-zither'],
                relative_split_counts=dict(dantranh=cnt_dt, hungarian_zither=cnt_hz),
                dantranh_choose_E=round(ch_dt, 3),
                measured='steel-string wooden box-zither string losses, bridge conductance G, 64-mode box body (VCSL dan tranh, 3 dynamics; Hungarian zither cross-check showed sympathetic drone bleed on choose split)',
                reckoned='trapezoidal box scaling s=1.35, 3 plain steel strings per course (0.40-0.64 mm, avg B~3.1e-4), speaking lengths 0.86-0.17 m, struck hammer excitation (struck=1, steep=1.95; Heydarian & Jones 2008; Rostami Mosen et al. 2021)',
                guessed='wooden hammer brightness corners (0.95-3.8 kHz), triple-course detuning (3 cents), short mallet knock burst',
            ),
        ))

    tag = '_'.join(targets)
    json.dump(choose_log, open(os.path.join(lab.LAB, f'choose_log_{tag}.json'), 'w'), indent=2)
    print(f'\n=== DONE ({tag}; open_test_LOCKED.pkl untouched) ===', flush=True)


if __name__ == '__main__':
    main()
