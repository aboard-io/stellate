"""Is it her, is it clear, and is it one person: measure.py [weights]. Numbers only; an ear has the last word.

Kept-back sentences: the net's frames against the recording's own frames, both through the vocoder, so that the
vocoder's faults are in both. The net has her timing, her pitch, and three slow numbers of her manner, but not
her movements. "One manner" is as it sings: it has only her timing and her pitch.
"""
import json
import sys

import numpy as np

import data
import where
from phones import VOWELS
from sheet import HOP
from sing import Singer, lower
from vocoder import render
from vocoder.measure import distance

HEARD = 53                             # envelope levels that slt's recordings have
TONE = where.ME['tone']               # Hz
SHOWN = 'low', 'middle', 'high'


def vowels_of(one):
    for p in one['phones']:
        a, b = round(p['t0'] / HOP), round(p['t1'] / HOP)
        if p['part'] == 'nucleus' and b - a >= 14:
            yield p, a, b


def moving(env, voiced, gap):
    """How far the envelope goes in `gap` frames where the voice goes on, in dB: every such frame's."""
    ok = np.convolve(voiced > 0.5, np.ones(gap + 1), 'valid') > gap
    d = np.abs(env[gap:, :HEARD] - env[:-gap, :HEARD]).mean(1)
    return d[ok]


def relief(env):
    """How deep the envelope's hills and valleys are, in dB: what is left when its broad slope is taken away."""
    x = np.linspace(-1, 1, HEARD)
    basis = np.linalg.qr(np.stack([x ** k for k in range(4)], 1))[0]
    e = env[:, :HEARD]
    return (e - e @ basis @ basis.T).std(1)


def burst_step(noise, j):
    """How far the hiss over 2 kHz leaps in a burst's first two frames, and how loud it gets."""
    loud = 10 * np.log10(np.sum(10 ** (noise[:, 9:18] / 10), 1))
    before, after = loud[max(j - 3, 0):j], loud[j:j + 2]
    return after.max() - before.min(), after.max()


def late(hers, net):
    """For each start and stop of her voice, how many frames off the net's nearest is."""
    ends = lambda v, up: np.flatnonzero(np.diff(v.astype(int)) == up) + 1
    out = [np.abs(ends(hers, up)[:, None] - ends(net, up)).min(1) for up in (1, -1) if len(ends(net, up))]
    return np.concatenate(out)


def kept_back(singer, sheets, sounds=None):
    ways = np.load(singer.ways)
    rows = {k: [] for k in ('lsd', 'worst', 'level', 'voicing', 'flat', *SHOWN)}
    lean = {k: [] for k in SHOWN}
    move = {(who, gap): [] for who in ('hers', 'net') for gap in (1, 5, 20)}
    hills, steps, bands, turns = {'hers': [], 'net': []}, [], [], []
    for i, one in enumerate(sheets):
        one = {k: v for k, v in one.items() if v is not None}        # some sentences do not tell the breath's pulse
        count = len(one['env'])
        # her labels already say when each stop burst
        moves = singer.movement.draw(count, np.random.default_rng(i), singer.much)
        frames = singer.frames(one['phones'], one['f0'], moves=moves, manner=ways[f"manner {one['name']}"])
        flat = singer.frames(one['phones'], one['f0'], moves=moves)
        x, y = render(one, one['f0']), render(frames, one['f0'])
        far = distance(x, 48000, y, 48000, 7500)
        z = render(flat, one['f0'])
        rows['flat'].append(distance(x, 48000, z, 48000, 7500)['lsd'])
        for k in ('lsd', 'worst', 'level'):
            rows[k].append(far[k])
        for k in SHOWN:
            rows[k].append(far['bands'][k][0])
            lean[k].append(far['bands'][k][1])
        rows['voicing'].append(np.mean(frames['voiced'] != (one['voiced'] > 0.5)))
        for who, f in (('hers', one), ('net', frames)):
            for gap in (1, 5, 20):
                move[who, gap].append(moving(f['env'], one['voiced'], gap))
            for _, a, b in vowels_of(one):
                hills[who].append(relief(f['env'][a + 4:b - 4]).mean())
        for p in one['phones']:
            if p.get('burst') is not None:
                j = round(p['burst'] / HOP)
                if 3 < j < count - 3:
                    steps.append(burst_step(one['noise'], j) + burst_step(frames['noise'], j))
        turns.append(late(one['voiced'] > 0.5, frames['voiced'] > 0.5))
        bands.append(np.mean(10 ** (frames['noise'] / 10), 0) / np.mean(10 ** (one['noise'] / 10), 0))
        if sounds is not None:
            sounds[one['name']] = {'hers': x, 'net': y, 'net, one manner': z}
    print(f'kept back: {len(sheets)} sentences')
    print('  distance, dB: whole %.2f, worst twentieth %.2f; one manner %.2f' %
          (np.mean(rows['lsd']), np.mean(rows['worst']), np.mean(rows['flat'])))
    for k in SHOWN:
        print(f'    {k:7} {np.mean(rows[k]):.2f} apart, {np.mean(lean[k]):+.2f} leaning')
    print('  voicing wrong in %.1f %% of frames' % (100 * np.mean(rows['voicing'])))
    t = np.concatenate(turns)
    print(f'  the voice starts or stops ({len(t)}): on the very frame {np.mean(t == 0):.0%},'
          f' within one {np.mean(t <= 1):.0%}, within three {np.mean(t <= 3):.0%}')
    for gap in (1, 5, 20):
        h, n = np.concatenate(move['hers', gap]), np.concatenate(move['net', gap])
        print(f'  envelope moves in {gap * 5} ms: hers {h.mean():.2f} dB, net {n.mean():.2f} ({n.mean() / h.mean():.0%});'
              f' the fastest fiftieth {np.quantile(h, .98):.2f}, {np.quantile(n, .98):.2f}')
    print('  hills and valleys in vowels: hers %.2f dB, net %.2f' % (np.mean(hills['hers']), np.mean(hills['net'])))
    s = np.array(steps)
    print(f'  bursts ({len(s)}): leap hers {np.median(s[:, 0]):.1f} dB, net {np.median(s[:, 2]):.1f};'
          f' loudness net less hers {np.median(s[:, 3] - s[:, 1]):+.1f};'
          f' net leaps under 6 dB: {np.mean(s[:, 2] < 6):.0%}, hers {np.mean(s[:, 0] < 6):.0%}')
    print('  noise bands, net over hers, dB', (10 * np.log10(np.mean(bands, 0)))[:18].round(1))


def syllable(before, vowel, after, long=0.8):
    rest = dict(ph='PAU', stress=0, part='none')
    t, out = 0.0, []
    for ph, part, lasts in (('PAU', 'none', 0.2), (before, 'onset', 0.08), (vowel, 'nucleus', long),
                            (after, 'coda', 0.08), ('PAU', 'none', 0.2)):
        out.append(dict(rest, ph=ph, part=part, stress=int(ph != 'PAU'), t0=t, t1=t + lasts))
        t += lasts
    return out


BESIDE = ['P T', 'B D', 'S Z', 'M N', 'L L', 'K G', 'F V', 'D S']


def gap(a, b):
    """Two envelopes' distance in dB, with their loudness taken away."""
    d = a[:HEARD] - b[:HEARD]
    return float(np.sqrt(np.mean((d - d.mean()) ** 2)))


def one_person(singer, sheets):
    held = {}
    for v in VOWELS:
        for c in BESIDE:
            phones = singer.timed(syllable(*[c.split()[0], v, c.split()[1]]))
            frames = singer.frames(phones, np.full(272, TONE, 'f4'), moves=np.zeros((272, 6), 'f4'))
            held[v, c] = frames['env'][90:170].mean(0)
    same = [gap(held[v, a], held[v, b]) for v in VOWELS for i, a in enumerate(BESIDE) for b in BESIDE[:i]]
    other = [gap(held[v, c], held[w, c]) for c in BESIDE for i, v in enumerate(VOWELS) for w in VOWELS[:i]]
    print('one person, on held notes at %d Hz' % TONE)
    print('  the same vowel beside other consonants: %.2f dB apart, worst %.2f' % (np.mean(same), np.max(same)))
    print('  two different vowels: %.2f dB apart, nearest %.2f' % (np.mean(other), np.min(other)))
    print('  hills and valleys in held vowels: %.2f dB' % np.mean([relief(e[None]) for e in held.values()]))
    hers = {}
    for one in sheets:
        for p, a, b in vowels_of(one):
            if p['stress']:
                m = (a + b) // 2
                hers.setdefault(p['ph'], []).append(one['env'][m - 2:m + 3].mean(0))
    speech = [gap(a, b) for x in hers.values() for i, a in enumerate(x) for b in x[:i]]
    print('  her own stressed vowels in speech, same name: %.2f dB apart, nineteen in twenty under %.2f' %
          (np.mean(speech), np.quantile(speech, .95)))
    phones = singer.timed(syllable('M', 'AA', 'N'))
    tones = {}
    for hz in np.array((130.8, 165, 196, 220, 261.6, 330, 392, 440, 523.3)) * TONE / 220:
        tones[hz] = singer.frames(phones, np.full(272, hz, 'f4'), moves=np.zeros((272, 6), 'f4'))['env'][90:170].mean(0)
    print('  AA over two octaves, against that, dB:',
          {round(float(k)): round(gap(t, tones[TONE]), 2) for k, t in tones.items()})
    long = singer.timed(syllable('M', 'AA', 'N', 3.0))
    f = singer.frames(long, np.full(712, TONE, 'f4'), moves=np.zeros((712, 6), 'f4'))['env'][160:540]
    print('  drift over a 3 s note with the movements off: %.3f dB' % np.abs(f - f[0]).max())


# Eight held notes of four women in VocalSet (straight, a and i, about 260 Hz), through the vocoder's analysis: how far
# the envelope goes in so many frames, dB. A held vowel should move about so much.
SINGERS = {1: 0.37, 5: 0.76, 20: 1.45, 60: 1.86}


def held_notes(singer):
    out = {g: [] for g in SINGERS}
    for v in VOWELS:
        plan = dict(phones=syllable('M', v, 'N', 4.0), f0=np.full(912, 260.0 * TONE / 220))
        env = singer.sing(plan)[0]['env'][100:800, :HEARD]
        for g in SINGERS:
            out[g].append(np.abs(env[g:] - env[:-g]).mean())
    print('a held vowel moves, dB:', {f'{g * 5} ms': (round(float(np.mean(x)), 2), 'singers', SINGERS[g])
                                      for g, x in out.items()})


def eight_bits(name):
    """How much is lost when each weight is one byte, with a scale for each row."""
    import torch
    plan = json.loads((where.HERE.parent / 'phrases' / 'row.plan.json').read_text())
    full, small = Singer(name), Singer(name)
    with torch.no_grad():
        for p in small.net.parameters():
            if p.dim() > 1:
                step = p.abs().flatten(1).amax(1).clamp(min=1e-9) / 127
                step = step.view(-1, *[1] * (p.dim() - 1))
                p.copy_((p / step).round() * step)
    a, b = full.sing(plan)[0], small.sing(plan)[0]
    count = sum(p.numel() for p in full.net.parameters())
    print(f"in 8 bits: {count / 1e6:.2f} MB; the envelope is {np.abs(a['env'] - b['env']).mean():.2f} dB off,"
          f" the noise {np.abs(a['noise'] - b['noise'])[:, :16].mean():.2f},"
          f" voicing in {np.mean(a['voiced'] != b['voiced']):.2%} of frames")


def joins(singer):
    """The worst moments of the sung lines against the worst of her speech: where the voice goes on, in 25 ms."""
    speech = np.concatenate([moving(s['env'], s['voiced'], 5) for s in SPEECH])
    print('sung lines: how far the envelope goes in 25 ms, dB (half, 98 and 99.8 of 100)')
    show = lambda x: np.quantile(x, (.5, .98, .998)).round(2)
    print('   her speech ', show(speech))
    for path in sorted((where.HERE.parent / 'phrases').glob('*.plan.json')):
        frames, _ = singer.sing(lower(json.loads(path.read_text()), where.ME['down']))
        print(f"   {path.name.split('.')[0]:10} ", show(moving(frames['env'], frames['voiced'], 5)))


def lost_stops(sheets, sounds):
    """Stops that open a syllable in the kept-back sentences: how many the stops test finds lost, hers and the net's."""
    import subprocess

    from vocoder import write_wav
    out = where.MADE / 'held'
    out.mkdir(exist_ok=True)
    print('stops lost in the kept-back sentences (tools/sing/tests/stops.mjs)')
    for who in ('hers', 'net', 'net, one manner'):
        rows = []
        for one in sheets:
            wav, plan = out / f"{one['name']}.wav", out / f"{one['name']}.json"
            x = sounds[one['name']][who]
            write_wav(wav, x / np.abs(x).max() * 0.9)
            plan.write_text(json.dumps(dict(phones=one['phones'])))
            got = subprocess.run(['node', where.HERE.parent / 'tests' / 'stops.mjs', wav, plan, '--json'],
                                 stdin=subprocess.DEVNULL, capture_output=True, text=True).stdout
            rows += json.loads(got)['stops']
        by = {ph: [bool(r['lost']) for r in rows if r['ph'] == ph] for ph in 'PTKBDG'}
        middle = [round(float(np.median([r[k] for r in rows])), 1) for k in ('closed', 'burst', 'loud')]
        print(f'   {who:16} {sum(map(sum, by.values()))} of {len(rows)}:',
              ', '.join(f'{ph} {sum(x)}/{len(x)}' for ph, x in by.items()),
              '; closed %.0f ms, burst %.1f dB, %.1f dB against the vowel (medians)' % tuple(middle))


def recognised(sounds):
    """Which of the kept-back sentences was that? The recogniser of pocketsphinx, choosing among them all."""
    import re

    import scipy.signal
    from pocketsphinx import Decoder
    text = dict(re.findall(r'\( (\S+) "(.*)" \)', (where.CORPUS / 'etc' / 'txt.done.data').read_text()))
    ear = Decoder(samprate=16000, loglevel='FATAL', lm=None)
    says = {n: re.sub(r"[^a-z' ]", '', text[n].lower().replace('-', ' ')).split() for n in sounds}
    says = {n: ' '.join(w) for n, w in says.items() if all(ear.lookup_word(x) for x in w)}
    ear.add_jsgf_string('g', '#JSGF V1.0; grammar g; public <s> = ' + ' | '.join(says.values()) + ';')
    ear.activate_search('g')
    free = Decoder(samprate=16000, loglevel='FATAL')
    print(f'recogniser, {len(says)} sentences: picked rightly; words wrong when nothing is suggested')
    for who in ('hers', 'net', 'net, one manner'):
        right, wrong, words = 0, 0, 0
        for n in says:
            x = scipy.signal.resample_poly(sounds[n][who], 1, 3)
            raw = (np.pad(x / np.abs(x).max() * 0.8, 3200) * 32767).astype('<i2').tobytes()
            heard = []
            for e in (ear, free):
                e.start_utt()
                e.process_raw(raw, full_utt=True)
                e.end_utt()
                heard.append(e.hyp().hypstr if e.hyp() else '')
            right += heard[0] == says[n]
            wrong += far(says[n].split(), heard[1].split())
            words += len(says[n].split())
        print(f'   {who:16} {right} of {len(says)}; {wrong / words:.0%}')


def far(a, b):
    """The fewest words to change, add or take away."""
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        before, row[0] = row[0], i
        for j, y in enumerate(b, 1):
            before, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, before + (x != y))
    return row[-1]


if __name__ == '__main__':
    weights = sys.argv[1] if len(sys.argv) > 1 else 'second.pt'
    singer = Singer(weights)
    SPEECH = [s for s in data.load().values() if s['held']]
    sounds = {}
    kept_back(singer, SPEECH, sounds)
    one_person(singer, SPEECH)
    held_notes(singer)
    joins(singer)
    lost_stops(SPEECH, sounds)
    eight_bits(weights)
    recognised(sounds)
