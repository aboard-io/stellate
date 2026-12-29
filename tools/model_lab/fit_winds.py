"""Physics seed -> fit -> choose. The final comparison has a separate entry point."""
import argparse
import json
import numpy as np
from scipy.optimize import least_squares
from wind_sources import LOW, MID, NAMES, TOP, WORK, approved
from wind_notes import measure, synth, references, w, SR, db, level
from wind_tables import DATA, write
from collections import defaultdict

# Lattice or flare corner for each size. Fit broad radiation lobes, never individual notes.
CORNER = dict(zip(NAMES, [1300,1020,800,610,1800,1200,760,380,1520,875,780,540,1400]))


def response(freq, bands):
    z = np.exp(-2j*np.pi*freq/SR)
    out = np.zeros_like(freq)
    for kind,h,d,q in bands:
        a = 10**(d/40)
        b = 2*np.pi*h/SR
        c, alpha = np.cos(b), np.sin(b)/(2*q)
        if kind==0:
            u = 1-2*c*z+z*z
            v = alpha*(1-z*z)
            ratio = (u+v*a)/(u+v/a)
        else:
            # Low shelf. Reflect frequency and z for a high shelf.
            if kind==2: c = -c
            t = -z if kind==2 else z
            u = (a+1)*(1+t*t)-2*(a+1)*t*c
            v = (a-1)*c*(1+t*t)-2*(a-1)*t
            r = 2*np.sqrt(a)*alpha*(1-t*t)
            ratio = a*(u-v+r)/(u+v+r)
        out += 20*np.log10(abs(ratio))
    return out


def solve(name, train, choose):
    def arrays(rows):
        a,b = [np.array([x[i]['harmonics'] for x in rows]) for i in (0,1)]
        f = np.array([x[0]['hz'] for x in rows])[:,None]*np.arange(1,13)
        weight = np.clip((np.maximum(a,b)+54)/30,.05,1)*(f<11000)
        return a,b,f,weight
    def residual(data,bands):
        a,b,f,weight = data
        p = b+response(f,bands)
        # Eliminate the unknown recording gain independently on each note.
        def norm(x):
            return np.maximum(-48,x-db(np.sum(10**(x/10),axis=1,keepdims=True)))
        return (norm(p)-norm(a))*np.sqrt(weight)
    fit, val = arrays(train), arrays(choose)
    best = None
    # Fixed spacing. One broad peak, with a possible upper loss shelf.
    # Smooth priors on gain, no search over centers or pegged gains.
    for n in (1,2):
        center = CORNER[name]*(.7 if name in ('bassoon','oboe') else 1)
        def design(x):
            if name=='muted-trumpet':
                return [[1,480.,-5.+x[0],.7],[0,1700.,5.+x[1],1.45],[2,4900.,-3.+x[2],.7]]
            return [[0,center,x[0],.9],[2,3.*center,x[1],.7]][:n]
        def loss(x):
            return np.r_[residual(fit,design(x)).ravel()/np.sqrt(len(train)),1.35*x,.42*x**2,.14*x**3]
        x = least_squares(loss,np.zeros(3)).x
        bands = [[t,round(h,1),round(float(g),2),q] for t,h,g,q in design(x)]
        score = np.mean(abs(residual(val,bands)))+.045*n
        if best is None or score<best[0]: best = score,bands
    return best[1]


def read(group):
    if group not in ('fit','choose'): raise ValueError(group)
    return {tuple(k):r for k,r in json.loads((WORK/(group+'.json')).read_text())}


def spread(notes):
    by = defaultdict(list)
    for k,r in notes.items():
        if k[3]=='held' or r['clarity']<.5 or abs(r['cents'])>75: continue
        by[k[:4]].append([np.median(r['partial_ms'][:6]),r['level'],r['brightness'],r['cents']])
    return [np.std(x,axis=0) for x in by.values() if len(x)>1]


def shape(pairs,notes):
    # Share measured scatter only inside a family with no repeated takes.
    ref,sim = zip(*pairs)
    def median(rows,field):
        return np.nanmedian(np.array([r[field] for r in rows],float))
    def rise(rows):
        return np.median([.5*r['rise_ms']+.5*np.median(r['partial_ms'][:6]) for r in rows])
    def motion(rows):
        l = np.array([r['level'] for r in rows])
        b = np.array([r['brightness'] for r in rows])
        return np.mean((l-l.mean())*(b-b.mean()))/(l.var()+9)
    attack = ((rise(ref)+15)/(rise(sim)+15))**.65
    scoop = 1+(median(sim,'scoop')-median(ref,'scoop'))/36
    drive = 1+.12*(motion(ref)-motion(sim))+.022*(median(ref,'bloom')-median(sim,'bloom'))
    sd = np.median(spread(notes),axis=0)
    return dict(attack=round(float(np.clip(attack,.65,1.65)),3),
                scoop=round(float(np.clip(scoop,.28,1.6)),3),
                drive=round(float(np.clip(drive,.8,1.2)),3),
                spread=np.round(np.minimum([.26,.95,.07,.85],sd*[.018,.32,.04,.11]),3).tolist())


def fit(body):
    groups = []
    for group in ('fit','choose'):
        refs = read(group)
        pairs = defaultdict(list)
        keys = [k for k in refs if k[3]=='held' or k[0]=='english-horn']
        for key,x in synth('engine',keys):
            n,k,v = key[:3]
            pairs[n].append((refs[key],measure(x,k)))
        groups.append(pairs)
    refs = read('fit')
    for n in NAMES[:-1]:
        if n=='contrabassoon':
            parent = body['bassoon']
            body[n].update({k:parent[k] for k in ('attack','drive','scoop','spread')})
            bands = [[t,round(h/2,1),g,q] for t,h,g,q in parent['bands']]
        else:
            source = n if n in ('oboe','english-horn','tuba') else (
                'baritone-sax' if 'sax' in n else 'oboe' if n=='bassoon' else 'trumpet')
            notes = {k:r for k,r in refs.items() if k[0]==source}
            body[n].update(shape(groups[0][n],notes))
            bands = solve(n,groups[0][n],groups[1][n])
        body[n]['bands'] = bands
        print(n,bands,body[n]['attack'],body[n]['scoop'],body[n]['drive'],flush=True)


def balance(body, adjust):
    keys = [(n,MID[n]+k,100) for n in NAMES for k in (-4,-2,0,2,4)]
    before,after = [np.array([level(x) for _,x in synth(e,keys)]).reshape(len(NAMES),-1)
                    for e in ('before','engine')]
    for n,a,b in zip(NAMES,before,after):
        delta = .5*(np.median(b)-np.median(a)+b[2]-a[2])
        print(n,'v100',np.round([np.median(a),np.median(b),delta,b[2]-a[2]],2))
        if adjust:
            if n=='brass-section':
                delta -= np.mean([np.median(y)-np.median(x) for x,y in zip(before[8:10],after[8:10])])
            body[n]['gain'] = float('%.5g'%(body[n]['gain']*10**(-delta/20)))


if __name__=='__main__':
    p = argparse.ArgumentParser()
    p.add_argument('action',choices=['fit','balance','check'])
    action = p.parse_args().action
    approved()
    body = json.loads(DATA.read_text())
    if action=='fit': fit(body)
    if action!='fit': balance(body,action!='check')
    if action!='check': write(body)
