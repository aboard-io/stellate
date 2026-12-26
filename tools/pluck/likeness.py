"""PLUCK LAB, the tabla's proof: how far each of our strokes is from the nearest real strokes of its name, against how far the real ones
are from each other. Nothing is trained: two pictures of a stroke are compared, in dB, each brought to one loudness and one pitch.
  python likeness.py [s88wild...]      (each engine named; none: build/engine/s88wild)
time: 26 bands of the ear by 8 stretches of time from the blow (0, 5, 15, 30, 60, 100, 150, 190 ms); tone: the first 190 ms in twelfths of
an octave, 90 Hz to 5 kHz. rms of the differences, whatever is 45 dB under the loudest being nothing."""
import os, subprocess, sys, tempfile
import numpy as np
import scipy.fft as sfft
import tabla
from refs import ROOT, SR
KEY = dict(ge=0, ke=1, na=2, te=3, tin=4, tun=5, re=6)
ERB = lambda f: 21.4 * np.log10(1 + .00437 * f); HZ = lambda e: (10 ** (e / 21.4) - 1) / .00437
EDGE = HZ(np.linspace(ERB(60), ERB(14000), 27)); TIME = (np.array([0, 5, 15, 30, 60, 100, 150, 190]) * 48).astype(int); TW = 90 * 2 ** (np.arange(70) / 12)


def picture(y):
    y = np.pad(y, (0, max(0, 12000 - len(y))))[:9120]; y = y / (np.sqrt((y ** 2).sum()) + 1e-9); N = 1 << 15; X = sfft.rfft(np.pad(y, (2000, 0)), N); f = np.arange(len(X)) * SR / N; A = []
    for lo, hi in zip(EDGE[:-1], EDGE[1:]):
        c = np.concatenate([[0], np.cumsum(sfft.irfft(X * ((f >= lo) & (f < hi)), N)[2000 - 48:2000 + 9120] ** 2)]); A.append(np.diff(c[TIME + 48]) / np.diff(TIME))
    A = 10 * np.log10(np.array(A) + 1e-12); A = np.maximum(A - A.max(), -45)
    Z = np.abs(sfft.rfft(y * np.hanning(18240)[9120:], 1 << 17)) ** 2; g = np.arange(len(Z)) * SR / (1 << 17); c = np.concatenate([[0], np.cumsum(Z)]); at = lambda v: np.searchsorted(g, v)
    B = 10 * np.log10(np.array([(c[at(v * 2 ** (1 / 24))] - c[at(v * 2 ** (-1 / 24))]) for v in TW]) + 1e-12); return A.ravel(), np.maximum(B - B.max(), -45)


def far(a, b):
    out = 0
    for x, y in zip(a, b): m = (x > -44.9) | (y > -44.9); out += np.sqrt(((x - y)[m] ** 2).mean()) / 2
    return out


def strike(exe, key, seed, vel=.63):
    d = tempfile.mktemp('.wav'); subprocess.run([exe, 'HAND', 'play', 'TABLA', d, 'note=%d' % (60 + key), 'secs=.6', 'vel=%g' % vel, 'seed=%d' % seed], stdout=subprocess.DEVNULL, check=True)
    x = np.frombuffer(open(d, 'rb').read()[44:], '<i2').reshape(-1, 2).mean(1) / 32768.; os.remove(d); return tabla.cut(x)[0]


def real(name):
    S = {k: v for k, v in tabla.BOLS[name].items() if k != 'bend'}; keep, tabla.BOLS = tabla.BOLS, {name: S}; Y = tabla.takes(S)[0]; tabla.BOLS = keep; return Y


if __name__ == '__main__':
    exes = sys.argv[1:] or [os.path.join(ROOT, 'build/engine/s88wild')]
    for name, key in KEY.items():
        P = [picture(y) for y in real(name)]; n = len(P); M = np.array([[far(a, b) for b in P] for a in P]) + np.eye(n) * 1e9; near = M.min(1); three = np.sort(M, 1)[:, :3].mean(1); all_ = M[M < 1e8]; mid = [np.median([p[i] for p in P], 0) for i in (0, 1)]
        print('%-4s real: to the nearest three %.1f (up to %.1f), to any other %.1f (95%%: %.1f)' % (name, np.median(three), np.percentile(three, 95), np.median(all_), np.percentile(all_, 95)))
        for e in exes:
            Q = [picture(strike(e, key, s)) for s in range(1, 25)]; R = np.array([[far(a, b) for b in P] for a in Q]); O = np.array([[far(a, b) for b in Q] for a in Q]); own = np.median(O[O > 0]) if (O > 0).any() else 0
            d = np.median([q[0] for q in Q], 0) - mid[0]; j = np.argsort(-np.abs(d))[:4]; t = np.median([q[1] for q in Q], 0) - mid[1]; k = np.argsort(-np.abs(t))[:4]
            print('     %-22s nearest three %.1f, any %.1f, inside the real spread %d of 24; ours from each other %.1f | %s | %s' % (os.path.basename(e), np.median(np.sort(R, 1)[:, :3].mean(1)), np.median(R), (np.sort(R, 1)[:, :3].mean(1) <= np.percentile(three, 95)).sum(), own,
                  ', '.join('%.0f Hz %d ms %+.0f' % (EDGE[i // 7], TIME[i % 7] // 48, d[i]) for i in j), ', '.join('%.0f Hz %+.0f' % (TW[i], t[i]) for i in k)))
