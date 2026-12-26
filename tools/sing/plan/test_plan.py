"""The plan's rules, one by one.   python -I tools/sing/plan/test_plan.py"""
import json
import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from plan import plan  # noqa: E402
from plan.life import FURTHEST  # noqa: E402
from plan.pitch import hertz  # noqa: E402
from plan.plan import GLIDES, LENGTHS, LEAD, midi  # noqa: E402

PHRASES = Path(__file__).resolve().parents[1] / 'phrases'


def line(*notes, each=0.5, **more):
    """Notes of one length, end to end: (name, text). Exact, unless a singer's `life` is asked for."""
    more = {'life': False, **more}
    return plan([{'midi': n, 'start': i * each, 'dur': each, 'text': t} for i, (n, t) in enumerate(notes)], **more)


def names(made):
    return [p['ph'] for p in made['phones']]


def cents(made, when, name):
    """How far the pitch is from a note at a moment (at the next frame)."""
    j = int(np.ceil(when / made['hop'] - 1e-6))
    return 1200 * np.log2(made['f0'][j] / hertz(midi(name)))


class Timing(unittest.TestCase):
    def check(self, made):
        """What must hold of every plan."""
        phones = made['phones']
        for a, b in zip(phones, phones[1:]):
            self.assertAlmostEqual(a['t1'], b['t0'], 4)
        self.assertEqual(phones[0]['t0'], 0)
        self.assertGreaterEqual(len(made['f0']) * made['hop'], phones[-1]['t1'])
        first = {}
        for p in phones:
            self.assertGreater(p['t1'] - p['t0'], 0.02)
            if p['part'] == 'nucleus':
                first.setdefault(p['note'], p['t0'])
        for note, start in first.items():
            self.assertLess(abs(start - made['beats'][note]), FURTHEST + 1e-4)

    def test_every_phrase_keeps_the_rules(self):
        for path in sorted(PHRASES.glob('*.plan.json')):
            with self.subTest(path.name):
                self.check(json.loads(path.read_text()))

    def test_a_vowel_begins_on_its_beat_and_its_consonants_before(self):
        made = line(('C4', 'stream'), ('D4', 'street'))
        self.check(made)
        self.assertEqual(names(made), 'PAU S T R IY M S T R IY T PAU'.split())
        self.assertAlmostEqual(made['beats'][1] - made['beats'][0], 0.5, 4)

    def test_the_last_consonant_of_a_line_is_drawn_out(self):
        made = line(('C4', 'tom'), ('C4', 'tom'), each=0.8)
        first, last = [p['t1'] - p['t0'] for p in made['phones'] if p['ph'] == 'M']
        self.assertGreater(last, 0.12)
        self.assertGreater(last, 1.4 * first)
        self.assertAlmostEqual(made['phones'][-1]['t0'], made['beats'][1] + 0.8, 3)

    def test_a_closing_consonant_ends_with_its_note_before_a_rest(self):
        note = {'midi': 60, 'dur': 0.5}
        made = plan([{**note, 'start': 0, 'text': 'boat'}, {**note, 'start': 1, 'text': 'row'}])
        t = [p for p in made['phones'] if p['ph'] == 'T'][0]
        self.assertAlmostEqual(t['t1'], made['beats'][0] + 0.5, 4)

    def test_a_crowd_of_consonants_is_squeezed_but_not_to_nothing(self):
        made = line(('C4', 'sparks'), ('C4', 'stretched'), ('C4', 'twelfth'), ('C4', 'strings'), each=0.45)
        self.check(made)
        for p in made['phones']:
            if p['part'] in ('onset', 'coda'):
                self.assertGreaterEqual(p['t1'] - p['t0'], LENGTHS[p['ph']][p['part']]['least'] - 1e-4)
        self.assertEqual(made['crowded'], [])

    def test_what_cannot_fit_is_said(self):
        self.assertTrue(line(('C4', 'strengths'), ('C4', 'strengths'), each=0.25)['crowded'])

    def test_a_consonant_on_both_sides_is_made_once(self):
        self.assertEqual(names(line(('C4', 'bus'), ('C4', 'stop'))), 'PAU B AH S T AA P PAU'.split())

    def test_a_vowel_held_over_notes_is_one_phone(self):
        made = line(('C4', 'boat'), ('D4', '-'), ('E4', '-'))
        self.assertEqual(names(made), 'PAU B OW T PAU'.split())
        self.assertAlmostEqual(made['phones'][3]['t1'], made['beats'][0] + 1.5, 4)
        self.assertEqual(len(made['beats']), 3)

    def test_a_vowel_sung_again_is_let_go_first(self):
        self.assertEqual(names(line(('C4', 'ah'), ('C4', 'ah'))), 'PAU AA PAU AA PAU'.split())

    def test_a_diphthong_turns_at_its_end(self):
        long = line(('C4', 'high'), each=3)['phones'][2]
        self.assertAlmostEqual(long['t1'] - long['glide'], GLIDES['AY'], 4)
        short = line(('C4', 'high'), each=0.15)['phones'][2]
        self.assertAlmostEqual(short['glide'], (short['t0'] + short['t1']) / 2, 4)


class Pitch(unittest.TestCase):
    def test_the_note_is_there_when_the_vowel_begins(self):
        for texts in (('row', 'mer-'), ('the', 'angels'), ('pack', 'sky')):
            made = line(('C4', texts[0]), ('C5', texts[1]))
            with self.subTest(texts):
                self.assertLess(abs(cents(made, made['beats'][1], 'C5')), 0.1)
                self.assertLess(abs(cents(made, made['beats'][1] - 0.06, 'C4')), 0.1)

    def test_a_change_under_a_vowel_is_quick_and_does_not_overshoot(self):
        for to, least, most in (('D4', 0.024, 0.036), ('G4', 0.035, 0.05), ('C5', 0.05, 0.056)):
            made = line(('C4', 'ah'), (to, '-'))
            f = 12 * np.log2(np.array(made['f0']) / hertz(60))
            self.assertGreaterEqual(f.min(), -1e-3)
            self.assertLessEqual(f.max(), midi(to) - 60 + 1e-3)
            self.assertTrue(np.all(np.diff(f) >= -1e-3))
            moving = np.flatnonzero((f > 1e-3) & (f < f.max() - 1e-3))
            long = (len(moving) + 1) * made['hop']
            self.assertGreaterEqual(long, least - 0.005)
            self.assertLessEqual(long, most + 0.005)

    def test_a_held_note_is_still_unless_vibrato_is_asked_for(self):
        self.assertEqual(len(set(line(('A4', 'ah'), each=2)['f0'])), 1)
        made = line(('A4', 'ah'), each=2, vibrato={'rate': 5.5, 'depth': 40, 'delay': 0.3})
        c = 1200 * np.log2(np.array(made['f0']) / 440)
        self.assertAlmostEqual(c.max(), 40, delta=1.5)
        self.assertEqual(np.abs(c[:int((LEAD + 0.3) / 0.005)]).max(), 0)
        self.assertEqual(abs(c[-1]), 0)



class Life(unittest.TestCase):
    MERRILY = [(n, t) for n in ('C5', 'G4', 'C5') for t in ('mer-', 'ri-', 'ly')]

    def test_the_same_phrase_is_sung_the_same_and_the_same_word_is_not(self):
        made = line(*self.MERRILY, each=0.2, life=True)
        self.assertEqual(made, line(*self.MERRILY, each=0.2, life=True))
        long = [p['t1'] - p['t0'] for p in made['phones'] if p['ph'] in ('M', 'R', 'L')]
        self.assertTrue(all(abs(long[i] - long[i + 6]) > 1e-4 for i in range(3)))

    def test_a_held_note_strays_a_little(self):
        f0 = np.array(line(('A4', 'ah'), each=6, life=True)['f0'])
        spread = np.std(1200 * np.log2(f0 / 440))
        self.assertGreater(spread, 4)
        self.assertLess(spread, 12)

    def test_no_two_cycles_of_a_vibrato_are_alike(self):
        ask = {'rate': 5.5, 'depth': 50, 'delay': 0.3}
        for life, least, most in ((False, 0, 0.02), (True, 0.03, 0.12)):
            f0 = np.array(line(('A4', 'ah'), each=6, vibrato=ask, life=life)['f0'])
            c = 1200 * np.log2(f0 / 440)[200:1100]
            c = c - np.convolve(np.pad(c, 20, 'edge'), np.ones(41) / 41, 'valid')
            up = np.flatnonzero((c[:-1] < 0) & (c[1:] >= 0))
            cycles = np.diff(up + c[up] / (c[up] - c[up + 1]))
            self.assertTrue(least <= np.std(cycles) / np.mean(cycles) <= most, np.std(cycles) / np.mean(cycles))

    def test_a_breath_is_marked_in_a_rest(self):
        note = {'midi': 60, 'dur': 0.5, 'text': 'ah'}
        made = plan([{**note, 'start': 0}, {**note, 'start': 1.5}])
        (a, b), = made['breaths']
        rest = [p for p in made['phones'] if p['ph'] == 'PAU'][1]
        self.assertTrue(rest['t0'] < a < b <= rest['t1'] + 1e-6)


if __name__ == '__main__':
    unittest.main()
