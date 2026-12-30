"""Compare the shipped curve ordinates and fresh engine renders with open observations."""
import argparse
import csv
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
SRC = ROOT/'src/stellate88'
TIMES = [0,15,35,65,110,170,250,350]
labels = {
    'soft': [f'{t} ms' for t in TIMES],
    'firm': [f'{t} ms' for t in TIMES],
    'stroke': ['level dB','0–40 ms dB','40–300 ms dB'],
    'held': ['level dB','colour dB'],
    'tremble': [f'{k} {a} Hz' for k in ['brightness dB','pitch cents']
                for a in ['0.7–3','3–8','8–18','18–40']],
    'phrase': ['brightness dB','pitch cents'],
    'repeat': ['brightness dB','pitch cents'],
    'bow': [f'{t} ms deficit dB' for t in [45,60,100,160]],
    'partials': ['H1–3 dB','H4–7 dB','H8–12 dB']
}


def gestures():
    header = (SRC/'GestureFit.h').read_text()
    for family, soft, firm in re.findall(r'// ([^\n]+)\n +\{([^}]+)\},\n +\{([^}]+)\}',header):
        for dyn, line in [('soft',soft),('firm',firm)]:
            yield family,dyn,[float(v.strip('f')) for v in line.split(', ')],'GestureFit.h'

def shipped():
    yield from gestures()
    with (HERE/'engine.tsv').open() as f:
        for i, row in enumerate(csv.DictReader(f, delimiter='\t'),2):
            yield row['family'],row['measure'],list(map(float,row['rendered'].split(','))),f'engine.tsv#{i}'


def write(file, header, records):
    with (HERE/file).open('w') as f:
        w = csv.writer(f,delimiter='\t',lineterminator='\n')
        w.writerow(header)
        w.writerows(records)


def ways():
    text = (SRC/'KindVoice.cpp').read_text()
    controls = ['force','hard','place','loose','weakForce','weakHard','weakPlace','fingers','pairs','under']
    rows = []
    for name, vals in re.findall(r'constexpr Ways (\w+) \{ ([^}]+) \}',text):
        values = [float(x.removesuffix('f')) for x in vals.split(', ')]
        rows.append([name,*[f"{v:.6f}" for v in values+[0]*(10-len(values))]])
    write('ways.tsv',['family',*controls],rows)


def intervals(col):
    # Percentile bootstrap of the pooled median, conditional on the observed mix.
    rng = np.random.default_rng(88)
    medians = np.median(rng.choice(col,(5000,len(col))),axis=1)
    return np.round([*np.percentile(col,[50,5,95]), *np.percentile(medians,[5,95])],7)


def previous():
    with (HERE/'previous.tsv').open() as f:
        reader = csv.reader(f, delimiter='\t')
        assert next(reader) == ['family','measure',*labels['soft']]
        return {(family,dyn):list(map(float,values)) for family,dyn,*values in reader}


def enough(rows):
    return len(rows)>=5 and len({r[0] for r in rows})>=2


def decision(family, rows):
    if not enough(rows):
        return 'retain previous'
    return 'open declined by ear' if family=='cello' else 'use open'


def fit(groups):
    # All eight ordinates come from the same takes. Check each change in
    # slope against those takes, accounting for the uneven spacing in ms.
    def bends(x):
        return np.abs(np.diff(np.diff(x)/np.diff(TIMES)))

    lines = ['// tools/listen/open/report.py --fit. Philharmonia retained for firm viola, guitar and cello (open cello declined by ear).',
             '#pragma once', 'namespace s88 {',
             'inline constexpr float gestureMs[] = {'+', '.join(map(str,TIMES))+'};',
             'inline constexpr float gestureFit[][2][8] = {']
    limits = []
    for (family,dyn),old in previous().items():
        if dyn=='soft':
            lines.append('    { // '+family)
        rows = groups.get((family,dyn),[])
        if enough(rows):
            takes = np.array([r[3] for r in rows])
            values = np.round(np.median(takes,axis=0),7)
            maxima = bends(takes).max(axis=0)
            assert np.all(bends(values)<=maxima), (family,dyn)
            limits.append([family,dyn,*maxima])
            cells = [f'{v:.7f}f' for v in values]
        # Both open cello profiles were auditioned and declined together.
        if decision(family,rows)!='use open':
            cells = [f'{v:.4f}f' for v in old]
        lines.append('        {'+', '.join(cells)+'},')
        if dyn=='firm':
            lines.append('    },')
    (SRC/'GestureFit.h').write_text('\n'.join([*lines,'};','}','']))
    write('slope-limits.tsv',['family','measure',*labels['soft'][1:-1]],limits)


def summary(refit):
    observations = defaultdict(list)
    for family, metric, session, key, take, *v in json.loads((ROOT/'build/open-takes.json').read_text()):
        observations[family,metric].append((session,str(key),take,v))

    groups = {}
    sessions = []
    for (family,metric), rows in sorted(observations.items()):
        keys = Counter(k for _,k,_,_ in rows)
        matched = [r for r in rows if keys[r[1]]>=2] if metric in (
            'soft','firm','bow','partials','held','tremble') else rows
        groups[family,metric] = matched
        for source in sorted({r[0] for r in rows}):
            sub = [v for src,_,_,v in matched if src==source]
            if not sub:
                continue
            for label, col in zip(labels[metric],np.array(sub).T,strict=True):
                residuals = '–'
                if metric=='repeat':
                    residuals = next(int(k) for src,k,_,_ in matched if src==source)
                sessions.append([family,metric,label,source,len(col),*intervals(col),residuals])
    bounds = ['take_p05','take_p95','median_ci90_low','median_ci90_high']
    write('sessions.tsv',['family','measure','point','session','n','median',*bounds,'residuals'],sessions)
    if refit:
        fit(groups)
    results = []
    for family,metric,values,location in shipped():
        # A model run on one pitch has no changing-pitch counterpart.
        rows = [] if metric=='phrase' else groups.get((family,metric),[])
        sources = sorted({r[0] for r in rows})
        for i, value in enumerate(values):
            point = labels[metric][i]
            stats = intervals([r[3][i] for r in rows]) if rows else ['']*5
            if family=='oboe' and metric in ('soft','firm') and TIMES[i]<=65:
                status = 'unused at runtime'
            elif not rows:
                status = 'no match'
            elif not enough(rows):
                status = 'too little evidence'
            else:
                status = 'inside' if stats[1]<=value<=stats[2] else 'outside'
            choice = decision(family,rows) if location=='GestureFit.h' else 'unchanged'
            results.append([family,metric,point,value,*stats,status,len(rows),','.join(sources),location,choice])
    header = ['family','measure','point','shipped','open',*bounds,'status','n','sessions','location','decision']
    write('comparison.tsv',header,results)
    write('proposals.tsv',header,[r for r in results if r[9]=='outside'])
    for location in ('GestureFit.h','engine.tsv'):
        print(location, Counter(r[9] for r in results if r[-2].startswith(location)))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--fit',action='store_true',help='regenerate GestureFit.h and slope limits')
    ways()
    summary(parser.parse_args().fit)
