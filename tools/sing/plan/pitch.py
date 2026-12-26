"""The pitch: the written one by the time a vowel begins, no gesture that was not asked for, and a little life."""
import numpy as np

from .life import DEPTH, GROWS, RATE, SLOWLY, WANDER

HOP = 0.005


def hertz(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def takes(a, b):
    """How long a move from a to b (semitones) takes: 25 ms for a step, 55 for an octave or more."""
    return 0.025 + 0.030 * min(1.0, abs(b - a) / 12)


def curve(count, marks, waves=(), chance=None):
    """f0 in Hz at each of `count` frames.

    marks: [(when, midi, how)] in order. how 'by': there by `when`. 'about': half way there at `when`, for a
    change under a held vowel. 'at': at once, for a change in silence. A move never starts before the last ended.
    waves: [(start, end, {rate, depth, delay})] of vibrato, depth in cents each way, delay in seconds.
    chance: a life.Chance, for a pitch that strays and a vibrato that is not a machine's; or None."""
    t = np.arange(count) * HOP
    pitch = np.full(count, float(marks[0][1]))
    free, now = 0.0, marks[0][1]
    for when, midi, how in marks[1:]:
        if midi == now:
            continue
        long = 0 if how == 'at' else takes(now, midi)
        end = when + long / 2 if how == 'about' else when
        start = max(end - long, free)
        w = np.clip((t - start) / max(end - start, 1e-9), 0, 1)
        # a hair early, so that rounding cannot leave the vowel's first frame short of its note
        w[t >= end - 1e-6] = 1
        pitch += (midi - now) * (1 - np.cos(np.pi * w)) / 2
        free, now = end, midi
    for start, end, v in waves:
        since = t - start - v.get('delay', 0.3)
        swell = np.clip(since / 0.25, 0, 1) * np.clip((end - 0.06 - t) / 0.08, 0, 1)
        rate, depth = np.full(count, v.get('rate', 5.5)), np.full(count, v.get('depth', 40) / 100)
        if chance:
            rate = rate * (1 + np.array(chance.wander(count, HOP, RATE, SLOWLY)))
            depth = depth * (1 + np.array(chance.wander(count, HOP, DEPTH, SLOWLY)))
            depth *= GROWS[0] + (1 - GROWS[0]) * np.clip(since / GROWS[1], 0, 1)
        turns = np.cumsum(np.where(since > 0, rate, 0)) * HOP
        pitch += swell * depth * np.sin(2 * np.pi * turns)
    if chance:
        for cents, forgets in WANDER:
            pitch += np.array(chance.wander(count, HOP, cents, forgets)) / 100
    return hertz(pitch)
