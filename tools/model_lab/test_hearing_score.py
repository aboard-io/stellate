"""The hearing score and the listening report on made-up sound: no recordings, no engine. Run by tests/listening.test.mjs."""
import json, tempfile
from pathlib import Path
import numpy as np
from scipy import signal
import hearing_score as S, listen_session as L

SR, LEAD = S.SR, S.LEAD; bad = 0


def check(ok, what):
    global bad
    print(('ok   ' if ok else 'FAIL ') + what); bad += not ok


def blown(key=62, secs=1.6, rise=.03, wander=1., breath=.004, tilt=0., vib=8., seed=0):
    """A held note: partials that wander, a little breath, a release."""
    n = int(secs * SR); t = np.arange(n) / SR; r = np.random.default_rng(seed); f0 = 440 * 2 ** ((key - 69) / 12); slow = lambda: np.interp(t, np.arange(0, secs + .2, .1), r.standard_normal(int((secs + .2) / .1 + 1))[:len(np.arange(0, secs + .2, .1))])
    ph = 2 * np.pi * np.cumsum(f0 * 2 ** (wander * vib * np.sin(2 * np.pi * 5 * t) / 1200)) / SR
    y = sum(np.sin(h * ph + h) / h ** (1.2 + tilt) * 10 ** (wander * 1.2 * slow() / 20) for h in range(1, 16)); y += breath * 8 * r.standard_normal(n)
    e = np.minimum(1, t / rise) * np.where(t < secs - .3, 1, np.exp(-(t - secs + .3) / .04)); return np.concatenate([np.zeros(LEAD), y * e * .1])


def struck(key=60, decay=.5, seed=0):
    t = np.arange(int(1.5 * SR)) / SR; f0 = 440 * 2 ** ((key - 69) / 12); r = np.random.default_rng(seed)
    return np.concatenate([np.zeros(LEAD), .1 * (sum(np.sin(2 * np.pi * h * f0 * t) / h * np.exp(-t * h ** .5 / decay) for h in range(1, 12)) + .3 * r.standard_normal(len(t)) * np.exp(-t / .01))])


hold = lambda x, key=62: S.Sound(x, key, True, 1.31); hit = lambda x: S.Sound(x, 60, False)
A = hold(blown()); same = S.terms(A, hold(blown() * .3)); take = S.terms(A, hold(blown(seed=1)))
check(S.total(same) < .05, f'a quieter copy is no distance ({S.total(same):.2f})')
check(.05 < S.total(take) < 1.5, f'another take is near ({S.total(take):.2f})')
for what, y, want in (('a slow attack', blown(rise=.16), ('attack_time', 'attack_shape')), ('breath', blown(breath=.05), ('noise',)), ('a darker tone', blown(tilt=.9), ('tone',)), ('still partials', blown(wander=0), ('unsteady', 'modulation')),
                      ('a long release', np.where(np.arange(len(blown())) > 1.31 * SR, 0, 1) * blown() + np.where(np.arange(len(blown())) > 1.31 * SR, 1, 0) * blown(secs=4)[:len(blown())] * np.exp(-np.maximum(0, np.arange(len(blown())) / SR - 1.31) / .4), ('release',))):
    t = S.terms(A, hold(y)); over = {k: t[k] - take[k] for k in S.TERMS if np.isfinite(t[k]) and np.isfinite(take[k])}; top = max(over, key=over.get)
    check(top in want or max(over[k] for k in want) > 1.5, f"{what} is told by {' or '.join(want)} (most: {top} {t[top]:.1f}; " + ', '.join(f'{k} {t[k]:.1f}' for k in want) + ')'); check(S.total(t) > S.total(same) + .25, f'  and counts in the total ({S.total(t):.2f})')
t, u = S.terms(A, hold(blown(tilt=.4))), S.terms(hold(blown(tilt=.4)), A); check(abs(S.total(t) - S.total(u)) < .1, 'the order of the two does not matter')
B = hit(struck()); a, b = S.terms(B, hit(struck(seed=1))), S.terms(B, hit(struck(decay=.15))); check(S.total(a) < S.total(b) and b['course'] > 2, f"a struck note that dies too soon is told by its course ({b['course']:.1f})")

keys = [60, 62, 64, 62, 60, 67]; notes = [(LEAD / SR + i * .3, k, LEAD / SR + (i + 1) * .3, True) for i, k in enumerate(keys)]
def line(gap):
    t = np.arange(int(1.9 * SR)) / SR; f = np.full(len(t), 440 * 2 ** (-9 / 12)); g = np.ones(len(t))
    for i, k in enumerate(keys): f[int(notes[i][0] * SR):] = 440 * 2 ** ((k - 69) / 12); g[max(0, int((notes[i][0] - gap / 2) * SR)):int((notes[i][0] + gap / 2) * SR)] = .001 if i else 1
    n = int(.008 * SR); ph = 2 * np.pi * np.cumsum(np.convolve(f, np.ones(n) / n, 'same')) / SR; y = sum(np.sin(h * ph) / h for h in range(1, 10)) * np.convolve(g, np.ones(n) / n, 'same'); y[:LEAD] = 0; return y * .1
j = S.joins(line(0), notes); near, far = S.join_steps(j, S.joins(line(0) * .5, notes))[0], S.join_steps(j, S.joins(line(.05), notes))[0]
check(near < .1 and far > 2, f'silences between the notes of a phrase are told by the joins ({far:.1f} against {near:.1f})')

# a stereo recording: a pair out of step is not summed, which would cancel it
u = np.sin(np.arange(SR) * .05); wide = S.H.one_side(np.stack([u, -.8 * u], 1)); check(np.allclose(wide, u), 'a wide stereo pair is heard by its louder side'); check(np.allclose(S.H.one_side(np.stack([u, .8 * u], 1)), .9 * u), 'and a narrow one by its middle')

# the weights: they stay for few answers and for answers at random, and move for many that agree
rng = np.random.default_rng(3); truth = np.zeros(len(S.TERMS)); truth[S.TERMS.index('noise')] = 1.2; truth[S.TERMS.index('tone')] = .1
def trials(n, sense):
    out = []
    for i in range(n):
        a, b = rng.gamma(2, 1.5, (2, len(S.TERMS))); d = np.dot(truth, S.soft(b) - S.soft(a)); y = float(rng.random() < 1 / (1 + np.exp(-d))) if sense else float(rng.integers(2)); out.append(dict(test='change', name=f'i{i % 20}', near=y, terms=dict(now=dict(zip(S.TERMS, a)), before=dict(zip(S.TERMS, b)))))
    return out
few, noise, many = L.refit(trials(20, True)), [L.refit(trials(80, False))['moved'] for _ in range(10)], L.refit(trials(200, True))
check(not few['moved'], 'twenty answers move no weight'); check(sum(noise) <= 1, f'answers at random move none ({sum(noise)} of 10 times)')
check(many['moved'] and many['weights']['noise'] > many['weights']['tone'] and many['weights']['noise'] > S.weights()['noise'], f"two hundred that go by noise raise its weight ({S.weights()['noise']} -> {many['weights']['noise']})")
lo, hi = L.between(3, 4); check(lo < .5 < hi, 'three of four is not yet a result'); lo, hi = L.between(19, 20); check(lo > .7, 'nineteen of twenty is')
raise SystemExit(bad)
