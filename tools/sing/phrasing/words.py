"""Where the sounds of known words are in a recording, and how long each consonant takes.

    python -I tools/sing/phrasing/words.py OUT.json WAV...      each WAV being "Row, row, row your boat"

The ladder's aligner places the sounds. Then each stop is looked at again, frame by frame: how long the mouth is
shut, how long the burst is, and how long after the burst the voice begins. A take whose vowels do not fall near an
even beat was not followed, and is thrown out whole."""
import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
sys.argv, given = sys.argv[:1], sys.argv[1:]            # ladder.py reads sys.argv when it is imported
from ladder.align import VOWELS, learn  # noqa: E402
from ladder.ladder import place  # noqa: E402
from phrasing import hear  # noqa: E402
from plan.__main__ import notes_of  # noqa: E402
from vocoder import HOP, analyse  # noqa: E402

STOPS = set('P T K B D G CH JH'.split())


def stop(t, a, b):
    """(closure, burst to voice) in seconds of a stop between frames a and b, or None where no burst is heard."""
    hiss = np.maximum(t['low'], t['high'])[max(a - 4, 0):b + 6]
    rise = np.diff(hiss, prepend=hiss[0])
    three = np.convolve(rise, np.ones(3), 'same')
    k = int(three.argmax())
    if three[k] < 8:
        return None
    voiced = t['voiced'][max(a - 4, 0):b + 12]
    after = np.flatnonzero(voiced[k:])
    under = np.flatnonzero(t['open'][max(a - 4, 0):b][:k + 1] < t['open'][max(a - 12, 0):a + 2].max() - 12)
    shut = (k - under[0]) if len(under) else 0
    return shut * HOP, (int(after[0]) if len(after) else 0) * HOP


def main():
    notes = notes_of(json.loads((HERE.parent / 'phrases/row.json').read_text()))
    known, out = learn(), []
    for path in given[1:]:
        try:
            x = hear.load(path)
            frames, f0 = analyse(x, hear.RATE)
            sung, made, key, pace = place(frames, f0, notes, known)
        except Exception as e:                                   # noqa: BLE001: a take that cannot be followed is left
            print(Path(path).name, 'not followed:', repr(e)[:80])
            continue
        t = hear.tracks(x)
        starts = np.array([a for ph, a, _ in sung if ph in VOWELS])
        beats = np.array([n['start'] for n in notes])
        line = np.polyfit(beats, starts, 1)
        off = starts - np.polyval(line, beats)
        phones, k = [], 0
        for i, (ph, a, b) in enumerate(sung):
            row = {'ph': ph, 'a': float(a), 'b': float(b)}
            if ph != 'PAU':
                p = [q for q in made['phones'] if q['ph'] != 'PAU'][k]
                k += 1
                row.update(part=p['part'], note=p['note'], word=p['word'], planned=p['t1'] - p['t0'])
                if ph in STOPS:
                    row['stop'] = stop(t, int(a / HOP), int(b / HOP))
            phones.append(row)
        print(Path(path).name, 'pace', round(float(line[0]), 2), 'off the beat, ms',
              round(float(np.std(off)) * 1000), flush=True)
        out.append({'file': Path(path).name, 'pace': float(line[0]), 'spread': float(np.std(off)),
                    'off': [float(v) for v in off], 'phones': phones,
                    'loud': [round(float(v), 1) for v in t['level']],
                    'pitch': [round(float(v), 2) for v in t['pitch']]})
        Path(given[0]).write_text(json.dumps(out))


main()
