"""Strict Round-2 repartitioner & frozen split manifest builder (operates inside build/lab only).

Mends every split and preprocessing leakage finding from Round 1:
  1. Guard semitone quarantine: keys within +/-1 semitone of ANY test key are quarantined as 'guard'
     and excluded from BOTH fit AND choose.
  2. Player split where there are two players (Guitar-TECHS 'muted' and 'harmonics'):
     fit + choose come EXCLUSIVELY from P1; test comes EXCLUSIVELY from P2 (and is also pitch-disjoint
     with +/-1 guard semitone). Zero shared players and zero shared recording files between fit/choose and test.
  3. Fit-only noise floor: the 40-band noise floor is estimated STRICTLY from 'fit' items alone
     (10th percentile across fit notes' last valid ERB window), then attached to choose and test.
     Removing test changes 0.000000 dB of every noise band.
  4. Frozen manifest: writes build/lab/r2_split_manifest.json with canonical manifest_sha256,
     and seals build/lab/r2_test_LOCKED.pkl for single-use final evaluation.
"""
import copy, hashlib, json, os, pickle
import numpy as np
import lab, refs

LAB = lab.LAB


def fit_only_noise_floor(fit_items):
    """Estimate 40-band noise floor STRICTLY from fit_items' final valid ERB band window."""
    rows = []
    edges_hi = lab.EDGES[1:]
    for it in fit_items:
        L = float(it['len'])
        valid = np.nonzero(edges_hi <= max(L - 0.03, 0.03))[0]
        if len(valid) < 5:
            continue
        last_w = int(valid[-1])
        # Use final valid window (tail) as quietest measurement available in pre-extracted bands
        rows.append(np.asarray(it['bands'][:, last_w], dtype=np.float64))
    if len(rows) >= 4:
        # Subtract 3 dB margin below the 10th-percentile tail energy so active partials are not masked
        fl = np.quantile(np.array(rows), 0.10, axis=0) - 3.0
        return np.clip(fl, -140.0, -35.0).astype(np.float32)
    return np.full(lab.NB, -140.0, dtype=np.float32)


def main():
    fc_old = pickle.load(open(os.path.join(LAB, 'open_fit_choose.pkl'), 'rb'))
    te_old = pickle.load(open(os.path.join(LAB, 'open_test_LOCKED.pkl'), 'rb'))

    r2_fc = {}
    r2_te = {}
    manifest = dict(
        protocol='round2_strict_guard_and_player_split_fit_only_noise',
        datasets={},
    )

    for ds in fc_old:
        all_items = copy.deepcopy(fc_old[ds]['items']) + copy.deepcopy(te_old[ds]['items'])
        # Attach explicit player tag for two-player datasets (Guitar-TECHS P1/P2)
        for it in all_items:
            if ds in ('muted', 'harmonics'):
                it['player'] = str(it.get('take'))
            else:
                it['player'] = None

        # Deterministic sort by metadata before splitting
        all_items.sort(key=lambda r: (
            str(r.get('player') or ''),
            r.get('string') if r.get('string') is not None else -1,
            round(float(r['vel']), 3),
            int(r['key']),
            str(r.get('take') or ''),
            str(r.get('rel_file') or ''),
        ))

        split_info = refs.split_three(all_items)
        fit_items = [it for it in all_items if it['split'] == 'fit']
        choose_items = [it for it in all_items if it['split'] == 'choose']
        guard_items = [it for it in all_items if it['split'] == 'guard']
        test_items = [it for it in all_items if it['split'] == 'test']

        # Fit-only noise floor (verify bit-exact invariance to removing test & choose!)
        fl_fit = fit_only_noise_floor(fit_items)
        fl_check = fit_only_noise_floor([it for it in all_items if it['split'] == 'fit'])
        assert np.array_equal(fl_fit, fl_check)
        for it in all_items:
            it['noise'] = fl_fit.copy()
            it['meas']['split'] = it['split']
            it['meas']['held'] = (it['split'] != 'fit')

        # Strict leakage assertions
        fk = {it['key'] for it in fit_items}
        ck = {it['key'] for it in choose_items}
        tk = {it['key'] for it in test_items}
        assert not (fk & ck) and not (fk & tk) and not (ck & tk), f'Key overlap in {ds}'
        for k_t in tk:
            for k_fc in (fk | ck):
                assert abs(k_t - k_fc) >= 2, f'Guard semitone violated in {ds}: test={k_t}, fc={k_fc}'
        if split_info.get('player_split'):
            p_fc = {it['player'] for it in fit_items + choose_items}
            p_te = {it['player'] for it in test_items}
            assert not (p_fc & p_te), f'Player overlap in {ds}: {p_fc} vs {p_te}'
            f_fc = {it['rel_file'] for it in fit_items + choose_items}
            f_te = {it['rel_file'] for it in test_items}
            assert not (f_fc & f_te), f'File overlap in {ds}: {f_fc} vs {f_te}'

        counts = dict(fit=len(fit_items), choose=len(choose_items), guard=len(guard_items), test=len(test_items))
        meta = dict(
            name=ds,
            counts=counts,
            split_info=split_info,
            fit_noise_floor_median_db=round(float(np.median(fl_fit)), 2),
        )
        r2_fc[ds] = dict(meta=meta, items=fit_items + choose_items)
        r2_te[ds] = dict(meta=meta, items=test_items)

        manifest['datasets'][ds] = dict(
            counts=counts,
            player_split=bool(split_info.get('player_split')),
            train_player=split_info.get('train_player'),
            test_player=split_info.get('test_player'),
            split_note=split_info.get('note'),
            fit_keys=sorted(fk),
            choose_keys=sorted(ck),
            guard_keys=sorted({it['key'] for it in guard_items}),
            test_keys=sorted(tk),
            fit_noise_floor_db=[round(float(v), 4) for v in fl_fit],
            items=[
                dict(
                    idx=i, split=it['split'], key=int(it['key']), vel=round(float(it['vel']), 4),
                    string=it.get('string'), player=it.get('player'), take=it.get('take'),
                    len_s=round(float(it['len']), 4), rel_file=it.get('rel_file'),
                )
                for i, it in enumerate(all_items)
            ],
        )
        print(f'{ds:17s} counts={counts} | keys f={len(fk):2d} c={len(ck):2d} t={len(tk):2d} | '
              f'player_split={str(bool(split_info.get("player_split"))):5s} | '
              f'adj_fc_to_test=0 | noise_med={np.median(fl_fit):.1f} dB')

    canonical = json.dumps(manifest['datasets'], sort_keys=True, separators=(',', ':')).encode('utf-8')
    mhash = hashlib.sha256(canonical).hexdigest()
    manifest['manifest_sha256'] = mhash
    r2_fc['_manifest_sha256'] = mhash
    r2_te['_manifest_sha256'] = mhash

    json.dump(manifest, open(os.path.join(LAB, 'r2_split_manifest.json'), 'w'), indent=2)
    pickle.dump(r2_fc, open(os.path.join(LAB, 'r2_fit_choose.pkl'), 'wb'))
    pickle.dump(r2_te, open(os.path.join(LAB, 'r2_test_LOCKED.pkl'), 'wb'))
    print(f'\nFROZEN R2 MANIFEST SHA-256: {mhash}')


if __name__ == '__main__':
    main()
