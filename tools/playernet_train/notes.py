"""Read only the reviewed inventory. No audio or reusable feature cache on disk."""
import hashlib
import json
from pathlib import Path
import re
import sys

import numpy as np
import soundfile as sf

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
# Changing a licence, partition, selector or input requires reviewing the inventory again.
REVIEWED = '33956ae80fa0488a027dae788045ba1fd34278cb51cf6ff53119e18dcb40f9bf'


def digest(data):
    return hashlib.sha256(data).hexdigest()


def inventory():
    raw = (HERE/'sources.json').read_bytes()
    manifest = json.loads(raw)
    sources = manifest['sources']
    for s in sources:
        if s['license'] not in {'MIT', 'Iowa MIS', 'CC BY 4.0'}:
            raise ValueError(f"Unapproved recording licence: {s['id']}")
        if digest(json.dumps(s['files'], separators=(',', ':')).encode()) != s['sha256']:
            raise ValueError(f"Changed file list: {s['id']}")
    if digest(raw) != REVIEWED:
        raise ValueError('Unreviewed sources.json')
    for s in sources:
        base = ROOT if s['folder'] == '@repo/ui' else (ROOT/manifest['study']).resolve()
        folder = ROOT/'ui' if base == ROOT else base/s['folder']
        for name, size, sha in s['files']:
            path = folder/name
            if path.resolve() != path or path.stat().st_size != size or digest(path.read_bytes()) != sha:
                raise ValueError(f'Unverified source: {path}')
        s['directory'] = folder
    return sources


def notes(source):
    """Split Iowa chromatic runs on quiet gaps. Align locally at 8% of peak, in 5 ms steps."""
    for name, *_ in source['files']:
        dynamic = re.search(r'[.-](pp|mf|ff)[.-]', name)[1]
        x, sr = sf.read(source['directory']/name, always_2d=True)
        x = x.mean(axis=1)
        n = round(sr*.005)
        rms = np.sqrt(np.mean(x[:len(x)//n*n].reshape(-1, n)**2, axis=1))
        # Some fortissimo wind runs have barely 50 ms between notes. Use a
        # local floor to avoid counting the long noisy gaps between soft bows.
        smooth = np.convolve(rms, np.ones(5)/5, mode='same')
        reference = np.lib.stride_tricks.sliding_window_view(
            np.pad(smooth, 200), 401)[::20].max(axis=1)
        threshold = np.interp(np.arange(len(rms)), np.arange(len(reference))*20, reference)
        active = np.flatnonzero(smooth > np.maximum(.17*threshold, np.median(
            np.partition(smooth, len(smooth)//10)[:len(smooth)//10])*3))
        gap = 7
        if source['instrument'] == 'guitar' or source.get('player') == 'bow':
            # Much longer pauses here. Do not count finger noise or ringing
            # fragments of a guitar decay as fresh attacks.
            active = np.flatnonzero(smooth > max(np.percentile(smooth, 98)*.11, smooth.max()*.028))
            gap = 60
        minimum = 35 if source['instrument'] == 'guitar' else 170 if gap == 60 else 120
        runs = [r for r in np.split(active, np.flatnonzero(np.diff(active) > gap)+1)
                if len(r) >= minimum]
        # Reject spurious extra transients beyond the named chromatic range.
        pitches = [12*int(octave) + 'C D EF G A B'.index(key) - bool(flat)
                   for key, flat, octave in re.findall(r'([A-G])(b?)(\d)', name)]
        count = 1 if len(pitches) < 2 else 1 + abs(pitches[-1]-pitches[-2])
        strongest = sorted(runs, key=lambda r: smooth[r].max(), reverse=True)[:count]
        for run in sorted(strongest, key=lambda r: r[0]):
            peak = rms[run[0]:run[-1]+1].max()
            start = max(0, run[0]-30)
            while start < run[0] and smooth[start] > peak*.08:
                start += 1
            k = int(start+np.argmax(rms[start:run[-1]+1] > peak*.08))
            if k+76 <= len(rms):
                yield dynamic, rms[k:k+76], x[k*n:(run[-1]+1)*n], sr


def pitch(x, sr):
    # First strong autocorrelation peak, including low notes with a weak fundamental.
    y = x[int(.18*sr):int(.38*sr):4]
    y = y-y.mean()
    ac = np.fft.irfft(abs(np.fft.rfft(y, 2*len(y)))**2)[:int(sr/4/29)]
    ac /= max(ac[0], 1e-12)
    peaks = np.flatnonzero((ac[1:-1] > ac[:-2]) & (ac[1:-1] >= ac[2:]))+1
    peaks = peaks[peaks >= sr/4/2100]
    if len(peaks) and ac[peaks].max() > .55:
        k = peaks[ac[peaks] >= .88*ac[peaks].max()][0]
        k += 0.5*(ac[k-1]-ac[k+1])/(ac[k-1]-2*ac[k]+ac[k+1])
        return sr/4/k


def measure(x, sr):
    if len(x) < sr*.85:
        return
    f0 = pitch(x, sr)
    if not f0:
        return
    midi = round(69+12*np.log2(f0/440))
    if not 24 <= midi <= 96:
        return
    # 80 frames, 10 ms hop. Level uses a short window, spectrum a longer Hann window.
    hop = round(sr*.01)
    frames = np.lib.stride_tricks.sliding_window_view(x, 5*hop)[::hop][:80]
    rms = np.sqrt(np.mean(frames[:, :2*hop]**2, axis=1))
    level = rms/rms.max()
    power = abs(np.fft.rfft(frames*np.hanning(5*hop), 4096))**2
    hz = sr/4096
    edges = np.round(np.array([1.5, 5.5])*f0/hz).astype(int)
    bands = np.stack([p.sum(axis=1) for p in np.split(power, edges, axis=1)], axis=1)
    bands /= np.maximum(bands.sum(axis=1, keepdims=True), 1e-12)
    # Track the strongest partial by sub-bin log interpolation. Require a resolved
    # 4–8 Hz modulation above the local pitch noise, never infer it from the label.
    bins = np.round(f0*np.arange(1, 6)/hz).astype(int)
    center = bins[power[15:, bins].mean(axis=0).argmax()]
    width = max(2, round(min(.045*center, .4*f0/hz)))
    k = power[:, center-width:center+width+1].argmax(axis=1)+center-width
    a, b, c = np.log(power[np.arange(80), k+np.arange(-1, 2)[:, None]]+1e-15)
    track = k+np.clip(.5*(a-c)/np.minimum(a-2*b+c, -1e-10), -.5, .5)
    cents = np.clip(1200*np.log2(track/np.median(track[15:])), -55, 55)
    spec = abs(np.fft.rfft((cents[16:]-cents[16:].mean())*np.hanning(64), 256))/16
    depth = spec[11:21].max()
    vib = min(1., depth/12) if depth > max(3, 3*np.median(spec[24:60])) else 0.
    return dict(midi=midi, f0=f0, level=level.tolist(), bands=bands.tolist(),
                cents=cents.tolist(), vib=vib)


def players(sources):
    for source in sources:
        if not source.get('player'):
            continue
        # Balance instruments/dynamics. Sample across the complete run, not just its bottom.
        groups = {d: [] for d in ('pp', 'mf', 'ff')}
        for dyn, _, x, sr in notes(source):
            groups[dyn].append((x[:sr].copy(), sr))
        for dyn, group in groups.items():
            for i in np.linspace(0, len(group)-1, min(10, len(group)), dtype=int):
                row = measure(*group[i])
                if row:
                    yield dict(source=source['id'], dynamic=dyn, **row)


if __name__ == '__main__':
    if len(sys.argv) != 1:
        raise SystemExit('No external inputs accepted')
    json.dump(list(players(inventory())), sys.stdout, allow_nan=False)
