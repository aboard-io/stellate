"""What the engine needs of the phrasing.   python -I tools/sing/phrasing/to_engine.py [--check]

It writes the sizes singers used (habits.json) as src/stellate88/SingerHabits.inc, and what `phrase` makes of a few
phrases, which tests/s88singer.cpp holds the engine's own to: tests/fixtures/singer/phrased.json. Run it after a change
to phrase.py or to habits.json. The walks of life.py are left out of the fixture: the engine has walks of its own."""
import json
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parent))
from phrasing import phrase as rules  # noqa: E402
from plan import plan  # noqa: E402
from plan.life import Chance  # noqa: E402
from plan.__main__ import notes_of  # noqa: E402

SIZES = ROOT / 'src/stellate88/SingerHabits.inc'
FIXTURE = ROOT / 'tests/fixtures/singer/phrased.json'
SOUNDS = ('PAU AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW P T K B D G CH JH F TH S SH V DH Z ZH HH M N NG L R W Y '
          ).split()
CASES = [('row', 'song', 0.8, 0), ('scale', 'song', 0.8, 0), ('row', 'folk', 1.0, 1), ('leaps', 'popular', 0.8, 0),
         ('slow', 'song', 1.0, 2), ('clementine', 'folk', 0.8, 0), ('clusters', 'patter', 0.4, 0),
         ('fast', 'patter', 1.0, 3), ('night', 'song', 0.8, 0), ('general', 'patter', 0.4, 1)]
EVERY = 5


def row(numbers):
    return '{ ' + ', '.join(f'{float(x):.6g}' for x in numbers) + ' }'


def sizes(x):
    return row(x['at'])


def shape(x):
    kinds = [f'{{ {k["share"]}, {row(k["at"])} }}' for k in x['kinds']]
    return '{ ' + ', '.join(kinds) + ' }'


def styles():
    out = []
    for name in rules.STYLES:
        h = rules.HABITS[name]
        v, loud, breaths, ends = h['vibrato'], h['loud'], h['breaths'], h['ends']
        slides = [f"{{ {s['from']}, {s['to']}, {s['way']}, {sizes(s['long'])} }}" for s in h['slides']]
        shapes = [shape(h['shape'].get(k) or h['shape']['short']) for k in ('short', 'middle', 'long', 'last')]
        lines = [
            row(-1 if x is None else x for x in v['share']),
            *(sizes(v[k]) for k in ('begins', 'begins_short', 'stops', 'rate', 'depth')),
            sizes(v['ripple'] or rules.HABITS['song']['vibrato']['ripple']),
            f'{len(slides)}, {{ ' + ',\n      '.join(slides) + ' }',
            sizes(h['moves']['under']), sizes(h['moves']['rises']),
            f"{h['scoops']['share']}, {sizes(h['scoops']['under'])}, {sizes(h['scoops']['long'])}",
            ', '.join(str(loud[k]) for k in ('semitone', 'doubling', 'slope', 'last', 'left_over')),
            '{ ' + ',\n      '.join(shapes) + ' }',
            *(sizes(breaths[k]) for k in ('gap', 'long', 'before_the_note', 'loud')),
            str(breaths['apart']['at'][2]),
            f"{sizes(ends['fall'])}, {ends['drops'] or 0}, {-min(-1.0, ends['pitch']['at'][1]):.6g}"]
        out.append(f'  {{ // {name}\n    ' + ',\n    '.join(lines) + ' }')
    return out


def sounds():
    """Of each sound: how much longer singers make it (first, last), its length in quick words, how far it pulls the
    pitch, how much softer it is between vowels, and how much louder in patter."""
    words, out = rules.HABITS['words'], []
    for ph in SOUNDS:
        more = []
        for part in ('onset', 'coda'):
            sung = words['consonants'].get(f'{ph} {part}')
            more.append(float(np.clip(sung['at'][2] / sung['planned'], 0.8, 1.7)) if sung else 1.0)
        quick = words['fast']['consonants'].get(ph)
        dip = words['dips'].get(ph)
        deep = dip['at'][2] if dip else {'L': -0.13, 'R': -0.11}.get(ph, -0.35 if ph in rules.VOICED else 0)
        out.append(f"  {row([*more, quick['at'][2] if quick else 0, deep, rules.HUM if ph in rules.HUMS else 0, rules.BITE.get(ph, 0)])}, // {ph}")
    return out


def table():
    words = rules.HABITS['words']
    fast = words['fast']
    return '\n'.join([
        '// How singers phrase: written by tools/sing/phrasing/to_engine.py from habits.json. Do not change it by hand.',
        'const Style STYLES[] = {', ',\n'.join(styles()), '};', 'const Consonant CONSONANTS[] = {', *sounds(), '};',
        f"const double STRESS = {fast['stress_dB']:.6g}, STRESSED = {fast['long_when_stressed']}, UNSTRESSED = {fast['long_when_not']};",
        'const char* const LITTLE[] = {',
        '\n'.join('    ' + ' '.join(f'"{w}",' for w in sorted(rules.LITTLE)[i:i + 14]) for i in range(0, len(rules.LITTLE), 14)),
        '};', ''])


def fixture():
    walks = Chance.wander
    Chance.wander = lambda self, count, *_: [0.0] * count
    out = []
    try:
        for name, style, strength, seed in CASES:
            source = HERE.parent / 'phrases' / f'{name}.json'
            if not source.exists():
                source = HERE / 'songs' / f'{name}.json'
            given = plan(notes_of(json.loads(source.read_text())), life=False)
            made = rules.phrase(given, strength, style, seed)
            syl = rules.syllables(given)
            text = ' '.join(f"{s['word']} {s['midi']}" for s in syl) + f' {style} {seed} '
            tune = 69 + 12 * np.log2(np.array(made['f0']) / 440)
            out.append({'phrase': str(source.relative_to(ROOT)), 'style': rules.STYLES.index(style), 'strength': strength,
                        'chance': Chance(text).s, 'starts': made['beats'][0], 'count': len(tune),
                        'ends': [round(p['t1'], 5) for p in made['phones']],
                        'sounds': ' '.join(p['ph'] for p in made['phones']),
                        'tune': [round(1000 * float(x)) for x in tune[::EVERY]],
                        'loud': [round(100 * x) for x in made['loud'][::EVERY]],
                        'airy': [round(100 * x) for x in made['airy'][::EVERY]],
                        'breaths': [[a, b, x] for (a, b), x in zip(made['breaths'], made['intakes'])]})
    finally:
        Chance.wander = walks
    lines = ',\n'.join(json.dumps(x, separators=(',', ':')) for x in out)
    return f'{{"every": {EVERY}, "cases": [\n{lines}\n]}}\n'


if __name__ == '__main__':
    stale = []
    for path, made in ((SIZES, table()), (FIXTURE, fixture())):
        if '--check' in sys.argv:
            stale += [] if path.exists() and path.read_text() == made else [path.name]
        else:
            path.write_text(made)
            print(f'{path.relative_to(ROOT)}: {len(made)} bytes')
    if stale:
        sys.exit(f'{", ".join(stale)}: old. Run tools/sing/phrasing/to_engine.py')
