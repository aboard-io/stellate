"""Same observables on a released note and on a preset. No audio cache."""
import csv
import json
import os
import subprocess
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from wind_sources import LAB, ROOT, WORK, approved, checked, partition, LOW, TOP
import windkit as w

SR = 48000
EDGES = [25,150,400,900,1800,3600,7200,12000]
ON, OFF = 333, 116


def render(engine, jobs, mode="measure"):
    data = subprocess.run(['node', LAB/'wind_render.mjs', mode], cwd=ROOT, check=True,
                          env=dict(os.environ, S88_ENGINE_DIR='build/'+engine),
                          input=json.dumps(jobs).encode(), stdout=subprocess.PIPE)
    audio = np.frombuffer(data.stdout, '<f4')
    assert len(audio) == sum(a+b for _, events, *_ in jobs for _,_,a,b in events)*128
    return audio


def synth(engine, keys):
    jobs = [[n, [[k,v,ON,OFF]]] for n,k,v,*_ in keys]
    for i in range(0, len(keys), 96):
        x = render(engine,jobs[i:i+96]).reshape(-1,128*(ON+OFF))
        yield from zip(keys[i:i+96], x)


def db(x):
    return 10*np.log10(np.maximum(1e-14,x))


def level(x):
    return db(np.mean(x[9600:33600].astype(float)**2))


def measure(x,k):
    if len(x)<960:
        # Below one envelope window. Keep this in the rejection count.
        return dict(clarity=0.,cents=0.)
    x = x.astype(float)
    x -= x.mean()
    env = w.envelope(x,SR,.02,.005)
    top = np.percentile(env,92)
    # Ignore the late field and silence. Start at -24 dB from the note itself.
    on = np.flatnonzero(env >= top-24)
    start = int(on[0])*240
    end = min(len(x), int(on[-1])*240+960)
    rise = (np.argmax(env>=top-4)-on[0])*5
    a = start + int(.39*(end-start))
    mid = x[max(0,a-6500):a+6500]
    f,q = w.pitch(mid,w.hz(k),SR,1.6)
    h = np.arange(1,13)
    def frame(y):
        y = y * np.hanning(len(y))
        p = np.abs(np.fft.rfft(y,32768))**2
        hz = np.fft.rfftfreq(32768,1/SR)
        p /= 32768 * max(len(y),1) * .1875
        partial = np.rint(hz/f)
        delta = abs(hz-partial*f)
        mask = (partial>0) & (delta < np.minimum(.39*f, np.maximum(2*SR/max(1,len(y)),hz*.014)))
        # Local off-harmonic median estimates diffuse noise and microphone floor.
        clean, noise = [], 0.
        for lo,hi in zip(EDGES, EDGES[1:]):
            sl = slice(*np.searchsorted(hz,[lo,hi]))
            b, keep = p[sl], mask[sl]
            floor = np.median(b[~keep]) if not keep.all() else 0.
            clean.append(max(0.,b[keep].sum()-floor*keep.sum()))
            noise += b[~keep].sum()
        peaks, offsets = [], []
        for i in h:
            l,r = np.searchsorted(hz, (i+np.array([-.38,.38]))*f)
            if l>=r:
                peaks.append(0.)
                offsets.append(0.)
            else:
                peaks.append(p[l:r].sum())
                offsets.append(1200*np.log2(hz[l+np.argmax(p[l:r])]/(i*f)))
        return np.array(clean), np.array(peaks), np.array(offsets), noise
    sustain, peaks, cents, noise = frame(mid)
    attack = frame(x[start:start+5760])[0]
    late, last, _, _ = frame(x[max(0,end-5760):end])
    total = db(sustain.sum())
    valid = (db(peaks)>total-36) & (h>1)
    # Integrate each partial in short Hann windows. Use its own steady
    # level for the rise threshold, so microphone color cancels.
    length = int(np.clip(4*SR/f,1200,4800))
    z = np.pad(x[start:start+int(.38*SR)],(length//2,length))
    windows = np.lib.stride_tricks.sliding_window_view(z,length)[::240]
    spectrum = abs(np.fft.rfft(windows*np.hanning(length),axis=1))**2
    bins = np.round(h*f*length/SR).astype(int)
    traces = np.stack([spectrum[:,max(1,i-1):i+2].sum(1) for i in bins],axis=1)
    traces /= length**2*.1875
    reached = traces >= peaks*.398
    times = np.where(reached.any(axis=0),reached.argmax(axis=0)*5,380)
    def bright(power):
        return db(power[...,4:].sum(axis=-1))-db(power.sum(axis=-1))
    early = x[start:start+max(3360,length)]
    scoop = 1200*np.log2(w.pitch(early,f,SR,2)[0]/f)
    # One-period prediction residual immediately before the tone.
    pre = x[max(0,start-1440):start+480]
    lag = int(round(SR/f))
    pre_db = db(np.mean(np.diff(np.stack((pre[lag:],pre[:-lag])),axis=0)**2)/2)-total if len(pre)>lag else None
    return dict(partial_ms=times, scoop=scoop, pre_db=pre_db,
                brightness=bright(peaks), bloom=bright(peaks)-bright(traces[:13].mean(0)),
                hz=f, cents=1200*np.log2(f/w.hz(k)), clarity=q, level=total, rise_ms=float(rise),
                stretch_cents=float(np.median(cents[valid]-cents[0])) if valid.any() and db(peaks[0])>total-36 else None,
                noise_db=db(noise)-total, harmonics=db(peaks)-total,
                decay_db=db(last[:6])-db(peaks[:6]),
                bands=np.maximum(-48,db([attack,sustain,late])-total))


def extract(item):
    (path, digest), rows = item
    x = w.load(checked(path,digest), SR)
    if '/tracks/' in path:
        return [((n,k,v,'phrase',path,str(i)),measure(x[int(a*SR):int(b*SR)],k))
                for i,(n,k,v,a,b) in enumerate(rows)]
    if 'SopSax.' not in path:
        n,k,v = rows[0]
        kind = 'short' if '/stac' in path.lower() or '_vl' in path and 'bear-sax' in path else 'held'
        return [((n,k,v,kind,path,''),measure(x,k))]
    keys = w.run_keys(path.split('.')[-2])
    cuts = w.cut(x,keys,SR)
    if len(cuts)!=len(keys):
        # Some attacks split at a breath. If the run cutter cannot count the
        # notes, use the deepest inter-note valley near each expected boundary.
        env = w.envelope(x, SR, .04, .01)
        active = np.flatnonzero(env >= np.percentile(env,95)-24)
        step = (active[-1]-active[0])/len(keys)
        edges = [0.]
        for i in range(1,len(keys)):
            lo, hi = [int(active[0]+step*(i+shift)) for shift in (-.36,.36)]
            edges.append(.01*(lo+np.argmin(env[lo:hi])))
        edges.append(len(x)/SR)
        cuts = list(zip(keys,edges,edges[1:]))
    return [((n,k,v,"held",path,""),measure(x[int(a*SR):int(b*SR)],k))
            for k,a,b,*_ in cuts for n,key,v in rows if k==key]


def references(group):
    if group not in ('fit','choose','test'):
        raise ValueError(group)
    if group=='test':
        with (WORK/'decoded.lock').open('x') as f:
            f.write((WORK/'test.lock').read_text())
    jobs = defaultdict(list)
    hits = defaultdict(list)
    rows = approved()
    tracks = {p:h for g,n,k,v,s,p,h in rows if g==group and '/tracks/' in p}
    for g,n,k,v,s,path,sha in rows:
        if g!=group or path in tracks: continue
        if s!='bricks':
            jobs[path,sha].append((n,k,v))
            continue
        with checked(path,sha).open() as f:
            for a in csv.DictReader(f,delimiter=';'):
                if not a['start_sec'] or not a['pitch_dev_cents']: continue
                if n=='brass-section':
                    hits[path.split('/')[-3],a['start_quarter']].append(
                        [float(a['start_sec'])*1000,float(a['pitch_dev_cents'])])
                else:
                    key = int(a['pitch'])
                    if partition(key)!=group or not LOW[n]<=key<=TOP[n]: continue
                    track = path.replace('/alignments/','/tracks/').replace('.csv','.wav')
                    if float(a['dur_sec'])>=.32:
                        jobs[track,tracks[track]].append((n,key,84,float(a['start_sec']),float(a['end_sec'])))
    if hits:
        x = [np.std(p,axis=0) for p in hits.values() if len(p)==4]
        print(group,'section',len(x),np.median(x,axis=0))
        (WORK/(group+'-section.json')).write_text(json.dumps(x,default=encode))
    with ThreadPoolExecutor(4) as pool:
        return dict(pair for result in pool.map(extract,jobs.items()) for pair in result)


def encode(x):
    return x.tolist()


if __name__=='__main__':
    for group in ('fit','choose'):
        notes = references(group)
        print(group,len(notes),[(key,round(r['cents']),round(r['clarity'],2)) for key,r in notes.items()
                                if r['clarity']<.5 or abs(r['cents'])>70][:15])
        (WORK/(group+'.json')).write_text(json.dumps(list(notes.items()),default=encode))
