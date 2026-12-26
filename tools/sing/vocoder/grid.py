"""What the two halves of the vocoder agree on: the envelope's grid, the noise's bands, and the phases."""
from functools import lru_cache

import numpy as np

HOP = 0.005          # seconds a frame
RATE = 48000         # the sound made
SPAN = 240           # samples a frame, at RATE
BINS = 64            # the envelope's levels
BANDS = 20           # the noise's bands
LOW, HIGH = 50.0, 11000.0
FADE = 500.0         # the harmonics fade out over the last 500 Hz under HIGH
FLOOR = -120.0       # dB: silence


def erb(hz):
    return 21.4 * np.log10(1 + 0.00437 * np.asarray(hz, float))


def hertz(number):
    return (10 ** (np.asarray(number, float) / 21.4) - 1) / 0.00437


ERB_LOW, ERB_HIGH = float(erb(LOW)), float(erb(HIGH))
GRID = hertz(np.linspace(ERB_LOW, ERB_HIGH, BINS))         # Hz of each envelope level
EDGES = hertz(np.linspace(ERB_LOW, ERB_HIGH, BANDS + 1))   # Hz of the bands' edges
WIDTHS = np.diff(EDGES)
CENTRES = hertz(np.linspace(ERB_LOW, ERB_HIGH, 2 * BANDS + 1)[1::2])

# How far the breath swells and falls once a period: its power is 1 + PULSE cos(phase - LAG), where phase 0 is the
# voice's pulse. Eight singers' breath moves by 0.2 to 0.5 over 2 kHz and hardly at all under 1 kHz, and is
# strongest about a sixth of a period late. They differ, so this is a middle, for frames that do not say (`pulse`).
PULSE = np.clip((CENTRES - 1000) / 2000, 0, 1) * 0.4
LAG = 1.0


def place(hz):
    """Where a frequency falls on the envelope's grid: 0 .. BINS - 1, held at the ends."""
    return np.clip((erb(hz) - ERB_LOW) / (ERB_HIGH - ERB_LOW), 0, 1) * (BINS - 1)


def read(levels, hz):
    """Levels (frames, BINS) read at hz (frames, any), straight lines between the grid's points."""
    p = place(hz)
    i = np.minimum(p.astype(int), BINS - 2)
    w = p - i
    return np.take_along_axis(levels, i, 1) * (1 - w) + np.take_along_axis(levels, i + 1, 1) * w


@lru_cache(None)
def phase_matrix():
    """(BINS, BINS): times an envelope in dB, the phase in radians at each grid point of the filter that has that
    envelope and rings the least (minimum phase). It is a sum of the levels, so a smooth envelope moves it
    smoothly, and a louder or softer frame does not move it at all."""
    n = 8192
    f = np.arange(n // 2 + 1) * RATE / n
    logs = read(np.eye(BINS), np.tile(f, (BINS, 1))) * np.log(10) / 20
    ceps = np.fft.irfft(logs, n)
    ceps[:, 1:n // 2] *= 2
    ceps[:, n // 2 + 1:] = 0
    phase = np.fft.rfft(ceps).imag
    return np.stack([np.interp(GRID, f, p) for p in phase], 1)


# A noise that rises by SLOW dB or less in a frame rises all through it. One that rises by SHARP or more waits, and
# does it in the last fifth: a burst is there in a millisecond. A straight line in dB would be heard before it.
SLOW, SHARP, SHORT = 8.0, 16.0, 5.0


def climb(rise, t, clip):
    """How far from one frame's level to the next's, at t (0 to 1) of the way. `clip` is numpy's or torch's."""
    haste = 1 + (SHORT - 1) * clip((rise - SLOW) / (SHARP - SLOW), 0, 1)
    return clip(1 - (1 - t) * haste, 0, 1)


def band_gains(hz):
    """(BANDS, len(hz)): each band's filter. Their squares sum to one between LOW and HIGH."""
    x = (erb(hz) - ERB_LOW) / (ERB_HIGH - ERB_LOW) * BANDS
    soft = 0.15                                            # half a crossover's width, in bands
    b = np.arange(BANDS)[:, None]
    up = np.clip((x - b + soft) / (2 * soft), 0, 1)
    down = np.clip((b + 1 - x + soft) / (2 * soft), 0, 1)
    return np.sin(np.pi / 2 * up) * np.sin(np.pi / 2 * down)
