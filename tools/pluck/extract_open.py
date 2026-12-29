"""Read-only measurement extractor for open plucked-string recordings in ~/dev/stellate-ref.

Reads verified open recordings, verifies pitch octaves against FFT fundamentals, extracts per-note
partial measurements (measure.py) and ERB-band energy matrices (lab.bands), splits strictly into
three pitch-disjoint sets (fit / choose / test, with a +/-1 semitone guard band so no test note
is a neighbor or shifted/alternate take of any fitted note), and saves:
  - build/lab/open_fit_choose.pkl   (fit + choose splits ONLY; no raw audio)
  - build/lab/open_test_LOCKED.pkl  (test split ONLY; never opened until single final evaluation)
  - build/lab/open_inventory.json   (SHA-256 & byte-size inventory for sources.json / files.tsv)

Never modifies anything in ~/dev/stellate-ref and stores no recordings in the repository.
"""
import json, os, pickle, sys
import numpy as np
import refs, lab, measure

SETS = [
    # Direct open datasets for fitted instruments
    ('muted', 220, 1.5),
    ('harmonics', 120, 4.0),
    ('fretless', 180, 5.0),
    ('sitar', 60, 5.0),
    # Open relatives for slap/pop bass, oud, koto, dulcimer
    ('growlybass', 180, 5.0),
    ('growlybass_stac', 90, 2.0),
    ('pastabass', 140, 5.0),
    ('hungarian_zither', 120, 5.0),
    ('pipaset', 140, 4.0),
    ('dantranh', 120, 5.0),
    ('nylon', 140, 5.0),
]

INVENTORY_DIRS = [
    ('guitar-techs', 'open-more/guitar-techs'),
    ('guitarset', 'open-more/guitarset'),
    ('pipaset', 'open-more/pipaset'),
    ('ergo', 'open-sfz/sfzinstruments__karoryfer.ergo'),
    ('growlybass', 'open-sfz/sfzinstruments__karoryfer.growlybass'),
    ('pastabass', 'open-sfz/sfzinstruments__karoryfer.pastabass'),
    ('hungarian-zither', 'open-sfz/sfzinstruments__hungarian_zither'),
]


def detect_octave_shift(N):
    """Check actual audio fundamental on up to 8 sample notes to verify MIDI key octave (0, -12, +12, -24)."""
    sample = [N[int(i)] for i in np.linspace(0, len(N) - 1, min(8, len(N)))]
    best_shift, best_hits = 0, -1
    for shift in (0, -12, 12, -24, 24):
        hits = 0
        for n in sample:
            k = n['key'] + shift
            if not (16 <= k <= 96):
                continue
            f1, _, fs = measure.partials(n['x'].astype(np.float64), k, n['len'])
            c = abs(1200 * np.log2(f1 / 440.0) - 100 * (k - 69))
            if len(fs) >= 2 and c < 70:
                hits += 1
        if hits > best_hits:
            best_hits = hits
            best_shift = shift
    return best_shift, best_hits


def onset_and_noise_stats(x, f1, length):
    """Compute attack rise time (10%->90% RMS), HF ratio (>1 kHz early vs 0.4 s), and pre-onset/tail levels."""
    sr = refs.SR
    pre_rms = float(np.sqrt(np.mean(x[:400] ** 2) + 1e-14))
    y = x[480:min(len(x), 480 + int(max(length, 0.2) * sr))]
    if len(y) < 960:
        return dict(rise_ms=5.0, rms_db=-40.0, peak_db=-30.0)
    # 2 ms sliding RMS over first 80 ms
    w = 96
    c = np.concatenate([[0.0], np.cumsum(y[:min(len(y), 4800)].astype(np.float64) ** 2)])
    e = np.sqrt(np.maximum(c[w:] - c[:-w], 0.0) / w)
    pk = float(e.max()) + 1e-12
    i10 = int(np.argmax(e >= 0.1 * pk))
    i90 = int(np.argmax(e >= 0.9 * pk))
    rise_ms = max(0.2, (i90 - i10) / sr * 1000.0)
    rms05 = float(10 * np.log10(np.mean(y[:min(len(y), sr // 2)] ** 2) + 1e-12))
    peak_db = float(20 * np.log10(np.max(np.abs(y[:min(len(y), sr // 2)])) + 1e-12))
    return dict(rise_ms=rise_ms, rms_db=rms05, peak_db=peak_db, pre_db=float(20 * np.log10(pre_rms)))


def extract_dataset(name, most, secs):
    print(f'Extracting {name} (most={most}, secs={secs})...', flush=True)
    N = refs.notes(name, most=most, secs=secs)
    if not N:
        print(f'  WARNING: 0 notes for {name}')
        return None, None
    shift, hits = detect_octave_shift(N)
    if shift != 0:
        print(f'  octave correction for {name}: {shift:+d} semitones (verified {hits}/8)', flush=True)
        for n in N:
            n['key'] += shift
    # Filter to notes whose measured pitch actually matches their labeled MIDI key within 85 cents
    N = lab.noise_floor(N)
    M = measure.measure_all(N, jobs=4)
    kept_N, kept_M = [], []
    for n, m in zip(N, M):
        c = 1200 * np.log2(m['f1'] / 440.0) - 100 * (n['key'] - 69)
        if len(m['p']) >= 1 and abs(c) < 85:
            n['cents'] = float(c)
            kept_N.append(n)
            kept_M.append(m)
    print(f'  valid notes: {len(kept_N)} / {len(N)} across {len({n["key"] for n in kept_N})} distinct keys', flush=True)
    if not kept_N:
        return None, None

    # Apply strict 3-way split AFTER validity filtering and BEFORE any modeling!
    split_info = refs.split_three(kept_N)
    for n, m in zip(kept_N, kept_M):
        m['split'] = n['split']
        m['held'] = n['held']

    def pack(n, m):
        A = 10 * np.log10(lab.bands(n['x']) + 1e-14).astype(np.float32)
        st = onset_and_noise_stats(n['x'], m['f1'], n['len'])
        return dict(
            key=n['key'], vel=n['vel'], string=n.get('string'), take=n.get('take'),
            len=n['len'], cents=n['cents'], split=n['split'], held=n['held'],
            noise=n['noise'].astype(np.float32),
            bands=A,
            meas=dict(key=m['key'], vel=m['vel'], string=m['string'], held=m['held'], split=m['split'],
                      len=m['len'], f1=m['f1'], B=m['B'], p=m['p'], glide=m['glide'], pre=m['pre'], rms=m['rms']),
            stats=st,
            rel_file=os.path.relpath(n['file'], refs.REF),
        )

    packed = [pack(n, m) for n, m in zip(kept_N, kept_M)]
    fc_items = [p for p in packed if p['split'] in ('fit', 'choose')]
    test_items = [p for p in packed if p['split'] == 'test']
    counts = {sp: sum(1 for p in packed if p['split'] == sp) for sp in ('fit', 'choose', 'test')}
    print(f'  split ({ "splittable" if split_info["splittable"] else "TOO FEW TO SPLIT" }): {counts} | '
          f'keys fit={len(split_info["fit_keys"])} choose={len(split_info["choose_keys"])} test={len(split_info["test_keys"])}', flush=True)
    meta = dict(name=name, counts=counts, split_info=split_info)
    return dict(meta=meta, items=fc_items), dict(meta=meta, items=test_items)


def collect_inventory():
    inv = {}
    for sid, rel in INVENTORY_DIRS:
        base = os.path.join(refs.REF, rel)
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
    for name, most, secs in SETS:
        fc, te = extract_dataset(name, most, secs)
        if fc is not None:
            fit_choose[name] = fc
            test_locked[name] = te
    pickle.dump(fit_choose, open(os.path.join(lab.LAB, 'open_fit_choose.pkl'), 'wb'))
    pickle.dump(test_locked, open(os.path.join(lab.LAB, 'open_test_LOCKED.pkl'), 'wb'))
    inv = collect_inventory()
    json.dump(inv, open(os.path.join(lab.LAB, 'open_inventory.json'), 'w'))
    print('Saved open_fit_choose.pkl, open_test_LOCKED.pkl, open_inventory.json.')
    # Clean temporary decoded audio cache immediately so zero recording audio remains under build/
    import shutil
    if os.path.exists(refs.CACHE):
        shutil.rmtree(refs.CACHE)
        print('Cleaned temporary decoded audio cache.')


if __name__ == '__main__':
    main()
