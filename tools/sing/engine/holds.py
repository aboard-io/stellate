"""Measure the listening set. Run with -I and either a voices.mjs output directory or 'study'.
Study reads VocalSet in place. Only pooled results leave memory.
"""

import sys
from pathlib import Path

import numpy as np
from scipy.linalg import solve_toeplitz
from scipy.ndimage import gaussian_filter1d as blur
from scipy.signal import butter, hilbert, resample_poly, sosfiltfilt

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ranges import HOME, hear, pool, weights
from vocoder.pitch import windows

RATE = hear.RATE
HOP = round(RATE * hear.HOP)


def periods(x, hz):
    """Compare consecutive periods. Find the best fractional lag near each expected period.
    Use local differences after removing vibrato and the slower amplitude envelope.
    """
    phase = np.cumsum(hz) * hear.HOP
    c = np.interp(np.arange(3, phase[-1] - 3), phase, np.arange(len(hz)))
    p = RATE / np.interp(c, np.arange(len(hz)), hz)
    at = (c[:, None] + 0.5) * HOP + np.arange(-64, 64) * p[:, None] / 128
    y = np.interp(at, np.arange(len(x)), x)

    def compare(lag):
        z = np.interp(at + lag[:, None], np.arange(len(x)), x)
        return np.sum((y - z) ** 2, axis=1) / np.sum(y * y + z * z, axis=1)

    for step in (1.0, 0.3):
        a, b, d = compare(p - step), compare(p), compare(p + step)
        p += step * np.clip(0.5 * (a - d) / np.maximum(a + d - 2 * b, 1e-10), -1, 1)
    residual = np.clip(compare(p), 1e-8, 0.99)

    def change(u):
        return 100 * np.mean(abs(np.diff(u / blur(u, 1.5))))

    top = sosfiltfilt(butter(3, [600, 6500], fs=RATE, btype='bandpass', output='sos'), x)
    # The first Fourier component of upper-band power within the pulse.
    wave = np.interp(at, np.arange(len(x)), top) ** 2
    beat = 2 * abs(wave @ np.exp(2j * np.pi * np.arange(128) / 128)) / wave.sum(1)
    return [np.median(beat), change(p), change(np.linalg.norm(y, axis=1)), np.median(10 * np.log10(1 / residual - 1))]


def formants(x):
    """Approximate first two poles in Hz. Sparse harmonics can pull these onto a partial."""
    y = np.diff(resample_poly(x, 5, 12))
    out = []
    for frame in windows(y, np.arange(200, len(y) - 200, 100), 400):
        r = np.correlate(frame * np.hanning(400), frame * np.hanning(400), 'full')[399:412]
        r[0] *= 1.0001
        roots = np.roots(np.r_[1, solve_toeplitz(r[:-1], -r[1:])])
        freq = np.angle(roots) * 5000 / np.pi
        good = np.sort(freq[(freq > 140) & (abs(roots) > 0.84) & (freq < 4000)])
        if len(good) >= 2:
            out.append(good[:2])
    return np.array(out)


def hold(x, t, a, b):
    p = t['pitch'][a:b]
    hz = 440 * 2 ** ((p - 69) / 12)
    sample = x[a * HOP : b * HOP]
    frames = windows(sample, np.arange(len(p)) * HOP, 960)
    power = abs(np.fft.rfft(frames * np.hanning(960), axis=1)) ** 2

    def band(lo, hi):
        return 10 * np.log10(power[:, lo // 25 : hi // 25].sum(1) + 1e-12)

    level = band(50, 7500)
    bright = band(1500, 7500) - level

    def partial(n):
        return 10 * np.log10(power[np.arange(len(p)), np.rint(n * hz / 25).astype(int)] + 1e-12)

    def vib(y):
        return sosfiltfilt(butter(3, [3.8, 8.5], fs=200, btype='bandpass', output='sos'), y)

    z = hilbert(vib(p) * 100)
    depth = abs(z)
    rate = np.gradient(np.unwrap(np.angle(z))) * 200 / (2 * np.pi)
    active = depth > 14
    starts = np.flatnonzero(blur(depth, 7) > 14)

    def thirds(y):
        return [np.median(i) for i in np.array_split(y, 3)]

    def riding(y):
        # rms level at vibrato frequencies and the peak part explained by pitch in quadrature
        v = vib(y)
        coef = np.linalg.lstsq(np.c_[z.real, z.imag], v, rcond=None)[0]
        return [v.std(), np.linalg.norm(coef) * np.sqrt(np.mean(depth**2))]

    poles = formants(sample)
    means = np.array([np.median(piece, axis=0) for piece in np.array_split(poles, 3)])
    return np.r_[
        np.median(hz),
        thirds(hz),
        thirds(depth),
        [
            np.median(r[d > 14]) if max(d) > 14 else np.nan
            for r, d in zip(np.array_split(rate, 3), np.array_split(depth, 3))
        ],
        rate[active].std() if active.any() else 0,
        starts[0] * 5 if starts.size else len(p) * 5,
        riding(level),
        riding(bright),
        periods(sample, hz),
        np.median(partial(1) - partial(2)),
        np.median(band(650, 1500) - level),
        thirds(bright),
        means.T.ravel(),
        np.ptp(blur(poles, 10, axis=0), axis=0),
    ]


def join(t, i):
    """Loss at a join relative to the two vowels, and largest changes in 30 ms."""
    db = t['open']
    valley = db[i - 24 : i + 24]
    left, right = np.median(db[i - 46 : i - 24]), np.median(db[i + 24 : i + 46])
    return np.r_[
        (left + right) / 2 - min(valley),
        left - right,
        max(abs(valley[6:] - valley[:-6])),
        max(abs(np.diff(t['pitch'][i - 24 : i + 24]))) * 100,
    ]


def show(name, row):
    print(name, ' '.join('%.2f' % v for v in row), flush=True)


def study(only=None):
    # VocalSet techniques differ. Prefer lower notes with sustained vibrato.
    for name, vowel in [
        ('baritone', 'u'),
        ('bass', 'u'),
        ('mezzo-soprano', 'u'),
        ('contralto', 'o'),
        ('bass', 'a'),
        ('contralto', 'a'),
        ('tenor', 'row'),
    ]:
        if only and only != name:
            continue
        rows = {}
        for person in weights(name):
            values = []
            if vowel == 'row':
                files = (HOME / person).glob('excerpts/*/*row*.wav')
            elif vowel == 'a':
                files = (HOME / person).glob('scales/*/*_a.wav')
            else:
                files = (HOME / person).glob('long_tones/*/*_' + vowel + '.wav')
            for path in sorted(files):
                if vowel == 'a' and path.parent.name not in ('straight', 'slow_forte', 'slow_piano'):
                    continue
                if vowel == 'row' and path.parent.name == 'spoken':
                    continue
                if vowel in ('o', 'u') and path.parent.name not in ('forte', 'messa', 'straight'):
                    continue
                x = hear.load(path)
                t = hear.tracks(x)
                notes = hear.notes(t)
                if vowel == 'row':
                    for a, b in zip(notes, notes[1:]):
                        if (
                            b['joined']
                            and min(a['b'] - a['a'], b['b'] - b['a']) >= 48
                            and 0.7 < abs(b['midi'] - a['midi']) < 3.5
                        ):
                            # Different words. Use the interiors of both
                            # notes only as a reference for pulse texture.
                            pair = []
                            for note in (a, b):
                                cut = (note['b'] - note['a']) // 5
                                pair.append(hold(x, t, note['a'] + cut, note['b'] - cut)[16:20])
                            values.append(np.r_[join(t, b['a']), np.mean(pair, axis=0)])
                elif vowel == 'a':
                    low = sorted((n for n in notes if n['b'] - n['a'] >= 48), key=lambda n: n['midi'])
                    for n in low[:3]:
                        values.append(hold(x, t, n['a'] + 7, n['b'] - 7))
                else:
                    long = [n for n in notes if n['b'] - n['a'] >= 300 and hear.vibrato(t['pitch'], n['a'], n['b'])]
                    if long:
                        n = min(long, key=lambda n: n['midi'])
                        values.append(hold(x, t, n['a'] + 10, n['b'] - 14))
            if values:
                if vowel != 'row':
                    values = sorted(values, key=lambda v: v[0])[: 3 if vowel == 'a' else 2]
                rows[person] = np.ma.masked_invalid(values).mean(axis=0).filled(np.nan)
        show(
            f'{name}-{vowel}({len(rows)})',
            [
                pool(name, {k: r[i] for k, r in rows.items() if np.isfinite(r[i])})
                for i in range(len(next(iter(rows.values()))))
            ],
        )


def made(folder):
    for name in ('baritone', 'bass', 'mezzo-soprano', 'contralto', 'tenor'):
        path = folder / (name + '-words.wav')
        if not path.exists():
            continue
        x = hear.load(path)
        t = hear.tracks(x)
        if name == 'tenor':
            for i in (864, 1050):
                show(name + str(i), join(t, i))
            for a, b in [(3.5, 4.16), (4.43, 5.18)]:
                show(name + str(a), hold(x, t, round(200 * a), round(200 * b)))
        else:
            a, b = (14.5, 18.08) if name == 'contralto' else (5.5, 8.08)
            show(name, hold(x, t, round(200 * a), round(200 * b)))
            start = 6 if name == 'mezzo-soprano' else a
            stop = 18.3 if name == 'contralto' else 8.2
            show(name + '-full', hold(x, t, round(200 * start), round(200 * stop)))
        if name in ('contralto', 'bass'):
            x = hear.load(folder / (name + '-AH.wav'), 0, 3.5)
            t = hear.tracks(x)
            show(name + '-AH', np.mean([hold(x, t, 110 + 200 * k, 240 + 200 * k) for k in range(3)], axis=0))


if __name__ == '__main__':
    print(
        'Hz Hz[3] cents[3] rate[3] rateSD onsetMs rmsDB lockedDB rmsBright lockedBright beat jitter% shimmer% HNR H1-H2 mid bright[3] F1[3] F2[3] span1 span2'
    )
    print('join: openDip vowelDifference max30msDb max5msCents [pool only: beat jitter% shimmer% HNR]')
    if sys.argv[1] == 'study':
        study(sys.argv[2] if len(sys.argv) > 2 else None)
    else:
        made(Path(sys.argv[1]))
