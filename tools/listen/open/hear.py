"""Three original phrases per pair. Use the two private builds for the final comparison."""
import argparse
import csv
import json
import subprocess

import numpy as np
import soundfile as sf

from engine import CENTRES, SR, synth
from report import HERE, ROOT, previous, write

OUT = ROOT/'build/hear'
# Native winds take the sax curve. The built reed pipe takes the clarinet curve.
TRIAL = {'saxophone':'Alto sax, model', 'clarinet':'Reed pipe, built', 'french horn':'French horn, model'}
FINAL = {name:name.capitalize()+', model' for name in ('flute','oboe','trumpet','violin','cello')}
# Semitones from centre, sounding ms, rest ms. Leave space for the release.
PHRASES = [
    [(0,430,90),(2,330,80),(5,620,850)],
    [(3,210,75),(3,230,110),(-2,350,100),(0,490,850)],
    [(-5,540,110),(2,270,70),(0,350,100),(3,680,900)]
]


def loudness(samples):
    """Read integrated LUFS only. Never use the filter's audio output."""
    result = subprocess.run(['ffmpeg','-nostdin','-hide_banner','-f','f32le','-ar',str(SR),
        '-ac','2','-i','pipe:0','-af','loudnorm=print_format=json','-f','null','-'],
        input=samples.astype('<f4').tobytes(),stderr=subprocess.PIPE,check=True)
    log = result.stderr.decode()
    level = float(json.loads(log[log.rindex('{'):log.rindex('}')+1])['input_i'])
    assert np.isfinite(level)
    return level


def trial_curve(family):
    # Reconstruct the earlier outside-only listening test from its baseline.
    after = [v for values in previous().values() for v in values]
    with (HERE/'comparison.tsv').open() as f:
        for i,r in enumerate(csv.DictReader(f,delimiter='\t')):
            if r['location']!='GestureFit.h' or r['family']!=family:
                continue
            if not float(r['take_p05'])<=after[i]<=float(r['take_p95']):
                assert family!='french horn' or r['measure']=='soft'
                after[i] = float(r['open'])
    return after


def audition(family, preset, trial):
    velocities = (34,40,37) if family=='french horn' else (38,109,70)
    jobs = []
    for phrase, velocity in zip(PHRASES,velocities,strict=True):
        notes = [[CENTRES[family]+d,velocity,round(on*SR/1000),round(off*SR/1000)]
                 for d,on,off in phrase]
        job = dict(name=preset,notes=notes)
        if family=='clarinet':
            job['player'] = 58
        jobs.append(job)
    if trial:
        curve = trial_curve(family)
        before,after,repeat = synth(jobs),synth([dict(j,curve=curve) for j in jobs]),synth(jobs)
    else:
        before = synth(jobs,'build/before')
        if family=='cello':
            # Replay the rejected candidate in memory. The released points must null.
            current = synth(jobs,'build/engine')
            assert all(a.tobytes()==b.tobytes() for a,b in zip(before,current,strict=True))
            curve = [v for values in previous().values() for v in values]
            with (HERE/'comparison.tsv').open() as f:
                for i,row in enumerate(csv.DictReader(f,delimiter='\t')):
                    if row['decision']=='open declined by ear':
                        assert row['family']==family
                        curve[i] = float(row['open'])
            after = synth([dict(j,curve=curve) for j in jobs],'build/engine')
        else:
            after = synth(jobs,'build/engine')
        repeat = synth(jobs,'build/before')
    pairs = []
    for a,b,check in zip(before,after,repeat,strict=True):
        assert a.tobytes()==check.tobytes() and not np.array_equal(a,b), family
        # Match each phrase to its original level with a constant gain.
        pairs.append((a,b*10**((loudness(a)-loudness(b))/20)))
    tracks = [np.concatenate(x) for x in zip(*pairs)]
    # Use the same programme loudness across instruments as well. Re-meter
    # after gain because the integrated loudness gate can change membership.
    for x in tracks:
        for _ in range(3):
            error = -18 - loudness(x)
            if abs(error) <= .01:
                break
            x *= 10**(error/20)
        assert np.max(abs(x)) < .9
    saved = []
    label = family.replace(' ','-')
    for side,x in zip(('before','after'),tracks,strict=True):
        path = OUT/f'{label}-{side}.wav'
        sf.write(path,x,SR,subtype='PCM_24')
        saved.append(sf.read(path)[0])
    cuts = np.cumsum([len(a) for a,b in pairs])[:-1]
    for i,(a,b) in enumerate(zip(np.split(saved[0],cuts),np.split(saved[1],cuts),strict=True)):
        levels = loudness(a),loudness(b)
        assert abs(levels[0]-levels[1]) <= .1 and not np.array_equal(a,b), (family,i,levels)
        yield [label,preset,i+1,1,velocities[i],*levels]
    levels = list(map(loudness,saved))
    assert abs(levels[0]-levels[1]) <= .05, levels
    print(label,levels,'LUFS')


if __name__=='__main__':
    OUT.mkdir(exist_ok=True,parents=True)
    parser = argparse.ArgumentParser()
    parser.add_argument('--trial',action='store_true',help='replay the earlier outside-only proposals')
    trial = parser.parse_args().trial
    voices = TRIAL if trial else FINAL
    records = [r for family,preset in voices.items() for r in audition(family,preset,trial)]
    write('auditions.tsv' if trial else 'final.tsv',
          ['pair','preset','phrase','seed','velocity','before LUFS','after LUFS'],records)
