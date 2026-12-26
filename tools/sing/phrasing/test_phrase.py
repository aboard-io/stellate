"""What must hold however a plan is phrased.   python -I tools/sing/phrasing/test_phrase.py"""
import copy
import json
import sys
import unittest
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from phrasing.phrase import HOP, STYLES, phrase  # noqa: E402
from plan import plan  # noqa: E402
from plan.__main__ import notes_of  # noqa: E402

PLANS = {p.name[:-10]: json.loads(p.read_text()) for p in sorted((HERE.parent / 'phrases').glob('*.plan.json'))}
SONGS = {p.stem: plan(notes_of(json.loads(p.read_text()))) for p in sorted((HERE / 'songs').glob('*.json'))}
EVERY = {**PLANS, **SONGS}


def vowels(made):
    """{note: the moment its vowel begins}, for the first note of each syllable."""
    out = {}
    for p in made['phones']:
        if p['part'] == 'nucleus':
            out.setdefault(p['note'], p['t0'])
    return out


def level(made, note):
    p = next(p for p in made['phones'] if p['note'] == note and p['part'] == 'nucleus')
    return np.median(made['loud'][int(p['t0'] / HOP):int(p['t1'] / HOP)])


class Phrased(unittest.TestCase):
    def test_every_plan_stays_a_plan(self):
        for name, given in EVERY.items():
            for style in STYLES:
                for strength, seed in ((0.3, 0), (0.8, 1), (1.0, 2)):
                    with self.subTest(name, style=style, strength=strength):
                        self.check(given, phrase(given, strength, style, seed))

    def check(self, given, made):
        self.assertEqual([p['ph'] for p in made['phones'] if p['ph'] != 'PAU'],
                         [p['ph'] for p in given['phones'] if p['ph'] != 'PAU'])
        for a, b in zip(made['phones'], made['phones'][1:]):
            self.assertAlmostEqual(a['t1'], b['t0'], 4)
        self.assertEqual(made['phones'][0]['t0'], 0)
        for p in made['phones']:
            self.assertGreater(p['t1'] - p['t0'], 0.015, p)
            if 'glide' in p:
                self.assertTrue(p['t0'] < p['glide'] < p['t1'], p)
        count = len(made['f0'])
        self.assertGreaterEqual(count * HOP, made['phones'][-1]['t1'])
        self.assertEqual((len(made['loud']), len(made['airy'])), (count, count))
        self.assertEqual(len(made['breaths']), len(made['intakes']))
        rests = [p for p in made['phones'] if p['ph'] == 'PAU']
        for a, b in made['breaths']:
            self.assertTrue(any(p['t0'] - 1e-4 <= a < b <= p['t1'] + 1e-4 for p in rests))
        for note, at in vowels(made).items():
            self.assertLess(abs(at - made['beats'][note]), 0.17)
        # a held note is on its pitch, whatever plays round it
        for p in made['phones']:
            if p['part'] == 'nucleus' and p['t1'] - p['t0'] > 0.5 and p['note'] + 1 in vowels(made):
                inside = made['f0'][int((p['t0'] + 0.15) / HOP):int(p['t1'] / HOP)]
                off = 69 + 12 * np.log2(np.median(inside) / 440) - made['notes'][p['note']]
                self.assertLess(abs(off), 0.45, p)

    def test_the_plan_given_is_not_changed(self):
        before = copy.deepcopy(PLANS['row'])
        phrase(PLANS['row'], 1.0)
        self.assertEqual(before, PLANS['row'])

    def test_a_seed_is_a_performance(self):
        one = phrase(PLANS['row'], 0.7)
        self.assertEqual(one, phrase(PLANS['row'], 0.7))
        self.assertNotEqual(one['f0'], phrase(PLANS['row'], 0.7, seed=1)['f0'])

    def test_no_strength_is_the_plan(self):
        made = phrase(PLANS['row'], 0)
        self.assertEqual((made['phones'], made['f0']), (PLANS['row']['phones'], PLANS['row']['f0']))
        self.assertEqual(set(made['loud']), {0.0})

    def test_four_times_merrily(self):
        """Singers fall 5 to 12 dB over the four; our voice gives about 7 of itself, and a plan adds the rest."""
        falls = []
        for seed in range(12):
            made = phrase(PLANS['row'], 0.8, seed=seed)
            word = [np.mean([level(made, n) for n in range(k, k + 3)]) for k in (10, 13, 16, 19)]
            falls.append(word[0] - word[3])
            self.assertGreater(np.ptp(word), 1.5)
        self.assertTrue(2 < np.median(falls) < 8, falls)

    def test_a_breath_after_stream(self):
        """Nine in ten of twenty singers take one there, and nowhere else so often."""
        made = phrase(PLANS['row'], 0.7)
        first = vowels(made)
        self.assertEqual(len(made['breaths']), 1)
        self.assertTrue(first[9] < made['breaths'][0][0] < first[10])

    def test_strength_is_a_dial(self):
        size = [np.std(phrase(PLANS['slow'], s)['loud']) for s in (0.2, 0.5, 1.0)]
        self.assertTrue(size[0] < size[1] < size[2], size)


if __name__ == '__main__':
    unittest.main()
