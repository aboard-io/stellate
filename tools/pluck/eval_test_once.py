"""SINGLE-USE FINAL EVALUATION on locked test notes (build/lab/open_test_LOCKED.pkl).

Run ONCE after all nine instruments are finalized, compiled into build/lab/probe, and frozen.
Measures before (probe_before) vs after (probe) vs open recordings on:
  - ERB spectrum by band & time (E, ATT, SUS, TAIL, ENV, BAL)
  - Onset rise time (10% -> 90% RMS, ms)
  - Partial decay error (s1/s2 decay over 0.25 s and 0.8 s, dB)
  - Tuning & inharmonic stretch error (partials 1..8, cents)
  - Attack noise & high-frequency static check (>2 kHz burst energy)
  - Body above 150 Hz (150-1000 Hz energy share in first 80 ms)
  - Velocity-100 middle-register loudness parity (within +/-1.0 dB of before)
  - Repeated-note differentiation (different seeds)
"""
import json, os, pickle, sys
import numpy as np
import lab, fit, measure

MODELS = dict(
    sitar=9, oud=11, koto=12, dulcimer=13,
    muted=14, harmonics=15, fretless=16, slap=17, pop=18,
)
MID_KEYS = dict(
    oud=[45, 50, 55, 60], koto=[57, 62, 67, 74], dulcimer=[55, 62, 67, 74],
    sitar=[48, 55, 60, 67], fretless=[33, 38, 43, 48], slap=[33, 38, 43, 48],
    pop=[33, 38, 43, 48], muted=[45, 50, 55, 60], harmonics=[57, 62, 67, 71],
)
# Direct test datasets vs relative test datasets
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
    """Ratio (dB) of 150-1000 Hz energy to <150 Hz energy over the first 80 ms after onset."""
    s = y[480:480 + 3840].astype(np.float64) * np.hanning(3840)
    S = np.abs(np.fft.rfft(s, 8192)) ** 2
    f = np.fft.rfftfreq(8192, 1.0 / 48000.0)
    hi = S[(f >= 150) & (f <= 1000)].sum() + 1e-15
    lo = S[(f >= 30) & (f < 150)].sum() + 1e-15
    return float(10 * np.log10(hi / lo))


def partial_metrics(rec_meas, mod_wav, key, length):
    """Compare tuning/stretch (cents on partials 1..8) and partial decay (dB at 0.25 s and 0.8 s)."""
    mm = measure.measure(dict(x=mod_wav, key=key, vel=0.63, len=min(length, 2.5), held=True, file=''))
    rp = {int(q[0]): q for q in rec_meas['p']}
    mp = {int(q[0]): q for q in mm['p']}
    tune_err, stretch_err, dec_err = [], [], []
    # Fundamental tuning error in cents
    f0 = 440.0 * 2.0 ** ((key - 69) / 12.0)
    tune_err.append(abs(1200 * np.log2(mm['f1'] / f0)))
    for k in range(2, 9):
        if k in rp and k in mp:
            # Stretch relative to fundamental
            r_st = 1200 * np.log2(rp[k][1] / (k * rec_meas['f1']))
            m_st = 1200 * np.log2(mp[k][1] / (k * mm['f1']))
            stretch_err.append(abs(m_st - r_st))
            # Decay drop from t=0 to t=0.25 s and 0.6 s (within measured length)
            for t in (0.25, 0.60):
                if rp[k][6] > t and mp[k][6] > t:
                    def drop(q, tt):
                        p0 = 10 ** (q[2] / 10) + 10 ** (q[4] / 10)
                        pt = 10 ** (q[2] / 10) * np.exp(-2 * q[3] * tt) + 10 ** (q[4] / 10) * np.exp(-2 * q[5] * tt)
                        return 10 * np.log10(pt / (p0 + 1e-15) + 1e-15)
                    dec_err.append(abs(drop(mp[k], t) - drop(rp[k], t)))
    return (
        float(np.median(tune_err)) if tune_err else float('nan'),
        float(np.median(stretch_err)) if stretch_err else float('nan'),
        float(np.median(dec_err)) if dec_err else float('nan'),
    )


def eval_probe_on_test(name, model, items, probe, secs=2.7):
    from instruments import INST
    I = INST[name]
    sps = []
    for i, it in enumerate(items):
        s = it.get('string')
        neck = 0.0
        if s is not None and not I.get('every') and I.get('frets') and 0 <= s < len(I['open']):
            neck = float(np.clip((it['key'] - I['open'][s]) / I['frets'], 0, 1) * 127)
        sps.append(dict(type='GUITAR', model=model, key=it['key'], vel=it['vel'],
                        posZ=neck, seed=i + 1, cents=it.get('cents', 0.0), secs=secs))
    ys = lab.render(sps, probe)
    res = [lab.compare(it['bands'], y, it['len'], it['noise']) for it, y in zip(items, ys)]
    ons_errs = [abs(onset_ms(y) - it['stats']['rise_ms']) for it, y in zip(items, ys)]
    tunes, stretches, decays = [], [], []
    for it, y in zip(items, ys):
        t, s, d = partial_metrics(it['meas'], y, it['key'], it['len'])
        if np.isfinite(t): tunes.append(t)
        if np.isfinite(s): stretches.append(s)
        if np.isfinite(d): decays.append(d)
    out = {k: round(float(np.median([q[k] for q in res])), 3) for k in ('E', 'ATT', 'SUS', 'TAIL', 'ENV', 'BAL')}
    out['onset_err_ms'] = round(float(np.median(ons_errs)), 2)
    out['tune_cents'] = round(float(np.median(tunes)), 2) if tunes else None
    out['stretch_cents'] = round(float(np.median(stretches)), 2) if stretches else None
    out['decay_db'] = round(float(np.median(decays)), 2) if decays else None
    return out


def main():
    test_data = pickle.load(open(os.path.join(lab.LAB, 'open_test_LOCKED.pkl'), 'rb'))
    base_lvl = json.load(open(os.path.join(lab.LAB, 'baseline_loudness.json')))
    report = {}
    print('=== FINAL LOCKED-TEST EVALUATION (SINGLE RUN) ===', flush=True)
    for name, model in MODELS.items():
        ds_name, is_direct = EVAL_MAP[name]
        ds = test_data[ds_name]
        items = ds['items']
        counts = ds['meta']['counts']
        secs = 1.5 if name == 'muted' else 2.7

        # Loudness parity at vel 100 middle register & repeated-note variation & body > 150 Hz
        ks = MID_KEYS[name]
        sp_mid = [dict(type='GUITAR', model=model, key=k, vel=100 / 127.0, held=1.5, secs=1.5, seed=i + 1) for i, k in enumerate(ks)]
        ys_bef = lab.render(sp_mid, 'probe_before')
        ys_aft = lab.render(sp_mid, 'probe')
        rms_bef = float(np.median([10 * np.log10((y[480:24480] ** 2).mean() + 1e-12) for y in ys_bef]))
        rms_aft = float(np.median([10 * np.log10((y[480:24480] ** 2).mean() + 1e-12) for y in ys_aft]))
        body_bef = float(np.median([body_above_150_db(y) for y in ys_bef]))
        body_aft = float(np.median([body_above_150_db(y) for y in ys_aft]))

        sp_rep = [dict(type='GUITAR', model=model, key=ks[1], vel=100 / 127.0, held=1.5, secs=1.5, seed=s) for s in (11, 22)]
        r1, r2 = lab.render(sp_rep, 'probe')
        rep_diff = float(10 * np.log10(((r1 - r2) ** 2).mean() / ((r1 ** 2).mean() + 1e-12) + 1e-12))

        j = json.load(open(os.path.join(fit.FIT, f'{name}.json')))
        burst_max = float(max(j['prof']['burstDb']))
        burst_ms = float(j['prof']['burstMs'][0])

        entry = dict(
            model=model, direct=is_direct, dataset=ds_name, split_counts=counts,
            rms_v100_before=round(rms_bef, 2), rms_v100_after=round(rms_aft, 2),
            rms_delta_db=round(rms_aft - rms_bef, 2),
            body_150_1000_vs_sub150_before=round(body_bef, 1),
            body_150_1000_vs_sub150_after=round(body_aft, 1),
            rep_diff_db=round(rep_diff, 1),
            burst_max_db=round(burst_max, 1), burst_ms=round(burst_ms, 1),
        )
        if is_direct and items:
            bef = eval_probe_on_test(name, model, items, 'probe_before', secs=secs)
            aft = eval_probe_on_test(name, model, items, 'probe', secs=secs)
            entry['test_before'] = bef
            entry['test_after'] = aft
            print(f'{name:10s} [DIRECT {ds_name} {counts}] E: {bef["E"]:.2f} -> {aft["E"]:.2f} dB | '
                  f'ATT {bef["ATT"]:.2f}->{aft["ATT"]:.2f} SUS {bef["SUS"]:.2f}->{aft["SUS"]:.2f} '
                  f'BAL {bef["BAL"]:.2f}->{aft["BAL"]:.2f} | '
                  f'v100 {rms_bef:.2f}->{rms_aft:.2f} ({rms_aft-rms_bef:+.2f} dB) | rep {rep_diff:.1f} dB | '
                  f'noise max {burst_max:.1f} dB/{burst_ms:.1f}ms', flush=True)
        else:
            # Relative/extrapolated: report test score on relative ONLY labeled clearly as relative, never pretending direct
            entry['note'] = f'No direct open single-note test bank on disk; derived from open relative ({ds_name}) + physics.'
            print(f'{name:10s} [RELATIVE {ds_name} {counts}] (no direct test set) | '
                  f'v100 {rms_bef:.2f}->{rms_aft:.2f} ({rms_aft-rms_bef:+.2f} dB) | body>150 {body_bef:+.1f}->{body_aft:+.1f} dB | '
                  f'rep {rep_diff:.1f} dB | noise max {burst_max:.1f} dB/{burst_ms:.1f}ms', flush=True)
        report[name] = entry

    json.dump(report, open(os.path.join(lab.LAB, 'final_test_report.json'), 'w'), indent=2)
    print('Saved build/lab/final_test_report.json', flush=True)


if __name__ == '__main__':
    main()
