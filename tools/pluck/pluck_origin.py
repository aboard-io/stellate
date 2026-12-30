"""One-coordinate tests on the unchanged GUITAR. No fitting or shipping."""
import csv
import hashlib
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
from collections import defaultdict

import numpy as np

import lab
import refs
import table

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT/'tools/model_lab'))
import recording_evidence as evidence
from writer_evidence import pinned
from pluck_sound import Sound, fitted_table

TRUNK = 'd5802843925fa829947cb05064be74fcf71f6c17'
MANIFEST = '64eddfc2df635b16ea8ed23842b07ec9993d9dc538f2c4668dcc3a5b68ca87ad'
BANKS = dict(sitar='sitar', muted='guitar-techs', harmonics='guitar-techs',
             fretless='ergo', pipa='pipaset', dulcimer='dulcimer-fs')
TECH = dict(muted='PalmMute', harmonics='Harmonics')
PROBE = 'origin_probe'
SPLIT = HERE/'pluck_split.csv'
SPLIT_SHA = '8db379dbecf0f25c00e6d060e2e0cb76f6f9779e7d409cabc6e3898b24feec2b'


# Writers predate the double-course option. Check playback against the
# merged snapshot, while retaining TRUNK for the historical attribution.
MERGED = '9248ba3a51ad9a5b7edd2d1397b5e3b8d4c43dbe'


def check_trunk():
    live = Sound(lambda path: (ROOT/path).read_text())
    baseline = Sound(lambda path: pinned(ROOT, MERGED, path))
    header = 'src/stellate88/GuitarTables.h'
    fitted = fitted_table(live.read(header))
    if fitted != fitted_table(table.guitar_rows()) or fitted != fitted_table(baseline.read(header)):
        raise ValueError('GUITAR fitted table differs from generated or merged constants')
    for (name,a),(key,b) in zip(live.constants(),baseline.constants(),strict=True):
        if name == 'factory':
            # The only changes since the merge are the retired AMP settings
            # and the X cable. Compare every remaining amount exactly.
            for title in ('Overdriven guitar', 'Distortion guitar'):
                for j in range(1, 7):
                    del b['electric', f'{title}.amp.p{j}']
                cable = ('electric', title+'.cable[1]')
                assert b[cable] == 25
                b[cable] = .25
        if name != key or a != b:
            raise ValueError(f'GUITAR constants changed in {name} since {MERGED}')
    return live


def profile(name):
    """Use the C++ precision, including table.py's post-fit playing setup."""
    p, _ = table.profile(name)
    return {k: [float(table.num(x, k)) for x in (p[k] if k in table.LEN else [p[k]])]
            for k in table.ORDER}


def selected_items():
    data = json.loads((Path(lab.LAB)/'r2_split_manifest.json').read_text())
    payload = json.dumps(data['datasets'], sort_keys=True, separators=(',', ':')).encode()
    if hashlib.sha256(payload).hexdigest() != MANIFEST or data['manifest_sha256'] != MANIFEST:
        raise ValueError('Unexpected round-two split')
    for name in BANKS:
        if name == 'dulcimer':
            # Pack 19445 is absent from R2. Split on metadata alone before decoding.
            notes = refs.index('dulcimer_fs')
            if not refs.split_three(notes)['splittable']:
                raise ValueError('Missing dulcimer split')
            for r in notes:
                r['rel_file'] = str(Path(r['file']).relative_to(refs.reference_root()))
        else:
            notes = data['datasets']['pipaset' if name == 'pipa' else name]['items']
        for r in notes:
            if r['split'] in ('fit', 'choose'):
                if name in TECH and r['player'] != 'P1':
                    raise ValueError('Unexpected player')
                yield dict(r, instrument=name)


def split_csv():
    """Export only the fit/choose projection of the original local split."""
    out = io.StringIO()
    fields = 'instrument split key vel string player len_s rel_file'.split()
    writer = csv.DictWriter(out, fields, extrasaction='ignore', lineterminator='\n')
    writer.writeheader()
    writer.writerows(selected_items())
    return out.getvalue()


def approved():
    text = SPLIT.read_text()
    if hashlib.sha256(text.encode()).hexdigest() != SPLIT_SHA:
        raise ValueError('Unexpected evidence split')
    for r in csv.DictReader(io.StringIO(text)):
        n = r['instrument']
        if r['split'] not in ('fit', 'choose') or n in TECH and r['player'] != 'P1':
            raise ValueError(r)
        r['key'], r['vel'] = int(r['key']), float(r['vel'])
        if n in TECH:
            r['string'], r['len_s'] = int(r['string']), float(r['len_s'])
        yield n, BANKS[n], r


def references():
    # Re-decode registered inputs. Never trust an old sampler/fit cache.
    with (ROOT/'tools/sources/files.tsv').open() as f:
        hashes = {(r['source'], r['path']): r['sha256'] for r in csv.DictReader(f, delimiter='\t')}

    def checked(source, path):
        file = Path(refs.verify_open_path(str(Path(refs.reference_root())/path)))
        if hashlib.sha256(file.read_bytes()).hexdigest() != hashes[source, path]:
            raise ValueError(path)
        return file

    files = defaultdict(list)
    for n, source, r in approved():
        files[n, source, r['rel_file']].append(r)
    out = defaultdict(list)
    for (n, source, path), notes in sorted(files.items()):
        file = checked(source, path)
        segments = defaultdict(list)
        if n in TECH:
            tech = TECH[n]
            midi = file.parents[2]/'midi'/f'midi_{tech}.mid'
            checked(source, str(midi.relative_to(refs.reference_root())))
            for event in refs._guitar_techs(tech, ('P1',)):
                if Path(event['file']) != file:
                    raise ValueError(path)
                segments[event['key'], round(event['vel'], 4), event['string']].append(event['seg'])
        audio = subprocess.check_output(['ffmpeg','-v','error','-i',file,'-ac','1','-ar','48000','-f','f32le','-'])
        x = np.frombuffer(audio, np.float32)
        for r in notes:
            k, v = r['key'], round(r['vel']*127)
            # Same MIDI event may recur. Reproduce the onset cut and match
            # the frozen duration, consuming each segment at most once.
            candidates = segments[k, r['vel'], r['string']] if n in TECH else [(0, len(x)/refs.SR)]
            for seg in candidates:
                a, b = (int(t*refs.SR) for t in seg)
                y = refs.clean(x[a:b], k)
                onset = refs.onset(y)
                if n in TECH:
                    length = min(1.51 if n == 'muted' else 4.01, (len(y)-max(0,onset-480))/refs.SR)
                    if abs(length-r['len_s']) > .001:
                        continue
                candidates.remove(seg)
                power = evidence.spectrum(y[onset:], k)
                if np.isfinite(power).all():
                    out[n].append((source, path, (k,v), power))
                break
            else:
                raise ValueError(f'Unmatched split item {r}')
    return out


def grids(name, p):
    # Physical domains fixed independently of the tested values.
    for field, lo, hi in [('pluckM',.01,.31), ('steep',.25,4), ('wide',-1.5,2.5),
                          ('blur',0,.6), ('follow',-1,2), ('hG',0,1), ('symp',0,3)]:
        yield field, 0, np.linspace(lo, hi, 13)
    if p['pickupM'][0]:
        yield 'pickupM', 0, np.linspace(.01,.25,13)
    else:
        yield 'under', 0, np.linspace(0,18,13)
    for i in range(3):
        yield 'fc', i, np.geomspace(150,20000,17)
    if not p['every'][0]:
        for i in range(2):
            yield 'fretLoss', i, np.linspace(0,6,13)
    if name == 'sitar':
        for i, lo, hi in [(0,.02,12),(2,.01,8),(3,.002,.1),(4,.001,1),(5,.02,3)]:
            yield 'buzz', i, np.geomspace(lo,hi,17)


def sweep(name, observations):
    p = profile(name)
    keys = sorted({k for _,_,k,_ in observations})
    obs = [(s,path,keys.index(k),h) for s,path,k,h in observations]
    model = table.GUITARS.index(name)
    specs = [dict(model=model,key=k,vel=v/127,seed=88,secs=.43) for k,v in keys]
    print(name, len(keys), 'conditions', len(obs), 'notes', flush=True)
    with tempfile.TemporaryDirectory(dir=lab.LAB) as folder:
        path = Path(folder)/'profile.txt'

        def render():
            path.write_text(''.join(f"{k} {len(a)} " + ' '.join(map(str,a)) + '\n' for k,a in p.items()))
            return lab.render(specs,PROBE,jobs=1,args=['--prof',str(model),str(path)])

        if not np.array_equal(render(), lab.render(specs,PROBE,jobs=1)):
            raise ValueError('Profile differs from compiled table')
        for field,i,samples in grids(name,p):
            trunk = p[field][i]
            predictions = []
            for x in samples:
                p[field][i] = x
                predictions.append([evidence.spectrum(y[480:],k) for y,(k,v) in zip(render(),keys)])
            p[field][i] = trunk
            curves = evidence.curves_by_file(predictions,obs)
            label = f'{field}[{i}]' if field in table.LEN else field
            for row in evidence.summarize(samples,curves):
                row['issues'] = ' / '.join(row['issues'])
                yield dict(instrument=name,field=label,**row)


def main():
    check_trunk()
    if (Path(lab.LAB)/'r2_split_manifest.json').exists() and split_csv() != SPLIT.read_text():
        raise ValueError('Local split differs from saved inputs')
    notes = references()
    if set(notes) != set(BANKS):
        raise ValueError(f'Incomplete collection: {list(notes)}')
    lab.build(PROBE)
    rows = [row for n in BANKS for row in sweep(n,notes[n])]
    with (HERE/'pluck_estimates.csv').open('w') as f:
        fields = 'instrument field source total files notes interior estimate low high MAE_dB span_dB issues'
        out = csv.DictWriter(f,fields.split(),lineterminator='\n')
        out.writeheader()
        out.writerows(rows)


if __name__ == '__main__':
    main()
