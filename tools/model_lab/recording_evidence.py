"""Conditional spectral evidence for model constants.

Shared from winds round four (7385edbeb, wind_origin, wind_evidence, wind_constants).
Keys identify render conditions, paths identify whole recordings and each
collection contributes at most one session. All waveforms start at onset.
"""
from collections import defaultdict
import numpy as np
from windkit import hz, pitch


def spectrum(x,k):
    # Integrate around each harmonic of the tracked fundamental, just as on the references.
    if len(x) < 20200:
        return np.full(12, np.nan)
    y = x[7200:20200].astype(float)
    f,q = pitch(y,hz(k),48000,1.6)
    if q < .5 or abs(1200*np.log2(f/hz(k))) >= 75:
        return np.full(12, np.nan)
    p = abs(np.fft.rfft(y*np.hanning(len(y)),32768))**2
    bins = np.ceil((np.arange(1,13)[:,None]+[-.38,.38])*f*32768/48000).astype(int)
    return np.array([p[l:r].sum() for l,r in bins])


def normalized(power):
    return np.maximum(-48,10*np.log10(1e-14 + power/power.sum(axis=-1,keepdims=True)))


def curves_by_file(predictions, observations):
    """predictions[step, condition, harmonic] and reference powers, both linear."""
    predicted = normalized(np.asarray(predictions))
    by_file = defaultdict(list)
    for source, path, condition, power in observations:
        by_file[source, path].append((condition, power))
    curves = defaultdict(list)
    for (source, path), obs in sorted(by_file.items()):
        ix, h = zip(*obs)
        ref = normalized(np.asarray(h))
        loss = np.mean(abs(predicted[:, ix, :] - ref), axis=2)
        good = np.isfinite(loss).all(axis=0)
        curves[source].append((path, loss[:, good].T.tolist()))
    return curves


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


def decision(value, evidence):
    pooled = evidence['pooled']
    # Accept summarize() output directly or a table read back from CSV.
    flags = pooled['issues']
    issues = list(flags) if isinstance(flags, list) else ([flags] if flags else [])
    if len(evidence)<3 and not issues:
        issues.append('need independent sessions')
    if any(r.get('low', '')=='' or not float(r['low'])<=value<=float(r['high']) for r in evidence.values()):
        issues.append('outside interval or unmeasurable')
    return ' / '.join(issues)
