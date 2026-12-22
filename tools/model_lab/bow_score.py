"""The bowed strings played through the whole engine and compared with recordings (docs/BOWED-STRINGS.md).

    bow_score.py PLAY PATCHES.json [inst ...]       (PLAY: s88play, or s88playfit; PATCHES: tools/fit/patches.mjs)

Prints, by instrument and dynamic, over the keys held out of the fits and over all: the harmonics' distance (rms by
third octave, and the mean over the first twelve harmonics), the fundamental against the second harmonic, the noise
between the harmonics, how long a note takes to speak, its tuning; then what recordings are not needed for: every key
at eight velocities (level, pitch, dead or doubled notes), slurs, and the cost.
"""
import json, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
import windkit as w, wind_score as ws, stringkit as sk, unsteady

VEL = ws.VEL


def held(inst):
    """The keys the fits do not see: two in three."""
    k = sorted({r['key'] for r in sk.notes(inst)}); return set(k) - set(k[1::3]) - {k[0], k[-1], k[-2]}


def play(bin_, jobs):
    r = subprocess.run([str(bin_), '-', '1'], input=json.dumps({'sr': w.SR, 'jobs': jobs}).encode(), capture_output=True)
    n = [int(j['secs'] * w.SR / 128) * 128 for j in jobs]; x = np.frombuffer(r.stdout, np.float32).astype(float); o = []; a = 0
    for m in n: o.append(x[a:a + m]); a += m
    return o


def sustain(a):
    bin_, jobs = a; out = []
    for j, x in zip(jobs, play(bin_, jobs)):
        k = j['notes'][0][1]; m = w.measure(x[:int(1.6 * w.SR)], k)
        if m:
            f = w.hz(k); e = w.envelope(x); i = int(j['notes'][0][3] / .005); L = np.median(e[i - 60:i - 4]); g = np.flatnonzero(e[i:] < L - 30)
            m['release'] = g[0] * .005 if len(g) else 9.
            m['move'] = unsteady.note(x[int(.5 * w.SR):int((j['notes'][0][3] - .02) * w.SR)], m['f0'])
        out.append(m)
    return out


def ladder(a):
    bin_, jobs = a; out = []
    for j, x in zip(jobs, play(bin_, jobs)):
        k = j['notes'][0][1]; y = x[int(.4 * w.SR):int(.95 * w.SR)]; l = 10 * np.log10(np.mean(y * y) + 1e-12)
        if l < -90: out.append((j['notes'][0][1], j['notes'][0][2], l, 0, 0, 0)); continue
        f, q = w.pitch(y, w.hz(k), w.SR, 1.5); h, _ = w.spectrum(x, f, at=.4, until=.95)
        n = np.arange(len(h)); p = 10 ** (h / 10); half = w.spectrum(x, f / 2, at=.4, until=.95)[0]  # (energy at f/2, 3f/2: a period of two)
        sub = 10 * np.log10(np.sum(10 ** (half[::2][:12] / 10)) + 1e-14) - 10 * np.log10(p.sum())
        e = w.envelope(x[int(.12 * w.SR):int(.95 * w.SR)], win=max(.02, 3 / w.hz(k)))
        odd = 10 * np.log10((p[::2].sum() + 1e-14) / (p[1::2].sum() + 1e-14)) if len(h) > 3 else 9
        out.append((k, j['notes'][0][2], l, 1200 * np.log2(f / w.hz(k)), sub, float(np.median(e) - e.min()), q, odd))
    return out


def slur(a):
    """Slurs: how soon the new pitch holds (ms), the hole or bump in level, how far the settled note is from it bowed alone."""
    bin_, jobs = a; out = []; X = play(bin_, jobs)
    for j, x in zip(jobs, X):
        (_, k0, _, _), (t, k1, _, _) = j['notes']; f = w.hz(k1); N = int(max(.03, 5 / f) * w.SR); got = None; run = 0; end = None
        for i in range(60):
            s = x[int((t + i * .005) * w.SR):][:N]
            c = 1200 * np.log2(w.pitch(s, f, w.SR, 5)[0] / f) if len(s) == N and np.any(s) else 999
            run = run + 1 if abs(c) < 35 else 0
            if run == 3: got = (i - 2) * 5; break
        s = x[int((t + .25) * w.SR):int((t + .5) * w.SR)]; c = 1200 * np.log2(w.pitch(s, f, w.SR, 3)[0] / f)
        e = w.envelope(x, win=.02); i = int(t / .005); a0, a1 = np.median(e[i - 40:i - 4]), np.median(e[i + 50:i + 90]); z = e[i - 2:i + 45]
        out.append((k0, k1, got if got is not None else 999, c, min(a0, a1) - z.min(), z.max() - max(a0, a1)))
    return out


def fan(pool, f, bin_, jobs, n=6): return [r for c in pool.map(f, [(bin_, jobs[i:i + n]) for i in range(0, len(jobs), n)]) for r in c]


def mean_h(r, m, n=12):
    h, fl, _, _ = ws.rel(r); g = ws.rel(m)[0]; k = max(1, min(len(h), len(g), n, int(12000 / r['f0'])))
    return float(np.mean(np.minimum(40, np.abs(np.maximum(g[:k], fl[:k]) - np.maximum(h[:k], fl[:k])))))


def main():
    bin_, pj, *insts = sys.argv[1:]; P = json.load(open(pj)); res = {}
    with ProcessPoolExecutor(6) as pool:
        for inst in insts or list(sk.LOW):
            patch = P[sk.PRESET[inst]]; R = sk.notes(inst); H = held(inst); lo, hi = sk.LOW[inst], sk.HIGH[inst]
            jobs = [{'patch': patch, 'notes': [[.05, r['key'], VEL[r['dyn']], 1.8]], 'secs': 2.6} for r in R]
            uniq = {}; [uniq.setdefault(json.dumps(j['notes']), j) for j in jobs]; M = dict(zip(uniq, fan(pool, sustain, bin_, list(uniq.values()))))
            M = [M[json.dumps(j['notes'])] for j in jobs]; res[inst] = o = {}
            print(f'== {inst}')
            for name, sel in (('held', lambda r: r['key'] in H), ('all', lambda r: True)):
                for d in ('pp', 'mf', 'ff', None):
                    g = [(r, m) for r, m in zip(R, M) if m and sel(r) and d in (None, r['dyn'])]; md = lambda f: float(np.nanmedian([f(r, m) for r, m in g]))
                    by = [float(np.mean([ws.spec_err(r, m) for r, m in g if r['src'] == s])) for s in ('iowa', 'sol')]
                    o[name, d] = (float(np.mean([ws.spec_err(r, m) for r, m in g])), float(np.mean([mean_h(r, m) for r, m in g])), *by)
                    if name == 'held' or d is None:
                        print(f"{name:4s} {d or 'mean':4s} n{len(g):3d} spec {o[name, d][0]:4.1f} (iowa {by[0]:4.1f} sol {by[1]:4.1f})  12 harm {o[name, d][1]:4.1f} dB  bright {md(lambda r, m: r['ampcent']):4.0f} -> {md(lambda r, m: m['ampcent']):4.0f}  noise {md(ws.noise_err):+5.1f} (nhr {md(lambda r, m: r['nhr']):.0f} -> {md(lambda r, m: m['nhr']):.0f})"
                              f"  speak {1000 * md(lambda r, m: r['speak']):3.0f} -> {1000 * md(lambda r, m: m['speak']):3.0f} ms  release {1000 * md(lambda r, m: m['release']):3.0f}")
            if inst == 'cello':
                for k in range(55, 63):
                    q = [(np.mean([r['harm'][1] - r['harm'][0] for r in R if r['key'] == k and r['dyn'] == d]), next(m['harm'][1] - m['harm'][0] for r, m in zip(R, M) if r['key'] == k and r['dyn'] == d)) for d in ('pp', 'mf', 'ff')]
                    print(f'   key {k} H2-H1 recorded -> model: ' + '  '.join(f'{a:+5.1f} -> {b:+5.1f}' for a, b in q))
            mv = np.array([m['move'] for m in M if m and m['move']]); print('   moves: level slow, fast; colour slow, fast; cents slow, fast  ', np.round(np.median(mv, 0), 2))
            lad = fan(pool, ladder, bin_, [{'patch': patch, 'notes': [[.05, k, v, 1.0]], 'secs': 1.0} for k in range(lo, hi + 1) for v in (8, 24, 40, 60, 80, 100, 118, 127)], 16)
            L = np.array([q[2] for q in lad]).reshape(-1, 8); C = np.array([q[3] for q in lad]); S = np.array([q[4] for q in lad]); D = np.array([q[5] for q in lad])
            bad = [(q[0], q[1], round(q[3]), round(q[4])) for q in lad if q[2] < -70 or abs(q[3]) > 40 or q[4] > -20 or (len(q) > 7 and q[7] < -12)]
            print(f'   every key, 8 velocities: cents median {np.median(np.abs(C)):.1f} 95% {np.percentile(np.abs(C), 95):.0f} worst {np.abs(C).max():.0f}; level at 80: spread {np.std(L[:, 4]):.1f} dB, worst step between keys {np.abs(np.diff(L[:, 4])).max():.1f}; 8 to 127: {np.median(L[:, 7] - L[:, 0]):.0f} dB; quieter for harder {int((np.diff(L, axis=1) < -1).sum())}; level falls back over 4 dB {int((D > 4).sum())}; dead, doubled or off (key, vel, cents, half-pitch dB) {len(bad)}: {bad[:10]}')
            sj = [{'patch': patch, 'mono': 0, 'notes': [[.05, a, v, .60], [.60, b, v, 1.2]], 'secs': 1.25} for a in range(lo, hi - 11, 4) for iv in (1, 2, 3, 5, 7, 12, -2) for b in [a + iv] if lo <= b <= hi for v in (50, 95)]
            for mono in (0, 1):
                for j in sj: j['mono'] = mono; j['notes'][0][3] = .62 if mono else .60  # (on a mono track a slur is one key held into the next)
                q = np.array(fan(pool, slur, bin_, sj, 14)); same = np.array([sk.course(inst, int(a)) == sk.course(inst, int(b)) for a, b in q[:, :2]])
                for n, g in (('same string', same), ('crossing', ~same)):
                    print(f"   slurs {'mono' if mono else 'poly'} {n:11s} {g.sum():3d}: on pitch in {np.median(q[g, 2]):.0f} ms (90% {np.percentile(q[g, 2], 90):.0f}), missed {int((np.abs(q[g, 3]) > 30).sum())}, dip {np.median(q[g, 4]):.1f} (90% {np.percentile(q[g, 4], 90):.1f}), bump {np.median(q[g, 5]):.1f} (90% {np.percentile(q[g, 5], 90):.1f}) dB")
            f = w.WORK / 'cpu.json'; f.write_text(json.dumps({'sr': 48000, 'jobs': [{'out': f'/dev/null', 'patch': patch, 'notes': [[0, k, 90, 6]], 'secs': 6} for k in (lo + 5, lo + 15, lo + 25) for _ in range(3)]}))
            ns = [float(l.split('\t')[1].split()[0]) for l in subprocess.run([bin_, str(f), '1'], capture_output=True, text=True).stdout.splitlines()]; print(f'   cpu {min(ns):.0f} ns a sample (whole engine, one voice)', flush=True)


if __name__ == '__main__': main()
