"""Trace the shipped tables offline. Only the optional onset check reads audio."""
import ast
import contextlib
import csv
from functools import cache
import hashlib
import io
import json
from pathlib import Path
import re
from unittest.mock import patch

import numpy as np

import derive
import fit
from pluck_origin import HERE, ROOT, TRUNK, refs, table
from writer_evidence import pinned, source_id, table_changes, varying_cells

PHYSICS, SELF, PAPER = 'physics', 'self-calibration', 'paper'
EAR, OPEN, TERMS, CLOSED = 'ear or untraced', 'open recording', 'open to measure only', 'closed material'
LAB = 'tools/pluck/'


@cache
def assignments(text):
    return {s.targets[0].id:s.value for s in ast.parse(text).body
            if isinstance(s, ast.Assign) and isinstance(s.targets[0], ast.Name)}


@cache
def instrument_specs(rev=TRUNK):
    # The replacement priors on this branch never wrote the retained tables.
    config = assignments(pinned(ROOT, rev, LAB+'instruments.py'))
    strings = ast.literal_eval(config['GTR'])
    specs = {}
    for entry in config['INST'].keywords:
        spec = {}
        for field in entry.value.keywords:
            expr = ast.unparse(field.value)
            if expr == 'GTR':
                value = strings
            elif expr == '[k + 12 for k in GTR]':
                value = [k+12 for k in strings]
            else:
                value = ast.literal_eval(field.value)
            spec[field.arg] = value
        specs[entry.arg] = spec
    return specs


@cache
def ledger():
    with (ROOT/'tools/sources/files.tsv').open() as f:
        return {r['path']:r for r in csv.DictReader(f, delimiter='\t')
                if r['path'].startswith('guitars/') or r['path'].endswith('/guitar.zip')}


@cache
def registered():
    return {s['id'] for s in json.loads((ROOT/'tools/sources/sources.json').read_text())
            if s['verdict']=='open'}


@cache
def sampler_sets(rev=TRUNK):
    # Read just the old condition and relative catalog entries. Never import
    # the historical reader, or invoke the installed library.
    tree = ast.parse(pinned(ROOT, rev, LAB+'refs.py'))
    branch, = [s for s in ast.walk(tree) if isinstance(s, ast.If)
               and any(isinstance(x, ast.Attribute) and x.attr=='library_index' for x in ast.walk(s))]
    call, = [s for s in ast.walk(branch) if isinstance(s,ast.Call)
             and isinstance(s.func,ast.Attribute) and s.func.attr=='library_index']
    arg = ast.unparse(call.args[0])
    assert arg in ('name', "name.rstrip('2')")
    catalog = assignments(pinned(ROOT, rev, 'tools/model_lab/heard.py'))['LIBRARY']
    entries = {k.value:v.elts for k,v in zip(catalog.keys,catalog.values,strict=True)
               if isinstance(v.elts[0],ast.Constant)}
    result = {}
    for name in ast.literal_eval(branch.test.comparators[0]):
        folder,patterns,_,_ = entries[name if arg=='name' else name.rstrip('2')]
        description = folder.value
        if isinstance(patterns,ast.ListComp) and 'X0' in ast.unparse(patterns.elt):
            layers = ast.literal_eval(patterns.generators[0].iter)
            description += ' layers ' + '/'.join(str(i) for i,_ in layers)
        result[name] = description
    return result


@cache
def recording_inputs(name,rev=TRUNK):
    if name in sampler_sets():
        return 'gb', sampler_sets(rev)[name]
    return open_inputs(name)


@cache
def open_inputs(name):
    files = ledger()

    def select(folder, pattern):
        return sorted(p for p in files if p.startswith(folder+'/') and Path(p).match(pattern))

    with patch.object(refs, '_files', select), patch.object(refs, 'REF', ''):
        notes = refs.index(name)
    sid = source_id((files[n['file']]['source'] for n in notes), registered())
    return sid, f'{len(notes)} indexed'


@cache
def stroke_inputs():
    sets = ast.literal_eval(assignments((ROOT/'tools/listen/spread.py').read_text())['SETS'])
    ids = set()
    for pattern, same in sets.values():
        if not pattern.startswith('guitars/'):
            continue
        groups = {}
        for path,r in sorted(ledger().items()):
            if Path(path).match(pattern):
                groups.setdefault(re.sub(same, '', path, flags=re.I), []).append(r['source'])
        repeated = [s for g in list(groups.values())[:60] if len(g)>1 for s in g[:6]]
        if repeated:
            ids.add(source_id(repeated, registered()))
    return ' '.join(sorted(ids))


@cache
def fitted(n):
    return json.loads((HERE/'fitted'/f'{n}.json').read_text())


def cells(profile):
    return {(k,i):x for k,a in profile.items() for i,x in enumerate(np.atleast_1d(a))}


def unpack(data):
    return {(section,k,i):x for section in ('prof','even')
            for (k,i),x in cells(data.get(section,{})).items()}


@cache
def changes(n):
    return table_changes(ROOT, TRUNK, LAB+f'fitted/{n}.json', unpack)


@cache
def inputs(n,rev=TRUNK):
    data = json.loads(pinned(ROOT, rev, LAB+f'fitted/{n}.json'))
    sets = data['sets']
    assert sets == instrument_specs(rev)[n]['sets'], (n,rev,sets)
    return {s:recording_inputs(s,rev)[0] for s in sets}


INSTALLED = {n for n,d in instrument_specs().items() if set(d['sets']) & sampler_sets().keys()}


@cache
def fitter(rev):
    return {s.name:s for s in ast.parse(pinned(ROOT, rev, LAB+'fit.py')).body
            if isinstance(s, ast.FunctionDef)}


def outputs(fn):
    """Actual assignment targets of the linear/measurement passes."""
    return {s.slice.value for s in ast.walk(fn) if isinstance(s, ast.Subscript)
            and isinstance(s.ctx, ast.Store) and ast.unparse(s.value)=='P'
            and isinstance(s.slice, ast.Constant)}


@cache
def parameters(n,rev):
    # As with tonefit.unpack_bands, vary the writer, not the observations.
    # Use the search at the last value change. Earlier fits lack
    # sympathy, tilt or contact controls. Isolate names, scales and apply()
    # from the pinned source. No optimizer, rendering, cache or loader.
    funcs = fitter(rev)
    body = funcs['search'].body
    start = next(i for i,s in enumerate(body) if isinstance(s,ast.Assign)
                 and ast.unparse(s.targets[0])=='names')
    end = next(i for i,s in enumerate(body) if isinstance(s,ast.FunctionDef) and s.name=='apply')
    spec = instrument_specs(rev)[n]
    raw = json.loads(pinned(ROOT, rev, LAB+f'fitted/{n}.json'))['prof']
    profile = {k:np.array(a) if len(a)>1 else a[0] for k,a in raw.items()}
    for k in ('mHz','mLoss','mG'):
        profile[k] = profile[k][:int(profile['nMode'])]
    # Probe inside bounds, including zeroed multiplicative coordinates.
    profile.update(burstDb=None, burstMs=6, steep=1., under=1.,
                   hG=.25, glide=1., symp=spec.get('symp',1))
    env = dict(I=spec, P=profile, np=np, NBURST=fit.NBURST, HHZ=fit.HHZ, GHZ=fit.GHZ)
    exec(compile(ast.Module(body[start:end+1], []), f'{rev}:fit.search', 'exec'), env)
    variable = varying_cells(lambda x: cells(env['apply'](np.full(len(env['names']),x*.1))))
    writers = {}
    for fn in ('stiffness','losses','pluck','body','glide'):
        if fn not in funcs or fn=='body' and not profile['nMode']:
            continue
        for key in outputs(funcs[fn]):
            if key in ('nMode','struck') or key=='pickupM' and 'pickup' not in spec:
                continue
            for i in range(len(raw.get(key,[]))):
                writers[key,i] = fn
    for key in variable:
        writers[key] = writers.get(key,'')+'+search'
    return {k:v.lstrip('+') for k,v in writers.items()}, env['b0']


@cache
def floor_values(n):
    d = fit.floor(instrument_specs().get(n,{}), dict(la=[0],lb=[0]))
    return {k:a[0] for k,a in d.items()}


def unresolved_gain(n,i):
    return (instrument_specs().get(n,{}).get('levels') is False
            and fitted(n)['prof']['gain'][i]!=0)


@cache
def direct(n,k,i):
    spec = instrument_specs()[n]
    p = fitted(n)['prof']
    rev = changes(n).get(('prof',k,i),'table.NEW')
    prior = EAR, f'{rev} instruments.py / fit.full or table default'
    if k not in p:
        return prior
    x = p[k][i]
    if n=='harmonics' and k in ('open','scale'):
        return PHYSICS, f'{rev} second harmonic of .645 m string'
    if k=='lev':
        delta = x-p[k][1]
        if i==1 or spec.get('levels') is False or (
                'lev' in spec and abs(delta-(spec['lev'][i]-spec['lev'][1]))<.002):
            return SELF, f'{rev} fit.loudness + fixed dynamic offset'
        if abs(delta-(-3 if i==0 else 2))<.002:
            return SELF, f'{rev} fit.loudness + fit.pluck minimum dynamic separation'
    if k=='B0' and x==spec[k][i]:
        return EAR, f'{rev} unchanged stiffness prior'
    if k=='w' and x==spec.get('w',[1]*6)[i]:
        return EAR, f'{rev} unchanged tension weight'
    if k in floor_values(n) and x==floor_values(n)[k]:
        return EAR, f'{rev} fit.floor minimum'
    if k in ('glide','under') and x==0:
        return EAR, f'{rev} disabled or at zero threshold'
    if k=='symp' and x==spec.get('symp',1):
        return EAR, f'{rev} fixed or unchanged sympathy'

    if k=='glide' and rev=='1f70e9c50':
        return SELF, f'{rev} picked bass glide rescaled for new ff level over single yr dynamic'
    # Old derived versions can supply setup or padding, never a direct fit.
    if (k,i) not in parameters(n,changes(n)['prof','H',0])[0]:
        return prior
    writers,seed = parameters(n,rev)
    if k=='burstDb' and x==seed[i]:
        return EAR, f'{rev} matches fit.search noise seed at saved precision'
    writer = writers.get((k,i))
    if not writer:
        return prior
    if k=='gain' and spec.get('levels') is False:
        if unresolved_gain(n,i):
            assert 'gb' in inputs(n,rev).values()
            return CLOSED, f'{rev} gb possible, nonzero raw gain despite levels=False, untraced'
        return SELF, f'{rev} levels=False, zero intercept'
    ids = inputs(n,rev)
    origin = CLOSED if 'gb' in ids.values() else OPEN
    src = ' + '.join(f'gb {s} ({recording_inputs(s,rev)[1]})' if sid=='gb'
                     else f'{sid} ({s})' if s!=sid else sid for s,sid in ids.items())
    if k=='fc' and (rev=='123d876e3' or n=='harmonics' and i!=1):
        writer = 'unheard (extrapolated from fitted response)'
    if n in ('muted','fretless','pop') and k=='fc' and i!=1:
        writer += ' with imposed rise (GUITAR.md §10)'
    if list(ids)!=list(inputs(n)):
        # Same clipped output does not establish independence from the later observations.
        mixed = changes(n)['prof','H',0]
        assert n=='sitar' and k=='w' and x in (.6,1.6)
        assert 'gb' in inputs(n,mixed).values() and (k,i) in parameters(n,mixed)[0]
        origin = CLOSED
        writer += f' at bound, also free in mixed {mixed} sitar + gb sitar2 fit'
    return origin, f'{rev} {src} fit.{writer}'


@cache
def derived(n):
    """Replay the actual donor mapping and compare before ROM polish."""
    with patch.object(derive, 'relative', lambda n: fitted(n)['prof']), contextlib.redirect_stdout(io.StringIO()):
        d,p = derive.build(n)
        base = cells(derive.full(d,p))
    changed = {key for key,x in cells(fitted(n)['prof']).items() if key in base and x!=base[key]}
    changed = {key for key in changed if key[0]!='lev'}
    if d.get('sample'):
        zones = json.loads((ROOT/'ui/samples.json').read_text())
        lo,hi = d['key']
        assert sum(z['name']==d['sample'] and lo<=z['root']<=hi for z in zones)==fitted(n)['notes'][0]
        run, = [s for s in ast.parse((HERE/'derive.py').read_text()).body
                if isinstance(s,ast.FunctionDef) and s.name=='run']
        apply, = [s for s in run.body if isinstance(s,ast.FunctionDef) and s.name=='apply']
        fields = {s.slice.value for s in ast.walk(apply) if isinstance(s,ast.Subscript)
                  and isinstance(s.ctx,ast.Store) and ast.unparse(s.value)=='Q'}
        assert all(k in fields for k,i in changed)
    else:
        assert not changed, (n,changed)
    return d,changed


def transfer(n,k,i):
    d,changed = derived(n)
    rev = changes(n).get(('prof',k,i),'table.NEW')
    if k=='lev':
        return SELF, f'{rev} derive.run loudness and fixed offsets'
    if k=='B0':
        return PHYSICS, f'{rev} derive.string with assumed material and gauge'
    if k in ('mHz','mLoss','mG') and d.get('body')=='cone':
        return EAR, f'{rev} derive.cone designed resonances'
    if (k in ('strings','open','scale','len','frets','every','course','courseCents',
              'octave','buzz','struck','relLoss','relMs','nMode','riseK')
            or k=='pluckM' and not d.get('every') or k=='fretLoss' and k in d):
        return EAR, f'{rev} derive.build / full setup'
    if k in floor_values(n) and fitted(n)['prof'][k][i]==floor_values(n)[k]:
        return EAR, f'{rev} derive.full fit.floor minimum'
    donor = d['frm']
    if k in ('la','lb','lc'):
        donor = d.get('strings',donor)
    if k in ('la','lb','lc','w','gain'):
        indices = d.get('stringsOf') if k in ('la','lb','lc') else None
        indices = indices or d['of']
        if indices:
            j = indices[i]
        else:
            anchors = instrument_specs()[d['frm']]['open']
            j = np.interp(d['open'][i], anchors, np.arange(len(anchors)))
    else:
        j = i
        if k=='fc':
            corners = fitted(donor)['prof']['fc']
            if i==0 or i==2 and corners[2]>2.2*corners[1]:
                j = 1
    # A blend keeps any measured contribution, even beside a loss floor.
    parts = [direct(donor,k,t) for t in sorted({int(j),int(np.ceil(j))})]
    origin = next(o for o in (CLOSED,OPEN,SELF,EAR,PHYSICS) if any(a==o for a,_ in parts))
    src = ' + '.join(dict.fromkeys(s for _,s in parts))
    if (k,i) in changed:
        assert 'fluid' in registered() and origin!=CLOSED
        origin = OPEN
        src += ' + fluid ROM polish'
        if rev=='123d876e3' and k=='fc':
            src += ' then dynamic extrapolation'
    return origin, f'{rev} derive via {donor}, {src}'


@cache
def setup(n):
    # Compare unrounded output to the overlay of the two persisted writers.
    data = fitted(n)
    raw = dict(table.NEW, **data['prof'])
    raw.update(data['even'])
    out,_ = table.profile(n)
    before = cells(raw)
    return {key for key,v in cells(out).items() if before.get(key)!=v}


def source(n,k,i):
    # The whole pop obstacle is replaced, including the zero reach.
    if n=='pop' and k=='buzz' or n=='dulcimer' and (k,i) in setup(n):
        assert k=='buzz' or (k,i)==('fc',2)
        return EAR, 'table.py playing setup c1975bef6'
    if k in ('mHz','mLoss','mG') and not fitted(n)['prof']['mHz'][i]:
        return EAR, 'derive.build 15 kHz cut, fit.full zero padding'
    if k in fitted(n)['even']:
        rev = changes(n)['even',k,i]
        real = ast.literal_eval(assignments(pinned(ROOT,rev,LAB+'even.py'))['REAL'])
        if n in real:
            return OPEN, f"{rev} {' '.join(inputs(n).values())} mf trend + even.fix"
        if k=='gainUp':
            return SELF, f'{rev} even.fix synthetic trend'
    origin,src = (direct if 'sets' in fitted(n) else transfer)(n,k,i)
    if k=='gain' and k in fitted(n)['even']:
        src += f' + even.fix {rev} synthetic correction'
    if (k,i) in setup(n):
        assert n in ('slap','pop') and (k,i)==('fc',2)
        src += ' x1.12 table.py c1975bef6'
    return origin,src


def check_onsets(path):
    """Optional reproduction, only on the registered local guitar archive."""
    import fit_gestures
    row, = [r for r in ledger().values() if r['path'].endswith('/guitar.zip')]
    if path.name!='guitar.zip' or hashlib.sha256(path.read_bytes()).hexdigest()!=row['sha256']:
        raise ValueError('Unexpected onset archive')
    with contextlib.redirect_stdout(io.StringIO()) as output:
        groups = fit_gestures.fit(path.parent,'guitar')
    if output.getvalue().strip() not in (ROOT/'src/stellate88/GestureFit.h').read_text():
        raise ValueError('Guitar onset medians changed')
    return [(len(train),len(test)) for train,test,_ in groups]


if __name__=='__main__':
    import sys
    print(check_onsets(Path(sys.argv[1])))
