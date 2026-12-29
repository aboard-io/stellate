"""Offline regression tests. Run with python3 tools/pluck/test_evidence.py."""
import csv
import io
import tempfile
import unittest
from collections import Counter
from pathlib import Path
from unittest.mock import patch

import numpy as np

import pluck_constants as constants
from pluck_origin import HERE, approved, evidence, refs, table


class RecordingEvidence(unittest.TestCase):
    def setUp(self):
        self.grid = np.arange(5)
        self.files = [(str(i), [[2, 1, 0, 1, 2]] * 2) for i in range(4)]

    def summarize(self, **sources):
        return {r['source']: r for r in evidence.summarize(self.grid, sources)}

    def test_replication_and_coverage(self):
        single = self.summarize(a=self.files)
        self.assertIn('independent', evidence.decision(2, single))
        both = self.summarize(a=self.files, b=self.files)
        self.assertEqual(evidence.decision(2, both), '')
        self.assertIn('outside', evidence.decision(3, both))
        both['a']['low'] = 3
        self.assertIn('outside', evidence.decision(2, both))
        small = self.summarize(a=self.files, b=self.files[:3])
        self.assertIn('b failed', evidence.decision(2, small))
        self.assertIn('small pool', small['b']['issues'])

    def test_spectral_window(self):
        x = np.sin(np.arange(20200)*2*np.pi*440/48000)
        self.assertTrue(np.isnan(evidence.spectrum(x[:-1], 69)).all())
        db = evidence.normalized(evidence.spectrum(x, 69))
        self.assertAlmostEqual(db[0], 0, places=4)
        self.assertTrue(np.all(db[1:] == -48))

    def test_boundaries_and_invalid_files(self):
        predictions = np.ones((5, 2, 12))
        predictions[2, 1] = np.nan
        curves = evidence.curves_by_file(predictions, [
            ('a', 'bad', 1, np.ones(12)), ('a', 'good', 0, np.ones(12))])
        self.assertEqual(curves['a'][0], ('bad', []))
        a = self.summarize(**curves)['a']
        self.assertEqual((a['total'], a['files'], a['notes'], a['interior']), (2, 1, 1, 0))
        for issue in ['boundary', 'weak sensitivity', 'few interior files']:
            self.assertIn(issue, a['issues'])
        # Failed files stay in the denominator. A file with many notes counts once.
        files = [('run', [[2, 1, 0, 1, 2]] * 20)] + [(str(i), []) for i in range(4)]
        self.assertIn('few interior files', self.summarize(a=files)['a']['issues'])

    def test_interval_and_tail(self):
        boot = np.array([[2, 0, 1, 2, 3], [3, 2, 1, 0, 2]])
        row = evidence.estimate(self.grid, np.array([2, 1, 0, .1, .4]), boot)
        self.assertEqual(set(row['issues']), {'wide interval', 'weak sensitivity'})

    def test_equal_sessions(self):
        many = [('run', [[4, 2, 0, 2, 4]] * 40)]
        row = self.summarize(a=self.files, b=many)['pooled']
        self.assertEqual(row['span_dB'], 3)
        self.assertEqual(row['files'], 5)
        self.assertEqual(row['notes'], 48)


class Inventory(unittest.TestCase):
    def test_unchanged(self):
        rows = constants.inventory()
        out = io.StringIO()
        writer = csv.writer(out, lineterminator='\n')
        writer.writerow(constants.FIELDS)
        writer.writerows(rows)
        self.assertEqual(out.getvalue(), (HERE/'pluck_constants.csv').read_text())
        self.assertTrue(all(r[4:6] == r[-4:-2] for r in rows))
        data = {(r[0], r[1]): r for r in rows}
        self.assertEqual({n for n, k in data if k == 'strings'}, set(table.GUITARS))
        self.assertEqual({r[0] for r in rows if r[5] == constants.CLOSED}, constants.INSTALLED)
        self.assertFalse(any(r[-2] == 'supported' for r in rows))
        self.assertEqual(data['dulcimer','fc[2]'][4:6], [2200, constants.EAR])
        self.assertEqual(data['slap','fc[2]'][4:6], [5437, constants.CLOSED])
        self.assertEqual(data['pop','buzz[3]'][-2], 'unused')
        self.assertEqual(data['sitar','H[0]'][-2], 'unused')
        self.assertEqual(data['muted','H[0]'][-2], 'open work')
        self.assertEqual(data['nylon','H[0]'][-2], 'unchanged')

    def test_split(self):
        rows = list(approved())
        self.assertEqual(Counter(n for n, _, _ in rows), dict(
            dulcimer=6, fretless=96, harmonics=17, muted=39, pipa=38, sitar=17))
        self.assertEqual({r['split'] for _, _, r in rows}, {'fit', 'choose'})

    def test_refusal_before_decode(self):
        with tempfile.TemporaryDirectory() as root, patch.object(refs, 'REF', root):
            folder = Path(root)/refs.OPEN_DIRS[0]
            folder.mkdir(parents=True)
            link = folder/'outside.wav'
            link.symlink_to(Path(root)/'other.wav')
            with self.assertRaises(ValueError):
                refs.load(str(link))
            for name in ('gb', 'logic', 'sitar2', 'oud', 'koto', 'slap', 'pop', 'dulcimer'):
                with self.assertRaises(ValueError):
                    refs.index(name)


if __name__ == '__main__':
    unittest.main()
