"""The rows of many recordings to one small table of habits, a column for each style of singing.

    python -I tools/sing/phrasing/pool.py FOLDER_OF_ROWS FAST.json WORDS.json...    writes habits.json beside this file

FAST.json is from `fast_words.py`, WORDS.json from `words.py`.
FOLDER/leave.json, if it is there, says what of a recording to pass over: {name: null} for all of it (more than one
singer), {name: [from, to]} to keep only that stretch (LibriVox readers speak before and after they sing),
and {few: {beginning of a name: notes}} where one singer has many recordings, to take fewer notes from each.

Only numbers pooled over a style go in: tenths, quarters and the middle of what was seen, and how many. Each recording
is first cut to the same number of notes at most, so that no one singer is the style. What a style has too few of
(under ENOUGH) it borrows from `song`, and `borrowed` says so."""
import json
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
AT = (0.1, 0.25, 0.5, 0.75, 0.9)
ENOUGH = 30
LONG = (0.2, 0.35, 0.6, 1.0, 1.6, 99)             # s: notes are kept apart by length
MOST = {'patter': 150, 'folk': 200}               # notes of one recording: 220 if not named here


def spread(values, digits=3):
    """The five places, and the count."""
    v = np.asarray([x for x in values if x is not None and np.isfinite(x)], float)
    return {'at': [round(float(q), digits) for q in np.quantile(v, AT)], 'n': len(v)} if len(v) >= ENOUGH else None


def style_of(rows):
    name = rows['id']
    if name.startswith('vs-'):
        if '_long_' in name:
            return 'long'
        return 'song' if name.endswith('vibrato') else 'plain'
    return {'concert': 'song', 'hall': 'patter', 'blues': 'popular'}.get(rows['kind'], rows['kind'])


def believed(rows):
    """Is this one voice, singing? A recording whose notes are mostly a tracker's crumbs is left out whole."""
    notes = rows['notes']
    if len(notes) < 12:
        return False
    return np.mean([n['dur'] < 0.1 for n in notes]) < 0.35 or rows['kind'] == 'patter'


def vibrato(notes):
    out = {'share': [], 'of': []}
    for a, b in zip(LONG, LONG[1:]):
        some = [n for n in notes if a <= n['dur'] < b]
        out['share'].append(round(float(np.mean(['vib' in n for n in some])), 2) if len(some) >= 12 else None)
        out['of'].append(len(some))
    v = [n for n in notes if 'vib' in n]
    held = [n for n in v if n['dur'] >= 1.0]
    out['begins'] = spread([n['vib']['first'] for n in held])
    out['begins_short'] = spread([n['vib']['first'] for n in v if n['dur'] < 1.0])
    out['stops'] = spread([n['dur'] - n['vib']['last'] for n in held])
    out['rate'] = spread([n['vib']['rate'] for n in v])
    out['depth'] = spread([np.median([t[1] for t in n['vib']['turns']]) for n in v])
    tenth, half = defaultdict(list), defaultdict(list)
    for n in held:
        t = np.array(n['vib']['turns'])
        for x, size, long in t:
            k = min(int(10 * x / n['dur']), 9)
            tenth[k].append(size / np.median(t[:, 1]))
            half[k].append(np.median(t[:, 2]) / long)
    enough = all(len(tenth[k]) >= 8 for k in range(10))
    out['grows'] = [round(float(np.median(tenth[k])), 2) for k in range(10)] if enough else None
    out['quickens'] = [round(float(np.mean(half[k])), 2) for k in range(10)] if enough else None
    whole = [(n['vib']['turns'][i], n['vib']['turns'][i + 1]) for n in v
             for i in range(0, len(n['vib']['turns']) - 1, 2)]
    out['cycles'] = len(whole)
    out['ripple'] = spread([n['vib'].get('ripple') for n in held], 2)
    turns = [np.array(n['vib']['turns']) for n in v]
    out['depth_from_cycle_to_cycle'] = spread([abs(np.log(b / a)) for t in turns
                                                for a, b in zip(t[:-2:2, 1], t[2::2, 1])])
    pairs = [t[:len(t) // 2 * 2, 2].reshape(-1, 2).sum(1) for t in turns]
    out['rate_from_cycle_to_cycle'] = spread([abs(np.log(b / a)) for p in pairs for a, b in zip(p, p[1:])])
    return out


def slides(notes):
    """By size, up and down: how long the way between two joined notes is, and how many take the long way (0.12 s)."""
    out = []
    for low, high in ((0.7, 2.5), (2.5, 4.5), (4.5, 7.5), (7.5, 14)):
        for way in (1, -1):
            # a voice cannot leap a fifth in 20 ms: that is the tracker, an octave out
            s = [n['slide']['long'] for n in notes if 'slide' in n and low <= way * n['step'] < high
                 and n['slide']['long'] > (0.02 if low > 4 else 0)]
            got = spread(s)
            if got:
                out.append({'from': low, 'to': high, 'way': way, 'long': got,
                            'over_120ms': round(float(np.mean(np.array(s) > 0.12)), 2)})
    return out


def moves(notes):
    """No short note stands still. Semitones: how far under its middle it begins, and how far it rises inside."""
    m = np.array([n['moves'] for n in notes if 0.12 < n['dur'] < 0.5])
    m = m[np.abs(m).max(1) < 4]
    return {'under': spread(m[:, 0], 2), 'rises': spread(m[:, 1], 2)}


def scoops(notes):
    first = [n['scoop'] for n in notes if 'scoop' in n and n['nth'] == 0]
    low = [s for s in first if -5 < s['under'] < -0.8]
    return {'share': round(len(low) / max(len(first), 1), 2), 'n': len(first),
            'under': spread([-s['under'] for s in low]), 'long': spread([s['long'] for s in low])}


def loudness(songs):
    """What makes a note louder, dB: fitted to all notes of phrases of four and more, within each recording."""
    x, y = [], []
    for notes in songs:
        phrase = defaultdict(list)
        for n in notes:
            phrase[n['phrase']].append(n)
        for some in phrase.values():
            if len(some) < 4:
                continue
            for i, n in enumerate(some):
                along = i / (len(some) - 1)
                x.append([1, n['high'], np.log2(n['dur'] / 0.4), along == 0, along == 1, along - 0.5])
                y.append(n['loud'])
    if len(y) < 200:
        return None
    x, y = np.array(x, float), np.array(y)
    keep = np.abs(y) < 25
    x, y = x[keep], y[keep]
    c = np.linalg.lstsq(x, y, rcond=None)[0]
    left = y - x @ c
    names = ('', 'semitone', 'doubling', 'first', 'last', 'slope')
    return {**{k: round(float(v), 2) for k, v in zip(names, c) if k},
            'left_over': round(float(np.std(left)), 1), 'n': len(y)}


def kinds(s, count=4):
    """The few ways a note's loudness goes, and how often each: the middles of four heaps (k-means, begun evenly)."""
    s = s - np.median(s[:, 2:8], 1, keepdims=True)
    tilt = s[:, 6:9].mean(1) - s[:, 1:4].mean(1)
    middles = s[np.argsort(tilt)[np.linspace(0, len(s) - 1, count + 2).astype(int)[1:-1]]]
    for _ in range(50):
        heap = ((s[:, None, 1:9] - middles[None, :, 1:9]) ** 2).sum(2).argmin(1)
        middles = np.array([np.median(s[heap == k], 0) if (heap == k).any() else middles[k] for k in range(count)])
    return [{'share': round(float(np.mean(heap == k)), 2), 'at': [round(float(v), 1) for v in middles[k]]}
            for k in range(count)]


def shapes(notes):
    """dB at 5, 15 ... 95 hundredths of a note: the middle one, and the four commonest kinds. `last` ends a phrase."""
    out = {}
    for name, a, b in (('short', 0.2, 0.6), ('middle', 0.6, 1.2), ('long', 1.2, 99), ('last', 0.6, 99)):
        s = np.array([n['shape'] for n in notes if a <= n['dur'] < b and (n['nth'] == n['of'] - 1) == (name == 'last')])
        if len(s) >= ENOUGH:
            out[name] = {'at': [round(float(v), 1) for v in np.median(s, 0)], 'n': len(s), 'kinds': kinds(s)}
    return out


def breaths(songs):
    """Only what is well under the voice: a louder noise between phrases is talk, or a piano the split left behind."""
    b = [q for r in songs for q in r['breaths'] if q['loud'] < -8]
    spans = []
    for r in songs:
        phrase = defaultdict(list)
        for n in r['notes']:
            phrase[n['phrase']].append(n)
        since = None
        for some in phrase.values():
            since = some[0]['t'] if since is None else since
            end = some[-1]['t'] + some[-1]['dur']
            if any(abs(q['a'] * 0.005 - q['from'] - end) < 0.03 for q in r['breaths']):
                spans.append(end - since)
                since = None
    return {'long': spread([(q['b'] - q['a']) * 0.005 for q in b]), 'loud': spread([q['loud'] for q in b], 1),
            'gap': spread([q['gap'] for q in b]), 'before_the_note': spread([q['to'] for q in b]),
            'after_the_note': spread([q['from'] for q in b]), 'apart': spread(spans, 1)}


def ends(notes):
    e = [n['end'] for n in notes if n.get('end') and n['dur'] > 0.3 and len(n['end']['pitch']) > 2]
    fell = [q['pitch'][0] for q in e if abs(q['pitch'][0]) < 12]
    return {'fall': spread([q['fall'] for q in e]), 'pitch': spread(fell),
            'drops': round(float(np.mean(np.array(fell) < -1.5)), 2) if len(fell) >= ENOUGH else None}


def main():
    folder = Path(sys.argv[1])
    songs = defaultdict(list)
    leave = json.loads((folder / 'leave.json').read_text()) if (folder / 'leave.json').exists() else {}
    for path in sorted(folder.glob('*.json')):
        if path.stem == 'leave' or leave.get(path.stem, 0) is None:
            continue
        rows = json.loads(path.read_text())
        rows['id'] = path.stem
        a, b = leave.get(path.stem, (0, 1e9))
        rows['notes'] = [n for n in rows['notes'] if a <= n['t'] < b]
        rows['breaths'] = [q for q in rows['breaths'] if a <= q['a'] * 0.005 < b]
        if rows['notes'] and believed(rows):
            keep = [n for n in rows['notes'] if abs(n['high']) < 16]
            style = style_of(rows)
            few = next((n for k, n in leave.get('few', {}).items() if path.stem.startswith(k)), MOST.get(style, 220))
            take = np.unique(np.linspace(0, len(keep) - 1, min(len(keep), few)).astype(int))
            songs[style].append({**rows, 'notes': [keep[j] for j in take]})
    out = {}
    for style, some in sorted(songs.items()):
        notes = [n for r in some for n in r['notes']]
        out[style] = {'recordings': len(some), 'notes': len(notes), 'vibrato': vibrato(notes), 'slides': slides(notes),
                      'moves': moves(notes),
                      'scoops': scoops(notes), 'loud': loudness([r['notes'] for r in some]), 'shape': shapes(notes),
                      'breaths': breaths(some), 'ends': ends(notes)}
    from phrasing.sung_words import habits
    out['words'] = habits([take for path in sys.argv[3:] for take in json.loads(Path(path).read_text())])
    out['words']['fast'] = {k: v for k, v in json.loads(Path(sys.argv[2]).read_text()).items() if k != 'phones'}
    lines = ',\n'.join(f' "{k}": {{\n' + ',\n'.join(f'  "{a}": {json.dumps(b)}' for a, b in v.items()) + '\n }'
                       for k, v in out.items())
    (HERE / 'habits.json').write_text('{\n' + lines + '\n}\n')
    for k, v in out.items():
        print(k, v.get('recordings'), v.get('notes'))


if __name__ == '__main__':
    sys.path.insert(0, str(HERE.parent))
    main()
