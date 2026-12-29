"""Regenerate the scalar inventory from the pinned trunk and the recording-level estimates."""
import csv
import json
import re
import sys
from collections import Counter, defaultdict
from functools import cache

from wind_origin import BRASS, fields, trunk, pinned
from wind_sources import LAB, NAMES
from wind_onsets import TIMES, FAMILIES

PH, PAPER, EAR, OPEN, CLOSED = 'physics','paper','ear','open recording','closed material'
CD = 'CD 08a561187 acoustic_calibration.md'
PHIL = 'Philharmonia (own terms)'
rows = []
estimates = defaultdict(dict)
tests = defaultdict(list)


@cache
def lines(name):
    return trunk(name).splitlines()


def numbers(code):
    text = code.split('//')[0]
    return re.findall(r'(?<![\w.])[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?(?=f?\b)',text)


def table(name,start):
    return numbers(lines(name)[start-1].split('=',1)[-1])


def inputs(review):
    for file in ('wind_estimates.csv','wind_secondary.csv'):
        with (LAB/file).open() as f:
            for r in csv.DictReader(f):
                estimates[r['instrument'],r['field']][r['file']] = (r['source'],float(r['estimate']))
    with (LAB/'wind_onsets.csv').open() as f:
        for r in csv.DictReader(f):
            for t in TIMES:
                estimates[r['instrument'],r['dynamic']+str(t)][r['file']] = ('tiny',float(r[str(t)]))
    if '--final' in sys.argv:
        with (LAB/'wind_combined.csv').open() as f:
            for r in csv.DictReader(f):
                tests[r['trial']].append(r['status'])
    if review or '--final' in sys.argv:
        with (LAB/'wind_edges.csv').open() as f:
            for r in csv.DictReader(f):
                tests[r['trial']].append(r['status'])


def add(n,key,value,where,origin,source,unit='',reason=''):
    value = float(value)
    after, new, status = origin,value,'unchanged'
    lo = hi = edge = ''
    evidence = estimates[n,key]
    ids = ' '.join(sorted(set(s for s,x in evidence.values())))
    if origin==CLOSED:
        if evidence:
            values = [x for s,x in evidence.values()]
            lo,hi = min(values),max(values)
        if len(evidence)<2:
            status = 'open work'
            reason = reason or ('no solo recording' if n=='contrabassoon' else 'fewer than two usable files')
        elif lo<=value<=hi:
            after,status = OPEN,'supported'
        else:
            edge = min(max(value,lo),hi)
            trial = tests[n+'.'+key]
            if n=='saxophones':
                status,reason = 'open work','shared with non-target pipes (KindVoice.cpp:391)'
            elif n=='double reeds':
                # All affected knots end before the paired pressure path starts.
                assert int(re.search(r'\d+',key)[0])<=65
                after,new,status,reason = OPEN,edge,'edge','zero depth through 120 ms (KindVoice.cpp:390)'
            elif not trial:
                status = 'test edge'
            elif set(trial)=={'pass'}:
                after,new,status = OPEN,edge,'edge'
            else:
                status,reason = 'open work','outside tolerance ('+('wind_combined.csv' if len(trial)>1 else 'wind_edges.csv')+')'
    rows.append([n,key,where,unit,value,origin,source,len(evidence),ids,lo,hi,edge,new,after,status,reason])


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
                add(n,f'caneCorrection[{j}]',x,f'Reed.cpp:{l}',PH,source,'cents')
    for i,b in enumerate(BRASS,8):
        n = NAMES[i]
        l = 54+b
        data = numbers(lines('Brass.cpp')[l-1].replace('true','1').replace('false','0'))
        keys = 'fOpen fOpenB splitKey lo hi maxV slide fBell fPop qPop fd fd2 fdB fd2B kLoss len bpot width pm'.split()
        assert len(data)==len(keys)
        for key,x in zip(keys,data):
            src = EAR,'Brass.cpp:38 original design ab1ede2b6'
            if key in fields(i): src = CLOSED,CD
            elif key.startswith('fOpen') or key.startswith('fd'): src = PH,'ET pedal / harmonic alignment tools/brass_bore.mjs'
            elif key in ('lo','hi'): src = EAR,'WIND.md 3.3 orchestration range'
            elif key in ('maxV','slide','len'): src = EAR,'Brass.cpp:38 nominal instrument ab1ede2b6'
            u = 'Hz' if key.startswith('f') else dict(kLoss='Np/sqrt(Hz)',len='m',pm='kPa',lo='MIDI',hi='MIDI').get(key,'')
            add(n,key,x,f'Brass.cpp:{l}',*src,u)
        for key,l in [('BELL_R',69),('ENDS',114),('SHAKES',473),('BODY_HZ',759),('BODY_Q',760),('BODY_DB',761)]:
            src = (EAR,'catalogue diameters Brass.cpp:66') if l==69 else (EAR,'design after WIND.md 9 and PLAYER.md')
            add(n,key,table('Brass.cpp',l)[b],f'Brass.cpp:{l}',*src)
        for j,x in enumerate(table('Brass.cpp',287+b)):
            add(n,f'STEADY[{j//3}][{j%3}]',x,f'Brass.cpp:{287+b}',PH,'whole engine ET deviation WIND.md 15','cents')


def tables():
    rad = json.loads(pinned('tools/fit/radiation.json'))
    for family,header,indices,bank in [('WIND','ReedTune.h',range(8),'REED_RAD'),('BRASS','BrassTune.h',BRASS,'BRASS_RAD')]:
        fit = json.loads(pinned(f'tools/fit/fitted/{family}.json'))
        for i,b in enumerate(indices,0 if family=='WIND' else 8):
            n = NAMES[i]
            src = (CLOSED,PHIL+' '+('f09187dc7' if i==5 else '6d0605c30')) if i in (5,7) else (
                OPEN,{2:'vcsl',3:'mtg'}.get(i,'iowa')+' windkit.py tasks / tonefit.py')
            for key,obj in fit['params'].items():
                for end,x in zip(('lo','hi'),obj['rows'][b]):
                    origin = src
                    if family=='WIND' and key in ('RAD','BELLW','LIPHOLD') or family=='BRASS' and key in ('HOLD','ACCENT','RADS') and x in (0,1):
                        origin = EAR,'fixed/default or pitch servo WIND.md 10'
                    if key=='NOISE' and i==5: origin = EAR,'7d3ef07d6 manual revision'
                    if key=='EDGE' and x==0: origin = EAR,'disabled'
                    add(n,key+'.'+end,x,f'FitTables.h {family}_{key}[{b}]',*origin,
                        reason='single dynamic, cannot measure velocity law' if i==5 and key in ('GAMV','DYNV','ZDYN') else '')
            for j,x in enumerate(fit['keys']['TUNE']['keys'][b]):
                add(n,f'{family}_TUNE[{j}]',x,f'FitTables.h row {b}',PH,'synthetic ET error and endpoint padding FIT.md 5','cents')
            if i<4 or family=='BRASS':
                for key in (['TUNE'] if family=='WIND' else ['TUNE','LIPR']):
                    l = next(j for j,s in enumerate(lines(header),2) if 'float '+key+'[' in s)+b
                    values = table(header,l)
                    assert len(values)==(35 if i<4 else 48)
                    for j,x in enumerate(values):
                        add(n,key+f'[{j}]',x,f'{header}:{l}',PH,'synthetic pitch / slot centre '+header+':1')
            row = rad[bank][b]
            where = f'RadiationTables.h {bank}[{b}]'
            add(n,'radiation.gain',row['gain'],where,EAR,'engine loudness target tonefit.py --tune')
            add(n,'bands',len(row['bands']),where,EAR,'six-stage topology tonefit.py')
            for j,band in enumerate(row['bands']):
                for key,x in zip(('type','hz','db','q'),band):
                    source = (EAR,'fixed filter topology tonefit.py') if key=='type' or key=='q' and j<2 else src
                    add(n,f'band{j}.{key}',x,where,*source)


def player():
    for j,t in enumerate(TIMES):
        add('all','gestureMs'+str(j),t,'GestureFit.h:4',EAR,'fit_gestures.py analysis grid','ms')
    for i,n in enumerate(FAMILIES.values()):
        for u,d in enumerate(['soft','firm']):
            l = 23+4*i+u
            for t,x in zip(TIMES,table('GestureFit.h',l)):
                add(n,d+str(t),x,f'GestureFit.h:{l}',CLOSED,PHIL+' fit_gestures.py','relative RMS')
    bank = json.loads(pinned('ui/presets/patches.json'))
    voices = json.loads(pinned('ui/fit-job.js').split('const FIT_VOICES = ')[1].split(';')[0].replace(',\n}', '\n}'))
    for n in NAMES:
        patch = next(x['patch'] for x in bank if x['name']==n.replace('-',' ').capitalize()+', model')
        controls = patch.get('instrument',{}).get('controls',{})
        if n=='contrabassoon':
            controls = patch['ops'][0]
        def walk(d,path,site='ui/presets/patches.json'):
            if isinstance(d,(int,float)):
                src = EAR,'factory voicing'
                if n=='bassoon' and path in ('reed','throat') or n=='contrabassoon' and path in ('pos','damp'):
                    src = CLOSED,PHIL+' MODEL_KIT.md:104'
                add(n,'patch.slide' if path=='slide' else path,d,site,*src)
            elif isinstance(d,dict):
                for k,x in d.items(): walk(x,path+'.'+k if path else k,site)
            elif isinstance(d,list):
                for j,x in enumerate(d): walk(x,path+f'[{j}]',site)
        walk(controls,'')
        if n in voices:
            # Include the operator envelope and unbound controls. The section
            # drives two different horns. Do not count bound defaults twice.
            fit = voices[n]
            for op in ('voice','second'):
                for name,v in fit.get(op,{}).items():
                    path = ('second.' if op=='second' else '')+name
                    if path in fit['bindings'].values(): continue
                    if name in ('wave','env','pos','posY','posZ','cons','damp','snap','breath','pan',
                                'level','fine','sub','vel','detune','unison','bend','keytrack'):
                        walk(v,op+'.'+name,'ui/fit-job.js')

        for k in ['lfo','mod','slop','player','gain','level','width','cut','res','glide','accent','keytrack','drive','grit','filter','menv','fenv']:
            if k in patch: walk(patch[k],'patch.'+k)


def coefficients():
    # Remaining model equations. Omit state storage, indices, seeds and arithmetic identities.
    ranges = {
        'Brass.cpp': ('brass', [(73,73),(79,80),(83,84),(96,96),(111,111),(220,285),
            (294,472),(474,758),(762,787),(797,1036)]),
        'Reed.cpp': ('reeds', [(39,39),(165,221),(223,288),(292,293),(297,299),
            (301,486),(496,497),(499,760)]),
        'KindVoice.cpp': ('all', [(126,128),(134,136),(142,142),(172,238),(325,342),
            (375,405),(411,417)]),
        'Players.h': ('brass-section',[(14,80)]),
        'OneBreath.h': ('all', [(23,24),(29,31),(55,55),(74,81)]),
        'Bore.h': ('all',[(18,50),(80,129),(144,205)]),
        'Touch.h': ('all',[(27,27),(81,125),(144,157),(189,195)]),
        'Performer.h': ('all',[(16,24),(160,167),(184,226)]),
        'Family.h': ('all',[(14,17)]),
        'Radiation.h': ('all',[(17,24)])}
    for name,(scope,intervals) in ranges.items():
        for l,raw in enumerate(lines(name),1):
            if not any(a<=l<=b for a,b in intervals):
                continue
            code = raw.split('//')[0].strip()
            if not code or code.startswith('#') or 'brassFit' in code:
                continue
            if name=='OneBreath.h' and l==30:
                code = code.split(', FLUGEL')[0]
            if name=='KindVoice.cpp' and l==189:
                code = code.split(', CLARINET')[0]
            if (name=='Brass.cpp' and l in (111,797)) or (name=='KindVoice.cpp' and l in (183,184,206)):
                continue
            if name=='Reed.cpp' and l==283:
                add('contrabassoon','upper cutoff boost',.44,'Reed.cpp:283',CLOSED,PHIL+' MODEL_KIT.md:104')
                add('contrabassoon','boost start',12,'Reed.cpp:283',EAR,'6e1fc5b62','semitones')
                add('contrabassoon','boost ramp',4,'Reed.cpp:283',EAR,'6e1fc5b62','semitones')
                continue
            code = re.sub(r'\[\d+\]|0x[\da-fA-F]+u?|".*?"','',code)
            loc = f'{name}:{l}'
            for j,x in enumerate(numbers(code)):
                v = abs(float(x))
                if v in (0,1) or v>100000 or v==2 and '2'==x and 'PI' in code:
                    continue
                origin,src = EAR,'design or untraced'
                if v in (1200,440,69,12) and any(z in code for z in ('log2','pow(2','exp2','1200','440')):
                    origin,src = PH,'equal temperament'
                if v in (6.2831853,.1151293) or name=='Radiation.h' and v==40:
                    origin,src = PH,'phase / decibel conversion'
                if name=='Bore.h' and v==345:
                    origin,src = PH,'air at room temperature WIND.md 3.1'
                if v==3e-5:
                    origin,src = PAPER,'Fletcher and Rossing viscothermal loss WIND.md 2'
                if name=='Brass.cpp' and l==650 and v in (1.2,142):
                    origin,src = PH,'air nonlinearity and bulk modulus Brass.cpp:642'
                if name=='Brass.cpp' and l==757 and v==3200:
                    origin,src = OPEN,'iowa WIND.md 15'
                if (name=='KindVoice.cpp' and 180<=l<=235) or (name=='Brass.cpp' and 812<=l<=822):
                    if origin==EAR: src='hand scaling after spread.py (includes phil) PLAYER.md'
                target = scope
                if name=='Brass.cpp' and l==734: target='muted-trumpet'
                if name=='Brass.cpp' and 708<=l<=712: target='french-horn'
                add(target,f'{loc}#{j+1}',x,loc,origin,src,reason=code[:105])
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
                add(n,key+f'[{j}]',x,f'{name}:{l}',EAR,'hand scaling after spread.py (includes phil) PLAYER.md')
    for i,x in enumerate(table('Brass.cpp',111)):
        add(NAMES[10+i//3],'OWN_START.'+['apart','later','latest'][i%3],x,'Brass.cpp:111',
            EAR,'hand scaling after spread.py (includes phil) PLAYER.md')


def write():
    assert len(set((r[0],r[1]) for r in rows))==len(rows)
    with (LAB/'wind_constants.csv').open('w') as f:
        out = csv.writer(f,lineterminator='\n')
        out.writerow('instrument constant location units trunk origin source files open_sources low high edge final after status note'.split())
        out.writerows(rows)
    for j in (5,13,14):
        print(Counter(r[j] for r in rows))


if __name__=='__main__':
    inputs('--review' in sys.argv)
    body()
    tables()
    player()
    coefficients()
    write()
