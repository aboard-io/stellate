"""Shared offline writer checks from refit-winds 43792aac1.

wind_writers.table_changes with the JSON layout supplied by the caller,
and the expression helpers from wind_constants. No sibling checkout needed.
"""
import json
import re
import subprocess
from functools import cache


@cache
def pinned(root, rev, path):
    return subprocess.check_output(['git', 'show', f'{rev}:{path}'], cwd=root, text=True)


@cache
def table_changes(root, trunk, path, unpack):
    """Last value change per coordinate, ignoring reformatting."""
    history = subprocess.check_output(
        ['git', 'log', '--format=%H', trunk, '--', path], cwd=root, text=True)
    previous, revisions = {}, {}
    for rev in reversed(history.split()):
        cells = unpack(json.loads(pinned(root, rev, path)))
        for cell, value in cells.items():
            if previous.get(cell) != value:
                revisions[cell] = rev[:9]
        previous = cells
    return {key: revisions[key] for key in previous}


def source_id(sources, registered):
    source, = set(sources)
    if source not in registered:
        raise ValueError(f'Unregistered fit source {source}')
    return source


def varying_cells(unpack):
    """Generalize wind_writers.band_fields to a writer returning named cells."""
    low, high = (unpack(x) for x in (0, 1))
    if low.keys() != high.keys():
        raise ValueError('Parameter probe changed table shape')
    return {k for k in low if low[k] != high[k]}


def numbers(code):
    text = code.split('//')[0]
    return re.findall(r'(?<![\w.])[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?(?=f?\b)',text)


def block(lines,name,needle,enclosing=False):
    """Take a whole definition, including assignments moved within its braces."""
    source = lines(name)
    start, = [i for i,s in enumerate(source) if needle in s]
    start -= int(enclosing)
    assert '{' in source[start]
    depth = 0
    for i in range(start,len(source)):
        code = source[i].split('//')[0]
        depth += code.count('{')-code.count('}')
        if not depth:
            return start+1,i+1
    raise ValueError(needle)


# The repeated arm of a min/max is the same bound. Match the whole
# expression (including a scale or offset), never a set of values per line.
ATOM = r'(?:[\w.]+(?:\([\w. +\-]+\)|\[\w+\])?)'
BOUND = rf'-?{ATOM}(?:\s*[-+*/]\s*{ATOM})*'


def unique_bounds(code):
    # min(a * k, b * m), including cast expressions such as float(n - 8)
    code = re.sub(rf'({BOUND})\s*[<>]=?\s*({BOUND})\s*\?\s*\1\s*:\s*\2(?![\w.])',
                  r'minmax(\1, \2)',code)
    code = re.sub(rf'([<>]=?\s*({BOUND})\s*\?\s*)\2(?=\s*:)',r'\1_',code)
    code = re.sub(rf'([<>]=?\s*({BOUND})\s*\?\s*{ATOM}\s*:\s*)\2(?![\w.])',r'\1_',code)
    code = re.sub(rf'(if\s*\(\s*({ATOM})\s*[<>]=?\s*({BOUND})\s*\)\s*\2\s*=\s*)\3(?=;)',r'\1_',code)
    # A ramp reuses its threshold as the zero point.
    code = re.sub(rf'(({ATOM})\s*[<>]=?\s*(-?[\d.]+f?)\s*\?\s*[^;]*?)(?:\2\s*-\s*\3|\3\s*-\s*\2)(?![\w.])',r'\1_',code)
    # A normalised attack or slide ends at the same time as its guard.
    code = re.sub(r'(([\w.]+)\s*<\s*([\d.]+f?)\b[^;?]*?\b\2\s*/\s*)\3\b',r'\1_',code)
    # A piecewise curve subtracts the knee and adds it back, sometimes
    # in several branches. Preserve any independently chosen slope.
    code = re.sub(r'(if \((\w+) > ([\d.]+)\) [{][^;]*\(\2 - )\3(\)[^;]*;[^;]*\* \()\3(?= \+)',
                  r'\1_\4_',code)
    for var,knee in re.findall(r'std::min\(([\w.]+), ([\d.]+f?)\)',code):
        code = code.replace(f'{var} - {knee})', f'{var} - _)')
    code = re.sub(r'(([\w.]+) >= ([\d.]+) \? 0 : \2 <= 0 \? 1 : \(_\) / )\3\b',r'\1_',code)
    return code


def conversion(code,v):
    if v in (1200,440,69,12) and any(z in code for z in ('log2','pow(2','exp2','dev / 12')):
        return 'equal temperament'
    if v==.5 and re.search(r'\bint\(.*(?:\+ 0\.5|\? 0\.5 : -0\.5)',code):
        return 'round to nearest integer'
    if (v in (6.2831853,.1151293) or v==10 and 'pow(10.' in code
            or v in (20,40) and f'/ {int(v)}' in code and 'pow(10.' in code):
        return 'phase / decibel conversion'
    if v==180 and 'PI /' in code:
        return 'degrees to radians'
    if v==2 and ('C_AIR' in code or '3e-5' in code):
        return 'round trip acoustic path'
    if v in (.01,.02) and 'C_AIR' in code:
        return 'centimetres to metres, round trip for .02'
    if v==.01 and 'o.cons*' in code:
        return 'percent to fraction'
    if v==.7071 and 'sin(' in code:
        return 'Butterworth Q'
    if (v<=.001 or .99999<v<1) and re.search(r'[<>]=?\s*-?(?:1e-\d+|0?\.0+\d+|0?\.99999\d*)f?\b',code):
        return 'numerical threshold'
    if v==.6180339887498949:
        return 'golden section search'
    if v==2.449 and 'uni()' in code:
        return 'unit variance triangular noise'
    if v==.5 and any(x in code for x in ('S.o1 + core(', 'S.y + S.lower', 'S.y-S.y1')):
        return 'arithmetic mean'
    if v==48000:
        return 'reference sample rate'
