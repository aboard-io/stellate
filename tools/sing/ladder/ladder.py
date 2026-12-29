"""The ladder: a real singer, with one more thing made by us at each step. The first step that sounds wrong is
the layer that is wrong.

    a  the recording
    b  through the vocoder
    c  and with the planned pitch in place of the singer's
    d  and with the planned timing too

    python -I tools/sing/ladder/ladder.py [FOLDER]

It writes into build/sing/FOLDER, or build/sing/ladder: recordings never go into the repository.
"""
import json
import sys
from pathlib import Path
import os

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'tools/sing'))
from ladder.align import VOWELS, align, learn  # noqa: E402
from ladder.retime import retime, settle, speeds  # noqa: E402
from plan import plan  # noqa: E402
from plan.__main__ import notes_of  # noqa: E402
from plan.pitch import curve  # noqa: E402
from plan.plan import midi  # noqa: E402
from vocoder import HOP, analyse, read_wav, render, write_wav  # noqa: E402
from vocoder.measure import bursts, distance, tuning  # noqa: E402

OUT = ROOT / 'build/sing' / (sys.argv[1] if len(sys.argv) > 1 else 'ladder')
SUNG = Path(os.environ.get('STELLATE_REF') or ROOT.parent / 'stellate-ref') / 'voice/vocalset/FULL'
SPOKEN = Path(os.environ.get('ARCTIC') or ROOT.parent / 'stellate-voxml/build/vox-corpus') / 'cmu_us_slt_arctic/wav'
SINGERS = {'man': 'male3/excerpts/straight/m3_row_straight.wav',
           'woman': 'female7/excerpts/straight/f7_row_straight.wav'}
SENTENCES = [1, 9, 24, 57, 112]


def put(name, x, rate=48000):
    write_wav(OUT / f'{name}.wav', x, rate)


def put_plan(name, phones, times):
    """Where the phones of a sound are, for tools/sing/tests/stops.mjs."""
    rows = [{**p, 't0': float(a), 't1': float(b)} for p, (a, b) in zip(phones, times)]
    (OUT / f'{name}.plan.json').write_text(json.dumps({'phones': rows}, indent=1))


def cents(sound, asked):
    return [round(c, 1) for c in tuning(sound, 48000, asked)]


def numbers(x, rate, y, f0):
    d = distance(x, rate, y, 48000)
    jumps = np.array(bursts(x, rate, y, 48000)).reshape(-1, 3)
    b = np.median(jumps, 0) if len(jumps) else [0, 0, 0]
    return {'tuning, cents: median, nine in ten': cents(y, f0),
            'bursts': len(jumps), 'they jump, dB: own, copy': [round(float(b[0]), 1), round(float(b[1]), 1)],
            'apart, ms: worst': round(float(np.abs(jumps[:, 2]).max()), 1) if len(jumps) else 0,
            'lsd': round(d['lsd'], 2), 'worst': round(d['worst'], 2), 'level': round(d['level'], 2),
            **{k: [round(v, 2) for v in pair] for k, pair in d['bands'].items()}}


def planned_pitch(sung, notes, count):
    """The tune as our planner sings it, on the singer's own beats."""
    starts = [a for ph, a, _ in sung if ph in VOWELS]
    marks = [(0, notes[0], 'at')] + [(a, n, 'by') for a, n in zip(starts[1:], notes[1:])]
    return curve(count, marks)


def planned(notes, key, pace, breaths=(), life=False):
    """The phrase in the singer's key and tempo; `breaths` [(note, seconds)] end a note early."""
    short = dict(breaths)
    return plan([{**n, 'start': n['start'] * pace, 'dur': n['dur'] * pace - short.get(i, 0),
                  'midi': midi(n['midi']) + key} for i, n in enumerate(notes)], life=life)


def place(frames, f0, notes, known):
    """Where the singer's phones are, and our plan in the singer's key and tempo: (phones, plan, key, pace).

    Where the singer breathes, the plan breathes: that note ends as much sooner."""
    on = np.flatnonzero(frames['voiced'] > 0.5)
    here = 69 + 12 * np.log2(f0 / 440)
    tune = np.repeat([midi(n['midi']) for n in notes], [int(4 * n['dur'] / 0.25) for n in notes])
    key = np.median(here[on]) - np.median(tune)
    pace = (on[-1] - on[0]) * HOP / (notes[-1]['start'] + notes[-1]['dur'])
    made, begin = planned(notes, key, pace), None
    for _ in range(4):
        sung = align(frames, f0, made, known, begin)
        vowels = [p for p in sung if p[0] in VOWELS]
        off = [np.median(here[int(a / HOP):int(b / HOP) + 1]) - midi(n['midi']) for (_, a, b), n in zip(vowels, notes)]
        key = float(np.median(off))
        pace = float(np.polyfit([n['start'] for n in notes], [v[1] for v in vowels], 1)[0])
        made = planned(notes, key, pace, breaths_in(sung))
        ours = [p['t0'] for p in made['phones'] if p['part'] == 'nucleus']
        begin = float(np.median([v[1] - t for v, t in zip(vowels, ours)]))
    sung = align(frames, f0, made, known, begin)
    made = planned(notes, key, pace, breaths_in(sung), life=True)
    return settle(sung, made), made, key, pace


def breaths_in(sung):
    """[(note, seconds)] of the rests longer than any closure."""
    out, note = [], -1
    for ph, a, b in sung[:-1]:
        note += ph in VOWELS
        if ph == 'PAU' and note >= 0 and b - a > 0.15:
            out.append((note, b - a))
    return out


def song(who, path, known):
    phrase = json.loads((ROOT / 'tools/sing/phrases/row.json').read_text())
    notes = notes_of(phrase)
    x, rate = read_wav(path)
    frames, f0 = analyse(x, rate)
    copy = render(frames, f0)
    put(f'{who}-a-recording', x, rate)
    put(f'{who}-b-vocoder', copy)
    said = {'b': numbers(x, rate, copy, f0)}
    sung, made, key, pace = place(frames, f0, notes, known)
    print(who, ' '.join(f'{ph}@{a:.2f}' for ph, a, _ in sung))
    put_plan(f'{who}-a-recording', made['phones'], [(a, b) for _, a, b in sung])
    put_plan(f'{who}-d-our-pitch-and-time', made['phones'], [(p['t0'], p['t1']) for p in made['phones']])
    tune = [midi(n['midi']) + key for n in notes]
    ours = planned_pitch(sung, tune, len(f0))
    third = render(frames, ours)
    put(f'{who}-c-our-pitch', third)
    voiced = frames['voiced'] > 0.5
    off = np.abs(1200 * np.log2(f0[voiced] / ours[voiced]))
    said['c'] = {'tuning, cents: median, nine in ten': cents(third, ours), 'key': round(key, 2),
                 'the singer from our pitch, cents: median': round(float(np.median(off))),
                 'nine in ten under': round(float(np.quantile(off, 0.9)))}
    moved, came = retime(frames, sung, made)
    fourth = render(moved, made['f0'])
    put(f'{who}-d-our-pitch-and-time', fourth)
    starts = np.array([a for ph, a, _ in sung if ph in VOWELS])
    beats = np.array([n['start'] for n in notes]) * pace
    late = starts - beats - np.mean(starts - beats)
    said['d'] = {'tuning, cents: median, nine in ten': cents(fourth, made['f0']),
                 'tempo': round(phrase['tempo'] / pace, 1),
                 'the singer off our beat, ms: median': round(float(np.median(np.abs(late)) * 1000)),
                 'most': round(float(np.abs(late).max() * 1000)),
                 'speed of the recording, slowest, middle, fastest': speeds(came, frames)}
    return said


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    known = learn()
    said = {who: song(who, SUNG / path, known) for who, path in SINGERS.items()}
    for n in SENTENCES:
        x, rate = read_wav(SPOKEN / f'arctic_a{n:04}.wav')
        frames, f0 = analyse(x, rate)
        y = render(frames, f0)
        put(f'speaker-{n:04}-a-recording', x, rate)
        put(f'speaker-{n:04}-b-vocoder', y)
        said[f'speaker {n}'] = {'b': numbers(x, rate, y, f0)}
    text = json.dumps(said, indent=1)
    (OUT / 'numbers.json').write_text(text + '\n')
    print(text)


if __name__ == '__main__':
    main()
