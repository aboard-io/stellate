"""Put the automatic labels right: labels.py.

1. Learn each sound (three states, one Gaussian each) and fit every sentence to it again, eight times over.
   A boundary may move 80 ms at the most from where it was first put.
2. Move the edges the ear knows best to where the sound says: a stop's burst, and the start of the voice.
3. Refuse the sentences whose sounds do not agree with their labels.

Writes build/sing/learned/labels.json: { sentence: { phones, refused, score } }.
"""
import json

import numpy as np
from scipy.fft import dct
from scipy.signal import butter, sosfiltfilt

import utterance
import where
from phones import ALL, BURSTING, INDEX, VOICELESS, rings
from vocoder import read_wav

STATES = 3
HOP = 0.005
REACH = 0.080
LEGAL = set('''P T K B D G CH JH F TH S SH V DH Z ZH HH M N L R W Y
P-L P-R P-Y T-R T-W T-Y K-L K-R K-W K-Y B-L B-R B-Y D-R D-W D-Y G-L G-R G-W F-L F-R F-Y TH-R TH-W
S-P S-T S-K S-M S-N S-L S-W S-F SH-R V-Y HH-Y HH-W M-Y N-Y
S-P-L S-P-R S-P-Y S-T-R S-T-Y S-K-R S-K-W S-K-Y S-K-L'''.split())


def syllables(phones):
    """Consonants between two vowels of a word go to the second, as many as can begin a word."""
    words = {}
    for p in phones:
        if p['ph'] != 'PAU':
            words.setdefault(p['word_at'], []).append(p)
    for word in words.values():
        middles = [i for i, p in enumerate(word) if p['part'] == 'nucleus']
        for a, b in zip(middles, middles[1:]):
            cut = next(c for c in range(a + 1, b + 1)
                       if c == b or '-'.join(p['ph'] for p in word[c:b]) in LEGAL)
            for i in range(a + 1, b):
                home = word[a] if i < cut else word[b]
                word[i].update(part='coda' if i < cut else 'onset',
                               stress=home['stress'], syllable=home['syllable'])
    return phones


def merged(phones):
    """Two rests in a row are one."""
    out = []
    for p in phones:
        if out and p['ph'] == 'PAU' == out[-1]['ph']:
            out[-1]['t1'] = p['t1']
        else:
            out.append(p)
    return out


def bands(count, rate, size, low=80, high=7600):
    mel = lambda f: 1127 * np.log(1 + f / 700)
    f = np.fft.rfftfreq(size, 1 / rate)
    at = np.linspace(mel(low), mel(high), count + 2)
    m = mel(f)
    return np.stack([np.clip(np.minimum((m - a) / (b - a), (c - m) / (c - b)), 0, 1)
                     for a, b, c in zip(at, at[1:], at[2:])])


FILTERS = bands(26, 16000, 512)


def listen(x, rate, voiced):
    """What the fitting hears, each 5 ms: 13 cepstra, how they move, and the voice."""
    hop, size = int(HOP * rate), int(0.020 * rate)
    count = len(voiced)
    padded = np.pad(x, size)
    start = np.arange(count) * hop + size - size // 2
    w = padded[np.clip(start, 0, len(padded) - size)[:, None] + np.arange(size)] * np.hanning(size)
    power = np.abs(np.fft.rfft(w, 512)) ** 2
    c = dct(np.log(power @ FILTERS.T + 1e-6), norm='ortho')[:, :13]
    c -= np.r_[np.median(c[:, 0]), np.zeros(12)]
    ends = np.pad(c, ((2, 2), (0, 0)), 'edge')
    move = (ends[4:] - ends[:-4]) / 2
    return np.concatenate([c, move, 3 * voiced[:, None]], 1)


def fit(heard, spans):
    """A mean and a spread for each state of each sound, and how long it lasts."""
    groups = [[] for _ in range(len(ALL) * STATES)]
    for name, cuts in spans.items():
        for state, a, b in cuts:
            groups[state].append(heard[name][a:b])
    joined = [np.concatenate(g) if g else np.zeros((0, 27)) for g in groups]
    every = np.concatenate(joined)
    spread = every.var(0)
    mean = np.stack([g.mean(0) if len(g) else every.mean(0) for g in joined])
    var = np.stack([(g.var(0) * len(g) + spread * 20) / (len(g) + 20) if len(g) else spread for g in joined])
    return mean, var


def align(x, phones, model):
    """The best path of one sentence through its sounds, and how well it goes."""
    mean, var = model
    states = np.array([INDEX[p['ph']] * STATES + s for p in phones for s in range(STATES)])
    near = -0.5 * (((x[:, None] - mean[states]) ** 2 / var[states]).sum(2) + np.log(var[states]).sum(1))
    t = np.arange(len(x)) * HOP
    first = np.array([p['first0'] for p in phones]) - REACH
    last = np.array([p['first1'] for p in phones]) + REACH
    first[0], last[-1] = -1, 1e9
    shut = (t[:, None] < first) | (t[:, None] > last)
    near[np.repeat(shut, STATES, 1)] = -1e9
    n = len(states)
    best = np.full(n, -1e18)
    best[0] = near[0, 0]
    moved = np.zeros((len(x), n), bool)
    for j in range(1, len(x)):
        step = np.concatenate([[-1e18], best[:-1]])
        moved[j] = step > best
        best = np.where(moved[j], step, best) + near[j]
    at, path = n - 1, np.zeros(len(x), int)
    for j in range(len(x) - 1, -1, -1):
        path[j] = at
        at -= moved[j, at]
    start = np.searchsorted(path, np.arange(n))
    end = np.append(start[1:], len(x))
    cuts = [(states[i], start[i], end[i]) for i in range(n)]
    score = near[np.arange(len(x)), path]
    return cuts, score


def even(phones, frames):
    """Each sound cut in three equal parts, to begin with."""
    out = []
    for p in phones:
        a, b = round(p['t0'] / HOP), min(round(p['t1'] / HOP), frames)
        at = np.linspace(a, b, STATES + 1).round().astype(int)
        out += [(INDEX[p['ph']] * STATES + s, at[s], at[s + 1]) for s in range(STATES)]
    return out


def loudness(x, rate, low, high, long=0.004):
    """Decibels in a band, each millisecond."""
    y = sosfiltfilt(butter(4, [low, high], 'band', fs=rate, output='sos'), x) ** 2
    s = np.concatenate([[0], np.cumsum(y)])
    at = np.arange(int(len(x) / rate * 1000)) * rate // 1000
    half = int(long * rate / 2)
    a, b = np.maximum(at - half, 0), np.minimum(at + half, len(x))
    return 10 * np.log10((s[b] - s[a]) / (b - a) + 1e-9)


def step_up(level, a, b, before=12, after=6):
    """The millisecond in [a, b) where the level rises the most, and by how much."""
    a, b = max(a, before), min(b, len(level) - after)
    if b <= a:
        return None, 0
    s = np.concatenate([[0], np.cumsum(level)])
    i = np.arange(a, b)
    rise = (s[i + after] - s[i]) / after - (s[i] - s[i - before]) / before
    k = int(rise.argmax())
    return int(i[k]), float(rise[k])


def edges(x, rate, phones, voiced):
    """The bursts and the starts of the voice, to a millisecond or two."""
    hiss = loudness(x, rate, 2000, 7500)
    low = loudness(x, rate, 120, 900, 0.008)
    on = np.repeat(voiced > 0.5, 5)
    begins = np.flatnonzero(on[1:] & ~on[:-1]) + 1
    ends = np.flatnonzero(~on[1:] & on[:-1]) + 1
    for i, p in enumerate(phones):
        after = phones[i + 1] if i + 1 < len(phones) else None
        a, b = int(p['t0'] * 1000), int(p['t1'] * 1000)
        if after and p['ph'] in VOICELESS and rings(after['ph']):
            # the voice starts here, so here the vowel starts
            reach = (max(a + 10, b - 40), min(int(after['t1'] * 1000) - 15, b + 40))
            near = begins[(begins >= reach[0]) & (begins <= reach[1])]
            if len(near):
                at = near[np.abs(near - b).argmin()]
                p['t1'] = after['t0'] = at / 1000
        if after and rings(p['ph']) and after['ph'] in VOICELESS and after['ph'] != 'HH':
            reach = (max(a + 15, b - 30), min(int(after['t1'] * 1000) - 15, b + 30))
            near = ends[(ends >= reach[0]) & (ends <= reach[1])]
            if len(near):
                at = near[np.abs(near - b).argmin()]
                p['t1'] = after['t0'] = at / 1000
        if after and p['ph'] in ('S', 'SH', 'F', 'TH', 'Z') and after['ph'] in BURSTING:
            # the hiss stops here, so here the mouth has shut
            at, fall = step_up(-hiss, max(a + 20, b - 45), min(int(after['t1'] * 1000) - 25, b + 30), 6, 6)
            if at is not None and fall > 8:
                p['t1'] = after['t0'] = (at + 2) / 1000
    for i, p in enumerate(phones):
        if p['ph'] not in BURSTING:
            continue
        a, b = int(p['t0'] * 1000), int(p['t1'] * 1000)
        after = phones[i + 1] if i + 1 < len(phones) else None
        at, rise = step_up(hiss, a + 8, b + (15 if after and rings(after['ph']) else 0))
        p['burst'] = None
        if at is None or rise < 7:
            continue
        p['burst'] = at / 1000
        if after and p['ph'] in ('B', 'D', 'G') and rings(after['ph']):
            # a voiced stop is over as soon as it has burst
            now = max(p['t0'] + 0.01, min((at + 12) / 1000, after['t1'] - 0.015))
            p['t1'] = after['t0'] = now
    return low


def onto_frames(phones, noise):
    """A burst is put on the frame that the vocoder begins it in, and its sound goes on for a frame after it."""
    loud = 10 * np.log10(np.sum(10 ** (noise[:, 9:18] / 10), 1) + 1e-9)
    rise = np.diff(loud, prepend=loud[0])
    for p, after in zip(phones, [*phones[1:], None]):
        if p.get('burst') is not None:
            j = round(p['burst'] / HOP)
            a, b = max(j - 2, 1), min(j + 3, len(rise))
            p['burst'] = (a + int(rise[a:b].argmax())) * HOP if b > a else None
            if p['burst'] is not None and after and p['burst'] + HOP > p['t1']:
                p['t1'] = after['t0'] = min(p['burst'] + HOP, after['t1'] - 0.015)
                if p['t1'] <= p['burst']:
                    p['burst'] = None


def doubts(phones, voiced, low, score):
    """What is wrong with a sentence's labels, as numbers: each is better small."""
    at = lambda p: slice(int(p['t0'] / HOP), max(int(p['t1'] / HOP), int(p['t0'] / HOP) + 1))
    vowels = [p for p in phones if p['part'] == 'nucleus']
    dumb = np.mean([voiced[at(p)].mean() < 0.4 for p in vowels])
    top = np.percentile(low, 95)
    rests = [p for p in phones[1:-1] if p['ph'] == 'PAU' and p['t1'] - p['t0'] > 0.03]
    loud = np.mean([low[int(p['t0'] * 1000):int(p['t1'] * 1000)].mean() > top - 15 for p in rests]) if rests else 0
    worst = -min(score[at(p)].mean() for p in phones)
    return dict(fit=float(-score.mean()), worst=float(worst), dumb=float(dumb), loud=float(loud))


def main():
    names = where.sentences()
    heard, sheets, sound, voices, breath = {}, {}, {}, {}, {}
    for name in names:
        x, rate = read_wav(where.CORPUS / 'wav' / f'{name}.wav')
        with np.load(where.MADE / 'frames' / f'{name}.npz') as frames:
            voices[name], breath[name] = frames['voiced'], frames['noise']
        heard[name] = listen(x, rate, voices[name])
        sheet = merged(syllables(utterance.read(where.CORPUS / 'festival' / 'utts' / f'{name}.utt')))
        sheet[-1]['t1'] = len(voices[name]) * HOP
        for p in sheet:
            p['first0'], p['first1'] = p['t0'], p['t1']
        sheets[name], sound[name] = sheet, (x, rate)
    spans = {n: even(sheets[n], len(heard[n])) for n in names}
    held = where.held_back()
    for turn in range(8):
        model = fit(heard, {n: spans[n] for n in names if n not in held})
        scores = {}
        for n in names:
            spans[n], scores[n] = align(heard[n], sheets[n], model)
        print(turn, 'fit', round(np.mean([s.mean() for s in scores.values()]), 3), flush=True)
    out, moves = {}, []
    for n in names:
        sheet = sheets[n]
        for i, p in enumerate(sheet):
            p['t0'], p['t1'] = spans[n][3 * i][1] * HOP, spans[n][3 * i + 2][2] * HOP
        low = edges(*sound[n], sheet, voices[n])
        onto_frames(sheet, breath[n])
        doubt = doubts(sheet, voices[n], low, scores[n])
        moves += [abs(p['t0'] - p['first0']) for p in sheet[1:]]
        for p in sheet:
            del p['first0'], p['first1']
        out[n] = dict(phones=sheet, **doubt)
    limits = {k: np.median(v) + 4 * 1.48 * np.median(np.abs(v - np.median(v)))
              for k in ('fit', 'worst') for v in [np.array([o[k] for n, o in out.items() if n not in held])]}
    for o in out.values():
        o['refused'] = bool(o['fit'] > limits['fit'] or o['worst'] > limits['worst']
                            or o['dumb'] > 0.2 or o['loud'] > 0.5
                            or any(p['t1'] <= p['t0'] for p in o['phones']))
    (where.MADE / 'labels.json').write_text(json.dumps(out))
    moves = np.array(moves) * 1000
    print('limits', limits)
    print('refused', sum(o['refused'] for o in out.values()), 'of', len(out))
    print('a boundary moved', np.percentile(moves, [50, 90, 98]).round(1), 'ms (half, 90, 98 of 100)')
    stops = [p for o in out.values() for p in o['phones'] if p['ph'] in BURSTING]
    print('bursts found', round(np.mean([p['burst'] is not None for p in stops]), 3), 'of', len(stops))


if __name__ == '__main__':
    main()
