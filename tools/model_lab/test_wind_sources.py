"""Check the evidence rules, inventories and pinned sound without rendering."""
import csv
import io
import subprocess
from collections import Counter
import json
import unittest
from unittest.mock import patch
from wind_sources import LEDGER, approved, split
from windkit import refs
from wind_tables import DATA, pad
from wind_sources import LAB, NAMES, ROOT
from wind_origin import BRASS, pinned, trunk
import tonefit
import unsteady
from wind_constants import decision, inventory_csv, numbers, unique_bounds, lines
from wind_writers import recording_inputs, spread, table_changes, radiation_revision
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

    def test_complete_inventory(self):
        # Includes every value, origin, attribution and evidence field, even
        # outside the totals. Equal counts can't conceal swapped or stale rows.
        with (LAB/'wind_constants.csv').open() as f:
            for line,(actual,expected) in enumerate(zip(f,io.StringIO(inventory_csv()),strict=True),1):
                self.assertEqual(actual,expected,f'wind_constants.csv:{line}')

    def test_fit_writers(self):
        with (LAB/'wind_constants.csv').open() as f:
            index = {(r['instrument'],r['constant']):r for r in csv.DictReader(f)}
        header = trunk('FitTables.h')
        radiation = trunk('RadiationTables.h')
        inputs,_ = recording_inputs()
        seen = set()
        for family,indices,voices in [('WIND',range(8),NAMES),('BRASS',BRASS,NAMES[8:])]:
            path = 'tools/fit/fitted/'+family+'.json'
            fit = json.loads(pinned(path))
            for b,n in zip(indices,voices):
                model = fit['models'][b]
                c = tonefit.INST[model]
                self.assertEqual((c['table'],c['row']),(family,b))
                writable = {tonefit.key_of(k) for k in c['params']}
                source, = inputs[c.get('ref',model)]
                origin = 'Philharmonia' if source=='phil' else 'open recording'
                for key,param in fit['params'].items():
                    pair = param['rows'][b]
                    line = header.split(f'Line {family}_{key}[',1)[1].split('=',1)[1].splitlines()[0]
                    self.assertEqual(list(map(float,numbers(line)))[2*b:2*b+2],pair)
                    if key=='EDGE' and not any(pair):
                        continue
                    for end,value in zip(('lo','hi'),pair,strict=True):
                        cell = n,key+'.'+end
                        r = index[cell]
                        seen.add(cell)
                        self.assertEqual(r['location'],f'FitTables.h {family}_{key}[{b}]')
                        self.assertEqual(float(r['trunk']),value)
                        written = (key in writable and pair not in ([0,0],[1,1])
                                   and table_changes(path)[model,key]==radiation_revision(model))
                        self.assertEqual(r['origin'],origin if written else 'ear',cell)
                        if not written:
                            continue
                        self.assertIn('tonefit.py',r['source'])
                        self.assertIn('Philharmonia' if source=='phil' else source,r['source'])
                tuning = header.split(f'float {family}_TUNE[',1)[1].splitlines()[1+b]
                for j,x in enumerate(numbers(tuning)):
                    cell = n,f'{family}_TUNE[{j}]'
                    if cell in index:
                        self.assertEqual(float(index[cell]['trunk']),float(x),cell)
                # Independently read the installed C++ row. Vary the actual
                # solver coordinates to distinguish fitted cells from topology.
                line = radiation.split('Table '+c['rad']+'[',1)[1].splitlines()[1+b]
                values = list(map(float,numbers(line)))
                peaks = int(values[0])-2
                fixed = tonefit.unpack_bands(np.full(5+3*peaks,np.nan),peaks)
                self.assertEqual(float(index[n,'radiation.gain']['trunk']),values[1])
                self.assertEqual(float(index[n,'bands']['trunk']),values[0])
                for j,band in enumerate(fixed):
                    for i,k in enumerate(('type','hz','db','q')):
                        cell = n,f'band{j}.{k}'
                        r = index[cell]
                        self.assertEqual(float(r['trunk']),values[2+4*j+i],cell)
                        self.assertEqual(r['origin'],origin if np.isnan(band[i]) else 'ear',cell)
        self.assertEqual(seen,{k for k,r in index.items() if r['location'].startswith('FitTables.h ')
                               and not r['location'].startswith('FitTables.h row ')})

    def test_player_writers(self):
        with (LAB/'wind_constants.csv').open() as f:
            rows = list(csv.DictReader(f))
        # Trace the study commands without opening audio. A shared script
        # name says nothing about which archive the subcommand uses.
        with patch('builtins.print'), patch.object(spread.glob,'glob',return_value=[]) as glob, \
                patch.object(spread,'phil',return_value=[]) as phil, \
                patch.object(spread.os.path,'exists',return_value=True):
            spread.ends()
            phil.assert_not_called()
            self.assertEqual({call.args[0] for call in glob.call_args_list},
                             {spread.REF+'/'+pattern for _,_,pattern in spread.ending_runs()})
            studies = {name for r in rows if 'after spread.py ' in r['source']
                       for name in r['source'].split('after spread.py ')[1].split(' (')[0].split(' / ')}
            for name in studies:
                study = getattr(spread,name)
                phil.reset_mock()
                study()
                self.assertTrue(phil.called,study.__name__)
                if study is spread.starts:
                    self.assertEqual({c.args[0] for c in phil.call_args_list},set(spread.START_PHRASES))
        with patch.object(unsteady.w,'refs',return_value=[]) as refs:
            unsteady.recorded('oboe')
            refs.assert_called_once()
        brass = json.loads(pinned('tools/fit/fitted/BRASS.json'))['models']
        _,ends = recording_inputs()
        for r in rows:
            if r['constant']=='ENDS':
                model = brass[BRASS[NAMES.index(r['instrument'])-8]]
                if model in ends:
                    self.assertEqual(ends[model],{'iowa'})
                    self.assertEqual(r['origin'],'open recording')
                    self.assertIn('iowa spread.py ends',r['source'])
                else:
                    self.assertEqual(float(r['trunk']),0)
                    self.assertEqual(r['origin'],'ear')
            elif 'spread.py' in r['source']:
                self.assertEqual(r['origin'],'Philharmonia')
                self.assertIn('after spread.py ',r['source'])
            if r['constant'].startswith('OWN_START.'):
                measured = r['instrument'].replace('-',' ') in spread.START_PHRASES
                self.assertEqual('spread.py starts' in r['source'],measured)
        # Check whole source expressions, independent of inventory line ranges.
        for name,begin,end,study in [
                ('Touch.h','void own(', 'kept = d.uni()', 'spread.py held'),
                ('KindVoice.cpp','const double t=c.clock;', 'if(o.type==OP_PHYS', 'unsteady.py'),
                ('Reed.cpp','if (contra) fc *=', ';', '6e1fc5b62')]:
            code = trunk(name).split(begin,1)[1].split(end,1)[0]
            expected = [float(x) for line in code.splitlines() if 'o.wave' not in line
                        for x in numbers(line) if float(x) not in (0,1,6.2831853)]
            start = trunk(name).split(begin,1)[0].count('\n')+1
            locations = {f'{name}:{i}' for i in range(start,start+len(code.splitlines()))}
            actual = [r for r in rows if r['location'] in locations and r['origin']!='physics']
            self.assertEqual([float(r['trunk']) for r in actual],expected,name)
            for r in actual:
                self.assertIn(study,r['source'])
                self.assertEqual(r['origin'],'open recording' if study=='unsteady.py' else 'Philharmonia')

    def test_inline_expressions(self):
        for code,want in [
                ('v < 17 ? 17 : v > 65 ? 65 : v',[17,65]),
                ('v < .7 ? .7 : v, w < .7 ? .7 : w',[.7,.7]),
                ('x * 3 < sr * .42 ? x * 3 : sr * .42',[3,.42]),
                ('if (x < 3 * hz) x = 3 * hz;',[3]),
                ('std::min(x, .3f) + .8f * std::max(0.f, x - .3f)',[.3,.8,0]),
                ('a = .8 * x + .8 * y;',[.8,.8])]:
            self.assertEqual(list(map(float,numbers(unique_bounds(code)))),want)
        with (LAB/'wind_constants.csv').open() as f:
            rows = list(csv.DictReader(f))
        for r in rows:
            if '#' not in r['constant']:
                continue
            v = abs(float(r['trunk']))
            name,line = r['location'].split(':')
            code = lines(name)[int(line)-1].split('//')[0]
            if (v<=1e-4 and v!=3e-5 or v in (.7071,.999999,6.2831853)
                    or v in (10,20,40) and 'pow(10.' in code
                    or 'PI / 180' in code and v==180 or 'dev / 12' in code
                    or v==2 and ('C_AIR' in code or '3e-5' in code)):
                self.assertEqual(r['origin'],'physics',r['constant'])

    def test_provenance(self):
        with (LAB/'wind_constants.csv').open() as f:
            rows = list(csv.DictReader(f))
        index = {(r['instrument'],r['constant']):r for r in rows}
        self.assertEqual(len(rows),len(index))
        active = [r for r in rows if r['status'] not in ('unused','out of scope')]
        report = (LAB/'wind_round4.md').read_text()
        old_csv = subprocess.check_output(['git','show','7385edbeb:tools/model_lab/wind_constants.csv'],
                                          cwd=ROOT,text=True)
        old = Counter(r['origin'] for r in csv.DictReader(io.StringIO(old_csv))
                      if r['status'] not in ('unused','out of scope'))
        for origin,label in [('ear','Ear, design or untraced'),('self-calibration','Engine self-calibration'),
                             ('open recording','Open recordings'),('Philharmonia','Philharmonia, including hand transfers'),
                             ('physics','Physics and math'),('closed material','Closed material'),('paper','Paper')]:
            before,after = [Counter(r[k] for r in active)[origin] for k in ('origin','after')]
            self.assertIn(f'| {label} | {old[origin]:,} | {before:,} | {after:,} |',report)
        self.assertIn(f'| **In scope** | **{old.total():,}** | **{len(active):,}** | **{len(active):,}** |',report)
        iowa = sum(r['source'].startswith('iowa ') for r in active)
        transfers = sum('after spread.py ' in r['source'] for r in active)
        self.assertIn(f'Iowa MIS accounts for {iowa}',report)
        self.assertIn(f'{transfers} hand settings',report)
        self.assertIn(f'The CSV has {len(rows):,} rows',report)
        self.assertEqual(Counter(r['origin'] for r in active if r['status']=='open work'),
                         {'closed material':40,'Philharmonia':80})
        closed = [r for r in rows if r['origin']=='closed material']
        self.assertEqual(len(closed),40)
        for r in closed:
            self.assertTrue(r['source'].startswith('CD '))
            self.assertEqual(r['status'],'open work')
        for r in rows:
            self.assertEqual(r['trunk'],r['final'])
            self.assertEqual(r['origin'],r['after'])
            self.assertNotIn(r['status'],('supported','edge'))
            if 'Philharmonia' in r['source']:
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
