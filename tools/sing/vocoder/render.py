"""Frames and f0 to sound. Every sound is made here: vowels, hisses, bursts. There is no second path.

A frame stands at time j x HOP. Between frames f0 moves in a straight line, and so do a harmonic's size and
phase; a noise band moves in a straight line in dB, but for a sudden rise, a burst, which waits and is up in a
millisecond (grid.climb). Nothing is drawn at random but the noise itself.
"""
from functools import lru_cache

import numpy as np

from .grid import (BANDS, FADE, FLOOR, HIGH, LAG, PULSE, RATE, SPAN, band_gains, climb, phase_matrix, read)

LOOP = 1 << 20       # the noise comes round again after 21.8 s, with no seam


@lru_cache(2)
def noise_loop(seed=1):
    """(BANDS, LOOP): each band's own noise, of power one."""
    rng = np.random.default_rng(seed)
    gains = band_gains(np.fft.rfftfreq(LOOP, 1 / RATE))
    out = np.empty((BANDS, LOOP), np.float32)
    for b in range(BANDS):
        x = np.fft.irfft(np.fft.rfft(rng.standard_normal(LOOP)) * gains[b], LOOP)
        out[b] = x / np.sqrt(np.mean(x * x))
    return out


def noise(count, seed=1, start=0):
    return noise_loop(seed)[:, (start + np.arange(count)) % LOOP]


def held(x):
    """The frame after each frame; the last is held."""
    return np.concatenate([x[1:], x[-1:]])


def turns(f0):
    """The voice's phase, in cycles, at each frame: exact for an f0 in straight lines."""
    steps = (f0 + held(f0)) / 2 * SPAN / RATE
    return np.concatenate([[0], np.cumsum(steps)[:-1]])


def harmonic_parts(env, voiced, f0, count, seen=None, turned=None):
    """The size and phase (radians) of each harmonic at each frame.

    seen: the pitch at which the envelope is read, if it is not the pitch that is sung (a vibrato passes through real
    resonances, which are narrower than these levels: learned/life.py, `through`). turned: radians added at each level."""
    hz = f0[:, None] * np.arange(1, count + 1)
    fade = np.clip((HIGH - hz) / FADE, 0, 1)
    at = hz if seen is None else np.clip(seen[:, None] * np.arange(1, count + 1), 0, HIGH)
    phase = env @ phase_matrix().T
    if turned is not None:
        phase = phase + turned
    size = 10 ** (read(env, at) / 20) * fade * voiced[:, None]
    return size, read(phase, at)


def render(frames, f0, seed=1, parts=False):
    """48 kHz sound, SPAN samples a frame. With parts, (harmonics, noise) apart."""
    env = np.asarray(frames['env'], float)
    hiss = np.asarray(frames['noise'], float)
    voiced = np.clip(np.asarray(frames['voiced'], float), 0, 1)
    f0 = np.maximum(np.asarray(f0, float), 20)
    if not len(env) == len(hiss) == len(voiced) == len(f0):
        raise ValueError('env, noise, voiced and f0 are not the same length')
    count = int(HIGH / f0.min())
    size, phase = harmonic_parts(env, voiced, f0, count, frames.get('seen'), frames.get('turned'))
    size2, phase2, f02 = held(size), held(phase), held(f0)
    start = turns(f0)
    t = np.arange(SPAN) / SPAN
    k = np.arange(1, count + 1)
    tone = np.zeros((len(f0), SPAN))
    cycle = np.empty((len(f0), SPAN))
    for j in range(len(f0)):
        cycle[j] = start[j] + (f0[j] * t + (f02[j] - f0[j]) * t * t / 2) * SPAN / RATE
        on = np.flatnonzero((size[j] > 0) | (size2[j] > 0))
        if not len(on):
            continue
        a = size[j, on, None] * (1 - t) + size2[j, on, None] * t
        p = phase[j, on, None] * (1 - t) + phase2[j, on, None] * t
        tone[j] = np.sum(a * np.cos(2 * np.pi * k[on, None] * (cycle[j] % 1) + p), 0)
    depth, lag = frames.get('pulse', (PULSE, np.full(BANDS, LAG)))
    hiss = np.maximum(hiss, FLOOR)
    rise = (held(hiss) - hiss)[:, :, None]
    level = hiss[:, :, None] + rise * climb(rise, t, np.clip)
    v = voiced[:, None] * (1 - t) + held(voiced)[:, None] * t
    beat = np.cos(2 * np.pi * cycle[:, None, :] - np.asarray(lag)[:, None])
    swell = np.sqrt(1 + np.asarray(depth)[:, None] * v[:, None, :] * beat)
    gain = 10 ** (level / 20) * swell                      # (frames, BANDS, SPAN)
    grain = noise(len(f0) * SPAN, seed).reshape(BANDS, len(f0), SPAN).transpose(1, 0, 2)
    breath = np.sum(gain * grain, 1)
    return (tone.ravel(), breath.ravel()) if parts else (tone + breath).ravel()
