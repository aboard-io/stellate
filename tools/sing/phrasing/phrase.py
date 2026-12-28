"""How a singer would phrase a plan.   from phrasing import phrase

    phrase(plan, strength=0.8, style='folk', seed=0) -> a new plan

A pure function: the plan given is left as it was, and the same plan, strength, style and seed make the same song.
strength 0 is the plan as it stands (it only gains level curves that say nothing), 1 is a singer who gives all.
Sizes are drawn from `habits.json`, which is measured from real singers (docs/SINGER.md, "How singers phrase").

What comes back is a plan as docs/SINGER.md has it, with three things more, for the voice to follow:

    loud      dB for each frame of f0: how much harder or softer than usual the voice sings
    airy      dB for each frame: how much more breath there is in the voice
    intakes   dB for each of `breaths`: how loud it is, against the voice's ordinary loudness

and `phrased`, which says what was asked. Beats stay the written ones."""
import copy
import json
import math
from pathlib import Path

import numpy as np

from plan.life import DEPTH, GROWS, RATE, SLOWLY, WANDER, Chance
from plan.pitch import HOP, hertz

HABITS = json.loads((Path(__file__).parent / 'habits.json').read_text())
STYLES = ('song', 'folk', 'patter', 'popular')
AT = (0.1, 0.25, 0.5, 0.75, 0.9)
LONG = (0.2, 0.35, 0.6, 1.0, 1.6)            # s: as in pool.py
REST = 0.15                                  # s: a silence as long as this ends a phrase
LITTLE = set('a an the of to in on at by for from with and or but as is am are was were be been it its his her my '
             'your our their he she we they you i me him them us that this than so if do did has have had not no '
             'can will shall may would should could through over under into upon'.split())
VOICED = set('B D G V Z DH ZH JH'.split())
HUMS, HUM = {'M', 'N', 'NG'}, 5.0            # dB: an M between vowels is 8 under them in song, and 1 over in our voice
BITE = {**dict.fromkeys(('P', 'T', 'K', 'B', 'D', 'G', 'CH', 'JH', 'F', 'TH'), 5.0), 'S': 2.0, 'SH': 2.0, 'Z': 3.0,
        'V': 3.0}                            # dB: singers' consonants stand this much nearer their vowels than ours
WAITED = 0.05                                # s: `words.beat`: "stream" and "dream" come this late, "the" and "a" early
EARLY = (0.0, 0.005, 0.03, 0.06, 0.08)       # s: how long before its vowel a new note is reached (words.arrives)
SOFTEST, LOUDEST = -16.0, 9.0                # dB


class Dice:
    """Chances that belong to a note: the same note throws the same, whatever is thrown for the others. So the engine,
    which hears of a note at a time, throws what is thrown here (src/stellate88/SingerPhrase.cpp)."""
    KINDS = ('onset', 'coda', 'way', 'scoop', 'moves', 'pull', 'shake', 'end', 'shape', 'lands')

    def __init__(self, words):
        self.s = Chance(words).s

    def at(self, kind, note):
        h = (self.s ^ (self.KINDS.index(kind) + 1) * 0x9E3779B1 ^ note * 0x85EBCA77) & 0xffffffff
        for by, times in ((15, 0x2C1B3C6D), (12, 0x297A2D39)):
            h = (h ^ h >> by) * times & 0xffffffff
        out = Chance('')
        out.s = h ^ h >> 15
        return out


def draw(chance, at, low=0.0, high=1.0):
    """One of the sizes singers used: `at` holds their tenth, quarter, middle, three quarters and nine tenths."""
    u = low + (high - low) * chance.even()
    return float(np.interp(u, AT, at['at'] if isinstance(at, dict) else at))


# How much of the singers' levels is given to the voice. They were measured on whole singers, and the voice's own vowels
# and consonants have a good part of them already: with all of it she steps 3.7 dB from one syllable to the next where
# singers of the same song step 2.1, and each vowel falls 4 dB at its end where theirs fall 1.8.
LEVELS, SHAPED = 1.0, 1.0                # (the engine's. docs/SINGER.md, "Joins and held vowels", tried 0.4 and 0.35)


def smooth(w):
    return (1 - np.cos(np.pi * np.clip(w, 0, 1))) / 2


# ---- the plan as syllables

def syllables(plan):
    """[{onset, core, coda (phones), k (its first note), notes, beat, off, end, rest}]: end is where its last sound
    stops, rest the silence after it."""
    out, held = [], []
    phones = plan['phones']
    for i, p in enumerate(phones):
        if p['ph'] == 'PAU':
            long = p['t1'] - p['t0']
            if long < REST and 0 < i < len(phones) - 1:
                held.append(p)                       # the short stop between two of the same vowel
            elif out:
                out[-1]['rest'] = long
                out[-1]['end'] = p['t0']
            continue
        if not out or p['note'] != out[-1]['k']:
            out.append({'k': p['note'], 'onset': held, 'core': [], 'coda': [], 'rest': 0.0, 'end': p['t1']})
            held = []
        s = out[-1]
        s['end'] = p['t1']
        s['onset' if p['part'] == 'onset' and not s['core'] else 'coda' if p['part'] == 'coda' else 'core'].append(p)
    for i, s in enumerate(out):
        last = out[i + 1]['k'] if i + 1 < len(out) else len(plan['notes'])
        s['notes'] = list(range(s['k'], last))
        s['at'] = s['core'][0]['t0']
        s['word'] = s['core'][0]['word']
        s['stress'] = max(p['stress'] for p in s['core'])
        s['midi'] = float(np.mean([plan['notes'][n] for n in s['notes']]))
        s['little'] = s['word'].lower() in LITTLE
    for s, after in zip(out, [*out[1:], None]):
        # the note's own length: to the next vowel, or to the end of its sound
        s['long'] = after['at'] - s['at'] if after and not s['rest'] else s['end'] - s['at']
    return out


def ends_word(s, after):
    return after is None or s['word'] != after['word'] or after['core'][0]['stress'] > 0 and s['stress'] > 0


# ---- breath and time

def breathe(syl, plan, h, chance, strength):
    """Where a breath is taken that the plan has no rest for: after a long note at the end of a word, once enough has
    been sung; and before each note of plan['opens'], where a score has a phrase begin. The note gives up its end; the
    next vowel is hardly late."""
    opens = set(plan.get('opens', ()))
    middle = np.median([s['long'] for s in syl])
    since = syl[0]['at']
    for s, after in zip(syl, syl[1:]):
        if s['rest']:
            since = after['at']
            continue
        sung = after['at'] - since
        room = after['at'] - s['at']
        asked = after['k'] in opens
        if not ends_word(s, after) or not asked and (s['little'] or room < 0.6 or sung < 1.5):
            continue
        want = (sung / h['breaths']['apart']['at'][2]) * (room / max(middle, 0.2)) ** 0.7
        if after['little']:                      # "all | through the night" breaks the words: only if it must be
            want *= 0.4
        if asked or want > 1.9 - 0.9 * strength:
            gap = draw(chance, h['breaths']['gap'], 0.1, 0.5)
            s['breath'] = min(gap, 0.3 * room)
            since = after['at']


def times(syl, h, words, style, chance, strength):
    """How much later than planned each vowel begins, in seconds. Weight is given by length: a stressed, high or last
    note takes a little time, and the small notes after it give it back, so that the phrase comes home."""
    late = np.zeros(len(syl))
    begin = 0
    fast = words['fast']
    # in patter the words keep the lengths they have in speech: a stressed syllable has half as much again
    more = 0.5 * math.log(fast['long_when_stressed'] / fast['long_when_not'])
    patter = style == 'patter'
    for i, s in enumerate(syl):
        if not (s['rest'] or s.get('breath') or i == len(syl) - 1):
            continue
        some = syl[begin:i + 1]
        long = np.array([q['long'] for q in some])
        strong = [bool(q['stress'] and not q['little']) for q in some]
        lean = [(more if k else -more) * (q['long'] < 0.35) if patter else 0.05 if k else -0.03
                for k, q in zip(strong, some)]
        lean = np.array(lean) + [0.006 * (q['midi'] - np.mean([r['midi'] for r in some])) + 0.035 * chance.normal()
                                 for q in some]
        moved = np.cumsum(long * lean * strength)[:-1] if len(some) > 1 else np.zeros(0)
        # home again by the phrase's last note
        moved = moved - np.linspace(0, 1, len(some))[1:] * moved[-1] * (1.0 if patter else 0.7) if len(moved) else moved
        most = (0.07 if patter else 0.10) * strength + 0.02
        late[begin + 1:i + 1] += most * np.tanh(moved / max(most, 1e-6))
        # a long note is waited for: it comes late, and the small note before it early
        middle = np.median(long)
        for j in range(begin + 1, i + 1):
            if syl[j]['long'] > 1.7 * middle and syl[j - 1]['long'] < 0.7 * syl[j]['long']:
                late[j] += strength * WAITED * (1 + 0.3 * chance.normal())
                if syl[j - 1]['little'] and j - 1 > begin:
                    late[j - 1] -= strength * 0.7 * WAITED * (1 + 0.3 * chance.normal())
        if begin:                                    # after a breath the voice comes in a hair late, or early
            late[begin] += strength * 0.03 * chance.normal()
        begin = i + 1
    return np.clip(late, -0.12, 0.14)


def reads(syl, plan, h, chance, strength):
    """What else is known only from the whole song: how long each note is held, about (its consonants take a little of
    it); which long ones shake early; the shape of each one's level; and how much breath each phrase needs."""
    early, had = chance.even() < 0.5, {}
    for i, s in enumerate(syl):
        last = bool(s['rest'] or s.get('breath')) or i == len(syl) - 1
        starts = [plan['beats'][n] for n in s['notes']]
        s['holds'] = [b - a for a, b in zip(starts, [*starts[1:], s['at'] + s['long']])]
        s['holds'][-1] = max(0.55 * s['holds'][-1], s['holds'][-1] - 0.12) - s.get('breath', 0.0)
        s['holds'] = [round(x, 3) for x in s['holds']]       # a note of just a second is one, however it was added up
        s['held'] = sum(s['holds'])
        s['early'] = []
        for x in s['holds']:
            s['early'].append(early)
            early ^= x >= 1.0
        name = 'last' if last and s['held'] >= 0.6 else \
            'short' if s['held'] < 0.6 else 'middle' if s['held'] < 1.2 else 'long'
        shape = h['shape'].get(name) or h['shape']['short']
        u, kind = chance.even(), 0
        while kind < len(shape['kinds']) - 1 and u > shape['kinds'][kind]['share']:
            u -= shape['kinds'][kind]['share']
            kind += 1
        if name != 'short' and had.get(name) == kind:        # no two long notes running of one shape
            kind = (kind + 1) % len(shape['kinds'])
        had[name] = kind
        s['shape'] = shape['kinds'][kind]['at']
    for i, (s, after) in enumerate(zip(syl, syl[1:])):
        if not (s['rest'] or s.get('breath')):
            continue
        ahead = 0.0
        for q in syl[i + 1:]:
            ahead += q['long']
            if q['rest'] or q.get('breath'):
                break
        after['inhale'] = (
            draw(chance, h['breaths']['long'], 0.2, 0.9) * (1 + 0.25 * min(1, ahead / 6)),
            draw(chance, h['breaths']['before_the_note'], 0.1, 0.5),
            # 5 dB under what was measured: in the voice as it is, a breath as loud as a singer's stands out
            draw(chance, h['breaths']['loud'], 0.1, 0.8) + 2 * min(1, ahead / 5) - 5 - 6 * (1 - strength))


def lengths(syl, words, style, dice, strength):
    """Each consonant's length: towards what singers gave it, differing from one to the next, longer in a word that is
    leant on."""
    for i, s in enumerate(syl):
        lots = {'onset': dice.at('onset', s['k']), 'coda': dice.at('coda', s['k'])}
        for p in (*s['onset'], *s['coda']):
            long = p['t1'] - p['t0']
            if p['ph'] == 'PAU':
                p['want'] = long
                continue
            sung = words['consonants'].get(f"{p['ph']} {p['part']}")
            k = float(np.clip(sung['at'][2] / sung['planned'], 0.8, 1.7)) if sung else 1.0
            quick = words['fast']['consonants'].get(p['ph'])
            if style == 'patter' and quick and s['long'] < 0.35:
                # a stop cut short is another stop: "pack" becomes "cack"
                stop = p['ph'] in ('P', 'T', 'K', 'CH')
                k = 1.0 if stop and (s['stress'] or i == 0) else float(np.clip(quick['at'][2] / long, 0.8, 1.0))
            k = 1 + strength * (k - 1)
            if s['stress'] and not s['little'] and p['part'] == 'onset':
                k *= 1 + 0.15 * strength
            p['want'] = long * k * math.exp(0.18 * strength * lots[p['part']].normal())


def rebuild(plan, syl, late):
    """The phones, one after the other, with each vowel at its new time."""
    out, breaths = [], []
    lead = syl[0]['at'] - sum(p['t1'] - p['t0'] for p in syl[0]['onset'])
    at = [s['at'] + d for s, d in zip(syl, late)]
    # the whole song moves so that the first sound still begins after the same silence
    at = [t + lead + sum(p['want'] for p in syl[0]['onset']) - at[0] for t in at]
    shift = at[0] - syl[0]['at'] - late[0]
    now = 0.0

    def put(p, end):
        nonlocal now
        q = {k: v for k, v in p.items() if k not in ('want', 'glide')}
        out.append({**q, 't0': round(now, 5), 't1': round(end, 5)})
        if 'glide' in p:
            half = min(p['t1'] - p['glide'], 0.5 * (end - now))
            out[-1]['glide'] = round(end - half, 5)
        now = end

    silence = {'ph': 'PAU', 'stress': 0, 'note': -1, 'word': '', 'part': 'none'}
    put(silence, at[0] - sum(p['want'] for p in syl[0]['onset']))
    for p in syl[0]['onset']:
        put(p, now + p['want'])
    for i, s in enumerate(syl):
        after = syl[i + 1] if i + 1 < len(syl) else None
        coming = after['onset'] if after else []
        rest = s['rest'] or s.get('breath', 0.0)
        if after and rest:
            opening = sum(p['want'] for p in coming)
            if s['rest']:
                end = min(s['end'] + shift + late[i], at[i + 1] - opening - 0.12)
                if end < now + 0.05:
                    opening, end = opening * 0.6, at[i + 1] - opening * 0.6 - 0.05
            else:
                end = at[i + 1] - opening - rest
        elif after:
            opening = sum(p['want'] for p in coming)
            end = at[i + 1] - opening
        else:
            opening, end = 0, s['end'] + shift + late[i] + s.get('more', 0.0)
        closing = sum(p['want'] for p in s['coda'])
        old = s['core'][-1]['t1'] - s['core'][0]['t0']
        room = end - closing - now
        least = min(old, max(0.045 * len(s['core']), 0.62 * old if not s.get('breath') else 0.35 * old))
        squeeze = 1.0
        if room < least:                             # the vowel keeps most of what the plan gave it
            loose = closing + (opening if after and not rest else 0)
            squeeze = max(0.35, 1 - (least - room) / max(loose, 1e-6))
            if after and not rest:
                end = at[i + 1] - opening * squeeze
            room = max(end - closing * squeeze - now, 0.03 * len(s['core']))
        start = now
        for p in s['core']:
            put(p, start + room * (p['t1'] - s['core'][0]['t0']) / old)
        for p in s['coda']:
            put(p, now + p['want'] * squeeze)
        s['stops'] = now
        if after and rest:
            begin = at[i + 1] - opening
            put(silence, begin)
            breaths.append((i, s['stops'], begin))
        for p in coming:
            put(p, now + p['want'] * (opening / max(sum(q['want'] for q in coming), 1e-9) if rest else squeeze))
        if after:
            at[i + 1] = now                          # to the last rounding, where the vowel really begins
    put(silence, now + plan['phones'][-1]['t1'] - plan['phones'][-1]['t0'])
    return out, at, breaths, shift, now


# ---- pitch

def bins(size):
    return 0 if abs(size) < 2.5 else 1 if abs(size) < 4.5 else 2 if abs(size) < 7.5 else 3


def way_takes(h, size, chance, strength):
    """How long the voice takes from one note to the next. `habits` has a tenth to nine tenths, times 1.25; a half
    cosine needs 1.35 of that. Without strength it is the plan's own: 25 to 55 ms."""
    plain = 0.025 + 0.030 * min(1.0, abs(size) / 12)
    way = 1 if size > 0 else -1
    some = [s for s in h['slides'] if s['way'] == way and s['from'] <= max(abs(size), 0.7) < s['to']] or h['slides'][:1]
    # the quickest tenth and the slowest are as often the tracker's as the singer's
    sung = 1.35 * draw(chance, some[0]['long'], 0.15, 0.85)
    return plain + min(1.0, 1.2 * strength) * (max(sung, plain) - plain)


def bend(plan, phones, syl, at, h, dice, strength, count):
    """The pitch of the song, in semitones at each frame."""
    t = np.arange(count) * HOP
    notes = plan['notes']
    pitch = np.full(count, float(notes[syl[0]['k']]))
    now, free = notes[syl[0]['k']], 0.0
    for i, s in enumerate(syl):
        for n in s['notes']:
            to, chance = notes[n], dice.at('way', n)
            if n == s['k']:
                if i == 0:
                    continue
                joined = not (syl[i - 1]['rest'] or syl[i - 1].get('breath'))
                end = at[i]
                if not joined:
                    start = end = (syl[i - 1]['stops'] + s['first']) / 2
                else:
                    long = way_takes(h, to - now, chance, strength) if to != now else 0
                    hidden = at[i] - syl[i - 1]['core_ends']
                    if hidden > 0.02:
                        # singers are on the new note before its vowel: the way is made in the consonants
                        end -= min(draw(chance, EARLY), 0.7 * hidden) * strength
                    else:
                        end += 0.3 * long * strength
                    # most of it is hidden: a wide leap, slowly made, would take the note before from its pitch
                    start = max(end - long, min(syl[i - 1]['core_ends'], end) - 0.09)
            else:
                middle = plan['beats'][n] + (at[i] - s['at'])
                long = way_takes(h, to - now, chance, strength)
                start, end = middle - long / 2, middle + long / 2
            if to == now:
                continue
            start = max(start, free)
            w = np.clip((t - start) / max(end - start, 1e-9), 0, 1)
            w[t >= end - 1e-6] = 1
            pitch += (to - now) * smooth(w)
            now, free = to, end
    return pitch


def begins(pitch, syl, at, h, dice, strength):
    """A note that starts a phrase, if it is leant on, is sometimes reached from under."""
    for i, s in enumerate(syl):
        first = i == 0 or syl[i - 1]['rest'] or syl[i - 1].get('breath')
        if not first or not s['stress'] or s['long'] < 0.3 or not h['scoops']['under']:
            continue
        chance = dice.at('scoop', s['k'])
        if chance.even() < h['scoops']['share'] * strength:
            under = draw(chance, h['scoops']['under'], 0.1, 0.6) * (0.4 + 0.5 * strength)
            long = draw(chance, h['scoops']['long'], 0.4, 0.9)
            a = round(s['first'] / HOP)
            b = round((at[i] + long) / HOP)
            w = (np.arange(a, min(b, len(pitch))) * HOP - at[i]) / long
            pitch[a:b] -= under * (1 - smooth(w))


def moves(pitch, syl, at, h, dice, strength):
    """No note a singer sings stands still: it begins a little off its middle and leans up or down inside."""
    points, sizes = [0.0], [0.0]
    for i, s in enumerate(syl):
        long = s['core_ends'] - at[i]
        less = strength * (1.0 if s['held'] < 0.5 else 0.6 if s['held'] < 1 else 0.35)
        chance = dice.at('moves', s['k'])
        under, rises = (draw(chance, h['moves'][k], 0.12, 0.88) * less for k in ('under', 'rises'))
        settled = min(0.4 * long, 0.18)
        points += [at[i], at[i] + settled, s['core_ends'] - 0.2 * min(long, 0.5), s['core_ends']]
        sizes += [-under - 0.4 * rises, -0.3 * rises, 0.5 * rises, 0.4 * rises]
    t = np.arange(len(pitch)) * HOP
    out = np.interp(t, points, sizes)
    k = np.hanning(9)
    pitch += np.convolve(np.pad(out, 4, mode='edge'), k / k.sum(), 'valid')


def pulls(pitch, phones, words, dice, strength):
    """A consonant with voice in it pulls the pitch down for a moment."""
    t = np.arange(len(pitch)) * HOP
    usual, lots = {'L': -0.13, 'R': -0.11}, {}
    for p in phones:
        if p['part'] not in ('onset', 'coda'):
            continue
        got = words['dips'].get(p['ph'])
        deep = got['at'][2] if got else usual.get(p['ph'], -0.35 if p['ph'] in VOICED else 0)
        if not deep:
            continue
        mine = 2 * p['note'] + (p['part'] == 'coda')
        deep *= strength * max(0.3, 1 + 0.5 * lots.setdefault(mine, dice.at('pull', mine)).normal())
        middle, wide = (p['t0'] + p['t1']) / 2, (p['t1'] - p['t0']) / 2 + 0.015
        pitch += deep * smooth(1 - np.abs(t - middle) / wide)


def shake(pitch, plan, syl, at, h, dice, wanders, strength, slower=1.0, wider=1.0):
    """Vibrato: on some notes and not on others, later on a longer note, growing, quicker at the end, and gone a
    moment before the note is."""
    v = h['vibrato']
    ripple = np.zeros(len(pitch))
    for i, s in enumerate(syl):
        starts = [at[i], *(plan['beats'][n] + at[i] - s['at'] for n in s['notes'][1:])]
        for j, (a, b) in enumerate(zip(starts, [*starts[1:], s['core_ends']])):
            long, held, early = b - a, s['holds'][j], s['early'][j]
            k = max(0, sum(held >= x for x in LONG) - 1)
            share = next(q for q in v['share'][k::-1] if q is not None) if held >= LONG[0] else 0
            chance = dice.at('shake', s['notes'][j])
            u = chance.even()
            depth = draw(chance, v['depth'], 0.15, 0.85)
            rate = draw(chance, v['rate'], 0.3, 0.7) * slower
            # of two long notes one after the other, one shakes early and one late
            delay = draw(chance, v['begins'] if held >= 1.0 else v['begins_short'],
                         *((0.2, 0.5) if early else (0.6, 0.95)))
            stops = 0.3 * draw(chance, v['stops'], 0.2, 0.7)
            if u > share * min(1.0, 0.35 + 0.9 * strength):
                continue
            f = np.arange(round(a / HOP), min(round(b / HOP), len(pitch)))
            t = f * HOP - a
            delay = min(delay, 0.45 * held)
            swell = np.clip((t - delay) / 0.2, 0, 1) * np.clip((long - stops - t) / 0.08, 0, 1)
            along = np.clip(t / long, 0, 1)
            quicker = 0.08 * np.clip((along - 0.7) / 0.3, 0, 1) * (held > 0.8)
            wide = np.interp(along, (0.05, 0.25, 0.6, 0.85, 1), (0.55, 0.75, 1.0, 1.1, 1.0)) if held > 0.8 else GROWS[0]
            count = len(f)
            strays = (1 + quicker) * np.array(wanders.wander(count, HOP, 1.2 * RATE, SLOWLY))
            size = depth * wider * (0.25 + 0.75 * strength) * wide
            size = size * (1 + np.array(wanders.wander(count, HOP, 1.3 * DEPTH, SLOWLY)))
            # turns made since the note began: the time, and what it gains as it quickens
            made = t + 0.15 * long * quicker * np.clip((along - 0.7) / 0.3, 0, 1)
            turns = 2 * np.pi * (chance.even() + rate * (made + np.cumsum(strays) * HOP))
            pitch[f] += swell * size * np.sin(turns)
            # the loudness goes with it, not always in step
            much = draw(chance, v['ripple'] or HABITS['song']['vibrato']['ripple']) * min(1, depth / 0.4)
            ripple[f] += swell * much * strength * np.sin(turns + np.pi * (chance.even() - 0.5))
    return ripple


def lets_go(pitch, syl, h, dice, strength):
    """How the pitch leaves a phrase: patter drops off its last note as speech does, song does not."""
    for i, s in enumerate(syl):
        if s['rest'] or s.get('breath') or i == len(syl) - 1:
            chance = dice.at('end', s['k'])
            if h['ends']['drops'] and chance.even() < h['ends']['drops'] * strength:
                fall = -min(-1.0, h['ends']['pitch']['at'][1]) * (0.5 + 0.5 * chance.even())
                b = round(s['stops'] / HOP)
                a = max(round(s['core_ends'] / HOP) - 22, 0)
                if b > a:
                    pitch[a:b] -= fall * np.linspace(0, 1, b - a) ** 1.6
                    pitch[b:b + 10] -= fall * np.linspace(1, 0, len(pitch[b:b + 10]))


# ---- level

def effort(syl, h, words, style, chance, strength):
    """dB for each syllable: high, long and leant on is louder, a phrase falls away, and the same word sung again is
    not sung the same."""
    w = words['loud']
    all_long = np.median([s['long'] for s in syl])
    song = np.average([s['midi'] for s in syl], weights=[s['long'] for s in syl])
    begin, heard, out = 0, {}, np.zeros(len(syl))
    w_stress = words['fast']['stress_dB'] * (1.3 if style == 'patter' else 1.0)
    phrase, word = 0.8 * chance.normal(), 0.0
    for i, s in enumerate(syl):
        last = bool(s['rest'] or s.get('breath')) or i == len(syl) - 1
        end = next((j for j in range(i, len(syl)) if syl[j]['rest'] or syl[j].get('breath')), len(syl) - 1)
        along = (i - begin) / max(end - begin, 1)
        first_of_word = i == 0 or ends_word(syl[i - 1], s)
        if first_of_word:
            word = 0.35 * (h['loud'] or w)['left_over'] * chance.normal()
            name = s['word'].lower()
            before = heard.get(name)
            again = before['times'] if before and i - before['i'] < 12 else 0
            if before and again and before['midi'] - s['midi'] < 1.5:
                again = max(1, again)
            # each time over it is given a little less, and never the same as the last time
            word -= 1.0 * min(again, 3)
            if again and abs(word - before['word']) < 1.0:
                word = before['word'] + math.copysign(1.5, word - before['word'])
            heard[name] = {'times': again + 1, 'i': i, 'midi': s['midi'], 'word': word}
        # the voice itself is louder on a high note, by about half of what a singer is
        lv = (h['loud']['semitone'] if h['loud'] else w['semitone']) * 0.55 * (s['midi'] - song)
        lv += h['loud']['doubling'] * np.clip(np.log2(s['long'] / all_long), -1.5, 1.5)
        lv += h['loud']['slope'] * (along - 0.5) + h['loud']['last'] * last * 0.7
        lv += (0.55 if s['stress'] and not s['little'] else -0.55) * w_stress
        lv += phrase + word + 0.6 * chance.normal()
        out[i] = lv
        if last:
            begin, phrase = i + 1, 0.8 * chance.normal()
    return np.clip(out - np.median(out), -12, 6) * strength * LEVELS


def swell(syl, phones, at, each, h, style, dice, strength, count):
    """The level at each frame: every note has a shape of its own, and the notes run into one another."""
    t = np.arange(count) * HOP
    points, sizes = [0.0], [each[0]]
    along = np.linspace(0.05, 0.95, 10)
    for i, (s, lv) in enumerate(zip(syl, each)):
        long = s['core_ends'] - at[i]
        last = s['rest'] or s.get('breath') or i == len(syl) - 1
        chance = dice.at('shape', s['k'])
        # the ends of the measured shapes are its consonants, which the voice has already
        inside = np.clip(np.array(s['shape']), -10, 5)
        inside[0], inside[-1] = inside[1], min(inside[-2], 0)
        lean = 1 + 0.25 * chance.normal()
        for a, v in zip(along, inside):
            points.append(at[i] + a * long)
            sizes.append(lv + strength * SHAPED * lean * v)
        if last:
            fall = draw(chance, h['ends']['fall'], 0.5, 0.95)
            points += [max(s['stops'] - fall, points[-1] + 0.005), s['stops']]
            sizes += [sizes[-1], sizes[-1] - strength * (9 if not s['coda'] else 3)]
    order = np.argsort(points, kind='stable')
    out = np.interp(t, np.array(points)[order], np.array(sizes)[order])
    for p in phones:
        lift = -HUM if p['ph'] in HUMS and p['part'] == 'onset' and p['t0'] > syl[0]['core_ends'] else \
            0.5 * BITE.get(p['ph'], 0) * (style == 'patter')
        if lift:
            middle, wide = (p['t0'] + p['t1']) / 2, (p['t1'] - p['t0']) / 2
            out += strength * lift * np.clip((wide + 0.01 - np.abs(t - middle)) / 0.02, 0, 1)
    k = np.hanning(9)
    out = np.convolve(np.pad(out, 4, mode='edge'), k / k.sum(), 'valid')
    return out


def air(syl, at, loud, strength, count):
    """More breath in the voice as it lets go, in a soft note, and as a note begins."""
    t = np.arange(count) * HOP
    out = strength * 0.35 * np.clip(-loud, 0, 10)
    begin = at[0]
    for i, s in enumerate(syl):
        if s['rest'] or s.get('breath') or i == len(syl) - 1:
            here = (t >= begin) & (t <= s['stops'] + 0.021)
            sung = s['stops'] - begin
            out[here] += strength * (2 + 3 * min(1, sung / 6)) * np.exp(-(s['stops'] - t[here]) / 0.3)
            begin = at[i + 1] if i + 1 < len(syl) else begin
    return np.convolve(np.pad(out, 6, mode='edge'), np.hanning(13) / np.hanning(13).sum(), 'valid')


def intake(gaps, syl):
    """The breaths: [start, end], and how loud each is. One before a long phrase is longer and louder."""
    out, loud = [], []
    for i, a, b in gaps:
        if b - a < 0.16:
            continue
        long, wait, level = syl[i + 1]['inhale']
        room = b - a - 0.05
        long = min(long, 0.9 * room)
        wait = min(wait, room - long)
        out.append([round(float(b - wait - long), 5), round(float(b - wait), 5)])
        loud.append(round(level, 1))
    return out, loud


# ---- all of it

# Tried on her, and off unless asked for by name (docs/SINGER.md, "A long note's life"): phrase(..., more={'slower', 'arches', 'lands'})
SLOWER, WIDER = 0.89, 1.5                    # her vibrato is 6.5 Hz and 0.37 of a semitone; singers' 5.7, folk's 0.58
ARCH, BRIGHTER = 2.5, 1.0                    # dB: how far a long note swells; and how much brighter for each dB louder


def arches(syl, at, strength, count):
    """(count,) dB. A long note grows and goes. Early in a phrase it is still growing when it ends, late in one it is
    mostly dying away, and the longer it is the further it goes."""
    out, begin = np.zeros(count), 0
    for i, s in enumerate(syl):
        end = next((j for j in range(i, len(syl)) if syl[j]['rest'] or syl[j].get('breath')), len(syl) - 1)
        if i == 0 or syl[i - 1]['rest'] or syl[i - 1].get('breath'):
            begin = i
        long = s['core_ends'] - at[i]
        if long > 0.4:
            peak = 0.75 - 0.4 * (i - begin) / max(end - begin, 1)
            f = np.arange(round(at[i] / HOP), min(round(s['core_ends'] / HOP), count))
            x = np.clip((f * HOP - at[i]) / long, 0, 1)
            up = np.where(x < peak, smooth(x / peak), smooth((1 - x) / (1 - peak)))
            out[f] = strength * ARCH * min(1.5, long / 0.8) * (up - 0.6)
    k = np.hanning(17)
    return np.convolve(np.pad(out, 8, mode='edge'), k / k.sum(), 'valid')


def lands(pitch, syl, at, dice, strength):
    """No two notes running are reached alike: one from over, one from under, one nearly straight, each in its own
    time. On three notes of one pitch singers differ by 0.5 of a semitone as they arrive, and ours by 0.2."""
    was = []
    for i, s in enumerate(syl):
        if s['long'] < 0.3:
            continue
        chance = dice.at('lands', s['k'])
        left = [w for w in (-1, 0, 1) if w not in was]                      # all three before one comes again
        way = left[int(chance.even() * len(left)) % len(left)]
        was = [*was, way][-2:]
        size = strength * (0.9 * way + 0.25 * chance.normal())
        before, after = 0.05 + 0.04 * chance.even(), 0.06 + 0.12 * chance.even()
        t = np.arange(len(pitch)) * HOP - at[i]
        pitch += size * smooth(1 + t / before) * smooth(1 - t / after)


def phrase(plan, strength=0.8, style='folk', seed=0, more=()):
    """The plan as a singer would give it. See the top of this file."""
    if style not in STYLES:
        raise ValueError(f'{style}: the styles are {", ".join(STYLES)}')
    strength = float(np.clip(strength, 0, 1))
    plan = copy.deepcopy(plan)
    count = len(plan['f0'])
    asked = {'strength': strength, 'style': style, 'seed': seed}
    if not strength:
        return {**plan, 'loud': [0.0] * count, 'airy': [0.0] * count, 'intakes': [-30.0] * len(plan['breaths']),
                'phrased': asked}
    h, words = HABITS[style], HABITS['words']
    syl = syllables(plan)
    # a chance for each kind of thing, so that one more breath does not change every level after it
    name = ' '.join(f"{s['word']} {s['midi']}" for s in syl) + f' {style} {seed} '
    lot = {k: Chance(name + k) for k in ('breath', 'time', 'level', 'reads', 'wander')}
    dice = Dice(name)
    breathe(syl, plan, h, lot['breath'], strength)
    late = times(syl, h, words, style, lot['time'], strength)
    reads(syl, plan, h, lot['reads'], strength)
    lengths(syl, words, style, dice, strength)
    phones, at, gaps, shift, end = rebuild(plan, syl, late)
    for s in syl:
        mine = [p for p in phones if p['note'] == s['k']]
        s['first'] = mine[0]['t0']
        s['core_ends'] = [p for p in mine if p['part'] == 'nucleus'][-1]['t1']
    count = int(round(end / HOP)) + 1
    pitch = bend(plan, phones, syl, at, h, dice, strength, count)
    begins(pitch, syl, at, h, dice, strength)
    moves(pitch, syl, at, h, dice, strength)
    pulls(pitch, phones, words, dice, strength)
    still = pitch.copy()
    if 'lands' in more:
        lands(pitch, syl, at, dice, strength)
    ripple = shake(pitch, plan, syl, at, h, dice, lot['wander'], strength,
                   *((SLOWER, WIDER) if 'slower' in more else (1.0, 1.0)))
    swing = pitch - still
    lets_go(pitch, syl, h, dice, strength)
    for cents, forgets in WANDER:
        pitch += np.array(lot['wander'].wander(count, HOP, cents, forgets)) / 100
    each = effort(syl, h, words, style, lot['level'], strength)
    loud = np.clip(swell(syl, phones, at, each, h, style, dice, strength, count) + ripple, SOFTEST, LOUDEST)
    breaths, intakes = intake(gaps, syl)
    extra = {}
    if 'arches' in more:
        arch = arches(syl, at, strength, count)
        loud = loud + arch
        extra['shade'] = [round(float(v), 2) for v in BRIGHTER * arch]
    return {**plan, **extra, 'phones': phones, 'f0': [round(float(f), 3) for f in hertz(pitch)],
            'beats': [round(b + shift, 5) for b in plan['beats']], 'breaths': breaths,
            'loud': [round(float(v), 2) for v in loud],
            'airy': [round(float(v), 2) for v in air(syl, at, loud, strength, count)],
            'intakes': intakes, 'swing': [round(float(v), 4) for v in swing], 'phrased': asked}
