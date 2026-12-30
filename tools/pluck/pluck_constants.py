"""Regenerate GUITAR's source inventory. No access to recordings or test data."""
import ast
import csv
import json
import re
from collections import Counter, defaultdict

from pluck_origin import HERE, ROOT, check_trunk, profile, evidence, table

from pluck_writers import (PHYSICS, SELF, PAPER, EAR, OPEN, TERMS, CLOSED, INSTALLED,
                           source, assignments, stroke_inputs, ledger, unresolved_gain)
from pluck_sound import SITES, guitar_code
from writer_evidence import conversion, numbers, unique_bounds

UNITS = dict(open='MIDI', scale='m', len='m', la='1/s', lb='1/s/Hz', lc='1/s/Hz²',
             gain='dB', gainUp='dB/oct', G='1/s', H='dB', R='dB', polCents='cent',
             pluckM='m', fc='Hz', lev='dB', pickupM='m', pickHz='Hz', relLoss='1/s',
             relMs='ms', burstDb='dB', burstMs='ms', burstDyn='dB', mHz='Hz',
             mLoss='1/s', mG='1/s', courseCents='cent', under='dB/oct', glide='cent',
             octave='semitones', fretLoss=['1/s','1/s/kHz'], buzz=['mm','kind','mm','m','ratio','ms'])
FIELDS = ('instrument constant location units trunk origin source open_sources total files notes '
          'interior span_dB estimate low high final after status note').split()


def profile_rows(add,sound):
    discarded = sound.find('Guitar.cpp','(void)riseS')
    air = sound.find('Guitar.cpp','boxed(fs) /')
    frets = sound.find('Guitar.cpp','away = kind == FRETS')
    for n in table.GUITARS:
        p = profile(n)
        count = int(p['strings'][0])
        modes = int(p['nMode'][0])
        every = bool(p['every'][0])
        course = int(p['course'][0])
        electric = p['pickupM'][0] > 0
        start = next(i for i,s in enumerate(sound.lines('GuitarTables.h'),1)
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
                    unused, note = True, f'riseS discarded, Guitar.cpp:{discarded}'
                if k == 'H' and modes:
                    unused = n not in ('nylon','cello')
                    note = 'modal body bypasses H' if unused else f'Table air change only, Guitar.cpp:{air}'
                if k == 'buzz' and i == 3 and p[k][1] == 1:
                    unused, note = True, f'frets ignore reach, Guitar.cpp:{frets}'
                if k == 'symp' and count == 1:
                    unused, note = True, 'no other string'
                if k == 'burstDb':
                    note = f'{125 * 2**i} Hz'
                if k in ('G','H','R'):
                    hz = 25*2**(i/24) if k == 'H' else 50*2**(i/6)
                    note = f'{hz:.3f} Hz '+note
                add(n,key,x,f'GuitarTables.h:{start} {k}',*source(n,k,i),
                    unit[i] if isinstance(unit,list) else unit,note.strip(),unused)


def factory(add,sound):
    def setting(n,key,x,site,drive):
        src = EAR, 'factory voicing'
        if key.endswith('.patch.gain'):
            src = SELF, 'tools/levels.json level_presets.cpp render trim'
        elif drive:
            if key.endswith('.cable[1]'):
                src = EAR, 'X to tape drive, GUITAR.md §10'
            elif key.endswith(('.pick', '.coil', '.cable[0]')):
                src = EAR, 'original voicing b0020ba65, individual source unknown'
            elif '.cable[' in key and not key.endswith('.cable[2]'):
                src = EAR, 'panel wiring c85d50587'
            else:
                src = EAR, 'factory voicing b0020ba65'
        add(n,key,x,site,*src)
    sound.factory(setting)


def player(add,sound):
    tracks = json.loads((ROOT/'tools/model_lab/guitar_references.json').read_text())
    artists = sorted({r['artist'] for r in tracks if r['split']=='fit'})
    bypass = sound.find('Guitar.cpp','if(model!=0||P.nMode>0)')
    for index,(line,row) in enumerate(sound.array_rows('Guitar.cpp','double nylonVoicing[')):
        assert len(row)==7
        for j,x in enumerate(row):
            add('nylon',f'nylonVoicing[{index}][{j}]',x,f'Guitar.cpp:{line}',OPEN,
                ' + '.join(artists)+' fit_nylon.py',note=f'bypassed for nMode>0, Guitar.cpp:{bypass}',unused=True)

    config = assignments((ROOT/'tools/model_lab/fit_gestures.py').read_text())
    times = ast.literal_eval(config['TIMES'])
    family = ast.literal_eval(config['FAMILIES']).index('guitar')
    sound.find('KindVoice.cpp',f'fittedOnset({family})')
    contact = sound.find('StringContact.h','hard = lane(c, LD_HARDNESS')
    archive, = [r for r in ledger().values() if r['path'].endswith('/guitar.zip')]
    assert archive['source']=='phil'
    for key,l,row in sound.gestures():
        assert len(row)==len(times)
        if key=='ms':
            assert list(map(int,row))==times
        src = (EAR,'fit_gestures.py time grid') if key=='ms' else (
            TERMS,'phil Philharmonia guitar.zip normal notes, fit_gestures.py median 6e1fc5b62')
        for i,x in enumerate(row):
            add('all',f'gesture.{key}[{i}]',x,f'GestureFit.h:{l}',*src,
                'ms' if key=='ms' else 'relative RMS', f'live contact hardness via StringContact.h:{contact}' if i else '')

    ways = 'force hard place loose weakForce weakHard weakPlace fingers pairs under'.split()
    line,row = sound.picks()
    for k,x in zip(ways,row,strict=True):
        origin,src = EAR,'hand setting cee4cdc0a, individual source untraced'
        if k=='weakForce':
            origin,src = EAR,'hand setting 4352e45dc, individual source untraced'
        if k in ('force','hard','loose','place'):
            origin,src = OPEN,stroke_inputs()+' spread.py stroke comparison, hand transfer PLAYER.md '+(
                '4352e45dc' if k in ('force','hard') else 'cee4cdc0a')
        if k=='under':
            origin,src = SELF,'stroke loudness compensation 3ddf61980'
        add('except guqin','PICKS.'+k,x,f'KindVoice.cpp:{line}',origin,src,unused=k in ('fingers','pairs'))


def expression(code):
    # As in winds, collapse repeated syntax before removing indices.
    code = unique_bounds(code)
    code = re.sub(r'\[[^]]*\]|0x[\da-fA-F]+u?|model (?:==|>=) \d+|\.toss\(\d+\)', '', code)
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


def math_reason(file,code,x):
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
    if (file=='Synth.cpp' and v in (15,1000)) or (file=='KindVoice.cpp' and 'bpmNear(rt.nextPos)' in code):
        return 'sixteenth notes or milliseconds to seconds'
    if file=='KindVoice.cpp' and 'c.handling=amount*' in code or file=='Model.cpp' and 'op.damp = clampf' in code and v==100:
        return 'normalized control range'
    if file=='OneSided.h' and 'SOFTEST =' not in code:
        return 'contact equation (see pluck_round3.md)'
    if file=='Guitar.cpp':
        if 'tilt * (k -' in code and v==3:
            return 'octave offset to 1 kHz from the 125 Hz band'
        if 'double bi()' in code or 'quick =' in code and 'footDice' in code:
            return 'uniform noise normalization'
        if v==1000 and any(t in code for t in ('p.fretLoss', 'deeds->weight', 'dt * n.drags')) or v==1200:
            return 'frequency, mass or cents conversion'
        if 'double(c.vel)' in code and v in (47,32):
            return 'velocity span between dynamic anchors'
        equations = ('n.sB0 =', 'g(b) >', 'rr_[k] =', 'Pair ur =', 'Pair ui =', 'n.heard0 = float',
                     'n.pickA1 =', 'n.bB0[k] =', 'pr - t * pi', 'double g = is >')
        factors = ('double slope =', 'P.wide !=', 'double pulled =', 'held +=', 'n.glMulF =',
                   'n.glMulS =', 'double kap =', 'double less =', 'P.pickQ', 'double fc_ =',
                   'double frac =', 'n.bG[k] = fc_')
        halves = ('P.courseCents *', 'double a = amp * comb', 'e += .5 * s88m::pow')
        if (any(t in code for t in equations) or v==2 and any(t in code for t in factors)
                or v==.5 and any(t in code for t in halves) or v==4 and 'contact::against' in code
                or v==6 and 'double stiffness(' in code):
            return 'string geometry, power, filter or numerical equation'
    if file=='Performer.h' and v==1000:
        return 'seconds to milliseconds'
    if file=='Touch.h' and 'float bi()' in code:
        return 'uniform noise normalization'
    return conversion(code,v)


def guitar_target(code,j):
    if (code.startswith(('cents[0] =','cents[1] =')) or
            'paired ?' in code and ('P.octave' in code or j==0)):
        return 'steel'
    for name in ('PEDAL_STEEL','RESONATOR','GUQIN'):
        if f'model == {name}) return' in code:
            return name.lower().replace('_','')
    if 'footDice' in code or 'n.ped' in code:
        return 'pedalsteel'
    if any(t in code for t in ('WOUND[','RUB_LOUD','TURNS[','n.windPh -=')):
        return 'guqin'
    return 'all'


def coefficients(add,sound):
    def between(start,end):
        return range(sound.find('Guitar.cpp',start),sound.find('Guitar.cpp',end)+1)

    thumb = set(between('n.catches =','constexpr int PEDAL_STEEL'))
    thumb.update(between('std::fabs(r - n.windWas)','n.windGTo = TURNS_LOUD'))
    for file in SITES:
        for line,code in sound.selected(file):
            if code.startswith('const float end=i=='):  # same endpoint as the fade guard
                continue
            loc = f'{file}:{line}'
            guitar = file=='Guitar.cpp'
            for j,x in enumerate(numbers(expression(guitar_code(code)))):
                v = abs(float(x))
                if v in (0,1) and not (guitar and 'float WOUND[' in code):
                    continue
                target = 'all'
                if guitar:
                    target = 'guqin' if line in thumb else guitar_target(code,j)
                reason = math_reason(file,code,x)
                origin,src = (PHYSICS,reason) if reason else (EAR,'design or untraced')
                if guitar and 'double most = n.heard0' in code:
                    target = {-15:'shamisen',-22:'biwa',-25:'guqin'}.get(float(x),'derived')
                    if float(x)==-20:
                        cite = sound.find(file,'a sitar -20')
                        src = f'hand-set cap informed by martin, vcsl and mixed sitar, Guitar.cpp:{cite}'
                unused = (file=='Touch.h' and ('deep =' in code or 'peak =' in code)
                          or file=='KindVoice.cpp' and 'c.lifts=' in code
                          or guitar and ('P.blur >' in code or 'grid(P.H, s2)' in code
                              or 'double riseS =' in code or 'correction(2)' in code and v==2
                              or 'correction(3)' in code and j==2))
                add(target,f'{loc}#{j+1}',x,loc,origin,src,note=code,unused=unused)


def inventory():
    sound = check_trunk()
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
        elif n=='derived' and x==-20 and 'mixed sitar' in src:
            status = 'open work'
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

    profile_rows(add,sound)
    player(add,sound)
    factory(add,sound)
    coefficients(add,sound)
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
