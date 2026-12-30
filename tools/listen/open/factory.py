"""Compare the unnormalized stereo factory audit, including releases."""
import hashlib
import json
import os
import subprocess

import numpy as np

from engine import s
from report import ROOT, write

RATE = 48000
BUILD = ROOT/'build'
BANK = json.loads((ROOT/'ui/presets/patches.json').read_text())
MODELS = json.loads((ROOT/'tools/model-lab-voices.json').read_text())
RENDER = ROOT/'tools/model_lab/wind_render.mjs'


def audit(side):
    with subprocess.Popen(['node',RENDER,'audit','pcm'],cwd=ROOT,stdout=subprocess.PIPE,
                          env=dict(os.environ,S88_ENGINE_DIR=str(BUILD/side))) as proc, \
            (BUILD/f'{side}.sha256').open('w') as hashes:
        for item in BANK:
            raw = proc.stdout.read(2*160*128*2*4)
            print(hashlib.sha256(raw).hexdigest(),item['name'],file=hashes)
            x = np.frombuffer(raw,'<f4').reshape(2,160,2,128).transpose(0,1,3,2).reshape(2,-1,2)
            assert np.isfinite(x).all(), item['name']
            yield raw, x.astype(float)
        assert not proc.stdout.read() and proc.wait()==0


def stats(x):
    # First 90% of peak 5 ms stereo RMS during key-down, per note.
    env = np.mean(x[:,:59*240].reshape(2,59,240,2)**2,axis=(2,3))
    attack = 5*np.argmax(env>=.81*env.max(axis=1,keepdims=True),axis=1)
    power = np.abs(np.fft.rfft(x,axis=1))**2
    freq = np.fft.rfftfreq(x.shape[1],1/RATE)
    bands = [power[:,(freq>=c/2**(1/6)) & (freq<c*2**(1/6))].sum() for c in s.THIRD]
    return 10*np.log10(np.mean(x**2)),attack,10*np.log10(np.array(bands)+1e-12)


def compare():
    changes = []
    failures = []
    for item,(a,x),(b,y) in zip(BANK,audit('before'),audit('engine'),strict=True):
        if a==b:
            continue
        name = item['name']
        patch = item['patch']
        voice = MODELS.get(patch.get('instrument',{}).get('id'))
        ops = [voice] if voice else patch.get('ops',[])
        # BowedModels.h defines the two ranges of bowed PHYS voices.
        for op in ops:
            kind = op['type']
            if kind in ('WIND','BRASS','OFF'):
                continue
            if kind!='PHYS' or op['wave'] not in (9,10,11,12,46,47,48,49):
                failures.append(name)
        if not ops:
            failures.append(name)
        level,t,spectrum = stats(x)
        new,u,other = stats(y)
        notes = 10*np.log10(np.mean(y*y,axis=(1,2))/np.mean(x*x,axis=(1,2)))
        if not np.all(np.abs([new-level,*notes])<=1):
            failures.append(name)
        changes.append([name,f'{new-level:.5f}',*(u-t),f'{s.apart(spectrum,other):.5f}',
                        *(f'{d:.5f}' for d in notes)])
    write('factory.tsv',['preset','level dB','attack 49 ms','attack 67 ms','spectrum dB',
                         'level 49 dB','level 67 dB'],changes)
    print(len(changes),'changed of',len(BANK))
    assert changes and not failures, failures


if __name__=='__main__':
    compare()
