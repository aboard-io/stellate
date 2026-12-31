"""Compact spacing model fitted to the same attacks as the Timestral experiment."""
import sys
import numpy as np
from taqsim import measure, spacing

def rows(events):
    before, after = spacing(events[:,0]).T
    # Change in dB per doubling of the gap on each side of a stroke.
    x = np.column_stack([np.ones(len(events)),before/np.log(2),after/np.log(2)])
    return x, events[:,1:]

for name, path in zip(['oud','violin'],sys.argv[1:],strict=True):
    data, duration = measure(path)
    x, y = rows(data[data[:,0]<.7*duration-3])
    weights = np.linalg.lstsq(x,y,rcond=None)[0]
    a,b = rows(data[(data[:,0]>=.85*duration)&(data[:,0]<duration-3)])
    mask = slice(32,32+8*((len(a)-32)//8))
    print(name,weights, 'test MAE', np.abs(a@weights-b)[mask].mean(0),flush=True)
