"""Compare syllables in the sound itself, including the old WAVs."""

import subprocess

import numpy as np
from scipy.signal import butter, sosfiltfilt

from choose import targets
from inventory import OUT, VOWELS, distance
from trial import phrases
from vocoder import HOP, read_wav


def centre(x, rate, t, pitch):
    """Shape on a common grid and power that does not repeat in a period."""
    k = round(t * rate)
    n = round(.02 * rate)
    wave = x[k-n:k+n]
    window = np.hanning(len(wave))
    spectrum = abs(np.fft.rfft(wave * window, rate))
    # Find the closest period within the local pitch range. Read between
    # samples so a fraction of a sample does not count as extra breath.
    hz = pitch * np.linspace(.92, 1.08, 161)
    lags = rate / hz
    i = np.arange(-n // 2, n // 2)
    other = np.interp(i + lags[:, None], np.arange(-n, n), wave)
    here = wave[i + n]
    error = np.mean((other - here) ** 2, axis=1)
    power = np.mean(other ** 2 + here ** 2, axis=1)
    residual = error / np.maximum(power, 1e-12)
    best = residual.argmin()
    breath = 10 * np.log10(max(residual[best], 1e-8))

    harmonics = np.arange(hz[best], 4800, hz[best])
    db = 20 * np.log10(np.interp(harmonics, np.arange(len(spectrum)),
                                 spectrum) + 1e-9)
    db = np.maximum(db, db.max() - 35)
    shape = np.interp(np.geomspace(350, 4200, 24), harmonics, db)
    return shape - shape.mean(), breath


def changes(x, rate, vowels):
    # Limit both recordings to the same passband. The film has a low
    # accompaniment. Keep a short window within each vowel's steady part.
    filt = butter(5, [270, 4500], fs=rate, btype='bandpass', output='sos')
    x = sosfiltfilt(filt, x)
    last = {}
    previous = None
    rows, steps = [], []
    for ph, t, hz in vowels:
        frames = [centre(x, rate, t + dt, hz)
                  for dt in np.arange(-.015, .016, .005)]
        shape = np.median([s for s, _ in frames], axis=0)
        breath = np.median([b for _, b in frames])
        if previous is not None:
            steps.append((abs(breath - previous), t))
        previous = breath
        if ph in last:
            old, prev, start = last[ph]
            rows.append((distance(shape, old), abs(breath - prev),
                         ph, start, t))
        last[ph] = shape, breath, t
    return rows, steps


def film():
    # Three sung syllables near the end of Duck and Cover. Approximate
    # local pitches, measured from spectral peaks in the film soundtrack.
    cmd = ['ffmpeg', '-loglevel', 'error', '-i', 'ui/clips/bert.mp4',
           '-vn', '-ac', '1', '-ar', '48000', '-f', 'f32le', '-']
    x = np.frombuffer(subprocess.check_output(cmd), '<f4')
    return changes(x, 48000, [('UW', 5.49, 300), ('UW', 5.91, 360),
                              ('UW', 6.34, 570)])[0]


def compare(folder, suffix=''):
    for name, plan, _ in phrases():
        x, rate = read_wav(folder / (name + suffix + '.wav'))
        vowels = [(t.ph, (t.start + (t.glide or t.end)) * HOP / 2, t.hz)
                  for t in targets(plan) if t.ph in VOWELS]
        rows, steps = changes(x, rate, vowels)
        if rows:
            report(name, rows)
            delta, time = max(steps)
            print(f'  adjacent breath: max {delta:.2f} dB at {time:.3f}')


def report(label, rows):
    print(label, len(rows), 'pairs')
    for i, field in enumerate(['colour', 'breath']):
        values = [r[i] for r in rows]
        _, _, ph, start, end = rows[np.argmax(values)]
        print(f'  {field}: median {np.median(values):.2f}, '
              f'max {max(values):.2f} dB ({ph} {start:.3f}, {end:.3f})')
