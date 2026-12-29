"""Read-only measurement extractor for open plucked-string recordings in $STELLATE_REF.

STRICT ANTI-LEAKAGE PROTOCOL (Round 2):
  1. Partition EVERY dataset into fit / choose / guard / test BEFORE any audio-derived preprocessing:
     - Keys within +/-1 semitone of ANY test key are quarantined as 'guard' and excluded from BOTH fit and choose.
     - Where a dataset has 2 players (Guitar-TECHS: P1 and P2), fit+choose use P1 only and test uses P2 only
       (in addition to the +/-1 semitone pitch guard).
  2. Derive octave shift and the 40-band noise floor STRICTLY from the 'fit' split ALONE.
     Removing 'test' or 'choose' changes 0.000000 dB of every preprocessing quantity.
  3. Measure each note independently (single-note FFT partials, decays, ERB bands, first-60ms onset stats,
     and repeated-note variance on fit/choose).
  4. Write a frozen split manifest (build/lab/split_manifest.json) with source file, SHA-256, segment bounds,
     player, key, split, fit-only noise floor, and canonical manifest_sha256.
  5. Seal test notes into build/lab/open_test_LOCKED.pkl (never opened until the single final evaluation).

Never modifies anything in $STELLATE_REF and stores no recordings in the repository.
"""
import hashlib, json, os, pickle, shutil, sys
import numpy as np
import refs, lab, measure

SETS = [
    # Direct open datasets
    ('muted', 280, 1.5),
    ('harmonics', 120, 4.0),
    ('fretless', 180, 5.0),
    ('sitar', 60, 5.0),
    ('dulcimer_fs', 20, 3.0),
    # Open relatives
    ('growlybass', 240, 5.0),
    ('nylon', 180, 5.0),
    ('pipaset', 140, 4.0),
    ('dantranh', 120, 5.0),
    ('hungarian_zither', 120, 5.0),
]

INVENTORY_DIRS = [
    ('guitar-techs', 'open-more/guitar-techs'),
    ('guitarset', 'open-more/guitarset'),
    ('pipaset', 'open-more/pipaset'),
    ('mandolin-ferrosintesis', 'open-more/mandolin-ferrosintesis'),
    ('ergo', 'open-sfz/sfzinstruments__karoryfer.ergo'),
    ('growlybass', 'open-sfz/sfzinstruments__karoryfer.growlybass'),
    ('pastabass', 'open-sfz/sfzinstruments__karoryfer.pastabass'),
    ('hungarian-zither', 'open-sfz/sfzinstruments__hungarian_zither'),
]

_SHA_CACHE = {}


def sha256_file(path):
    if path not in _SHA_CACHE:
        h = hashlib.sha256()
        with open(path, 'rb') as f:
            for chunk in iter(lambda: f.read(1 << 20), b''):
                h.update(chunk)
        _SHA_CACHE[path] = h.hexdigest()
    return _SHA_CACHE[path]


def detect_octave_shift(fit_notes):
    """Verify MIDI key octave (0, -12, +12, -24, +24) strictly using FIT notes alone."""
    sample = [fit_notes[int(i)] for i in np.linspace(0, len(fit_notes) - 1, min(8, len(fit_notes)))]
    best_shift, best_hits = 0, -1
    for shift in (0, -12, 12, -24, 24):
        hits = 0
        for n in sample:
            k = n['key'] + shift
            if not (16 <= k <= 104):
                continue
            f1, _, fs = measure.partials(n['x'].astype(np.float64), k, n['len'])
            c = abs(1200 * np.log2(f1 / 440.0) - 100 * (k - 69))
            if len(fs) >= 2 and c < 70:
                hits += 1
        if hits > best_hits:
            best_hits = hits
            best_shift = shift
    return best_shift, best_hits


def onset_and_60ms_stats(x, f1, length):
    """Measure first-60ms onset shape: rise time (10%->90%), 0-5/5-20/20-60 ms RMS, body >150 Hz, HF >4 kHz."""
    sr = refs.SR
    pre_rms = float(np.sqrt(np.mean(x[:400] ** 2) + 1e-14))
    y = x[480:min(len(x), 480 + int(max(length, 0.2) * sr))].astype(np.float64)
    if len(y) < 960:
        return dict(rise_ms=5.0, rms_db=-40.0, peak_db=-30.0, pre_db=-90.0)
    w = 96
    c = np.concatenate([[0.0], np.cumsum(y[:min(len(y), 4800)] ** 2)])
    e = np.sqrt(np.maximum(c[w:] - c[:-w], 0.0) / w)
    pk = float(e.max()) + 1e-12
    i10 = int(np.argmax(e >= 0.1 * pk))
    i90 = int(np.argmax(e >= 0.9 * pk))
    rise_ms = max(0.2, (i90 - i10) / sr * 1000.0)
    rms05 = float(10 * np.log10(np.mean(y[:min(len(y), sr // 2)] ** 2) + 1e-12))
    peak_db = float(20 * np.log10(np.max(np.abs(y[:min(len(y), sr // 2)])) + 1e-12))
    # First 60 ms sub-window levels relative to 0-60 ms RMS
    n60 = min(len(y), int(0.060 * sr))
    rms60 = float(10 * np.log10(np.mean(y[:n60] ** 2) + 1e-12))
    r0_5 = float(10 * np.log10(np.mean(y[:min(len(y), 240)] ** 2) + 1e-12)) - rms60
    r5_20 = float(10 * np.log10(np.mean(y[240:min(len(y), 960)] ** 2) + 1e-12)) - rms60
    r20_60 = float(10 * np.log10(np.mean(y[960:n60] ** 2) + 1e-12)) - rms60
    # 0-60 ms spectral ratios (body 150-1000 vs <150, HF >4k vs total)
    s60 = y[:n60] * np.hanning(n60)
    S = np.abs(np.fft.rfft(s60, 8192)) ** 2
    f = np.fft.rfftfreq(8192, 1.0 / sr)
    body150 = float(10 * np.log10((S[(f >= 150) & (f <= 1000)].sum() + 1e-15) / (S[(f >= 30) & (f < 150)].sum() + 1e-15)))
    hf4k = float(10 * np.log10((S[f >= 4000].sum() + 1e-15) / (S[f >= 30].sum() + 1e-15)))
    # 0-60 ms vs 200-300 ms decay drop (useful for short muted notes)
    if len(y) >= int(0.30 * sr):
        rms250 = float(10 * np.log10(np.mean(y[int(0.20 * sr):int(0.30 * sr)] ** 2) + 1e-12))
        drop_250 = rms250 - rms60
    else:
        drop_250 = None
    return dict(
        rise_ms=round(rise_ms, 3), rms_db=round(rms05, 3), peak_db=round(peak_db, 3),
        pre_db=round(float(20 * np.log10(pre_rms)), 3),
        r0_5=round(r0_5, 3), r5_20=round(r5_20, 3), r20_60=round(r20_60, 3),
        body150_60ms=round(body150, 3), hf4k_60ms=round(hf4k, 3),
        drop_250_db=round(drop_250, 3) if drop_250 is not None else None,
    )


def compute_fit_noise_floor(fit_notes):
    """Compute 40-band noise floor STRICTLY from FIT notes alone."""
    L = []
    for n in fit_notes:
        k = int(n['len'] * refs.SR)
        if k < 24000:
            continue
        z = np.zeros(480 + 12000 + 480, np.float32)
        z[480:480 + 12000] = n['x'][k - 12000:k] * np.hanning(12000)
        L.append(10 * np.log10(lab.bands(z)[:, :7] @ np.diff(lab.EDGES)[:7] / 0.25 / 0.375 + 1e-14))
    return np.quantile(np.array(L), 0.1, 0).astype(np.float32) if len(L) >= 4 else np.full(lab.NB, -140.0, np.float32)


def repeated_note_spread(notes_list):
    """Measure normalized 0-40ms RMS difference (dB) between repeated takes of the same (key, vel, player)."""
    groups = {}
    for n in notes_list:
        gk = (n['key'], round(n['vel'], 2), n.get('player') or '')
        groups.setdefault(gk, []).append(n)
    diffs = []
    for g in groups.values():
        if len(g) < 2:
            continue
        segs = []
        for n in g:
            s = n['x'][480:480 + 1920].astype(np.float64)
            s = s / (np.sqrt(np.mean(s ** 2)) + 1e-12)
            segs.append(s)
        for i in range(1, len(segs)):
            # Best small lag alignment within +/-24 samples (0.5 ms) so onset-jitter doesn't inflate spread
            best = 1e9
            for lag in range(-24, 25):
                a = segs[0][max(0, lag):len(segs[0]) + min(0, lag)]
                b = segs[i][max(0, -lag):len(segs[i]) + min(0, -lag)]
                v = float(np.mean((a - b) ** 2))
                if v < best:
                    best = v
            diffs.append(float(10 * np.log10(best + 1e-12)))
    return round(float(np.median(diffs)), 2) if diffs else None


def extract_dataset(name, most, secs):
    print(f'Extracting {name} (most={most}, secs={secs})...', flush=True)
    # 1. Load notes WITHOUT splitting yet, then split BEFORE ANY preprocessing!
    N = refs.notes(name, most=most, secs=secs, do_split=False)
    if not N:
        print(f'  WARNING: 0 notes for {name}')
        return None, None, None

    split_info = refs.split_three(N)
    fit_raw = [n for n in N if n['split'] == 'fit']
    if not fit_raw:
        print(f'  WARNING: 0 fit notes for {name}')
        return None, None, None

    # 2. Octave shift derived STRICTLY from FIT notes alone
    shift, hits = detect_octave_shift(fit_raw)
    if shift != 0:
        print(f'  octave correction (from FIT alone) for {name}: {shift:+d} semitones (verified {hits}/{min(8, len(fit_raw))})', flush=True)
        for n in N:
            n['key'] += shift
        for kfield in ('fit_keys', 'choose_keys', 'test_keys', 'guard_keys'):
            split_info[kfield] = [k + shift for k in split_info[kfield]]

    # 3. Single-note independent measurement (zero cross-note pooling)
    M = measure.measure_all(N, jobs=4)
    kept_N, kept_M = [], []
    for n, m in zip(N, M):
        c = 1200 * np.log2(m['f1'] / 440.0) - 100 * (n['key'] - 69)
        if len(m['p']) >= 1 and abs(c) < 85:
            n['cents'] = float(c)
            m['split'] = n['split']
            m['held'] = n['held']
            kept_N.append(n)
            kept_M.append(m)

    # 4. Noise floor & repeated-note spread derived STRICTLY from FIT notes alone!
    fit_kept = [n for n in kept_N if n['split'] == 'fit']
    fit_noise = compute_fit_noise_floor(fit_kept)
    fit_rep_spread_db = repeated_note_spread(fit_kept)
    for n in kept_N:
        n['noise'] = fit_noise

    # Drop 'guard' notes from both fit_choose and test (kept only in manifest for auditability)
    def pack(idx, n, m):
        A = 10 * np.log10(lab.bands(n['x']) + 1e-14).astype(np.float32)
        st = onset_and_60ms_stats(n['x'], m['f1'], n['len'])
        rel_file = os.path.relpath(n['file'], refs.reference_root()).replace('\\', '/')
        return dict(
            id=f'{name}_{idx:04d}',
            key=int(n['key']), vel=float(n['vel']), string=n.get('string'),
            take=n.get('take'), player=n.get('player'),
            seg_s=n.get('seg_s'), len=float(n['len']), cents=float(n['cents']),
            split=n['split'], held=bool(n['held']),
            noise=fit_noise.copy(),
            bands=A,
            meas=dict(key=int(m['key']), vel=float(m['vel']), string=m['string'], held=bool(m['held']),
                      split=m['split'], len=float(m['len']), f1=float(m['f1']), B=float(m['B']),
                      p=m['p'], glide=m['glide'], pre=m['pre'], rms=float(m['rms'])),
            stats=st,
            rel_file=rel_file,
            file_sha256=sha256_file(n['file']),
        )

    packed = [pack(i, n, m) for i, (n, m) in enumerate(zip(kept_N, kept_M))]
    fc_items = [p for p in packed if p['split'] in ('fit', 'choose')]
    test_items = [p for p in packed if p['split'] == 'test']
    counts = {sp: sum(1 for p in packed if p['split'] == sp) for sp in ('fit', 'choose', 'guard', 'test')}

    # Re-verify zero leakage on surviving notes
    f_keys = {p['key'] for p in packed if p['split'] == 'fit'}
    c_keys = {p['key'] for p in packed if p['split'] == 'choose'}
    t_keys = {p['key'] for p in packed if p['split'] == 'test'}
    assert not (f_keys & c_keys) and not (f_keys & t_keys) and not (c_keys & t_keys)
    for kt in t_keys:
        for kfc in (f_keys | c_keys):
            assert abs(kt - kfc) >= 2, f'Surviving guard violation in {name}: test {kt} vs {kfc}'
    if split_info.get('player_split'):
        fc_pl = {p['player'] for p in fc_items}
        te_pl = {p['player'] for p in test_items}
        assert not (fc_pl & te_pl), f'Player leakage in {name}: {fc_pl} vs {te_pl}'

    print(f'  {name:17s} counts={counts} | keys f={len(f_keys)} c={len(c_keys)} t={len(t_keys)} | '
          f'player_split={split_info.get("player_split")} | fit_rep_spread={fit_rep_spread_db} dB', flush=True)

    meta = dict(
        name=name, counts=counts, octave_shift=int(shift),
        fit_rep_spread_db=fit_rep_spread_db,
        split_info=dict(split_info, surviving_fit_keys=sorted(f_keys),
                        surviving_choose_keys=sorted(c_keys), surviving_test_keys=sorted(t_keys)),
    )
    manifest_entry = dict(
        name=name,
        counts=counts,
        octave_shift=int(shift),
        player_split=bool(split_info.get('player_split')),
        train_player=split_info.get('train_player'),
        test_player=split_info.get('test_player'),
        split_note=split_info.get('note'),
        fit_keys=sorted(f_keys),
        choose_keys=sorted(c_keys),
        test_keys=sorted(t_keys),
        guard_keys=sorted({p['key'] for p in packed if p['split'] == 'guard'}),
        fit_noise_floor_db=[round(float(v), 4) for v in fit_noise],
        fit_rep_spread_db=fit_rep_spread_db,
        items=[
            dict(
                id=p['id'], split=p['split'], rel_file=p['rel_file'],
                file_sha256=p['file_sha256'], seg_s=p['seg_s'],
                player=p['player'], string=p['string'], key=p['key'],
                vel=round(p['vel'], 4), take=p['take'], len_s=round(p['len'], 4),
            )
            for p in packed
        ],
    )
    return dict(meta=meta, items=fc_items), dict(meta=meta, items=test_items), manifest_entry


def collect_inventory():
    inv = {}
    for sid, rel in INVENTORY_DIRS:
        base = os.path.join(refs.reference_root(), rel)
        sha_path = os.path.join(base, 'SHA256')
        src_path = os.path.join(base, 'SOURCE.json')
        if not (os.path.exists(sha_path) and os.path.exists(src_path)):
            continue
        meta = json.load(open(src_path))
        rows = []
        for line in open(sha_path):
            line = line.strip()
            if not line:
                continue
            parts = line.split(None, 1)
            if len(parts) != 2:
                continue
            h, fname = parts
            fpath = os.path.join(base, 'files', fname)
            if not os.path.isfile(fpath):
                continue
            sz = os.path.getsize(fpath)
            rows.append((sz, h, os.path.join(rel, 'files', fname).replace('\\', '/')))
        inv[sid] = dict(meta=meta, rel=rel, files=len(rows), bytes=sum(r[0] for r in rows), rows=rows)
    return inv


def main():
    os.makedirs(lab.LAB, exist_ok=True)
    fit_choose = {}
    test_locked = {}
    manifest = dict(protocol='round2_strict_guard_and_player_split_fit_only_preproc', datasets={})
    for name, most, secs in SETS:
        fc, te, mf = extract_dataset(name, most, secs)
        if fc is not None:
            fit_choose[name] = fc
            test_locked[name] = te
            manifest['datasets'][name] = mf

    canonical = json.dumps(manifest['datasets'], sort_keys=True, separators=(',', ':')).encode('utf-8')
    manifest_sha256 = hashlib.sha256(canonical).hexdigest()
    manifest['manifest_sha256'] = manifest_sha256

    for d in (fit_choose, test_locked):
        d['_manifest_sha256'] = manifest_sha256

    json.dump(manifest, open(os.path.join(lab.LAB, 'split_manifest.json'), 'w'), indent=2)
    pickle.dump(fit_choose, open(os.path.join(lab.LAB, 'open_fit_choose.pkl'), 'wb'))
    pickle.dump(test_locked, open(os.path.join(lab.LAB, 'open_test_LOCKED.pkl'), 'wb'))
    inv = collect_inventory()
    json.dump(inv, open(os.path.join(lab.LAB, 'open_inventory.json'), 'w'))
    print(f'\nFROZEN MANIFEST SHA-256: {manifest_sha256}')
    print('Saved split_manifest.json, open_fit_choose.pkl, open_test_LOCKED.pkl, open_inventory.json.')

    if os.path.exists(refs.CACHE):
        shutil.rmtree(refs.CACHE)
        print('Cleaned temporary decoded audio cache.')


if __name__ == '__main__':
    main()
