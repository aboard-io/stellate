"""Metadata only. Run beside the inventories before measuring."""
import json
import unittest
from unittest.mock import patch
from wind_sources import LEDGER, approved, split
from windkit import refs


class WindSources(unittest.TestCase):
    def test_blocked_by_pitch_and_recording(self):
        rows = approved()
        self.assertEqual(len(rows),len(set(rows)))
        for group,name,key,v,source,path,digest in rows:
            if group!='test': continue
            for g,n,k,_,_,p,h in rows:
                if g=='test': continue
                self.assertNotEqual(digest,h)
                self.assertNotEqual(path,p)
                if n==name and g=='fit':
                    self.assertGreater(abs(key-k),1)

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
