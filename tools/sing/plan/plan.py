"""Words and notes to a plan: which phone sounds when, and the pitch.

A vowel begins on its beat. The consonants before it take their time from the note before, whose own closing
consonants finish just before them. When that is too much, all of them are squeezed alike, each down to the least
it can be and still be heard, and the vowel gives way last."""
import json
from pathlib import Path

from . import words
from .life import CONSONANT, Chance, off_the_beat
from .pitch import HOP, curve

LENGTHS = json.loads((Path(__file__).parent / 'lengths.json').read_text())
GLIDES = {'AY': 0.13, 'AW': 0.13, 'OY': 0.13, 'EY': 0.11, 'OW': 0.11}   # s: a diphthong's second half
SHARE = 0.45         # a vowel keeps this much of its note while its consonants can still be squeezed
VOWEL = 0.045        # s: and never less than this
STOP = 0.040         # s: the silence between two of the same vowel, so that the second is a new note
GAP = 0.030          # s: notes further apart than this have a rest between them
BREATH, INHALE = 0.20, 0.45     # s: a rest this long has a breath in it, which takes no longer than this
LEAD, TAIL = 0.10, 0.20                                                 # s: the silence round it all


def midi(note):
    """69, 69.5 or 'A4', 'C#4', 'Bb3'."""
    if not isinstance(note, str):
        return note
    step = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}[note[0].upper()]
    rest = note[1:]
    while rest[0] in '#b':
        step += 1 if rest[0] == '#' else -1
        rest = rest[1:]
    return 12 * (int(rest) + 1) + step


def syllables(notes, sung):
    """One of each syllable sung: its phones, the notes it is held over, its first and last moments."""
    out = []
    for i, (note, s) in enumerate(zip(notes, sung)):
        if s['kind'] == 'carry' and out and out[-1]['end'] > note['start'] - GAP:
            out[-1]['notes'].append(i)
            out[-1]['end'] = note['start'] + note['dur']
            # the app gives a held word's last consonants to its last note
            out[-1]['coda'] += [p for p in s['phones'] if p[2] == 'coda']
        elif s['kind'] != 'breath':
            nuclei = [k for k, p in enumerate(s['phones']) if p[2] == 'nucleus']
            if not nuclei:
                raise ValueError(f"note {i}: no vowel in {s['word']!r}")
            out.append({'word': s['word'], 'notes': [i], 'start': note['start'], 'end': note['start'] + note['dur'],
                        'onset': s['phones'][:nuclei[0]], 'core': s['phones'][nuclei[0]:nuclei[-1] + 1],
                        'coda': s['phones'][nuclei[-1] + 1:]})
    return out


def lengths(cluster, part):
    """[(phone, full, least)] of a run of consonants."""
    out = []
    for ph, stress, _ in cluster:
        n = LENGTHS[ph][part]
        out.append([ph, stress, part, n['full'], n['least']])
    return out


def fit(run, room):
    """The run's lengths, squeezed alike into `room`; whether even the least were too much."""
    full, least = sum(r[3] for r in run), sum(r[4] for r in run)
    if full <= room:
        return [r[3] for r in run], False
    if least <= room:
        w = (room - least) / (full - least)
        return [r[4] + w * (r[3] - r[4]) for r in run], False
    return [r[4] * room / least for r in run], True


def closing(cluster, rest):
    """The lengths of a syllable's last consonants. Before a rest the very last is drawn out."""
    out = lengths(cluster, 'coda')
    if out and rest:
        ends = LENGTHS[out[-1][0]]['last']
        out[-1][3:] = max(ends['full'], out[-1][3]), out[-1][4]
    return out


def between(this, after):
    """The consonants from one syllable's vowel to the next one's: (closing, opening)."""
    coda, onset = closing(this['coda'], after is None), lengths(after['onset'], 'onset') if after else []
    if after and coda and onset and coda[-1][0] == onset[0][0]:
        # one closing of the mouth serves both: "that time", "bus stop"
        coda.pop()
        onset[0][3] *= 1.3
    if after and not coda and not onset and this['core'][-1][0] == after['core'][0][0]:
        onset = [['PAU', 0, 'none', STOP, STOP]]
    return coda, onset


def core(syllable, start, end):
    """The vowels of a syllable, end to end. Two in one note share it, the stressed one twice as much; a consonant
    between them takes its own length."""
    phones = syllable['core']
    solid = [LENGTHS[p[0]]['onset']['least'] if p[2] != 'nucleus' else 0 for p in phones]
    weigh = [0 if p[2] != 'nucleus' else 2 if p[1] else 1 for p in phones]
    left = max(end - start - sum(solid), 0.5 * (end - start))
    squeeze = min(1, (end - start - left) / sum(solid)) if sum(solid) else 1
    out, t = [], start
    for (ph, stress, part), s, w in zip(phones, solid, weigh):
        long = s * squeeze + left * w / sum(weigh)
        out.append([ph, stress, part, t, t + long])
        t += long
    out[-1][4] = end
    return out


def plan(notes, vibrato=None, life=True):
    """notes: [{midi or name, start, dur (s), text, vibrato (optional)}]. The plan, as in docs/SINGER.md.

    life: a singer's small departures (life.py). Without it every note is exact."""
    written = notes = [{**n, 'midi': midi(n['midi'])} for n in notes]
    chance = Chance(' '.join(f"{n['text']} {n['midi']}" for n in notes)) if life else None
    if life:
        notes = off_the_beat(notes, chance)
    sung = words.sing([n['text'] for n in notes])
    parts = syllables(notes, sung)
    first = fit(lengths(parts[0]['onset'], 'onset'), 1e9)[0]
    shift = LEAD + sum(first) - parts[0]['start']
    phones, crowded, marks, waves, breaths = [], [], [], [], []
    now = 0.0

    def put(ph, stress, end, note, word, part):
        nonlocal now
        phones.append({'ph': ph, 'stress': stress, 't0': round(now, 5), 't1': round(end, 5), 'note': note,
                       'word': word, 'part': part})
        now = end

    def run(items, longs, s):
        for (ph, stress, part, *_), long in zip(items, longs):
            put(ph, stress, now + long, s['notes'][0], s['word'] if ph != 'PAU' else '', part)

    put('PAU', 0, LEAD, -1, '', 'none')
    run(lengths(parts[0]['onset'], 'onset'), first, parts[0])
    for s, after in zip(parts, [*parts[1:], None]):
        start = s['start'] + shift
        rest = after is None or after['start'] - s['end'] > GAP
        coda, onset = between(s, None if rest else after)
        if life:
            for r in coda + onset:
                r[3] = max(r[4], r[3] * (1 + CONSONANT * chance.normal()))
        until = (s['end'] if rest else after['start']) + shift
        whole = until - start
        least = VOWEL * sum(p[2] == 'nucleus' for p in s['core'])
        room = max(whole - max(SHARE * whole, least), min(sum(r[4] for r in coda + onset), whole - least))
        longs, over = fit(coda + onset, max(room, 0.3 * whole))
        if over:
            crowded.append(s['notes'][0])
        for ph, stress, part, _, t1 in core(s, now, until - sum(longs)):
            put(ph, stress, t1, s['notes'][0], s['word'], part)
        run(coda, longs[:len(coda)], s)
        hold = until - sum(longs)
        if not rest:
            run(onset, longs[len(coda):], after)
            now = until
        elif after:
            opening = lengths(after['onset'], 'onset')
            pause = after['start'] - s['end']
            longs, over = fit(opening, max(pause - 0.02, 0.5 * pause))
            if over:
                crowded.append(after['notes'][0])
            until = after['start'] + shift
            middle = (now + until - sum(longs)) / 2
            silence = until - sum(longs) - now
            if silence > BREATH:
                breaths.append([round(now + max(0.02, silence - INHALE), 5), round(now + silence, 5)])
            put('PAU', 0, until - sum(longs), -1, '', 'none')
            run(opening, longs, after)
            now = until
        else:
            put('PAU', 0, now + TAIL, -1, '', 'none')
        # the pitch: by the beat, except under a vowel that goes on
        if not marks:
            marks.append((0, notes[s['notes'][0]]['midi'], 'at'))
        marks += [(notes[i]['start'] + shift, notes[i]['midi'], 'about') for i in s['notes'][1:]]
        if after:
            to = notes[after['notes'][0]]['midi']
            marks.append((middle, to, 'at') if rest else (after['start'] + shift, to, 'by'))
        for i in s['notes']:
            asked = notes[i].get('vibrato', vibrato)
            if asked:
                begin = notes[i]['start'] + shift
                waves.append((begin, min(begin + notes[i]['dur'], hold), asked))
    for p in phones:
        if p['ph'] in GLIDES:
            long = p['t1'] - p['t0']
            p['glide'] = round(p['t1'] - min(GLIDES[p['ph']], 0.5 * long), 5)
    count = int(round(now / HOP)) + 1
    return {'hop': HOP, 'phones': phones, 'f0': [round(float(f), 3) for f in curve(count, marks, waves, chance)],
            'beats': [round(n['start'] + shift, 5) for n, s in zip(written, sung) if s['kind'] != 'breath'],
            'breaths': breaths,
            'notes': [n['midi'] for n in notes], 'crowded': crowded,
            'guessed': sorted({s['word'] for s in sung if s['source'] == 'R'})}
