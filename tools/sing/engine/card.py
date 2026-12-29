"""Pack a numbered voice. Run with SINGER=bdl python -I tools/sing/engine/card.py --voice tenor.
See docs/SINGER.md. --fixtures also refreshes the Python comparison for the soprano or bass.
"""
import argparse
import json
import struct
import sys
from pathlib import Path

import numpy as np
import torch

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path[:0] = [str(HERE.parent / 'learned'), str(HERE.parent)]
import life  # noqa: E402
import where  # noqa: E402
from net import BANDS, BINS, CURVES, HIGHEST, LOWEST, MANNERS, MOST, MOVES, REACH, WIDTH  # noqa: E402
from phones import ALL, BURSTING  # noqa: E402
from sheet import HOP, NUMBERS  # noqa: E402
from height import ALIKE, FROM, KEYS, LIKE  # noqa: E402
from phones import VOWELS  # noqa: E402
from sing import SLT, Singer, lower  # noqa: E402
from plan import life as astray, plan as plan_of  # noqa: E402
from plan.__main__ import notes_of, write as write_plan  # noqa: E402
from plan.plan import BREATH, INHALE  # noqa: E402
from vocoder import render  # noqa: E402
from vocoder.grid import GRID, LAG, PULSE  # noqa: E402

sys.path.insert(0, str(HERE))
from ranges import VOICES, manner, trained  # noqa: E402

FIXTURES = ROOT / 'tests/fixtures/singer'
PHRASES = 'row scale leaps slow fast clusters clementine moon'.split()
KINDS = 'vowel rest near shut other'.split()
KERNEL, HIDDEN = 5, 16
EVERY = 48           # the fixture keeps one frame in so many
SOUNDING = 0.12      # s: how much of a phrase's sound it keeps
DIP = 1.5            # dB: how much softer a phrase begins (life.effort)
STEP = -0.75         # of her first manner: ten points of effort (see `force`)


def floats(x):
    return np.asarray(x, '<f4').tobytes()


def eight(weights):
    """A matrix in 8 bits, each row with a scale of its own: (bytes, the matrix as it will be heard)."""
    w = np.asarray(weights, float)
    scale = np.maximum(np.abs(w).max(1), 1e-9) / 127
    q = np.round(w / scale[:, None]).clip(-127, 127)
    return floats(scale) + q.astype('i1').tobytes(), q * scale[:, None]


def layer(conv):
    """A convolution: its card, and in place of its weights the ones the card holds."""
    w = conv.weight.detach().numpy()
    flat, heard = eight(w.transpose(0, 2, 1).reshape(len(w), -1))
    back = heard.reshape(len(w), w.shape[2], w.shape[1]).transpose(0, 2, 1)
    conv.weight.data = torch.as_tensor(back.copy(), dtype=torch.float32)
    return flat + floats(conv.bias.detach().numpy())


def bursts(told):
    """[[late, often]] by place, as SingerPlan.h's Habits has them; often under 0 where nothing was learned."""
    none = [0.0, -1.0]
    places = np.full((8, 2, len(KINDS), 3, 2, 2), none)
    place, whole = np.full((8, len(KINDS), 2), none), np.full((8, 2), none)
    for name, value in told.items():
        words = name.split()
        hissed = words[-1] == 'hissed'
        words = words[:-1] if hissed else words
        stop = BURSTING.index(words[0])
        if len(words) == 1:
            whole[stop] = value
        elif len(words) == 2:
            place[stop, KINDS.index(words[1])] = value
        else:
            stress = int(words[3]) if len(words) == 4 else 2
            part = {'onset': 0, 'coda': 1}[words[1]]
            places[stop, part, KINDS.index(words[2]), stress, int(hissed)] = value
    return floats(places) + floats(place) + floats(whole)


def lengths():
    known = json.loads((HERE.parent / 'plan/lengths.json').read_text())
    out = np.zeros((len(ALL), 3, 2), '<u2')
    for i, ph in enumerate(ALL):
        for j, part in enumerate(('onset', 'coda', 'last')):
            if ph in known:
                out[i, j] = [round(known[ph][part][k] * 10000) for k in ('full', 'least')]
    return out.tobytes()


def exact(name):
    """A phrase's plan with no chance in it."""
    phrase = json.loads((HERE.parent / f'phrases/{name}.json').read_text())
    return lower(plan_of(notes_of(phrase), phrase.get('vibrato'), life=False), where.ME['down'])


def wall(singer, name, high=True):
    """A phrase with her movements and her manner standing still, so that two answers can be compared. `high`: with
    what she does to a vowel as she climbs."""
    plan = exact(name)
    count = min(len(plan['f0']), round(plan['phones'][-1]['t1'] / HOP))
    f0 = np.asarray(plan['f0'][:count], 'f4')
    still = np.zeros((count, MOVES), 'f4'), np.tile(singer.manner, (count, 1)).astype('f4')
    phones = singer.timed(plan['phones'])
    frames = singer.frames(phones, f0, *still)
    if high:
        frames['env'] = frames['env'] + singer.much_high * (singer.height(frames['env'], f0, phones) - frames['env'])
    return frames, f0, plan


def force(singer):
    """What a little of her first manner does to each level and band of her vowels, in dB. It is nearly the same at
    twice the size and the other way about: her voice from soft to strong. Applied to the frames, it is there at
    once, where the net would need half a second's notice."""
    before = singer.manner.copy()
    frames, _, _ = wall(singer, 'row', high=False)
    singer.manner = before + np.array([STEP] + [0] * (MANNERS - 1), 'f4')
    pushed, _, _ = wall(singer, 'row', high=False)
    singer.manner = before
    on = frames['voiced'] > 0.5
    far = [(pushed[k] - frames[k])[on].mean(0) for k in ('env', 'noise')]
    return np.nan_to_num(np.concatenate(far))


def living(singer):
    """What is not the net's: her breath's pulse, the numbers of life.py, her breaths, and height.py's table."""
    pulse = np.stack([PULSE, np.full(BANDS, LAG)]) if singer.pulse is None else singer.pulse
    few = [astray.WANDER[0][0], astray.WANDER[1][0], life.SWAY, life.SPENT, life.AIRY, DIP, BREATH, INHALE,
           astray.RATE, astray.DEPTH, *astray.GROWS, astray.BEAT, astray.FURTHEST, astray.PACE, astray.CONSONANT, life.INTAKE]
    flicker = np.interp(GRID, *life.FLICKER)
    breaths = np.stack([singer.breath(v) + life.VOICE for v in VOWELS])
    shapes = np.zeros((len(LIKE), BINS))
    shapes[:, (GRID > 200) & (GRID < 5000)] = singer.height.hers
    return (floats(pulse) + floats(few) + floats(flicker) + floats(breaths)
            + floats([singer.height.start, ALIKE, singer.much_high]) + floats(shapes) + floats(singer.height.table))


def write(singer, gain, name):
    number = list(VOICES).index(name)
    net = singer.net
    curve = force(singer)
    out = b'S88SING1' + struct.pack('<16H', 5 if number else 4, len(ALL), NUMBERS, MOVES, MANNERS, WIDTH, len(REACH), KERNEL,
                                    BINS, BANDS, CURVES, HIDDEN, len(KINDS), len(LIKE), len(KEYS), singer.height.table.shape[1])
    out += struct.pack(f'<{len(REACH)}H', *REACH)
    out += struct.pack('<8f', singer.much, singer.slow, gain, LOWEST, HIGHEST, MOST, number, 0)
    if number:
        out += floats(manner(name))
    for table in (net.sound, net.stress, net.part):
        out += floats(table.weight.detach().numpy())
    out += layer(net.begin)
    for block in net.blocks:
        out += layer(block.hear) + layer(block.say)
    out += layer(net.end[1]) + layer(net.end[3])
    for x in (net.env_mean, net.env_spread, net.noise_mean, net.noise_spread):
        out += floats(x.numpy())
    a, b = net.pitched[0], net.pitched[2]
    for x in (a.weight[:, 0], a.bias, b.weight, b.bias):
        out += floats(x.detach().numpy())
    return out + floats(singer.manner) + floats(curve) + lengths() + bursts(singer.bursts) + living(singer)


def loudness(singer):
    """dB to bring a phrase's loud half to -16 dB rms, one gain for her always."""
    levels = []
    for name in ('row', 'leaps', 'slow'):
        frames, f0, _ = wall(singer, name)
        x = render(frames, f0)
        blocks = np.sort(np.sqrt(np.mean(x[:len(x) // 2400 * 2400].reshape(-1, 2400) ** 2, 1)))
        levels.append(20 * np.log10(np.sqrt(np.mean(blocks[len(blocks) // 2:] ** 2))))
    return -16 - float(np.mean(levels))


def apart(a, b):
    """(env, noise) dB between two answers, on average, where they are heard."""
    on = a['voiced'] > 0.5
    env = np.abs(a['env'] - b['env'])[on][:, GRID < 7000]
    return env.mean(), np.abs(np.maximum(a['noise'], -85) - np.maximum(b['noise'], -85))[:, :16].mean()


def main():
    ask = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ask.add_argument('--voice', choices=VOICES, default='soprano')
    ask.add_argument('--fixtures', action='store_true')
    ask.add_argument('weights', nargs='?', default='second.pt')
    ask.add_argument('--made', type=Path, default=where.MADE, help='the folder with the weights and ways.npz')
    ask.add_argument('--height', type=float, default=1.0,
                     help='how far she does as nine women do on a high note: 0 not at all, 1 as they do')
    given = ask.parse_args()
    torch.set_num_threads(2)
    where.MADE = given.made
    singer = Singer(given.weights)
    name = given.voice
    if where.WHO != VOICES[name][0]:
        ask.error(f'{name} needs SINGER={VOICES[name][0]}')
    singer.height.start = FROM
    singer.much_high = given.height
    # over 7.5 kHz she has nothing, and what the engine makes up there (Air) does not climb
    singer.height.table[..., GRID > 0.47 * SLT] = 0
    gain = loudness(singer)
    if name != 'soprano':
        trained(name, singer)
        singer.height.table[..., GRID > 0.47 * SLT] = 0
        gain += VOICES[name][-1]
    fixtures = given.fixtures
    if fixtures and name not in ('soprano', 'bass'):
        ask.error('fixtures are for the soprano and bass')
    folder = FIXTURES if name == 'soprano' else FIXTURES / name
    phrases = PHRASES if name == 'soprano' else ('leaps', 'clusters')
    whole = {p: wall(singer, p)[0] for p in phrases} if fixtures else {}
    card = write(singer, gain, name)
    path = ROOT / 'ui/cards' / f'singer-{name}.bin'
    path.write_bytes(card)
    print(f'{path.relative_to(ROOT)}: {len(card) / 1e6:.2f} MB, gain {gain:.1f} dB')
    if not fixtures:
        return
    folder.mkdir(parents=True, exist_ok=True)
    keep = {'every': EVERY, 'phrases': {}}
    sound = b''
    for name in phrases:
        eighth, f0, plan = wall(singer, name)
        env, noise = apart(whole[name], eighth)
        print(f'  {name:9s} the 8 bits: harmonics {env:.2f} dB, noise {noise:.2f} dB, '
              f'voicing {np.mean(whole[name]["voiced"] != eighth["voiced"]):.2%}')
        if folder == FIXTURES:
            write_plan(plan, folder / f'{name}.plan.json')
        at = np.arange(3, len(f0), EVERY)
        voiced = ''.join('1' if v else '0' for v in eighth['voiced'])
        tone, _ = render(eighth, f0, parts=True)
        beat = plan['beats'][min(2, len(plan['beats']) - 1)]
        start = round((beat - 0.15) * 48000)
        piece = tone[start:start + round(SOUNDING * 48000)]
        keep['phrases'][name] = {'frames': len(f0), 'voiced': voiced, 'start': start, 'samples': len(piece),
                                 'env': np.round(eighth['env'][at] * 100).astype(int).tolist(),
                                 'noise': np.round(eighth['noise'][at] * 100).astype(int).tolist()}
        sound += np.round(np.clip(piece, -1, 1) * 32767).astype('<i2').tobytes()
    text = json.dumps(keep, separators=(',', ':')).replace('],[', '],\n[').replace('},"', '},\n"')
    (folder / 'frames.json').write_text(text + '\n')
    (folder / 'tone.bin').write_bytes(sound)
    size = sum(f.stat().st_size for f in folder.iterdir() if f.is_file())
    print(f'{folder.relative_to(ROOT)}: {size / 1e3:.0f} kB')


if __name__ == '__main__':
    main()
