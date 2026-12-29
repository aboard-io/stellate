"""Regenerate the scalar inventory from the pinned trunk and the session-level evidence."""
import csv
import io
import json
import re
from collections import Counter, defaultdict
from functools import cache

import tonefit
import fit_gestures
from wind_writers import recording_inputs, source_id, spread, fit_origin, radiation_revision, band_fields
from wind_origin import BRASS, fields, trunk, pinned
from wind_sources import LAB, NAMES, LOW, TOP
from wind_onsets import TIMES, FAMILIES, medians

PH, PAPER, EAR, OPEN, CLOSED = 'physics','paper','ear','open recording','closed material'
CD = 'CD 08a561187 acoustic_calibration.md'
PHIL = 'Philharmonia'
TERMS = 'Philharmonia (open to measure, not to redistribute)'
DERIVED = 'self-calibration'
rows = []
estimates = defaultdict(dict)


def transfer(study):
    return PHIL, f'{TERMS} hand scaling after spread.py {study} (PLAYER.md)'


def recording(source, study):
    if source=='phil':
        return PHIL, TERMS+' '+study
    return OPEN, source+' '+study


@cache
def lines(name):
    return trunk(name).splitlines()


def numbers(code):
    text = code.split('//')[0]
    return re.findall(r'(?<![\w.])[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?(?=f?\b)',text)


def table(name,start):
    return numbers(lines(name)[start-1].split('=',1)[-1])


def inputs():
    estimates.clear()
    for file in ('wind_estimates.csv','wind_secondary.csv'):
        with (LAB/file).open() as f:
            for r in csv.DictReader(f):
                estimates[r['instrument'],r['field']][r['source']] = r
    groups = defaultdict(list)
    with (LAB/'wind_onsets.csv').open() as f:
        for r in csv.DictReader(f):
            groups[r['instrument'],r['dynamic']].append(r)
    for (n,dynamic),notes in groups.items():
        for t,center,lo,hi in medians(notes):
            summary = dict(files=len(notes),notes=len(notes),total=len(notes),
                           estimate=round(center,7),low=round(lo,7),high=round(hi,7),
                           issues='one TinySOL session')
            estimates[n,dynamic+str(t)] = {'tiny':summary,'pooled':summary}


def decision(value, evidence):
    pooled = evidence['pooled']
    issues = [pooled['issues']] if pooled['issues'] else []
    if len(evidence)<3 and not issues:
        issues.append('need independent sessions')
    if any(r['low']=='' or not float(r['low'])<=value<=float(r['high']) for r in evidence.values()):
        issues.append('outside interval or unmeasurable')
    return ' / '.join(issues)


def add(n,key,value,where,origin,source,unit='',reason='',status='unchanged'):
    value = float(value)
    evidence = estimates.get((n,key),{})
    pooled = evidence.get('pooled',{})
    ids = ' '.join(sorted(set(evidence)-{'pooled'}))
    after = origin
    if status=='unchanged' and evidence:
        reason = decision(value,evidence)
        status = 'open work' if reason else 'supported'
        if not reason and origin==CLOSED:
            after = OPEN
    elif origin==CLOSED:
        status = 'open work'
        reason = reason or 'no comparable solo in fit or choice'
    if origin==DERIVED:
        reason = 'depends on CD-calibrated body, recheck after refit'
    stats = [pooled.get(k,'') for k in ('total','files','notes','interior','span_dB','estimate','low','high')]
    rows.append([n,key,where,unit,value,origin,source,ids,*stats,value,after,status,reason])


def body():
    for i,n in enumerate(NAMES[:8]):
        line = 32+i if i<4 else 45+(i-4)//2
        data = table('Reed.cpp',line)
        if i>=4:
            data = data[6*(i%2):6*(i%2+1)]
        assert len(data)==6,(line,data)
        for key,x,u in zip(('low','fc','bell','angle','x0','fr'),data,['MIDI','Hz','Hz','deg','m','Hz']):
            src = EAR,'WIND.md 3.1 design or 6e1fc5b62 estimate'
            if key in fields(i): src = CLOSED,CD
            if key=='angle' and i in (0,2): src = PAPER,'UNSW bore-angle via WIND.md 3.1'
            if key=='low': src = EAR,'WIND.md 3.1 standard range' if i<4 else '6e1fc5b62 nominal range'
            add(n,key,x,f'Reed.cpp:{line}',*src,u)
        for key,l in [('TOP',56),('LEAST',300)]:
            add(n,key,table('Reed.cpp',l)[i],f'Reed.cpp:{l}',EAR,'family limit or playable floor WIND.md 15-16')
        if i>=4:
            add(n,'lpHz',table('Reed.cpp',222)[i-4],'Reed.cpp:222',CLOSED,CD,'Hz')
            l = 61+(i-4)//2
            for j,x in enumerate(table('Reed.cpp',l)[9*(i%2):9*(i%2+1)]):
                source = 'synthetic kit pitch vs ET Reed.cpp:57'
                if i==7 and j in (6,8): source += ' revised in 08a561187'
                add(n,f'caneCorrection[{j}]',x,f'Reed.cpp:{l}',DERIVED,source,'cents')
    brass = json.loads(pinned('tools/fit/fitted/BRASS.json'))
    _,ends = recording_inputs()
    for i,b in enumerate(BRASS,8):
        n = NAMES[i]
        l = 54+b
        data = numbers(lines('Brass.cpp')[l-1].replace('true','1').replace('false','0'))
        keys = 'fOpen fOpenB splitKey lo hi maxV slide fBell fPop qPop fd fd2 fdB fd2B kLoss len bpot width pm'.split()
        assert len(data)==len(keys)
        for key,x in zip(keys,data):
            if not float(x) and key in ('fOpenB','splitKey','fdB','fd2B'):
                continue
            src = EAR,'Brass.cpp:38 original design ab1ede2b6'
            if key in fields(i): src = CLOSED,CD
            elif key.startswith('fOpen') or key.startswith('fd'): src = PH,'ET pedal / harmonic alignment tools/brass_bore.mjs'
            elif key in ('lo','hi'): src = EAR,'WIND.md 3.3 orchestration range'
            elif key in ('maxV','slide','len'): src = EAR,'Brass.cpp:38 nominal instrument ab1ede2b6'
            u = 'Hz' if key.startswith('f') else dict(kLoss='Np/sqrt(Hz)',len='m',pm='kPa',lo='MIDI',hi='MIDI').get(key,'')
            add(n,key,x,f'Brass.cpp:{l}',*src,u)
        for key,l in [('BELL_R',69),('ENDS',114),('SHAKES',473),('BODY_HZ',759),('BODY_Q',760),('BODY_DB',761)]:
            src = (EAR,'catalogue diameters Brass.cpp:66') if l==69 else (EAR,'design after WIND.md 9 and PLAYER.md')
            if key=='SHAKES':
                src = transfer('tremble')
            if key=='ENDS':
                sources = ends.get(brass['models'][b])
                if sources:
                    src = recording(source_id(sources),'spread.py ends hand scaling WIND.md 21')
                else:
                    assert float(table('Brass.cpp',l)[b])==0
                    src = EAR,'no release adjustment, unmeasured WIND.md 21'
            add(n,key,table('Brass.cpp',l)[b],f'Brass.cpp:{l}',*src)
        for j,x in enumerate(table('Brass.cpp',287+b)):
            add(n,f'STEADY[{j//3}][{j%3}]',x,f'Brass.cpp:{287+b}',DERIVED,'whole engine ET deviation WIND.md 15','cents')


def tables():
    rad = json.loads(pinned('tools/fit/radiation.json'))
    for family,header,indices,bank in [('WIND','ReedTune.h',range(8),'REED_RAD'),('BRASS','BrassTune.h',BRASS,'BRASS_RAD')]:
        fit = json.loads(pinned(f'tools/fit/fitted/{family}.json'))
        for i,b in enumerate(indices,0 if family=='WIND' else 8):
            n = NAMES[i]
            model = fit['models'][b]
            config = tonefit.INST[model]
            assert (config['table'],config['row'],config['rad']) == (family,b,bank)
            source = source_id(recording_inputs()[0][config.get('ref',model)])
            rev = radiation_revision(model)
            study = f'windkit.py tasks / tonefit.py {rev}'
            if model=='tuba':
                study += ' with hand edits WIND.md 21'
            src = recording(source,study)
            for key,obj in fit['params'].items():
                pair = obj['rows'][b]
                if key=='EDGE' and pair==[0,0]:
                    continue
                fitted,reason = fit_origin(model,key,pair)
                if family=='WIND' and key=='RAD':
                    reason += ', earlier sax spectrum comparison WIND.md 7.2'
                origin = src if fitted else (EAR,reason)
                for end,x in zip(('lo','hi'),pair,strict=True):
                    velocity = i==5 and key in ('GAMV','DYNV','ZDYN')
                    add(n,key+'.'+end,x,f'FitTables.h {family}_{key}[{b}]',*origin,
                        reason='single dynamic, cannot measure velocity law' if velocity else '',
                        status='open work' if velocity else 'unchanged')
            # Restrict per-key tables to the declared playing range. ReedTune
            # is shared with the paired reeds (mi 0..3 on both paths).
            count = TOP[n]-LOW[n]+1
            for j,x in enumerate(fit['keys']['TUNE']['keys'][b][:count]):
                add(n,f'{family}_TUNE[{j}]',x,f'FitTables.h row {b}',DERIVED,'synthetic ET error FIT.md 5','cents')
            if i<4 or family=='BRASS':
                for key in (['TUNE'] if family=='WIND' else ['TUNE','LIPR']):
                    l = next(j for j,s in enumerate(lines(header),2) if 'float '+key+'[' in s)+b
                    values = table(header,l)
                    assert len(values)==(35 if i<4 else 48)
                    if i<4:
                        paired = NAMES[i+4]
                        count = max(count,TOP[paired]-LOW[paired]+1)
                    for j,x in enumerate(values[:count]):
                        add(n,key+f'[{j}]',x,f'{header}:{l}',DERIVED,'synthetic pitch / slot centre '+header+':1')
            row = rad[bank][b]
            assert row['name']==model and len(row['bands'])==config.get('bands',6)
            where = f'RadiationTables.h {bank}[{b}]'
            add(n,'radiation.gain',row['gain'],where,DERIVED,'engine loudness target tonefit.py --tune')
            add(n,'bands',len(row['bands']),where,EAR,'six-stage topology tonefit.py')
            for key,x,free in band_fields(row['bands']):
                origin = src if free else (EAR,'fixed filter topology tonefit.py')
                add(n,key,x,where,*origin)


def player():
    assert list(TIMES)==fit_gestures.TIMES==list(map(int,table('GestureFit.h',4)))
    for j,t in enumerate(TIMES):
        add('all','gestureMs'+str(j),t,'GestureFit.h:4',EAR,'fit_gestures.py analysis grid','ms')
    for i,n in enumerate(FAMILIES.values()):
        for u,d in enumerate(['soft','firm']):
            l = 23+4*i+u
            family = fit_gestures.FAMILIES[i+4]
            assert lines('GestureFit.h')[21+4*i].endswith('// '+family)
            for t,x in zip(TIMES,table('GestureFit.h',l),strict=True):
                dead = n=='double reeds' and t<=65
                add(n,d+str(t),x,f'GestureFit.h:{l}',PHIL,TERMS+' fit_gestures.py '+family,'relative RMS',
                    'zero depth through 120 ms KindVoice.cpp:390' if dead else '',status='unused' if dead else 'unchanged')
    bank = json.loads(pinned('ui/presets/patches.json'))
    voices = json.loads(pinned('ui/fit-job.js').split('const FIT_VOICES = ')[1].split(';')[0].replace(',\n}', '\n}'))
    for n in NAMES:
        patch = next(x['patch'] for x in bank if x['name']==n.replace('-',' ').capitalize()+', model')
        # Count active factory amounts and envelopes. Omit routing IDs,
        # switches, empty modulation slots and defaults for unrelated engines.
        def factory(path,x,site='ui/presets/patches.json'):
            if not isinstance(x,(float,int)) or not x:
                return
            src = EAR,'factory voicing'
            if n=='trombone' and path=='breath':
                src = EAR,'manual revision after listening 7d3ef07d6 GM-MODELS.md:343'
            if (n=='bassoon' and path in ('reed','throat') or
                    n=='contrabassoon' and path in ('pos','damp')):
                src = PHIL,TERMS+' 6e1fc5b62 MODEL_KIT.md double reeds'
            if n in ('trumpet','tuba','french-horn') and path in ('breath','brass'):
                src = EAR,'native MODEL preset 6e1fc5b62, see MODEL_KIT.md'
            add(n,'patch.slide' if path=='slide' else path,x,site,*src)

        def operator(data,prefix,site,bound=()):
            for k in ('pos','posY','posZ','cons','damp','snap','breath','pan','level','fine','sub','vel'):
                if k in data and prefix+k not in bound:
                    factory(('voice.' if not prefix and site=='ui/fit-job.js' else prefix)+k,data[k],site)
            for k,x in data.get('env',{}).items():
                factory(prefix+'env.'+k,x,site)

        bound = voices[n]['bindings'].values() if n in voices else ()
        if n=='contrabassoon':
            operator(patch['ops'][0],'','ui/presets/patches.json')
        else:
            for k,x in patch['instrument']['controls'].items():
                factory(k,x)
            fit = voices[n]
            for op in ('voice','second'):
                operator(fit.get(op,{}),'second.' if op=='second' else '',
                         'ui/fit-job.js',bound)
        for j,lfo in enumerate(patch.get('lfo',[])):
            if lfo.get('depth'):
                for k in ('rate','delay','depth'):
                    factory(f'patch.lfo[{j}].'+k,lfo.get(k))
        for j,mod in enumerate(patch.get('mod',[])):
            if mod['src'] and mod['dst']!='OFF':
                factory(f'patch.mod[{j}].amt',mod['amt'])
        for k in ('slop','player','gain','level','width','glide','accent','drive','grit'):
            if 'patch.'+k not in bound:
                factory('patch.'+k,patch.get(k))
        if patch.get('filter'):
            for k in ('cut','res','keytrack','fenv'):
                factory('patch.'+k,patch.get(k))


# Pinned line exclusions for dispatch, buffering, random seeds, unrelated
# voices and interpolation. The original expressions stay in the source.
OMIT = {
    'Brass.cpp': {80,83,84,243,266,296,352,467,577,695,716,717,718,741,800,823,851,979,1015},
    'Reed.cpp': {228,249,260,261,263,264,271,278,328,329,330,413,414,699},
    'KindVoice.cpp': {190,194,195,203,224,230,333,379,391,400},
    'Performer.h': {16,22,24,194,216},
    'Players.h': {14,31,57,62,63},
    'Bore.h': {82,87,91,123,177},

}


# Pure filter, interpolation and oscillator arithmetic on the pinned revision.
OMIT['Brass.cpp'].update({222,232,256,346,492,500,501,588,705,707,740,856,918,927,950,952,953})
OMIT['Reed.cpp'].update({311,468,480,497,501,505,583,635,641,643,656})


def syntax_free(code):
    code = re.sub(r'\[[^]]*\]|0x[\da-fA-F]+u?|".*?"|for *\([^)]*\)|\.toss\(\d+\)','',code)
    code = re.sub(r'\b(?:wave|model|mi|horn|mu|mute|mode|i|N|part) *[!=<>]+ *\d+\b','',code)
    code = re.sub(r'(?:\?|:) *[234] *(?=[:;])|\b77 \* i|& 48|3 - 2 \* x','',code)
    code = re.sub(r'/ 1000?\b|3 - 4 \* sn \* sn|2-k_|2 \* S.wall','',code)
    return code.replace('std::min(o.wave, 9)','').replace('pow(2.0,','pow(')


def block(name,needle,enclosing=False):
    """Take a whole definition, including assignments moved within its braces."""
    source = lines(name)
    start, = [i for i,s in enumerate(source) if needle in s]
    start -= int(enclosing)
    assert '{' in source[start]
    depth = 0
    for i in range(start,len(source)):
        code = source[i].split('//')[0]
        depth += code.count('{')-code.count('}')
        if not depth:
            return start+1,i+1
    raise ValueError(needle)


# The repeated arm of a min/max is the same bound. Match the whole
# expression (including a scale or offset), never a set of values per line.
ATOM = r'(?:[\w.]+(?:\([\w. +\-]+\)|\[\w+\])?)'
BOUND = rf'-?{ATOM}(?:\s*[-+*/]\s*{ATOM})*'


def unique_bounds(code):
    # min(a * k, b * m), including cast expressions such as float(n - 8)
    code = re.sub(rf'({BOUND})\s*[<>]=?\s*({BOUND})\s*\?\s*\1\s*:\s*\2(?![\w.])',
                  r'minmax(\1, \2)',code)
    code = re.sub(rf'([<>]=?\s*({BOUND})\s*\?\s*)\2(?=\s*:)',r'\1_',code)
    code = re.sub(rf'([<>]=?\s*({BOUND})\s*\?\s*{ATOM}\s*:\s*)\2(?![\w.])',r'\1_',code)
    code = re.sub(rf'(if\s*\(\s*({ATOM})\s*[<>]=?\s*({BOUND})\s*\)\s*\2\s*=\s*)\3(?=;)',r'\1_',code)
    # A ramp reuses its threshold as the zero point.
    code = re.sub(rf'(({ATOM})\s*[<>]=?\s*(-?[\d.]+f?)\s*\?\s*[^;]*?)(?:\2\s*-\s*\3|\3\s*-\s*\2)(?![\w.])',r'\1_',code)
    # A normalised attack or slide ends at the same time as its guard.
    code = re.sub(r'(([\w.]+)\s*<\s*([\d.]+f?)\b[^;?]*?\b\2\s*/\s*)\3\b',r'\1_',code)
    # A piecewise curve subtracts the knee and adds it back, sometimes
    # in several branches. Preserve any independently chosen slope.
    code = re.sub(r'(if \((\w+) > ([\d.]+)\) [{][^;]*\(\2 - )\3(\)[^;]*;[^;]*\* \()\3(?= \+)',
                  r'\1_\4_',code)
    for var,knee in re.findall(r'std::min\(([\w.]+), ([\d.]+f?)\)',code):
        code = code.replace(f'{var} - {knee})', f'{var} - _)')
    code = re.sub(r'(([\w.]+) >= ([\d.]+) \? 0 : \2 <= 0 \? 1 : \(_\) / )\3\b',r'\1_',code)
    return code


def conversion(code,v):
    if v in (1200,440,69,12) and any(z in code for z in ('log2','pow(2','exp2','dev / 12')):
        return 'equal temperament'
    if v==.5 and re.search(r'\bint\(.*(?:\+ 0\.5|\? 0\.5 : -0\.5)',code):
        return 'round to nearest integer'
    if (v in (6.2831853,.1151293) or v==10 and 'pow(10.' in code
            or v in (20,40) and f'/ {int(v)}' in code and 'pow(10.' in code):
        return 'phase / decibel conversion'
    if v==180 and 'PI /' in code:
        return 'degrees to radians'
    if v==2 and ('C_AIR' in code or '3e-5' in code):
        return 'round trip acoustic path'
    if v in (.01,.02) and 'C_AIR' in code:
        return 'centimetres to metres, round trip for .02'
    if v==.01 and 'o.cons*' in code:
        return 'percent to fraction'
    if v==.7071 and 'sin(' in code:
        return 'Butterworth Q'
    if (v<=.001 or .99999<v<1) and re.search(r'[<>]=?\s*-?(?:1e-\d+|0?\.0+\d+|0?\.99999\d*)f?\b',code):
        return 'numerical threshold'
    if v==.6180339887498949:
        return 'golden section search'
    if v==2.449 and 'uni()' in code:
        return 'unit variance triangular noise'
    if v==.5 and any(x in code for x in ('S.o1 + core(', 'S.y + S.lower', 'S.y-S.y1')):
        return 'arithmetic mean'
    if v==48000:
        return 'reference sample rate'


def coefficients():
    # Remaining model equations. Omit state storage, indices, seeds and arithmetic identities.
    own_start,own_end = block('Touch.h','void own(')
    ranges = {
        'Brass.cpp': ('brass', [(73,73),(79,80),(83,84),(96,96),(111,111),(220,285),
            (294,472),(474,758),(762,787),(797,1036)]),
        'Reed.cpp': ('reeds', [(165,178),(184,221),(223,288),(292,292),(297,299),
            (301,486),(496,497),(499,760)]),
        'KindVoice.cpp': ('all', [(126,128),(134,136),(172,238),(325,342),
            (375,405),(411,417)]),
        'Players.h': ('brass-section',[(14,80)]),
        'OneBreath.h': ('all', [(23,24),(29,31),(55,55),(74,81)]),
        'Bore.h': ('all',[(18,50),(80,129),(144,205)]),
        'Touch.h': ('all',[(27,27),(own_start,own_end),(81,125),
                            block('Touch.h','inline Held held('),(183,195)]),
        'Performer.h': ('all',[(16,24),(160,167),(184,226)]),
        'Family.h': ('all',[(14,17)]),
        'Radiation.h': ('all',[(17,17)])}
    breath_start,breath_end = block('KindVoice.cpp','const double t=c.clock;', enclosing=True)
    for name,(scope,intervals) in ranges.items():
        for l,raw in enumerate(lines(name),1):
            if not any(a<=l<=b for a,b in intervals):
                continue
            code = raw.split('//')[0].strip()
            if not code or code.startswith('#') or 'brassFit' in code:
                continue
            if l in OMIT.get(name,()):
                continue
            if name=='Reed.cpp':
                # The alternate cylinder, bagpipe and uilleann paths are
                # outside the saxophone and paired-reed profiles.
                code = re.sub(r'S\.cyl (?:&& caneSetting == 0 )?\? [^:]+ : ', '', code)
                code = code.replace('uilleann ? 86 : ', '')
            if name=='Brass.cpp' and l==476:
                code = code.split(': std::min')[-1]
            if name=='OneBreath.h' and l==30:
                code = code.split(', FLUGEL')[0]
            if name=='KindVoice.cpp':
                code = code.replace('piped(o) ? .42f : ','').replace('piped(o) ? .040f : ','').replace('pipe ? .9f : ','')
            if name=='KindVoice.cpp' and l==189:
                code = code.split(', CLARINET')[0]
            if (name=='Brass.cpp' and l in (111,797)) or (name=='KindVoice.cpp' and l in (183,184,206)):
                continue
            if name=='Reed.cpp' and 'if (contra) fc *=' in code:
                boost,start,ramp = numbers(code)[1:-2]
                for key,x in [('upper cutoff boost',boost),('boost start',start),('boost ramp',ramp)]:
                    add('contrabassoon',key,x,f'{name}:{l}',PHIL,
                        TERMS+' hand scaling 6e1fc5b62 MODEL_KIT.md double reeds',
                        '' if key=='upper cutoff boost' else 'semitones')
                continue
            expression = syntax_free(unique_bounds(code))
            loc = f'{name}:{l}'
            for j,x in enumerate(numbers(expression)):
                v = abs(float(x))
                if v in (0,1) or v>100000 or v==2 and 'PI' in code:
                    continue
                origin,src = EAR,'design or untraced'
                math = conversion(code,v)
                if math:
                    origin,src = PH,math
                if name=='Bore.h' and v==345:
                    origin,src = PH,'air at room temperature WIND.md 3.1'
                if v==3e-5:
                    origin,src = PAPER,'Fletcher and Rossing viscothermal loss WIND.md 2'
                if name=='Brass.cpp' and l==650 and v in (1.2,142):
                    origin,src = PH,'air nonlinearity and bulk modulus Brass.cpp:642'
                if name=='Reed.cpp' and ('S.scoop =' in code or 'S.kScoop =' in code and v==.1):
                    origin,src = EAR,'recording-informed scoop, source untraced WIND.md 7.2'
                if name=='Reed.cpp' and ('S.swell =' in code or 'S.swellK =' in code):
                    origin,src = EAR,'recording-informed attack, source untraced Reed.cpp:347'
                if name=='Brass.cpp' and l==757 and v==3200:
                    origin,src = OPEN,'iowa WIND.md 15'
                if origin==EAR:
                    if name=='KindVoice.cpp' and breath_start<=l<=breath_end:
                        origin,src = OPEN,'windkit.py via unsteady.py recorded, hand scaling WIND.md 14'
                        if 'swell' in code or 'pulse' in code:
                            src += ' (paired reed adaptation ef42974e7)'
                    elif name=='KindVoice.cpp' and (l<=136 or 180<=l<=236):
                        origin,src = transfer('repeats / tremble' if l>=189 else 'phrases')
                    elif name=='Brass.cpp' and 812<=l<=822:
                        origin,src = transfer('tremble')
                    elif name=='Touch.h' and (own_start<=l<=own_end or l>=144):
                        origin,src = transfer('tremble' if l>=181 else 'held')
                target = scope
                if name=='Brass.cpp' and l==734: target='muted-trumpet'
                if name=='Brass.cpp' and 708<=l<=712: target='french-horn'
                add(target,f'{loc}#{j+1}',x,loc,origin,src,reason=code[:105].rstrip())
    for name,l,ids in [('Brass.cpp',797,BRASS),('KindVoice.cpp',183,BRASS),
                       ('KindVoice.cpp',184,BRASS),('KindVoice.cpp',206,range(8))]:
        for key,data in re.findall(r'(\w+)\[\d+\]\s*=\s*\{([^}]+)',lines(name)[l-1]):
            for j,x in enumerate(numbers(data)):
                if key=='MOUTH':
                    n = 'brass'
                elif j in ids:
                    n = NAMES[j if key=='OPEN' else 8+BRASS.index(j)]
                else:
                    continue
                add(n,key+f'[{j}]',x,f'{name}:{l}',*transfer('tremble' if name=='Brass.cpp' else 'held / repeats'))
    keeps = table('Touch.h',181)
    assert len(keeps)==5
    for i,x in enumerate(keeps):
        # Keep the flugelhorn entry visible but outside the fourteen voices.
        name = NAMES[8+BRASS.index(i)] if i in BRASS else 'flugelhorn'
        add(name,f'KEEPS[{i}]',x,'Touch.h:181',*transfer('tremble'),
            reason='outside wind inventory' if i not in BRASS else '',status='out of scope' if i not in BRASS else 'unchanged')
    groups = re.findall(r'[{]([^{}]*)[}]',lines('Brass.cpp')[110])
    for i in BRASS:
        n = NAMES[8+BRASS.index(i)]
        if not groups[i]:
            continue
        # No recorded tuba phrase. The horn study and listening guided the transfer.
        src = transfer('starts') if n.replace('-',' ') in spread.START_PHRASES else (
            EAR,'hand transfer without matching phrase WIND.md 21')
        for key,x in zip(('apart','later','latest'),numbers(groups[i]),strict=True):
            add(n,'OWN_START.'+key,x,'Brass.cpp:111',*src)


def inventory_csv():
    rows.clear()
    inputs()
    body()
    tables()
    player()
    coefficients()
    assert len(set((r[0],r[1]) for r in rows))==len(rows)
    f = io.StringIO()
    out = csv.writer(f,lineterminator='\n')
    out.writerow('instrument constant location units trunk origin source open_sources total files notes interior span_dB estimate low high final after status note'.split())
    out.writerows(rows)
    return f.getvalue()


if __name__=='__main__':
    (LAB/'wind_constants.csv').write_text(inventory_csv())
    for j in (5,-3):
        print(Counter(r[j] for r in rows if r[-2] not in ('unused','out of scope')))
    print(Counter(r[-2] for r in rows))
