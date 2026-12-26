"""What `words.py` found, pooled: consonants, the beat, stress, breath and the same words sung again.

All takes are one song, "Row, row, row your boat", by twenty singers: the same words on the same notes, so what is
left when the song is taken away is the singers' own."""
from collections import defaultdict

import numpy as np

HOP = 0.005
AT = (0.1, 0.25, 0.5, 0.75, 0.9)
FOLLOWED = 0.09           # s: a take whose vowels stray further than this from an even beat was not followed
FEW = 15
TUNE = [60, 60, 60, 62, 64, 64, 62, 64, 65, 67, 72, 72, 72, 67, 67, 67, 64, 64, 64, 60, 60, 60, 67, 65, 64, 62, 60]
BEATS = [3, 3, 2, 1, 3, 2, 1, 2, 1, 6, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1, 2, 1, 6]
MERRILY = [(10, 11, 12), (13, 14, 15), (16, 17, 18), (19, 20, 21)]
WEAK = {3: 'your', 8: 'the', 23: 'is', 24: 'but', 25: 'a'}


def spread(values, digits=3, few=FEW):
    v = np.asarray([x for x in values if x is not None and np.isfinite(x)], float)
    return {'at': [round(float(q), digits) for q in np.quantile(v, AT)], 'n': len(v)} if len(v) >= few else None


def middle(take, p, key):
    a, b = int(p['a'] / HOP) + 2, max(int(p['b'] / HOP) - 1, int(p['a'] / HOP) + 3)
    return float(np.median(take[key][a:b]))


def sung(take):
    """One row a note: when its vowel began, how loud, how high, and the silence after it."""
    vowels = [i for i, p in enumerate(take['phones']) if p.get('part') == 'nucleus']
    out = []
    for i in vowels:
        p = take['phones'][i]
        after = next((q for q in take['phones'][i + 1:] if q['ph'] == 'PAU' or q.get('part') == 'nucleus'), None)
        out.append({'at': p['a'], 'long': p['b'] - p['a'], 'loud': middle(take, p, 'loud'),
                    'pitch': middle(take, p, 'pitch'),
                    'rest': after['b'] - after['a'] if after and after['ph'] == 'PAU' else 0.0, 'ph': p['ph']})
    return out


def consonants(takes):
    long, planned, shut, late = (defaultdict(list) for _ in range(4))
    for t in takes:
        for q, p in zip([None, *t['phones']], t['phones']):
            if p['ph'] == 'PAU' or p['part'] == 'nucleus':
                continue
            k = f"{p['ph']} {p['part']}"
            long[k].append(p['b'] - p['a'])
            planned[k].append(p['planned'])
            if p.get('stop'):
                shut[k].append(p['stop'][0] or None)
                late[k].append(p['stop'][1])
    out = {}
    for k in sorted(long):
        s = spread(long[k])
        if s:
            out[k] = {**s, 'planned': round(float(np.median(planned[k])), 3)}
            for name, table in (('shut', shut), ('burst_to_voice', late)):
                got = spread(table[k])
                if got:
                    out[k][name] = got
    return out


def beat(takes):
    """How far each vowel is from an even beat fitted to the whole take, in ms, note by note; and what is left of one
    singer when that is taken away."""
    off = np.array([t['off'] for t in takes]) * 1000
    each = np.median(off, 0)
    left = off - each
    by = defaultdict(list)
    for t in takes:
        phones = t['phones']
        for i, p in enumerate(phones):
            if p.get('part') == 'nucleus' and p['note'] is not None:
                before = phones[i - 1]['ph'] if i else 'PAU'
                kind = 'stop' if before in 'P T K B D G CH JH'.split() else \
                    'hiss' if before in 'S SH F TH Z'.split() else \
                    'voiced' if before != 'PAU' else 'none'
                by[kind].append(t['off'][p['note']] * 1000)
    return {'each_note': [round(float(v)) for v in each], 'left': spread(np.abs(left).ravel(), 0), 'n': off.size,
            'left_from_note_to_note': round(float(np.median(np.abs(np.diff(left, axis=1)))), 1),
            'after': {k: spread(v, 0) for k, v in by.items()}}


def louder(rows):
    """dB: fitted to pitch, length and place, with the vowel's own loudness taken out by a term for each vowel."""
    names = sorted({r['ph'] for s in rows for r in s})
    x, y = [], []
    for s in rows:
        mean = np.mean([r['loud'] for r in s])
        for i, r in enumerate(s):
            x.append([TUNE[i] - 65, np.log2(BEATS[i] / 1.5), i in (11, 12, 14, 15, 17, 18, 20, 21), i in WEAK,
                      i / 26 - .5,
                      *[r['ph'] == n for n in names]])
            y.append(r['loud'] - mean)
    x, y = np.array(x, float), np.array(y)
    c = np.linalg.lstsq(np.vstack([x, 0.3 * np.eye(x.shape[1])]), np.r_[y, np.zeros(x.shape[1])], rcond=None)[0]
    return {**{k: round(float(v), 2) for k, v in zip(('semitone', 'doubling', 'unstressed', 'little_word', 'slope'),
                                                    c)},
            'left_over': round(float(np.std(y - x @ c)), 1), 'n': len(y)}


def merrily(rows):
    """Four times the same word, on C G E C going down: what a singer changes."""
    level = np.array([[np.mean([s[i]['loud'] for i in w]) for w in MERRILY] for s in rows])
    inside = np.array([[[s[i]['loud'] for i in w] for w in MERRILY] for s in rows])
    start = np.array([[[s[i]['at'] for i in w] + [s[w[2] + 1]['at']] for w in MERRILY] for s in rows])
    parts = np.diff(start, axis=2)
    parts = parts / parts.sum(2, keepdims=True)
    fall = level[:, 0] - level[:, 3]
    shape = inside - inside.mean(2, keepdims=True)
    return {'takes': len(rows), 'level_by_word': [round(float(v), 1) for v in np.median(level - level[:, :1], 0)],
            'fall': spread(fall, 1), 'mer_ri_ly_dB': [round(float(v), 1) for v in np.median(shape, (0, 1))],
            'mer_ri_ly_dB_changes': round(float(np.median(np.std(shape, 1))), 1),
            'mer_ri_ly_length': [round(float(v), 3) for v in np.median(parts, (0, 1))],
            'length_changes': round(float(np.median(np.std(parts, 1))), 3),
            'whole_word_length_changes': round(float(np.median(np.std(start[:, :, 3] - start[:, :, 0], 1)
                                                               / np.mean(start[:, :, 3] - start[:, :, 0], 1))), 3)}


def rows_again(rows):
    """The three first notes: the same word, note and (twice) length."""
    lv = np.array([[r['loud'] for r in s[:3]] for s in rows])
    return {'level': [round(float(v), 1) for v in np.median(lv - lv[:, :1], 0)],
            'changes_dB': round(float(np.median(np.std(lv, 1))), 1),
            'pitch_changes': round(float(np.median([np.std([r['pitch'] for r in s[:3]]) for s in rows])), 2)}


def breath(takes, rows):
    """After which notes the voice stops for a breath, how long, and what it does to the notes on either side."""
    where = defaultdict(list)
    for t, s in zip(takes, rows):
        for i, r in enumerate(s[:-1]):
            if r['rest'] > 0.12:
                full = BEATS[i] * t['pace'] / 4 * 1.0
                where[i].append((r['rest'], r['long'] / full, t['off'][i + 1] - t['off'][i]))
    out = {}
    for i, v in sorted(where.items()):
        if len(v) >= 3:
            a = np.array(v)
            out[str(i)] = {'share': round(len(v) / len(rows), 2), 'rest': round(float(np.median(a[:, 0])), 2),
                           'vowel_of_its_note': round(float(np.median(a[:, 1])), 2),
                           'next_late': round(float(np.median(a[:, 2])), 3)}
    return out


def dips(takes):
    """How far the pitch is pulled off the line between its two vowels, by consonant, in semitones (minus is down)."""
    found = defaultdict(list)
    for t in takes:
        ph = t['phones']
        for i in range(1, len(ph) - 1):
            p = ph[i]
            if p['ph'] == 'PAU' or p['part'] == 'nucleus' or ph[i - 1].get('part') != 'nucleus' or \
                    ph[i + 1].get('part') != 'nucleus':
                continue
            a, b = int(p['a'] / HOP), int(p['b'] / HOP)
            whole = np.array(t['pitch'][max(a - 24, 0):b + 24])
            one, two = np.median(whole[:12]), np.median(whole[-12:])
            if abs(one - two) > 0.6:
                continue
            low = whole[16:-10]
            found[p['ph']].append(float(np.quantile(low, 0.1) - min(one, two)))
    return {k: spread(v, 2) for k, v in found.items() if len(v) >= FEW}


def arrives(takes):
    """Where a step in the tune ends, against the vowel it leads to: ms after the vowel begins (minus is before)."""
    out = defaultdict(list)
    for t in takes:
        ph = t['phones']
        vowels = [i for i, p in enumerate(ph) if p.get('part') == 'nucleus']
        for i, j in zip(vowels, vowels[1:]):
            m, n = middle(t, ph[i], 'pitch'), middle(t, ph[j], 'pitch')
            if abs(n - m) < 0.8 or any(q['ph'] == 'PAU' for q in ph[i:j]):
                continue
            a = int(ph[j]['a'] / HOP)
            lo = int(ph[i]['b'] / HOP) - 20
            way = (np.array(t['pitch'][lo:a + 60]) - m) / (n - m)
            half = np.flatnonzero(way > 0.5)
            if not len(half) or not half[0]:
                continue
            there = np.flatnonzero(way[half[0]:] >= 0.85)
            left = np.flatnonzero(way[:half[0]] <= 0.15)
            if len(there) and len(left):
                out['ends'].append((lo + half[0] + there[0] - a) * 5.0)
                out['begins'].append((lo + left[-1] - a) * 5.0)
    return {k: spread(v, 0) for k, v in out.items()}


def habits(takes):
    takes = [t for t in takes if t['spread'] < FOLLOWED and len(t['off']) == 27]
    rows = [sung(t) for t in takes]
    return {'recordings': len(takes), 'notes': 27 * len(takes), 'consonants': consonants(takes), 'beat': beat(takes),
            'loud': louder(rows), 'merrily': merrily(rows), 'row': rows_again(rows), 'breath': breath(takes, rows),
            'dips': dips(takes), 'arrives': arrives(takes)}
