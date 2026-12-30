"""Compare the shipped curve ordinates and PLAYER.md output measurements."""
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


def shipped():
    header = (SRC/'GestureFit.h').read_text()
    for family, soft, firm in re.findall(r'// ([^\n]+)\n +\{([^}]+)\},\n +\{([^}]+)\}',header):
        for dyn, line in [('soft',soft),('firm',firm)]:
            yield family,dyn,[float(v.strip('f')) for v in line.split(', ')],'GestureFit.h'
    player = (ROOT/'docs/PLAYER.md').read_text().splitlines()
    for first,last,metric in [(61,66,'stroke'),(72,82,'held'),(96,103,'tremble'),
                              (109,112,'phrase'),(120,124,'repeat'),(132,135,'bow'),(141,143,'partials')]:
        for i in range(first,last+1,2 if metric=='tremble' else 1):
            name = player[i-1].split('|')[1].strip().lower().split(',')[0]
            name = {'finger bass model':'finger bass','alto saxophone':'saxophone'}.get(name,name)
            kind = 'repeat' if 'one pitch' in player[i-1] else metric
            def now(line):
                cols = line.split('|')
                return [float(v) for v in cols[3 if 'the same' in cols[4] else 4].split(',')]
            vals = now(player[i-1])
            if metric=='tremble':
                vals += now(player[i])
            yield name,kind,vals,f'PLAYER.md#{i}'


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


def summary():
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
                lo,med,hi = np.round(np.percentile(col,[5,50,95]),7)
                sessions.append([family,metric,label,source,len(col),med,lo,hi])
    write('sessions.tsv',['family','measure','point','session','n','median','p05','p95'],sessions)
    results = []
    for family,metric,values,location in shipped():
        rows = groups.get((family,metric),[])
        sources = ','.join(sorted({r[0] for r in rows}))
        for i, value in enumerate(values):
            point = labels[metric][i]
            if len(rows)<2:
                med=lo=hi=''
                status='no repeat'
            else:
                lo,med,hi = np.round(np.percentile([r[3][i] for r in rows],[5,50,95]),7)
                status = 'inside' if lo<=value<=hi else 'outside'
            results.append([family,metric,point,value,med,lo,hi,status,len(rows),sources,location])
    header = ['family','measure','point','shipped','open','p05','p95','status','n','sessions','location']
    write('comparison.tsv',header,results)
    write('proposals.tsv',header,[r for r in results if r[7]=='outside'])
    for location in ('GestureFit.h','PLAYER.md'):
        print(location, Counter(r[7] for r in results if r[-1].startswith(location)))


if __name__ == '__main__':
    ways()
    summary()
