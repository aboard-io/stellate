"""Regenerate GUITAR's source inventory. No access to recordings or test data."""
import csv
import json
import re
from collections import Counter, defaultdict
from functools import cache

from pluck_origin import HERE, ROOT, check_trunk, profile, evidence, table

PHYSICS, SELF, PAPER = 'physics', 'self-calibration', 'paper'
EAR, OPEN, TERMS, CLOSED = 'ear or untraced', 'open recording', 'open to measure only', 'closed material'
INSTALLED = set('sitar oud koto dulcimer muted harmonics fretless slap pop'.split())
DIRECT = dict(nylon='iowa', steel='martin', electric='fsbs', bass='dark', picked='yr',
              upright='upright', harp='vcsl', ukulele='uke', banjo='ganjo', dantranh='vcsl')
REAL = {'nylon','steel','bass','upright','harp'}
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


@cache
def parents(n):
    spec = next(s for s in (HERE/'derive.py').read_text().splitlines() if s.strip().startswith(n+'=dict('))
    body = re.search("frm='(.*?)'",spec)[1]
    strings = re.search("strings='(.*?)'",spec)
    return body, strings[1] if strings else body


def source(n,k,i,x):
    # These are the inputs to the retained rows, not the replacement priors
    # in today's instruments.py. See d58028439:tools/pluck/instruments.py.
    derived = n not in DIRECT and n not in INSTALLED
    prior = 'derive.py' if derived else 'd58028439 instruments.py / fit.full'
    if (n == 'pop' and k == 'buzz') or (n == 'dulcimer' and k == 'fc' and i == 2):
        return EAR, 'table.py playing setup c1975bef6'
    if k in ('strings','open','scale','len','frets','every','course','courseCents','octave',
             'pickHz','pickQ','relLoss','relMs','polCents','riseK','nMode','struck'):
        if n == 'harmonics' and k in ('open','scale'):
            return PHYSICS, 'second harmonic of .645 m string, d58028439 instruments.py'
        return EAR, prior
    if k == 'pickupM' and not x:
        return EAR, 'acoustic path, fit.full'
    if k == 'lev' and (i == 1 or derived or n in ('electric','steel','picked','ukulele','banjo','muted','harmonics','oud')):
        return SELF, 'fit.loudness, mf render + fixed dynamic offsets where specified'
    if k == 'gainUp' or k == 'gain' and n in REAL | {'oud','electric','picked','pedalsteel'}:
        if n in REAL:
            return OPEN, DIRECT[n]+' mf trend + even.py render correction'
        return SELF, 'even.py synthetic level trend, depends on underlying profile'
    if k == 'buzz' and (n != 'sitar' or i == 1) or k == 'burstDyn' and i == 1:
        return EAR, prior+' contact type/setup or mf reference'
    if k == 'w' and x == 1 and n in ('harp','koto','guqin','guzheng','qanun'):
        return EAR, 'unit relative tension, fit.losses skips string update on every-key anchors'
    if n == 'muted' and k == 'symp':
        return EAR, 'zero prior, multiplicative search d58028439 instruments.py'
    if k == 'glide' and x == 0:
        return EAR, 'disabled or below fit.glide threshold'
    if n in INSTALLED:
        src = 'gb '+n if n != 'sitar' else 'gb sitar2 + sitar (mixed)'
        src += ' d58028439 refs.py:186-197 / fit.py'
        if k == 'gain':
            src += ' + even.py correction of fitted gain'
        if n in ('slap','pop') and k == 'fc' and i == 2:
            src += ' x1.12 table.py c1975bef6'
        if n == 'harmonics' and k == 'fc' and i != 1:
            src += ' extrapolated by fit.unheard'
        return CLOSED, src
    if not derived:
        return OPEN, DIRECT[n]+' fit.py'+(' + even.py correction' if k=='gain' else '')
    body,strings = parents(n)
    base = strings if k in ('la','lb','lc') else body
    if k == 'B0':
        return PHYSICS, 'derive.string, assumed gauge, tension and modulus'
    if k == 'pluckM' and not profile(n)['every'][0] or k == 'fretLoss' and n in (
            'shamisen','pipa','biwa','guqin','cello','dobro','pedalsteel','tumbi'):
        return EAR, 'derive.py design'
    if n == 'dobro' and k in ('mHz','mLoss','mG'):
        return EAR, 'derive.cone, designed resonances'
    src = DIRECT[base]+' via '+base+' scaled by derive.py'
    if k == 'gain':
        src += ' + even.py correction'
    if n in ('mandolin','shamisen') and k in ('fc','w','la','lb','lc','burstDb','R','H','mG'):
        src += ' + fluid ROM polish'
    return OPEN, src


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
                add(n,key,x,f'GuitarTables.h:{start} {k}',*source(n,k,i,x),
                    unit[i] if isinstance(unit,list) else unit,note.strip(),unused)


def factory(add):
    bank = json.loads((ROOT/'ui/presets/patches.json').read_text())
    voices = json.loads((ROOT/'ui/fit-job.js').read_text().split('const FIT_VOICES = ')[1]
                        .split(';')[0].replace(',\n}', '\n}'))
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
                        src = SELF, 'level_presets.cpp render trim'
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


def numbers(text):
    return re.findall(r'(?<![\w.])[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?(?=f?\b)',text.split('//')[0])


def player(add):
    for line in range(285,306):
        row = numbers(lines('Guitar.cpp')[line-1])
        assert len(row)==7
        for j,x in enumerate(row):
            add('nylon',f'nylonVoicing[{line-285}][{j}]',x,f'Guitar.cpp:{line}',OPEN,
                'bodino henkel fit_nylon.py',note='bypassed for nMode>0, Guitar.cpp:427',unused=True)
    for l,key in [(4,'ms'),(43,'soft'),(44,'firm')]:
        row = numbers(lines('GestureFit.h')[l-1])
        assert len(row)==8
        src = (EAR,'fit_gestures.py time grid') if l==4 else (
            TERMS,'phil Philharmonia guitar, fit_gestures.py (no redistribution)')
        for i,x in enumerate(row):
            add('all',f'gesture.{key}[{i}]',x,f'GestureFit.h:{l}',*src,
                'ms' if l==4 else 'relative RMS', 'after onset via StringContact.h:21 during live contact' if i else '')
    ways = 'force hard place loose weakForce weakHard weakPlace fingers pairs under'.split()
    for k,x in zip(ways,numbers(lines('KindVoice.cpp')[103]),strict=True):
        add('except guqin','PICKS.'+k,x,'KindVoice.cpp:104',OPEN if k!='under' else SELF,
            'emily shiny upright vcsl hand transfer, spread.py / PLAYER.md' if k!='under' else
            'stroke loudness compensation, 6f148a60c',unused=k in ('fingers','pairs'))


# Source occurrences, as in wind_constants. Only the model, shared hand,
# contacts and articulation branches used by GUITAR. Skip vector/storage
# widths, random seeds, indices, pure interpolation and the unused feed,
# all-pass and non-modal acoustic paths.
RANGES = {
    'Guitar.h': [(22,25),(28,28)],
    'Guitar.cpp': [(105,105),(111,111),(121,122),(129,130),(140,141),(144,145),
                   (230,230),(260,260),(267,267),(277,278),(323,333),(339,339),
                   (363,368),(376,379),(390,398),(436,444),(452,489),(500,503),(535,536),
                   (544,544),(551,553),(557,560),(566,579),(581,591),(606,606),
                   (610,614),(636,640),(652,675),(689,689),(700,700),(732,734),
                   (735,743),(749,753),(758,759),(768,775),(782,791),(798,801),
                   (858,858),(893,893),(905,906),(913,913),(918,918),(920,920),(933,934),
                   (956,958),(1024,1025),(1034,1054),(1063,1084),(1086,1094),
                   (1099,1103),(1119,1121),(1141,1144),(1158,1158),(1204,1204),
                   (1216,1216),(1225,1225)],
    'StringContact.h': [(19,63),(81,114)],
    'OneSided.h': [(28,28),(38,42),(51,51)],
    'SlideHand.h': [(34,35),(81,82),(88,90),(104,123),(130,132),(139,140)],
    'Touch.h': [(27,27),(33,35),(82,94),(106,121)],
    'Performer.h': [(17,19),(23,23),(41,48),(187,188),(203,203),(219,223)],
    'Engine.cpp': [(806,806),(840,840)],
    'KindVoice.cpp': [(74,76),(133,133),(144,144),(166,166),(323,327),(330,330),(338,339),(352,353),(431,434)]
}


def coefficients(add):
    for file,intervals in RANGES.items():
        for a,b in intervals:
            for l in range(a,b+1):
                code = lines(file)[l-1].split('//')[0].strip()
                expression = re.sub(r'\[[^]]*\]|0x[\da-fA-F]+u?|model == \d+|\.toss\(\d+\)', '', code)
                expression = re.sub(r'i==7|correction\(\d\)|fittedOnset\(9\)|2147483648\.f', '', expression)
                expression = re.sub(r'pow\(2\.0,|2 \* PI|3 - 2 \* x|& 48', '', expression)
                loc = f'{file}:{l}'
                target = 'all'
                if file == 'Guitar.cpp':
                    if l in (363,364,365):
                        target = ('pedalsteel','dobro','guqin')[l-363]
                    elif 376<=l<=379 or 1086<=l<=1094 or l in (790,791,918):
                        target = 'guqin'
                    elif 390<=l<=398:
                        target = 'pedalsteel'
                for j,x in enumerate(numbers(expression)):
                    v = abs(float(x))
                    if v in (0,1) and not (file=='Guitar.cpp' and l==376):
                        continue
                    origin,src = EAR,'design or untraced'
                    if (float(x) in (1200,440,69,12) and ('log2' in code or 'pow(2' in code or '/ 1200' in code)
                            or file=='Guitar.cpp' and l==111 and v==6):
                        origin,src = PHYSICS,'equal temperament / inverse square length'
                    if v in (3.141592653589793,6.283185307179586,6.2831853,.693147,
                             1.7320508,2.449,1.41421356,.1151) or file=='OneSided.h' and l!=28:
                        origin,src = PHYSICS,'phase, power, variance or contact equation'
                    if file=='Guitar.cpp' and (l,v) in ((324,2),(339,4),(462,2),(544,2),(570,2),(575,.5),(639,2),(640,2),(743,2)):
                        origin,src = PHYSICS,'string geometry, energy or filter equation'
                    if ('pow(10' in code and float(x) in (10,20) or x=='1e-3' and 'sr' in code
                            or file=='Guitar.cpp' and l==122 and v==1000):
                        origin,src = PHYSICS,'decibel or time conversion'
                    if file=='Guitar.cpp' and l in (503,535,536) and v==.5:
                        origin,src = PHYSICS,'modal residue'
                    if file=='Guitar.cpp' and l==769 and v==20 and float(x)<0:
                        origin,src = EAR,'hand-set cap informed by Martin, dan tranh and mixed sitar, Guitar.cpp:764'
                    if file=='Guitar.cpp' and l==769:
                        target = {15:'shamisen',22:'biwa',25:'guqin'}.get(v,'derived')
                    add(target,f'{loc}#{j+1}',x,loc,origin,src,note=code)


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
