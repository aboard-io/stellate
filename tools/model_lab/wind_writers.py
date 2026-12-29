"""Offline provenance of the pinned fit. Never read samples or run an optimizer."""
import ast
from collections import defaultdict
from functools import cache
import json
import subprocess
import sys

import tonefit
import windkit
from wind_origin import TRUNK, pinned
from wind_sources import LAB, ROOT, TERMS, inventory

sys.path.insert(0, str(LAB.parent))
from listen import spread
sys.path.pop(0)


@cache
def recording_inputs():
    """Replay the selectors against the file ledger, including the release study."""
    files = {windkit.REF/path:(source, int(size)) for source,size,_,path in inventory()
             if path.startswith(('flutes-reeds/', 'winds-iowa/'))}
    by_model = defaultdict(set)
    ends = defaultdict(set)
    runs = [pattern for _,_,pattern in spread.ending_runs()]
    for path,_,_,_,model in windkit.tasks({p:size for p,(_,size) in files.items()}):
        source = files[path][0]
        by_model[model].add(source)
        if any(path.match(pattern) for pattern in runs):
            ends[model].add(source)

    # The archive loop was removed when the new split was locked. Read only
    # its literal (archive, model) pairs, never run the old loader.
    tree = ast.parse(pinned('tools/model_lab/windkit.py'))
    loop, = [node for node in ast.walk(tree) if isinstance(node, ast.For)
             and ast.unparse(node.target) == '(z, inst)' and 'phil' in ast.unparse(node)]
    for _,model in ast.literal_eval(loop.iter):
        by_model[model].add('phil')
    return by_model, ends


def source_id(sources):
    source, = sources
    if source != 'phil' and source not in TERMS:
        raise ValueError(f'Unregistered wind fit source {source}')
    return source


@cache
def table_changes(path):
    """Last *value* change, ignoring reformatting and later tuning passes."""
    history = subprocess.check_output(
        ['git','log','--format=%H',TRUNK,'--',path], cwd=ROOT, text=True)
    previous, revisions = {}, {}
    for rev in reversed(history.split()):
        data = json.loads(subprocess.check_output(['git','show',rev+':'+path], cwd=ROOT))
        if 'params' in data:
            cells = {(model,key):pair for key,param in data['params'].items()
                     for model,pair in zip(data['models'],param['rows'])}
        else:
            cells = {(bank,row['name']):row['bands'] for bank,rows in data.items() for row in rows}
        for cell,value in cells.items():
            if previous.get(cell) != value:
                revisions[cell] = rev[:9]
        previous = cells
    return revisions


def fit_origin(model, key, pair):
    """tonefit.apply writes parameter pairs and radiation together. Membership
    alone would count inherited defaults and later manual edits as new fits."""
    c = tonefit.INST[model]
    rev = table_changes('tools/fit/fitted/'+c['table']+'.json')[model,key]
    params = {tonefit.key_of(k):p for k,p in c['params'].items()}
    if key not in params:
        return False, f'{rev} fixed/default, pitch servo or inherited setting outside tonefit.py (WIND.md 10)'
    if rev != radiation_revision(model):
        return False, f'{rev} inherited or manual, separate from tonefit.py band fit'
    lo,hi,line = params[key]
    if not all(lo <= v <= hi for v in pair) or (not line and pair[0] != pair[1]):
        raise ValueError(f'{model} {key} {pair} inconsistent with tonefit.py')
    if pair == [1,1] or pair == [0,0]:
        return False, f'{rev} neutral pair, no separate fit claim'
    return True, rev


def radiation_revision(model):
    return table_changes('tools/fit/radiation.json')[tonefit.INST[model]['rad'],model]


def band_fields(bands):
    """Probe the writer's coordinates. Only varying cells are fit outputs."""
    peaks = len(bands)-2
    a,b = (tonefit.unpack_bands([x]*(5+3*peaks), peaks) for x in (0,1))
    for j,band in enumerate(bands):
        for field,value,low,high in zip(('type','hz','db','q'),band,a[j],b[j],strict=True):
            if low == high and value != low:
                raise ValueError(f'Unexpected fixed band {j} {field}: {value}')
            yield f'band{j}.{field}',value,low != high
