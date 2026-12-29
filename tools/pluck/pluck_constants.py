"""Regenerate GUITAR's source inventory. No access to recordings or test data."""
import ast
import csv
import json
import re
from collections import Counter, defaultdict
from functools import cache

from pluck_origin import HERE, ROOT, check_trunk, profile, evidence, table

from pluck_writers import (PHYSICS, SELF, PAPER, EAR, OPEN, TERMS, CLOSED, INSTALLED,
                           source, assignments, stroke_inputs, ledger, unresolved_gain)
from writer_evidence import block, conversion, numbers, unique_bounds

UNITS = dict(open='MIDI', scale='m', len='m', la='1/s', lb='1/s/Hz', lc='1/s/Hz²',
             gain='dB', gainUp='dB/oct', G='1/s', H='dB', R='dB', polCents='cent',
             pluckM='m', fc='Hz', lev='dB', pickupM='m', pickHz='Hz', relLoss='1/s',
             relMs='ms', burstDb='dB', burstMs='ms', burstDyn='dB', mHz='Hz',
             mLoss='1/s', mG='1/s', courseCents='cent', under='dB/oct', glide='cent',
             octave='semitones', fretLoss=['1/s','1/s/kHz'], buzz=['mm','kind','mm','m','ratio','ms'])
FIELDS = ('instrument constant location units trunk origin source open_sources total files notes '
          'interior span_dB estimate low high final after status note').split()


@cache
def lines(file):
    return (ROOT/'src/stellate88'/file).read_text().splitlines()


def profile_rows(add):
    for n in table.GUITARS:
        p = profile(n)
        count = int(p['strings'][0])
        modes = int(p['nMode'][0])
        every = bool(p['every'][0])
        course = int(p['course'][0])
        electric = p['pickupM'][0] > 0
        start = next(i for i,s in enumerate(lines('GuitarTables.h'),1)
                     if s.strip() == '{ "'+table.NAMES.get(n,n.upper())+'",')
        assert p['blur'][0]>0 and not (electric and any(p['octave']))
        assert not p['nBody'][0] and not p['feed'][0] and bool(modes) != electric
        sizes = dict.fromkeys('open B0 la lb lc w gain'.split(),count)
        sizes.update(mHz=modes,mLoss=modes,mG=modes, gainUp=0 if every else count,
                     octave=count if course>1 and not every else 0, len=count if every else 0,
                     buzz=6 if any(p['buzz']) and course==1 else 0, fretLoss=0 if every else 2,
                     bHz=0,bQ=0,bDb=0,nBody=0,feed=0,scale=int(not every),frets=int(not every),
                     pickHz=int(electric),pickQ=int(electric),under=int(bool(modes)),
                     courseCents=int(course>1))
        for k in table.ORDER:
            for i in range(sizes.get(k,table.LEN.get(k,1))):
                x = p[k][i] if i < len(p[k]) else 0
                key = f'{k}[{i}]' if k in table.LEN else k
                unit = UNITS.get(k,'')
                note = ''
                unused = False
                if k in ('mHz','mLoss','mG') and not p['mHz'][i]:
                    assert not x
                    unused, note = True, 'empty mode inside nMode'
                if k == 'riseK':
                    unused, note = True, 'riseS discarded, Guitar.cpp:716'
                if k == 'H' and modes:
                    unused = n not in ('nylon','cello')
                    note = 'modal body bypasses H' if unused else 'Table air change only, Guitar.cpp:579'
                if k == 'buzz' and i == 3 and p[k][1] == 1:
                    unused, note = True, 'frets ignore reach, Guitar.cpp:328'
                if k == 'symp' and count == 1:
                    unused, note = True, 'no other string'
                if k == 'burstDb':
                    note = f'{125 * 2**i} Hz'
                if k in ('G','H','R'):
                    hz = 25*2**(i/24) if k == 'H' else 50*2**(i/6)
                    note = f'{hz:.3f} Hz '+note
                add(n,key,x,f'GuitarTables.h:{start} {k}',*source(n,k,i),
                    unit[i] if isinstance(unit,list) else unit,note.strip(),unused)


def factory(add):
    bank = json.loads((ROOT/'ui/presets/patches.json').read_text())
    voices = json.loads((ROOT/'ui/fit-job.js').read_text().split('const FIT_VOICES = ')[1]
                        .split(';')[0].replace(',\n}', '\n}'))
    levels = json.loads((ROOT/'tools/levels.json').read_text())['patches']
    seen = set()
    for entry in bank:
        patch = entry['patch']
        instrument = patch.get('instrument',{})
        fit = voices.get(instrument.get('id'),{})
        ops = [fit['voice']] if fit else patch.get('ops',[])
        for j,op in enumerate(ops):
            net = op.get('net',{})
            drive = any(s['unit']=='GUITAR:ELECTRIC' for s in net.get('slots',[]))
            if op['type'] != 'GUITAR' and not drive:
                continue
            n = 'electric' if drive else table.GUITARS[op['wave']]
            seen.add(n)
            loc = 'ui/presets/patches.json '+entry['name']
            voice = 'ui/fit-job.js '+instrument['id'] if fit else loc
            prefix = entry['name'].split(',')[0]+'.'
            bound = fit.get('bindings',{}).values()

            def setting(key,x,site=loc):
                if x and isinstance(x,(int,float)):
                    src = EAR, 'factory voicing'
                    if key == 'patch.gain':
                        assert levels[entry['name']] == x == entry['level']
                        src = SELF, 'tools/levels.json level_presets.cpp render trim'
                    elif drive:
                        src = EAR, 'amp-loops untraced, GUITAR.md §10'
                    add(n,prefix+key,x,site,*src)

            if j == 0:
                for key,x in instrument.get('controls',{}).items():
                    setting(key,x)
                for key in 'slop player handling gain level width glide accent drive grit'.split():
                    if 'patch.'+key not in bound:
                        setting('patch.'+key,patch.get(key))
                if patch.get('filter'):
                    for key in ('cut','res','keytrack','fenv'):
                        setting('patch.'+key,patch.get(key))
                for i,m in enumerate(patch.get('mod',[])):
                    if m['src'] and m['dst'] != 'OFF':
                        setting(f'mod[{i}].amt',m['amt'])
                for i,lfo in enumerate(patch.get('lfo',[])):
                    if lfo.get('depth'):
                        for key in ('rate','depth','delay'):
                            setting(f'lfo[{i}].'+key,lfo.get(key))
            for key in 'pos posY posZ cons damp snap pan level fine sub vel'.split():
                if key not in bound and (not drive or key in ('pan','level','fine','vel')):
                    setting(f'op[{j}].'+key,op.get(key),voice)
            for key,x in op.get('env',{}).items():
                setting(f'op[{j}].env.'+key,x,voice)
            if drive:
                for slot in net['slots']:
                    for key,x in dict(level=slot['level'],**slot['set']).items():
                        setting(slot['name']+'.'+key,x,voice)
                for i,cable in enumerate(net['cables']):
                    setting(f'cable[{i}]',cable[2],voice)
    assert seen == set(table.GUITARS), set(table.GUITARS)-seen


def player(add):
    tracks = json.loads((ROOT/'tools/model_lab/guitar_references.json').read_text())
    artists = sorted({r['artist'] for r in tracks if r['split']=='fit'})
    for line in range(285,306):
        row = numbers(lines('Guitar.cpp')[line-1])
        assert len(row)==7
        for j,x in enumerate(row):
            add('nylon',f'nylonVoicing[{line-285}][{j}]',x,f'Guitar.cpp:{line}',OPEN,
                ' + '.join(artists)+' fit_nylon.py',note='bypassed for nMode>0, Guitar.cpp:427',unused=True)

    config = assignments((ROOT/'tools/model_lab/fit_gestures.py').read_text())
    times = ast.literal_eval(config['TIMES'])
    family = ast.literal_eval(config['FAMILIES']).index('guitar')
    start = 6+4*family
    assert lines('GestureFit.h')[start-1].endswith('// guitar')
    assert f'fittedOnset({family})' in lines('KindVoice.cpp')[351]
    archive, = [r for r in ledger().values() if r['path'].endswith('/guitar.zip')]
    assert archive['source']=='phil'
    for l,key in [(4,'ms'),(start+1,'soft'),(start+2,'firm')]:
        row = numbers(lines('GestureFit.h')[l-1])
        assert len(row)==len(times)
        if key=='ms':
            assert list(map(int,row))==times
        src = (EAR,'fit_gestures.py time grid') if l==4 else (
            TERMS,'phil Philharmonia guitar.zip normal notes, fit_gestures.py median 6e1fc5b62')
        for i,x in enumerate(row):
            add('all',f'gesture.{key}[{i}]',x,f'GestureFit.h:{l}',*src,
                'ms' if l==4 else 'relative RMS', 'live contact hardness via StringContact.h:21' if i else '')

    ways = 'force hard place loose weakForce weakHard weakPlace fingers pairs under'.split()
    for k,x in zip(ways,numbers(lines('KindVoice.cpp')[103]),strict=True):
        origin,src = EAR,'hand setting cee4cdc0a, individual source untraced'
        if k=='weakForce':
            origin,src = EAR,'hand setting 4352e45dc, individual source untraced'
        if k in ('force','hard','loose','place'):
            origin,src = OPEN,stroke_inputs()+' spread.py stroke comparison, hand transfer PLAYER.md '+(
                '4352e45dc' if k in ('force','hard') else 'cee4cdc0a')
        if k=='under':
            origin,src = SELF,'stroke loudness compensation 3ddf61980'
        add('except guqin','PICKS.'+k,x,'KindVoice.cpp:104',origin,src,unused=k in ('fingers','pairs'))


# Source occurrences, as in wind_constants. Only the model, shared hand,
# contacts and articulation branches used by GUITAR. Skip vector/storage
# widths, random seeds, indices, pure interpolation and the unused feed,
# all-pass and non-modal acoustic paths.
RANGES = {
    'Guitar.h': [(22,25),(28,28)],
    'Guitar.cpp': [(105,105),(111,111),(121,122),(129,130),(140,141),(144,145),
                   (225,225),(230,230),(260,260),(264,264),(267,268),(271,271),(277,278),(320,335),(339,339),
                   (363,368),(376,379),(390,398),(404,407),(436,444),(452,489),(500,503),(535,536),
                   (523,523),(544,544),(551,553),(557,560),(566,579),(581,595),(606,606),
                   (609,614),(636,645),(652,675),(684,684),(689,689),(700,700),(715,715),(732,734),
                   (735,743),(744,744),(749,755),(758,759),(768,775),(782,791),(798,801),
                   (858,860),(893,893),(905,906),(913,913),(918,918),(920,920),(933,934),
                   (956,958),(1024,1025),(1034,1054),(1063,1084),(1086,1094),
                   (1099,1103),(1119,1130),(1141,1144),(1158,1158),(1179,1179),(1204,1204),
                   (1216,1216),(1225,1225)],
    'StringContact.h': [block(lines,'StringContact.h','inline float lane('),
                        block(lines,'StringContact.h','struct Contact {'),
                        block(lines,'StringContact.h','struct Modal {')],
    'OneSided.h': [(28,28),(38,42),(51,51)],
    'SlideHand.h': [(34,35),(41,41),(81,82),(88,90),(104,123),(130,132),(139,140)],
    'Touch.h': [(26,27),(33,35),block(lines,'Touch.h','void own('),
                (82,94),block(lines,'Touch.h','Stroke stroke(')],
    'Performer.h': [block(lines,'Performer.h','inline float onsetProfile('),(41,48),(216,216),(187,188),(203,203),(219,223)],
    'Model.cpp': [(1306,1306),(2709,2709)],
    'Synth.cpp': [block(lines,'Synth.cpp','void Engine::moveHand('),(1197,1197)],
    'Engine.cpp': [(791,791),(803,803),(806,806),(822,822),(840,840)],
    'KindVoice.cpp': [(45,45),(74,76),(133,133),(144,144),(152,153),(166,166),(323,327),(330,330),(338,339),(352,353),(431,434)]
}


def expression(code):
    # As in winds, collapse repeated syntax before removing indices.
    code = unique_bounds(code)
    code = re.sub(r'\[[^]]*\]|0x[\da-fA-F]+u?|model == \d+|\.toss\(\d+\)', '', code)
    code = re.sub(r'i[< =]+7|correction\(\d\)|fittedOnset\(9\)|2147483648\.f', '', code)
    code = re.sub(r'pow\(2\.0,|2 \* PI|3 - 2 \* x|& 48|h>>24|pg, 31,', '', code)
    # A square repeats its operand. The two controls in a symmetric clamp
    # or two different curves of the same shape remain separate.
    code = re.sub(r'(\(\w+ / \d+\)) \* \1', r'\1 * _', code)
    code = re.sub(r'(\(op\.damp-(25\.)\)/)\2',r'\1_',code)
    code = re.sub(r'(\((0\.5) - (?:[\w.]+|std::clamp\([^)]+\))\) / )\2',r'\1_',code)
    code = re.sub(r'(([\w.]+) > ([\d.]+f?) \? 1 : \2 / )\3\b',r'\1_',code)
    code = re.sub(r'(P\.burstDb > (-?\d+) \|\| P\.burstDb > )\2\b',r'\1_',code)
    code = re.sub(r'(\? (2) \* s88m::pow\(.+\) : )\2;',r'\1_;',code)
    return code


def math_reason(file,line,code,x):
    v = abs(float(x))
    # Bounds on frets and the signed noise cap share lines with conversions.
    if float(x)<0 and v in (12,20):
        return
    if v in (127,127.5) or v==64 and 'LD_BOW_SPEED' in code:
        return 'MIDI / normalized control'
    if v==100 and ('op.' in code or file=='SlideHand.h') or v in (.01,.02) and 'player' in code:
        return 'percent or cents conversion'
    if v in (3.141592653589793,6.283185307179586,.693147,1.7320508,1.41421356,.1151):
        return 'phase, power or unit variance'
    if v==.001 and ('sr' in code or 'buzz' in code) and '1e-3' in x:
        return 'milliseconds to seconds'
    if v<=1e-4 or '1e-3' in x or '2.3e-4' in x:
        return 'numerical floor or tolerance'
    if (file=='Synth.cpp' and v in (15,1000)) or (file=='KindVoice.cpp' and line==45):
        return 'sixteenth notes or milliseconds to seconds'
    if file=='KindVoice.cpp' and line==327 or file=='Model.cpp' and line==2709 and v==100:
        return 'normalized control range'
    if file=='OneSided.h' and line!=28:
        return 'contact equation (see pluck_round3.md)'
    if file=='Guitar.cpp':
        if line in (758,768) and v==3:
            return 'octave offset to 1 kHz from the 125 Hz band'
        if line in (225,390):
            return 'uniform noise normalization'
        if v==1000 and line in (122,557,1079) or v==1200:
            return 'frequency, mass or cents conversion'
        if line==457 and v in (47,32):
            return 'velocity span between dynamic anchors'
        if line in (268,407,503,535,536,644,744,755,860,1123,1130) or (
                v==2 and line in (324,462,544,570,639,640,671,700,743,753,758,759)
                or (line,v) in ((339,4),(111,6),(575,.5),(768,.5),(553,.5))):
            return 'string geometry, power, filter or numerical equation'
    if file=='Performer.h' and v==1000:
        return 'seconds to milliseconds'
    if file=='Touch.h' and line==26:
        return 'uniform noise normalization'
    return conversion(code,v)


def coefficients(add):
    for file,intervals in RANGES.items():
        for a,b in intervals:
            for l in range(a,b+1):
                code = lines(file)[l-1].split('//')[0].strip()
                if not code:
                    continue
                # Loop limits that cap audible modes are retained.
                if file=='Performer.h' and l==23:
                    continue  # same 450 ms end as the guard
                if file=='Guitar.cpp' and l==751:
                    continue  # seed
                if file=='Touch.h' and l in (101,102,120):
                    continue  # random seed and key mask
                expr = expression(code)
                loc = f'{file}:{l}'
                target = 'all'
                if file == 'Guitar.cpp':
                    if l in (363,364,365):
                        target = ('pedalsteel','dobro','guqin')[l-363]
                    elif 376<=l<=379 or 1086<=l<=1094 or l in (790,791,918):
                        target = 'guqin'
                    elif 390<=l<=398:
                        target = 'pedalsteel'
                for j,x in enumerate(numbers(expr)):
                    v = abs(float(x))
                    if v in (0,1) and not (file=='Guitar.cpp' and l==376):
                        continue
                    origin,src = EAR,'design or untraced'
                    reason = math_reason(file,l,code,x)
                    if reason:
                        origin,src = PHYSICS,reason
                    if file=='Guitar.cpp' and l==769 and float(x)<0:
                        target = {15:'shamisen',22:'biwa',25:'guqin'}.get(v,'derived')
                        if v==20:
                            origin,src = EAR,'hand-set cap informed by martin, vcsl and mixed sitar, Guitar.cpp:764'
                    elif file=='Guitar.cpp' and l==769:
                        target = 'derived'
                    unused = (file=='Touch.h' and ('deep =' in code or 'peak =' in code)
                              or file=='KindVoice.cpp' and l==330  # bowed lifts only
                              or file=='Guitar.cpp' and (
                                  l in (574,609,715)  # blur fallback, electric octave course, discarded rise
                                  or l in (440,476) and v==2
                                  or l in (470,475) and j==2))  # bypassed correction
                    add(target,f'{loc}#{j+1}',x,loc,origin,src,note=code,unused=unused)


def inventory():
    check_trunk()
    estimates = defaultdict(dict)
    with (HERE/'pluck_estimates.csv').open() as f:
        for r in csv.DictReader(f):
            estimates[r['instrument'],r['field']][r['source']] = r
    rows = []

    def add(n,key,x,where,origin,src,unit='',note='',unused=False):
        x = float(x)
        data = estimates.pop((n,key),{})
        pooled = data.get('pooled',{})
        status = 'unused' if unused else 'unchanged'
        if data:
            assert not unused
            reason = evidence.decision(x,data)
            if n in ('harmonics','fretless'):
                reason += ' / proxy instrument or transducer'
            status = 'open work' if reason else 'supported'
            note = reason
        elif origin==TERMS:
            status = 'open work'
            note = (note+' no independent onset measurements').strip()
        elif not unused and key.startswith('gain[') and unresolved_gain(n,int(key[5:-1])):
            status = 'open work'
            note = 'recheck raw intercept and synthetic trim, installed input possible'
        elif not unused and origin==CLOSED:
            status = 'open work'
            reason = ('no matching isolated technique in split' if n in ('oud','koto','slap','pop')
                      else 'not swept, no independent replication')
            note = ' '.join([note,reason]).strip()
        elif not unused and origin==SELF and n in INSTALLED:
            note = 'depends on installed fit, recheck after any change'
        stats = [pooled.get(k,'') for k in ('total','files','notes','interior','span_dB','estimate','low','high')]
        ids = ' '.join(sorted(set(data)-{'pooled'}))
        rows.append([n,key,where,unit,x,origin,src,ids,*stats,x,origin,status,note])

    profile_rows(add)
    player(add)
    factory(add)
    coefficients(add)
    assert not estimates and len({tuple(r[:2]) for r in rows})==len(rows)
    return rows


if __name__ == '__main__':
    rows = inventory()
    with (HERE/'pluck_constants.csv').open('w') as f:
        out = csv.writer(f,lineterminator='\n')
        out.writerow(FIELDS)
        out.writerows(rows)
    for j in (5,-3):
        counts = Counter(r[j] for r in rows if r[-2]!='unused')
        print('Trunk' if j==5 else 'Final', counts.total(),
              {k: counts[k] for k in (PHYSICS, SELF, PAPER, EAR, OPEN, TERMS, CLOSED)})
    print(Counter(r[-2] for r in rows))
