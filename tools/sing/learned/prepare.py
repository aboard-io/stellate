"""Recordings to frames, four at a time: prepare.py. Kept in build/sing/learned/frames."""
from multiprocessing import Pool

import numpy as np

import where
from vocoder import analyse, read_wav
from vocoder.analyse import widen

OUT = where.MADE / 'frames'


def one(name):
    x, rate = read_wav(where.CORPUS / 'wav' / f'{name}.wav')
    frames, f0 = analyse(x, rate, low=90, high=400)
    frames = widen(frames, rate)
    np.savez(OUT / f'{name}.npz', f0=f0.astype('f4'),
             **{k: np.asarray(v, 'f4') for k, v in frames.items()})
    return len(f0)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    names = [n for n in where.sentences() if not (OUT / f'{n}.npz').exists()]
    with Pool(4) as pool:
        total = sum(pool.imap_unordered(one, names, 8))
    print(f'{len(names)} sentences, {total * 0.005 / 60:.1f} minutes')
