"""Fit the nylon string model to aggregate measurements of exposed guitar plucks."""
from pathlib import Path
import hashlib
import json
import os
import sys
import numpy as np
import soundfile as sf
from scipy.signal import find_peaks, resample_poly
from scipy.optimize import least_squares

KEYS = np.arange(40,81,2)
F = np.fft.rfftfreq(4096,1/16000)
W = np.hanning(1024)


def power(x):
    return abs(np.fft.rfft(x*W,4096))**2


def measure(frame,tail,hz):
    # Integrate energy near string modes. Exclude most unrelated notes.
    def band(p,n):
        return p[abs(F-hz*n)<min(hz*.33,22+n*2)].sum()
    root=band(frame,1)
    return 10*np.log10(np.maximum(1e-5,np.array([
        band(frame,2),band(frame,3),sum(band(frame,n) for n in range(4,9)),
        band(tail,1)])/root))


def recorded(path):
    x,sr=sf.read(path,always_2d=True,dtype='float32')
    x=resample_poly(x.mean(1),16000,sr)
    frames=np.lib.stride_tricks.sliding_window_view(x,1024)[::128]
    flux=np.zeros(len(frames))
    for i in range(0,len(frames),512):
        a=max(0,i-4)
        spectra=abs(np.fft.rfft(frames[a:i+512]*W))[:,5:250]
        flux[a+4:a+len(spectra)]=np.sum(np.maximum(0,spectra[4:]-spectra[:-4])**2,axis=1)
    peaks=find_peaks(flux,distance=14,height=np.percentile(flux,80))[0]
    events=[]
    for i in peaks:
        if i<10 or i+16>=len(frames):continue
        before,attack,tail=power(frames[[i-9,i+2,i+15]])
        fresh=np.maximum(0,attack-before)
        hz=F[np.argmax(fresh)]
        if not 79<=hz<=850:continue
        key=69+12*np.log2(hz/440)
        if abs(key-round(key))>.42:continue
        root=abs(F-hz)<24
        if fresh[root].sum()<.39*fresh.sum() or before[root].sum()>.24*fresh[root].sum():continue
        if any(fresh[abs(F-hz/n)<16].sum()>.065*fresh[root].sum() for n in (2,3)):continue
        feat=measure(fresh,np.maximum(0,tail-before),hz)
        if feat[3]<-18 or feat[3]>4 or min(feat[:3])<-45:continue
        events.append([key,*feat])
    return np.array(events)


def probe(path):
    rows=np.fromfile(path,'<f4').reshape(len(KEYS),2,-1)
    def take(x,k):
        y=resample_poly(x,1,3)
        # Match the 64 ms window starting near the detected pluck.
        j=np.argmax(abs(y)>abs(y).max()*.10)
        y=y[j:]
        return measure(power(y[:1024]),power(y[1664:2688]),440*2**((k-69)/12))
    return np.array([[take(x,k) for x in pair] for k,pair in zip(KEYS,rows)])


def targets(items):
    # Smooth within four semitones and give each performance equal influence.
    rows=[]
    for k in KEYS:
        local=[a[abs(a[:,0]-k)<=4,1:] for a in items]
        rows.append(np.median([np.median(a,axis=0) for a in local if len(a)],axis=0)
                    if any(map(len,local)) else np.full(4,np.nan))
    return np.array(rows)


def solve(grid,goal):
    base=np.mean(grid[0],axis=1)
    deriv=np.stack([np.mean((p-m)/2,axis=1) for p,m in zip(grid[1::2],grid[2::2])],axis=-1)
    def loss(z):
        u=z.reshape(len(KEYS),7)
        y=base+np.einsum('kij,kj->ki',np.clip(deriv,-5,5),u[:,:4])
        y[:,:3]+=u[:,4:]*[4,4,5]
        return np.r_[np.nan_to_num((y-goal)/[4,4,4,2]).ravel(),.55*z,
                     1.4*np.diff(u,axis=0).ravel()]
    z=least_squares(loss,np.zeros(len(KEYS)*7),loss='soft_l1',bounds=(-1,1))
    return z.x.reshape(-1,7)*[12/127,12/127,.20,.10,4,4,5]


if __name__=='__main__':
    root=Path(os.environ['STELLATE_GUITAR'])
    refs={'fit':[],'test':[]}
    for r in json.loads(Path(__file__).with_name('guitar_references.json').read_text()):
        p=root/r['file']
        if hashlib.sha1(p.read_bytes()).hexdigest()!=r['sha1']:raise ValueError(p)
        a=recorded(p)
        print(r['split'],len(a),p.name)
        refs[r['split']].append(a)
    goals={k:targets(v) for k,v in refs.items()}
    if sys.argv[1]=='baseline':
        with np.load(Path(__file__).with_name('nylon_baseline.npz')) as file:
            grid=file['features']
    else:
        folder=Path(sys.argv[1])
        grid=np.stack([probe(folder/f'probe{i}.raw') for i in range(9)])
    def report(model):
        for k,y in goals.items():
            print(k,np.nanmean(abs(model.mean(1)-y),axis=0).round(3))
    report(grid[0])
    if len(sys.argv)>2:
        report(probe(Path(sys.argv[2])/'probe0.raw'))
    else:
        for k,row in zip(KEYS,solve(grid,goals['fit'])):
            print('    {'+', '.join(f'{x:.5f}' for x in row)+'}, //',k)
