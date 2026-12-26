"""A recording to frames: the other half of render.py.

The harmonics are measured on the voice's own phase, so a vibrato does not smear them, and the envelope is the
smooth curve through them: it is never read off a plain spectrum, whose dips between harmonics are not the
voice's. What the harmonics leave is the noise, in bands. A harmonic's measure lets in the noise beside it, so
that share is worked out and given back to the noise.
"""
from functools import lru_cache

import numpy as np

from . import pitch
from .grid import (BANDS, BINS, CENTRES, EDGES, FLOOR, GRID, HIGH, HOP, LAG, PULSE, RATE, WIDTHS, band_gains, climb,
                   phase_matrix, place, read)
from .pitch import runs
from .render import render

PERIODS = 4          # a harmonic's window, in periods of the voice
SHORTEST = 0.0125    # s: and no shorter, or the frames would miss what lies between them


def phase_at_samples(f0, count, rate):
    """The voice's phase in cycles at every sample."""
    t = np.arange(count) / rate / HOP
    j = np.minimum(t.astype(int), len(f0) - 1)
    after = np.append(f0[1:], f0[-1])
    begin = np.concatenate([[0], np.cumsum((f0 + after) / 2 * HOP)[:-1]])
    w = t - j
    return begin[j] + (f0[j] * w + (after[j] - f0[j]) * w * w / 2) * HOP


def harmonics(x, rate, f0, voiced, cycles, most=None):
    """(sizes: frames x harmonics, complex; how much noise each frame's window lets in)."""
    top = min(HIGH, 0.47 * rate)
    count = int(top / f0[voiced].min()) if voiced.any() else 1
    count = min(count, most or count)
    out = np.zeros((len(f0), count), complex)
    lets = np.zeros(len(f0))
    for j in np.flatnonzero(voiced):
        long = int(max(PERIODS / f0[j], SHORTEST) * rate)
        a = int(round(j * HOP * rate)) - long // 2
        w = 0.5 - 0.5 * np.cos(2 * np.pi * (np.arange(long) + 0.5) / long)
        lo, hi = max(a, 0), min(a + long, len(x))
        w = w[lo - a:hi - a]
        n = min(count, int(top / f0[j]))
        # powers of the first harmonic's turn, one after the other
        turn = np.exp(-2j * np.pi * (cycles[lo:hi] % 1))
        step = np.cumprod(np.broadcast_to(turn, (n, hi - lo)), 0)
        out[j, :n] = step @ (w * x[lo:hi]) * 2 / w.sum()
        lets[j] = np.sum(w * w) / w.sum() ** 2
    return out, lets


def refine(f0, voiced, sizes, most):
    """f0 put right by the harmonics' own phases: off by d Hz, the kth drifts k d cycles a second."""
    k = np.arange(1, min(most, sizes.shape[1]) + 1)
    h = sizes[:, :len(k)]
    turn = h[2:] * np.conj(h[:-2])
    weight = np.abs(turn)
    drift = np.sum(weight * np.angle(turn) / k, 1) / (2 * np.pi * 2 * HOP * np.maximum(weight.sum(1), 1e-20))
    inside = voiced[2:] & voiced[:-2] & voiced[1:-1]
    d = np.zeros(len(f0))
    d[1:-1] = np.where(inside, drift, 0)
    near = np.convolve(voiced, np.ones(5), 'same')
    d = np.convolve(d, np.ones(5), 'same') / np.maximum(near, 1)
    f0 = np.where(voiced, f0 + np.clip(d, -0.04 * f0, 0.04 * f0), f0)
    return pitch.between(f0, voiced)


def voice_part(sizes, f0, cycles, rate):
    """The harmonics as sound, with their own phases."""
    out = np.zeros(len(cycles))
    hop = HOP * rate
    k = np.arange(1, sizes.shape[1] + 1)
    for j in range(len(f0)):
        lo, hi = int(np.ceil(j * hop)), min(int(np.ceil((j + 1) * hop)), len(out))
        a, b = sizes[j], sizes[min(j + 1, len(f0) - 1)]
        on = np.flatnonzero((a != 0) | (b != 0))
        if not len(on) or hi <= lo:
            continue
        a = np.where(a[on] == 0, 1e-9 * b[on], a[on])      # a harmonic that begins keeps the phase it will have
        b = np.where(b[on] == 0, 1e-9 * a, b[on])
        w = np.arange(lo, hi) / hop - j
        turn = np.exp(2j * np.pi * k[on, None] * (cycles[lo:hi] % 1))
        out[lo:hi] = np.sum(((a[:, None] * (1 - w) + b[:, None] * w) * turn).real, 0)
    return out


def over(x, rate, hz=2000.0):
    """x with its lows taken off: a burst is clearest where the voice is weakest."""
    f = np.fft.rfftfreq(len(x), 1 / rate)
    r = (f / hz) ** 3
    return np.fft.irfft(np.fft.rfft(x) * r / np.sqrt(1 + r * r), len(x))


def rises(x, rate, ago=20):
    """(dB, one each half millisecond: the next 3 ms against the last `ago` half milliseconds; the powers)."""
    block = max(1, int(0.0005 * rate))
    e = np.add.reduceat(x * x, np.arange(0, len(x) - len(x) % block, block)) / block + 1e-12
    s = np.concatenate([[0], np.cumsum(e)])
    i = np.arange(ago, len(e) - 6)
    out = np.zeros(len(e))
    if len(i):
        after, before = (s[i + 6] - s[i]) / 6, (s[i - 1] - s[i - ago]) / (ago - 1)
        loud = np.convolve(e, np.ones(40) / 40, 'same').max() * 1e-5
        out[i] = np.where(after > loud, 10 * np.log10(after / before), 0)
    return out, e


def attacks(x, rate, voiced=None, rest=None):
    """Where sound breaks out at once: the bursts. In samples.

    Under a voice (a B or a D has one) a burst is looked for in what the harmonics leave, over 2 kHz, and against
    20 ms, for the voice's own pulses are sudden too."""
    rise, e = rises(x, rate)
    # some are only heard high up, over a hum
    high, e2 = rises(over(x, rate), rate)
    rise, e = np.maximum(rise, high), np.where(high > rise, e2, e)
    if voiced is not None:
        frame = np.minimum(np.round(np.arange(len(rise)) * 0.0005 / HOP).astype(int), len(voiced) - 1)
        under = voiced[frame] | voiced[np.maximum(frame - 1, 0)]
        beneath, e2 = rises(over(rest, rate), rate, 40)
        rise = np.where(under, beneath, rise)
        e = np.where(under, e2, e)
    block = max(1, int(0.0005 * rate))
    found = []
    while len(rise) and rise.max() > 10:
        at = int(rise.argmax())
        # the rise is widest a little before the burst: the burst is where the sound itself is first strong
        near = e[at - 2:at + 8]
        found.append((at - 2 + int(np.argmax(near > 0.1 * near.max()))) * block)
        rise[max(0, at - 30):at + 30] = 0
    return sorted(found)


def noise_powers(rest, rate, f0, voiced, sudden):
    """(frames, BANDS): the power of what is left, in each band.

    The sound is cut at each burst, and where the voice starts and stops, and the pieces are measured apart. A burst
    is then wholly in the frame it begins in and not at all in the frame before, and a hiss does not reach into the
    vowel beside it."""
    frames = len(f0)
    out = np.full((frames, BANDS), 1e-12)
    edges = [int((j - 0.5) * HOP * rate) for run in runs(voiced) for j in run if 0 < j < frames]
    # a burst just by the voice's edge is cut once
    edges = [e for e in edges if all(abs(e - s) > 0.006 * rate for s in sudden)]
    ends = [0, *sorted([*sudden, *edges]), len(rest)]
    for a, b in zip(ends, ends[1:]):
        first = 0 if a == 0 else int(round(a / rate / HOP))
        last = frames if b == len(rest) else int(round(b / rate / HOP))
        if last <= first:
            continue
        pad = int(0.05 * rate)
        piece = np.concatenate([np.zeros(pad), rest[a:b], np.zeros(pad)])
        n = len(piece) + len(piece) % 2
        gains = band_gains(np.fft.rfftfreq(n, 1 / rate))
        power = np.fft.irfft(np.fft.rfft(piece, n) * gains, n)[:, pad:pad + b - a] ** 2
        for q in range(BANDS):
            if EDGES[q + 1] > 0.5 * rate:
                continue
            least = max(0.010, 1.5 / WIDTHS[q])
            for j in range(first, last):
                long = max(least, 2 / f0[j]) if voiced[j] else least
                half = int(long * rate / 2)
                c = int(round(j * HOP * rate)) - a
                lo, hi = max(c - half, 0), min(c + half, b - a)
                if hi - lo < 8:
                    continue
                w = 0.5 + 0.5 * np.cos(np.pi * (np.arange(lo, hi) - c) / half)
                if w.sum() > 0.02 * half:
                    out[j, q] = (w @ power[q, lo:hi]) / w.sum()
        if a in sudden and first and first + 1 < last:
            end = int(round((first + 1) * HOP * rate)) - a
            out[first] = opening(power[:, :end].sum(1) / (HOP * rate), out[first - 1], out[first + 1])
    return out


def ramp(p, q):
    """The mean power of a frame that goes from p to q as render does it."""
    t = (np.arange(48) + 0.5) / 48
    rise = 10 * np.log10(q / p)[:, None]
    return np.mean(p[:, None] * 10 ** (rise * climb(rise, t, np.clip) / 10), 1)


def opening(energy, before, after):
    """A burst's first frame: the power that, rendered between its neighbours, gives the burst its energy."""
    low, high = np.full(BANDS, -60.0), np.full(BANDS, 10.0)
    low = np.maximum(low, np.log(after) - 2)
    for _ in range(40):
        mid = (low + high) / 2
        less = ramp(before, np.exp(mid)) + ramp(np.exp(mid), after) < energy
        low, high = np.where(less, mid, low), np.where(less, high, mid)
    return np.exp(mid)


@lru_cache(None)
def share_table():
    """How much of a white noise the harmonics leave behind, by pitch. Measured, once a run."""
    rate, frames = 24000, 300
    x = np.random.default_rng(5).standard_normal(int(frames * HOP * rate))
    pitches = np.array([70, 100, 150, 220, 300, 420, 600, 900.0])
    shares = []
    for hz in pitches:
        f0, on = np.full(frames, hz), np.ones(frames, bool)
        cycles = phase_at_samples(f0, len(x), rate)
        left = x - voice_part(harmonics(x, rate, f0, on, cycles)[0], f0, cycles, rate)
        spec = np.abs(np.fft.rfft(left)) ** 2
        f = np.fft.rfftfreq(len(x), 1 / rate)
        inside = (f > 1000) & (f < 10000)
        shares.append(spec[inside].sum() / (np.abs(np.fft.rfft(x)) ** 2)[inside].sum())
    return np.log(pitches), np.array(shares)


def without_noise(sizes, lets, f0, powers, rate):
    """The harmonics' powers, less the noise their windows let in."""
    hz = f0[:, None] * np.arange(1, sizes.shape[1] + 1)
    band = np.clip(np.searchsorted(EDGES, hz) - 1, 0, BANDS - 1)
    density = np.take_along_axis(powers / WIDTHS, band, 1) * rate / 2
    p = np.abs(sizes) ** 2
    return np.maximum(p - 4 * density * lets[:, None], 0.1 * p)


def envelope(power, f0, voiced, rate):
    """(frames, BINS) in dB: the smoothest curve whose reading at k x f0 is the harmonic's size.

    Where harmonics lie closer than the grid's points, their powers are averaged first. Under the first harmonic and
    over the last nothing was heard, and the nearest level is held. Over the top of a narrow recording it is 60 dB
    less. An unvoiced frame's envelope is drawn between its neighbours', so that the voice starts with the shape it
    will have."""
    bend = np.diff(np.eye(BINS), 2, axis=0)
    slope = np.diff(np.eye(BINS), axis=0)
    bent = 0.01 * bend.T @ bend
    steps = np.arange(BINS - 1)
    env = np.zeros((len(f0), BINS))
    top = min(HIGH, 0.47 * rate)
    for j in np.flatnonzero(voiced):
        n = min(power.shape[1], int(top / f0[j]))
        at = place(f0[j] * np.arange(1, n + 1))
        near = np.clip(1 - np.abs(at[:, None] - at), 0, 1)
        level = 10 * np.log10(near @ power[j, :n] / near.sum(1) + 1e-12)
        i = np.minimum(at.astype(int), BINS - 2)
        a = np.zeros((n, BINS))
        a[np.arange(n), i], a[np.arange(n), i + 1] = 1 - (at - i), at - i
        flat = np.where((steps < i[0]) | (steps > i[-1]), 10.0, 0.0005)
        env[j] = np.linalg.solve(a.T @ a + bent + (slope.T * flat) @ slope, a.T @ level)
        env[j, GRID > top] -= 60
    on = np.flatnonzero(voiced)
    if not len(on):
        return np.full_like(env, FLOOR)
    at = np.arange(len(f0))
    return np.maximum(np.stack([np.interp(at, on, env[on, b]) for b in range(BINS)], 1), FLOOR)


def analyse(x, rate, low=65.0, high=1100.0):
    """Frames {env, noise, voiced, hop} and f0. A recording at 16 kHz has nothing over 7.5 kHz: see widen."""
    x = np.asarray(x, float)
    x = x - x.mean()
    frames = int(np.ceil(len(x) / rate / HOP))
    f0, voiced = pitch.track(x, rate, frames, low, high)
    for most in (8, 24, 24):
        cycles = phase_at_samples(f0, len(x), rate)
        sizes, _ = harmonics(x, rate, f0, voiced, cycles, most)
        f0 = refine(f0, voiced, sizes, most)
    cycles = phase_at_samples(f0, len(x), rate)
    sizes, lets = harmonics(x, rate, f0, voiced, cycles)
    rest = x - voice_part(sizes, f0, cycles, rate)
    sudden = attacks(x, rate, voiced, rest)
    powers = noise_powers(rest, rate, f0, voiced, sudden)
    shares = np.interp(np.log(f0), *share_table())
    bursting = np.zeros(len(f0), bool)
    for cut in sudden:
        first = int(round(cut / rate / HOP))
        bursting[first:first + 3] = True
    burst = powers.copy()
    powers = np.where(voiced[:, None] & (powers > 1e-12), powers / shares[:, None], powers)
    clean = without_noise(sizes, lets, f0, powers, rate)
    frames = {'env': envelope(clean, f0, voiced, rate), 'voiced': voiced.astype(float), 'hop': HOP}
    powers = without_movement(x, rate, frames, f0, powers)
    powers[bursting] = burst[bursting]                      # a burst under a voice is no movement of the voice's
    frames['noise'] = np.maximum(10 * np.log10(powers), FLOOR)
    pulse = pulses(x, rate, frames, f0, sizes)
    if pulse is not None:
        frames['pulse'] = pulse
    return frames, f0


def pulse_moments(sizes, frames, f0):
    """How far, in cycles, the voice's pulse stands from phase 0 at each frame.

    The copy's pulses are at phase 0, the recording's wherever they were when the tracking of its pitch began. They
    are where the harmonics' phases, less those of the envelope's own filter, all come round together."""
    count = np.minimum(sizes.shape[1], (3000 / f0).astype(int) + 1)
    k = np.arange(1, count.max() + 1)
    own = read(frames['env'] @ phase_matrix().T, f0[:, None] * k)
    left = np.where(k <= count[:, None], sizes[:, :len(k)] * np.exp(-1j * own), 0)
    turns = np.arange(64) / 64
    fits = (left / (np.abs(left) + 1e-9) ** 0.5 @ np.exp(-2j * np.pi * k[:, None] * turns)).real
    return turns[fits.argmax(1)]


def pulses(x, rate, frames, f0, sizes):
    """(depth, lag) of the breath's swelling, once a period, in each band; None if too little is held to say.

    A breath that comes in the voice's own pulses is heard as part of the voice. One that does not is heard beside
    it, as someone whispering along. How deep it swells and when is each singer's own.

    When: the mean over the whole recording. How deep: the middle of what is measured moment by moment, for when
    moves with the vowel. Part of what does not repeat is the voice moving, so the depth is that with which our copy
    measures the same as the recording."""
    voiced = frames['voiced'] > 0.5
    held = np.convolve(voiced, np.ones(13), 'same') > 12.5
    if held.sum() < 100:
        return None
    near = np.minimum(np.round(np.arange(len(x)) / rate / HOP).astype(int), len(held) - 1)
    at = np.flatnonzero(held[near])[::max(1, int(0.004 * rate))]
    cycles = phase_at_samples(f0, len(x), rate) + 0.5
    window = int(0.06 * rate)

    def swelling(y, beat):
        """(BANDS, moments), complex: how far the power goes up and down with the beat."""
        out = np.full((BANDS, len(at)), np.nan, complex)
        for q, p in enumerate(one_band_powers(unlike(y, rate, f0), rate)):
            if p is not None:
                p = p + 1e-15
                out[q] = (mean_over(p * beat.real, window) + 1j * mean_over(p * beat.imag, window))[at]
                out[q] *= 2 / mean_over(p, window)[at]
        return out
    own = swelling(x, np.exp(-2j * np.pi * (cycles + pulse_moments(sizes, frames, f0)[near])))
    mean = own.mean(1)
    lag = np.where(np.abs(mean) > 0.1, -np.angle(mean), LAG)
    depths = np.array([0.0, 0.3, 0.6, 0.95])
    beat = np.exp(-2j * np.pi * cycles)
    ours = np.array([np.median(np.abs(swelling(at_rate(render({**frames, 'pulse': (np.full(BANDS, d), lag)}, f0),
                                                       rate, len(x)), beat)), 1) for d in depths])
    asked = np.median(np.abs(own), 1)
    depth = np.array([np.interp(m, np.maximum.accumulate(o), depths) for m, o in zip(asked, ours.T)])
    depth = np.where(np.isfinite(depth), depth, PULSE)
    depth = np.convolve(np.pad(depth, 1, 'edge'), [0.25, 0.5, 0.25], 'valid')
    return np.array([depth * np.clip((CENTRES - 1000) / 1000, 0, 1), lag])


def one_band_powers(x, rate):
    """Each band's power at each sample, one band at a time; None for a band the recording does not reach."""
    n = len(x) + len(x) % 2
    spec = np.fft.rfft(x, n)
    for q, gain in enumerate(band_gains(np.fft.rfftfreq(n, 1 / rate))):
        yield None if EDGES[q + 1] > 0.47 * rate else np.fft.irfft(spec * gain, n)[:len(x)] ** 2


def mean_over(p, count):
    s = np.cumsum(np.pad(p, (count // 2 + 1, count // 2)))
    return (s[count:] - s[:-count])[:len(p)] / count


def unlike(x, rate, f0, longer=0.0):
    """What of x is not the same half a period either side: nothing for a voice that holds still, and twice the
    power of any noise. The period may be taken a little `longer`, by a share of itself."""
    # read between the samples of a sound four times as fast, or the reading itself would be a noise
    finer = 4
    spec = np.fft.rfft(x)
    n = len(x) * finer
    wide = np.fft.irfft(np.append(spec, np.zeros(n // 2 + 1 - len(spec))), n) * finer
    at = np.arange(len(x))
    half = rate / np.interp(at / rate / HOP, np.arange(len(f0)), f0) / 2 * (1 + longer)
    read = lambda t: np.interp(t * finer, np.arange(n), wide)
    return read(at + half) - read(at - half)


WAVER = np.linspace(-0.02, 0.02, 7)


def moving_means(x, rate, f0, voiced):
    """(frames, BANDS): the power of x in each band, over two periods or 12 ms."""
    n = len(x) + int(0.05 * rate)
    n += n % 2
    power = np.fft.irfft(np.fft.rfft(x, n) * band_gains(np.fft.rfftfreq(n, 1 / rate)), n)[:, :len(x)] ** 2
    out = np.full((len(f0), BANDS), 1e-12)
    for j in np.flatnonzero(voiced):
        half = int(max(0.012, 2 / f0[j]) * rate / 2)
        c = int(round(j * HOP * rate))
        lo, hi = max(c - half, 0), min(c + half, len(x))
        w = 0.5 + 0.5 * np.cos(np.pi * (np.arange(lo, hi) - c) / half)
        out[j] = power[:, lo:hi] @ w / max(w.sum(), 1e-9) + 1e-12
    return out


def without_movement(x, rate, frames, f0, powers):
    """The noise of voiced frames, less what is not noise.

    What the harmonics leave holds breath, and also the voice's own movement: it grows, fades and turns within a
    window. Made again as breath, that is a voice with grit on it, most of all where a vowel starts or stops. So the
    voice is rendered with no noise at all, and only what the recording has over that, from one period to the next,
    is called noise."""
    voiced = frames['voiced'] > 0.5
    if not voiced.any():
        return powers
    bare = render({**frames, 'noise': np.full_like(powers, FLOOR)}, f0)
    bare = at_rate(bare, rate, len(x))
    # no two periods are quite as long, and a period a hundredth out is, at 3 kHz, a third of a turn out: the voice
    # wavers, it does not hiss. So the period that repeats best is taken, moment by moment
    least = lambda y: np.min([moving_means(unlike(y, rate, f0, w), rate, f0, voiced) for w in WAVER], 0)
    own, voices = least(x), least(bare)
    # a noise in a band narrower than the pitch is not doubled by the taking away: near a harmonic it all but goes
    turns = 2 * np.pi * EDGES / f0[:, None]
    doubled = 1 - np.diff(np.sin(turns)) / np.diff(turns)
    left = np.maximum((own - voices) / 2 / np.maximum(doubled, 0.3), 0.03 * powers)
    return np.where(voiced[:, None], np.minimum(left, powers), powers)


def at_rate(x, rate, count):
    """48 kHz sound at another rate, `count` samples of it."""
    from math import gcd
    from scipy.signal import resample_poly
    g = gcd(rate, RATE)
    y = resample_poly(x, rate // g, RATE // g)
    return np.pad(y, (0, max(0, count - len(y))))[:count]


def widen(frames, rate):
    """Frames of a narrow recording, their air made up: over 0.45 x rate the noise goes on as strong for its
    width as the last band heard, and the envelope falls 12 dB an octave. Nothing measured says so."""
    out = {k: np.array(v) for k, v in frames.items()}
    top = 0.45 * rate
    last = int(np.searchsorted(GRID, top)) - 1
    if last < BINS - 1:
        fall = 12 * np.log2(GRID[last + 1:] / GRID[last])
        out['env'][:, last + 1:] = out['env'][:, last:last + 1] - fall
    end = int(np.searchsorted(EDGES[1:], top, 'right')) - 1
    if end < BANDS - 1:
        more = 10 * np.log10(WIDTHS[end + 1:] / WIDTHS[end])
        out['noise'][:, end + 1:] = out['noise'][:, end:end + 1] + more
    return out
