"""Single-coordinate inversions of the historical CD edits. No edits to the runtime."""
import csv
import json
import os
import re
import subprocess
import sys
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor

import numpy as np

from wind_sources import ROOT, LAB, NAMES, approved
from wind_notes import render

OUT = ROOT/'build/winds3'
PROBE = OUT/'probe'
BRASS = [0, 2, 3, 4]
TRUNK = '1d7d4716ede4104b2b80f815fc3e308fd2bef469'


def pinned(path):
    return subprocess.check_output(['git','show',f'{TRUNK}:{path}'],cwd=ROOT,text=True)


def trunk(name):
    return pinned('src/stellate88/'+name)


# 08a561187 vs its parent. For the horn this includes kLoss and bpot.
FIELDS = ['fc', 'bell', 'fr', 'lpHz', 'fBell', 'bpot', 'kLoss', 'qPop']


def fields(i):
    if i < 8:
        return FIELDS[:3 + (i >= 4)]
    return FIELDS[4:6 + (i != 8) + (i == 10)]


# Same tonefit.py domains, separately for each endpoint. Cor anglais stems
# have one assigned velocity and no calibrated microphone gain.
LINE = dict(FC=(.5,1.6), ZETA=(.5,1.8), GAMS=(.6,1.5), APEX=(.35,1.8),
            HIREF=(.1,.85), DAMP=(.4,3), REEDF=(.5,1.5), LEAK=(0,1.5))
EXTRA = {f'{key}.{end}':bounds for key,bounds in LINE.items() for end in ('lo','hi')}
for band in range(6):
    EXTRA[f'band{band}.hz'] = (60, 12000)
    EXTRA[f'band{band}.db'] = (-24,24)
    if band >= 2:
        EXTRA[f'band{band}.q'] = (.4,3)
EXTRA.update(reed=(20,100), throat=(0,120))
FIELDS.extend(EXTRA)


def probe():
    """Compile instrumented copies under build, including private table copies."""
    PROBE.mkdir(parents=True, exist_ok=True)

    # Only Reed needs local copies. The six changed gesture knots are
    # multiplied by zero on the paired path. They never reach this model.
    for name in ('Fit.h','FitTables.h','Radiation.h','RadiationTables.h'):
        (PROBE/name).write_text(trunk(name))
    script = (ROOT/'wasm/build.sh').read_text()
    script = script.replace('$(dirname "$0")/..', str(ROOT))
    script = script.replace('CFLAGS="-I$OBJ', 'CFLAGS="-Isrc/stellate88 -I$OBJ')
    for name in ('Reed', 'Brass'):
        code = trunk(name+'.cpp')
        if name == 'Reed':
            code = code.replace('const Size SIZES', 'Size SIZES').replace('constexpr Size cane', 'Size cane')
            lp = 'static constexpr double lpHz[7]'
            line = next(l for l in code.splitlines() if lp in l)
            code = code.replace(line, '').replace('struct Sax {', line.strip().replace(
                'static constexpr ', '') + '\nstruct Sax {')
            # Expose writable copies only for the cor anglais row.
            code = code.replace('struct Sax {', 'radiation::Table labRad = radiation::REED_RAD[5];\nstruct Sax {')
            code = code.replace(': radiation::REED_RAD[row]', ': row==5 ? labRad : radiation::REED_RAD[row]')
            for key in LINE:
                code = code.replace('struct Sax {', f'fitted::Line lab{key} = fitted::WIND_{key}[5];\nstruct Sax {{')
                code = code.replace(f'fit(fitted::WIND_{key})',
                    f'(row==5 ? fitted::at(lab{key}, double(S.fx)) : fit(fitted::WIND_{key}))')
            setter = '''Size& h = i < 4 ? SIZES[i] : cane[i-4];
    if (j==0) h.fc=x;
    if (j==1) h.bell=x;
    if (j==2) h.fr=x;
    if (j==3) lpHz[i-4]=x;'''
            for field in EXTRA:
                if '.' not in field:
                    continue
                target = re.sub(r'band(\d)', r'Rad.b[\1]', field)
                setter += f'\n    if (j=={FIELDS.index(field)}) lab{target}=float(x);'
        else:
            code = code.replace('const HornDef HORNS', 'HornDef HORNS')
            setter = '''HornDef& h = HORNS[i==8 ? 0 : i-7];
    if (j==4) h.fBell=x;
    if (j==5) h.bpot=x;
    if (j==6) h.kLoss=x;
    if (j==7) h.qPop=x;'''
        code += f'''
namespace s88::kind {{
extern "C" __attribute__((used)) void lab{name}(int i, int j, double x) {{
    {setter}
}}
}}
'''
        (PROBE/(name+'.cpp')).write_text(code)
    script = script.replace('$EMCC $CFLAGS -MMD -MF $OBJ/$1.d -c $SRC/$1.cpp',
                            'case $1 in Brass|Reed) SRC=build/winds3/probe;; esac; '
                            '$EMCC $CFLAGS -MMD -MF $OBJ/$1.d -c $SRC/$1.cpp')
    (PROBE/'build.sh').write_text(script)
    subprocess.run(['sh', PROBE/'build.sh'], check=True, cwd=ROOT, env=dict(
        os.environ, JOBS='4', S88_ENGINE_DIR='build/winds3/probe', EM_CACHE=str(ROOT/'build/emcache')))



# Sweep in physical units, without the CD value as an input. Exclude pinned minima.
# Reference scales are the pre-CD design, except lpHz (no previous pole).
SCALES = [
    [1300,2600,3200], [1000,2200,2700], [800,1800,2300], [560,1300,1800],
    [1650,3100,3700,3300], [1170,1950,3000,2340], [740,1490,2050,1480],
    [460,940,1540,920], [1500], [750], [1000], [500]
]


def grid(i, field):
    if field in EXTRA:
        a,b = EXTRA[field]
        if field.endswith('.hz'):
            return np.round(np.geomspace(a,b,19))
        return np.linspace(a,b,11)
    if field == 'bpot':
        return np.linspace(.1, 1, 19)
    if field == 'qPop':
        return np.linspace(1, 5, 21)
    if field == 'kLoss':
        return np.linspace(.001, .011, 21)
    ref = SCALES[i][fields(i).index(field)]
    return np.round(ref * 2**np.linspace(-1, 1, 17))


def references():
    # Only the fit and choice observations. The old test remains sealed.
    from wind_notes import references as extract, encode
    OUT.mkdir(exist_ok=True, parents=True)
    for group in ['fit','choose']:
        data = extract(group)
        (OUT/(group+'.json')).write_text(json.dumps(list(data.items()),default=encode))


def pool():
    allowed = {(g,n,p):s for g,n,_,_,s,p,h in approved()}
    notes = defaultdict(list)
    for group in ['fit','choose']:
        for (n,k,v,kind,path,index),r in json.loads((OUT/(group+'.json')).read_text()):
            if kind=='short' or r['clarity'] < .5 or abs(r['cents']) >= 75:
                continue
            source = allowed[group,n,path]
            notes[n].append((k,v,source,path,r['harmonics']))
    return notes


def strokes(engine, n, keys, settings=(), mode='measure'):
    jobs = [[n,[[k,v,245,64]],settings] for k,v in keys]
    return render(engine, jobs, mode).reshape(len(keys),-1)


def spectrum(x,k):
    # Integrate around each harmonic of the tracked fundamental, just as on the references.
    from windkit import hz, pitch
    y = x[7200:20200].astype(float)
    f,q = pitch(y,hz(k),48000,1.6)
    if q < .5 or abs(1200*np.log2(f/hz(k))) >= 75:
        return np.full(12, np.nan)
    p = abs(np.fft.rfft(y*np.hanning(len(y)),32768))**2
    bins = np.ceil((np.arange(1,13)[:,None]+[-.38,.38])*f*32768/48000).astype(int)
    return np.array([p[l:r].sum() for l,r in bins])


def normalized(power):
    return np.maximum(-48,10*np.log10(1e-14 + power/power.sum(axis=-1,keepdims=True)))


def invert(arg):
    i,field,rows = arg
    n = NAMES[i]
    keys = sorted(set((k,v) for k,v,*_ in rows))
    samples = grid(i,field)
    by_file = defaultdict(list)
    for k,v,s,path,h in rows:
        by_file[s,path].append((keys.index((k,v)),h))
    spectra = []
    for x in samples:
        control = field if field in ('reed','throat') else FIELDS.index(field)
        trials = strokes('winds3/probe',n,keys,[[i,control,float(x)]])
        spectra.append([spectrum(y,k) for (k,v),y in zip(keys,trials)])
    predicted = normalized(np.array(spectra))
    results = []
    for (s,path), obs in sorted(by_file.items()):
        ix,h = zip(*obs)
        ref = normalized(10**(np.array(h)/10))
        loss = np.mean(abs(predicted[:,ix,:] - ref),axis=2)
        # Use the same observations over the entire sweep. A failed oscillation
        # cannot win by dropping a hard note.
        good = np.isfinite(loss).all(axis=0)
        if not good.any():
            continue
        score = loss[:,good].mean(axis=1)
        j = np.argmin(score)
        if j in (0,len(samples)-1) or np.ptp(score) < .1:
            continue
        results.append([n,field,s,path,int(good.sum()),float(f'{samples[j]:.7g}'),
                        round(score[j],4),round(np.ptp(score),4)])
    print(n,field,len(results),[r[5] for r in results],flush=True)
    return results


def sweep(extra=False):
    notes = pool()
    jobs = [(i,f,notes[n]) for i,n in enumerate(NAMES[:12]) for f in fields(i) if notes[n]]
    if extra:
        jobs = [(6 if f in ('reed','throat') else 5,f,notes[NAMES[6 if f in ('reed','throat') else 5]]) for f in EXTRA]
    with (LAB/('wind_secondary.csv' if extra else 'wind_estimates.csv')).open('w') as file, ThreadPoolExecutor(4) as workers:
        out = csv.writer(file,lineterminator='\n')
        out.writerow(['instrument','field','source','file','notes','estimate','MAE_dB','span_dB'])
        for rows in workers.map(invert,jobs):
            out.writerows(rows)
            file.flush()


if __name__ == '__main__':
    if len(sys.argv)!=2 or sys.argv[1] not in ('probe','extra','references','sweep'):
        sys.exit('Choose probe, references, sweep or extra')
    if sys.argv[1]=='probe':
        probe()
    if sys.argv[1]=='extra':
        sweep(True)
    if sys.argv[1]=='references':
        references()
    if sys.argv[1]=='sweep':
        sweep()
