"""Same-stroke comparisons, before any listening gain. Every limit is a maximum."""
import csv
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np

from wind_sources import LAB, NAMES, LOW, TOP
from wind_notes import measure, level
from wind_origin import FIELDS, strokes

LIMITS = np.array([8,1,2,5])
LABELS = ['cents','rms_dB','worst_H1_12_dB','rise_ms']


def compare(job):
    n, field, settings, engine = job
    keys = [(k,v) for v in (48,84,116) for k in range(LOW[n],TOP[n]+1)]
    if field.startswith('repeat'):
        keys = [(k,v) for v in (48,64,84,100,116) for k in range(LOW[n],TOP[n]+1) for j in range(3)]
    before = strokes('before',n,keys,mode='factory')
    after = strokes(engine,n,keys,settings,mode='factory')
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
    jobs = []
    if tag=='repeats':
        with (LAB/'wind_combined.csv').open() as f:
            passed = [r['trial'].split('.',1)[1] for r in csv.DictReader(f) if r['status']=='pass']
        with (LAB/'wind_constants.csv').open() as f:
            edges = {r['constant']:float(r['edge']) for r in csv.DictReader(f) if r['instrument']=='english-horn' and r['edge']}
        for count in range(1,len(passed)+1):
            names = passed[:count]
            jobs.append(('english-horn','repeat '+'+'.join(names),[[5,FIELDS.index(k),edges[k]] for k in names],'winds3/probe'))
    elif tag=='final':
        jobs = [(n,'final',[],'engine') for n in NAMES]
    else:
        with (LAB/'wind_constants.csv').open() as f:
            for r in csv.DictReader(f):
                if r['status']!='test edge':
                    continue
                n,field = r['instrument'],r['constant']
                index = NAMES.index(n)
                code = field if field in ('reed','throat') else FIELDS.index(field)
                for name in [n]+({'trumpet':NAMES[12:], 'trombone':NAMES[13:]}.get(n,[])):
                    jobs.append((name,n+'.'+field,[[index,code,float(r['edge'])]],'winds3/probe'))
    with (LAB/f'wind_{tag}.csv').open('w') as f, ThreadPoolExecutor(4) as pool:
        out = csv.writer(f,lineterminator='\n')
        out.writerow(['instrument','trial','strokes',*LABELS,'worst_key','velocity','status','bit_identical','peak_before','peak_after'])
        out.writerows(pool.map(compare,jobs))


def combine():
    # Add one passing coordinate at a time, CD first. Always compare with trunk.
    with (LAB/'wind_constants.csv').open() as f:
        choices = [r for r in csv.DictReader(f) if r['instrument']=='english-horn' and r['status']=='edge']
    settings = []
    with (LAB/'wind_combined.csv').open('w') as f:
        out = csv.writer(f,lineterminator='\n')
        out.writerow(['instrument','trial','strokes',*LABELS,'worst_key','velocity','status','bit_identical','peak_before','peak_after'])
        for r in choices:
            field = r['constant']
            trial = settings+[[5,FIELDS.index(field),float(r['edge'])]]
            row = compare(('english-horn','english-horn.'+field,trial,'winds3/probe'))
            out.writerow(row)
            if row[9]=='pass':
                settings = trial


if __name__ == '__main__':
    if len(sys.argv)!=2 or sys.argv[1] not in ('edges','combine','repeats','final'):
        sys.exit('Choose edges, combine, repeats or final')
    if sys.argv[1]=='combine':
        combine()
    else:
        run(sys.argv[1])
