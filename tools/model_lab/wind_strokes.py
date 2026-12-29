"""Same-stroke comparisons, before any listening gain. Every limit is a maximum."""
import csv
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np

from wind_sources import LAB, NAMES, LOW, TOP
from wind_notes import measure, level
from wind_origin import strokes

LIMITS = np.array([8,1,2,5])
LABELS = ['cents','rms_dB','worst_H1_12_dB','rise_ms']


def compare(job):
    n, field = job
    keys = [(k,v) for v in (48,84,116) for k in range(LOW[n],TOP[n]+1)]
    if field.startswith('repeat'):
        keys = [(k,v) for v in (48,64,84,100,116) for k in range(LOW[n],TOP[n]+1) for j in range(3)]
    before = strokes('../ui',n,keys,mode='factory')
    after = strokes('engine',n,keys,mode='factory')
    if not np.isfinite(after).all():
        raise ValueError(n)
    def features(x,k):
        r = measure(x,k)
        return np.r_[r['cents'],level(x),np.maximum(r['harmonics'],-48),r['rise_ms']]
    errors = np.array([abs(features(x,k)-features(y,k)) for (k,v),x,y in zip(keys,before,after)])
    errors = np.c_[errors[:,:2],errors[:,2:-1].max(axis=1),errors[:,-1]]
    assert np.isfinite(errors).all()
    key = keys[(errors/LIMITS).max(axis=1).argmax()]
    row = [n,field,len(keys),*np.round(errors.max(axis=0),6),*key,
           'pass' if (errors<=LIMITS).all() else 'open work', np.array_equal(before,after),float(np.max(abs(before))),float(np.max(abs(after)))]
    print(*row,flush=True)
    return row


def run(tag):
    jobs = [(n,tag) for n in (NAMES if tag=='final' else ['english-horn'])]
    with (LAB/f'wind_{tag}.csv').open('w') as f, ThreadPoolExecutor(4) as pool:
        out = csv.writer(f,lineterminator='\n')
        out.writerow(['instrument','trial','strokes',*LABELS,'worst_key','velocity','status','bit_identical','peak_before','peak_after'])
        out.writerows(pool.map(compare,jobs))


if __name__ == '__main__':
    if len(sys.argv)!=2 or sys.argv[1] not in ('repeats','final'):
        sys.exit('Choose repeats or final')
    run(sys.argv[1])
