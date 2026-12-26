"""The ladder: a real singer, with one more thing made by us at each step. The first step that sounds wrong is
the layer that is wrong.

    a  the recording
    b  through the vocoder
    c  and with the planned pitch in place of the singer's
    d  and with the planned timing too

    python -I tools/sing/ladder/ladder.py      writes build/sing/ladder (never into the repository)
"""
import json
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'tools/sing'))
from ladder.align import VOWELS, align  # noqa: E402
from plan import plan  # noqa: E402
from plan.__main__ import notes_of  # noqa: E402
from plan.pitch import curve  # noqa: E402
from vocoder import HOP, analyse, read_wav, render, write_wav  # noqa: E402
from vocoder.measure import bursts, distance, tuning  # noqa: E402

OUT = ROOT / 'build/sing/ladder'
SUNG = Path.home() / 'dev/stellate-ref/voice/vocalset/FULL'
SPOKEN = Path.home() / 'dev/stellate-voxml/build/vox-corpus/cmu_us_slt_arctic/wav'
SINGERS = {'man': 'male3/excerpts/straight/m3_row_straight.wav',
           'woman': 'female7/excerpts/straight/f7_row_straight.wav'}
SENTENCES = [1, 9, 24, 57, 112]
WORDS = ('row row row your boat gently down the stream merrily merrily merrily merrily '
         'life is but a dream')


def put(name, x, rate=48000):
    write_wav(OUT / f'{name}.wav', x, rate)


def cents(sound, asked):
    return [round(c, 1) for c in tuning(sound, 48000, asked)]


def numbers(x, rate, y, frames, f0):
    d = distance(x, rate, y, 48000)
    jumps = np.array(bursts(x, rate, y, 48000, frames['voiced'] > 0.5)).reshape(-1, 3)
    b = np.median(jumps, 0) if len(jumps) else [0, 0, 0]
    return {'tuning, cents: median, nine in ten': cents(y, f0),
            'bursts': len(jumps), 'they jump, dB: own, copy': [round(float(b[0]), 1), round(float(b[1]), 1)],
            'apart, ms: worst': round(float(np.abs(jumps[:, 2]).max()), 1) if len(jumps) else 0,
            'lsd': round(d['lsd'], 2), 'worst': round(d['worst'], 2), 'level': round(d['level'], 2),
            **{k: [round(v, 2) for v in pair] for k, pair in d['bands'].items()}}


def planned_pitch(phones, tune, key, count):
    """The tune as our planner sings it, on the singer's own beats."""
    starts = [a for ph, a, _ in phones if ph in VOWELS]
    marks = [(0, tune[0] + key, 'at')] + [(a, n + key, 'by') for a, n in zip(starts[1:], tune[1:])]
    return curve(count, marks)


def retimed(frames, sung, made, seconds):
    """The singer's frames, moved so that each phone lasts as long as the plan's."""
    phones = made['phones']
    solid = []
    for ph, a, b in sung:
        if solid and solid[-1][0] == ph and ph not in VOWELS:
            solid[-1] = (ph, solid[-1][1], b)              # the plan makes such a pair once
        elif ph != 'PAU':
            solid.append((ph, a, b))
    want = [p for p in phones if p['ph'] != 'PAU']
    # a vowel may be another vowel ("your" has two ways), but a consonant must be itself
    plain = [['*' if ph in VOWELS else ph for ph in row] for row in ([p[0] for p in solid], [p['ph'] for p in want])]
    if plain[0] != plain[1]:
        raise ValueError(f'the plan and the singer differ:\n{plain[0]}\n{plain[1]}')
    count = len(made['f0'])
    at = np.zeros(count)
    now = np.arange(count) * HOP
    for p, (_, a, b) in zip(want, solid):
        inside = (now >= p['t0'] - 1e-9) & (now < p['t1'])
        at[inside] = a + (now[inside] - p['t0']) / (p['t1'] - p['t0']) * (b - a)
    before, after = now < want[0]['t0'], now >= want[-1]['t1']
    at[before] = solid[0][1] - (want[0]['t0'] - now[before])
    at[after] = solid[-1][2] + (now[after] - want[-1]['t1'])
    at = np.clip(at, 0, seconds - HOP) / HOP
    last = len(frames['voiced']) - 1
    near = np.minimum(np.round(at).astype(int), last)
    under = np.minimum(at.astype(int), last)
    w = (at - under)[:, None]
    env = frames['env'][under] * (1 - w) + frames['env'][np.minimum(under + 1, last)] * w
    # noise is moved whole, not blended, or the bursts would go soft
    return {'env': env, 'noise': frames['noise'][near], 'voiced': frames['voiced'][near], 'hop': HOP}


def song(who, path):
    phrase = json.loads((ROOT / 'tools/sing/phrases/row.json').read_text())
    notes = notes_of(phrase)
    x, rate = read_wav(path)
    frames, f0 = analyse(x, rate)
    tune = plan(notes)['notes']
    fit = align(x, rate, frames, f0, WORDS, tune)
    copy = render(frames, f0)
    put(f'{who}-a-recording', x, rate)
    put(f'{who}-b-vocoder', copy)
    said = {'b': numbers(x, rate, copy, frames, f0)}
    if fit is None:
        print(f'{who}: the words could not be placed; no c or d')
        return said
    phones, key = fit
    ours = planned_pitch(phones, tune, key, len(f0))
    third = render(frames, ours)
    put(f'{who}-c-our-pitch', third)
    voiced = frames['voiced'] > 0.5
    off = np.abs(1200 * np.log2(f0[voiced] / ours[voiced]))
    said['c'] = {'tuning, cents: median, nine in ten': cents(third, ours), 'key': round(key, 2), 'the singer from our pitch, cents: median': round(float(np.median(off))),
                 'nine in ten under': round(float(np.quantile(off, 0.9)))}
    # the tempo that comes nearest to the singer's
    starts = [a for ph, a, _ in phones if ph in VOWELS]
    steady, begin = np.polyfit([n['start'] for n in notes], starts, 1)
    made = plan([{**n, 'start': n['start'] * steady, 'dur': n['dur'] * steady, 'midi': m + key}
                 for n, m in zip(notes, tune)])
    moved = retimed(frames, phones, made, len(x) / rate)
    fourth = render(moved, made['f0'])
    put(f'{who}-d-our-pitch-and-time', fourth)
    late = np.array(starts) - begin - np.array([n['start'] for n in notes]) * steady
    said['d'] = {'tuning, cents: median, nine in ten': cents(fourth, made['f0']),
                 'tempo': round(phrase['tempo'] / steady, 1),
                 'the singer off our beat, ms: median': round(float(np.median(np.abs(late)) * 1000)),
                 'most': round(float(np.abs(late).max() * 1000))}
    return said


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    said = {who: song(who, SUNG / path) for who, path in SINGERS.items()}
    for n in SENTENCES:
        x, rate = read_wav(SPOKEN / f'arctic_a{n:04}.wav')
        frames, f0 = analyse(x, rate)
        y = render(frames, f0)
        put(f'speaker-{n:04}-a-recording', x, rate)
        put(f'speaker-{n:04}-b-vocoder', y)
        said[f'speaker {n}'] = {'b': numbers(x, rate, y, frames, f0)}
    text = json.dumps(said, indent=1)
    (OUT / 'numbers.json').write_text(text + '\n')
    print(text)


if __name__ == '__main__':
    main()
