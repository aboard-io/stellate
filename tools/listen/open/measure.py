"""Offline evidence only. Read selected originals in memory, write hashes and numbers."""
import csv
import hashlib
import io
import itertools
import json
import os
import re
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import fftconvolve, resample_poly

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
REF = Path(os.environ['STELLATE_REF']).resolve()
sys.path[:0] = [str(HERE.parent), str(ROOT/'tools/model_lab')]
import spread as s
import fit_gestures as g
from windkit import hz, key_of, pitch


SR = s.SR
TINY = 'open-more/tinysol-all'
VSCO = 'open-more/vsco2-more'
BRICKS = 'open-more/choralebricks'
DRUM = 'open-sfz/freepats__world-percussion'
BASS = 'open-sfz/sfzinstruments__karoryfer.growlybass'
names = dict(Vn='violin', Va='viola', Vc='cello', Cb='double bass', ASax='saxophone',
             Ob='oboe', Hn='french horn', Fl='flute', ClBb='clarinet', Bn='bassoon',
             TpC='trumpet', Tbn='trombone', BTb='tuba', Acc='accordion')
brass = ('trumpet','french horn','trombone','tuba')
expected, used, rows = {}, {}, []


def verify():
    with (ROOT/'tools/sources/files.tsv').open() as f:
        for r in csv.DictReader(f, delimiter='\t'):
            expected[r['path']] = r['sha256']
    for folder in (TINY, VSCO, BRICKS, DRUM, BASS):
        for line in (REF/folder/'SHA256').read_text().splitlines():
            h, path = line.split('  ', 1)
            name = folder+'/files/'+path
            if expected.setdefault(name, h) != h:
                raise ValueError(name)
    register = json.loads((ROOT/'tools/sources/sources.json').read_text())
    terms = {'tiny':'CC BY 4.0', 'bricks':'CC BY 4.0', 'vsco':'CC0 1.0',
             'growlybass':'CC0 1.0','world':'CC0 1.0'}
    for key in [*terms,'iowa']:
        entry = next(r for r in register if r['id']==key)
        if not entry.get('terms_read') or entry['verdict']!='open' or (
                key in terms and entry['license']!=terms[key]) or (
                key=='iowa' and 'without restrictions' not in entry['license']):
            raise ValueError(key)
    for folder, proof in [(TINY,'SOURCE.json'), (BRICKS,'SOURCE.json'),
                          (VSCO,'files/LICENSE'), (DRUM,'files/LICENSE.txt'), (BASS,'files/LICENSE')]:
        text = (REF/folder/proof).read_text()
        if proof.endswith('json'):
            if json.loads(text)['license'] != 'cc-by-4.0' or not json.loads(text)['terms_read']:
                raise ValueError(folder)
        elif 'CC0 1.0 Universal' not in text:
            raise ValueError(folder)
    for folder, phrase in [('keys','CC0'), ('strings','without restrictions'), ('strings','CC0')]:
        if phrase not in (REF/folder/'README.txt').read_text():
            raise ValueError(folder)
    from wind_sources import split, snapshot
    wind = sorted(split())
    if snapshot(wind) != (ROOT/'tools/model_lab/wind_split.sha256').read_text().strip():
        raise ValueError('wind split changed')
    return {h for group,*_,h in wind if group == 'test'}


def read(source, path):
    file = REF/path
    if file.resolve() != file or not file.is_relative_to(REF):
        raise ValueError(path)
    data = file.read_bytes()
    digest = hashlib.sha256(data).hexdigest()
    if digest != expected[path] or digest in sealed:
        raise ValueError(path)
    used[path] = (source, digest)
    return data


def mono(data):
    x, rate = sf.read(io.BytesIO(data), always_2d=True)
    x = x.mean(axis=1)
    return x if rate == SR else resample_poly(x, SR, rate)


def add(family, metric, session, key, take, values):
    if values is not None and np.isfinite(values).all():
        rows.append([family, metric, session, key, take, *np.round(values, 8)])


def sustain(family, session, key, dyn, path, x, data):
    if family in g.FAMILIES:
        label = 'soft' if dyn == 'pp' else 'firm'
        add(family, label, session, (key,dyn), path, g.profile(data))
    if family in g.FAMILIES[:4]:
        front = s.coming(x)
        if front:
            add(family, 'bow', session, (key,dyn), path, [-front[i] for i in (3,4,6,8)])
        if family != 'double bass':
            v = s.own_way(x[:3*SR], hz(key), convolve=fftconvolve)
            if v:
                add(family, 'partials', session, (key,dyn), path, v[3:])
    elif len(x) > SR:
        with np.errstate(invalid='ignore', divide='ignore'):  # silence outside the sounding span
            v = s.held_one(x, hz(key))
        if len(v[0]) >= 125:
            m = s.moves(*(channel[:150] for channel in v))
            add(family, 'held', session, (key,dyn), path, [m['level slow'], m['colour slow']])
        if family in brass:
            t = s.trembling(x, hz(key), dict(s.HORNS)[family])
            if t:
                add(family, 'tremble', session, (key,dyn), path, t[4:])


def singles():
    for path in sorted(expected):
        if path.startswith(TINY+'/files/'):
            m = re.fullmatch(r'(\w+)-ord-([A-G]#?\d)-(pp|mf|ff)-(?:N|[1-4]c|alt\d+)-N.wav', Path(path).name)
            if not m or m[1] not in names:
                continue
            family, key, dyn = names[m[1]], key_of(m[2]), m[3]
            source = 'tiny'
        elif path.startswith(VSCO+'/files/'):
            m = re.search(r'/(Flute/susNV|Clarinet/susLong|Oboe/Sus|Bassoon/sus|Tuba/sus|F Horn/sus)/.*_([A-G]#?\d)_v([123])_', path)
            if not m or expected[path] in sealed:
                continue
            if m[3] == '2' and not m[1].startswith('Bassoon'):
                continue
            family = m[1].split('/')[0].lower().replace('f horn','french horn')
            key, dyn, source = key_of(m[2])+12, 'pp' if m[3]=='1' else 'ff', 'vsco'
        else:
            continue
        data = read(source, path)
        sustain(family, source, key, dyn, path, mono(data), data)


def runs():
    families = dict(Violin='violin', Viola='viola', Cello='cello', Bass='double bass',
                    AltoSax='saxophone', Horn='french horn', TenorTrombone='trombone',
                    Trumpet='trumpet', Tuba='tuba')
    for path in sorted(expected):
        if not re.match(r'(strings/\w+-iowa/dynamics/\w+.arco\.|winds-iowa/dynamics/)', path):
            continue
        fields = Path(path).name.split('.')
        if fields[0] not in families:
            continue
        family = families[fields[0]]
        dyn = next(a for a in fields if a in ('pp','mf','ff'))
        m = re.search(r'\.([A-G]b?\d)([A-G]b?\d)?\.',path)
        if not m:
            continue
        low, high = key_of(m[1]), key_of(m[2] or m[1])
        x = mono(read('iowa', path))
        # Separate the original chromatic runs at quiet gaps. Reject count or pitch mismatches.
        n = SR//100
        gap = 5 if path.startswith('winds-iowa/') else 20
        e = np.mean((x[:len(x)//n*n].reshape(-1,n)-x.mean())**2, axis=1)
        active = np.flatnonzero(e > np.percentile(e,99)*.001)
        notes = [p for p in np.split(active, np.where(np.diff(active)>gap)[0]+1) if len(p)>55]
        if len(notes) != high-low+1:
            continue
        for key, p in enumerate(notes,low):
            start, stop = max(0,(p[0]-gap//2)*n), (p[-1]+1+gap//2)*n
            y = x[start:stop]
            mid = len(y)//2
            freq, clarity = pitch(y[mid-6000:mid+6000],hz(key))
            if clarity < .5 or abs(1200*np.log2(freq/hz(key))) > 50:
                continue
            buf = io.BytesIO()
            sf.write(buf, y[:SR], SR, format='WAV', subtype='DOUBLE')
            sustain(family, 'iowa', key, dyn, f'{path}@{start}', y, buf.getvalue())


def strokes():
    groups = defaultdict(list)
    for path in sorted(expected):
        if path.startswith('keys/upright-vsco2-nr1/'):
            family, source = 'upright piano','vsco'
        elif path.startswith('strings/doublebass-vsco2/Pizz/'):
            family, source = 'plucked upright','vsco'
        elif path.startswith(BASS+'/files/sustain/'):
            family, source = 'finger bass','growlybass'
        elif re.search(r'/samples/(?:High|Low)?Conga/v\d_\d+_\d+.flac$',path) and path.startswith(DRUM+'/'):
            family, source = 'hand drums','world'
        else:
            continue
        key = re.sub(r'_rr\d+\.wav$|_\d+\.flac$', '',path, flags=re.I)
        if key != path:
            groups[family, source, key].append(path)
    for (family,source,key), paths in groups.items():
        if len(paths)<2:
            continue
        takes = [(p,s.stroke(mono(read(source,p)))) for p in sorted(paths)]
        for (p,a),(q,b) in itertools.combinations(takes,2):
            add(family,'stroke',source, key, p+'+'+q, [abs(a['level']-b['level']),
                s.apart(a['front'],b['front']),s.apart(a['body'],b['body'])])


def phrases():
    residuals = defaultdict(list)
    base = BRICKS+'/files/01_AudioAndAnnotations/'
    meta = read('bricks', base+'metadata_tracks.csv').decode().splitlines()
    for r in csv.DictReader(meta,delimiter=';'):
        name = r['instrument'].lower().replace('alto saxophone','saxophone')
        if name not in dict(s.HORNS) or r['song_id'].startswith('Vulpius'):
            continue
        track = base+r['song_id']+'/tracks/'+r['path_audio']
        session = 'bricks-'+str(int(r['performer'].split('_')[1]))
        x = mono(read('bricks',track))
        over = dict(s.HORNS)[name]
        alignment = track.replace('/tracks/', '/alignments/').replace('.wav','.csv')
        score = list(csv.DictReader(read('bricks',alignment).decode().splitlines(),delimiter=';'))
        notes = [(round(float(a['start_sec'])*SR),round(float(a['end_sec'])*SR)) for a in score]
        if len(notes)<6:
            continue
        values = []
        for a,b in notes:
            y = x[a:b]
            t = s.thirds(y)
            values.append([10*np.log10(t[s.THIRD>over].sum()/t[s.THIRD<=over].sum()), 100*s.pitch_of(y)])
        v = np.array(values)
        for _, group in itertools.groupby(enumerate(score),lambda pair:pair[1]['pitch']):
            indices = [i for i,_ in group]
            run = v[indices]
            if len(run)>=5 and np.max(abs(np.diff(run[:,1])))<60:
                residuals[name,session].extend(np.column_stack([s.against(col) for col in run.T]))
    # Fit neighbourhoods within runs only. Each player's pooled MAD is one observation.
    for (name,session), values in sorted(residuals.items()):
        add(name,'repeat',session,len(values),session,1.4826*np.median(np.abs(values),axis=0))


if __name__ == '__main__':
    (ROOT/'build').mkdir(exist_ok=True)
    sealed = verify()
    for step in (phrases, strokes, singles, runs):
        step()
        print(step.__name__, len(rows), flush=True)
    with (HERE/'inputs.tsv').open('w') as f:
        w = csv.writer(f,delimiter='\t',lineterminator='\n')
        w.writerow(['source','sha256','path'])
        w.writerows([*used[p],p] for p in sorted(used))
    with (ROOT/'build/open-takes.json').open('w') as f:
        json.dump(rows,f,allow_nan=False)
