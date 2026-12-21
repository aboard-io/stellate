"""Compare the Grand 3 WASM probe with isolated concert grand notes and Bach attacks."""
import json
from pathlib import Path
import sys

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly
from scipy.optimize import least_squares

from piano_references import candidates

ROOT = Path.home()/'Library/Caches/Stellate'
KEYS = np.arange(72,109,3)
FREQ = np.fft.rfftfreq(4096,1/24000)


def spectrum(x):
    return np.abs(np.fft.rfft(x*np.hanning(len(x)),4096))**2


def components(power, hz):
    # Allow progressively more stretch in the upper partials.
    def band(n):
        return power[(FREQ>hz*n*.975-30)&(FREQ<hz*n*(1+.012*n*n)+30)].sum()
    root=band(1)
    return root,band(2),band(3) if hz*3<10800 else np.nan


def db(r):
    return 10*np.log10(np.maximum(1e-8,r))


def measure_note(x,key):
    hz=440*2**((key-69)/12)
    start=np.argmax(abs(x)>.15*abs(x).max())
    y=x[start:]
    initial=spectrum(y[:960])
    peak=FREQ[np.argmax(initial*((FREQ>.93*hz)&(FREQ<1.08*hz)))]
    assert abs(peak/hz-1)<.08,(key,peak)
    f,h2,h3=components(initial,peak)
    low=initial[(FREQ>100)&(FREQ<min(.75*peak,800))].sum()
    tail=components(spectrum(y[7200:8160]),peak)[0]
    return db(np.array([h2,h3,low,tail])/f)


def probe(path):
    rows=np.fromfile(path,'<f4').reshape(13,3,-1)
    return np.array([[measure_note(resample_poly(x,1,2),k) for x in row]
                     for k,row in zip(KEYS,rows)])


def grand_notes():
    folder=next(ROOT.glob('*/C6v9.wav')).parent # (the grand's notes, one file a key and velocity, whatever the folder is called)
    def take(k,v):
        name=['C','D#','F#','A'][k%12//3]+str(k//12-1)+f'v{v}.wav'
        x,sr=sf.read(folder/name,frames=33075,always_2d=True)
        return measure_note(resample_poly(x.mean(axis=1),24000,sr),k)
    return np.array([[take(k,v) for v in [6,9,12]] for k in KEYS])


def bach():
    rows=[]
    for index,item in enumerate(json.loads(Path(__file__).with_name('piano_references.json').read_text())):
        path=ROOT/'Bach'/item['file']
        audio,sr=sf.read(path,always_2d=True,dtype='float32')
        x=resample_poly(audio.mean(axis=1),24000,sr)
        for hit in candidates(path):
            hz=hit['peak_hz']
            if hit['prominence']<.55 or hz>1000:
                continue
            i=round(hit['seconds']*24000)
            prev=spectrum(x[i-1200:i-240])
            now=spectrum(x[i+240:i+1200])
            f,a,b=components(np.maximum(0,now-prev),hz)
            if f and min(a,b)>0:
                rows.append([index,69+12*np.log2(hz/440),*db(np.array([a,b])/f)])
    return np.array(rows)



def bach_target(data,split=0):
    rows=data[data[:,0]==split] if split else data[data[:,0]<4]
    # Robust pitch bins with a common prior so one repeated note cannot
    # dominate the response. No assumption about velocity on the recording.
    center=np.median(rows[:,2:],axis=0)
    result=[]
    for key in KEYS[:4]:
        local=rows[abs(rows[:,1]-key)<1.5]
        medians=[np.median(local[local[:,0]==i,2:],axis=0) for i in np.unique(local[:,0])]
        result.append(.45*center+.55*np.mean(medians,axis=0) if medians else center)
    return np.array(result)


def fit(features,data):
    base,*sweep=features
    target=grand_notes()
    # Estimate derivatives from paired perturbations in the live renderer.
    jac=np.stack([(p-m)*.5 for p,m in zip(sweep[::2],sweep[1::2])],axis=-1)
    jac=np.clip(jac,-4,4)
    bach_ref=bach_target(data)
    def residual(flat):
        pars=flat.reshape(len(KEYS),6)
        estimate=base+np.einsum('kvfp,kp->kvf',jac,pars[:,:4])
        estimate[:,:,:2]+=pars[:,None,4:]*[4,5]
        error=(estimate-target)/[5,6,4,5]
        error[:4,:,:2]*=.35
        # Compare harmonic balance across the three available dynamics.
        live=(np.median(estimate[:4,:,:2],axis=1)-bach_ref)/4
        # Keep a prior on the original voicing where only mixed recordings
        # constrain the treble. Room and score differ between sessions.
        prior=(estimate[:4,:,:2]-base[:4,:,:2])/5
        return np.r_[np.nan_to_num(error).ravel(),live.ravel(),prior.ravel(),
                     .58*flat,1.05*np.diff(pars,axis=0).ravel()]
    result=least_squares(residual,np.zeros(6*len(KEYS)),bounds=(-1,1),loss='soft_l1')
    return result.x.reshape(-1,6)*[12/127,12/127,.20,.10,4,5]


def report(model,ref,data):
    for val in (0,4,5):
        err=np.median(model[:4,:,:2],axis=1)-bach_target(data,val)
        print({4:'Goldberg',5:'BWV 866',0:'Preludes'}[val],np.abs(err).mean().round(3))
    print('Grand C6-C8',np.nanmean(abs(model[4:]-ref[4:]),axis=(0,1)).round(3))


if __name__=='__main__':
    if sys.argv[1]=='baseline':
        with np.load(Path(__file__).with_name('grand3_baseline.npz')) as z:
            features=z['features']
    else:
        features=[probe(Path(sys.argv[1])/f'probe{i}.raw') for i in range(9)]
    data=bach()
    print('Strikes per track',np.bincount(data[:,0].astype(int)))
    ref=grand_notes()
    report(features[0],ref,data)
    if len(sys.argv)>2:
        report(probe(Path(sys.argv[2])/'probe0.raw'),ref,data)
    else:
        for key,pars in zip(KEYS,fit(features,data)):
            print('    {'+', '.join(f'{v:.5f}' for v in pars)+'}, //',key)
