"""One final pass. Per-note measurements are retained so reporting never reopens a test note."""
import argparse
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
    for n in NAMES:
        # A soft pickup, two strokes at equal pressure, a rising answer, and a long release.
        line = [(-12,56,187,22),(-5,71,97,14),(0,84,112,22),(0,84,112,22),
                (3,94,130,12),(7,107,171,21),(12,116,238,25),(10,87,101,12),
                (7,82,155,18),(0,63,304,184)]
        jobs = [[n,[[MID[n]+d,v,a,b] for d,v,a,b in line]]]
        pair = [render(e,jobs) for e in ('before','engine')]
        gain = min(1.,.93/max(np.max(abs(x)) for x in pair))
        for tag,x in zip(('before','after'),pair):
            assert 4*SR<=len(x)<=6*SR
            w.wav(dest/f'{n}-{tag}.wav',x*gain,SR)
        a = (187+22+97+14)*128
        b = a+134*128
        x = pair[1]
        assert not np.array_equal(x[a:a+112*128],x[b:b+112*128])
        print(n,'gain',round(gain,3),'repeated stroke correlation',round(np.corrcoef(x[a:a+112*128],x[b:b+112*128])[0,1],3))


def compare(group):
    rows = approved()
    if group=='test':
        if REPORT.exists():
            raise FileExistsError('This split is spent. Read wind_results.csv.')
        # Exclusive marker before any decode. Preserve all three raw measurement sets.
        with (WORK/'test.lock').open('x') as f:
            for p in (ROOT/'build/before/s88engine.wasm',ROOT/'build/engine/s88engine.wasm',LAB/'wind_body.json'):
                print(p.name,hashlib.sha256(p.read_bytes()).hexdigest(),file=f)
    data = references(group)
    assert len(data)==sum(g==group and s!='bricks' for g,_,_,_,s,_,_ in rows)
    sets = {'reference':data}
    if group=='test':
        (WORK/'reference.json').write_text(json.dumps(list(data.items()),default=encode))
    for e in ('before','engine'):
        sets[e] = {key:measure(x,key[1]) for key,x in synth(e,list(data))}
    (WORK/(group+'-measurements.json')).write_text(json.dumps(
        {e:list(d.items()) for e,d in sets.items()},default=encode,allow_nan=False))
    with (REPORT if group=='test' else WORK/'choose.csv').open('w') as f:
        out = csv.writer(f,lineterminator='\n')
        out.writerow(['instrument','fit','choose','test','set','H1-12 MAE','band MAE','onset MAE ms',
                      'pitch MAE cents','stretch MAE cents','noise MAE','relative level MAE','partial decay MAE',
                      'onset ms','pitch cents','stretch cents','noise dB','level dBFS',
                      *[t+str(i+1) for t in ('attack','sustain','end') for i in range(7)],
                      *['end minus sustain H'+str(i+1) for i in range(6)]])
        for n in NAMES:
            keys = [key for key in data if key[0]==n]
            if not keys: continue
            counts = [sum(r[0]==g and r[1]==n for r in rows) for g in ('fit','choose','test')]
            def values(e,field):
                a = np.array([sets[e][k][field] for k in keys],float)
                if field=='harmonics': return np.maximum(-48,a)
                if field=='decay_db': return np.clip(a,-48,12)
                return a
            for e in sets:
                def err(field):
                    a,b = values(e,field),values('reference',field)
                    if field=='level':
                        a,b = a-np.median(a),b-np.median(b)
                    if field=='decay_db':
                        mask = values('reference','harmonics')[:,:6] > -36
                        a,b = a[mask],b[mask]
                    return np.nanmean(abs(a-b))
                metrics = [err(k) for k in ('harmonics','bands','rise_ms','cents','stretch_cents','noise_db','level','decay_db')]
                medians = np.concatenate([np.ravel(np.nanmedian(values(e,k),axis=0)) for k in
                                         ('rise_ms','cents','stretch_cents','noise_db','level','bands','decay_db')])
                out.writerow([n,*counts,'after' if e=='engine' else e,
                              *[round(float(x),2) if np.isfinite(x) else '' for x in [*metrics,*medians]]])
                if e!='reference': print(n,e,np.round(metrics,2))


if __name__=='__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('action',choices=['listen','choose','test'])
    action = parser.parse_args().action
    if action=='listen': listen()
    else: compare(action)
