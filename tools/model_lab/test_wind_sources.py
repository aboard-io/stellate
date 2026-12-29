"""Check the evidence rules, inventories and pinned sound without rendering."""
import csv
from collections import Counter
import json
import unittest
from unittest.mock import patch
from wind_sources import LEDGER, approved, split
from windkit import refs
from wind_tables import DATA, pad
from wind_sources import LAB, NAMES, ROOT
from wind_origin import pinned, trunk
from wind_constants import decision
from wind_evidence import summarize
import numpy as np
from wind_audit import selections


class WindSources(unittest.TestCase):
    def test_blocked_by_pitch_and_recording(self):
        rows = approved()
        self.assertEqual(len(rows),len(set(rows)))
        for group,name,key,v,source,path,digest in rows:
            for g,n,k,_,_,p,h in rows:
                if g==group: continue
                if source=='iowa' and 'test' not in (g,group) and path==p:
                    self.assertGreater(abs(key-k),1)
                    continue
                self.assertNotEqual(digest,h)
                self.assertNotEqual(path,p)
                if n==name and k and key:
                    self.assertGreater(abs(key-k),1)

    def test_complete_tuning_and_radiation(self):
        body = json.loads(DATA.read_text())
        for n in NAMES:
            r = body[n]
            self.assertEqual(len(r['tune']),3)
            for row in r['tune']:
                self.assertEqual(len(pad(row,n)),48)
                self.assertEqual(pad(row,n)[-1],row[-1])
                with self.assertRaises(ValueError):
                    pad(row[:-1],n)
            bands = r['bands']
            self.assertLessEqual(len(bands),3)
            for t,f,g,q in bands:
                self.assertLess(abs(g),6)
                if t==1: self.assertLess(g,0)
            for a,b in zip(bands,bands[1:]):
                self.assertGreater(b[1]/a[1],2)

    def test_archived_selection_matches_held_out_scores(self):
        with (LAB/'wind_verdict.csv').open() as f:
            verdict = {r['instrument']:r for r in csv.DictReader(f)}
        self.assertEqual(list(verdict),NAMES)
        selected = {n for n in NAMES if verdict[n]['verdict']=='take'}
        self.assertEqual(selected,{'muted-trumpet'})
        with (LAB/'wind_results.csv').open() as f:
            scores = {(r['instrument'],r['set']):r for r in csv.DictReader(f)}
        for n in selected:
            for key in ('H1-12 MAE dB','onset MAE ms','ET MAE cents'):
                self.assertLess(float(scores[n,'after'][key]),float(scores[n,'before'][key]))
            self.assertEqual(int(verdict[n]['new >8 incl low clarity']),0)
            self.assertLessEqual(float(verdict[n]['candidate peak']),1)
            for key in ('median change dB','center change dB'):
                self.assertLessEqual(abs(float(verdict[n][key])),1)

    def test_session_pooling(self):
        samples = np.arange(7)
        def fits(a,b):
            curves = {'a':list(enumerate(a)), 'b':list(enumerate(b))}
            rows = summarize(samples,curves)
            for row in rows:
                row['issues'] = ' / '.join(row['issues'])
            return {r['source']:r for r in rows}

        good = [[(samples-3)**2]]*10
        evidence = fits(good,good)
        self.assertFalse(decision(3,evidence))
        self.assertTrue(decision(4,evidence))
        for weak in (good[:2], [[.01*(samples-3)**2]]*20,
                     [[samples]]*40+good[:2], [[(samples-4)**2]]*10,
                     [[(samples-1)**2]]*4+[[(samples-5)**2]]*4):
            self.assertTrue(decision(3,fits(good,weak)))
        # One stem with many notes can move its session, never drown out
        # a second session or establish independent replication.
        pooled = fits(good, [[(samples-5)**2]*100])
        self.assertEqual(pooled['pooled']['estimate'],4)
        self.assertTrue(decision(4,pooled))

    def test_provenance(self):
        with (LAB/'wind_constants.csv').open() as f:
            rows = list(csv.DictReader(f))
        index = {(r['instrument'],r['constant']):r for r in rows}
        self.assertEqual(len(rows),len(index))
        active = [r for r in rows if r['status'] not in ('unused','out of scope')]
        report = (LAB/'wind_round4.md').read_text()
        for origin,label in [('ear','Ear, design or untraced'),('self-calibration','Engine self-calibration'),
                             ('open recording','Open recordings'),('Philharmonia','Philharmonia, including hand transfers'),
                             ('physics','Physics and math'),('closed material','Closed material'),('paper','Paper')]:
            before,after = [Counter(r[k] for r in active)[origin] for k in ('origin','after')]
            self.assertIn(f'| {label} | {before:,} | {after:,} |',report)
        self.assertIn(f'| **In scope** | **{len(active):,}** | **{len(active):,}** |',report)
        closed = [r for r in rows if r['origin']=='closed material']
        self.assertEqual(len(closed),40)
        for r in closed:
            self.assertTrue(r['source'].startswith('CD '))
            self.assertEqual(r['status'],'open work')
        for r in rows:
            self.assertEqual(r['trunk'],r['final'])
            self.assertEqual(r['origin'],r['after'])
            self.assertNotIn(r['status'],('supported','edge'))
            if 'spread.py' in r['source'] or 'Philharmonia' in r['source']:
                self.assertEqual(r['origin'],'Philharmonia')
            if r['location'].startswith(('ReedTune','BrassTune')) or any(
                    k in r['constant'] for k in ('_TUNE[','caneCorrection','STEADY')):
                self.assertEqual(r['origin'],'self-calibration')
            if r['location']=='ui/presets/patches.json':
                self.assertNotEqual(float(r['final']),0)
                self.assertNotRegex(r['constant'],r'morph|choir|vowel|pw|slice|rrMode')
        self.assertNotIn(('oboe','patch.player'),index)
        self.assertNotIn(('english-horn','patch.level'),index)
        self.assertNotIn(('trumpet','BRASS_TUNE[33]'),index)
        self.assertNotIn(('trumpet','LIPR[33]'),index)
        self.assertEqual(len([r for r in rows if r['constant'].startswith('KEEPS[')]),5)
        self.assertFalse(any(r['location'] in ('KindVoice.cpp:391','KindVoice.cpp:400') for r in rows))
        self.assertFalse(any(r['location']=='Touch.h:193' and float(r['trunk']) in (2,3) for r in rows))
        self.assertEqual({k for k,r in index.items() if r['status']=='unused'},
                         {('double reeds',d+str(t)) for d in ('soft','firm') for t in (0,15,35,65)})
        sax = index['saxophones','firm110']
        self.assertGreater(float(sax['low']),float(sax['trunk']))
        self.assertAlmostEqual(float(sax['estimate']),.8078,places=4)
        self.assertEqual(index['french-horn','kLoss']['interior'],'2')
        self.assertEqual(index['english-horn','band5.q']['interior'],'2')
        self.assertLess(float(index['english-horn','band5.q']['span_dB']),1)

    def test_trunk_sound(self):
        for name in ['Brass.cpp','KindVoice.cpp','Reed.cpp','FitTables.h','RadiationTables.h','GestureFit.h']:
            self.assertEqual((ROOT/'src/stellate88'/name).read_bytes(),trunk(name).encode(),name)
        for name in ['tools/fit/fitted/WIND.json','tools/fit/radiation.json','ui/presets/patches.json']:
            self.assertEqual((ROOT/name).read_bytes(),pinned(name).encode(),name)
        self.assertFalse(selections())
        for file,count in [('wind_final.csv',1491),('wind_repeats.csv',450)]:
            with (LAB/file).open() as f:
                rows = list(csv.DictReader(f))
            self.assertEqual(sum(int(r['strokes']) for r in rows),count)
            for r in rows:
                self.assertEqual(r['bit_identical'],'True')
                for field in ('cents','rms_dB','worst_H1_12_dB','rise_ms'):
                    self.assertEqual(float(r[field]),0)

    def test_reject_closed_or_unread(self):
        for field, value in [('verdict','not open'),('terms_read',False),('license','unknown')]:
            sources = json.loads((LEDGER/'sources.json').read_text())
            next(s for s in sources if s['id']=='tiny')[field] = value
            with patch('wind_sources.json.loads',return_value=sources):
                with self.assertRaisesRegex(ValueError,'Unapproved source'):
                    approved()

    def test_reject_changed_split(self):
        rows = list(split())
        with patch('wind_sources.split',return_value=rows[1:]):
            with self.assertRaisesRegex(ValueError,'split changed'):
                approved()

    def test_refuse_side_load_before_cache(self):
        with patch.dict('os.environ',S88_REF_EXTRA='unlisted'):
            with self.assertRaisesRegex(ValueError,'Unregistered'):
                refs()


if __name__=='__main__':
    unittest.main()
