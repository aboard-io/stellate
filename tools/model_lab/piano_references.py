"""Index candidate treble strikes in local Archive.org FLACs, without copying audio.

Run with Python, NumPy, SciPy and SoundFile. The output is a shortlist for
listening and matching, not isolated-note training data or a transcription.
"""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import find_peaks, resample_poly


def candidates(path):
    audio, rate = sf.read(path, dtype='float32', always_2d=True)
    mono = audio.mean(axis=1)
    x = resample_poly(mono, 24000, rate)
    # Detect fresh energy above the existing notes, using 40 ms frames.
    frame, hop, fft = 960, 120, 2048
    freq = np.fft.rfftfreq(fft, 1/24000)
    frames = np.lib.stride_tricks.sliding_window_view(x, frame)[::hop]
    def spectra(rows):
        return abs(np.fft.rfft(rows*np.hanning(frame), fft))**2
    window = (freq >= 500) & (freq <= 6500)
    flux = np.zeros(len(frames))
    for a in range(0, len(frames), 512):
        first = max(0, a-4)
        power = spectra(frames[first:a+512])[:, window]
        diff = np.maximum(0, np.sqrt(power[4:])-np.sqrt(power[:-4]))
        flux[first+4:first+4+len(diff)] = (diff**2).sum(axis=1)
    indices = find_peaks(flux, distance=16, height=np.percentile(flux, 85))[0]
    out = []
    for i in indices:
        if i<12 or i+16>=len(frames):
            continue
        before, attack, tail = spectra(frames[[i-10,i+2,i+13]])
        fresh = np.maximum(attack-before,0)
        peak = np.argmax(fresh)
        hz = freq[peak]
        if not 515<=hz<=2150:
            continue
        # Reject obvious bass harmonics and onsets dominated by a chord.
        fundamental = abs(freq-hz)<42
        energy = fresh[fundamental].sum()
        if energy < .42*fresh.sum() or before[fundamental].sum()>.2*energy:
            continue
        if any(fresh[abs(freq-hz/k)<25].sum()>.08*energy for k in (2,3,4)):
            continue
        retained = (tail[fundamental]-before[fundamental]).sum()/energy
        if retained<.08:
            continue
        out.append(dict(seconds=round(i*hop/24000,3), peak_hz=round(hz,1),
                        prominence=round(energy/fresh.sum(),3)))
    return sorted(out,key=lambda x:-x['prominence'])


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path, nargs='?', default=Path.home()/'Library/Caches/Stellate/Bach')
    args=parser.parse_args()
    refs=json.loads(Path(__file__).with_suffix('.json').read_text())
    for ref in refs:
        path=args.directory/ref['file']
        if hashlib.sha1(path.read_bytes()).hexdigest()!=ref['sha1']:
            raise ValueError(f'Archive checksum mismatch for {path}')
        hits=candidates(path)
        upper=[hit for hit in hits if hit['peak_hz']>=1030]
        print(json.dumps(dict(work=ref['work'], split=ref['split'], count=len(hits),
                              high_count=len(upper), examples=hits[:3], high_examples=upper[:3])))


if __name__=='__main__':
    main()
