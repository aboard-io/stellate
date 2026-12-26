"""Where each phone of a sung line is.

What each phone sounds like is learned from the speaker's labelled sentences. The plan says which phones come, on
what notes, and about how long each is. The best way through the recording is then the one where the sounds, the
notes and the lengths agree together. A speech recogniser was tried first: it knows no tune and no beat, and put
whole held vowels into the consonant after them."""
import numpy as np

from vocoder import HOP, analyse, read_wav
from vocoder.edges import CORPUS, labels, sentences
from vocoder.grid import CENTRES, GRID, WIDTHS
from vocoder.grid import read as read_at

BANDS = np.flatnonzero((CENTRES > 200) & (CENTRES < 6500))
LONGEST = 420        # frames in one phone
VOWELS = set('AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW'.split())


def features(frames, f0):
    """What a phone is known by: the shape of its spectrum, its loudness, and whether it is voiced."""
    count = np.maximum(WIDTHS / f0[:, None], 0.5)
    tone = 10 ** (read_at(frames['env'], np.tile(CENTRES, (len(f0), 1))) / 10) / 2 * count * frames['voiced'][:, None]
    level = 10 * np.log10(tone + 10 ** (frames['noise'] / 10) + 1e-9)[:, BANDS]
    loud = 10 * np.log10(np.sum(10 ** (level / 10), 1))
    loud -= np.quantile(loud, 0.9)
    speech = loud > -30
    level = np.maximum(level - level.max(1, keepdims=True), -45)
    level -= level[speech].mean(0)                          # what is this voice's and not the phone's
    return np.column_stack([level, np.maximum(loud, -50), 25 * frames['voiced']])


def learn(count=80):
    """{phone: mean}, and one inverse spread for all."""
    seen = {}
    for path in sentences(count):
        x, rate = read_wav(path)
        frames, f0 = analyse(x, rate)
        made = features(frames, f0)
        for ph, a, b in labels(CORPUS / 'lab' / (path.stem + '.lab')):
            ph = {'ax': 'AH'}.get(ph, ph.upper())
            some = made[int(np.ceil(a / HOP)):int(b / HOP) + 1]
            seen.setdefault(ph, []).append(some)
    seen = {ph: np.concatenate(v) for ph, v in seen.items()}
    means = {ph: v.mean(0) for ph, v in seen.items()}
    spread = np.cov(np.concatenate([v - v.mean(0) for v in seen.values()]).T) + np.eye(len(means['AA']))
    return means, np.linalg.inv(spread)


def align(frames, f0, made, known, begin=None):
    """[(phone, start, end)] for the plan's phones, rests too; made's times say how long each should be.

    made['notes'] must be the notes as this singer has them. `begin`, once known, is the singer's time at the plan's
    nought: a vowel then should start on its note, give or take a tenth of a second. A man's IY can be further from
    the speaker's IY than from her AH, and only the beat then says where "merri" ends and "ly" starts."""
    means, inverse = known
    x = features(frames, f0)
    here = 69 + 12 * np.log2(f0 / 440)
    voiced = frames['voiced'] > 0.5
    phones = [p for p in made['phones'] if p['ph'] != 'PAU']
    steps = [('PAU', None, 0)]
    for i, p in enumerate(phones):
        steps.append((p['ph'], p, p['t1'] - p['t0']))
        if i + 1 == len(phones) or p['word'] != phones[i + 1]['word'] or p['note'] != phones[i + 1]['note']:
            steps.append(('PAU', None, 0))
    count = len(x)
    best, came = np.full(count + 1, np.inf), []
    best[0] = 0
    longs = np.arange(1, LONGEST)
    for ph, p, want in steps:
        d = x - means[ph]
        own = 0.25 * np.minimum(np.einsum('ij,jk,ik->i', d, inverse, d), 60)
        if p and p['part'] == 'nucleus':
            off = here - made['notes'][p['note']]
            own = own + np.where(voiced, np.minimum(3 * off ** 2, 12), 4)
        elif p:
            own = own + 1                                   # or a consonant off the note would be the cheaper
        total = np.concatenate([[0], np.cumsum(own)])
        if p:
            # as long as planned, give or take a half; a held vowel may be any part of its note
            usual = (12 if p['part'] == 'nucleus' else 30) * np.log(longs * HOP / want) ** 2 + 400 * (longs < 5)
        else:
            usual = 6 + 0.02 * longs
        if begin is not None and p and p['part'] == 'nucleus':
            best = best + 40 * ((np.arange(count + 1) * HOP - begin - p['t0']) / 0.1) ** 2
        new, back = best.copy() if not p else np.full(count + 1, np.inf), np.arange(count + 1)
        for n, u in zip(longs, usual):
            if n > count:
                break
            got = best[:-n] + total[n:] - total[:-n] + u
            better = got < new[n:]
            new[n:][better] = got[better]
            back[n:][better] = np.flatnonzero(better)
        best = new
        came.append(back)
    at, out = count, []
    for (ph, _, _), back in zip(steps[::-1], came[::-1]):
        if back[at] != at:
            out.append((ph, back[at] * HOP, at * HOP))
        at = back[at]
    return out[::-1]
