"""A phrase to its plan.   python -I tools/sing/plan/__main__.py PHRASE.json [PLAN.json]

A phrase: { "about", "tempo": 120, "vibrato": null or {rate, depth, delay}, "notes": [["C4", beats, "text"], ...] }.
A note called "r" is a rest. The text is as in a song: "hal-" goes on in the next note, "-" holds the vowel on."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from plan import plan  # noqa: E402


def notes_of(phrase):
    out, now, beat = [], 0.0, 60 / phrase['tempo']
    for name, beats, *text in phrase['notes']:
        if name != 'r':
            out.append({'midi': name, 'start': now, 'dur': beats * beat, 'text': text[0]})
        now += beats * beat
    return out


def write(made, path):
    """One phone a line, so that a plan can be read, and a change to it seen."""
    lines = [f' "{k}": {json.dumps(v)}' for k, v in made.items() if k not in ('phones', 'f0')]
    phones = ',\n'.join('  ' + json.dumps(p) for p in made['phones'])
    f0 = json.dumps(made['f0'], separators=(',', ':')).replace(',', ', ')
    path.write_text('{\n' + ',\n'.join([*lines, f' "phones": [\n{phones}\n ]', f' "f0": {f0}']) + '\n}\n')


if __name__ == '__main__':
    source = Path(sys.argv[1])
    phrase = json.loads(source.read_text())
    made = plan(notes_of(phrase), phrase.get('vibrato'))
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else source.with_suffix('.plan.json')
    write(made, out)
    print(f"{out.name}: {len(made['phones'])} phones, {len(made['f0']) * made['hop']:.2f} s"
          + (f", crowded notes {made['crowded']}" if made['crowded'] else '')
          + (f", guessed {made['guessed']}" if made['guessed'] else ''))
