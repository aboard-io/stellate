"""SINGLE-USE FINAL EVALUATION on frozen locked test notes (build/lab/r2_test_LOCKED.pkl).

Enforces single-use lock via build/lab/R2_FINAL_TEST_LOCK.json keyed on the frozen split manifest SHA-256.
Run ONCE after the last constant is set and compiled into GuitarTables.h, build/lab/probe, and build/engine.
Records:
  - manifest_sha256, GuitarTables.h SHA-256, Guitar.cpp SHA-256, probe SHA-256, timestamp
  - Direct locked-test scores (before vs after): ERB E, ATT, SUS, TAIL, ENV, BAL, onset rise error (ms),
    paired 250ms & 600ms partial decay error with matched/missing counts, fundamental tuning & stretch (cents),
    and jawari buzz bloom (sitar).
  - Full natural-range tuning & adjacent-key evenness sweep (v40/80/115), v100 loudness parity, body > 150 Hz,
    and 12-seed 0-40ms repeated-note variation.
"""
import hashlib, json, os, pickle, sys, time
import numpy as np
from scipy.fft import rfft
import lab, fit, even, measure
from instruments import INST

MODELS = dict(
    sitar=9, oud=11, koto=12, dulcimer=13,
    muted=14, harmonics=15, fretless=16, slap=17, pop=18,
)
MID_KEYS = dict(
    oud=[45, 50, 55, 60], koto=[57, 62, 67, 74], dulcimer=[55, 62, 67, 74],
    sitar=[48, 55, 60, 67], fretless=[33, 38, 43, 48], slap=[33, 38, 43, 48],
    pop=[33, 38, 43, 48], muted=[45, 50, 55, 60], harmonics=[57, 62, 67, 71],
)
EVAL_MAP = dict(
    muted=('muted', True),
    harmonics=('harmonics', True),
    fretless=('fretless', True),
    sitar=('sitar', True),
    slap=('growlybass', False),
    pop=('growlybass', False),
    oud=('nylon', False),
    koto=('dantranh', False),
    dulcimer=('dantranh', False),
)

LOCK_PATH = os.path.join(lab.LAB, 'R2_FINAL_TEST_LOCK.json')


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def onset_ms(y):
    s = y[480:min(len(y), 480 + 4800)].astype(np.float64)
    w = 96
    c = np.concatenate([[0.0], np.cumsum(s ** 2)])
    e = np.sqrt(np.maximum(c[w:] - c[:-w], 0.0) / w)
    pk = float(e.max()) + 1e-12
    i10 = int(np.argmax(e >= 0.1 * pk))
    i90 = int(np.argmax(e >= 0.9 * pk))
    return max(0.2, (i90 - i10) / 48000.0 * 1000.0)


def body_above_150_db(y):
    s = y[480:480 + 3840].astype(np.float64) * np.hanning(3840)
    S = np.abs(rfft(s, 8192)) ** 2
    f = np.fft.rfftfreq(8192, 1.0 / 48000.0)
    hi = S[(f >= 150) & (f <= 1000)].sum() + 1e-15
    lo = S[(f >= 30) & (f < 150)].sum() + 1e-15
    return float(10 * np.log10(hi / lo))


def pitch_cents(x, key):
    n = 131072
    a = np.abs(rfft(x * np.hanning(len(x)), n))
    f = 440.0 * 2.0 ** ((key - 69) / 12.0) * n / 48000.0
    lo, hi = max(1, round(f * 0.931)), min(len(a) - 2, round(f * 1.073))
    i = lo + int(np.argmax(a[lo:hi]))
    p, q, r = np.log(a[i - 1:i + 2] + 1e-25)
    return float(1200.0 * np.log2((i + np.clip((p - r) / (2.0 * (p + r - 2.0 * q) + 1e-25), -0.5, 0.5)) / f))


def paired_partial_metrics(items, ys_bef, ys_aft, times=(0.25, 0.60)):
    """Paired comparison on IDENTICAL eligible partials across recording, before, and after, with coverage counts."""
    tune_b, tune_a = [], []
    str_b, str_a = [], []
    dec_pairs = []  # (rec_drop, bef_drop, aft_drop)
    eligible_rec = 0
    missing_bef, missing_aft = 0, 0
    for it, yb, ya in zip(items, ys_bef, ys_aft):
        mb = measure.measure(dict(x=yb, key=it['key'], vel=it['vel'], len=min(it['len'], 2.5), held=True, file=''))
        ma = measure.measure(dict(x=ya, key=it['key'], vel=it['vel'], len=min(it['len'], 2.5), held=True, file=''))
        # Compare against recording's actual f1 (since cents offset was injected when rendering)
        f_ref = it['meas']['f1']
        tune_b.append(abs(1200 * np.log2(mb['f1'] / f_ref)))
        tune_a.append(abs(1200 * np.log2(ma['f1'] / f_ref)))
        rp = {int(q[0]): q for q in it['meas']['p']}
        bp = {int(q[0]): q for q in mb['p']}
        ap = {int(q[0]): q for q in ma['p']}
        for k in range(2, 9):
            if k in rp and k in bp and k in ap:
                r_st = 1200 * np.log2(rp[k][1] / (k * f_ref))
                str_b.append(abs(1200 * np.log2(bp[k][1] / (k * mb['f1'])) - r_st))
                str_a.append(abs(1200 * np.log2(ap[k][1] / (k * ma['f1'])) - r_st))
            for t in times:
                if k in rp and rp[k][6] > t:
                    eligible_rec += 1
                    hb = (k in bp and bp[k][6] > t)
                    ha = (k in ap and ap[k][6] > t)
                    if not hb: missing_bef += 1
                    if not ha: missing_aft += 1
                    if hb and ha:
                        def dr(q):
                            p0 = 10**(q[2]/10) + 10**(q[4]/10)
                            pt = 10**(q[2]/10)*np.exp(-2*q[3]*t) + 10**(q[4]/10)*np.exp(-2*q[5]*t)
                            return 10*np.log10(pt/(p0+1e-15)+1e-15)
                        dec_pairs.append((dr(rp[k]), dr(bp[k]), dr(ap[k])))
    Z = np.array(dec_pairs) if dec_pairs else np.zeros((0, 3))
    return dict(
        tune_cents_bef=round(float(np.median(tune_b)), 2) if tune_b else None,
        tune_cents_aft=round(float(np.median(tune_a)), 2) if tune_a else None,
        stretch_cents_bef=round(float(np.median(str_b)), 2) if str_b else None,
        stretch_cents_aft=round(float(np.median(str_a)), 2) if str_a else None,
        decay_eligible_rec=eligible_rec,
        decay_paired_count=len(dec_pairs),
        decay_missing_bef=missing_bef,
        decay_missing_aft=missing_aft,
        decay_rec_med_db=round(float(np.median(Z[:, 0])), 2) if len(Z) else None,
        decay_bef_med_db=round(float(np.median(Z[:, 1])), 2) if len(Z) else None,
        decay_aft_med_db=round(float(np.median(Z[:, 2])), 2) if len(Z) else None,
        decay_err_bef_db=round(float(np.median(np.abs(Z[:, 1] - Z[:, 0]))), 2) if len(Z) else None,
        decay_err_aft_db=round(float(np.median(np.abs(Z[:, 2] - Z[:, 0]))), 2) if len(Z) else None,
    )


def eval_pair_on_test(name, model, items, secs=2.7):
    I = INST[name]
    sps = []
    for i, it in enumerate(items):
        s = it.get('string')
        neck = 0.0
        if s is not None and not I.get('every') and I.get('frets') and 0 <= s < len(I['open']):
            neck = float(np.clip((it['key'] - I['open'][s]) / I['frets'], 0, 1) * 127)
        sps.append(dict(type='GUITAR', model=model, key=it['key'], vel=it['vel'],
                        posZ=neck, seed=i + 1, cents=it.get('cents', 0.0), secs=secs))
    ys_b = lab.render(sps, 'probe_before')
    ys_a = lab.render(sps, 'probe')
    rb = [lab.compare(it['bands'], y, it['len'], it['noise']) for it, y in zip(items, ys_b)]
    ra = [lab.compare(it['bands'], y, it['len'], it['noise']) for it, y in zip(items, ys_a)]
    ob = round(float(np.median([abs(onset_ms(y) - it['stats']['rise_ms']) for it, y in zip(items, ys_b)])), 2)
    oa = round(float(np.median([abs(onset_ms(y) - it['stats']['rise_ms']) for it, y in zip(items, ys_a)])), 2)
    pm = paired_partial_metrics(items, ys_b, ys_a, times=(0.25,) if name == 'muted' else (0.25, 0.60))
    bef = {k: round(float(np.median([q[k] for q in rb])), 3) for k in ('E', 'ATT', 'SUS', 'TAIL', 'ENV', 'BAL')}
    aft = {k: round(float(np.median([q[k] for q in ra])), 3) for k in ('E', 'ATT', 'SUS', 'TAIL', 'ENV', 'BAL')}
    bef['onset_err_ms'] = ob
    aft['onset_err_ms'] = oa
    return bef, aft, pm


def sweep_metrics(name, model):
    lo, hi = even.SPAN[name]
    K = list(range(lo, hi + 1))
    sps = [dict(type='GUITAR', model=model, key=k, vel=v / 127.0, held=0.72, secs=0.72, seed=7)
           for v in (40, 80, 115) for k in K]
    yb, ya = lab.render(sps, 'probe_before'), lab.render(sps, 'probe')
    new_tune_fails, max_step_b, max_step_a = 0, 0.0, 0.0
    for vi in range(3):
        sl = slice(vi * len(K), (vi + 1) * len(K))
        ro, rn = [], []
        for k, xo, xn in zip(K, yb[sl], ya[sl]):
            xo, xn = xo[480:].astype(float), xn[480:].astype(float)
            co, cn = pitch_cents(xo[4096:16384], k), pitch_cents(xn[4096:16384], k)
            if abs(co) <= 8.0 and abs(cn) > 8.0:
                new_tune_fails += 1
            ro.append(10 * np.log10(np.mean(xo[:24000] ** 2) + 1e-20))
            rn.append(10 * np.log10(np.mean(xn[:24000] ** 2) + 1e-20))
        max_step_b = max(max_step_b, float(np.max(np.abs(np.diff(ro)))))
        max_step_a = max(max_step_a, float(np.max(np.abs(np.diff(rn)))))
    return new_tune_fails, round(max_step_b, 2), round(max_step_a, 2)


def main():
    manifest = json.load(open(os.path.join(lab.LAB, 'r2_split_manifest.json')))
    mhash = manifest['manifest_sha256']
    if os.path.exists(LOCK_PATH):
        prev = json.load(open(LOCK_PATH))
        if prev.get('manifest_sha256') == mhash:
            raise SystemExit(f'REFUSED: locked test evaluation already ran ONCE for manifest {mhash} at {prev.get("timestamp")}.')

    test_data = pickle.load(open(os.path.join(lab.LAB, 'r2_test_LOCKED.pkl'), 'rb'))
    assert test_data.get('_manifest_sha256') == mhash, 'Test pickle manifest SHA-256 mismatch!'

    tables_sha = sha256_file(os.path.join(lab.ROOT, 'src/stellate88/GuitarTables.h'))
    cpp_sha = sha256_file(os.path.join(lab.ROOT, 'src/stellate88/Guitar.cpp'))
    probe_sha = sha256_file(os.path.join(lab.LAB, 'probe'))
    probe_bef_sha = sha256_file(os.path.join(lab.LAB, 'probe_before'))

    report = dict(
        manifest_sha256=mhash,
        guitar_tables_sha256=tables_sha,
        guitar_cpp_sha256=cpp_sha,
        probe_sha256=probe_sha,
        probe_before_sha256=probe_bef_sha,
        timestamp=time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
        instruments={},
    )
    print(f'=== ROUND-2 SINGLE LOCKED-TEST EVALUATION (manifest {mhash[:12]}) ===', flush=True)
    for name, model in MODELS.items():
        ds_name, is_direct = EVAL_MAP[name]
        ds = test_data[ds_name]
        items = ds['items']
        counts = ds['meta']['counts']
        secs = 1.5 if name == 'muted' else 2.7

        ks = MID_KEYS[name]
        sp_mid = [dict(type='GUITAR', model=model, key=k, vel=100 / 127.0, held=1.5, secs=1.5, seed=i + 1) for i, k in enumerate(ks)]
        ys_bef = lab.render(sp_mid, 'probe_before')
        ys_aft = lab.render(sp_mid, 'probe')
        rms_bef = float(np.median([10 * np.log10((y[480:24480] ** 2).mean() + 1e-12) for y in ys_bef]))
        rms_aft = float(np.median([10 * np.log10((y[480:24480] ** 2).mean() + 1e-12) for y in ys_aft]))
        body_bef = float(np.median([body_above_150_db(y) for y in ys_bef]))
        body_aft = float(np.median([body_above_150_db(y) for y in ys_aft]))

        # 12-seed normalized 0-40 ms attack variation
        sp_rep = [dict(type='GUITAR', model=model, key=ks[1], vel=100 / 127.0, held=0.2, secs=0.2, seed=s) for s in range(1, 13)]
        rb12, ra12 = lab.render(sp_rep, 'probe_before'), lab.render(sp_rep, 'probe')
        def rep12(arr):
            segs = [y[480:480+1920].astype(float) / (np.sqrt(np.mean(y[480:480+1920].astype(float)**2)) + 1e-12) for y in arr]
            return round(float(np.median([10*np.log10(np.mean((segs[i]-segs[0])**2)+1e-15) for i in range(1, len(segs))])), 2)
        rep_bef, rep_aft = rep12(rb12), rep12(ra12)
        new_tfail, step_b, step_a = sweep_metrics(name, model)

        entry = dict(
            model=model, direct=is_direct, dataset=ds_name, split_counts=counts,
            new_tuning_failures=new_tfail, max_adj_step_before=step_b, max_adj_step_after=step_a,
            rms_v100_before=round(rms_bef, 2), rms_v100_after=round(rms_aft, 2),
            rms_delta_db=round(rms_aft - rms_bef, 2),
            body_150_before=round(body_bef, 1), body_150_after=round(body_aft, 1),
            rep40_before_db=rep_bef, rep40_after_db=rep_aft,
        )
        if is_direct and items:
            bef, aft, pm = eval_pair_on_test(name, model, items, secs=secs)
            entry['test_before'] = bef
            entry['test_after'] = aft
            entry['paired_partials'] = pm
            print(f'{name:10s} [DIRECT {ds_name} {counts}] E {bef["E"]:.2f}->{aft["E"]:.2f} ATT {bef["ATT"]:.2f}->{aft["ATT"]:.2f} '
                  f'ENV {bef["ENV"]:.2f}->{aft["ENV"]:.2f} ons {bef["onset_err_ms"]}->{aft["onset_err_ms"]}ms '
                  f'pdec({pm["decay_paired_count"]}/{pm["decay_eligible_rec"]}) {pm["decay_err_bef_db"]}->{pm["decay_err_aft_db"]}dB | '
                  f'tfail={new_tfail} step {step_b}->{step_a}dB v100 {rms_aft-rms_bef:+.2f}dB rep {rep_bef}->{rep_aft}dB', flush=True)
        else:
            entry['note'] = f'No direct open single-note test bank evaluated; derived from open relative ({ds_name}) + physics.'
            print(f'{name:10s} [RELATIVE {ds_name} {counts}] tfail={new_tfail} step {step_b}->{step_a}dB '
                  f'v100 {rms_aft-rms_bef:+.2f}dB body>150 {body_bef:+.1f}->{body_aft:+.1f}dB rep {rep_bef}->{rep_aft}dB', flush=True)
        report['instruments'][name] = entry

    json.dump(report, open(os.path.join(lab.LAB, 'r2_final_test_report.json'), 'w'), indent=2)
    json.dump(dict(manifest_sha256=mhash, guitar_tables_sha256=tables_sha, guitar_cpp_sha256=cpp_sha,
                   probe_sha256=probe_sha, timestamp=report['timestamp'], locked=True),
              open(LOCK_PATH, 'w'), indent=2)
    print(f'LOCKED & SAVED build/lab/r2_final_test_report.json and {LOCK_PATH}', flush=True)


if __name__ == '__main__':
    main()
