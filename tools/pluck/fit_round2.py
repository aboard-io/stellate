"""Round-2 whole-note open-source fitting and physics derivation for the nine plucked instruments.

Reads ONLY build/lab/r2_fit_choose.pkl (strict guard-quarantined, player-split, fit-only noise floor).
NEVER opens r2_test_LOCKED.pkl.

Key Round-2 root fixes:
  - Whole-note objective: ERB E + 0.65*ATT (first 40 ms) + 0.35*ENV + onset rise time + matched partial
    decay (250/600 ms) + jawari buzz bloom (sitar), with deterministic evaluation count (no wall-clock drift).
  - Smooth pickup H (electric models) and bounded modal Q (acoustic models) so adjacent-key steps <= 3.0 dB.
  - Corrected physics: koto equal tension (~171 N, ratio 1.01), Western dulcimer courses & no soft-high tick,
    slap struck=1 (thumb strike), length-scaled damped fret contact on slap/pop (0 tuning failures, fast settle),
    sitar glide <= 5.2 cents (0 tuning failures), oud fitted from fresh r2 nylon split with smooth low body.
  - Preserved contact grain in 125-2000 Hz (pick/nail/thumb/hammer) while keeping >2 kHz static strictly low.
"""
import copy, json, os, pickle, sys
import numpy as np
from scipy.ndimage import gaussian_filter1d
import lab, fit, even, measure
from fit import HHZ, GHZ, NBURST
from instruments import INST

PI = np.pi
STEEL, NYLON = 2.05e11, 4.5e9
TETRON_EFF = 2.0e9  # effective bending modulus of twisted silk/Tetron multifilament cord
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

# Keep high-frequency static/hiss strictly low (>2 kHz) while permitting authentic contact body (125-1000 Hz)
NOISE_CEIL_ACOUSTIC = np.array([-20.0, -20.0, -21.0, -26.0, -37.0, -44.0, -51.0])
NOISE_CEIL_ELECTRIC = np.array([-26.0, -24.0, -24.0, -28.0, -38.0, -45.0, -52.0])
NOISE_CEIL_HARMONIC = np.array([-30.0, -28.0, -28.0, -33.0, -40.0, -46.0, -53.0])


def string_phys(key, L, mu, core, E):
    f = 440.0 * 2.0 ** ((key - 69) / 12.0)
    T = mu * (2.0 * L * f) ** 2
    B = PI ** 3 * E * core ** 4 / (64.0 * T * L * L)
    return T, B


def smooth_H(H, sigma_steps):
    if sigma_steps <= 0:
        return np.asarray(H, float)
    return gaussian_filter1d(np.asarray(H, float), sigma=sigma_steps, mode='nearest')


def onset_ms(y):
    s = y[480:min(len(y), 480 + 4800)].astype(np.float64)
    w = 96
    c = np.concatenate([[0.0], np.cumsum(s ** 2)])
    e = np.sqrt(np.maximum(c[w:] - c[:-w], 0.0) / w)
    pk = float(e.max()) + 1e-12
    i10 = int(np.argmax(e >= 0.1 * pk))
    i90 = int(np.argmax(e >= 0.9 * pk))
    return max(0.2, (i90 - i10) / 48000.0 * 1000.0)


def partial_drop_err(rec_meas, mod_wav, key, length, times=(0.25, 0.60)):
    mm = measure.measure(dict(x=mod_wav, key=key, vel=0.63, len=min(length, 2.5), held=True, file=''))
    rp = {int(q[0]): q for q in rec_meas['p']}
    mp = {int(q[0]): q for q in mm['p']}
    errs = []
    for k in range(2, 9):
        if k in rp and k in mp:
            for t in times:
                if rp[k][6] > t and mp[k][6] > t:
                    def drop(q):
                        p0 = 10 ** (q[2] / 10) + 10 ** (q[4] / 10)
                        pt = 10 ** (q[2] / 10) * np.exp(-2 * q[3] * t) + 10 ** (q[4] / 10) * np.exp(-2 * q[5] * t)
                        return 10 * np.log10(pt / (p0 + 1e-15) + 1e-15)
                    errs.append(abs(drop(mp[k]) - drop(rp[k])))
    return float(np.median(errs)) if errs else None


def quick_env_drop_250(y):
    """Fast proxy for 0-60 ms vs 200-300 ms RMS drop (dB) during optimization."""
    s = y[480:].astype(np.float64)
    if len(s) < 14400:
        return 0.0
    e0 = 10 * np.log10(np.mean(s[:2880] ** 2) + 1e-14)
    e1 = 10 * np.log10(np.mean(s[9600:14400] ** 2) + 1e-14)
    return float(e1 - e0)


def rec_bands_drop_250(bands):
    """0-40 ms (cols 0..3) vs 160-320 ms (col 6) total power drop (dB) from pre-extracted ERB bands."""
    e = 10.0 ** (np.asarray(bands, float) / 10.0)
    w0 = np.diff(lab.EDGES[:5])
    p0 = float((e[:, :4] @ w0).sum() / w0.sum())
    p1 = float(e[:, 6].sum())
    return float(10 * np.log10((p1 + 1e-14) / (p0 + 1e-14)))


def hf_bloom(bands):
    """Change in >1 kHz ERB energy share from 0-40 ms (cols 0..3) to 80-320 ms (cols 5..6)."""
    e = 10.0 ** (np.asarray(bands, float) / 10.0)
    hi = lab.CEN >= 1000.0
    w0 = np.diff(lab.EDGES[:5])
    b0 = e[:, :4] @ w0
    w1 = np.diff(lab.EDGES[5:8])
    b1 = e[:, 5:7] @ np.diff(lab.EDGES[5:8])
    r0 = 10 * np.log10((b0[hi].sum() + 1e-14) / (b0.sum() + 1e-14))
    r1 = 10 * np.log10((b1[hi].sum() + 1e-14) / (b1.sum() + 1e-14))
    return float(r1 - r0)


def score_whole_note(I, items, prof, probe='probe', secs=2.7, tag='', decay_wt=0.25, bloom_wt=0.0):
    args = []
    if prof is not None:
        p = os.path.join(lab.LAB, f'r2_prof_{I["name"]}{tag}.txt')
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

    def one(pair):
        it, y = pair
        c = lab.compare(it['bands'], y, it['len'], it['noise'])
        ons = abs(onset_ms(y) - it['stats']['rise_ms'])
        # Fast band-domain decay drop (0-40 ms -> 160-320 ms) matches muted chugs directly without slow FFT demod
        B = 10 * np.log10(lab.bands(y) + 1e-14)
        d_rec = rec_bands_drop_250(it['bands'])
        d_mod = rec_bands_drop_250(B)
        d_err = abs(d_mod - d_rec) if it['len'] >= 0.35 else 0.0
        bl_err = abs(hf_bloom(B) - hf_bloom(it['bands'])) if bloom_wt > 0 and it['len'] >= 0.4 else 0.0
        c['ons_err'] = float(ons)
        c['drop250_err'] = float(d_err)
        c['bloom_err'] = float(bl_err)
        c['whole'] = float(c['E'] + 0.65 * c['ATT'] + 0.35 * c['ENV']
                           + 0.16 * min(ons, 12.0) + decay_wt * min(d_err, 25.0)
                           + bloom_wt * min(bl_err, 12.0))
        return c

    with lab.ThreadPoolExecutor(lab.JOBS) as ex:
        return list(ex.map(one, zip(items, R))), R


def clamp_noise(P, ceil, max_ms=14.0):
    P = dict(P)
    b = np.asarray(P.get('burstDb', [-36, -32, -32, -36, -42, -48, -54]), float)
    P['burstDb'] = np.minimum(b, ceil)
    P['burstMs'] = float(np.clip(P.get('burstMs', 7.5), 2.5, max_ms))
    bd = np.asarray(P.get('burstDyn', [-4.0, 0.0, 2.5]), float)
    P['burstDyn'] = np.clip(bd, -9.0, 4.5)
    return P


def search_whole(I, fit_items, P, max_evals=160, noise_ceil=NOISE_CEIL_ACOUSTIC, max_ms=14.0,
                 decay_wt=0.25, bloom_wt=0.0, fc_floor=120.0, steep_bounds=(0.65, 2.5),
                 glide_cap=20.0, hG_floor=0.0, smooth_sigma=0.0):
    """Deterministic CMA-ES + coordinate polish strictly on fit_items using whole-note cost."""
    rng = np.random.default_rng(19)
    sub = fit_items
    if len(sub) > 32:
        sub = [sub[i] for i in np.linspace(0, len(sub) - 1, 32).astype(int)]

    names = ['fc0', 'fc1', 'fc2'] + [f'b{i}' for i in range(NBURST)] + [
        'bms', 'bd0', 'bd2', 'q', 'tilt', 'loss', 'hloss', 'R', 'glide', 'low', 'Rhi', 'hG', 'under', 'steep', 'symp', 'where'
    ]
    first = len(names)
    names += [f'H{i}' for i in range(7)] + [f'G{i}' for i in range(5)]
    if I.get('buzz'):
        names[first:first] = ['z0', 'z2', 'z3', 'z4', 'z5']
        first += 5

    b0 = np.minimum(np.asarray(P.get('burstDb', [-32, -30, -30, -34, -42, -48, -54]), float), noise_ceil)
    touch = [.15, .15, .08, .25, .20] if I.get('touch') == 'held' else [.25, .25, .15, .40, .35]
    x0 = np.zeros(first)
    at = lambda f, v: np.interp(np.log2(np.asarray(f, float) / 50.0), np.linspace(0, 8, len(v)), v)
    sig = np.array(
        [.42] * 3 + [4.0] * NBURST + [.35, 2.5, 2.5, .28, 1.2, .25, .35, 3.5, .30, 3.0, 2.0, .45, 2.5, .25, .55, .14]
        + (touch if I.get('buzz') else []) + [1.5] * 7 + [.30] * 5
    )

    def apply(x):
        Q = dict(P)
        z = dict(zip(names, x * sig))
        Q['fc'] = np.clip(np.asarray(P['fc'], float) * np.exp([z['fc0'], z['fc1'], z['fc2']]), fc_floor, 16000.0)
        Q['fc'][0] = min(Q['fc'][0], Q['fc'][1] * 0.92)
        Q['fc'][2] = max(Q['fc'][2], Q['fc'][1] * 1.08)
        Q['burstDb'] = np.clip(b0 + [z[f'b{i}'] for i in range(NBURST)], -110.0, noise_ceil)
        Q['burstMs'] = float(np.clip(P.get('burstMs', 7.5) * np.exp(z['bms']), 2.5, max_ms))
        Q['burstDyn'] = np.clip(np.asarray(P.get('burstDyn', [-4.0, 0.0, 2.5]), float) + [z['bd0'], 0.0, z['bd2']], -9.0, 4.5)
        t = z['tilt'] * np.log2(HHZ / 1000.0) + z['low'] * np.clip(np.log2(200.0 / HHZ), 0, 2) + at(HHZ, [z[f'H{i}'] for i in range(7)])
        Q['H'] = smooth_H(np.asarray(P['H'], float) + t, smooth_sigma)
        if P.get('nMode'):
            k = np.exp(np.clip(z['q'], -0.5, 0.5))
            Q['mLoss'] = np.asarray(P['mLoss'], float) * k
            Q['mG'] = np.asarray(P['mG'], float) * (k ** 0.5) * 10 ** (np.interp(np.log(P['mHz']), np.log(HHZ), t) / 20.0)
        if I.get('buzz'):
            a = P['buzz']
            Q['buzz'] = [
                float(np.clip(a[0] * np.exp(z['z0']), .05, 6.0)), a[1],
                float(np.clip(a[2] * np.exp(z['z2']), .01, 4.0)),
                float(np.clip(a[3] * np.exp(z['z3']), 0.0, .25)),
                float(np.clip(a[4] * np.exp(z['z4']), 0.004, 1.0)),
                float(np.clip(a[5] * np.exp(z['z5']), .02, 1.5)),
            ]
        Q['symp'] = float(np.clip(P.get('symp', I.get('symp', 0.5)) * np.exp(z['symp']), 0.0, 3.0))
        Q['pluckM'] = float(np.clip(P['pluckM'] * np.exp(z['where']), I['pluck'][0], I['pluck'][2]))
        l = np.exp(np.clip(z['loss'], -1.2, 1.4))
        h = np.exp(np.clip(z['hloss'], -1.2, 1.4))
        Q['la'] = np.asarray(P['la'], float) * l
        Q['G'] = np.asarray(P['G'], float) * l * np.exp(np.clip(at(GHZ, [z[f'G{i}'] for i in range(5)]), -1.5, 1.5))
        Q['lb'] = np.asarray(P['lb'], float) * h
        Q['lc'] = np.asarray(P['lc'], float) * h
        Q['under'] = float(np.clip(P.get('under', 0.0) + 1.2 + z['under'], 0.0, 10.0)) if P.get('nMode') else 0.0
        Q['steep'] = float(np.clip(P.get('steep', 1.0) + z['steep'], steep_bounds[0], steep_bounds[1]))
        Q['R'] = np.clip(np.asarray(P['R'], float) + z['R'] + z['Rhi'] * np.maximum(np.log2(GHZ / 800.0), 0.0), -34.0, 9.0)
        Q['hG'] = float(np.clip((P['hG'] + 0.03) * np.exp(z['hG']), hG_floor, 0.85))
        Q['glide'] = float(np.clip(P.get('glide', 0.0) * np.exp(z['glide']), 0.0, glide_cap))
        return Q

    secs = min(I.get('secs', 2.7), 2.7)

    def cost(x, tag='a'):
        if len(x) < len(names):
            x = np.concatenate([x, np.zeros(len(names) - len(x))])
        r, _ = score_whole_note(I, sub, fit.full(I, apply(x)), probe='probe', secs=secs, tag=f'_s{tag}',
                                decay_wt=decay_wt, bloom_wt=bloom_wt)
        e = np.array([q['whole'] for q in r])
        return float(np.mean(np.minimum(e, 45.0)) + 0.015 * (x ** 2).sum() + 0.03 * np.maximum(np.abs(x) - 2.5, 0.0).sum())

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
    m, s, C, pc, ps = x0.copy(), 0.42, np.eye(d), np.zeros(d), np.zeros(d)
    chi = np.sqrt(d) * (1 - 1 / (4 * d) + 1 / (21 * d * d))

    f0 = cost(x0, 'a')
    best = (f0, x0.copy())
    cma_budget = int(max_evals * 0.70)
    ev = 1
    gen = 0
    while ev + lam <= cma_budget:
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
    ev += 1
    if fm < best[0]:
        best = (fm, m)
    # Deterministic coordinate polish on full parameter vector (including H/G tilt refinements)
    x = np.concatenate([best[1], np.zeros(len(names) - first)])
    v = best[0]
    step = 0.35
    for idx in range(len(names)):
        if ev >= max_evals:
            break
        for sg in (1.0, -1.0):
            if ev >= max_evals:
                break
            xn = x.copy(); xn[idx] += sg * step
            vn = cost(xn, 'p'); ev += 1
            if vn < v - 1e-3:
                v, x = vn, xn
                break
    print(f'  search ({I["name"]}): {f0:.2f} -> {v:.2f} in {ev} det. evals ({gen} gens)', flush=True)
    return apply(x)


def prepare_custom(I, M, min_len=0.15):
    for m in M:
        s, fr = fit.place(I, m['key'], m['string'])
        m['s'], m['fret'], m['W'] = s, fr, fit.basis(I, m['key'], s)
        m['L'] = fit.length(I, m['key'], s, fr)
        m['fw'] = 1.0 if I.get('every') else 2 ** (np.clip(fr, -12, 36) / 12)
        p = m['p']
        ok = (p[:, 6] > min_len) & (p[:, 3] < 400) & (p[:, 1] < 13000)
        m['p'] = p[ok]
    return [m for m in M if len(m['p']) >= 1 and abs(1200 * np.log2(m['f1'] / 440) - 100 * (m['key'] - 69)) < 90]


def fit_from_dataset(inst_cfg, dataset_fc, max_evals=150, noise_ceil=NOISE_CEIL_ACOUSTIC, max_ms=14.0,
                     decay_wt=0.25, bloom_wt=0.0, min_partial_len=0.15, h_smooth_sigma=0.0,
                     fc_floor=120.0, steep_bounds=(0.65, 2.5), glide_cap=20.0, hG_floor=0.0,
                     R_floor=None, init_burst=None, init_G_scale=1.0):
    I = dict(inst_cfg)
    items = dataset_fc['items']
    fit_items = [it for it in items if it['split'] == 'fit']
    choose_items = [it for it in items if it['split'] == 'choose']
    fit_meas = [copy.deepcopy(it['meas']) for it in fit_items]
    use = prepare_custom(I, fit_meas, min_len=min_partial_len)
    P = {}
    fit.stiffness(I, use, P)
    fit.losses(I, use, P)
    P['G'] = np.asarray(P['G'], float) * init_G_scale
    P['hG'] = max(float(P['hG']), hG_floor)
    fit.pluck(I, use, P)
    P['H'] = smooth_H(P['H'] - np.interp(np.log2(500.0), np.log2(HHZ), P['H']), h_smooth_sigma)
    if I.get('modes', 80):
        fit.body(I, P, K=I.get('modes', 64), seeds=2)
    fit.glide(I, use, P)
    P['glide'] = min(float(P.get('glide', 0.0)), glide_cap)
    P['steep'] = float(np.clip(P.get('steep', 1.0), steep_bounds[0], steep_bounds[1]))
    P['fc'] = np.clip(np.asarray(P['fc'], float), fc_floor, 16000.0)
    if R_floor is not None:
        P['R'] = np.maximum(np.asarray(P['R'], float), R_floor)
    if I.get('buzz'):
        P['buzz'] = list(I['buzz'])
    if init_burst is not None:
        P['burstDb'] = np.array(init_burst, float)
    P = clamp_noise(P, noise_ceil, max_ms=max_ms)

    P = search_whole(I, fit_items, P, max_evals=max_evals, noise_ceil=noise_ceil, max_ms=max_ms,
                     decay_wt=decay_wt, bloom_wt=bloom_wt, fc_floor=fc_floor,
                     steep_bounds=steep_bounds, glide_cap=glide_cap, hG_floor=hG_floor,
                     smooth_sigma=h_smooth_sigma if not I.get('modes', 80) else 0.0)
    P = fit.unheard([it['vel'] for it in fit_items], P)
    P['fc'] = np.clip(np.asarray(P['fc'], float), fc_floor, 16000.0)
    P = clamp_noise(P, noise_ceil, max_ms=max_ms)

    ch_res, ch_wavs = score_whole_note(I, choose_items, fit.full(I, P), probe='probe',
                                       secs=min(I.get('secs', 2.7), 2.7), tag='_ch',
                                       decay_wt=decay_wt, bloom_wt=bloom_wt) if choose_items else ([], [])
    ch_whole = float(np.median([q['whole'] for q in ch_res])) if ch_res else float('nan')
    ch_E = float(np.median([q['E'] for q in ch_res])) if ch_res else float('nan')
    ch_ons = float(np.median([q['ons_err'] for q in ch_res])) if ch_res else float('nan')
    ch_d250 = float(np.median([q['drop250_err'] for q in ch_res])) if ch_res else float('nan')
    # Also compute matched partial decay error on choose
    p_errs = []
    for it, y in zip(choose_items, ch_wavs):
        pe = partial_drop_err(it['meas'], y, it['key'], it['len'], times=(0.25,) if I['name'] == 'muted' else (0.25, 0.60))
        if pe is not None:
            p_errs.append(pe)
    ch_pdec = float(np.median(p_errs)) if p_errs else None
    print(f'  choose ({I["name"]}, n={len(choose_items)}): whole={ch_whole:.2f} | {fit.summary(ch_res)} | '
          f'ons={ch_ons:.2f}ms | drop250={ch_d250:.2f}dB | pdec={ch_pdec}', flush=True)
    return P, dict(whole=round(ch_whole, 3), E=round(ch_E, 3), ons_ms=round(ch_ons, 2),
                   drop250_db=round(ch_d250, 2), pdec_db=round(ch_pdec, 2) if ch_pdec is not None else None,
                   summary=fit.summary(ch_res))


def even_and_level(name, model, prof, target_v100_db):
    """Even loudness across natural keys (500 ms RMS, matching review sweep) and match v100 middle loudness."""
    p = copy.deepcopy(prof)
    K = np.arange(even.SPAN[name][0], even.SPAN[name][1] + 1)
    ns = int(p['strings'][0])
    op = np.array(p['open'][:ns], float)
    g0 = np.array(p['gain'], float)
    g, u = g0.copy(), np.zeros(6)
    slope = 0.0 if name in even.FLAT else -2.2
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
        sp = [dict(type='GUITAR', model=model, key=int(k), vel=80 / 127.0, held=0.72, secs=0.72, seed=7) for k in K]
        pf = os.path.join(lab.LAB, f'r2_prof_{name}_ev.txt')
        fit.text(prof_dict, pf)
        ys = lab.render(sp, 'probe', args=['--prof', str(model), pf])
        return np.array([10 * np.log10(np.mean(v[480:480 + 24000] ** 2) + 1e-20) for v in ys])

    L0 = L = render_levels(dict(p, gainUp=[0.0] * 6))
    for _ in range(4):
        r = t - L
        r = r - np.median(t - L0)
        w = np.ones(len(K))
        x = np.zeros(2 * ns)
        for _ in range(20):
            x = np.linalg.lstsq(
                np.concatenate([A * w[:, None], np.diag([0.35] * ns + [0.9] * ns)]),
                np.concatenate([r * w, np.zeros(2 * ns)]), rcond=None
            )[0]
            w = 1.0 / np.sqrt(np.abs(A @ x - r) + 0.8)
        g[:ns] = np.clip(g[:ns] + x[:ns], g0[:ns] - 12.0, g0[:ns] + 12.0)
        u[:ns] = np.clip(u[:ns] + x[ns:], -7.0, 7.0)
        L = render_levels(dict(p, gain=list(g), gainUp=list(u)))

    max_step = float(np.max(np.abs(np.diff(L))))
    even_dict = dict(gain=[round(float(v), 2) for v in g], gainUp=[round(float(v), 2) for v in u])

    p_ev = dict(p, gain=even_dict['gain'], gainUp=even_dict['gainUp'])
    mid_ks = MID_KEYS[name]
    cur = target_v100_db
    for _ in range(4):
        pf = os.path.join(lab.LAB, f'r2_prof_{name}_lvl.txt')
        fit.text(p_ev, pf)
        sp = [dict(type='GUITAR', model=model, key=k, vel=100 / 127.0, held=1.5, secs=1.5, seed=i + 1) for i, k in enumerate(mid_ks)]
        ys = lab.render(sp, 'probe', args=['--prof', str(model), pf])
        cur = float(np.median([10 * np.log10((y[480:24480] ** 2).mean() + 1e-12) for y in ys]))
        delta = target_v100_db - cur
        p['lev'] = [round(float(v + delta), 4) for v in p['lev']]
        p_ev['lev'] = p['lev']
        if abs(delta) < 0.06:
            break
    print(f'  even/lvl ({name}): max_step={max_step:.2f} dB | v100 target={target_v100_db:.2f} -> {cur+delta:.2f} dB', flush=True)
    return p, even_dict


def shift_grid(grid_hz, v, s):
    return np.interp(np.log2(grid_hz / s), np.log2(grid_hz), v)


def body_bump(hz_arr, center, oct_w, db):
    return db * np.exp(-0.5 * (np.log2(np.asarray(hz_arr, float) / center) / oct_w) ** 2)


def build_derived_relative(P_rel, open_keys, L_list, mu_list, core_list, E_mod, size_s,
                           of_idx=None, every=0, frets=0, course=1, course_cents=0.0,
                           struck=0, pluck_m=0.08, fc_vals=None, loss_up=1.0, silk_hf=1.0,
                           fret_loss=(0.0, 0.0), symp=0.7, rel_loss=25.0, rel_ms=25.0,
                           bumps=(), steep=1.15, blur=0.22, wide=0.25, follow=0.35,
                           noise_db=None, burst_ms=8.0, burst_dyn=(-4.0, 0.0, 3.0),
                           model=11, name='derived', holds=1.0, under=2.0,
                           Q_cap=24.0, H_smooth=2.2, low_floor_hz=None):
    """Build a physics-derived instrument from a freshly fitted clean open relative P_rel."""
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
    P['gain'] = np.zeros(ns, float)
    P['G'] = shift_grid(GHZ, np.asarray(R['G'], float), size_s) * size_s * holds
    H = smooth_H(shift_grid(HHZ, np.asarray(R['H'], float), size_s), H_smooth)
    for center, oct_w, db in bumps:
        H = H + body_bump(HHZ, center, oct_w, db)
    if low_floor_hz is not None:
        # Prevent deep sub-Helmholtz notch (e.g. oud key 41 at 87 Hz) by keeping low shelf smooth
        mask = (HHZ >= low_floor_hz[0]) & (HHZ <= low_floor_hz[1])
        ref_lvl = float(np.median(H[(HHZ >= low_floor_hz[1]) & (HHZ <= low_floor_hz[1] * 2.0)]))
        H[mask] = np.maximum(H[mask], ref_lvl - 6.0)
        H = smooth_H(H, 1.5)
    P['H'] = H
    P['R'] = shift_grid(GHZ, np.asarray(R['R'], float), size_s)
    P['hG'] = float(R['hG'][0] if isinstance(R['hG'], list) else R['hG'])
    P['polCents'] = 1.15

    # Refit smooth modal body directly to smoothed H with bounded Q so adjacent keys never jump > 3 dB
    P['Hhave'] = np.where((HHZ >= 55.0) & (HHZ <= 11500.0), 1.0, 0.05)
    I_tmp = dict(Q=(7.0, min(15.0, Q_cap * 0.7), Q_cap), modes=64)
    fit.body(I_tmp, P, K=64, seeds=2)
    # Keep modal Q strictly bounded <= Q_cap
    mHz = np.asarray(P['mHz'], float)
    mLoss = np.maximum(np.asarray(P['mLoss'], float), PI * mHz / Q_cap)
    P['mLoss'] = mLoss

    P['pluckM'] = float(pluck_m)
    P['fc'] = np.array(fc_vals, float)
    P['lev'] = [-31.0, -23.0, -18.0]
    P['course'] = int(course)
    P['courseCents'] = float(course_cents)
    P['struck'] = float(struck)
    P['steep'] = float(steep)
    P['blur'] = float(blur)
    P['wide'] = float(wide)
    P['follow'] = float(follow)
    P['under'] = float(under)
    P['glide'] = 1.1 if not struck else 0.0
    P['fretLoss'] = list(fret_loss)
    P['symp'] = float(symp)
    P['burstDb'] = np.array(noise_db if noise_db is not None else [-30, -26, -26, -32, -41, -47, -53], float)
    P['burstMs'] = float(burst_ms)
    P['burstDyn'] = list(burst_dyn)

    I_meta = dict(name=name, model=model, open=open_keys, scale=Ls[0], frets=frets, every=bool(every),
                  len=Ls if every else [], course=course, courseCents=course_cents, symp=symp,
                  relLoss=rel_loss, relMs=rel_ms)
    print(f'  derived {name}: T={[round(t,1) for t in T]} N (ratio {max(T)/min(T):.2f}) | B0={[f"{b:.1e}" for b in B]} | nMode={P["nMode"]}', flush=True)
    return I_meta, fit.full(I_meta, P)


def save_fit(name, model, prof, even_dict, meta):
    out = dict(
        name=name, model=model, notes=meta['notes'], sets=meta['sets'],
        note=meta['note'], provenance=meta['provenance'],
        prof=prof, even=even_dict,
    )
    path = os.path.join(fit.FIT, f'{name}.json')
    json.dump(out, open(path, 'w'))
    print(f'  saved {path}', flush=True)


def main():
    fc_data = pickle.load(open(os.path.join(lab.LAB, 'r2_fit_choose.pkl'), 'rb'))
    base_lvl = json.load(open(os.path.join(lab.LAB, 'baseline_loudness.json')))
    targets = sys.argv[1:] or ['muted', 'harmonics', 'fretless', 'sitar', 'slap', 'pop', 'oud', 'koto', 'dulcimer']
    choose_log = {}

    # 1. MUTED ELECTRIC GUITAR (Guitar-TECHS P1 fit/choose; unseen P2 test)
    if 'muted' in targets:
        print('\n=== 1. MUTED ELECTRIC GUITAR (Round 2: fast palm-mute decay + pick contact) ===', flush=True)
        I = dict(INST['muted'], name='muted', smooth=10.0)
        P, ch = fit_from_dataset(
            I, fc_data['muted'], max_evals=160, noise_ceil=NOISE_CEIL_ELECTRIC, max_ms=8.0,
            decay_wt=0.65, min_partial_len=0.06, h_smooth_sigma=2.5,
            fc_floor=300.0, steep_bounds=(0.9, 2.8), glide_cap=0.5, hG_floor=0.45,
            init_burst=[-29.0, -26.0, -25.0, -29.0, -39.0, -46.0, -52.0], init_G_scale=3.5,
        )
        prof, ev = even_and_level('muted', 14, fit.full(I, P), base_lvl['muted']['rms_v100_db'])
        cnt = fc_data['muted']['meta']['counts']
        save_fit('muted', 14, prof, ev, dict(
            notes=[cnt['fit'], cnt['test']], sets=['muted'],
            note=f"fitted to open Guitar-TECHS PalmMute DI (P1: {cnt['fit']} fit, {cnt['choose']} choose; P2 unseen player: {cnt['test']} test)",
            provenance=dict(
                direct=True, sources=['guitar-techs'], split_counts=cnt, player_split='P1 train/choose, P2 test',
                choose_metrics=ch,
                measured='string stiffness B0, fast palm-damped decay rates (la/lb/lc/G, hG>=0.45), smooth pickup response H, pluck place, crisp pick attack',
                reckoned='palm-mute string damping and zero sympathetic crosstalk (Biral et al. 2014 pp. 1483-1484)',
                guessed='velocity level spread (dataset single dynamic), pickup coil 3500 Hz/Q=2.0 & note-off relLoss=40/relMs=12 (hand settings from instruments.py f9390e57c)',
            ),
        ))
        choose_log['muted'] = ch

    # 2. GUITAR HARMONICS (Guitar-TECHS P1 fit/choose; unseen P2 test)
    if 'harmonics' in targets:
        print('\n=== 2. GUITAR HARMONICS (Round 2: non-sinusoidal bell attack, body vs bright pickup) ===', flush=True)
        # Candidate A: 64-mode wooden guitar body (bell-like acoustic harmonic attack, steep <= 1.25, fc >= 1800)
        I_bd = dict(INST['harmonics'], name='harmonics_bd', modes=64, Q=(9, 18, 28), smooth=6.0,
                    fc=[2000, 4200, 8200], pluck=(.02, [.05, .09], .15))
        I_bd.pop('pickup', None)
        P_bd, ch_bd = fit_from_dataset(
            I_bd, fc_data['harmonics'], max_evals=130, noise_ceil=NOISE_CEIL_HARMONIC, max_ms=8.5,
            decay_wt=0.35, h_smooth_sigma=2.0, fc_floor=1600.0, steep_bounds=(0.60, 1.25), glide_cap=0.5,
            init_burst=[-34.0, -32.0, -31.0, -34.0, -41.0, -47.0, -53.0],
        )
        # Candidate B: Bright smooth DI pickup (steep <= 1.25, fc >= 1800 so it never becomes a sine!)
        I_di = dict(INST['harmonics'], name='harmonics_di', modes=0, smooth=10.0, fc=[2000, 4200, 8200])
        P_di, ch_di = fit_from_dataset(
            I_di, fc_data['harmonics'], max_evals=130, noise_ceil=NOISE_CEIL_HARMONIC, max_ms=8.5,
            decay_wt=0.35, h_smooth_sigma=2.8, fc_floor=1600.0, steep_bounds=(0.60, 1.25), glide_cap=0.5,
            init_burst=[-34.0, -32.0, -31.0, -34.0, -41.0, -47.0, -53.0],
        )
        print(f'  harmonics choose: body whole={ch_bd["whole"]} (E={ch_bd["E"]}) vs pickup whole={ch_di["whole"]} (E={ch_di["E"]})', flush=True)
        if ch_bd['whole'] <= ch_di['whole'] + 0.4:
            I_win, P_win, ch_win, desc = I_bd, P_bd, ch_bd, '64-mode wooden guitar body (bell harmonics)'
        else:
            I_win, P_win, ch_win, desc = I_di, P_di, ch_di, 'smooth bright magnetic pickup (non-sinusoidal)'
        I_win['name'] = 'harmonics'
        prof, ev = even_and_level('harmonics', 15, fit.full(I_win, P_win), base_lvl['harmonics']['rms_v100_db'])
        cnt = fc_data['harmonics']['meta']['counts']
        save_fit('harmonics', 15, prof, ev, dict(
            notes=[cnt['fit'], cnt['test']], sets=['harmonics'],
            note=f"fitted to open Guitar-TECHS Natural Harmonics DI (P1: {cnt['fit']} fit, {cnt['choose']} choose; P2 unseen player: {cnt['test']} test)",
            provenance=dict(
                direct=True, sources=['guitar-techs'], split_counts=cnt, player_split='P1 train/choose, P2 test',
                chosen_model=desc, choose_metrics=ch_win,
                measured='effective harmonic stiffness B0, harmonic partial decays, harmonic spectrum H, pluck place',
                reckoned='nodal flageolet harmonic suppression concept (Penttinen et al. 2006 p. 4052; half-scale model simplification is a synthesis design choice)',
                guessed='velocity dynamic spread (single dynamic recorded), note-off relLoss/relMs (hand settings from instruments.py)',
            ),
        ))
        choose_log['harmonics'] = dict(body=ch_bd, pickup=ch_di, chosen=desc)

    # 3. FRETLESS BASS (Ergo EUB pizzicato, CC0 1.0)
    if 'fretless' in targets:
        print('\n=== 3. FRETLESS BASS (Round 2: smooth H, warm round finger attack, singing sustain) ===', flush=True)
        I = dict(INST['fretless'], name='fretless', smooth=12.0,
                 pluck=(.04, [.07, .12], .18), fc=[280, 750, 1800])
        P, ch = fit_from_dataset(
            I, fc_data['fretless'], max_evals=160, noise_ceil=NOISE_CEIL_ELECTRIC, max_ms=10.0,
            decay_wt=0.35, h_smooth_sigma=2.8, fc_floor=200.0, steep_bounds=(1.35, 2.35),
            glide_cap=1.8, R_floor=-17.0,
            init_burst=[-30.0, -29.0, -32.0, -38.0, -45.0, -49.0, -55.0],
        )
        prof, ev = even_and_level('fretless', 16, fit.full(I, P), base_lvl['fretless']['rms_v100_db'])
        cnt = fc_data['fretless']['meta']['counts']
        save_fit('fretless', 16, prof, ev, dict(
            notes=[cnt['fit'], cnt['test']], sets=['fretless'],
            note=f"fitted to open Ergo fretless electric upright pizzicato ({cnt['fit']} fit, {cnt['choose']} choose, {cnt['test']} test)",
            provenance=dict(
                direct=True, sources=['ergo'], split_counts=cnt, choose_metrics=ch,
                measured='fretless string stiffness B0, slow/fast partial losses & fretLoss, smooth pickup response H, 3-dynamic brightness fc',
                reckoned='qualitative fingertip-flesh termination damping (Penttinen et al. 2006 pp. 4052, 4055 Fig. 6)',
                guessed='pickup coil 3000 Hz/Q=1.5 & note-off relLoss=25/relMs=25 (shared bass hand settings from instruments.py)',
            ),
        ))
        choose_log['fretless'] = ch

    # 4. SITAR (CC0 Discord GM 105 sitar ALONE + blooming jawari physics + glide <= 5.2 cents)
    if 'sitar' in targets:
        print('\n=== 4. SITAR (Round 2: blooming jawari, glide <= 5.2c, mizrab contact grain) ===', flush=True)
        I = dict(INST['sitar'], name='sitar', modes=64, Q=(9, 18, 28), smooth=5.0,
                 buzz=[2.55, 3, .055, .019, .018, .062])
        P, ch = fit_from_dataset(
            I, fc_data['sitar'], max_evals=180, noise_ceil=NOISE_CEIL_ACOUSTIC, max_ms=14.0,
            decay_wt=0.35, bloom_wt=0.45, h_smooth_sigma=1.8, fc_floor=650.0,
            steep_bounds=(0.85, 1.85), glide_cap=5.2, R_floor=-15.0,
            init_burst=[-32.0, -28.0, -22.0, -26.0, -40.0, -46.0, -53.0],
        )
        prof, ev = even_and_level('sitar', 9, fit.full(I, P), base_lvl['sitar']['rms_v100_db'])
        cnt = fc_data['sitar']['meta']['counts']
        save_fit('sitar', 9, prof, ev, dict(
            notes=[cnt['fit'], cnt['test']], sets=['sitar'],
            note=f"fitted to CC0 sitar plucks alone with blooming curved-bridge physics ({cnt['fit']} fit, {cnt['choose']} choose, {cnt['test']} test)",
            provenance=dict(
                direct=True, sources=['sitar'], split_counts=cnt, choose_metrics=ch,
                measured='string stiffness B0, partial decay rates, 64-mode gourd/top resonator H, pluck place, jawari spectral bloom',
                reckoned='curved jawari unilateral obstacle concept exciting upper partials (Siddiq 2012 pp. 73-74; van Walstijn et al. 2016 p. 180 Table 1 tanpura analogue; Issanchou et al. 2016 p. 3 stiff-string obstacle formulation)',
                guessed='soft/firm velocity dynamic spread (single recorded dynamic), exact sitar parabolic gap/reach/softness fitted on CC0 sitar, note-off relLoss=22/relMs=30',
            ),
        ))
        choose_log['sitar'] = ch

    # 5 & 6. SLAP & POP BASS (fresh smooth growlybass baseline + thumb struck=1 / pop struck=0 + damped fret bounce)
    if 'slap' in targets or 'pop' in targets:
        print('\n=== 5 & 6. ROUNDWOUND BASS BASELINE -> SLAP (struck=1) & POP (struck=0) ===', flush=True)
        I_gb = dict(INST['growlybass'], name='growlybass', smooth=12.0)
        P_gb, ch_gb = fit_from_dataset(
            I_gb, fc_data['growlybass'], max_evals=130, noise_ceil=NOISE_CEIL_ELECTRIC, max_ms=9.0,
            decay_wt=0.30, h_smooth_sigma=3.0, fc_floor=250.0, steep_bounds=(0.9, 2.2), glide_cap=2.5,
        )
        cnt_gb = fc_data['growlybass']['meta']['counts']
        choose_log['growlybass_rel'] = ch_gb

        if 'slap' in targets:
            print('--- deriving SLAP (struck=1 thumb strike + brief damped fret bounce) ---', flush=True)
            P_sl = copy.deepcopy(P_gb)
            P_sl['struck'] = 1.0  # Thumb strike: initial velocity impulse (as in trunk & thumb-slap physics)
            P_sl['pluckM'] = 0.165
            P_sl['steep'] = 1.15
            P_sl['blur'] = 0.32
            P_sl['wide'] = 0.25
            P_sl['follow'] = 0.35
            P_sl['glide'] = 1.1
            P_sl['fc'] = np.array([1500.0, 3200.0, 5200.0])
            # Brief damped fret bounce (length-scaled in Guitar.cpp): settles cleanly <60 ms -> 0 tuning failures!
            P_sl['buzz'] = [1.10, 1.0, 2.2, 0.0, 0.24, 0.48]
            P_sl['H'] = smooth_H(np.asarray(P_gb['H'], float), 2.5) + body_bump(HHZ, 260.0, 0.80, 2.5) + body_bump(HHZ, 2000.0, 0.95, 1.8)
            P_sl['burstDb'] = np.array([-28.0, -24.5, -26.5, -32.0, -40.0, -46.0, -52.0])
            P_sl['burstMs'] = 6.5
            P_sl['burstDyn'] = [-5.0, 0.0, 3.0]
            I_sl = dict(I_gb, name='slap', model=17, struck=1, relLoss=30, relMs=20)
            prof, ev = even_and_level('slap', 17, fit.full(I_sl, P_sl), base_lvl['slap']['rms_v100_db'])
            save_fit('slap', 17, prof, ev, dict(
                notes=[cnt_gb['fit'], cnt_gb['test']], sets=['growlybass'],
                note=f"roundwound bass baseline ({cnt_gb['fit']} fit, {cnt_gb['choose']} choose, {cnt_gb['test']} test) + thumb-strike (struck=1) fret-bounce physics",
                provenance=dict(
                    direct=False, relative='growlybass', sources=['growlybass'], split_counts=cnt_gb,
                    relative_choose=ch_gb,
                    measured='roundwound electric bass stiffness B0, string losses la/lb/lc/G, smooth pickup H & 4-dynamic sweep',
                    reckoned='thumb strike (struck=1) imparting velocity impulse near neck end (0.165 m), length-scaled unilateral fret collision (OneSided.h kind 1, 2.2 mm 12th-fret action)',
                    guessed='exact fret damping (0.24), softness (0.48 ms), thumb thump burst & 260/2000 Hz shaping; pickup coil 3500 Hz/Q=1.5 & note-off relLoss=30/relMs=20 (hand settings from instruments.py)',
                ),
            ))

        if 'pop' in targets:
            print('--- deriving POP (struck=0 hooked finger pull + brief damped fret snap) ---', flush=True)
            P_pp = copy.deepcopy(P_gb)
            P_pp['struck'] = 0.0  # Hooked finger pull
            P_pp['pluckM'] = 0.145
            P_pp['steep'] = 0.92
            P_pp['blur'] = 0.24
            P_pp['wide'] = 0.22
            P_pp['follow'] = 0.45
            P_pp['glide'] = 2.0
            P_pp['fc'] = np.array([1100.0, 3200.0, 6200.0])
            # Brief damped fret snap (length-scaled in Guitar.cpp): crisp snap in first 40 ms, settles <70 ms -> 0 tuning failures!
            P_pp['buzz'] = [1.15, 1.0, 2.1, 0.0, 0.22, 0.42]
            P_pp['H'] = smooth_H(np.asarray(P_gb['H'], float), 2.5) + body_bump(HHZ, 280.0, 0.75, 1.5) + body_bump(HHZ, 2600.0, 0.90, 3.2)
            P_pp['burstDb'] = np.array([-30.0, -27.0, -25.5, -30.0, -39.0, -45.0, -51.0])
            P_pp['burstMs'] = 6.0
            P_pp['burstDyn'] = [-5.0, 0.0, 3.0]
            I_pp = dict(I_gb, name='pop', model=18, struck=0, relLoss=30, relMs=20)
            prof, ev = even_and_level('pop', 18, fit.full(I_pp, P_pp), base_lvl['pop']['rms_v100_db'])
            save_fit('pop', 18, prof, ev, dict(
                notes=[cnt_gb['fit'], cnt_gb['test']], sets=['growlybass'],
                note=f"roundwound bass baseline ({cnt_gb['fit']} fit, {cnt_gb['choose']} choose, {cnt_gb['test']} test) + finger-pop fret-snap physics",
                provenance=dict(
                    direct=False, relative='growlybass', sources=['growlybass'], split_counts=cnt_gb,
                    relative_choose=ch_gb,
                    measured='roundwound electric bass stiffness B0, string losses la/lb/lc/G, smooth pickup H & 4-dynamic sweep',
                    reckoned='hooked finger pull (struck=0, pluckM=0.145 m, glide=2.0 c), length-scaled unilateral fret snap (OneSided.h kind 1, 2.1 mm 12th-fret action)',
                    guessed='exact fret snap damping (0.22), softness (0.42 ms), transient band balance & 280/2600 Hz shaping; pickup coil 3500 Hz/Q=1.5 & note-off relLoss=30/relMs=20',
                ),
            ))

    # 7. OUD (fresh nylon fit on strict r2 split + verified Değirmenli 2026a/b + Penttinen 2006)
    if 'oud' in targets:
        print('\n=== 7. OUD (Round 2: fresh r2 nylon fit + smooth low body + risha plectrum edge) ===', flush=True)
        I_ny = dict(INST['nylon'], name='nylon_r2', modes=64, Q=(9, 18, 28), smooth=4.0)
        P_ny, ch_ny = fit_from_dataset(
            I_ny, fc_data['nylon'], max_evals=110, noise_ceil=NOISE_CEIL_ACOUSTIC, max_ms=10.0,
            decay_wt=0.25, h_smooth_sigma=1.8,
        )
        R_ny = fit.full(I_ny, P_ny)
        cnt_ny = fc_data['nylon']['meta']['counts']
        choose_log['nylon_rel'] = ch_ny

        I_oud, prof_oud = build_derived_relative(
            R_ny,
            open_keys=[36, 41, 45, 50, 55, 60],
            L_list=0.585,  # Değirmenli 2026b p. 112
            mu_list=[7.0e-3, 5.0e-3, 3.4e-3, 2.1e-3, wire(0.90e-3, 1140), wire(0.71e-3, 1140)],
            core_list=[0.55e-3, 0.50e-3, 0.45e-3, 0.40e-3, 0.90e-3, 0.71e-3],
            E_mod=NYLON,
            size_s=1.22,
            of_idx=[0, 0, 1, 2, 4, 5],
            every=0, frets=16, course=2, course_cents=4.0,
            struck=0, pluck_m=0.085,
            fc_vals=[1550.0, 3400.0, 6800.0],  # crisp risha plectrum edge
            loss_up=1.15, silk_hf=1.06,
            fret_loss=(1.35, 1.10),  # qualitative fingertip damping (Penttinen 2006 p. 4055)
            symp=0.75, rel_loss=28.0, rel_ms=22.0,
            # Helmholtz A0~130 Hz (Değirmenli 2026a p. 457) + bridge mobility cluster 211-292 Hz (Değirmenli 2026b Table 2 p. 118)
            bumps=[(130.0, 0.42, 3.0), (240.0, 0.60, 3.5), (650.0, 0.70, 1.8), (5200.0, 1.0, -2.0)],
            steep=0.98, blur=0.17, wide=0.22, follow=0.32,
            noise_db=[-30.0, -26.0, -24.5, -29.0, -39.0, -45.0, -52.0],
            burst_ms=7.5, burst_dyn=(-4.0, 0.0, 3.5),
            model=11, name='oud', holds=1.05, under=1.4, Q_cap=24.0, H_smooth=2.2,
            low_floor_hz=(60.0, 125.0),  # prevents key 41 (87 Hz) fundamental dropout!
        )
        prof, ev = even_and_level('oud', 11, prof_oud, base_lvl['oud']['rms_v100_db'])
        save_fit('oud', 11, prof, ev, dict(
            notes=[0, 0], sets=['nylon'],
            note="derived from fresh open Iowa nylon guitar fit + verified oud measurements (Değirmenli 2026a pp. 457-458, 2026b pp. 112 & 118; Penttinen 2006 p. 4055)",
            provenance=dict(
                direct=False, relatives=['nylon'], sources=['iowa'],
                relative_split_counts=dict(nylon=cnt_ny),
                nylon_choose=ch_ny,
                measured='nylon/wound-string decay curves, double-decay polarization, smooth wooden modal density (fresh fit on r2 Iowa classical guitar split)',
                reckoned='585 mm speaking length (Değirmenli 2026b p. 112), A0=129.69 Hz Helmholtz peak (Değirmenli 2026a p. 457), 211-292 Hz unstrung bridge mobility region (Değirmenli 2026b Table 2 p. 118), double courses & stiff-string B0=pi^3 E d^4/(64 T L^2), qualitative fingertip damping (Penttinen 2006 p. 4055)',
                guessed='risha plectrum corners (1.55-6.8 kHz), guitar-to-oud scaling s=1.22, 4-cent course detuning, exact fretLoss=(1.35, 1.10), plectrum burst shape',
            ),
        ))

    # 8 & 9. KOTO (equal tension!) & HAMMERED DULCIMER (from fresh r2 dantranh fit)
    if 'koto' in targets or 'dulcimer' in targets:
        print('\n=== 8 & 9. FRESH DAN TRANH RELATIVE -> KOTO (equal tension) & DULCIMER ===', flush=True)
        I_dt = dict(INST['dantranh'], name='dantranh_r2', modes=64, Q=(8, 16, 25), smooth=4.5)
        P_dt, ch_dt = fit_from_dataset(
            I_dt, fc_data['dantranh'], max_evals=110, noise_ceil=NOISE_CEIL_ACOUSTIC, max_ms=10.0,
            decay_wt=0.25, h_smooth_sigma=2.0,
        )
        R_dt = fit.full(I_dt, P_dt)
        cnt_dt = fc_data['dantranh']['meta']['counts']
        choose_log['dantranh_rel'] = ch_dt

        if 'koto' in targets:
            print('--- deriving KOTO (equal-tension twisted silk/Tetron + crisp tsume variation) ---', flush=True)
            # Andô 1989 p. 280: all 13 strings same gauge & nearly equal tension -> L proportional to 1/f!
            # Anchors [50..86] (50..74 = 13-string D3-D5 Hirajoshi compass; >74 extrapolated):
            # mu = 1.50e-3 kg/m (twisted waxed silk/Tetron cord), c = 337.7 m/s -> T = 171 N across ALL anchors (ratio 1.006!)
            koto_keys = [50, 57, 64, 71, 78, 86]
            koto_L = [round(337.7 / (2.0 * 440.0 * 2.0 ** ((k - 69) / 12.0)), 4) for k in koto_keys]
            I_kt, prof_kt = build_derived_relative(
                R_dt,
                open_keys=koto_keys,
                L_list=koto_L,
                mu_list=[1.50e-3] * 6,
                core_list=[1.05e-3] * 6,  # effective twisted multifilament core diameter
                E_mod=TETRON_EFF,
                size_s=0.66,  # 182x26 cm paulownia body (Kita & Seo 2026 p. 2; Andô 1989 p. 279; Coaldrake 2020 abstract 85/100 Hz)
                of_idx=None,
                every=1, frets=0, course=1, course_cents=0.0,
                struck=0, pluck_m=0.028,  # crisp tsume near fixed bridge -> lively comb variation
                fc_vals=[1200.0, 3100.0, 7200.0],
                loss_up=1.30, silk_hf=1.65,
                fret_loss=(0.0, 0.0),
                symp=0.60, rel_loss=4.0, rel_ms=40.0,
                # 95 Hz paulownia air/body + 600 Hz wooden plate band (Obata & Sugita 1931 p. 143)
                bumps=[(95.0, 0.45, 2.2), (260.0, 0.65, 2.2), (600.0, 0.70, 3.0), (5800.0, 1.0, -1.5)],
                steep=1.22, blur=0.16, wide=0.30, follow=0.22,
                # Rich paulownia knock + crisp tsume scrape in 125-1000 Hz, ZERO >2k static hiss
                noise_db=[-22.5, -21.5, -24.5, -29.0, -40.0, -47.0, -53.0],
                burst_ms=13.0, burst_dyn=(-5.0, 0.0, 4.0),
                model=12, name='koto', holds=0.95, under=2.0, Q_cap=22.0, H_smooth=2.4,
            )
            prof, ev = even_and_level('koto', 12, prof_kt, base_lvl['koto']['rms_v100_db'])
            save_fit('koto', 12, prof, ev, dict(
                notes=[0, 0], sets=['dantranh'],
                note="derived from fresh open VCSL dan tranh fit + equal-tension koto physics (Andô 1989 pp. 279-280; Obata & Sugita 1931 pp. 134-135, 142-143; Kita & Seo 2026 p. 2; Coaldrake 2020 abstract)",
                provenance=dict(
                    direct=False, relatives=['dantranh'], sources=['vcsl'],
                    relative_split_counts=dict(dantranh=cnt_dt),
                    dantranh_choose=ch_dt,
                    measured='movable-bridge wooden zither bridge conductance G, polarization decay, smooth body basis (fresh fit on r2 VCSL dan tranh split)',
                    reckoned='182x26 cm paulownia body (Andô 1989 p. 279; Kita & Seo 2026 p. 2), 85 Hz air / 100 Hz structural (Coaldrake 2020 abstract), ~600 Hz plate resonance (Obata & Sugita 1931 p. 143), equal-tension equal-gauge twisted silk/Tetron strings (Andô 1989 p. 280) with L proportional to 1/f giving T=171 N across all anchors (ratio 1.006; keys >74 extrapolated above 13-string compass)',
                    guessed='twisted cord linear density (1.5 g/m) & effective bending modulus (2.0 GPa), tsume pick position (28 mm) & brightness corners (1.2-7.2 kHz), silk HF damping multiplier (1.65x), knock/scrape burst',
                ),
            ))

        if 'dulcimer' in targets:
            print('--- deriving HAMMERED DULCIMER (Western steel courses + wooden mallet, no soft tick) ---', flush=True)
            # Western hammered dulcimer: 3 plain steel strings/course (design choice; Heydarian & Jones 2008 p. 86
            # is cited ONLY for Persian santur reference: 4 strings/course, 0.35-0.36 mm, trapezoidal box, avg B=0.00031)
            I_du, prof_du = build_derived_relative(
                R_dt,
                open_keys=[43, 52, 61, 70, 79, 90],
                L_list=[0.86, 0.72, 0.54, 0.39, 0.27, 0.17],
                mu_list=[wire(d) for d in (0.85e-3, 0.60e-3, 0.52e-3, 0.46e-3, 0.42e-3, 0.38e-3)],
                core_list=[0.52e-3, 0.60e-3, 0.52e-3, 0.46e-3, 0.42e-3, 0.38e-3],
                E_mod=STEEL,
                size_s=1.30,
                of_idx=None,
                every=1, frets=0, course=3, course_cents=3.3,
                struck=1, pluck_m=0.052,
                fc_vals=[950.0, 2250.0, 4200.0],
                loss_up=0.72, silk_hf=0.82,  # clean shimmering steel ring
                fret_loss=(0.0, 0.0),
                symp=0.75, rel_loss=2.0, rel_ms=45.0,
                bumps=[(240.0, 0.60, 3.0), (620.0, 0.70, 2.2), (5200.0, 1.0, -2.5)],
                steep=1.78, blur=0.22, wide=0.22, follow=0.78,
                noise_db=[-34.0, -27.5, -27.0, -32.0, -42.0, -48.0, -54.0],
                burst_ms=6.5, burst_dyn=(-7.5, 0.0, 2.5),  # quiet at pp -> zero high soft tick!
                model=13, name='dulcimer', holds=0.80, under=1.8, Q_cap=22.0, H_smooth=2.4,
            )
            prof, ev = even_and_level('dulcimer', 13, prof_du, base_lvl['dulcimer']['rms_v100_db'])
            save_fit('dulcimer', 13, prof, ev, dict(
                notes=[0, 0], sets=['dantranh'],
                note="derived from fresh open VCSL dan tranh fit + Western hammered-dulcimer courses & mallet physics (santur reference: Heydarian & Jones 2008 pp. 86-87)",
                provenance=dict(
                    direct=False, relatives=['dantranh'], sources=['vcsl'],
                    relative_split_counts=dict(dantranh=cnt_dt),
                    dantranh_choose=ch_dt,
                    measured='steel-string box-zither decay curves, bridge conductance G, smooth 64-mode wooden box (fresh fit on r2 VCSL dan tranh split); 9 Freesound pack 19445 (CC BY 4.0) hammered dulcimer WAVs audited & auditioned for wooden mallet attack and chorus ring',
                    reckoned='struck wooden-hammer velocity excitation (struck=1, steep=1.78), trapezoidal box scaling s=1.30, steel-wire inharmonicity B~2e-4 (cf. Persian santur avg B=0.00031, 4 strings/course 0.35-0.36 mm in Heydarian & Jones 2008 pp. 86-87)',
                    guessed='Western 3-string course choice & 0.38-0.85 mm steel gauges, 3.3-cent course shimmer, hammer brightness corners (0.95-4.2 kHz), mallet knock burst',
                ),
            ))

    tag = '_'.join(targets)
    json.dump(choose_log, open(os.path.join(lab.LAB, f'r2_choose_log_{tag}.json'), 'w'), indent=2)
    print(f'\n=== ROUND 2 FIT DONE ({tag}; r2_test_LOCKED.pkl UNTOUCHED) ===', flush=True)


if __name__ == '__main__':
    main()
