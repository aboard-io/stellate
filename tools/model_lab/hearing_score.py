"""How far apart two sounds are to an ear, term by term: the second score (docs/LISTENING-TESTS.md, FIT.md 10).

    hearing_score.py rank [INSTRUMENT ...] [--notes 8] [--engine .]     every instrument, worst first; writes build/listen/rank.json
    hearing_score.py check [INSTRUMENT ...]                             the score against known damage, takes and neighbours
    hearing_score.py pair A.wav B.wav --key 60 [--struck]               two files

Each term is in steps: 1 is about the least change a listener notices, by a published threshold where there is one and
by judgement where there is not (THRESHOLD says which). The total weighs them (hearing_weights.json: plain guesses until
someone has listened; `node tools/listen.mjs report` refits them). A score means nothing alone: read it against its floor,
the distance between two real takes.

The ear: 38 gammatone bands one ERB apart (Glasberg and Moore 1990), power in 2 ms frames, the threshold in quiet
(Terhardt 1979) with both sounds set to 70 dB SPL by loudness, a limit on how fast a band may fall after a loud sound
(forward masking), and noise under a tone counted only above what the tone hides (Schroeder, Atal and Hall 1979).
"""
import argparse, json, sys, zlib
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from scipy import signal
import heard as H, windkit as wk

SR, LEAD = H.SR, H.LEAD
WEIGHTS = Path(__file__).with_name('hearing_weights.json')
OUT = H.ROOT / 'build/listen'
SPL = 70.
FR = 96                                    # samples in a frame: 2 ms
NB = 38
erbn = lambda f: 21.4 * np.log10(1 + .00437 * np.asarray(f, float))
CF = (10 ** (np.linspace(erbn(40), erbn(15000), NB) / 21.4) - 1) / .00437
BW = 24.7 * (4.37 * CF / 1000 + 1)
BARK = 13 * np.arctan(.00076 * CF) + 3.5 * np.arctan((CF / 7500) ** 2)
HIDES = 14.5 + BARK                        # dB under a tone that noise must reach to be heard
QUIET = 3.64 * (CF / 1000) ** -.8 - 6.5 * np.exp(-.6 * (CF / 1000 - 3.3) ** 2) + .001 * (CF / 1000) ** 4
REGION = [CF < 500, (CF >= 500) & (CF < 2500), CF >= 2500]
TERMS = ('tone', 'attack_time', 'attack_shape', 'course', 'noise', 'unsteady', 'release', 'level', 'pitch', 'joins', 'modulation')
THRESHOLD = dict(                          # what one step is
    tone=1.5,           # dB in a band, rms: judgement (a smoothed spectral envelope was among the easiest changes to hear in McAdams 1999)
    attack_time=.32,    # octaves of rise time: a quarter longer (van Heuven and van den Broecke 1979)
    attack_shape=3.,    # dB in a band over the first 170 ms: judgement
    course=2.,          # dB in a partial, slower than 5 Hz: judgement (decays 25 to 40 % off went unheard, Tolonen and Jarvelainen 2001)
    noise=3.,           # dB of audible noise in a band: judgement
    unsteady=.5,        # octaves of depth of wander: judgement
    release=3.,         # dB in a band after the note is let go: judgement
    level=2.,           # dB off the set's own balance: judgement
    pitch=8.,           # cents while a note settles: judgement
    joins=1., modulation=2.)
_IR = {}


def _bank(n):
    """Complex fourth-order gammatones at the sample rate, as spectra: |output| is a band's envelope."""
    if n not in _IR:
        t = np.arange(int(.12 * SR)) / SR; g = []
        for f, b in zip(CF, BW):
            e = t ** 3 * np.exp(-2 * np.pi * 1.019 * b * t); e /= e.sum(); g.append(np.fft.fft(e * np.exp(2j * np.pi * f * t), n))
        _IR.clear(); _IR[n] = np.array(g)
    return _IR[n]


def cochlea(x):
    """dB SPL in every band and 2 ms frame, the sound at 70 dB SPL."""
    x = np.asarray(x, float); n = 1 << int(np.ceil(np.log2(len(x) + int(.12 * SR)))); X = np.fft.fft(x, n); X[n // 2 + 1:] = 0
    m = len(x) // FR; out = np.empty((NB, m)); B = _bank(n)
    for i in range(NB): y = np.fft.ifft(X * B[i])[:m * FR]; out[i] = (y.real ** 2 + y.imag ** 2).reshape(m, FR).mean(1)
    return 10 * np.log10(2 * out + 1e-14)


def hidden(L):
    """What follows a loud sound is hidden by it for a while: no band falls faster than .5 dB a millisecond, in the ear."""
    fall = .5 * FR / SR * 1000; n = np.arange(L.shape[1]) * fall
    return np.maximum.accumulate(L + n, 1) - n


loud = lambda L: 10 ** (.023 * L)          # (specific loudness, up to a constant)
rms = lambda d, w: float(np.sqrt(np.sum(w * d * d) / max(np.sum(w), 1e-12)))
mean_db = lambda L, a: 10 * np.log10(np.mean(10 ** (L / 10), a) + 1e-14)


def straighten(x, f0):
    """The sound with its pitch held still, and the pitch it had (cents from f0, every 2 ms): its strongest partial's
    phase gives the time to read it at. None when no partial stands clear."""
    n = len(x); X = np.abs(np.fft.rfft(x * np.hanning(n))) ** 2; f = np.fft.rfftfreq(n, 1 / SR); best = (0, 0)
    for h in range(1, 9):
        if h * f0 > 9000: break
        m = np.abs(f - h * f0) < .3 * f0; g = (np.abs(f - h * f0) >= .3 * f0) & (np.abs(f - h * f0) < .5 * f0)
        p = X[m].sum(); clear = p / (X[g].sum() + 1e-20)
        if clear > 8 and p * h ** .5 > best[0]: best = (p * h ** .5, h)
    if not best[1]: return None, None
    h = best[1]; c = np.arange(n) / SR; z = x * np.exp(-2j * np.pi * h * f0 * c)
    w = np.hanning(int(2.5 * SR / f0) | 1); z = signal.fftconvolve(z, w / w.sum(), 'same'); ph = np.unwrap(np.angle(z))
    k = max(1, int(.012 * SR)); fr = signal.fftconvolve(np.gradient(ph) * SR / 2 / np.pi, np.ones(k) / k, 'same') / h
    cents = 1200 * np.log2(np.clip(1 + fr / f0, .7, 1.4))
    turn = h * f0 * c + ph / 2 / np.pi; turn = np.maximum.accumulate(turn - turn[0]); u = np.arange(0, turn[-1], h * f0 / SR)
    return np.interp(u, turn + np.arange(n) * 1e-9, x), cents[::FR]


def partials(x, f0, most=20):
    """Each partial's level (dB, 10 ms frames), over windows of four periods."""
    N = int(max(.046, 4 / f0) * SR); w = np.hanning(N); hs = np.arange(1, max(2, min(most, int(11000 / f0)) + 1)); t = np.arange(N) / SR
    K = np.exp(-2j * np.pi * f0 * np.outer(hs, t)) * w; at = np.arange(0, max(1, len(x) - N), SR // 100)
    F = np.stack([x[i:i + N] if i + N <= len(x) else np.pad(x[i:], (0, N - len(x[i:]))) for i in at], 1)
    return 10 * np.log10(np.abs(K @ F) ** 2 * 2 / w.sum() ** 2 * 2 + 1e-14)


def smooth(L, n):
    """Along time, on dB, the ends held."""
    if L.shape[-1] < 3 or n < 2: return L
    p = np.pad(L, [(0, 0)] * (L.ndim - 1) + [(n // 2, n - 1 - n // 2)], 'edge'); return signal.fftconvolve(p, np.ones((1,) * (L.ndim - 1) + (n,)) / n, 'valid', axes=-1)


class Sound:
    """What a sound is to the score, worked out once. x starts LEAD samples before its note (H.settle sees to a render's)."""

    def __init__(s, x, key, held, off=None, pitched=True, live=False):
        x = np.asarray(x, float); s.key, s.held, s.off, s.pitched = key, held, off, pitched
        s.quiet = not np.any(np.abs(x) > 1e-5)
        if s.quiet: x = x + 1e-6 * np.random.default_rng(0).standard_normal(len(x))
        s.lufs = H.loudness(x[:int(((off or 9) + .1) * SR)]); s.x = x = x * 10 ** ((SPL - s.lufs) / 20)
        L = cochlea(x); s.n = L.shape[1]
        fl = QUIET.copy()                  # (and a recording's own hiss: a band flat and far down at the end of the cut)
        if s.n > 400 and live:
            a, b = mean_db(L[:, -300:-250], 1), mean_db(L[:, -50:], 1); fl = np.where((np.abs(a - b) < 2) & (b < L.max(1) - 25), np.maximum(fl, b + 1), fl)
        if s.n > 100 and live and off:     # (once the note has ended all that is left is the room, however near the note it stands)
            a, b = mean_db(L[:, -50:-25], 1), mean_db(L[:, -25:], 1); i = int(off * SR / FR); over = lambda v: 10 * np.log10(np.sum(10 ** (v / 10)))
            if over(b) < over(mean_db(L[:, i // 2:i], 1)) - 20: fl = np.where(np.abs(a - b) < 3, np.maximum(fl, b + 1), fl)
        s.floor = fl; s.L = hidden(np.maximum(L, QUIET[:, None])); s.end = min(s.n * FR / SR, off if off else 1e9)
        s.f0 = None
        if held and s.end > .45:
            a, b = int(min(.3, s.end * .4) * SR), int((s.end - .06) * SR); s.f0 = wk.pitch(x[a:min(b, a + SR)], float(wk.hz(key)), SR)[0]

    def body(s, T):
        """(from, until), seconds: where the note stands."""
        return (min(.25, T * .4), T - .05) if s.held else (.02, min(T, .55))

    def wander(s, T):
        """Level, colour and pitch wander in three bands of rate, and the noise between the partials."""
        a, b = s.body(T); a, b = a + LEAD / SR, b + LEAD / SR; seg = s.x[int(a * SR):int(b * SR)]; out = np.full((3, 3), np.nan); N = np.full(NB, -99.)
        y, cents = straighten(seg, s.f0) if s.f0 else (None, None)
        L = s.L[:, int(a * SR / FR):int(b * SR / FR)]; p = 10 ** (L / 10); lev = 10 * np.log10(p.sum(0)); col = (loud(L) * np.arange(NB)[:, None]).sum(0) / loud(L).sum(0)
        def rates(v):
            if len(v) < 100: return [np.nan] * 3
            t = np.linspace(-1, 1, len(v)); v = v - np.polyval(np.polyfit(t, v, 1), t); V = np.abs(np.fft.rfft(v * np.hanning(len(v)))) ** 2 * 2 / len(v) ** 2 / .375; f = np.fft.rfftfreq(len(v), FR / SR)
            return [np.sqrt(V[(f >= lo) & (f < hi)].sum()) if (len(v) * FR / SR) * lo > .7 else np.nan for lo, hi in ((.7, 3), (3, 9), (9, 25))]
        out[0], out[1] = rates(lev), rates(col)
        if cents is not None: out[2] = rates(signal.medfilt(cents, 5))
        if y is not None and len(y) > .2 * SR:
            n = len(y); Y = np.abs(np.fft.rfft(y * np.hanning(n))) ** 2 * 2 / n ** 2 / .375; f = np.fft.rfftfreq(n, 1 / SR); at, d = [], []
            for h in range(0, int(15000 / s.f0)):
                q = Y[int((h + .3) * s.f0 * n / SR):int((h + .7) * s.f0 * n / SR)]
                if len(q) > 2: at.append((h + .5) * s.f0); d.append(np.median(q) / .69 / (SR / n))
            if at: N = 10 * np.log10(np.interp(CF, at, d) * BW + 1e-14)
        return out, N, cents


def common(A, B):
    """How long both notes last."""
    return max(.12, min(A.end, B.end, A.n * FR / SR, B.n * FR / SR) - LEAD / SR)


def rise(P):
    """From a tenth to four fifths of the way up (ms), of a level in dB in 2 ms frames."""
    e = 10 ** (P[:200] / 20); top = np.sort(e)[int(len(e) * .8)] if len(e) > 20 else e.max(); top = max(top, 1e-9)
    b = int(np.argmax(e >= .8 * top)); a = b - int(np.argmax(e[:b + 1][::-1] < .1 * top)) if (e[:b + 1] < .1 * top).any() else 0
    return max(1, b - a) * FR / SR * 1000


_MOD = {}


def modulation(L):
    """How the ear's picture ripples: power by rate (2 to 32 Hz) and by scale (cycles over the bands), after Chi, Ru and Shamma 2005."""
    S = loud(L)[:, ::5]; S = S / S.mean(); m = S.shape[1]; S = (S - S.mean(1, keepdims=True)) * np.hanning(m)[None]
    if m not in _MOD:
        r = np.abs(np.fft.fftfreq(256, .01))[None]; c = np.abs(np.fft.fftfreq(64, 1.))[:, None]; g = lambda v, m0: np.exp(-.5 * (np.log2(np.maximum(v, 1e-6) / m0) / .5) ** 2)
        _MOD[m] = [g(r, a) * g(c, b) for a in (2, 4, 8, 16, 32) for b in (.03, .06, .12, .24)]
    F = np.abs(np.fft.fft2(S, (64, 256))) ** 2 / m
    return 10 * np.log10(np.array([(F * g).sum() for g in _MOD[m]]) + 6.3)   # (6.3: what a level wandering by .4 dB comes to, about the least that is heard)


def terms(A, B, detail=False):
    """The steps between two sounds, by term (nan where a term does not apply). B is brought to A's level by loudness.
    Order does not matter."""
    if A.key != B.key and A.pitched: d = min(24, max(-24, A.key - B.key)); B = at_pitch(B, d)
    T = common(A, B); held = A.held; f = lambda t: int((t + LEAD / SR) * SR / FR); fl = np.maximum(A.floor, B.floor)[:, None]
    out = dict.fromkeys(TERMS, np.nan); more = {}; La, Lb = np.maximum(A.L, fl), np.maximum(B.L, fl); a, b = A.body(T)
    # tone: the average over the body, by band
    ta, tb = mean_db(La[:, f(a):f(b)], 1), mean_db(Lb[:, f(a):f(b)], 1); w = np.maximum(loud(ta), loud(tb)) - loud(fl[:, 0]); w = np.maximum(w, 0)
    d = tb - ta; d = np.clip(d - np.sum(w * d) / (w.sum() + 1e-9), -30, 30); out['tone'] = rms(d, w) / THRESHOLD['tone']; more['tone'] = d * (w > .05 * w.max())
    # attack: how long each region takes to rise, and the shape of the first 170 ms by band
    g, ww = [], []
    for r in REGION:
        pa, pb = mean_db(La[r], 0), mean_db(Lb[r], 0); wr = max(loud(La[r]).sum(0).max(), loud(Lb[r]).sum(0).max()); up = f(0) + int(min(T, .4) * SR / FR)
        if max(pa[:up].max(), pb[:up].max()) < fl[r].max() + 12: continue
        g.append(np.log2((rise(pa[:up]) + 8) / (rise(pb[:up]) + 8))); ww.append(wr)
    if g: out['attack_time'] = rms(np.array(g), np.array(ww)) / THRESHOLD['attack_time']
    E = np.array([0, .005, .01, .02, .04, .08, .17]) + LEAD / SR; E = (E[E <= T + LEAD / SR + 1e-9] * SR / FR).astype(int)
    ca = np.stack([mean_db(La[:, i:j], 1) for i, j in zip(E, E[1:])], 1); cb = np.stack([mean_db(Lb[:, i:j], 1) for i, j in zip(E, E[1:])], 1)
    w2 = np.maximum(np.maximum(loud(ca), loud(cb)) - loud(fl), 0); D = np.clip((cb - tb[:, None]) - (ca - ta[:, None]), -25, 25); out['attack_shape'] = rms(D, w2) / THRESHOLD['attack_shape']
    # course: each partial (held) or band (struck) against its own average, slower than 5 Hz
    ia, ib = int(a * SR) + LEAD, int((b if held else min(T, 2.4)) * SR) + LEAD
    if held and A.f0 and B.f0 and ib - ia > .3 * SR:
        pa, pb = partials(A.x[ia:ib], A.f0), partials(B.x[ia:ib], B.f0); n, m = min(len(pa), len(pb)), min(pa.shape[1], pb.shape[1]); pa, pb = smooth(pa[:n, :m], 20), smooth(pb[:n, :m], 20)
        q = np.interp(np.arange(1, n + 1) * A.f0, CF, np.maximum(fl[:, 0], np.maximum(ta, tb) - 24))[:, None]
    elif not held and T > .15:
        pa, pb = smooth(La[:, f(0):f(min(T, 2.4))], 50)[:, ::5], smooth(Lb[:, f(0):f(min(T, 2.4))], 50)[:, ::5]; q = fl
    else: pa = None
    if pa is not None and pa.shape[1] > 8:
        pa, pb = np.maximum(pa, q), np.maximum(pb, q); w3 = np.maximum(np.maximum(loud(pa), loud(pb)) - loud(q), 0); D = pb - pa; D = D - (w3 * D).sum(1, keepdims=True) / (w3.sum(1, keepdims=True) + 1e-9)
        out['course'] = rms(np.clip(D, -25, 25), w3) / THRESHOLD['course']
    # noise, what of it the tone does not hide; and unsteadiness
    if held and A.f0 and B.f0:
        ua, na, qa = A.wander(T); ub, nb, qb = B.wander(T); hide = np.maximum(np.maximum(ta, tb) - HIDES, fl[:, 0]); d = np.clip(np.maximum(nb, hide) - np.maximum(na, hide), -30, 30)
        if na.max() > -99 and nb.max() > -99: out['noise'] = rms(d, w) / THRESHOLD['noise']; more['noise'] = d
        just = np.array([[.3, .3, .3], [.08, .08, .08], [3, 3, 4]]); d = np.log2((ub + just) / (ua + just)); m = np.isfinite(d)
        if m.sum() > 2: out['unsteady'] = float(np.sqrt(np.mean(d[m] ** 2))) / THRESHOLD['unsteady']; more['unsteady'] = d
    elif not held:
        fa, fb = flat(A, T), flat(B, T); d = np.maximum(fb, -HIDES) - np.maximum(fa, -HIDES); out['noise'] = rms(d, w) / THRESHOLD['noise']; more['noise'] = d
    # release: each band's fall after the note is let go
    if held and A.off and B.off:
        n = int(min(.35, len(A.x) / SR - A.off, len(B.x) / SR - B.off) * SR / FR)
        if n > 50:
            q = []
            for s, L in ((A, La), (B, Lb)): i = int(s.off * SR / FR); q.append(np.stack([mean_db(L[:, i + j:i + j + 10], 1) for j in range(-20, n - 9, 10)], 1) - mean_db(L[:, i - 60:i - 20], 1)[:, None] + (ta if s is A else tb)[:, None])
            q = [np.maximum(v, fl) for v in q]; w4 = np.maximum(np.maximum(loud(q[0]), loud(q[1])) - loud(fl), 0); out['release'] = rms(np.clip((q[1] - tb[:, None]) - (q[0] - ta[:, None]), -25, 25), w4) / THRESHOLD['release']
    # pitch: how it settles
    if held and A.f0 and B.f0 and T > .4:
        c = []
        for s in (A, B): y = straighten(s.x[LEAD + int(.02 * SR):LEAD + int(T * SR)], s.f0)[1]; c.append(None if y is None else smooth(y, 20))
        if c[0] is not None and c[1] is not None:
            n = min(len(c[0]), len(c[1]), int(.35 * SR / FR)); q = [np.clip(v[10:n] - np.median(v[n // 2:]), -100, 100) for v in c]; out['pitch'] = float(np.sqrt(np.mean((q[1] - q[0]) ** 2))) / THRESHOLD['pitch']
    if T > .2:
        n = f(min(T, 2.0)); ma, mb = modulation(La[:, f(0) - 4:n]), modulation(Lb[:, f(0) - 4:n]); out['modulation'] = float(np.sqrt(np.mean((ma - mb) ** 2))) / THRESHOLD['modulation']
    return (out, more) if detail else out


def flat(s, T):
    """How noisy each band is, for a struck sound: its median power against its mean (dB; -1.6 is noise, far under is tone)."""
    seg = s.x[LEAD + int(.02 * SR):LEAD + int(min(T, .8) * SR)]; n = len(seg); Y = np.abs(np.fft.rfft(seg * np.hanning(n), 2 * n)) ** 2; f = np.fft.rfftfreq(2 * n, 1 / SR); out = []
    for c, b in zip(CF, BW): b = max(b, 30 / (n / SR) ** 1); q = Y[(f > c - b) & (f < c + b)]; out.append(10 * np.log10((np.median(q) + 1e-14) / (q.mean() + 1e-14)) if len(q) > 6 else -1.6)
    return np.array(out)


def at_pitch(s, d):
    """A neighbour's note played faster or slower, to stand at this key."""
    r = 2 ** (d / 12); x = np.interp(np.arange(0, len(s.x) - 1, r), np.arange(len(s.x)), s.x) if d else s.x
    lead = LEAD - int(LEAD / r); x = np.concatenate([np.zeros(max(0, lead)), x])
    return Sound(x, s.key + d, s.held, s.off and s.off / r, s.pitched, True)


# ---- joins

JOIN = ('dip', 'gap', 'rise', 'hiss', 'jump')


def joins(x, notes):
    """At each place where one note gives way to the next: how deep the level dips (dB), how long it stays 6 dB down (ms), how
    fast the new note comes up (ms), how much high sound there is at the join (dB over the notes'), how suddenly the
    picture changes (dB in 20 ms)."""
    x = np.asarray(x, float); L = cochlea(x * 10 ** ((SPL - H.loudness(x)) / 20)); L = np.maximum(L, QUIET[:, None]); P = 10 * np.log10((10 ** (L / 10)).sum(0)); hi = mean_db(L[CF > 4000], 0); out = []
    P = smooth(P, 3); f = lambda t: int(t * SR / FR)
    for p, n in zip(notes, notes[1:]):
        r = min(.13, (p[2] - p[0]) * .45, (n[2] - n[0]) * .45); i, j = f(max(0, min(p[2], n[0]) - r)), f(n[0] + r)
        if j - i < 20 or j >= len(P): continue
        a, b = f((p[0] + p[2]) / 2), f((n[0] + n[2]) / 2); la, lb = np.median(P[max(0, a - 15):a + 15]), np.median(P[b - 15:b + 15]); s = P[i:j]; k = int(np.argmin(s)); low = min(la, lb)
        up = s[k:] > lb - 3; q = L[:, i:j]; far = np.sqrt(np.mean((q[:, 10:] - q[:, :-10]) ** 2, 0)) if q.shape[1] > 12 else np.zeros(1)
        out.append([max(0, low - s[k]), (s < low - 6).sum() * 2., (int(np.argmax(up)) if up.any() else len(up)) * 2., np.percentile(hi[i:j], 90) - max(np.median(hi[max(0, a - 15):a + 15]), np.median(hi[b - 15:b + 15])), np.percentile(far, 95)])
    return np.array(out).reshape(-1, 5)


def join_steps(ja, jb):
    """Two phrases' joins: each measure's middle and spread. (Joins of the same kind; a transcription's odd slip does not tell.)"""
    if len(ja) < 2 or len(jb) < 2: return np.nan, {}
    m, s = lambda j: np.median(j, 0), lambda j: np.percentile(j, 75, 0) - np.percentile(j, 25, 0)
    def d(p, q): return np.array([(q[0] - p[0]) / 3, np.log2((q[1] + 12) / (p[1] + 12)) / .5, np.log2((q[2] + 12) / (p[2] + 12)) / .5, (q[3] - p[3]) / 3, (q[4] - p[4]) / 2])
    c = d(m(ja), m(jb)); v = d(s(ja), s(jb)) * .5
    return float(np.sqrt(np.mean(np.concatenate([c, v]) ** 2) * 2) / THRESHOLD['joins']), dict(zip(JOIN, c.tolist()))


# ---- the total

def weights():
    return json.loads(WEIGHTS.read_text())['weights']


soft = lambda s: 10 * (1 - np.exp(-np.asarray(s, float) / 10))   # (a fault past hearing's doubt counts, but not without end)


def total(t, w=None):
    """The steps weighed into one number, over the terms that apply."""
    w = w or weights(); k = [n for n in t if np.isfinite(t[n]) and w.get(n, 0) > 0]
    return float(sum(w[n] * soft(t[n]) for n in k) / (sum(w[n] for n in k) or 1))


def middle(rows):
    """Each term's median over rows."""
    return {n: (float(np.median(v)) if (v := [r[n] for r in rows if np.isfinite(r.get(n, np.nan))]) else np.nan) for n in TERMS}


def level(rows):
    """The level term: how far each note's loudness is off the set's own balance. rows: (reference's, model's) loudness."""
    d = np.array([b - a for a, b in rows]); return np.abs(d - np.median(d)) / THRESHOLD['level'] if len(d) > 2 else np.full(len(d), np.nan)


def old(name, ref, mod, key):
    """What the fitters have measured with: windkit's harmonic distance, the struck cells, the plucked bands (dB)."""
    kind = H.CATALOG[name]['refs'][0]
    if H.CATALOG[name]['held']:
        import wind_score as ws
        a, b = wk.measure(ref, key, SR), wk.measure(mod, key, SR); return ws.spec_err(a, b) if a and b else np.nan
    if kind == 'struck':
        import hear
        T, M = hear.target(ref[LEAD:]), hear.cells(mod[LEAD:]); k = min(len(T['L']), len(M)); T['L'], M = T['L'][:k], M[:k]; return hear.score(T, M, T['top'] - np.nanmax(M))
    import lab
    n = min(len(ref), len(mod)); return lab.compare(ref[:n].astype(np.float32), mod[:n].astype(np.float32), n / SR)['E']


# ---- instruments

UNPITCHED = {'shaker', 'tambourine', 'claves', 'cowbell', 'triangle', 'closedhat', 'openhat', 'ride', 'crash'}


def loaded(name, rows, secs=2.5):
    out = [q for r in rows for q in [H.note(name, r, secs)] if q]
    for q in out: q['s'] = Sound(q['x'], q['key'], H.CATALOG[name]['held'], q['off'], H.CATALOG[name]['family'] != 'drums and percussion', True)
    return out


def takes(name, R, most=8, want=None):
    """Pairs of real sounds as near to each other as there are: the same note twice, else the next key's, else the next
    strength's; or the kind wanted. (kind, [(row, row)])"""
    same = {}
    for r in R: same.setdefault((r['key'], r['dyn'] if H.CATALOG[name]['held'] or 'stroke' not in r else r['dyn'], str(r.get('stroke')), str(r.get('string'))), []).append(r)
    P = [(v[0], v[1]) for v in same.values() if len(v) > 1]
    if len(P) < 3 and H.CATALOG[name]['held'] and H.CATALOG[name]['phil'] and H.CATALOG[name]['refs'][0] != 'phil':
        same = {}
        for r in H.phil_notes(name): same.setdefault((r['key'], r['dyn']), []).append(r)
        P = [(v[0], v[1]) for v in same.values() if len(v) > 1]
    kind = 'same note twice'
    if len(P) < 3 or want == 'next key':
        kind = 'next key'; P = []; by = {}
        for r in sorted(R, key=lambda r: r['key']): by.setdefault((r['dyn'], str(r.get('string')), str(r.get('stroke'))), []).append(r)
        for v in by.values(): P += [(a, b) for a, b in zip(v, v[1:]) if 0 < b['key'] - a['key'] <= 3]
    if (len(P) < 2 and want is None) or want == 'next strength':
        kind = 'next strength'; P = []; by = {}
        for r in sorted(R, key=lambda r: r['vel']): by.setdefault((r['key'], str(r.get('stroke'))), []).append(r)
        for v in by.values(): P += list(zip(v, v[1:]))
    if len(P) > most: P = [P[int(i)] for i in np.linspace(0, len(P) - 1, most)]
    return kind, P


def play(name, N, engine='.', which='now'):
    """The engine at the recorded notes, one process."""
    _, X = H.render(engine, [H.note_job(name, q, which) for q in N], 1)
    return X


def judge(name, notes=8, engine='.', which='now'):
    """An instrument against its recordings, and its recordings against each other."""
    c = H.CATALOG[name]; R = H.index(name)
    if not R or not c[which]: return None
    N = loaded(name, H.spread(R, notes)); X = play(name, N, engine, which); rows = []
    for q, x in zip(N, X):
        x = H.settle(x, c['held']); m = Sound(x, q['key'], c['held'], q['off'], q['s'].pitched); t = terms(q['s'], m); rows.append(dict(t, key=int(q['key']), dyn=q['dyn'], old=float(old(name, q['x'], x, q['key'])), lufs=(q['s'].lufs, m.lufs)))
    for r, v in zip(rows, level([r['lufs'] for r in rows])): r['level'] = np.nan if N[0].get('flat') else float(v)
    def real(P):
        F = []
        for a, b in P:
            q = loaded(name, [a, b])
            if len(q) == 2: F.append(dict(terms(q[0]['s'], q[1]['s']), old=float(old(name, q[0]['x'], q[1]['x'], a['key'])), lufs=(q[0]['s'].lufs, q[1]['s'].lufs)))
        for r, v in zip(F, level([r['lufs'] for r in F])): r['level'] = np.nan if P[0][0].get('flat') else float(v)
        return F
    kind, P = takes(name, R); F = real(P); wide = {}
    if kind == 'same note twice':          # (what the looser kinds of pair come to here, so that where they are all there is they can be brought down)
        for k in ('next key', 'next strength'):
            if len(Q := real(takes(name, R, 4, k)[1])) > 1: wide[k] = middle(Q)
    joined = None
    if c['phil']:
        p = [q for q in H.phrases(name, 6) if q['tech'] != 'swell']
        if len(p) > 1:
            _, Y = H.render(engine, [H.phrase_job(name, q, which) for q in p], 1); J = [joins(q['x'], q['notes']) for q in p]; K = [joins(y, q['notes']) for y, q in zip(Y, p)]
            f = [join_steps(J[i], J[j])[0] for i in range(len(p)) for j in range(i) if p[i]['tech'] == p[j]['tech']] or [join_steps(j[::2], j[1::2])[0] for j in J]
            s = [join_steps(a, b) for a, b in zip(J, K)]; joined = dict(steps=float(np.nanmedian([v[0] for v in s])), floor=float(np.nanmedian(f)), phrases=len(p), parts={k: float(np.median([v[1][k] for v in s if v[1]])) for k in JOIN})
    M, G = middle(rows), middle(F)
    if joined: M['joins'], G['joins'] = joined['steps'], joined['floor']
    G = {k: v if np.isfinite(v) else np.nan for k, v in G.items()}
    return dict(name=name, label=c['label'], family=c['family'], notes=len(rows), steps=M, floor=G, floor_by=kind if F else 'none', floor_pairs=len(F), wide=wide, old=float(np.nanmedian([r['old'] for r in rows])), old_floor=float(np.nanmedian([r['old'] for r in F])) if F else np.nan, joined=joined, rows=rows)


def even(R):
    """Every instrument's floor made the same kind of thing: two takes of one note. Where the pairs were of neighbouring keys
    or strengths, each term is brought down by what such pairs exceed real takes by on the instruments that have both;
    where there were none, the floor is the middle one of its family."""
    R = [r for r in R if r and 'error' not in r]; own = [r for r in R if r['floor_by'] == 'same note twice']; f = lambda r, n: r.get(n) if r.get(n) is not None else np.nan
    for k in ('next key', 'next strength'):
        for n in TERMS:
            q = [f(r['floor'], n) / f(r['wide'][k], n) for r in own if k in r['wide'] and f(r['wide'][k], n) > .05]; q = [v for v in q if np.isfinite(v)]; by = min(1., float(np.median(q))) if len(q) > 3 else 1.
            for r in R:
                if r['floor_by'] == k and n not in ('joins',) and 'eased' not in r: r['floor'][n] = f(r['floor'], n) * by
        for r in R:
            if r['floor_by'] == k: r['eased'] = True
    for r in R:
        if r['floor_by'] == 'none':
            kin = [q for q in R if q['floor_by'] != 'none' and q['family'] == r['family']]
            for n in TERMS: r['floor'][n] = float(np.nanmedian([f(q['floor'], n) for q in kin] or [np.nan]))
    return R


def place(r, w=None):
    """An instrument's total, its floor over the same terms, and what hurts it most."""
    w = w or weights(); k = [n for n in TERMS if np.isfinite(r['steps'].get(n, np.nan)) and w.get(n, 0)]; both = [n for n in k if np.isfinite(r['floor'].get(n, np.nan))]
    t, f = total({n: r['steps'][n] for n in both}, w), total({n: r['floor'][n] for n in both}, w)
    hurt = sorted(both, key=lambda n: -w[n] * (soft(r['steps'][n]) - soft(r['floor'][n])))
    return dict(total=t, floor=f, over=t - f, hurt=hurt)


def _judge(a):
    try: return judge(*a)
    except Exception as e: return dict(name=a[0], error=f'{type(e).__name__}: {e}'[:200])


def table(R, w=None):
    P = sorted(((place(r, w), r) for r in R if r and 'error' not in r), key=lambda q: -q[0]['over'])
    print(f"{'':28s} {'score':>5s} {'floor':>5s} {'over':>5s}  {'old dB':>6s} {'floor':>5s}  hurts most (steps, its floor)")
    for p, r in P:
        print(f"{r['label'][:28]:28s} {p['total']:5.1f} {p['floor']:5.1f} {p['over']:5.1f}  {r['old']:6.1f} {r['old_floor']:5.1f}  " + ', '.join(f"{n} {r['steps'][n]:.1f} ({r['floor'][n]:.1f})" for n in p['hurt'][:3]) + {'same note twice': '', 'none': '  [floor: its family]'}.get(r['floor_by'], f"  [floor: {r['floor_by']}, eased]"))
    for r in R:
        if r and 'error' in r: print(r['name'], r['error'])
    return P


# ---- known damage

def smear(x, ms=45):
    """The first part of a note rises over ms instead."""
    y = x.copy(); n = int(ms / 1000 * SR); y[:LEAD] = 0; y[LEAD:LEAD + n] *= .5 - .5 * np.cos(np.pi * np.arange(n) / n); return y


def freeze(s, T):
    """The note made of partials that keep the levels they have on average, at a pitch that never moves: no noise between them; the attack as it was."""
    a, b = [int(t * SR) + LEAD for t in s.body(T)]; x = s.x; P = partials(x[a:b], s.f0, 40); m = 10 ** (mean_db(P, 1) / 20); t = np.arange(len(x)) / SR; rng = np.random.default_rng(1)
    y = sum(v * np.sin(2 * np.pi * (h + 1) * s.f0 * t + rng.uniform(0, 6.3)) for h, v in enumerate(m)); f = int(.03 * SR); g = np.zeros(len(x)); g[a:b] = 1; g = np.clip(np.convolve(g, np.ones(f) / f, 'same'), 0, 1)
    return x * np.sqrt(1 - g ** 2) + y * g


def hiss(x, db=-24):
    n = np.random.default_rng(2).standard_normal(len(x)); n = signal.lfilter([1], [1, -.6], n); e = np.sqrt(signal.lfilter([.002], [1, -.998], x ** 2)); n *= e
    return x + n * np.sqrt(np.mean(x ** 2) / np.mean(n ** 2)) * 10 ** (db / 20)


def dull(x, db=8): b, a = signal.butter(1, 1500, fs=SR); return x * 10 ** (-db / 20) + (1 - 10 ** (-db / 20)) * signal.lfilter(b, a, x)


def chop(x, notes, ms=45):
    """A phrase with a silence at every join."""
    y = x.copy(); n = int(ms / 1000 * SR); g = np.ones(n); r = n // 5; g[r:-r] = 0; g[:r] = np.linspace(1, 0, r); g[-r:] = np.linspace(0, 1, r)
    for p in notes[1:]: i = max(0, int(p[0] * SR) - n // 2); y[i:i + n] *= g[:len(y[i:i + n])]
    return y


MEANT = dict(smeared=('attack_time', 'attack_shape'), frozen=('unsteady', 'course'), hissed=('noise',), dulled=('tone',), chopped=('joins',))


def damage(name, notes=5):
    """Known damage to an instrument's own recordings: each kind's steps, over the floor's."""
    c = H.CATALOG[name]; N = [q for q in loaded(name, H.spread(H.index(name), notes))]; out = {}
    def put(k, q, y): S = Sound(y, q['key'], c['held'], q['off'], q['s'].pitched); out.setdefault(k, []).append(dict(terms(q['s'], S), old=float(old(name, q['x'], y, q['key']))))
    for q in N:
        x = q['s'].x; put('itself, quieter', q, x * .5); put('smeared', q, smear(x)); put('hissed', q, hiss(x)); put('dulled', q, dull(x))
        if c['held'] and q['s'].f0: put('frozen', q, freeze(q['s'], common(q['s'], q['s'])))
    R = {k: dict(middle(v), old=float(np.nanmedian([r['old'] for r in v]))) for k, v in out.items()}
    p = [q for q in H.phrases(name, 4) if q['tech'] != 'swell'] if c['phil'] else []
    if p: R['chopped'] = dict(dict.fromkeys(TERMS, np.nan), joins=float(np.nanmedian([join_steps(joins(q['x'], q['notes']), joins(chop(q['x'], q['notes']), q['notes']))[0] for q in p])), old=np.nan)
    return R


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('what', choices=('rank', 'check', 'pair')); ap.add_argument('names', nargs='*'); ap.add_argument('--notes', type=int, default=8); ap.add_argument('--engine', default='.'); ap.add_argument('--which', default='now')
    ap.add_argument('--procs', type=int, default=3); ap.add_argument('--out'); ap.add_argument('--key', type=int, default=60); ap.add_argument('--struck', action='store_true'); a = ap.parse_args(); OUT.mkdir(parents=True, exist_ok=True)
    if a.what == 'pair':
        S = [Sound(np.concatenate([np.zeros(LEAD), wk.load(f, SR)]), a.key, not a.struck, None) for f in a.names[:2]]; t = terms(*S)
        for n, v in t.items():
            if np.isfinite(v): print(f'{n:13s} {v:6.2f}')
        return print(f'total         {total(t):6.2f}')
    names = a.names or list(H.CATALOG)
    if (bad := [n for n in names if n not in H.CATALOG]): sys.exit('no such instrument: ' + ', '.join(bad) + '\nthere are: ' + ' '.join(H.CATALOG))
    if a.what == 'rank':
        with ProcessPoolExecutor(a.procs) as pool:
            R = []
            for r in pool.map(_judge, [(n, a.notes, a.engine, a.which) for n in names]):
                R.append(r); print(f"\r{len(R)} of {len(names)}", end='', file=sys.stderr, flush=True)
        print(file=sys.stderr); out = Path(a.out) if a.out else OUT / 'rank.json'; out.write_text(json.dumps(even(R) + [r for r in R if r and 'error' in r], default=float)); table(R)
        return print('\nNothing here has been listened to. Modelled, with no recording to hold them against: ' + ', '.join(H.UNHEARD) + '.')
    for n in names if a.names else ('flute', 'alto', 'trumpet', 'cello', 'grand', 'nylon', 'marimba', 'conga'):
        D = damage(n); print('\n' + H.CATALOG[n]['label'] + '\n' + ' ' * 17 + ''.join(f'{t[:10]:>11s}' for t in TERMS) + '      total   old')
        for k, t in D.items(): print(f'{k:17s}' + ''.join(f'{t[m]:10.1f}' + ('*' if m in MEANT.get(k, ()) else ' ') if np.isfinite(t[m]) else ' ' * 9 + '- ' for m in TERMS) + f"{total({m: t[m] for m in TERMS}):11.1f} {t['old']:5.1f}")


if __name__ == '__main__': main()
