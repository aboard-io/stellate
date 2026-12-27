"""Presets rendered through the engine and measured against recordings of the same notes (docs/FIT.md 9).

    wind_score.py PATCHES.json [--play BIN] [--out NAME] [inst=preset ...]

Renders each preset at the recorded notes' keys, the dynamics as velocities (pp 40, mf 80, ff 118), and prints, by
instrument and dynamic: the harmonics' error (dB rms, each third octave counted once), the noise between them, how long
the note takes to speak, how far off the key it is, and how far soft and loud stand apart against the recording.
"""
import argparse, json, pickle, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
import windkit as w

VEL = {'pp': 40, 'mf': 80, 'ff': 118}
PRESETS = {
    'soprano': 'Soprano sax, model', 'alto': 'Alto sax, model', 'tenor': 'Tenor sax, model', 'baritone': 'Baritone sax, model', 'trumpet': 'Trumpet, model', 'flugelhorn': 'Flugelhorn, model', 'trombone': 'Trombone, model',
    'horn': 'French horn, model', 'tuba': 'Tuba, model', 'flute': 'flute', 'piccolo': 'piccolo', 'clarinet': 'clarinet', 'bassclarinet': 'bassClarinet',
    'oboe': 'oboe', 'englishhorn': 'englishHorn', 'bassoon': 'bassoon', 'contrabassoon': 'contra', 'harmonica': 'harmonica', 'accordion': 'accordion', 'melodica': 'melodica',
    'recorder': 'recorder', 'panpipes': 'panpipes', 'shakuhachi': 'shakuhachi', 'harmonium': 'reedOrgan', 'organ8': 'pipeFlute', 'churchquiet': 'pipeOrgan', 'organfull': 'pipeFull', 'principal': 'pipeFull', 'sopranorecorder': 'recorder', 'altorecorder': 'recorder', 'ocarina': 'ocarina', 'bagpipe': 'bagpipe', 'shehnai': 'shehnai', 'bottle': 'bottle', 'whistle': 'whistle',
}


def rel(r):
    """The harmonics against the note's power, floored where the noise or 55 dB down hides them."""
    h = r['harm'] - r['total']
    fr = r['f0'] * np.arange(1, len(h) + 1)
    band = np.clip(np.round(3 * np.log2(fr / 50)).astype(int), 0, len(w.THIRD) - 1)
    n = np.nan_to_num(r['noise'], nan=-140) - r['total']
    floor = n[band] - 3
    # (a low note's harmonics stand too close for the noise between them to be heard apart: they leak into it, and it hid a loud
    # tuba's whole top. What is left far above them is the room and the microphone)
    top = h[fr > 5000]
    if r['f0'] < 130 and len(top) > 8: floor = np.minimum(floor, np.median(top) + 4)
    floor = np.maximum(-55, floor)
    return h, floor, fr, band


def spec_err(ref, mod, signed=False):
    h, fl, fr, band = rel(ref); g, _, _, _ = rel(mod)
    n = min(len(h), len(g), int(12000 / ref['f0']))
    n = max(1, n)
    a, b, f = np.maximum(h[:n], fl[:n]), np.maximum(g[:n], fl[:n]), fr[:n]
    d = b - a
    c = np.bincount(band[:n], minlength=len(w.THIRD))
    wt = 1 / c[band[:n]]
    if signed: return f, d, wt
    return float(np.sqrt(np.sum(wt * np.minimum(np.abs(d), 40) ** 2) / wt.sum()))


def noise_err(ref, mod):
    a, b = ref['noise'] - ref['total'], mod['noise'] - mod['total']
    m = np.isfinite(a) & np.isfinite(b) & (w.THIRD > max(250, ref['f0'] * .7)) & (w.THIRD < 12000)
    if not m.any(): return np.nan
    a, b = np.maximum(a[m], -75), np.maximum(b[m], -75)
    return float(np.mean(b - a))


def note_job(a):
    path, key, dur = a
    x = w.load(path)
    r = w.measure(x[:int((dur + .02) * w.SR)], key)
    return r


def render(jobs, play, threads=6):
    """jobs: [{out, patch, notes, secs, ...}] through s88play."""
    p = w.WORK / f'jobs-{jobs[0]["out"].split("/")[-2]}.json'
    p.write_text(json.dumps({'sr': w.SR, 'jobs': jobs}))
    return subprocess.run([str(play), str(p), str(threads)], capture_output=True, text=True, check=True).stdout


def notes_of(inst, R, every=1):
    seen, out = set(), []
    group = {'recorder': ('altorecorder', 'sopranorecorder', 'tenorrecorder', 'bassrecorder')}.get(inst, (inst,))
    for r in sorted((r for r in R if r['inst'] in group), key=lambda r: (r['dyn'], r['key'])):
        k = (r['key'], r['dyn'])
        if k in seen or abs(r['cents']) > 60: continue
        seen.add(k); out.append(r)
    return out[::every]


def evaluate(patches, play, name, insts, R, every=1, dur=1.4):
    out = w.WORK / name; out.mkdir(parents=True, exist_ok=True)
    jobs, meta = [], []
    for inst, preset in insts.items():
        for r in notes_of(inst, R, every):
            f = str(out / f'{inst}-{r["key"]}-{r["dyn"]}.wav')
            jobs.append({'out': f, 'patch': patches[preset], 'notes': [[0.05, r['key'], VEL[r['dyn']], 0.05 + dur]], 'secs': dur + .1}); meta.append((inst, r))
    render(jobs, play)
    with ProcessPoolExecutor(6) as ex: M = list(ex.map(note_job, [(j['out'], m[1]['key'], dur + .05) for j, m in zip(jobs, meta)], chunksize=8))
    return [(i, r, m) for (i, r), m in zip(meta, M)]


def table(rows):
    insts = list(dict.fromkeys(i for i, _, _ in rows))
    for inst in insts:
        lv = {}
        for d in ('pp', 'mf', 'ff'):
            g = [(r, m) for i, r, m in rows if i == inst and r['dyn'] == d]
            if not g: continue
            dead = [r['key'] for r, m in g if m is None or m['clear'] < .6 or abs(m['cents']) > 60]
            ok = [(r, m) for r, m in g if m is not None and m['clear'] >= .6]
            if not ok: print(f'{inst:14s} {d} all dead'); continue
            md = lambda f: np.nanmedian([f(r, m) for r, m in ok])
            lv[d] = (md(lambda r, m: r['total']), md(lambda r, m: m['total']))
            print(f"{inst:14s} {d} n{len(g):3d} spec {md(spec_err):5.1f} dB  bright {md(lambda r, m: r['ampcent']):5.0f} -> {md(lambda r, m: m['ampcent']):5.0f} Hz  noise {md(noise_err):+5.1f} dB"
                  f"  speak {1000*md(lambda r, m: r['speak']):4.0f} -> {1000*md(lambda r, m: m['speak']):4.0f} ms  tune {md(lambda r, m: abs(m['cents'])):4.1f} c (worst {max((abs(m['cents']) for r, m in ok)):3.0f})  level {lv[d][1]:5.1f} spread {np.std([m['total'] for r, m in ok]):3.1f}  bad {dead}")
        if 'pp' in lv and 'ff' in lv: print(f"{'':14s} pp to ff {lv['ff'][0]-lv['pp'][0]:4.1f} -> {lv['ff'][1]-lv['pp'][1]:4.1f} dB")


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('patches'); ap.add_argument('--play', default=str(w.WORK / 's88play0')); ap.add_argument('--out', default='base'); ap.add_argument('--every', type=int, default=1)
    ap.add_argument('pairs', nargs='*')
    a = ap.parse_args()
    insts = PRESETS
    if a.pairs: insts = {p.split('=')[0]: (p.split('=')[1] if '=' in p else PRESETS[p]) for p in a.pairs}
    R = w.refs()
    rows = evaluate(json.load(open(a.patches)), a.play, a.out, {i: p for i, p in insts.items() if any(r['inst'] == i for r in R)}, R, a.every)
    pickle.dump(rows, open(w.WORK / (a.out + '.pkl'), 'wb'))
    table(rows)
