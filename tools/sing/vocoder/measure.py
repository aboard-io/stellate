"""How far a copy is from its recording (docs/VOICE.md, section 1: the same measure, 40 bands a frame)."""
import numpy as np

from . import grid
from .grid import HOP, erb
from .pitch import windows

RINGS = 40


def spectra(x, rate, frames, top=10000.0, long=0.0232):
    """(frames, RINGS) dB: the power in each ERB band about each frame."""
    top = min(top, 0.47 * rate)
    n = int(long * rate)
    w = windows(x, np.round(np.arange(frames) * HOP * rate).astype(int), n) * np.hanning(n)
    size = 1 << int(np.ceil(np.log2(n)) + 1)
    p = np.abs(np.fft.rfft(w, size)) ** 2 / np.sum(np.hanning(n) ** 2) * 2 / size
    f = np.fft.rfftfreq(size, 1 / rate)
    at = (erb(f) - erb(50)) / (erb(top) - erb(50)) * RINGS
    out = np.stack([p[:, (at >= b) & (at < b + 1)].sum(1) for b in range(RINGS)], 1)
    return 10 * np.log10(out + 1e-14)


def distance(x, x_rate, y, y_rate, top=10000.0):
    """The recording x against the copy y, over the frames within 30 dB of the loudest. In dB:
    `lsd` the mean over frames of the rms over bands; `bands` (rms, copy less recording) under 1 kHz, 1 to 4 kHz
    and over 4 kHz; `level` the copy's loudness less the recording's; `worst` the worst twentieth of the frames."""
    frames = int(min(len(x) / x_rate, len(y) / y_rate) / HOP)
    top = min(top, 0.47 * x_rate, 0.47 * y_rate)
    a, b = spectra(x, x_rate, frames, top), spectra(y, y_rate, frames, top)
    whole = lambda s: 10 * np.log10(np.sum(10 ** (s / 10), 1))
    on = whole(a) > whole(a).max() - 30
    a, b = a[on], b[on]
    floor = a.max(1, keepdims=True) - 60
    d = np.maximum(b, floor) - np.maximum(a, floor)
    each = np.sqrt(np.mean(d * d, 1))
    mid = grid.hertz(erb(50) + (erb(top) - erb(50)) * (np.arange(RINGS) + 0.5) / RINGS)
    parts = {}
    for name, lo, hi in (('low', 0, 1000), ('middle', 1000, 4000), ('high', 4000, 99999)):
        s = d[:, (mid >= lo) & (mid < hi)]
        parts[name] = (float(np.sqrt(np.mean(s * s))), float(np.mean(s)))
    return {'lsd': float(each.mean()), 'worst': float(np.quantile(each, 0.95)), 'bands': parts,
            'level': float(np.mean(whole(b) - whole(a))), 'each': each}
