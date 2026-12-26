"""A singer's frames moved to our timing, the way a singer would do it.

A burst, and the way from one sound into the next, take the time they take: at half speed they are heard as
something else. So each phone is made longer or shorter where it holds still, and hardly at all where it moves."""
import numpy as np

from vocoder import HOP
from vocoder.grid import FLOOR

STILL = 2.0          # dB: how much a frame may differ from its neighbours and still count as holding still
QUICKEST = 0.35      # a frame that must give way keeps at least this much of its time
HASTE = 0.08         # and this much in a stop too long for its place, whose silence and burst are kept
CLOSED = 8           # frames of silence kept before a burst, and two after it
JUMP = 9.0           # dB in one frame: not blended across


def movement(frames):
    """How fast the sound changes at each frame, in dB: the mean of the next three against the last three."""
    voice = np.maximum(frames['env'][:, ::3], -90) + 20 * np.log10(np.maximum(frames['voiced'], 1e-3))[:, None]
    level = np.column_stack([np.logaddexp(voice, -75), np.logaddexp(frames['noise'], -75)])
    padded = np.pad(level, ((3, 3), (0, 0)), 'edge')
    n = len(level)
    after = np.mean([padded[3 + k:3 + k + n] for k in (1, 2, 3)], 0)
    before = np.mean([padded[3 - k:3 - k + n] for k in (1, 2, 3)], 0)
    loud = 10 ** (np.maximum(level, before) / 40)           # a change in what is loud counts for more
    return np.sqrt(np.sum(loud * (after - before) ** 2, 1) / np.sum(loud, 1))


def give(frames):
    """0 to 1: how far each frame may be stretched or squeezed."""
    free = 1 / (1 + (movement(frames) / (2 * STILL)) ** 4)
    noise = np.maximum(frames['noise'], -75)
    burst = np.append(False, np.mean(np.diff(noise, axis=0) > JUMP, 1) > 0.25)
    for j in np.flatnonzero(burst):
        free[max(0, j - 1):j + 4] = 0
    return np.maximum(free, 0.01)


def stop_kept(free, frames, i0, i1, long):
    """A stop's own silence and burst are the last of it to give way: without them the word has lost its D."""
    free = free[i0:i1].copy()
    loud = np.logaddexp.reduce(np.maximum(frames['noise'][i0:i1 + 1, 8:], -90) / 4.34, axis=1) * 4.34
    if len(free) > CLOSED:
        j = int(np.argmax(np.diff(loud))) + 1
        if long < len(free):
            free[:] = 1.0
        free[max(0, j - CLOSED):j + 2] = 0.01
    return free


def spread(free, long):
    """The time each of a phone's frames gets, `long` frames in all."""
    each = np.ones(len(free))
    if long >= len(free):
        return each + free * (long - len(free)) / free.sum()
    # squeezed: the still ones first; what they cannot give, all give
    least = QUICKEST ** free
    if least.sum() > long:
        least = HASTE ** free
    if least.sum() >= long:
        return least * long / least.sum()
    return least + (each - least) * (long - least.sum()) / (each - least).sum()


STOPS = ('B', 'D', 'G', 'P', 'T', 'K', 'CH', 'JH')


def settle(sung, made):
    """The singer's phones, one for each of the plan's. A silence the plan has not is given to the sound after it, if
    that is a stop, whose closure it is, or else to the one before."""
    sounds = [list(s) for s in sung if s[0] != 'PAU']
    out, i = [], 0
    for p in made['phones']:
        before = sounds[i - 1][2] if i else 0.0
        after = sounds[i][1] if i < len(sounds) else sung[-1][2]
        if p['ph'] == 'PAU':
            out.append(['PAU', before, after])
            continue
        if sounds[i][0] != p['ph']:
            raise ValueError(f"the plan has {p['ph']} where the singer has {sounds[i][0]}")
        if out and out[-1][0] != 'PAU' and after > before:
            if p['ph'] in STOPS:
                sounds[i][1] = before
            else:
                out[-1][2] = after
        out.append(sounds[i])
        i += 1
    return out


def retime(frames, sung, made):
    """(the frames at our times, where each came from in the recording's frames)."""
    count, last = len(made['f0']), len(frames['voiced']) - 1
    free = give(frames)
    want = [(p['ph'], p['t0'] / HOP, p['t1'] / HOP) for p in made['phones']]
    at, now = np.zeros(count), np.arange(count)
    for (ph, t0, t1), (_, a, b) in zip(want, sung):
        i0, i1 = int(round(a / HOP)), max(int(round(b / HOP)), int(round(a / HOP)) + 1)
        inside = np.flatnonzero((now >= t0 - 1e-6) & (now < t1 - 1e-6) | (now >= t1 - 1e-6) & (t1 >= count - 2))
        if ph == 'PAU':
            # out of the sound before, and into the sound after, at their own speeds
            first = np.minimum(i0 + now[inside] - t0, i1)
            then = np.maximum(i1 - (t1 - now[inside]), i0)
            at[inside] = np.where(now[inside] < (t0 + t1) / 2, first, then) if t0 > 0 else then
        else:
            own = stop_kept(free, frames, i0, i1, t1 - t0) if ph in STOPS else free[i0:i1]
            ends = t0 + np.append(0, np.cumsum(spread(own, t1 - t0)))
            at[inside] = np.interp(now[inside], ends, np.arange(i0, i1 + 1))
    at = np.clip(at, 0, last)
    under = np.minimum(at.astype(int), last - 1)
    w = (at - under)[:, None]
    near = np.round(at).astype(int)

    def moved(x):
        a, b = x[under], x[under + 1]
        jump = np.abs(b - a) > JUMP
        return np.where(jump, x[near], a * (1 - w) + b * w)
    out = {'env': moved(frames['env']), 'noise': np.maximum(moved(frames['noise']), FLOOR),
           'voiced': frames['voiced'][near], 'hop': HOP}
    if 'pulse' in frames:
        out['pulse'] = frames['pulse']
    return out, at


def speeds(at, frames):
    """How fast the recording goes by where it moves and where it holds still: the middle one, and the worst."""
    pace = np.gradient(at)
    moving = movement(frames)[np.round(at).astype(int)] > 2 * STILL
    q = lambda v: [round(float(x), 2) for x in np.quantile(v, [0.05, 0.5, 0.95])]
    return {'moving': q(pace[moving]), 'still': q(pace[~moving])}
