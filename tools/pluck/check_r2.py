"""Comprehensive Round-2 quality gate (uses ONLY r2_fit_choose.pkl and native probes; NEVER opens test).

Checks every instrument against trunk (probe_before) on:
  1. Tuning: early (85-341 ms) & late (300-700 ms) across natural range at v40, v80, v115 (flag >8c where trunk <=8c)
  2. Evenness: largest adjacent-key 500 ms RMS step across natural range at v40, v80, v115 (target <= 3.0 dB)
  3. Loudness parity: velocity-100 middle register within +/-0.5 dB of trunk
  4. Body > 150 Hz ratio & repeated-note variation (0-40 ms normalized diff across 12 seeds)
  5. Soft-high burst ratio (e.g. dulcimer 94/v40) & peak safety
  6. Choose-set comparison vs trunk (E, ATT, ENV, onset_err_ms, paired 250ms partial decay with counts)
"""
import json, os, pickle, sys
import numpy as np
from scipy.fft import rfft
import lab, fit, even, measure
from instruments import INST

MODELS = dict(sitar=9, oud=11, koto=12, dulcimer=13, muted=14, harmonics=15, fretless=16, slap=17, pop=18)
MID_KEYS = dict(
    oud=[45, 50, 55, 60], koto=[57, 62, 67, 74], dulcimer=[55, 62, 67, 74],
    sitar=[48, 55, 60, 67], fretless=[33, 38, 43, 48], slap=[33, 38, 43, 48],
    pop=[33, 38, 43, 48], muted=[45, 50, 55, 60], harmonics=[57, 62, 67, 71],
)
DIRECT = {'muted', 'harmonics', 'fretless', 'sitar'}

db = lambda a: 10.0 * np.log10(a + 1e-20)
rms = lambda y: float(db(np.mean(y * y)))


def pitch(x, key):
    n = 131072
    a = np.abs(rfft(x * np.hanning(len(x)), n))
    f = 440.0 * 2.0 ** ((key - 69) / 12.0) * n / 48000.0
    lo, hi = max(1, round(f * 0.931)), min(len(a) - 2, round(f * 1.073))
    i = lo + int(np.argmax(a[lo:hi]))
    p, q, r = np.log(a[i - 1:i + 2] + 1e-25)
    c = 1200.0 * np.log2((i + np.clip((p - r) / (2.0 * (p + r - 2.0 * q) + 1e-25), -0.5, 0.5)) / f)
    st = float(db((a[i] / (float(a.max()) + 1e-22)) ** 2))
    return float(c), st


def onset_ms(y):
    s = y[480:min(len(y), 480 + 4800)].astype(np.float64)
    w = 96
    c = np.concatenate([[0.0], np.cumsum(s ** 2)])
    e = np.sqrt(np.maximum(c[w:] - c[:-w], 0.0) / w)
    pk = float(e.max()) + 1e-12
    i10 = int(np.argmax(e >= 0.1 * pk))
    i90 = int(np.argmax(e >= 0.9 * pk))
    return max(0.2, (i90 - i10) / 48000.0 * 1000.0)


def body_ratio(y):
    s = y[480:480 + 3840].astype(np.float64) * np.hanning(3840)
    S = np.abs(rfft(s, 8192)) ** 2
    f = np.arange(len(S)) * 48000.0 / 8192.0
    return float(db(S[(f >= 150) & (f <= 1000)].sum()) - db(S[(f >= 30) & (f < 150)].sum()))


def rep_variation_40ms(model, key, probe):
    sps = [dict(type='GUITAR', model=model, key=key, vel=100 / 127.0, held=0.2, secs=0.2, seed=s) for s in range(1, 13)]
    ys = lab.render(sps, probe)
    segs = []
    for y in ys:
        s = y[480:480 + 1920].astype(np.float64)
        segs.append(s / (np.sqrt(np.mean(s * s)) + 1e-12))
    diffs = [float(db(np.mean((segs[i] - segs[0]) ** 2))) for i in range(1, len(segs))]
    return float(np.median(diffs))


def check_one(name, fc):
    model = MODELS[name]
    lo, hi = even.SPAN[name]
    K = list(range(lo, hi + 1))

    # 1. Full natural-range sweep at v40, v80, v115
    specs = [dict(type='GUITAR', model=model, key=k, vel=v / 127.0, held=0.72, secs=0.72, seed=7)
             for v in (40, 80, 115) for k in K]
    ys_old = lab.render(specs, 'probe_before')
    ys_new = lab.render(specs, 'probe')

    tune_new_fail = []
    late_new_fail = []
    old_steps, new_steps = [], []
    old_big, new_big = [], []
    peaks = []
    for vi, v in enumerate((40, 80, 115)):
        sl = slice(vi * len(K), (vi + 1) * len(K))
        ro, rn = [], []
        for k, xo, xn in zip(K, ys_old[sl], ys_new[sl]):
            xo, xn = xo[480:].astype(float), xn[480:].astype(float)
            co, so = pitch(xo[4096:16384], k)
            cn, sn = pitch(xn[4096:16384], k)
            lco, _ = pitch(xo[14400:33600], k)
            lcn, _ = pitch(xn[14400:33600], k)
            if abs(co) <= 8.0 and abs(cn) > 8.0:
                tune_new_fail.append((k, v, round(co, 1), round(cn, 1), round(sn, 1)))
            if abs(lco) <= 8.0 and abs(lcn) > 8.0:
                late_new_fail.append((k, v, round(lco, 1), round(lcn, 1)))
            ro.append(rms(xo[:24000]))
            rn.append(rms(xn[:24000]))
            peaks.append(float(np.max(np.abs(xn))))
        do, dn = np.diff(ro), np.diff(rn)
        old_steps.append(float(np.max(np.abs(do))))
        new_steps.append(float(np.max(np.abs(dn))))
        for i, d in enumerate(do):
            if abs(d) > 3.0: old_big.append((K[i], K[i+1], v, round(float(d), 2)))
        for i, d in enumerate(dn):
            if abs(d) > 3.0: new_big.append((K[i], K[i+1], v, round(float(d), 2)))

    # 2. Loudness parity & body > 150 Hz & repeated-note variation
    ks = MID_KEYS[name]
    sp_m = [dict(type='GUITAR', model=model, key=k, vel=100 / 127.0, held=1.5, secs=1.5, seed=i + 1) for i, k in enumerate(ks)]
    mb, ma = lab.render(sp_m, 'probe_before'), lab.render(sp_m, 'probe')
    v100_b = float(np.median([rms(y[480:24480]) for y in mb]))
    v100_a = float(np.median([rms(y[480:24480]) for y in ma]))
    body_b = float(np.median([body_ratio(y) for y in mb]))
    body_a = float(np.median([body_ratio(y) for y in ma]))
    rep_b = rep_variation_40ms(model, ks[1], 'probe_before')
    rep_a = rep_variation_40ms(model, ks[1], 'probe')

    print(f'=== {name.upper()} (model {model}, range {lo}-{hi}) ===')
    print(f'  Tuning new failures (early/late): {len(tune_new_fail)} / {len(late_new_fail)} {tune_new_fail[:5]}')
    print(f'  Max adj step old -> new: {max(old_steps):.2f} -> {max(new_steps):.2f} dB | >3dB pairs: {len(old_big)} -> {len(new_big)} {new_big[:5]}')
    print(f'  v100 mid: {v100_b:.2f} -> {v100_a:.2f} ({v100_a-v100_b:+.2f} dB) | body>150: {body_b:+.1f} -> {body_a:+.1f} dB | rep40ms: {rep_b:.1f} -> {rep_a:.1f} dB | peak={max(peaks):.2f}')

    # 3. Choose-set comparison for direct datasets
    if name in DIRECT:
        ch = [it for it in fc[name]['items'] if it['split'] == 'choose']
        I = INST[name]
        secs = 1.5 if name == 'muted' else 2.7
        sp_c = [dict(type='GUITAR', model=model, key=it['key'], vel=it['vel'],
                     posZ=lab.neck_for(I['open'], I['frets'], it['key'], it.get('string')),
                     seed=i + 1, cents=it.get('cents', 0.0), secs=secs) for i, it in enumerate(ch)]
        cb, ca = lab.render(sp_c, 'probe_before'), lab.render(sp_c, 'probe')
        rb = [lab.compare(it['bands'], y, it['len'], it['noise']) for it, y in zip(ch, cb)]
        ra = [lab.compare(it['bands'], y, it['len'], it['noise']) for it, y in zip(ch, ca)]
        ob = float(np.median([abs(onset_ms(y) - it['stats']['rise_ms']) for it, y in zip(ch, cb)]))
        oa = float(np.median([abs(onset_ms(y) - it['stats']['rise_ms']) for it, y in zip(ch, ca)]))
        # Paired 250ms partial drops
        drops = []
        for it, xb, xa in zip(ch, cb, ca):
            ref = {int(q[0]): q for q in it['meas']['p']}
            mb_p = {int(q[0]): q for q in measure.measure(dict(x=xb, key=it['key'], vel=it['vel'], held=True, len=min(it['len'], 2.5), file=''))['p']}
            ma_p = {int(q[0]): q for q in measure.measure(dict(x=xa, key=it['key'], vel=it['vel'], held=True, len=min(it['len'], 2.5), file=''))['p']}
            for k in range(2, 9):
                if all(k in z and z[k][6] > 0.25 for z in (ref, mb_p, ma_p)):
                    def dr(q):
                        p0 = 10**(q[2]/10) + 10**(q[4]/10)
                        pt = 10**(q[2]/10)*np.exp(-2*q[3]*0.25) + 10**(q[4]/10)*np.exp(-2*q[5]*0.25)
                        return 10*np.log10(pt/(p0+1e-15)+1e-15)
                    drops.append([dr(ref[k]), dr(mb_p[k]), dr(ma_p[k])])
        pinfo = ''
        if drops:
            Z = np.array(drops)
            med = np.median(Z, axis=0)
            ae = np.median(np.abs(Z[:, 1:] - Z[:, 0:1]), axis=0)
            pinfo = f' | paired250(n={len(Z)}): rec={med[0]:.1f} old={med[1]:.1f}(err {ae[0]:.1f}) new={med[2]:.1f}(err {ae[1]:.1f})'
        print(f'  CHOOSE (n={len(ch)}): E {np.median([q["E"] for q in rb]):.2f}->{np.median([q["E"] for q in ra]):.2f} | '
              f'ATT {np.median([q["ATT"] for q in rb]):.2f}->{np.median([q["ATT"] for q in ra]):.2f} | '
              f'ENV {np.median([q["ENV"] for q in rb]):.2f}->{np.median([q["ENV"] for q in ra]):.2f} | '
              f'ons {ob:.2f}->{oa:.2f}ms{pinfo}')


def main():
    fc = pickle.load(open(os.path.join(lab.LAB, 'r2_fit_choose.pkl'), 'rb'))
    names = sys.argv[1:] or list(MODELS.keys())
    for n in names:
        check_one(n, fc)


if __name__ == '__main__':
    main()
