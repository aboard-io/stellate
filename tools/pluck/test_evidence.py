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
import pluck_writers as writers
from writer_evidence import pinned
from pluck_origin import ROOT, HERE, approved, evidence, refs, table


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


class Writers(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with (HERE/'pluck_constants.csv').open() as f:
            cls.rows = list(csv.DictReader(f))
        cls.index = {(r['instrument'],r['constant']):r for r in cls.rows}
        cls.active = [r for r in cls.rows if r['status']!='unused']

    def test_round_three_reconciliation(self):
        old = list(csv.DictReader(io.StringIO(pinned(ROOT,'885dbf11d','tools/pluck/pluck_constants.csv'))))

        def keys(rows):
            # Expression ordinals move when a duplicate is folded. Preserve multiplicity.
            return Counter((r['location'] if '#' in r['constant'] else (r['instrument'],r['constant']),
                            r['trunk']) for r in rows)

        before,after = keys(old),keys(self.rows)
        self.assertEqual([loc for loc,v in (before-after).elements()],
                         ['Guitar.cpp:'+str(i) for i in (436,444,457,468,470,474,475,700,749,1043,1216)]
                         + ['SlideHand.h:111','Performer.h:23'])
        self.assertEqual((after-before).total(),66)
        self.assertTrue(all(isinstance(loc,str) for loc,v in after-before))
        old_active = [r for r in old if r['status']!='unused']
        self.assertEqual((len(old_active),len(self.active)),(16089,15998))
        self.assertEqual(Counter(r['status'] for r in self.rows),
                         {'unchanged':12560,'unused':5755,'open work':3438})
        doc = (HERE/'pluck_round3.md').read_text()
        for origin,label in [(constants.OPEN,'Open recording, including transfers'),
                             (constants.CLOSED,'Closed material, including mixed fits'),
                             (constants.EAR,'Ear, design or untraced'), (constants.SELF,'Engine self-calibration'),
                             (constants.PHYSICS,'Physics and math'), (constants.TERMS,'Open to measure only'),
                             (constants.PAPER,'Paper with a page')]:
            a,b = [sum(r['origin']==origin for r in rows) for rows in (old_active,self.active)]
            self.assertIn(f'| {label} | {a:,} | {b:,} |',doc)

    def test_parameter_history_and_selectors(self):
        self.assertEqual(writers.stroke_inputs().split(),['emily','shiny','upright'])
        self.assertEqual(writers.inputs('sitar'),{'sitar':'sitar','sitar2':'gb'})
        self.assertEqual(writers.inputs('sitar','03b951bee'),{'sitar':'sitar'})
        self.assertEqual(writers.recording_inputs('slap','f9390e57c'),('gb','Slapped Electric Bass layers 3/4/5'))
        self.assertEqual(writers.recording_inputs('pop','f9390e57c'),('gb','Slapped Electric Bass layers 6/7/8'))
        for n in writers.instrument_specs():
            params,_ = writers.parameters(n,writers.changes(n)['prof','H',0])
            self.assertNotIn(('burstDyn',1),params)
            self.assertNotIn(('buzz',1),params)
            self.assertIn(('burstDyn',2),params)
            self.assertEqual(('pickupM',0) in params,'pickup' in writers.instrument_specs()[n])
            if n=='sitar':
                self.assertEqual([i for i in range(6) if ('buzz',i) in params],[0,2,3,4,5])
        for r in self.rows:
            if not r['location'].startswith('GuitarTables.h') or r['origin'] not in (constants.OPEN,constants.CLOSED):
                continue
            n = r['instrument']
            if n not in writers.instrument_specs():
                self.assertIn('derive via',r['source'])
                continue
            k,_,i = r['constant'].rstrip(']').partition('[')
            if k in writers.fitted(n)['even'] and 'mf trend' in r['source']:
                self.assertIn('even.fix',r['source'])
                continue
            i = int(i or 0)
            rev = writers.changes(n)['prof',k,i]
            self.assertIn((k,i),writers.parameters(n,rev)[0])
            self.assertIn(rev,r['source'])
            self.assertEqual('gb' in writers.inputs(n,rev).values(),r['origin']==constants.CLOSED)
        self.assertEqual(self.index['sitar','w[1]']['origin'],constants.OPEN)
        self.assertEqual(self.index['sitar','w[0]']['origin'],constants.CLOSED)

    def test_exceptions_and_donors(self):
        for n,k in [('muted','B0[1]'),('koto','w[0]'),('muted','symp'),('oud','burstDb[0]'),
                    ('sitar','buzz[1]'),('mandolin','la[0]'),('except guqin','PICKS.weakForce')]:
            self.assertEqual(self.index[n,k]['origin'],constants.EAR,(n,k))
        for n,k in [('sitar','lev[0]'),('picked','glide'),('oud','gain[0]'),('pop','gainUp[1]')]:
            self.assertEqual(self.index[n,k]['origin'],constants.SELF,(n,k))
        for i in range(6):
            r = self.index['muted',f'gain[{i}]']
            self.assertEqual((r['origin'],r['status']),(constants.EAR,'open work'))
        self.assertIn('martin',self.index['cavaquinho','la[0]']['source'])
        self.assertIn('uke',self.index['cavaquinho','w[0]']['source'])
        self.assertIn('fluid',self.index['shamisen','mG[0]']['source'])
        self.assertNotIn('fluid',self.index['shamisen','mHz[0]']['source'])
        self.assertEqual({n for n in table.GUITARS if writers.setup(n)}, {'pop','slap','dulcimer'})
        padded = [r for r in self.rows if 'empty mode' in r['note']]
        self.assertEqual((len(padded),len({r['instrument'] for r in padded})),(123,9))
        self.assertTrue(all(r['status']=='unused' and float(r['trunk'])==0 for r in padded))

    def test_closed_and_gestures(self):
        closed = [r for r in self.active if r['origin']==constants.CLOSED]
        self.assertTrue(all(r['status']=='open work' and 'gb' in r['source'] for r in closed))
        self.assertEqual(Counter(r['instrument'] for r in closed),dict(
            sitar=393,harmonics=392,oud=391,dulcimer=390,koto=387,
            fretless=363,pop=362,slap=361,muted=361))
        fields = Counter(r['constant'].split('[')[0] for r in closed)
        self.assertEqual([fields[k] for k in ('mHz','mLoss','mG','H','G','R')],[400,400,400,868,441,441])
        terms = [r for r in self.rows if r['origin']==constants.TERMS]
        self.assertEqual({r['constant'] for r in terms},
                         {f'gesture.{k}[{i}]' for k in ('soft','firm') for i in range(8)})
        self.assertTrue(all('phil ' in r['source'] and r['status']=='open work' for r in terms))

    def test_expressions(self):
        for code,want in [
                ('v < 17 ? 17 : v > 65 ? 65 : v',[17,65]),
                ('v < .7 ? .7 : v, w < .7 ? .7 : w',[.7,.7]),
                ('x * 3 < sr * .42 ? x * 3 : sr * .42',[3,.42]),
                ('if (x < 3 * hz) x = 3 * hz;',[3]),
                ('std::min(x, .3f) + .8f * std::max(0.f, x - .3f)',[.3,.8,0]),
                ('a = .8 * x + .8 * y;',[.8,.8]),
                ('(f / 3000) * (f / 3000)',[3000]),
                ('a.glide > .05f ? 1 : a.glide / .05f',[.05,1]),
                ('std::clamp(x,-.5f,.5f)',[-.5,.5])]:
            self.assertEqual(list(map(float,constants.numbers(constants.expression(code)))),want)
        for r in self.active:
            if '#' not in r['constant']:
                continue
            v = float(r['trunk'])
            if abs(v)<=1e-4 or v in (127,127.5,1200) or (
                    v==1000 and '/ 1000' in r['note'] or v in (10,20) and 'pow(10.' in r['note']):
                self.assertEqual(r['origin'],constants.PHYSICS,r['constant'])
        self.assertEqual(self.index['guqin','Guitar.cpp:379#3']['origin'],constants.EAR)
        self.assertEqual(self.index['derived','Guitar.cpp:769#5']['origin'],constants.EAR)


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
