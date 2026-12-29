"""Metadata only. Run beside the inventories before measuring."""
import csv
import json
import unittest
from unittest.mock import patch
from wind_sources import LEDGER, approved, split
from windkit import refs
from wind_tables import DATA, pad
from wind_sources import LAB, NAMES, ROOT
from wind_origin import pinned, trunk
from wind_constants import numbers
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

    def test_provenance_and_strokes(self):
        with (LAB/'wind_constants.csv').open() as f:
            rows = list(csv.DictReader(f))
        self.assertEqual(len(rows),len({(r['instrument'],r['constant']) for r in rows}))
        self.assertEqual(len([r for r in rows if r['source'].startswith('CD ')]),40)
        moved = set()
        for r in rows:
            old, new = float(r['trunk']),float(r['final'])
            if r['status'] in ('supported','edge'):
                self.assertEqual(r['origin'],'closed material')
                self.assertGreaterEqual(int(r['files']),2)
                self.assertEqual(new,min(max(old,float(r['low'])),float(r['high'])))
                if new!=old: moved.add(r['instrument'])
            else:
                self.assertEqual(old,new)
                self.assertEqual(r['status'],'open work' if r['origin']=='closed material' else 'unchanged')
        self.assertEqual(selections(),moved-{'double reeds'})
        with (LAB/'wind_final.csv').open() as f:
            for r in csv.DictReader(f):
                for field,limit in zip(('cents','rms_dB','worst_H1_12_dB','rise_ms'),(8,1,2,5)):
                    self.assertLessEqual(float(r[field]),limit)

    def test_only_inventory_edges_changed(self):
        with (LAB/'wind_constants.csv').open() as f:
            changed = {(r['instrument'],r['constant']):(float(r['trunk']),float(r['final']))
                       for r in csv.DictReader(f) if r['status']=='edge'}
        def delta(name):
            old = [float(x) for line in trunk(name).splitlines() for x in numbers(line)]
            new = [float(x) for line in (ROOT/'src/stellate88'/name).read_text().splitlines()
                   for x in numbers(line)]
            self.assertEqual(len(old),len(new))
            return [(a,b) for a,b in zip(old,new) if a!=b]
        expected = {'Brass.cpp':[], 'KindVoice.cpp':[], 'Reed.cpp':['lpHz'],
                    'FitTables.h':['FC.hi'], 'RadiationTables.h':['band2.db','band5.db','band5.q'],
                    'GestureFit.h':['soft15','soft35','soft65','firm0','firm15','firm35']}
        for name,keys in expected.items():
            owner = 'double reeds' if name=='GestureFit.h' else 'english-horn'
            self.assertEqual(delta(name),[changed.pop((owner,k)) for k in keys])
        self.assertFalse(changed)
        for file in ['tools/fit/fitted/WIND.json','tools/fit/radiation.json']:
            data = json.loads(pinned(file))
            if 'params' in data:
                data['params']['FC']['rows'][5][1] = 1.49
            else:
                bands = data['REED_RAD'][5]['bands']
                bands[2][2] = -9.6
                bands[5][2:] = [-14.4,.66]
            self.assertEqual(data,json.loads((ROOT/file).read_text()))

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
