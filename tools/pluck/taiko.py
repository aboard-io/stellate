"""PLUCK LAB, the taiko: a nagado-daiko worked out, not fitted (there is no recording of one here). Two hides on a barrel of
wood, coupled by the air in it, so the lowest mode is two notes near each other (Suzuki and Hwang, Acoust. Sci. Tech. 29,
2008; Rossing gives pairs 12 to 15 % apart). Hide is thick and lossy: what rings high dies soon. Where the stick lands
decides which modes it moves (Bessel's shapes). Three strokes: the rim's wood (ka), near the edge, and the middle (don).
  python taiko.py      writes fitted/taiko.json; then table.py"""
import json, os
from skins import short
import numpy as np
from scipy.special import jn_zeros, jv

F0, KEY = 65.406, 36                    # (an instrument about 55 cm across; C2 is its fundamental)
rng = np.random.default_rng(88)
rows = []                               # hz, loss, size at the rim, the edge, the middle


def head():
    for m in range(6):
        for n, z in enumerate(jn_zeros(m, 5)):
            r = z / jn_zeros(0, 1)[0]
            f = F0 * r
            if m: f *= 1 - .055 / (1 + .8 * (r - 1))        # (the air a hide carries: most on the low ones)
            if f > 900: continue
            # how well it throws sound: a push of the whole hide best, then halves, then quarters
            out = [1, .42, .24, .15, .1, .07][m] * (1 if n == 0 or m else .55) * r ** .15
            loss = 5.2 + 4.6 * (r - 1) * (1.25 if m == 0 else 1)
            near, mid = (abs(jv(m, z * x)) / abs(jv(m + 1, z)) for x in (.72, .12))
            if m == 0:
                rows.append([f, loss, 0, near * out, mid * out])
                if n == 0: rows.append([f * 1.13, loss * 1.5, 0, .3 * near * out, .34 * mid * out])   # (the other hide)
            else:   # (no hide is even: each such mode is two)
                for s in (-1, 1):
                    a = .6 + .4 * rng.random()
                    rows.append([f * (1 + s * .006 * (1 + rng.random())), loss, 0, a * near * out * .7, a * mid * out * .7])


def wood():                             # the barrel: zelkova, short and hollow
    for f, a in ((412, .35), (655, .8), (868, .6), (1130, 1.), (1490, .7), (1875, .55), (2430, .5), (3120, .35), (3950, .25)):
        rows.append([f, 45 + f * .035, a, .035 * a, .02 * a])


head(); wood()
rows.sort()
T = np.array(rows)[:64]
sign = np.where(rng.random(len(T)) < .5, -1, 1)
sign[0] = 1
hz, loss = T[:, 0], T[:, 1]
g = (T[:, 2:] * sign[:, None]).T        # (3 strokes)
g[1:] *= 1.1 / np.abs(g[2]).max()
#        125   177   250   354   500   707   1k   1.4k  2k   2.8k  4k   5.7k  8k   11k   16k
slap = [-22., -18, -14, -12, -12, -13, -15, -18, -21, -25, -30, -36, -43, -50, -58, -200]
slap = [b + d for b, d in zip(slap, short())]
band = [[b - 2 * (i < 5) + 4 * (6 <= i <= 11) if b > -150 else b for i, b in enumerate(slap)], [b + 2 for b in slap], slap]
f = 125 * 2 ** (np.arange(16) / 2)
prof = dict(key=[KEY], nMode=[len(T)], nStroke=[3], hz=hz.tolist(), loss=loss.tolist(), g=g.ravel().tolist(), dead=[1.6, 1., 1.],
            band=np.ravel(band).tolist(), rise=(.9 * (f / 500) ** -.5).tolist(), fast=(38 + 26 * (f / 500) ** .55).tolist(),
            slow=(14 + 9 * (f / 500) ** .5).tolist(), slowDb=[-17.] * 16, fc=[420., 900., 1900.], lev=[-9., 0., 3.5], tilt=[1.5],
            glide=[62.], wire=[0.], grains=[0.], gain=[.3])
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fitted/taiko.json')
json.dump(dict(name='taiko', at=28, note='worked out by tools/pluck/taiko.py, no recording', prof=prof), open(out, 'w'))
print(len(T), 'modes', np.round(hz[:12], 1))
