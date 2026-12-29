"""Physics seed -> fit -> choose. The final comparison has a separate entry point."""
import argparse
import json
import numpy as np
from scipy.optimize import least_squares
from wind_sources import LOW, MID, NAMES, TOP, WORK, approved
from wind_notes import measure, synth, references, w, SR, db, level
from wind_tables import DATA, write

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
    for n in (3,5):
        def design(x):
            corners = [.27,3.2,1.,.52,1.95][:n]
            return [[t,CORNER[name]*r*2**s,g,q] for t,r,s,g,q in
                    zip([1,2,0,0,0],corners,x[n:],x[:n],[.7,.7,.85,1.,1.1])]
        def loss(x):
            err = residual(fit, design(x))
            return np.r_[err.ravel()/np.sqrt(len(train)),.21*x[:n],2*x[n:]]
        bounds = np.r_[[14,12,14,10,10][:n],np.full(n,.5)]
        x = least_squares(loss,np.zeros(n*2),bounds=(-bounds,bounds),loss='soft_l1',f_scale=2.).x
        bands = [[t,round(float(h),1),round(float(g),2),q] for t,h,g,q in design(x)]
        score = np.mean(abs(residual(val,bands)))+.035*n
        if best is None or score<best[0]: best = score,bands
    return best[1]


def fit(body):
    if any(r['bands'] or r['tune'] or r['gain']!=1 for r in body.values()):
        raise ValueError('Rebuild the seed engine first')
    groups = []
    for group in ('fit','choose'):
        refs = references(group)
        pairs = {n:[] for n in NAMES}
        for key,x in synth('engine',list(refs)):
            n,k,v = key
            pairs[n].append((refs[key],measure(x,k)))
        groups.append(pairs)
    for n in NAMES[:-1]:
        if n in ('english-horn','contrabassoon'):
            parent,scale = ('oboe',1.5) if n=='english-horn' else ('bassoon',2)
            bands = [[t,round(h/scale,1),g,q] for t,h,g,q in body[parent]['bands']]
        else:
            bands = solve(n,groups[0][n],groups[1][n])
        body[n]['bands'] = bands
        print(n,bands,flush=True)


def tune(body):
    keys = [(n,k,90) for n in NAMES[:12] for k in range(LOW[n],TOP[n]+1)]
    correction = {n:{} for n in NAMES[:12]}
    for (n,k,v),x in synth('engine',keys):
        f,q = w.pitch(x[6000:18500],w.hz(k),SR,1.8)
        cents = 1200*np.log2(f/w.hz(k))
        if abs(cents)<160 and q>.6:
            correction[n][k] = cents
    for n,row in correction.items():
        values = np.interp(np.arange(LOW[n],TOP[n]+1),list(row),list(row.values()))
        prior = body[n]['tune'] or np.zeros_like(values)
        body[n]['tune'] = np.round(np.clip(prior+values,-240,240),1).tolist()
        print(n,'pitch median/max',np.round(np.percentile(abs(values),[50,100]),1),
              'weak',sorted(set(range(LOW[n],TOP[n]+1))-set(row)),flush=True)


def balance(body, adjust):
    keys = [(n,MID[n]+k,100) for n in NAMES for k in (-4,-2,0,2,4)]
    before,after = [np.array([level(x) for _,x in synth(e,keys)]).reshape(len(NAMES),-1)
                    for e in ('before','engine')]
    for n,a,b in zip(NAMES,before,after):
        delta = np.median(b)-np.median(a)
        print(n,'v100',np.round([np.median(a),np.median(b),delta,b[2]-a[2]],2))
        if adjust:
            if n=='brass-section':
                delta -= np.mean([np.median(y)-np.median(x) for x,y in zip(before[8:10],after[8:10])])
            body[n]['gain'] = float('%.5g'%(body[n]['gain']*10**(-delta/20)))


if __name__=='__main__':
    p = argparse.ArgumentParser()
    p.add_argument('action',choices=['fit','balance','check','tune'])
    action = p.parse_args().action
    approved()
    body = json.loads(DATA.read_text())
    if action=='fit': fit(body)
    if action in ('fit','tune'): tune(body)
    if action!='fit': balance(body,action!='check')
    if action!='check': write(body)
