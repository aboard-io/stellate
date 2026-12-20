"""Measure per-key median harmonic levels only, discarding chronology and audio."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import hashlib
import json
import subprocess
import sys
from urllib.parse import quote

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly
import io

# Pablo Casals, BWV 1007, 1008. Reserve BWV 1009 for evaluation.
ITEMS = ['01No.1InGBwv10071.PreludeModerato', '04No.1InGBwv10074.SarabandeLento',
         '08No.2InDBwv10088.Allemande', '13No.3InCBwv100913.Praeludium']
KEYS = np.arange(36, 77)
FREQ = 440 * 2. ** ((KEYS[:, None]-69)/12) * np.arange(1, 11)


def measure(x):
    # ~117 ms windows, 40 ms hop. First strong autocorrelation peak
    # rejects silence, noisy attacks, and many overlapping notes.
    frames = np.lib.stride_tricks.sliding_window_view(x, 1400)[::480]
    rms = np.std(frames, axis=1)
    rows = [[] for _ in KEYS]
    for y in frames[rms > .14*np.median(rms)]:
        y = y-y.mean()
        ac = np.fft.irfft(abs(np.fft.rfft(y, 4096))**2)[:200]
        peaks = np.flatnonzero((ac[1:-1]>ac[:-2]) & (ac[1:-1]>=ac[2:]))+1
        peaks = peaks[peaks>=17]
        if not len(peaks) or ac[peaks].max()<.65*ac[0]:
            continue
        p = peaks[ac[peaks]>.94*ac[peaks].max()][0]
        f = 12000/(p+.5*(ac[p-1]-ac[p+1])/(ac[p-1]+ac[p+1]-2*ac[p]))
        k = round(69+12*np.log2(f/440))-36
        if not 0<=k<len(KEYS):
            continue
        spec = abs(np.fft.rfft(y*np.hanning(len(y)), 8192))
        ix = np.rint(f*np.arange(1,11)*8192/12000).astype(int)
        a = spec[np.clip(ix[:,None]+np.arange(-5,6),0,4096)].max(axis=1)
        if a[0]<.08*spec.max() or a.max()<.93*spec.max():
            continue
        db = 20*np.log10(np.maximum(a/a.max(), .003))
        rows[k].append(db-db[:4].mean())
    print(sum(map(len,rows)), 'frames', sum(len(r)>=6 for r in rows), 'keys', flush=True)
    return np.array([np.median(r,axis=0) if len(r)>=6 else np.full(10,np.nan) for r in rows])


def reference(item):
    def fetch(path):
        return subprocess.check_output(['curl','-fsSL','--retry','2','--max-time','120',
                                        'https://archive.org/'+path])
    meta = json.loads(fetch('metadata/'+item))
    file = next(i for i in meta['files'] if i['name'].endswith('.mp3'))
    data = fetch('download/'+item+'/'+quote(file['name']))
    if hashlib.sha1(data).hexdigest()!=file['sha1']:
        raise ValueError(item)
    x, sr = sf.read(io.BytesIO(data), always_2d=True)
    print(item, file['sha1'], flush=True)
    return measure(resample_poly(x.mean(axis=1),12000,sr))


if __name__ == '__main__':
    with ThreadPoolExecutor(4) as pool:
        np.save(Path(sys.argv[1]), list(pool.map(reference, ITEMS)))
