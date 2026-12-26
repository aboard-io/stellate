"""How the copy differs from the recording at the edges between phones, 1 ms at a time.

    python -I tools/sing/vocoder/edges.py [how many of the speaker's sentences]

Two things are measured, neither by the vocoder's own analysis:
- the power in four bands under an 8 ms window: how far the copy is from the recording (rms), and which way (bias)
- roughness: how little the sound repeats after one period, in dB of what does not repeat to what does. Breath and
  clicks raise it. The copy's less the recording's says how much noisier the copy is, for a voice."""
import sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from vocoder import HOP, RATE, analyse, read_wav, render  # noqa: E402

CORPUS = Path.home() / 'dev/stellate-voxml/build/vox-corpus/cmu_us_slt_arctic'
SPLIT = [(80, 700), (700, 2000), (2000, 4500), (4500, 7400)]
VOWEL = set('aa ae ah ao aw ax ay eh er ey ih iy ow oy uh uw'.split())
KIND = {**{p: 'vowel' for p in VOWEL}, **dict.fromkeys('l r w y m n ng'.split(), 'sonorant'),
        **dict.fromkeys('v dh z zh'.split(), 'buzz'), **dict.fromkeys('f th s sh hh ch'.split(), 'hiss'),
        **dict.fromkeys('p t k'.split(), 'stop'), **dict.fromkeys('b d g jh'.split(), 'soft stop'), 'pau': 'pause'}
VOICED = {'vowel', 'sonorant'}


def parts(x, rate):
    """(4, samples): the bands, with no delay."""
    f = np.fft.rfftfreq(len(x), 1 / rate)
    out = []
    for lo, hi in SPLIT:
        gain = np.clip((f - lo * 0.9) / (lo * 0.2), 0, 1) * np.clip((hi * 1.1 - f) / (hi * 0.2), 0, 1)
        out.append(np.fft.irfft(np.fft.rfft(x) * gain, len(x)))
    return np.array(out)


def smooth(p, rate, seconds):
    """A Hann-weighted mean over `seconds`, at every sample."""
    w = np.hanning(int(seconds * rate) | 1)
    n = p.shape[-1] + len(w)
    y = np.fft.irfft(np.fft.rfft(p, n) * np.fft.rfft(w / w.sum(), n), n)
    return np.maximum(y[..., len(w) // 2:len(w) // 2 + p.shape[-1]], 0)


def levels(x, rate, times):
    b = parts(x, rate)
    return 10 * np.log10(smooth(b * b, rate, 0.008)[:, (times * rate).astype(int)] + 1e-10)


def roughness(x, rate, f0, times):
    """(4, times) dB, against the best repeat within 6% of a period."""
    b = parts(x, rate)
    at = (times * rate).astype(int)
    period = rate / np.interp(times, np.arange(len(f0)) * HOP, f0)
    best = np.full((len(SPLIT), len(times)), 1e9)
    whole = smooth(b * b, rate, 0.016)
    for off in np.linspace(-0.06, 0.06, 13):
        # half a period each way, so that the measure stands in the middle of the two
        half = np.interp(np.arange(x.size), at, period * (1 + off)) / 2
        n = np.arange(x.size)
        d = np.array([np.interp(n + half, n, y) - np.interp(n - half, n, y) for y in b]) / 2
        best = np.minimum(best, (smooth(d * d, rate, 0.016) / (whole + 1e-12))[:, at])
    best = np.clip(best, 1e-3, 0.97)
    return 10 * np.log10(best / (1 - best))


def labels(path):
    out, t = [], 0.0
    for line in path.read_text().splitlines():
        c = line.split()
        if len(c) == 3:
            out.append((c[2], t, float(c[0])))
            t = float(c[0])
    return out


def sentences(count):
    every = sorted((CORPUS / 'wav').glob('*.wav'))
    return every[7::max(1, len(every) // count)][:count]


def gather(count, copier):
    """Every millisecond of the sentences: {place: (level differences, roughness differences, voiced)}."""
    with Pool(4) as pool:
        each = pool.starmap(one, [(path, copier) for path in sentences(count)])
    names = {name for seen in each for name in seen}
    return {n: tuple(np.concatenate([a for seen in each if n in seen for a in seen[n][k]], -1) for k in range(3))
            for n in names}


def one(path, copier):
    from scipy.signal import resample_poly
    seen = {}
    x, rate = read_wav(path)
    x = x - x.mean()
    y, f0, voiced = copier(x, rate)
    x = resample_poly(x, 3, 1)
    y = np.pad(y, (0, max(0, len(x) - len(y))))[:len(x)]
    phones = labels(CORPUS / 'lab' / (path.stem + '.lab'))
    times = np.arange(0.01, min(len(x) / RATE, phones[-1][2]) - 0.01, 0.001)
    own, copy = levels(x, RATE, times), levels(y, RATE, times)
    floor = own.max() - 50
    d = np.maximum(copy, floor) - np.maximum(own, floor)
    r = roughness(y, RATE, f0, times) - roughness(x, RATE, f0, times)
    r[own < floor] = np.nan
    v = voiced[np.minimum(np.round(times / HOP).astype(int), len(voiced) - 1)]
    place = np.full(len(times), 'middle', dtype='<U40')
    for ph, a, b in phones:
        place[(times >= a) & (times < b)] = 'middle: ' + ('voice' if KIND[ph] in VOICED else KIND[ph])
    for (p, _, t), (q, _, _) in zip(phones, phones[1:]):
        a, b = ('voice' if KIND[k] in VOICED else KIND[k] for k in (p, q))
        place[np.abs(times - t) < 0.02] = f'edge: {a} | {b}'
    for name in set(place):
        on = place == name
        seen[name] = [d[:, on]], [r[:, on]], [v[on]]
    return seen


def table(seen, least=600):
    rows = []
    for name, (d, r, v) in sorted(seen.items()):
        if d.shape[1] < least:
            continue
        r = r[:, v] if v.sum() > 100 else r[:, :0]
        rows.append((name, d.shape[1], np.sqrt(np.mean(d * d, 1)), d.mean(1),
                     np.nanmean(r, 1) if r.size else np.full(4, np.nan)))
    print(f'{"":28}{"ms":>6}   rms dB in 4 bands         bias                      rougher than the recording')
    for name, n, rms, bias, rough in rows:
        f = lambda v: ' '.join(f'{x:5.1f}' for x in v)
        print(f'{name:28}{n:6}   {f(rms)}   {f(bias)}   {f(rough)}')
    for kind in ('edge', 'middle'):
        d = np.concatenate([s[0] for k, s in seen.items() if k.startswith(kind)], 1)
        r = np.concatenate([s[1][:, s[2]] for k, s in seen.items() if k.startswith(kind)], 1)
        f = lambda v: ' '.join(f'{x:5.2f}' for x in v)
        print(f'every {kind:6} rms {f(np.sqrt(np.mean(d * d, 1)))}  bias {f(d.mean(1))}  rougher {f(np.nanmean(r, 1))}')


def ours(x, rate, seed=1):
    frames, f0 = analyse(x, rate)
    return render(frames, f0, seed=seed), f0, frames['voiced'] > 0.5


if __name__ == '__main__':
    table(gather(int(sys.argv[1]) if len(sys.argv) > 1 else 40, ours))
