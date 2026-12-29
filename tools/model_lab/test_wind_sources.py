"""Metadata only. Run beside the inventories before measuring."""
import csv
import json
import unittest
from unittest.mock import patch
from wind_sources import LEDGER, approved, split
from windkit import refs
from wind_tables import DATA, pad
from wind_sources import LAB, NAMES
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

    def test_selection_matches_held_out_scores(self):
        with (LAB/'wind_verdict.csv').open() as f:
            verdict = {r['instrument']:r for r in csv.DictReader(f)}
        self.assertEqual(list(verdict),NAMES)
        selected = {n for n in NAMES if verdict[n]['verdict']=='take'}
        self.assertEqual(selections(),selected)
        with (LAB/'wind_results.csv').open() as f:
            scores = {(r['instrument'],r['set']):r for r in csv.DictReader(f)}
        for n in selected:
            for key in ('H1-12 MAE dB','onset MAE ms','ET MAE cents'):
                self.assertLess(float(scores[n,'after'][key]),float(scores[n,'before'][key]))
            self.assertEqual(int(verdict[n]['new >8 incl low clarity']),0)
            self.assertLessEqual(float(verdict[n]['candidate peak']),1)
            for key in ('median change dB','center change dB'):
                self.assertLessEqual(abs(float(verdict[n][key])),1)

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
