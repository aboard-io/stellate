"""Shared plans and a ladder of controlled changes to five sentences."""

import json
import re
from pathlib import Path

import numpy as np

from choose import Voice
from inventory import SLT, OUT, VOWELS, labels
from render import save, stretch, write_sound
from plan import plan
from vocoder import HOP, render

PHRASES = Path('tools/sing/phrases')
CONTROLS = {
    3: 'for the twen- ti- eth time that eve- ning the two men shook hands',
    5: 'will we ev- er for- get it',
    18: 'there was a change now',
    30: 'i had faith in them',
    36: 'she turned in at the ho- tel',
}


def phrases():
    for path in sorted(PHRASES.glob('*.plan.json')):
        name = path.name.split('.')[0]
        score = json.loads(path.read_text())
        notes = json.loads((PHRASES / f'{name}.json').read_text())['notes']
        line = ' '.join(n[2] for n in notes if len(n) > 2 and n[2] != '-')
        yield name, score, line.replace('- ', '')


def words(text):
    return re.findall("[a-z']+", text.lower())


def counts(ref, hyp):
    # Levenshtein distance with a count of exact words on the best path.
    row = [(j, 0) for j in range(len(hyp)+1)]
    for i, word in enumerate(ref):
        next_row = [(i+1, 0)]
        for j, guess in enumerate(hyp):
            cost, hits = row[j]
            match = (cost + (word != guess), hits - (word == guess))
            next_row.append(min(match,
                                (row[j+1][0]+1, row[j+1][1]),
                                (next_row[j][0]+1, next_row[j][1])))
        row = next_row
    return dict(errors=row[-1][0], correct=-row[-1][1], total=len(ref))


def controls(voice, folder):
    texts = {}
    with np.load(OUT / 'speaker.npz') as data:
        hz = data['f0']
    offsets = list(voice.offsets.values()) + [len(hz)]
    corpus = (SLT / 'txt.done.data').read_text().splitlines()
    for number, line in CONTROLS.items():
        key = f'arctic_a{number:04d}'
        text = next(s.split('"')[1] for s in corpus if key in s)
        assert words(line.replace('- ', '')) == words(text)
        start = voice.offsets[key]
        end = offsets[offsets.index(start) + 1]
        x, pitch = voice.frames[start:end], hz[start:end]
        names, edges = labels(SLT / 'lab' / f'{key}.lab', len(x))
        sung = plan([dict(midi=60, start=i*.5, dur=.5, text=word)
                     for i, word in enumerate(line.split())])
        vowels = iter(p for p in sung['phones'] if p['part'] == 'nucleus')
        speech, stretched = [], []
        for ph, a, b in zip(names, edges, edges[1:]):
            stress = 0
            part = x[a:b]
            if ph in VOWELS:
                p = next(vowels)
                stress = p['stress']
                n = round((p['t1'] - p['t0']) / HOP)
                part, _ = stretch(part, n, len(part) // 2)
            stretched.append(part)
            speech.append(dict(ph=ph, stress=stress, t0=a*HOP, t1=b*HOP))
        assert next(vowels, None) is None
        original = dict(phones=speech, f0=pitch, hop=HOP)
        for stage, frames, f0 in [('own', x, pitch), ('flat', x, None),
                                  ('held', np.vstack(stretched), None)]:
            if f0 is None:
                f0 = np.full(len(frames), sung['f0'][0])
            data = dict(env=frames[:, :64], noise=frames[:, 64:84],
                        voiced=frames[:, 84], hop=HOP)
            write_sound(folder / f'{number}-{stage}.wav', render(data, f0))
        save(voice, original, folder / f'{number}-rebuilt')
        save(voice, sung, folder / f'{number}-sung')
        for stage in ('own', 'flat', 'held', 'rebuilt', 'sung'):
            texts[f'{number}-{stage}'] = text
    return texts


def shared(voice, folder):
    folder.mkdir(parents=True, exist_ok=True)
    texts = {}
    for name, score, line in phrases():
        print(name, line, flush=True)
        save(voice, score, folder / name, wide=True)
        if name != 'scale':
            texts[name] = texts[name + '-wide'] = line
    (folder / 'texts.json').write_text(json.dumps(texts, indent=2))


def trial(baseline=False):
    root = OUT / 'before' if baseline else OUT
    folder = root / 'ladder'

    folder.mkdir(parents=True, exist_ok=True)
    held_out = {f'arctic_a{i:04d}' for i in CONTROLS}
    texts = controls(Voice(held_out, baseline), folder)
    (folder / 'texts.json').write_text(json.dumps(texts, indent=2))

    voice = Voice(baseline=baseline)
    shared(voice, root / 'shared')

    # Compare the same 23 words when the first trial is still present.
    if (OUT / 'words.json').exists():
        folder = root / 'original'
        folder.mkdir(exist_ok=True)
        texts = {}
        results = json.loads((OUT / 'words.json').read_text())
        for name in ('row', 'storm', 'moon', 'rain', 'birds'):
            score = json.loads((OUT / f'{name}.plan.json').read_text())
            save(voice, score, folder / name)
            texts[name] = results[name]['expected']
        (folder / 'texts.json').write_text(json.dumps(texts, indent=2))
