"""The same sound as render.py, in torch, for training through. test_vocoder.py holds the two together."""
from functools import lru_cache

import numpy as np
import torch

from . import grid
from .grid import BANDS, BINS, ERB_HIGH, ERB_LOW, FADE, FLOOR, HIGH, LAG, PULSE, RATE, SPAN
from .render import noise


@lru_cache(8)
def tables(device, kind):
    make = lambda x: torch.as_tensor(np.asarray(x), dtype=kind, device=device)
    return make(grid.phase_matrix().T.copy()), make(PULSE)


def held(x):
    return torch.cat([x[:, 1:], x[:, -1:]], 1)


def read(levels, hz):
    place = (21.4 * torch.log10(1 + 0.00437 * hz) - ERB_LOW) / (ERB_HIGH - ERB_LOW)
    place = place.clamp(0, 1) * (BINS - 1)
    i = place.detach().long().clamp(max=BINS - 2)
    w = place - i
    return levels.gather(2, i) * (1 - w) + levels.gather(2, i + 1) * w


def render_torch(env, hiss, voiced, f0, seed=1, start=0, pulse=None):
    """env (batch, frames, 64), hiss (batch, frames, 20), voiced and f0 (batch, frames): (batch, samples).

    Gradients go to all four. Memory grows with batch x frames x (11000 / the lowest f0): train on pieces of a
    second or two. `start` moves the noise along, so that a net does not learn one noise by heart. `pulse` is the frames' own,
    (depth, lag), if they have one."""
    matrix, depth = tables(env.device, env.dtype)
    lag = torch.full_like(depth, LAG)
    if pulse is not None:
        depth, lag = (torch.as_tensor(np.asarray(p), dtype=env.dtype, device=env.device) for p in pulse)
    f0 = f0.clamp(min=20)
    batch, frames = f0.shape
    count = int(HIGH / float(f0.detach().min()))
    k = torch.arange(1, count + 1, device=env.device, dtype=env.dtype)
    hz = f0[:, :, None] * k
    size = 10 ** (read(env, hz) / 20) * ((HIGH - hz) / FADE).clamp(0, 1) * voiced[:, :, None]
    phase = read(env @ matrix, hz)
    t = torch.arange(SPAN, device=env.device, dtype=env.dtype) / SPAN
    f02 = held(f0)
    # the phase is summed in cycles, with the whole ones dropped as it goes: harmonics are whole multiples
    wide = torch.float32 if env.device.type == 'mps' else torch.float64
    steps = ((f0 + f02) / 2 * SPAN / RATE).to(wide)
    begin = (torch.cumsum(steps, 1) - steps)
    begin = (begin - begin.detach().floor()).to(env.dtype)
    cycle = begin[:, :, None] + (f0[:, :, None] * t + (f02 - f0)[:, :, None] * t * t / 2) * SPAN / RATE
    line = lambda x: x[..., None] * (1 - t) + held(x)[..., None] * t
    angle = 2 * np.pi * k[:, None] * cycle[:, :, None, :]
    tone = (line(size) * torch.cos(angle + line(phase))).sum(2)
    beat = line(voiced)[:, :, None, :] * torch.cos(2 * np.pi * cycle[:, :, None, :] - lag[:, None])
    swell = torch.sqrt(1 + depth[:, None] * beat)
    grain = torch.as_tensor(noise(frames * SPAN, seed, start), dtype=env.dtype, device=env.device)
    grain = grain.reshape(BANDS, frames, SPAN).transpose(0, 1)
    hiss = hiss.clamp(min=FLOOR)
    rise = (held(hiss) - hiss)[..., None]
    level = hiss[..., None] + rise * grid.climb(rise, t, torch.clamp)
    breath = (10 ** (level / 20) * swell * grain).sum(2)
    return (tone + breath).reshape(batch, -1)
