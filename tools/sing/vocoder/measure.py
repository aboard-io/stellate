"""How far a copy is from its recording (docs/VOICE.md, section 1: the same measure, 40 bands a frame)."""
import numpy as np

from . import grid, pitch
from .analyse import attacks, over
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


def tuning(sound, rate, asked):
    """How far a sound's pitch, tracked afresh, is from the f0 asked for: (median, nine in ten under), in cents."""
    f0, voiced = pitch.track(sound, rate, len(asked))
    inside = np.convolve(voiced, np.ones(9), 'same') > 8.5         # not the voice's first and last frames
    off = np.abs(1200 * np.log2(f0[inside] / np.asarray(asked)[inside]))
    return float(np.median(off)), float(np.quantile(off, 0.9))


def bursts(x, x_rate, y, y_rate):
    """At each burst of the recording: how many dB the sound over 2 kHz jumps there, in the recording and in the
    copy, and how many ms apart the two jumps are. [(own, copy, apart)]"""
    x, y = over(x, x_rate), over(y, y_rate)
    def jumps(s, rate, at):
        t = at + np.arange(-6, 6.5, 0.5) / 1000
        power = np.concatenate([[0], np.cumsum(s * s)])
        mean = lambda a, b: (power[np.clip((b * rate).astype(int), 0, len(s))]
                             - power[np.clip((a * rate).astype(int), 0, len(s))]) / ((b - a) * rate) + 1e-12
        rise = 10 * np.log10(mean(t, t + 0.003) / mean(t - 0.008, t - 0.0005))
        return rise.max(), t[rise.argmax()]
    out = []
    for cut in attacks(x, x_rate):
        own, when = jumps(x, x_rate, cut / x_rate)
        copy, then = jumps(y, y_rate, cut / x_rate)
        out.append((float(own), float(copy), float(then - when) * 1000))
    return out
