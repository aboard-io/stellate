"""Recordings to frames, four at a time: prepare.py. Kept in build/sing/learned/frames.

They are made again if what makes them has changed (`stamp`)."""
import hashlib
from multiprocessing import Pool
from pathlib import Path

import numpy as np

import where
from vocoder import analyse
from vocoder.analyse import widen

OUT = where.MADE / 'frames'


def one(name):
    x, rate = where.recording(name)
    frames, f0 = analyse(x, rate, *where.ME['voice'])
    frames = widen(frames, rate)
    np.savez(OUT / f'{name}.npz', f0=f0.astype('f4'),
             **{k: np.asarray(v, 'f4') for k, v in frames.items()})
    return len(f0)


def stamp():
    """A name for the code the frames come from."""
    code = [where.HERE.parent / 'vocoder' / f for f in ('analyse.py', 'grid.py', 'pitch.py', 'render.py')]
    who = repr((where.ME['voice'], where.ME['gain'])).encode()
    return hashlib.sha256(b''.join(p.read_bytes() for p in [*code, Path(__file__)]) + who).hexdigest()


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    made_by = OUT / 'made-by.txt'
    if not made_by.exists() or made_by.read_text() != stamp():
        for old in OUT.glob('*.npz'):
            old.unlink()
    made_by.write_text(stamp())
    names = [n for n in where.sentences() if not (OUT / f'{n}.npz').exists()]
    with Pool(4) as pool:
        total = sum(pool.imap_unordered(one, names, 8))
    print(f'{len(names)} sentences, {total * 0.005 / 60:.1f} minutes')
