"""How a singer's vowels change as she climbs: singers.py. The women of VocalSet (or the men), one steady
note at a time.

It writes build/sing/learned/singers-women.npz: for each note who sang it, the vowel, the way of singing, its pitch and
the mean size of each harmonic. height.py takes from it only differences between one singer's own notes.
VocalSet: Wilkins, Seetharaman, Wahl and Pardo, 2018, CC BY 4.0.
"""
from multiprocessing import Pool
from pathlib import Path
import os

import numpy as np

import where
from vocoder import pitch, read_wav
from vocoder.analyse import harmonics, phase_at_samples, refine
from vocoder.grid import HOP

HOME = Path(os.environ.get('STELLATE_REF') or where.ROOT.parent / 'stellate-ref') / 'voice/vocalset/FULL'
WAYS = ('scales/straight', 'arpeggios/straight', 'scales/slow_forte', 'arpeggios/slow_forte', 'scales/slow_piano',
        'long_tones/straight', 'long_tones/forte', 'scales/belt', 'arpeggios/belt')
MANY = 48                    # harmonics kept
LEAST = 40                   # frames: a note this long, after its edges are cut off


def power_mean(levels):
    return 10 * np.log10(np.mean(10 ** (levels / 10), 0))


def notes(f0, on):
    """[start, end) of each stretch where the pitch keeps within a third of a semitone of its middle."""
    cents = 12 * np.log2(f0)
    begin = 0
    while begin < len(f0):
        end = begin
        while end < len(f0) and on[end] and abs(cents[end] - np.median(cents[begin:end + 1])) < 0.6:
            end += 1
        if end - begin >= LEAST + 20:
            yield begin + 12, end - 8
        begin = max(end, begin + 1)


def one(path):
    """The first half of `analyse`: the harmonics, and nothing of the breath, which takes twenty times as long."""
    x, rate = read_wav(path)
    x = np.asarray(x[:rate * 25], float)
    x = x - x.mean()
    lowest, highest = (70.0, 600.0) if where.ME['kind'] == 'men' else (130.0, 1100.0)
    f0, on = pitch.track(x, rate, int(np.ceil(len(x) / rate / HOP)), lowest, highest)
    for most in (8, 24):
        sizes, _ = harmonics(x, rate, f0, on, phase_at_samples(f0, len(x), rate), most)
        f0 = refine(f0, on, sizes, most)
    sizes, _ = harmonics(x, rate, f0, on, phase_at_samples(f0, len(x), rate), MANY)
    levels = 20 * np.log10(np.abs(sizes) + 1e-7)
    levels = np.pad(levels, ((0, 0), (0, MANY - levels.shape[1])), constant_values=-140)    # those over 11 kHz
    singer, way = path.parts[-4], '/'.join(path.parts[-3:-1])
    return [(singer, path.stem[-1], way, float(np.median(f0[a:b])), power_mean(levels[a:b]))
            for a, b in notes(f0, on)]


def main():
    who = 'male' if where.ME['kind'] == 'men' else 'female'
    paths = [p for way in WAYS for p in sorted(HOME.glob(f'{who}*/{way}/*.wav')) if p.stem[-2:] in
             ('_a', '_e', '_i', '_o', '_u')]
    with Pool(3) as pool:
        rows = [r for some in pool.imap_unordered(one, paths, 2) for r in some]
    who, vowel, way, hz, sizes = (np.array(c) for c in zip(*rows))
    np.savez(where.BASE / f"singers-{where.ME['kind']}.npz", who=who, vowel=vowel, way=way, hz=hz, sizes=sizes)
    print(len(paths), 'recordings,', len(rows), 'notes')


if __name__ == '__main__':
    main()
