"""Join at stable centres and fit the movements to a sung plan."""

import json

import numpy as np
from scipy.ndimage import gaussian_filter1d

import vocoder
from vocoder.analyse import widen
from vocoder.grid import FLOOR, GRID, HOP, read

from choose import targets, power
from ladder.retime import give, positions, sample
from inventory import VOWELS, STOPS, LIQUIDS, spectra, distance


def stretch(x, n, centre=None):
    """Return the retimed phone and the source position at each hop."""
    frames = dict(env=x[:, :64], noise=x[:, 64:84], voiced=x[:, 84])
    free = give(frames)
    if centre is not None and n > len(x):
        # Slow only the voiced neighbourhood of the chosen vowel.
        # A quiet lead-in can be very still too.
        near = np.abs(np.arange(len(x)) - centre)
        free *= x[:, 84] * np.exp(-.5 * (near / 4) ** 2)
        if not free.any():
            free = give(frames)
    at = positions(free, n, np.arange(n))
    y = sample(frames, at)
    return np.column_stack((y['env'], y['noise'], y['voiced'])), at


def fit(voice, t, a, b, previous):
    start = a.start
    if t.ph == 'R' and a.before != previous and previous in VOWELS | {'PAU'}:
        start = max(start, a.mid - 3)
    left = voice.frames[start:a.mid]
    right = voice.frames[b.mid:b.end]
    n = t.length
    if t.glide is not None:
        split = t.glide - t.start
        onset, _ = stretch(voice.frames[a.start:a.mid+1], split, len(left))
        glide, _ = stretch(right, n - split)
        return np.vstack((onset, glide)), split, split

    # Reserve the release and its aspiration, even in a short cluster.
    tail = b.end - b.burst if b.burst >= 0 else 0
    if tail >= n:
        return right[-tail:][:n].copy(), 0, 0
    body = np.vstack((left, right[:len(right)-tail]))
    centre = len(left) if t.ph in VOWELS else None
    x, at = stretch(body, n - tail, centre)
    cut = int(np.searchsorted(at, len(left) - .5))
    if tail:
        # Compression can skip the entire second half of the closure.
        # Keep its last quiet frame immediately before the attack.
        if cut == len(x) and len(x) > 2 and tail < len(right):
            x[-1] = right[-tail-1]
            cut -= 1
        x = np.vstack((x, right[-tail:]))
    return x, cut, cut


def soften(x, cut, radius):
    lo, hi = max(0, cut-radius-1), min(len(x)-1, cut+radius)
    if hi > lo + 1:
        u = np.linspace(0, 1, hi-lo+1)[:, None]
        smooth = x[lo:hi+1].copy()
        for _ in range(radius):
            smooth[1:-1] = (smooth[:-2] + 2*smooth[1:-1] + smooth[2:]) / 4
        x[lo:hi+1] += np.sin(np.pi*u) * (smooth - x[lo:hi+1])


def taper(x, length):
    fade = np.linspace(0, 1, length) if length > 1 else np.ones(1)
    level = max(x[-1, :84])
    x[-length:, :84] -= fade[:, None] * max(0, level + 65)


def percentile(ref, value):
    return round(float(np.searchsorted(ref, value) * 100 / len(ref)), 2)


def balance(x, t, typical):
    """Move the vowel body towards the speaker's usual colour.

    Follow slow changes across the two halves. Fade the correction
    at the edges, leaving the adjacent consonants and glide alone.
    """
    n = t.length if t.glide is None else t.glide - t.start
    if n < 6 or not t.hz:
        return
    body = x[:n]
    centre = gaussian_filter1d(body, min(10, n / 5), axis=0)
    shape = centre[:, :64]
    delta = typical - shape
    delta -= delta[:, :54].mean(1, keepdims=True)
    # Keep the slow variation in a long hold. Follow the local shape
    # more closely where the two halves meet in a short vowel.
    steady = np.median(delta[n//4:n-n//4], axis=0)
    follow = min(1, 32 / n)
    shift = .74 * (steady + follow * (delta - steady)).clip(-18, 18)
    # At singing pitches a narrow first formant can fall entirely
    # between harmonics. Broaden its skirts in power, keeping its peak.
    env = shape + shift
    wider = 10 * np.log10(gaussian_filter1d(10 ** (env / 10), 1.8, axis=1))
    shift += np.clip(wider - env, 0, 9) * np.clip(3 - GRID / 550, 0, 1)
    hz = np.tile(np.arange(t.hz, 7500, t.hz), (n, 1))
    tone = power(read(shape + shift, hz)) - 3
    level = np.clip((-18 if t.stress else -21) - tone, -6, 7)
    breath = power(centre[:, 64:84]) - tone - level
    # Keep the measured breath in proportion when the vowel changes
    # level. Leave a 4 dB range alone, independent of note pitch.
    air = np.clip(breath.clip(-27, -23) - breath, -10, 5)
    i = np.arange(n)
    ramp = np.minimum(i, n-1-i) / min(n/3, 10)
    weight = body[:, 84] * np.sin(np.minimum(1, ramp) * np.pi/2) ** 2
    body[:, :64] += weight[:, None] * (shift + level[:, None])
    noise = body[:, 64:84]
    noise += (weight * air)[:, None] * (noise > FLOOR)


def render(voice, plan):
    ts = targets(plan, voice.baseline)
    path = voice.choose(ts)
    frames = np.full((len(plan['f0']), 85), FLOOR, dtype='f')
    frames[:, 84] = 0
    joins = []
    for i, t in enumerate(ts):
        if t.ph == 'PAU':
            continue
        a, b = path[i-1][1], path[i][0]
        x, lo, hi = fit(voice, t, a, b, ts[i-1].ph)
        radius = 3 if t.ph in VOWELS or t.ph in LIQUIDS else 2
        if b.burst >= 0:
            radius = min(radius, len(x) - (b.end-b.burst) - hi - 1)
        radius = max(0, min(radius, lo-1, len(x)-hi-1))
        changed = a != b or len(x) != b.end - b.start
        if changed and hi - lo < 6 and radius:
            soften(x, (lo + hi) // 2, radius)
        else:
            radius = 0
        if b.burst >= 0 and a != b:
            # A cut can leave a full voiced period against a silent
            # closure. End the hum over two hops, before the release.
            closure = len(x) - (b.end - b.burst)
            for j in np.flatnonzero(np.diff(x[:max(0, closure), 84]) < -.5):
                x[j, 84] *= .35
                if j:
                    x[j-1, 84] *= .75
        if not voice.baseline and t.ph in VOWELS:
            balance(x, t, voice.vowels[t.ph])
        if t.ph == 'R' and a.before != ts[i-1].ph:
            # When a whole R replaces a fragment, bring its centre
            # down to the speaker's usual level between the two vowels.
            excess = x[:, :64].max() - voice.typical['R'].max()
            dip = np.clip(excess, 0, 5)
            x[:, :84] -= dip * np.hanning(len(x))[:, None]
        frames[t.start:t.end] = x
        m, n = a.mid, b.mid
        joins.append((t.ph, a, b, t.start+lo, t.start+hi, radius,
                      'middle', m, n))
    for i, (a, b) in enumerate(path):
        k = ts[i].end
        missing = a.src != b.src or a.end != b.start
        if 'PAU' in (a.ph, b.ph):
            # Leave silent plan time silent. Fade within the adjacent phone.
            before = b.ph == 'PAU'
            t = ts[i if before else i+1]
            length = min(t.length, 10 if t.ph in VOWELS | LIQUIDS else 3)
            if not before and t.ph in LIQUIDS:
                length = min(length, 7)
            part = frames[t.start:t.end]
            if t.ph in STOPS:
                length = 1
            else:
                taper(part if before else part[::-1], length)
            kind = 'fallback' if missing else 'silence'
            start, end = (k-length, k) if before else (k, k+length)
            if t.ph in STOPS:
                start = end = k
            joins.append((a.ph+'-'+b.ph, a, b, start, end, 0, kind,
                          a.end-1, b.start))
        elif missing:
            if a.ph in VOWELS and b.ph in STOPS:
                length = min(ts[i].length, 9)
                taper(frames[:k], length)
                # Join to the quiet closure, not the louder noise
                # left over from the source phone before it.
                release = path[i+1][0]
                closure = ts[i+1].length - (release.end - release.burst)
                size = min(3, closure)
                if size > 1:
                    stop = frames[k:k+size]
                    drop = max(0, stop[0, 64:84].max() + 68)
                    stop[:, 64:84] -= drop * np.linspace(1, 0, size)[:, None]
                start, end, radius = k-length, k, 0
            else:
                radius = min(2, ts[i].length-1, ts[i+1].length-1)
                if not voice.baseline and a.ph in STOPS:
                    # Never smooth back into a release. The next sound
                    # can start from the last frame of the stop instead.
                    radius = 0
                    part = frames[k:k+min(3, ts[i+1].length)]
                    part[:] += (frames[k-1] - part) * np.linspace(
                        .65, 0, len(part))[:, None]
                if radius:
                    soften(frames, k, radius)
                start, end = k, k
            joins.append((a.ph+'-'+b.ph, a, b, start, end, radius,
                          'fallback', a.end-1, b.start))
    frames[:, :84] = frames[:, :84].clip(FLOOR, 0)
    data = dict(env=frames[:, :64], noise=frames[:, 64:84],
                voiced=frames[:, 84], hop=HOP)
    return data, measure(voice, frames, joins)


def measure(voice, frames, joins):
    env, noise, voiced = frames[:, :64], frames[:, 64:84], frames[:, 84]
    spec = spectra(env, noise, voiced)
    jump = distance(spec[1:], spec[:-1])
    measurements = []
    for ph, a, b, lo, hi, r, kind, m, n in joins:
        raw = distance(voice.spec[m], voice.spec[n])
        region = jump[max(0, lo-r-1):hi+r]
        at = max(0, lo-r-1) + int(region.argmax()) + 1 if len(region) else lo
        peak = region.max(initial=0)
        edges = [jump[i-1] for i in (lo, hi) if 0 < i <= len(jump)]
        seam = max(edges, default=0)
        ref = voice.middle.get(ph, voice.jumps)
        measurements.append(dict(
            ph=ph, kind=kind, start=lo, end=hi, radius=r, peak_frame=at,
            left=a.src, right=b.src, left_frame=m-voice.offsets[a.src],
            right_frame=n-voice.offsets[b.src],
            left_hz=a.hz, right_hz=b.hz, raw_db=round(float(raw), 3),
            seam_db=round(float(seam), 3),
            seam_percentile=percentile(voice.jumps, seam),
            peak_db=round(float(peak), 3),
            percentile=percentile(voice.jumps, peak),
            phone_percentile=percentile(ref, peak)))
    return sorted(measurements, key=lambda j: j['start'])


def write_sound(path, sound):
    peak = max(.001, np.max(abs(sound)))
    vocoder.write_wav(path, sound * (30000 / 32767 / peak))


def save(voice, plan, stem, wide=False):
    data, joins = render(voice, plan)
    vocoder.save(stem.with_suffix('.npz'), data)
    stem.with_suffix('.joins.json').write_text(json.dumps(joins, indent=2))
    write_sound(stem.with_suffix('.wav'), vocoder.render(data, plan['f0']))
    if wide:
        sound = vocoder.render(widen(data, 16000), plan['f0'])
        write_sound(stem.with_name(stem.name + '-wide.wav'), sound)
