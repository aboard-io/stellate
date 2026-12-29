"""Conditional spectral fits. A source collection counts as at most one session."""
import csv
import json
import numpy as np

from wind_origin import OUT, grid
from wind_sources import LAB, NAMES

DRAWS = 4000


def session(files, rng):
    # Keep pitches from a run/stem together. Pool note losses, not argmins.
    valid = [np.asarray(notes) for _,notes in files if notes]
    if not valid:
        return None, None, 0, 0, 0
    counts = np.array([len(a) for a in valid])
    totals = np.array([a.sum(axis=0) for a in valid])
    interior = sum(0 < i < totals.shape[1]-1 for i in totals.argmin(axis=1))
    ix = rng.integers(len(valid),size=(DRAWS,len(valid)))
    boot = totals[ix].sum(axis=1) / counts[ix].sum(axis=1)[:,None]
    return totals.sum(axis=0)/counts.sum(), boot, len(valid), counts.sum(), interior


def estimate(samples, score, boot):
    j = score.argmin()
    lo,hi = np.quantile(boot.argmin(axis=1),[.025,.975],method='nearest')
    # Grid width in steps, including on log-frequency sweeps. A flat tail
    # on either side is weak evidence even with a large full-grid span.
    issues = []
    if np.ptp(score) < 1 or min(score[0],score[-1])-score[j] < .5:
        issues.append('weak sensitivity')
    if min(lo,j)==0 or max(hi,j)==len(samples)-1:
        issues.append('boundary')
    if (hi-lo)*3 > len(samples)-1:
        issues.append('wide interval')
    return dict(estimate=samples[j],low=samples[lo],high=samples[hi],
                MAE_dB=score[j],span_dB=np.ptp(score),issues=issues)


def summarize(samples, curves):
    rng = np.random.default_rng(88)
    scores, draws, rows = [], [], []
    for source,files in sorted(curves.items()):
        score,boot,used,notes,interior = session(files,rng)
        row = dict(source=source,total=len(files),files=used,notes=notes,interior=interior)
        if used:
            scores.append(score)
            draws.append(boot)
            row.update(estimate(samples,score,boot))
        else:
            row['issues'] = ['no comparable notes']
        if used < 4 or notes < 8:
            row['issues'].append('small pool')
        if interior*4 < len(files):
            row['issues'].append('few interior files')
        rows.append(row)

    # Equal weight per session. Resample sessions, then whole files inside
    # each draw. Never let a strong session mask a failure in another.
    pooled = {k:sum(r[k] for r in rows) for k in ('total','files','notes','interior')}
    pooled.update(source='pooled',issues=[])
    if scores:
        ix = rng.integers(len(scores),size=(len(scores),DRAWS))
        # Permute draws independently for repeated selections of a session.
        b = np.array(draws)
        boot = np.mean([b[i,rng.permutation(DRAWS)] for i in ix],axis=0)
        pooled.update(estimate(samples,np.mean(scores,axis=0),boot))
    if len(scores)<2:
        pooled['issues'].append('need independent sessions')
    for row in rows:
        if row['issues']:
            pooled['issues'].append(row['source']+' failed')
    return rows+[pooled]


def write():
    for tag,file in [('sweep','wind_estimates.csv'),('extra','wind_secondary.csv')]:
        data = json.loads((OUT/(tag+'.json')).read_text())
        with (LAB/file).open('w') as f:
            columns = 'instrument field source total files notes interior estimate low high MAE_dB span_dB issues'
            out = csv.DictWriter(f,columns.split(),lineterminator='\n')
            out.writeheader()
            for name,field,curves in data:
                for row in summarize(grid(NAMES.index(name),field),curves):
                    row['issues'] = ' / '.join(row['issues'])
                    for key in ('estimate','low','high','MAE_dB','span_dB'):
                        if key in row:
                            row[key] = f'{row[key]:.8g}'
                    out.writerow(dict(instrument=name,field=field,**row))


if __name__=='__main__':
    write()
