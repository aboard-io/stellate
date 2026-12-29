"""Synthetic full-range tuning and headroom checks. Never reads test audio."""
import json
import sys
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from wind_sources import NAMES, LOW, TOP, WORK
from wind_notes import w, SR, render, db
from wind_tables import DATA, VELOCITIES, write


def probe(args):
    n,engine,velocities,count = args
    keys = [(k,v) for v in velocities for k in range(LOW[n],TOP[n]+1)]
    jobs = [[n,[[k,v,188,24]]] for _ in range(count) for k,v in keys]
    out = []
    for i in range(0,len(jobs),100):
        x = render(engine,jobs[i:i+100],'factory').reshape(-1,212*128)
        for (_,events),y in zip(jobs[i:i+100],x):
            k,v,_,_ = events[0]
            mid = y[9600:22400].astype(float)
            f,q = w.pitch(mid,w.hz(k),SR,2.5)
            out.append([1200*np.log2(f/w.hz(k)),q,np.max(abs(y)),db(np.mean(mid**2))])
    return n,np.asarray(out).reshape(count,len(velocities),-1,4)


def run(engine='engine',count=3,adjust=False,names=NAMES,velocities=VELOCITIES):
    body = json.loads(DATA.read_text())
    results = {}
    with ThreadPoolExecutor(4) as pool:
        for n,a in pool.map(probe,[(n,engine,velocities,count) for n in names]):
            c,q,peak,rms = np.moveaxis(a,-1,0)
            valid = (abs(c)<210)&(q>.52)&(rms>-57)
            med = np.nanmedian(np.where(valid,c,np.nan),axis=0)
            bad = (~valid.all(0))|(abs(c).max(0)>8)
            print(n, 'max peak, min clarity, RMS',np.round([peak.max(),q.min(),rms.min()],2),
                  'median / max cents',np.round([np.nanmedian(abs(med)),np.nanmax(abs(med))],1),
                  'bad',bad.sum(),[(int(k+LOW[n]),velocities[i],round(float(med[i,k]),1)) for i,k in np.argwhere(bad)[:5]],flush=True)
            if adjust:
                prior = np.asarray(body[n]['tune'])
                # Use only supported estimates. Interpolate weak starts from
                # neighbors. A single cracked attack cannot move a key.
                for i,row in enumerate(med):
                    ok = valid[:,i].sum(0)>count//2
                    if not ok.any(): raise ValueError(n)
                    row[~ok] = np.interp(np.where(~ok)[0],np.where(ok)[0],row[ok])
                body[n]['tune'] = np.round(prior+med,2).tolist()
            results[n] = a.tolist()
    (WORK/(engine+'-pitch.json')).write_text(json.dumps(results))
    if adjust: write(body)


if __name__=='__main__':
    action = sys.argv[1]
    run('before' if action=='before' else 'engine',1 if action=='quick' else 3,
        action=='tune',sys.argv[2:] or NAMES)
