"""The trackers against sounds whose answers are known.   python -I tools/sing/phrasing/test_hear.py"""
import sys
import unittest
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from phrasing import hear  # noqa: E402

RATE = hear.RATE


def voice(midi, loud=None, seed=3):
    """A buzz with two resonances on a pitch curve (semitones, one a frame), `loud` in dB (-200 for silence)."""
    n = int(len(midi) * hear.HOP * RATE)
    at = np.arange(n) / RATE / hear.HOP
    hz = 440 * 2 ** ((np.interp(at, np.arange(len(midi)), midi) - 69) / 12)
    phase = 2 * np.pi * np.cumsum(hz) / RATE
    x = np.zeros(n)
    for k in range(1, 30):
        f = k * hz
        size = 0.3 / k + 1 / (1 + ((f - 600) / 120) ** 2) + 0.5 / (1 + ((f - 1500) / 200) ** 2)
        x += np.where(f < 0.45 * RATE, size, 0) * np.sin(k * phase + k)
    if loud is not None:
        x *= 10 ** (np.interp(at, np.arange(len(loud)), loud) / 20)
    return 0.1 * x + 1e-4 * np.random.default_rng(seed).standard_normal(n)


def flat(midi, seconds):
    return np.full(round(seconds / hear.HOP), float(midi))


class Hears(unittest.TestCase):
    def test_vibrato(self):
        for rate, depth, begins in ((5.0, 0.35, 0.4), (6.2, 0.8, 0.2), (5.5, 0.2, 0.8)):
            t = np.arange(400) * hear.HOP
            on = t > begins
            p = 62 + depth * np.where(on, np.sin(2 * np.pi * rate * (t - begins)), 0)
            v = hear.vibrato(hear.tracks(voice(p))['pitch'], 0, 400)
            self.assertAlmostEqual(v['rate'], rate, delta=0.15)
            self.assertAlmostEqual(np.median([d for _, d, _ in v['turns']]), depth, delta=0.08 * depth + 0.02)
            self.assertAlmostEqual(v['first'], begins + 0.25 / rate, delta=0.1)

    def test_no_vibrato(self):
        r = np.random.default_rng(1)
        for seed in range(5):
            walk = np.convolve(r.standard_normal(600), np.hanning(80) / 9, 'valid')[:400] * 0.1
            self.assertIsNone(hear.vibrato(hear.tracks(voice(62 + walk))['pitch'], 0, len(walk)))

    def test_slides(self):
        for size, long in ((2, 0.06), (5, 0.12), (-7, 0.25), (3, 0.03)):
            way = np.clip((np.arange(300) - 150) * hear.HOP / long + 0.5, 0, 1)
            t = hear.tracks(voice(60 + size * (1 - np.cos(np.pi * way)) / 2))
            some = hear.notes(t)
            self.assertEqual(len(some), 2, (size, long, some))
            s = hear.slide(t, *some)
            self.assertAlmostEqual(s['size'], size, delta=0.1)
            # a half cosine goes from a tenth to nine tenths in 0.59 of its length
            self.assertAlmostEqual(s['long'], max(0.74 * long, 0.03), delta=0.02)
            self.assertAlmostEqual(s['middle'], 150, delta=3)

    def test_notes_with_vibrato_are_one(self):
        t = np.arange(600) * hear.HOP
        p = np.where(t < 1.5, 60, 62) + 0.9 * np.sin(2 * np.pi * 5.5 * t)
        some = hear.notes(hear.tracks(voice(p)))
        self.assertEqual(len(some), 2)
        self.assertAlmostEqual(some[0]['midi'], 60, delta=0.15)
        self.assertAlmostEqual(some[1]['midi'], 62, delta=0.15)

    def test_same_pitch_twice(self):
        loud = np.zeros(300)
        loud[148:156] = -14
        some = hear.notes(hear.tracks(voice(flat(60, 1.5), loud)))
        self.assertEqual(len(some), 2)
        self.assertAlmostEqual(some[1]['a'], 152, delta=5)

    def test_scoop(self):
        p = flat(60, 1.5)
        p[60:] = 60 - 2 * np.exp(-np.arange(240) * hear.HOP / 0.05)
        loud = np.where(np.arange(300) < 60, -200.0, 0)
        t = hear.tracks(voice(p, loud))
        s = hear.scoop(t, hear.notes(t)[0])
        self.assertAlmostEqual(s['under'], -1.4, delta=0.6)
        self.assertAlmostEqual(s['long'], 0.13, delta=0.05)

    def test_breath_and_not_an_s(self):
        r = np.random.default_rng(2)
        for low, high, is_breath in ((900, 4000, True), (5500, 10000, False)):
            loud = np.zeros(400)
            loud[150:280] = -200
            x = voice(flat(60, 2), loud)
            a, b = round(1.0 * RATE), round(1.3 * RATE)
            noise = sosfilt(butter(3, [low, high], 'bandpass', fs=RATE, output='sos'), r.standard_normal(b - a))
            x[a:b] += 0.02 * noise * np.hanning(b - a)
            t = hear.tracks(x)
            got = hear.breaths(t, hear.notes(t))
            self.assertEqual(len(got), int(is_breath))
            if got:
                self.assertAlmostEqual((got[0]['a'] + got[0]['b']) / 2 * hear.HOP, 1.15, delta=0.03)
                self.assertAlmostEqual((got[0]['b'] - got[0]['a']) * hear.HOP, 0.28, delta=0.06)

    def test_vowel_onsets(self):
        loud = np.zeros(600)
        for at in (100, 220, 340, 460):
            loud[at - 16:at] = -30
            loud[at:at + 6] = np.linspace(-30, 0, 6)
        t = hear.tracks(voice(flat(57, 3), loud))
        got = [j for j, _ in hear.vowel_onsets(t)]
        for at in (100, 220, 340, 460):
            self.assertLess(min(abs(j - at - 4) for j in got), 4, got)


if __name__ == '__main__':
    unittest.main()
