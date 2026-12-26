"""The wooden bodies of the bowed strings (src/stellate88/Wood.h): modes by the hundred, written to WoodTables.h.

    wood.py fit PLAY PATCHES.json GAP.pkl   writes the table
    wood.py gap PLAY PATCHES.json GAP.pkl   measures afresh what the recordings have and the bare model lacks
    wood.py tame [VIOLIN [LOW [DB]]]        takes the worst holes and peaks out of one body in the table
    wood.py keys PLAY PATCHES.json          the violin's wood moved a little, until no key hoots or scrapes beside the next
    wood.py opens VIOLIN RING [DB]          its open strings' ring, times RING, and their level moved by DB
    wood.py match PLAY PATCHES.json DIR     the clips of DIR/wav played by the engine, and how near they come to it
    wood.py score PLAY PATCHES.json         unevenness of the harmonics, their movement under a vibrato, the spectrum's distance

A body is a few low modes everyone finds, then a crowd: mean spacing in Hz from where the plates begin, Q 28 to 48, signs
by chance. Each mode's height leans towards what the recordings have there and the bare model lacks, at a 24th of an octave;
then the whole is levelled by the third octave, since Radiation.h has the balance already. A body explains only part of a
note's unevenness, so nothing here follows a single note. Four open strings hang from the same bridge, 25 partials each.

The table in use was fitted to the gap.pkl of ~/dev/stellate-ref/listening/wooden-strings-2026-12-22, whose clips the owner
heard and called about right (22 December 2026). Its amount of wood stays as heard. The violin's was then tamed: once its top came down, one key stood 17 dB over the last.
"""
import json, os, pickle, re, sys
os.environ.setdefault('VECLIB_MAXIMUM_THREADS', '4'); os.environ.setdefault('OPENBLAS_NUM_THREADS', '4')
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
import numpy as np
import windkit as w, stringkit as sk, bow_score as b

OUT = w.ROOT / 'src/stellate88/WoodTables.h'
# the low modes (Hz, Q, dB), where the crowd begins, its spacing, the open strings, whose recordings
BODY = {
    'violin': ([(275, 20, 1), (405, 32, -2), (460, 38, 4), (545, 42, 4), (660, 36, -1)], 780, 42, (55, 62, 69, 76), 'iowa'),
    'viola': ([(222, 20, 1), (320, 30, -2), (368, 36, 4), (435, 40, 3), (540, 36, -1)], 620, 34, (48, 55, 62, 69), 'iowa'),
    'cello': ([(98, 22, 2), (145, 28, -3), (178, 32, 4), (203, 34, 3), (236, 34, -1), (285, 34, 0)], 330, 22, (36, 43, 50, 57), 'iowa'),
    'doublebass': ([(61, 18, 2), (98, 24, 3), (114, 26, 2), (140, 28, 0), (170, 28, 0)], 200, 14, (28, 33, 38, 43), 'sol'),
}
TOP, OPEN_DB = 9000, -25
MODE = r'\{ ([-\d.e+]+)f,([-\d.e+]+)f,([-\d.e+]+)f,([-\d.e+]+)f \}'  # (a row of the table, as mode_text writes it)
OPEN_RING = {'violin': .22, 'viola': .22, 'cello': .28, 'doublebass': .28}  # (the open strings' ring: 1.1 was five seconds, by guess; the recordings say one)


def mode_text(m):
    """One mode as C++ writes a float: 275.f, 0.9342f"""
    n = [f % x for f, x in zip(('%.5g', '%.4g', '%.4g', '%.3g'), m)]
    return '{ ' + ','.join(x + ('f' if '.' in x or 'e' in x else '.f') for x in n) + ' },'


def bare(patch, body=0, strings=0):
    p = json.loads(json.dumps(patch))
    for o in p['ops']:
        if o.get('type') == 'PHYS': o['dens'] = body; o['breath'] = strings
    return p


def spectra(bin_, patch, keys):
    jobs = [{'patch': patch, 'notes': [[.05, k, b.VEL[d], 1.7]], 'secs': 1.75} for k, d in keys]
    with ProcessPoolExecutor(4) as pool: X = [x for c in pool.map(b.play, [bin_] * len(jobs[::6]), [jobs[i:i + 6] for i in range(0, len(jobs), 6)]) for x in c]
    return dict(zip(keys, X))


def gap(bin_, P, to):
    out = {}
    for inst in BODY:
        N = sk.notes(inst); keys = sorted({(r['key'], r['dyn']) for r in N}); rows = []
        M = {k: w.spectrum(x, w.hz(k[0]), at=.5, until=1.6)[0] for k, x in spectra(bin_, bare(P[sk.PRESET[inst]]), keys).items()}
        for r in N:
            h = np.asarray(r['harm']); m = M[r['key'], r['dyn']]; n = min(len(h), len(m)); f = w.hz(r['key']) * np.arange(1, n + 1); g = f < 6000
            d = (h[:n] - m[:n])[g]; d = d - np.median(d[:12]); rows += [(a, v, r['key'], r['src']) for a, v in zip(f[g], d)]
        out[inst] = rows
    pickle.dump(out, open(to, 'wb'))


def lean(rows, f):
    lf, v = np.log2(rows[:, 0]), rows[:, 1]; o = []
    for x in np.log2(f):
        a = np.exp(-.5 * ((lf - x) * 24) ** 2); c = np.exp(-.5 * ((lf - x) * 2) ** 2); o.append((a @ v) / (a.sum() + 2) - (c @ v) / (c.sum() + 1e-9))
    return np.clip(o, -9, 9)


def modes(M, f):  # (as Wood.cpp: a mode's peak is its height)
    s = 2j * np.pi * f[:, None]; w0 = 2 * np.pi * M[:, 0]; d = w0 / (2 * M[:, 1]); out = np.zeros(len(f), complex)
    for i in range(0, len(f), 512): out[i:i + 512] = ((M[:, 2] * 2 * d * w0) / ((s[i:i + 512] + d) ** 2 + w0 ** 2)).sum(1)
    return out


def through(f): x = f / 8000; return -x ** 2 / (1 - x ** 2 + 1.41421356j * x)
def response(M, f): return modes(M, f) + through(f)


def fit(bin_, P, gaps):
    G = pickle.load(open(gaps, 'rb'))
    txt = ['// Written by tools/model_lab/wood.py: the bowed strings\' bodies and their open strings. hz, Q, the height of its peak, and how far',
           '// it leans to one ear. Fitted to recordings on the keys the fits may see.', '#pragma once', '#include "Wood.h"', 'namespace s88 { namespace wood {']; names = []
    for inst, (low, start, sp, opens, src) in BODY.items():
        patch = P[sk.PRESET[inst]]; rows = np.array([(q[0], q[1]) for q in G[inst] if q[3] == src and abs(q[1]) < 30]); r = np.random.default_rng(7)
        f, q, a = [m[0] for m in low], [m[1] for m in low], [10 ** (m[2] / 20) for m in low]; x = float(start)
        while x < TOP: f.append(x); q.append(r.uniform(28, 48) * (1 if x < 2500 else .8)); a.append(r.rayleigh(.8)); x += sp * r.gamma(3, 1 / 3) * (1 if x < 4000 else 1.8)
        f, q = np.array(f), np.array(q); a = (np.array(a) * 10 ** (lean(rows, f) / 20)) * np.where(r.random(len(f)) < .5, -1, 1)
        # levelled by the third octave, a roll-off under the air mode, and above the modes straight through: then the heights that
        # give that response with these modes and Wood.h's high-pass, by least squares (it is linear in them)
        t = np.arange(int(.5 * w.SR)) / w.SR; n = 1 << 16; fr = np.fft.rfftfreq(n, 1 / w.SR); h = sum(A * (F / Q) * np.exp(-np.pi * F / Q * t) * np.sin(2 * np.pi * F * t) for F, Q, A in zip(f, q, a)); H = np.fft.rfft(h, n)
        lb = np.log2(np.maximum(fr, 20)); c = np.arange(np.log2(20), np.log2(w.SR / 2), 1 / 12); e = np.array([np.average(np.abs(H) ** 2, weights=np.exp(-.5 * ((lb - v) / .3) ** 2) / np.maximum(fr, 20)) for v in c])
        H /= np.sqrt(np.interp(lb, c, e)); H *= np.where(fr < f[0] * .8, np.maximum(fr, 1) / (f[0] * .8), 1); hi = np.clip((fr - 7000) / 2000, 0, 1); H = H * (1 - hi) + hi * np.abs(H).mean()
        h = np.fft.irfft(H, n)[:len(t)]; h[-2000:] *= np.linspace(1, 0, 2000); H = np.fft.rfft(h, n)  # (what was heard: nothing of it before the bow)
        i = np.unique(np.round(np.geomspace(25, 20000, 9000) * n / w.SR).astype(int)); g, T, lg = fr[i], H[i], np.log2(fr[i])
        broad = np.geomspace(f[0] * .4, 9000, 20); f, q = np.r_[f, broad], np.r_[q, np.full(len(broad), 2.)]; M = np.stack([f, q, 0 * f, 0 * f], 1)  # (what lies between the modes: a few broad ones)
        w0 = 2 * np.pi * f; d = w0 / (2 * q); A = 2 * d * w0 / ((2j * np.pi * g[:, None] + d) ** 2 + w0 ** 2); k = np.where(g < 9500, 1, .3) * np.sqrt(np.gradient(lg)); A *= k[:, None]; y = (T - through(g)) * k
        M[:, 2] = np.linalg.solve((A.conj().T @ A).real + np.eye(len(f)) * 1e-5, (A.conj().T @ y).real)
        z = 20 * np.log10(np.abs(response(M, g)) / np.abs(T)); on = (g > 60) & (g < 8000); print(inst, 'response against the approved, dB rms %.2f' % np.sqrt(np.mean(np.clip(z[on], -20, 20) ** 2)))
        x = np.linspace(4, 15, 67); z = np.convolve(np.random.default_rng(11).normal(size=67 + 2), [.25, .5, .25], 'valid')  # (each ear's own colour, a sixth of an octave wide, from 300 Hz up: neighbours lean alike, so either ear alone keeps the balance)
        M[:, 3] = np.where(q < 8, 0, np.clip(np.log2(f / 300) / 2, 0, 1) * np.clip(.4 * np.interp(np.log2(f), x, z), -.5, .5))
        S = []; fr = np.random.default_rng(3)
        for k in opens:
            f0 = w.hz(k) * 2 ** (fr.normal(0, 2) / 1200)
            for n in range(1, 26):
                h = f0 * n * np.sqrt(1 + 4e-5 * n * n); S.append((h if h < 5500 else 0, np.pi * h * OPEN_RING[inst] * (110 / f0) ** .3 / (1 + .12 * n), n ** -.35, r.uniform(-.6, .6)))
        S = np.array(S)
        # their level: OPEN_DB under the wood, over the notes just played
        lev = [[], []]; X = spectra(bin_, bare(patch), [(k, 'mf') for k in range(sk.LOW[inst], sk.HIGH[inst] - 6, 5)])
        for x in X.values():
            Y = np.fft.rfft(x, 1 << 16); fq = np.fft.rfftfreq(1 << 16, 1 / w.SR); on = np.abs(Y) > np.abs(Y).max() * 1e-4; Y, fq = Y[on], fq[on]
            lev[0].append(np.sum(np.abs(Y * response(M, fq)) ** 2)); T = S[S[:, 0] > 0]; full = response(np.vstack([M, T]), fq) - response(M, fq); lev[1].append(np.sum(np.abs(Y * full) ** 2))
        S[:, 2] *= 10 ** (OPEN_DB / 20) * np.sqrt(np.sum(lev[0]) / np.sum(lev[1]))
        gain = np.exp(np.mean([np.log(np.sum(np.abs(np.fft.rfft(x, 1 << 16)) ** 2) / l) / 2 for x, l in zip(X.values(), lev[0])]))  # (as loud as without it, note by note)
        n = inst.upper(); names.append((n, len(M), len(S), gain))
        txt.append(f'constexpr Mode {n}[] = {{ // {len(M)} of the wood, then 4 x 25 of the strings')
        A = np.vstack([M, S]); txt += ['    ' + ' '.join(mode_text(m) for m in A[i:i + 6]) for i in range(0, len(A), 6)]; txt.append('};')
        print(inst, len(M), 'modes')
    txt.append('constexpr Table TABLES[4] = { ' + ', '.join('{ %s, %d, %d, %.3ff }' % n for n in names) + ' };'); txt.append('} }')
    OUT.write_text('\n'.join(txt) + '\n')


def tame(name='VIOLIN', low=0, lowUp=2, up=5., down=9., top=3000):
    """The wood's extremes brought in: no peak more than `up` dB over its own trend (most of an octave wide), no hole more than
    `down` under it, by the least change of the modes' heights. Chance places had left the violin a 20 dB hole from F#4
    to A4 beside a peak at Bb4, which is one key 17 dB louder than the last. Under `low` Hz a peak is held to `lowUp` dB: there
    one mode carries most of a note, and a note that lands on it booms. Written into the table; the rest stays."""
    from scipy.optimize import least_squares
    t = OUT.read_text(); a = t.index(f'constexpr Mode {name}[]'); b = t.index('};', a); head = t[a:t.index('\n', a)]
    M = np.array([[float(q) for q in m] for m in re.findall(MODE, t[a:b])]); n = int(re.search(rf'\{{ {name}, (\d+)', t)[1])
    f = np.geomspace(M[:n, 0][M[:n, 1] > 8].min() * .7, top, 1400); lb = np.log2(f); w0 = 2 * np.pi * M[:n, 0]; d = w0 / (2 * M[:n, 1]); A = 2 * d * w0 / ((2j * np.pi * f[:, None] + d) ** 2 + w0 ** 2)
    db = lambda h: 20 * np.log10(np.abs(A @ h + through(f)) + 1e-4); was = M[:n, 2].copy(); on = M[:n, 0] < top * 1.17
    y = db(was); K = np.exp(-.5 * ((lb[:, None] - lb) / .45) ** 2); trend = 10 * np.log10(K @ 10 ** (y / 10) / K.sum(1))
    up = np.where(f < float(low), float(lowUp), float(up))
    def full(v): h = was.copy(); h[on] = v; return h
    def cost(v): e = db(full(v)) - trend; return np.r_[np.maximum(e - up, 0) + np.minimum(e + down, 0), .12 * np.clip(e - (y - trend), -6, 6), 2 * (v - was[on])]
    M[:n, 2] = full(least_squares(cost, was[on], max_nfev=60).x); z = db(M[:n, 2])
    print(f'{name}: about its trend {(y - trend).min():.0f} to {(y - trend).max():.0f} dB before, {(z - trend).min():.0f} to {(z - trend).max():.0f} after; half of it moved under {np.median(np.abs(z - y)):.1f} dB')
    rows = ['    ' + ' '.join(mode_text(m) for m in M[i:i + 6]) for i in range(0, len(M), 6)]
    OUT.write_text(t[:a] + '\n'.join([head] + rows) + '\n' + t[b:])


def keys(bin_, P, inst='violin', to=88):
    """No key hollow beside one that is all wire. A listener who marked every key of the violin, from a scrape to a hoot, followed two
    numbers: how much of a note is its first partial, and how much of it lies over 2 kHz. Where a mode or a hole of the wood falls on a
    note's first partials those jump from key to key, and a line sounds like two instruments. The modes' heights move by the least
    that brings each key's mark to a smooth line through them all. What a long line sounds like, by third octaves, is held."""
    from scipy.optimize import least_squares
    name = inst.upper(); t = OUT.read_text(); a = t.index(f'constexpr Mode {name}[]'); b_ = t.index('};', a); head = t[a:t.index('\n', a)]
    M = np.array([[float(q) for q in m] for m in re.findall(MODE, t[a:b_])]); q = re.search(rf'\{{ {name}, (\d+), \d+, ([\d.e-]+)f', t); n = int(q[1]); patch = P[sk.PRESET[inst]]
    dens = next(o['dens'] for o in patch['ops'] if o.get('type') == 'PHYS'); amount, gain = dens / 50, float(q[2]); ks = np.arange(sk.LOW[inst], sk.HIGH[inst] + 1); parts, F = [], []
    for (k, _), x in spectra(bin_, bare(patch), [(int(k), 'mf') for k in ks]).items():
        h = w.spectrum(x, w.hz(k), at=.3, until=1.6)[0][:30]; f = w.hz(k) * np.arange(1, len(h) + 1); on = f < 9000; e = 10 ** (h[on] / 10); parts.append(e / e.sum()); F.append(f[on])
    near = 2 ** (np.array([-22, -8, 8, 22]) / 1200); f = np.concatenate(F); at = np.r_[0, np.cumsum([len(e) for e in parts])]; e = np.concatenate(parts); g = np.geomspace(180, 9000, 1200); lb = np.log2(g)
    w0 = 2 * np.pi * M[:n, 0]; d = w0 / (2 * M[:n, 1]); of = lambda f: 2 * d * w0 / ((2j * np.pi * f[:, None] + d) ** 2 + w0 ** 2); spots = (f[:, None] * near).ravel(); A, T, AG, TG = of(spots), through(spots), of(g), through(g)
    power = lambda h, A, T: np.abs(1 - amount + amount * gain * (A @ h + T)) ** 2; K = np.exp(-.5 * ((lb[:, None] - lb) / .35) ** 2); K /= K.sum(1)[:, None]
    edge = np.array([180, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 9100]); third = np.clip(np.searchsorted(edge, f) - 1, 0, len(edge) - 2); often = np.repeat(np.where(ks <= to, 1, .4), np.diff(at))
    smooth = lambda c: np.polyval(np.polyfit(ks, c, 2), ks)
    def hear(h):
        p = e * power(h, A, T).reshape(-1, 4).mean(1); m, loud = [], []
        for i, j in zip(at[:-1], at[1:]): s = p[i:j].sum(); m.append(.23 * 10 * np.log10(p[i] / p[i + 1:j].sum()) - .163 * 10 * np.log10(p[i:j][f[i:j] > 2000].sum() / s + 1e-6)); loud.append(10 * np.log10(s))
        return np.array(m), np.array(loud), 10 * np.log10(np.bincount(third, p * often, len(edge) - 1) + 1e-12), 10 * np.log10(power(h, AG, TG) + 1e-9)
    was = M[:n, 2].copy(); m0, l0, line0, y0 = hear(was); want, level = smooth(m0), smooth(l0)
    def cost(h): m, l, line, y = hear(h); return np.r_[2 * (m - want), .3 * (l - level), .03 * np.clip(y - y0, -8, 8), .25 * (K[::12] @ (y - y0)), 1.5 * (h - was), np.where(edge[:-1] < 500, 1.3, 2.) * (line - line0)]
    M[:n, 2] = least_squares(cost, was, max_nfev=25).x; m, l, line, y = hear(M[:n, 2])
    print(f'{name}: from hoot to scrape about their line {(m0 - want).std():.2f} before, {(m - want).std():.2f} after; loudness {(l0 - level).std():.1f} to {(l - level).std():.1f} dB; half the wood moved under {np.median(np.abs(y - y0)):.1f} dB; a line by thirds, {np.abs(line - line0).max():.1f} at most')
    rows = ['    ' + ' '.join(mode_text(r) for r in M[i:i + 6]) for i in range(0, len(M), 6)]
    OUT.write_text(t[:a] + '\n'.join([head] + rows) + '\n' + t[b_:])


def opens(name, ring, db=0):
    """The open strings of one body: how long they ring, times `ring`, and their level moved by `db`. Written into the table."""
    t = OUT.read_text(); a = t.index(f'constexpr Mode {name}[]'); b = t.index('};', a); head = t[a:t.index('\n', a)]
    M = np.array([[float(q) for q in m] for m in re.findall(MODE, t[a:b])]); n = int(re.search(rf'\{{ {name}, (\d+)', t)[1])
    M[n:, 1] *= float(ring); M[n:, 2] *= 10 ** (float(db) / 20)
    rows = ['    ' + ' '.join(mode_text(m) for m in M[i:i + 6]) for i in range(0, len(M), 6)]
    OUT.write_text(t[:a] + '\n'.join([head] + rows) + '\n' + t[b:])


def uneven(H, top, hz):
    H = np.asarray(H)[:max(4, int(top / hz))]; i = np.log(np.arange(1, len(H) + 1)); return float(np.std(H - np.polyval(np.polyfit(i, H, 2), i)))


def moves(x, hz):
    """How much a harmonic's level moves while the finger rocks, dB: the mean over harmonics 2 to 16, from .8 to 1.6 s."""
    n = int(.05 * w.SR); t = np.arange(int(.8 * w.SR), int(1.6 * w.SR) - n, int(.012 * w.SR)); win = np.hanning(n); F = np.fft.rfftfreq(8 * n, 1 / w.SR); L = []
    for i in t:
        p = np.abs(np.fft.rfft(x[i:i + n] * win, 8 * n)) ** 2; L.append([10 * np.log10(p[np.abs(F - k * hz) < .4 * hz].sum() + 1e-14) for k in range(2, 17) if k * hz < 6000])
    L = np.array(L); return float(np.mean(np.std(L - L.mean(1, keepdims=True), 0)))


def score(bin_, P):
    for inst in BODY:
        R = sk.notes(inst); H = b.held(inst); R = [r for r in R if r['key'] in H]; keys = sorted({(r['key'], r['dyn']) for r in R}); patch = P[sk.PRESET[inst]]; o = []
        rec = np.mean([uneven(r['harm'], 5000, w.hz(r['key'])) for r in R])
        for name, p in (('bare', bare(patch)), ('wood', bare(patch, 50, 0)), ('wood+strings', bare(patch, 50, 40))):
            X = spectra(bin_, p, keys); M = {k: w.measure(x[:int(1.6 * w.SR)], k[0]) for k, x in X.items()}
            u = np.mean([uneven(M[k]['harm'], 5000, w.hz(k[0])) for k in keys if M[k]]); v = np.mean([moves(X[k], w.hz(k[0])) for k in keys if w.hz(k[0]) > 80])
            e = np.mean([b.ws.spec_err(r, M[r['key'], r['dyn']]) for r in R if M[r['key'], r['dyn']]]); h = np.mean([b.mean_h(r, M[r['key'], r['dyn']]) for r in R if M[r['key'], r['dyn']]])
            l = np.mean([10 * np.log10(np.mean(X[k][30000:70000] ** 2)) for k in keys]); o.append(f'{name}: uneven {u:.1f}, moves {v:.1f}, spectrum {e:.1f}, 12 harmonics {h:.1f}, level {l:.1f}')
        print(f'{inst} (held-out keys, dB; recorded uneven {rec:.1f})\n   ' + '\n   '.join(o), flush=True)


def match(bin_, P, folder, to='build/listen/wood'):
    """The approved clips' music through the engine: written beside them by the same names, then compared."""
    import scipy.io.wavfile as wf, strings_listen as sl
    out = w.ROOT / to; out.mkdir(parents=True, exist_ok=True); ref = Path(folder) / 'wav'
    lev = lambda x: x * 10 ** (-21 / 20) / np.sqrt(np.mean(x[np.abs(x) > 1e-3] ** 2))
    for c in ['prelude'] + [f'{i}-{k}' for i in BODY for k in ('notes', 'line')]:
        inst = 'cello' if c == 'prelude' else c.split('-')[0]; p = P[sk.PRESET[inst]]
        n = sl.prelude() if c == 'prelude' else sl.phrase(inst) if c.endswith('line') else [[.05 + 1.8 * j, k, 80, 1.55 + 1.8 * j] for j, k in enumerate(sl.NOTES[inst])]
        secs = 7.4 if c.endswith('notes') else n[-1][3] + .8; o = []
        for name, q in (('now', bare(p)), ('wood', bare(p, 50, 0)), ('strings', bare(p, 50, 40))):
            x, l, r = b.play(bin_, [{'patch': q, 'notes': n, 'secs': secs, 'chan': h} for h in ('mid', 'left', 'right')]); st = np.stack([l, r], 1) * (10 ** (-21 / 20) / np.sqrt(np.mean(x[np.abs(x) > 1e-3] ** 2)))
            wf.write(out / f'{c}-{name}.wav', w.SR, (st * min(1, .97 / np.abs(st).max()) * 32767).astype(np.int16)); x = lev(x); ear = lev(l)
            sr, y = wf.read(ref / f'{c}-{name}.wav'); y = y / 32768.; m = min(len(x), len(y)); X, Y, E = [np.log10(np.convolve(np.abs(np.fft.rfft(z[:m] * np.hanning(m))) ** 2, np.ones(16), 'same') + 1e-9) * 10 for z in (x, y, ear)]
            f = np.fft.rfftfreq(m, 1 / sr); g = (f > 60) & (f < 6000) & (Y > Y.max() - 50); T = [np.array([10 * np.log10(np.mean(10 ** (Z[(f > a / 1.122) & (f < a * 1.122)] / 10))) for a in w.THIRD if 60 < a < 8000]) for Z in (X, Y, E)]
            near = lambda A: np.sqrt(np.mean((A - T[1] - np.mean((A - T[1])[T[1] > T[1].max() - 25]))[T[1] > T[1].max() - 45] ** 2)); t = f'{name}: thirds {near(T[0]):.1f} dB, left ear {near(T[2]):.1f}'
            if c.endswith('notes'):
                u = [np.mean([uneven(w.spectrum(z[int((.45 + 1.8 * j) * sr):int((1.35 + 1.8 * j) * sr)], w.hz(k), sr=sr, at=0, top=5000)[0], 5000, w.hz(k)) for j, k in enumerate(sl.NOTES[inst])]) for z in (x, y)]; t += f', uneven {u[0]:.1f} of {u[1]:.1f}'
                r = [np.mean([10 * np.log10(np.mean(z[int((1.62 + 1.8 * j) * sr):int((1.72 + 1.8 * j) * sr)] ** 2) / np.mean(z[int((1.2 + 1.8 * j) * sr):int((1.5 + 1.8 * j) * sr)] ** 2)) for j in range(4)]) for z in (x, y)]; t += f', ring {r[0]:.0f} of {r[1]:.0f}'
            o.append(t)
        print(c, '|', ' | '.join(o), flush=True)


if __name__ == '__main__':
    if sys.argv[1] == 'opens': sys.exit(opens(*sys.argv[2:5]))
    if sys.argv[1] == 'tame': sys.exit(tame(*sys.argv[2:5]))
    {'gap': gap, 'fit': fit, 'score': score, 'match': match, 'keys': keys}[sys.argv[1]](sys.argv[2], json.load(open(sys.argv[3])), *sys.argv[4:])
