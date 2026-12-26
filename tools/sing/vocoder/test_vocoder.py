"""The vocoder against sounds whose truth is known.   python -I tools/sing/vocoder/test_vocoder.py"""
import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from vocoder import BANDS, HOP, RATE, analyse, render  # noqa: E402
from vocoder.analyse import widen  # noqa: E402
from vocoder.grid import CENTRES, EDGES, FLOOR, GRID, HIGH, WIDTHS, band_gains, phase_matrix, read  # noqa: E402


def mouth(hz, formants=((600, 80), (1100, 100), (2600, 160), (3400, 220))):
    """A vowel's envelope in dB: peaks on a slope of 9 dB an octave."""
    hz = np.asarray(hz, float)
    level = -20 - 9 * np.log2(np.maximum(hz, 100) / 100)
    for f, w in formants:
        level = level + 10 * np.log10(1 + 12 * w * w / ((hz - f) ** 2 + w * w))
    return level


def singer(hz=220.0, seconds=1.5, vibrato=0.0, breath=-45.0, pulse=0.6, rate=RATE, seed=3):
    """A voice made without any of the vocoder's code: (sound, f0 each frame, the noise's power a Hz).

    `breath` is the noise's power in a band 1000 Hz wide, in dB."""
    t = np.arange(int(seconds * rate)) / rate
    f0 = hz * 2 ** (vibrato / 1200 * np.sin(2 * np.pi * 5.5 * t))
    turn = 2 * np.pi * np.cumsum(f0) / rate
    x = np.zeros(len(t))
    rng = np.random.default_rng(seed)
    for k in range(1, int(HIGH / f0.min()) + 1):
        there = k * f0 < min(HIGH - 500, 0.47 * rate)
        x += there * 10 ** (mouth(k * f0) / 20) * np.cos(k * turn + rng.uniform(0, 6.28))
    density = 10 ** (breath / 10) / 1000
    x += rng.standard_normal(len(t)) * np.sqrt(density * rate / 2 * (1 + pulse * np.cos(turn)))
    return x, f0[::int(HOP * rate)], density


class Analysis(unittest.TestCase):
    def test_reads_back_the_envelope_the_noise_and_the_pitch(self):
        for hz in (90, 150, 220, 440, 700):
            for vibrato in (0, 60):
                for breath in (-60, -48):
                    x, truth, density = singer(hz, vibrato=vibrato, breath=breath)
                    frames, f0 = analyse(x, RATE)
                    mid = slice(20, -20)
                    self.assertGreater(frames['voiced'][mid].mean(), 0.95)
                    cents = 1200 * np.log2(f0[mid] / truth[mid])
                    k = f0[mid, None] * np.arange(1, int(10000 / f0.max()))
                    clear = mouth(k) > 10 * np.log10(density * hz) + 6
                    d = (read(frames['env'][mid], k) - mouth(k))[clear]
                    n = 10 * np.log10(np.mean(10 ** (frames['noise'][mid] / 10), 0) / (density * WIDTHS))
                    n = n[(CENTRES > 1000)]
                    with self.subTest(hz=hz, vibrato=vibrato, breath=breath):
                        print(f'{hz:4} Hz vib {vibrato:2} breath {breath}: {np.abs(cents).max():5.1f} cents  '
                              f'envelope {d.mean():+.2f} rms {np.sqrt(np.mean(d * d)):.2f}  '
                              f'noise {n.mean():+.2f} worst {np.abs(n).max():.2f} dB')
                        self.assertLess(np.abs(cents).max(), 25)
                        self.assertLess(abs(d.mean()), 0.7)
                        self.assertLess(np.sqrt(np.mean(d * d)), 3)
                        self.assertLess(np.abs(n).max(), 3.5)


def burst(at, rate=RATE, fall=0.004, seconds=0.4, seed=4):
    """A stop let go at `at` seconds: noise that starts at once and dies, over a room 60 dB down."""
    rng = np.random.default_rng(seed)
    t = np.arange(int(seconds * rate)) / rate - at
    x = rng.standard_normal(len(t)) * np.where(t >= 0, np.exp(-np.maximum(t, 0) / fall), 0) * 0.2
    x += rng.standard_normal(len(t)) * 0.0002
    # nothing over 11 kHz, which the frames cannot hold
    return np.fft.irfft(np.fft.rfft(x) * (np.fft.rfftfreq(len(x), 1 / rate) < HIGH), len(x))


def shape(x, at, rate=RATE):
    """Of a burst: (when a tenth of its energy is out, how long to a half, energy over 4 ms early), ms and dB."""
    e = np.cumsum(x * x) / np.sum(x * x)
    ten, half = np.searchsorted(e, 0.1), np.searchsorted(e, 0.5)
    early = e[int((at - 0.004) * rate)]
    return (ten / rate - at) * 1000, (half - ten) / rate * 1000, 10 * np.log10(early + 1e-12)


class Movement(unittest.TestCase):
    def test_a_swelling_turning_voice_is_not_given_grit(self):
        x, _, density = singer(200, seconds=1.2, vibrato=60, breath=-65)
        t = np.arange(len(x)) / RATE
        for name, gate in (('swells', 0.55 + 0.45 * np.sin(2 * np.pi * 9 * t)),
                           ('starts and stops', np.clip(np.sin(2 * np.pi * 2.5 * t) * 8, 0, 1))):
            frames, _ = analyse(x * gate, RATE)
            on = frames['voiced'] > 0.5
            true = np.interp(np.arange(len(on)) * HOP, t, gate ** 2)
            noise = 10 ** (frames['noise'][on] / 10)
            over = 10 * np.log10(noise.mean(0) / (true[on].mean() * density * WIDTHS))
            print(f'a voice that {name}: noise over the truth, dB', over.round(1))
            self.assertLess(over[CENTRES > 600].mean(), 3)

    def test_the_voice_starts_and_stops_where_it_does(self):
        x, _, _ = singer(200, seconds=1, breath=-65)
        t = np.arange(len(x)) / RATE
        hiss = np.random.default_rng(1).standard_normal(len(x)) * 0.003
        gate = np.clip((t - 0.3) / 0.004, 0, 1) * np.clip((0.7 - t) / 0.004, 0, 1)
        on = np.flatnonzero(analyse(x * gate + hiss * (1 - gate), RATE)[0]['voiced']) * HOP
        print(f'a voice from 300 to 700 ms: found from {on[0] * 1000:.0f} to {on[-1] * 1000:.0f}')
        self.assertLess(abs(on[0] - 0.3), 0.0101)
        self.assertLess(abs(on[-1] - 0.7), 0.0101)


class Edges(unittest.TestCase):
    def test_under_the_pitch_the_first_level_is_held(self):
        x, _, _ = singer(440, seconds=0.5, breath=-60)
        env = analyse(x, RATE)[0]['env'][50]
        low = env[GRID < 400]
        self.assertLess(np.abs(low - mouth(440)).max(), 4)

    def test_over_a_narrow_recording_nothing_is_sung(self):
        x, _, _ = singer(200, seconds=0.5, rate=16000, breath=-50)
        y = render(*analyse(x, 16000))[4800:19200]
        spec = np.abs(np.fft.rfft(y * np.hanning(len(y)))) ** 2
        f = np.fft.rfftfreq(len(y), 1 / RATE)
        under = 10 * np.log10(spec[(f > 6000) & (f < 7000)].sum() / spec[(f > 8500) & (f < 9500)].sum())
        self.assertGreater(under, 40)

    def test_a_narrow_recording_is_given_air_and_keeps_what_it_had(self):
        x, _, _ = singer(200, seconds=0.5, rate=16000, breath=-50)
        frames, _ = analyse(x, 16000)
        wide = widen(frames, 16000)
        self.assertEqual(frames['noise'][50, -1], FLOOR)
        self.assertGreater(wide['noise'][50, -1], -60)
        heard = EDGES[1:] < 7200
        np.testing.assert_array_equal(wide['noise'][:, heard], frames['noise'][:, heard])
        self.assertTrue(np.all(np.diff(wide['env'][50, GRID > 7300]) < 0))


class Breath(unittest.TestCase):
    def test_a_breath_in_pulses_is_heard_as_one(self):
        found = []
        for pulse in (0.0, 0.9):
            x, _, _ = singer(130, seconds=2, vibrato=30, breath=-40, pulse=pulse)
            depth, _ = analyse(x, RATE)[0]['pulse']
            found.append(np.mean(depth[10:18]))
        print(f'a steady breath reads {found[0]:.2f}, one 0.9 deep {found[1]:.2f}')
        self.assertLess(found[0], 0.3)
        self.assertGreater(found[1], 0.6)


class Bursts(unittest.TestCase):
    def test_a_burst_stays_sharp(self):
        for late in (0, 1, 2, 3, 4):
            at = 0.2 + late / 1000
            x = burst(at)
            y = render(*analyse(x, RATE))
            own, copy = shape(x, at), shape(y[:len(x)], at)
            energy = 10 * np.log10(np.sum(y * y) / np.sum(x * x))
            print(f'burst {late} ms past a frame: starts {copy[0]:+.1f} (own {own[0]:+.1f}), half out in '
                  f'{copy[1]:.1f} ms (own {own[1]:.1f}), early {copy[2]:.0f} dB, energy {energy:+.1f} dB')
            self.assertLess(abs(copy[0] - own[0]), 2.6)        # half a frame
            self.assertLess(copy[1], own[1] + 1.5)
            self.assertLess(copy[2], -20)
            self.assertLess(abs(energy), 2)


def vowel(frames=200, breath=FLOOR):
    env = np.tile(mouth(GRID), (frames, 1))
    return {'env': env, 'noise': np.full((frames, BANDS), breath), 'voiced': np.ones(frames), 'hop': HOP}


class Rendering(unittest.TestCase):
    def test_the_pitch_is_the_pitch_asked_for(self):
        for hz in (82.4, 220.0, 659.3):
            x = render(vowel(), np.full(200, hz))[4800:43200]
            f = np.fft.rfftfreq(1 << 20, 1 / RATE)
            p = np.abs(np.fft.rfft(x * np.hanning(len(x)), 1 << 20))
            near = (f > hz * 0.9) & (f < hz * 1.1)
            self.assertLess(abs(1200 * np.log2(f[near][p[near].argmax()] / hz)), 0.5)

    def test_a_leap_of_pitch_makes_no_click(self):
        """An octave in one frame: the wave goes on. A click would be loud over 11 kHz, where nothing sings."""
        f0 = np.where(np.arange(200) < 100, 150.0, 300.0)
        x = render(vowel(), f0)
        spec = np.abs(np.fft.rfft(x * np.hanning(len(x)))) ** 2
        over = spec[np.fft.rfftfreq(len(x), 1 / RATE) > 12000].sum() / spec.sum()
        self.assertLess(10 * np.log10(over), -65)

    def test_a_louder_frame_has_the_same_phase(self):
        env = mouth(GRID)[None]
        self.assertLess(np.abs((env - (env + 20)) @ phase_matrix().T).max(), 1e-6)

    def test_the_bands_are_the_strength_asked_for(self):
        frames = vowel(400)
        frames['voiced'][:] = 0
        for b in range(0, BANDS, 3):
            frames['noise'][:] = FLOOR
            frames['noise'][:, b] = -30
            x = render(frames, np.full(400, 200.0))
            self.assertLess(abs(10 * np.log10(np.mean(x * x)) + 30), 1.5)

    def test_silence_is_silent(self):
        frames = vowel(50)
        frames['voiced'][:] = 0
        self.assertLess(np.abs(render(frames, np.full(50, 200.0))).max(), 1e-4)

    def test_torch_makes_the_same_sound(self):
        import torch
        from vocoder.torch_render import render_torch
        x, _, _ = singer(180, seconds=1, vibrato=80, breath=-45)
        frames, f0 = analyse(x, RATE)
        want = render(frames, f0)
        for kind, least in ((torch.float32, 60), (torch.float64, 100)):
            given = [torch.tensor(np.asarray(v)[None], dtype=kind, requires_grad=True)
                     for v in (frames['env'], frames['noise'], frames['voiced'], f0)]
            got = render_torch(*given, pulse=frames['pulse'])
            gap = got.detach().numpy()[0] - want
            under = 10 * np.log10(np.mean(want ** 2) / np.mean(gap ** 2))
            print(f'torch {kind}: the difference is {under:.0f} dB under the sound')
            self.assertGreater(under, least)
            got.pow(2).mean().backward()
            for g in given:
                self.assertTrue(torch.isfinite(g.grad).all() and g.grad.abs().sum() > 0)


if __name__ == '__main__':
    unittest.main()
