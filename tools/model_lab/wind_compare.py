"""One final pass. Per-note measurements are retained so reporting never reopens a test note."""
import argparse
from collections import Counter, defaultdict
from pathlib import Path
import csv
import hashlib
import json
import numpy as np
from wind_sources import NAMES, MID, ROOT, WORK, LAB, approved
from wind_notes import references, measure, synth, encode, render, SR, w

REPORT = LAB/'wind_results.csv'


def listen():
    dest = ROOT/'build/listen'
    dest.mkdir(exist_ok=True)
    report = []
    for n in NAMES:
        # A soft pickup, two strokes at equal pressure, a rising answer, and a long release.
        line = [(-12,56,187,22),(-5,71,97,14),(0,84,112,22),(0,84,112,22),
                (3,94,130,12),(7,107,171,21),(12,116,238,25),(10,87,101,12),
                (7,82,155,18),(0,63,304,184)]
        jobs = [[n,[[MID[n]+d,v,a,b] for d,v,a,b in line]]]
        pair = [render(e,jobs,"factory") for e in ('before','engine')]
        rms = lambda x: np.sqrt(np.mean(x.astype(float)**2))
        levels = [rms(x) for x in pair]
        assert min(levels)>0
        gains = [min(levels)/a for a in levels]
        gain = min(1.,.93/max(np.max(abs(x))*g for x,g in zip(pair,gains)))
        pcm = []
        for tag,x,g in zip(('before','after'),pair,gains):
            assert 4*SR<=len(x)<=6*SR
            path = dest/f'{n}-{tag}.wav'
            w.wav(path,x*(g*gain),SR)
            pcm.append(np.frombuffer(path.read_bytes()[44:],'<i2'))
        delta = 20*np.log10(rms(pcm[1])/rms(pcm[0]))
        assert abs(delta)<=.3
        report.append([n,round(20*np.log10(levels[1]/levels[0]),6),
                       *[round(g*gain,8) for g in gains],round(delta,6),np.array_equal(*pcm)])
        a = (187+22+97+14)*128
        b = a+134*128
        x = pair[1]
        assert not np.array_equal(x[a:a+112*128],x[b:b+112*128])
        print(n,'gain',round(gain,3),'repeated stroke correlation',round(np.corrcoef(x[a:a+112*128],x[b:b+112*128])[0,1],3))

    with (LAB/'wind_pairs.csv').open('w') as f:
        out = csv.writer(f,lineterminator='\n')
        out.writerow(['instrument','raw_delta_dB','before_gain','after_gain','file_delta_dB','identical_pcm'])
        out.writerows(report)


def samples(group):
    if group=='test':
        if REPORT.exists() and 'ET MAE cents' in REPORT.read_text().splitlines()[0]:
            raise ValueError('Test set already scored. Use wind_results.csv.')
        with (WORK/'test.lock').open('x') as f:
            for p in (ROOT/'build/before/s88engine.wasm',ROOT/'build/engine/s88engine.wasm',
                      LAB/'wind_body.json', LAB/'wind_split.sha256', Path(__file__), LAB/'wind_notes.py'):
                print(p.name,hashlib.sha256(p.read_bytes()).hexdigest(),file=f)
        notes = references(group)
        (WORK/'test.json').write_text(json.dumps(list(notes.items()),default=encode))
        return notes
    return {tuple(k):r for k,r in json.loads((WORK/(group+'.json')).read_text())}


def repeat_sd(keys,values):
    groups = defaultdict(list)
    for k in keys:
        r = values[k]
        groups[k[:4],k[4].split('/')[1]].append([r[f] for f in ('rise_ms','level','brightness','cents')])
    sd = [np.std(x,axis=0) for x in groups.values() if len(x)>=2]
    return len(sd), np.median(sd,axis=0) if sd else np.full(4,np.nan)


def note_sd(keys,values):
    # For single-take recordings also report variation across notes at
    # the same dynamic. This includes register differences.
    groups = defaultdict(list)
    for k in keys:
        r = values[k]
        groups[k[2]].append([r[f] for f in ('rise_ms','level','brightness','cents')])
    sd = [np.std(x,axis=0) for x in groups.values() if len(x)>=2]
    return np.median(sd,axis=0) if sd else np.full(4,np.nan)


def slope(keys,values):
    # Within-pitch brightness change per dB of level. One slope per
    # register-independent set, removing each key's mean first.
    by = defaultdict(list)
    for k in keys:
        by[k[1]].append([values[k]['level'],values[k]['brightness']])
    centered = [np.array(a)-np.mean(a,axis=0) for a in by.values() if len(a)>1]
    if not centered or len(set(k[2] for k in keys))<2: return np.nan
    x,y = np.concatenate(centered).T
    return np.dot(x,y)/np.dot(x,x) if np.dot(x,x)>1 else np.nan


def scores(keys,allkeys,ref,data):
    def array(d,f):
        return np.array([d[k][f] for k in keys],float)
    def err(f):
        a,b = array(ref,f),array(data,f)
        if f=='level': a,b = a-np.median(a),b-np.median(b)
        if f=='harmonics': a,b = np.maximum(a,-48),np.maximum(b,-48)
        if f=='decay_db':
            valid = array(ref,'harmonics')[:,:6]>-36
            a,b = np.clip(a[valid],-48,12),np.clip(b[valid],-48,12)
        if f=='partial_ms':
            valid = array(ref,'harmonics')>-36
            a,b = a[valid],b[valid]
        diff = abs(a-b)
        return np.nanmean(diff) if np.isfinite(diff).any() else np.nan
    slope_error = abs(slope(keys,data)-slope(keys,ref))
    count,sd = repeat_sd(allkeys,data)
    return [err('harmonics'),.5*(err('rise_ms')+err('partial_ms')),slope_error,
            np.mean(abs(array(data,'cents'))),count,*abs(sd-repeat_sd(allkeys,ref)[1]),
            *[err(f) for f in ('rise_ms','partial_ms','scoop','pre_db','bloom','cents',
                              'bands','stretch_cents','noise_db','level','decay_db')],
            slope(keys,data),*sd,*abs(note_sd(keys,data)-note_sd(keys,ref))]


def accepted(k,r):
    return r['clarity']>=.5 and abs(r['cents'])<75


def compare(group):
    approved()
    notes = samples(group)
    if not notes:
        raise ValueError('Empty comparison group')
    ref = {k:r for k,r in notes.items() if accepted(k,r)}
    sets = {'reference':ref}
    # Staccatos and connected notes inform dispersion separately from
    # sustained solos. Compare original repeats against distinct strokes.
    for e in ('before','engine'):
        sets[e] = {}
        for key,x in synth(e,list(ref)):
            sets[e][key] = measure(x,key[1])
    (WORK/(group+'-measurements.json')).write_text(json.dumps(
        {e:list(d.items()) for e,d in sets.items()},default=encode,allow_nan=False))
    counts = [Counter(k[0] for k,r in json.loads((WORK/(g+'.json')).read_text()) if accepted(k,r))
              for g in ('fit','choose',group)]
    with (REPORT if group=='test' else WORK/'choose.csv').open('w') as f:
        out = csv.writer(f,lineterminator='\n')
        out.writerow(['instrument','fit','choose',group,'sustains or EH phrases','rejected','set',
                      'H1-12 MAE dB','onset MAE ms','brightness slope error','ET MAE cents',
                      'repeat groups','spread error ms','spread error level dB','spread error brightness dB',
                      'spread error cents','rise MAE ms','partial rise MAE ms','scoop MAE cents','pre-tone MAE dB',
                      'brightness bloom MAE dB','pitch vs player MAE cents','band MAE','stretch MAE cents',
                      'noise MAE dB','relative level MAE dB','partial decay MAE dB','brightness slope',
                      'rise SD ms','level SD dB','brightness SD dB','pitch SD cents',
                      'across notes SD error ms','across notes SD error level dB',
                      'across notes SD error brightness dB','across notes SD error cents'])
        for n in NAMES:
            allkeys = [k for k in ref if k[0]==n]
            keys = [k for k in allkeys if k[3]=='held' or n=='english-horn']
            if not keys: continue
            errors = {}
            for e,data in sets.items():
                metrics = scores(keys,allkeys,ref,data)
                errors[e] = np.array(metrics)[[0,1,3]]
                out.writerow([n,*[c[n] for c in counts],len(keys),sum(k[0]==n for k in notes)-len(allkeys),
                              'after' if e=='engine' else e,
                              *[round(float(x),3) if np.isfinite(x) else '' for x in metrics]])
            print(n,len(keys),np.round(errors['before'],2),np.round(errors['engine'],2),
                  'pass' if np.all(errors['before']>errors['engine']) else 'keep',flush=True)


if __name__=='__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('action',choices=['listen','choose','test'])
    action = parser.parse_args().action
    if action=='listen': listen()
    else: compare(action)
