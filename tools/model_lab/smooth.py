"""Which plucked, struck and drum models are too smooth beside their recordings (docs/BOWED-STRINGS.md, the wooden body).

    python smooth.py PLAY PATCHES.json [family ...]

Five figures a note, on both sides by the same code, the median note of the recorded keys:
    uneven    the partials' scatter about a smooth curve (a quadratic in log n) to 5 kHz, .06 to .5 s after the blow, dB
    shared    of that scatter, the part neighbouring keys have at the same frequency (a body's), dB
    decay     the scatter of the partials' decay rates about a smooth curve, in octaves (a body's modes drain some partials)
    knock     what sounds between the partials in the first 120 ms, under 2 kHz, against the partials, dB
    after     the same, .3 to .7 s after the blow
Drums have no harmonics: the scatter of twelfth-octave levels about their own octave's mean, 60 Hz to 4 kHz.
"""
import csv, json, re, sys
from pathlib import Path
import numpy as np
import windkit as w, bow_score as b

R, SR = w.REF, w.SR


def audit(family, folder, pick):
    """The named files of a set, each with the pitch it was measured to sound."""
    out = []
    for r in csv.DictReader(open(R / f'_tools/audit/{family}__{folder}.tsv'), delimiter='\t'):
        if not r['acf'] or float(r['acf']) < .9 or not re.search(pick, r['file']): continue
        try: k = w.key_of(r['named'][0].upper() + r['named'][1:])
        except (TypeError, KeyError, IndexError): continue
        out.append((k + 12 * int(r['octave_offset'] or 0), R / family / folder / r['file']))
    return out


def named(folder, pick, at=0): return [(w.key_of(re.search(pick, p.name)[1]) + 12 * at, p) for p in sorted((R / folder).rglob('*')) if re.search(pick, p.name)]


SETS = {
    'gtr_nylon': lambda: audit('guitars', 'classical-freepats', '.'),
    'gtr_steel': lambda: audit('guitars', 'steel-discordgm-martin', '.'),
    'gtr_elec': lambda: audit('guitars', 'electric-freepats-fsbs-direct', r'_0?1\.flac'),
    'gtr_upright': lambda: audit('guitars', 'upright-dsmolken', r'pizz_[a-g].*_m'),
    'Harp, model': lambda: audit('guitars', 'harp-vcsl-concert', 'mf1|f1'),
    'Ukulele, model': lambda: audit('guitars', 'ukulele-freepats', '.'),
    'Banjo, model': lambda: audit('guitars', 'ganjo', '.'),
    'piano_grand3': lambda: named('piano-iowa', r'Piano\.(?:pp|mf|ff)\.([A-G]b?\d)\.aiff'),
    'Electric grand, model': lambda: named('keys/grand-salamander', r'^([A-G]#?\d)v8\.flac'),
    'Upright piano, model': lambda: named('keys/upright-freepats-kw', r'^([A-G]#?\d)vL\.flac'),
    'Harpsichord, model': lambda: named('keys/harpsichord-vcsl-french', r'Normal_([A-G]#?\d)_rr1', 1),
}
DRUMS = {
    'conga': ('drums/vcsl/conga', ''), 'bongo': ('drums/vcsl/bongos', ''), 'frame': ('drums/vcsl/frame-drum', ''), 'timpani': ('drums/vcsl/timpani-1', ''),
    'bassDrum': ('drums/vcsl/bass-drum-1', ''), 'ad_jtom': ('drums/vcsl/tom-1', ''), 'ad_ftom': ('drums/vcsl/tom-2', ''), 'ad_jsnare': ('drums/vcsl/snare-drum-modern-1', ''),
}


def onset(x):
    e = w.envelope(x, SR, .005, .001); i = int(np.argmax(e > e.max() - 20)); return x[max(0, int(i * .001 * SR)):]


def partials(x, f0):
    """The partials' frequencies, stretched as this string stretches them: f0 refined, then the stiffness by the best comb."""
    n = int(.6 * SR); s = x[int(.05 * SR):int(.05 * SR) + n]; s = np.pad(s, (0, n - len(s))); P = np.log(np.abs(np.fft.rfft(s * np.hanning(n), 4 * n)) + 1e-9)
    f1, _ = w.pitch(s, f0, semis=.6); N = min(40, int(5000 / f1)); j = np.arange(1, N + 1); best = None
    for B in np.concatenate([[0], np.geomspace(1e-5, 4e-3, 60)]):
        for c in np.linspace(.997, 1.003, 13):
            f = c * f1 * j * np.sqrt(1 + B * j * j); f = f[f < 5000]; v = np.mean(P[np.round(f * 4 * n / SR).astype(int)])
            if best is None or v > best[0]: best = (v, f)
    return best[1]


def tracks(x, f):
    """Each partial's level against time, dB, a frame each 20 ms; frames long enough to part the partials."""
    n = int(min(.35, max(.05, 5 / f[0])) * SR); win = np.hanning(n); t = np.arange(0, max(1, min(len(x), int(1.5 * SR)) - n), int(.02 * SR)); t0 = np.arange(-(n // 2), n - n // 2); L = []
    E = np.exp(-2j * np.pi * np.outer(f, t0) / SR) * win / win.sum() * 2
    return (t + n / 2) / SR, np.array([20 * np.log10(np.abs(E @ x[i:i + n]) + 1e-9) for i in t]).T


def smooth(v, f, d=2): i = np.log(np.arange(1, len(f) + 1)); return v - np.polyval(np.polyfit(i, v, min(d, len(f) - 2)), i)


def between(x, f, a, z):
    n = int((z - a) * SR); s = x[int(a * SR):int(a * SR) + n]; s = np.pad(s, (0, n - len(s))); P = np.abs(np.fft.rfft(s * np.hanning(n), 4 * n)) ** 2; F = np.arange(len(P)) * SR / 4 / n
    near = np.min(np.abs(F[:, None] - f[None, :]), 1) < 2.2 / (z - a); m = (F > 50) & (F < 2000)
    return 10 * np.log10(P[m & ~near].sum() / P[m & near].sum() + 1e-9) if (m & ~near).sum() > 40 else np.nan


def note(x, key):
    x = onset(np.asarray(x, float)); f = partials(x, float(w.hz(key)))
    if len(f) < 5 or len(x) < .8 * SR: return None
    t, L = tracks(x, f); m = (t > .06) & (t < .5) if ((t > .06) & (t < .5)).any() else t < .6; v = np.maximum(L[:, m].mean(1), L[:, m].mean(1).max() - 60); r = smooth(v, f)
    d = []
    for l in L:
        k = (t < 1.3) & (l > max(l.max() - 45, L.max() - 75)); d.append(-np.polyfit(t[k], l[k], 1)[0] if k.sum() > 6 else np.nan)
    d = np.array(d); ok = d > 1; dec = float(np.std(smooth(np.log2(d[ok]), f[ok]))) if ok.sum() > 5 else np.nan
    return {'key': key, 'f': f, 'r': r, 'uneven': float(np.std(r)), 'decay': dec, 'knock': between(x, f, 0, .12), 'after': between(x, f, .3, .7)}


def shared(N):
    """Scatter that keys one to three semitones apart have in common at one frequency: the root of their covariance."""
    c = [p * q for a in N for z in N if 0 < z['key'] - a['key'] <= 3 for f, p in zip(a['f'], a['r']) for q in [np.interp(f, z['f'], z['r'])] if z['f'][0] < f < z['f'][-1] and np.min(np.abs(z['f'] - f)) < .02 * f]
    return float(np.sign(np.mean(c)) * np.sqrt(abs(np.mean(c)))) if len(c) > 30 else np.nan


def recorded(rows):
    """The takes whose named key is clearly what sounds."""
    out = []
    for k, p in rows:
        x = w.load(p); y = onset(x)[2000:26000]
        if len(y) > 20000 and w.pitch(y, float(w.hz(k)), semis=.6)[1] > .9: out.append((k, x))
    return out


def twelfths(x):
    x = onset(np.asarray(x, float))[:int(.5 * SR)]; n = int(.5 * SR); P = np.abs(np.fft.rfft(np.pad(x, (0, n - len(x))) * np.exp(-np.arange(n) / n * 3), 2 * n)) ** 2; F = np.arange(len(P)) * SR / 2 / n
    c = 60 * 2 ** (np.arange(74) / 12); v = np.array([10 * np.log10(P[(F >= a * 2 ** (-1 / 24)) & (F < a * 2 ** (1 / 24))].mean() + 1e-12) for a in c]); v = np.maximum(v, v.max() - 60)
    return float(np.std(v[6:-6] - np.convolve(v, np.ones(13) / 13, 'valid')))


def main():
    play, P = str(Path(sys.argv[1]).resolve()), json.load(open(sys.argv[2])); want = sys.argv[3:]; mid = lambda N, k: np.nanmedian([n[k] for n in N])
    print('model | notes | recorded, modelled: uneven, shared, decay, knock, after')
    for name, rows in SETS.items():
        if want and name not in want: continue
        A = [n for k, x in recorded(rows()) if 28 <= k <= 76 for n in [note(x, k)] if n]; keys = sorted({n['key'] for n in A})
        X = b.play(play, [{'patch': P[name], 'notes': [[0, k, 80, 2.5]], 'secs': 2.6, 'chan': 'mid'} for k in keys]); M = [n for k, x in zip(keys, X) for n in [note(x, k)] if n]
        print(f'{name} | {len(A)} | ' + ' | '.join(f"{q} {(shared(A) if q == 'shared' else mid(A, q)):.1f}, {(shared(M) if q == 'shared' else mid(M, q)):.1f}" for q in ('uneven', 'shared', 'decay', 'knock', 'after')), flush=True)
    for name, (folder, pick) in DRUMS.items():
        if want and name not in want: continue
        F = [p for p in sorted((R / folder).rglob('*.wav')) if re.search(pick, p.name) and not re.search('roll|cresc|rim|slap|mute|scrape', p.name, re.I)]
        if not F: print(name, 'no recordings'); continue
        A = [twelfths(w.load(p)) for p in F[::max(1, len(F) // 24)]]; X = b.play(play, [{'patch': P[name], 'notes': [[0, 60, v, 1]], 'secs': 1.2, 'chan': 'mid'} for v in (50, 80, 110)])
        print(f'{name} | {len(A)} | twelfth octaves {np.median(A):.1f} ({np.percentile(A, 25):.1f} to {np.percentile(A, 75):.1f}), {np.median([twelfths(x) for x in X]):.1f}', flush=True)


if __name__ == '__main__': main()
