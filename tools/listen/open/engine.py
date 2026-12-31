"""Measure factory output in memory with the same estimators as the open takes."""
import json
import os
import subprocess
import sys

import numpy as np
from scipy.signal import fftconvolve

from report import HERE, ROOT, gestures, labels, previous, write
sys.path.insert(0, str(HERE.parent))
import spread as s

SR = s.SR
CENTRES = {
    'upright piano':60, 'grand piano':60, 'electric guitar':57, 'finger bass':40,
    'steel pan':65, 'hand drums':50, 'trumpet':67, 'trombone':52, 'french horn':55,
    'tuba':41, 'flute':74, 'clarinet':65, 'saxophone':65, 'bassoon':50, 'oboe':70,
    'accordion':60, 'bandoneon':60, 'harmonica':67, 'violin':69, 'viola':62,
    'cello':53, 'double bass':41
}
BRASS = ('trumpet','french horn','trombone','tuba')
BOWS = ('violin','viola','cello','double bass')
MEASURES = {
    'stroke': ('upright piano','grand piano','electric guitar','finger bass','steel pan','hand drums'),
    'held': ('trumpet','trombone','french horn','tuba','flute','clarinet','saxophone',
             'bassoon','accordion','bandoneon','harmonica'),
    'tremble': BRASS,
    'repeat': (*BRASS,'flute','clarinet','bassoon','oboe','saxophone'),
    'bow': BOWS,
    'partials': BOWS[:3],
}


def synth(jobs, directory='ui', *, baseline=False):
    # The player study is pinned to the pre-refit curves, even on a new build.
    directory = os.path.relpath(ROOT / directory, ROOT)
    original = [v for values in previous().values() for v in values]
    wasm = (ROOT/directory/'s88engine.wasm').read_bytes()
    if np.asarray(original, dtype='<f4').tobytes() not in wasm:
        # The release engine already has the refit. Restore the study
        # curves in memory for baseline jobs, keeping explicit trials.
        if baseline or directory == 'ui':
            jobs = [{'curve':original, **job} for job in jobs]
        original = [v for _,_,values,_ in gestures() for v in values]
    raw = subprocess.check_output(['node', HERE/'render.mjs',directory], cwd=ROOT,
            input=json.dumps(dict(original=original,jobs=jobs)).encode())
    frames = [sum(a+b for _,_,a,b in job['notes']) for job in jobs]
    samples = np.frombuffer(raw,'<f4').reshape(-1,2)
    assert sum(frames) == len(samples)
    takes = np.split(samples, np.cumsum(frames)[:-1])
    if min(np.max(abs(x)) for x in takes) < 1e-5:
        raise ValueError('Silent '+jobs[0]['name'])
    return takes


def probe(family, metric):
    name = {'hand drums':'CONGA','saxophone':'Alto sax, model'}.get(family,family.capitalize()+', model')
    keys = [CENTRES[family]+d for d in (-5,-2,0,3,7)]
    velocities = (48,88,108)
    held = metric in ('held','partials')
    jobs = []
    for key in keys:
        for v in velocities:
            notes = [[key,v,3*SR,SR//2]] if held else [[key,v,13230,13230]]*10
            job = dict(name=name,notes=notes)
            if name == 'CONGA':
                job['player'] = 50
            jobs.append(job)
    rows, bands = [], []
    takes = synth(jobs, os.environ.get('S88_ENGINE_DIR') or 'ui', baseline=True)
    for job, stereo in zip(jobs,takes,strict=True):
        x = stereo.mean(axis=1,dtype=float)
        key = job['notes'][0][0]
        f = 440*2**((key-69)/12)
        if held:
            x = x[:3*SR]
            if metric == 'partials':
                rows.append(s.own_way(x,f,convolve=fftconvolve)[3:])
            else:
                m = s.moves(*s.held_one(x,f))
                rows.append([m['level slow'],m['colour slow']])
                if family in BRASS:
                    t = s.trembling(x,f,dict(s.HORNS)[family])
                    if t:
                        bands.append(t[4:])
            continue
        strokes = np.split(x,10)[1:]
        if metric == 'stroke':
            rows.append([s.stroke(y) for y in strokes])
        elif metric == 'bow':
            for y in strokes:
                front = s.coming(y)
                rows.append([-front[i] for i in (3,4,6,8)])
        else:
            over = dict(s.HORNS)[family]
            values = []
            for y in strokes:
                y = y[:int(.33*SR)]
                t = s.thirds(y)
                values.append([10*np.log10(t[s.THIRD>over].sum()/t[s.THIRD<=over].sum()),100*s.pitch_of(y)])
            rows.extend(np.column_stack([s.against(col) for col in np.array(values).T]))
    if metric == 'stroke':
        stats, n = s.spread(rows)
        values = [stats[k][0] for k in ('level','front','body')]
    else:
        n = len(rows)
        values = 1.4826*np.median(np.abs(rows),axis=0) if metric=='repeat' else np.median(rows,axis=0)
    yield metric, name, keys, velocities, n, values
    if bands:
        yield 'tremble', name, keys, velocities, len(bands), np.median(bands,axis=0)


def render():
    results = {}
    for metric, families in MEASURES.items():
        for family in families:
            if metric == 'tremble':
                continue  # same hold as the level and colour measures
            for kind, name, keys, velocities, n, values in probe(family,metric):
                assert np.isfinite(values).all() and n >= 5, (family,kind)
                label = 'phrase' if kind=='repeat' and family in ('french horn','trombone') else kind
                count = 1 if kind=='repeat' and family not in BRASS else len(labels[kind])
                results[kind,family] = [family,label,name,','.join(map(str,keys)),','.join(map(str,velocities)),
                                       n,','.join(f'{v:.7f}' for v in values[:count])]
                print(*results[kind,family],flush=True)
    write('engine.tsv',['family','measure','preset','keys','velocities','n','rendered'],
          [results[k,f] for k,families in MEASURES.items() for f in families])


if __name__=='__main__':
    render()
