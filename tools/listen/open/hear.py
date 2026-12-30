"""Audition copies only. Render repeated notes, with the same gain on both sides."""
import csv
import sys
from collections import defaultdict
import json
import subprocess


import numpy as np
import soundfile as sf

from report import HERE, ROOT, labels, write
sys.path.insert(0,str(HERE.parent))
import spread as s

OUT = ROOT/'build/hear'
SR = 44100
keys = {'violin':69,'viola':62,'cello':53,'double bass':41,'saxophone':65,'french horn':55,
        'oboe':70,'flute':74,'clarinet':65,'trumpet':67,'trombone':52,'tuba':41,
        'upright piano':60,'finger bass':40,'accordion':60,'bassoon':50,'hand drums':50}
voices = {'saxophone':'Alto sax, model','flute':'Flute and strings, built','clarinet':'Reed pipe, built'}


def synth(family, notes, variants, gesture=False):
    name = {'hand drums':'CONGA','saxophone':'Alto sax, model'}.get(family,family.capitalize()+', model')
    if gesture:
        name = voices.get(family,name)
    base = dict(name=name,notes=notes)
    if name.endswith('built'):
        base['player'] = 58
    if name=='CONGA':
        base['player'] = 50
    jobs = [dict(base, **settings) for settings in variants]
    raw = subprocess.check_output(['node',HERE/'render.mjs'],cwd=ROOT,
            input=json.dumps(dict(original=original,jobs=jobs)).encode())
    n = sum(a+b for _,_,a,b in notes)
    x = np.frombuffer(raw,'<f4').reshape(len(jobs),n,2)
    if np.min(np.max(abs(x),axis=(1,2)))<1e-5:
        raise ValueError('Silent '+family)
    return x


def save(label, before, after):
    scale = .85/max(abs(before).max(),abs(after).max())
    for side,x in [('before',before),('after',after)]:
        sf.write(OUT/(label+'-'+side+'.wav'),scale*x,SR,subtype='PCM_24')
    print(label, 'peak difference', abs(after-before).max(), flush=True)


def gestures():
    for start in range(0,160,16):
        family = rows[start]['family']
        after = original.copy()
        for j in range(start,start+16):
            if rows[j]['status']=='outside':
                after[j] = float(rows[j]['open'])
        if original == after:
            continue
        notes = [[keys[family],v,33075,15435] for v in (40,40,106,106)]
        a,b,c = synth(family, notes, [{},{'curve':after},{}],gesture=True)
        assert a.tobytes()==c.tobytes()
        save(family.replace(' ','-')+'-gesture',a,b)


def measure(x, family, kind):
    f = 440*2**((keys[family]-69)/12)
    if kind=='held':
        m = s.moves(*s.held_one(x[:3*SR],f))
        return [m['level slow'],m['colour slow']]
    if kind=='tremble':
        return s.trembling(x,f,dict(s.HORNS)[family])[4:]
    strokes = np.split(x,10)[1:]
    if kind=='stroke':
        m, _ = s.spread([[s.stroke(y) for y in strokes]])
        return [m[k][0] for k in ('level','front','body')]
    over = dict(s.HORNS)[family]
    parts = []
    for stroke in strokes:
        y = stroke[:int(.33*SR)]
        b = s.thirds(y)
        parts.append([10*np.log10(b[s.THIRD>over].sum()/b[s.THIRD<=over].sum()),100*s.pitch_of(y)])
    return [1.4826*np.median(abs(s.against(col))) for col in np.array(parts).T]


def touch():
    groups = defaultdict(list)
    for r in rows[160:]:
        if r['status']=='outside':
            groups[r['family'],r['measure']].append(r)
    heard = []
    for (family,kind), targets in groups.items():
        label = family.replace(' ','-')+'-'+kind
        if kind in ('held','tremble'):
            notes = [[keys[family],88,SR*3,SR//2]]
        else:
            notes = [[keys[family],88,13230,13230]]*10
        # The controls are coupled. Audition the closest alternative on this
        # small grid and report achieved values, even where it misses.
        levels = [25,40,48,55,75,100]
        audio = synth(family,notes,[{},*[dict(player=k) for k in levels],{}])
        assert audio[0].tobytes()==audio[-1].tobytes()
        measured = np.array([measure(x.mean(axis=1,dtype=float),family,kind) for x in audio[:-1]])
        assert np.isfinite(measured).all()
        cols = [labels[kind].index(r['point']) for r in targets]
        goal = np.array([float(r['open']) for r in targets])
        error = np.mean(((measured[:,cols]-goal)/goal)**2,axis=1)
        best = np.argmin(error[1:])+1
        assert not np.array_equal(audio[0],audio[best]),label
        for r,col in zip(targets,cols):
            heard.append([label,r['point'],r['open'],levels[best-1],round(measured[0,col],6),round(measured[best,col],6)])
        save(label,audio[0],audio[best])
    write('auditions.tsv',['pair','point','goal','trial Player','before','after'],heard)


if __name__=='__main__':
    OUT.mkdir(exist_ok=True,parents=True)
    rows = list(csv.DictReader((HERE/'comparison.tsv').open(),delimiter='\t'))
    original = [float(r['shipped']) for r in rows[:160]]
    if len(sys.argv)==1 or 'gestures' in sys.argv:
        gestures()
    if len(sys.argv)==1 or 'touch' in sys.argv:
        touch()
