"""PLUCK LAB: the hand drums, shoes and gongs there is no recording of here, worked out as taiko.py does its drum: how a head of
that size, weight and tension moves, what the hand leaves on it, and what its shell adds. The strokes of each are in
HandStrokes.inc's order of PLACE. The numbers are from what has been measured and published:
  a plain head      Bessel's shapes, the low ones brought down by the air they carry (Rossing, Science of Percussion Instruments)
  a loaded head     C. V. Raman, 1934: the black paste makes the first five families whole numbers, 1 to 5; each family is
                    two to three shapes that a paste never makes quite equal, so each beats slowly within itself
  a dough-loaded one the same with a heavier middle: one low note, all else soon gone (the left heads of the south and north)
  a bossed gong     the boss holds the lowest shape apart; two near notes make its slow swell, the ombak
  bars of a saron   a thick bronze bar held at two nails: 1 : 2.76 : 5.4, over a trough
  python handmade.py      writes fitted/NAME.json for each; then table.py"""
import json, os
import numpy as np
from scipy.special import jn_zeros, jv
HERE = os.path.dirname(os.path.abspath(__file__))
OCT = 125 * 2 ** (np.arange(16) / 2)
Z01 = jn_zeros(0, 1)[0]


def shape(m, z, x):                     # how far a blow at x of the radius moves this shape, for its size on the whole head
    return abs(jv(m, z * x)) / abs(jv(m + 1, z))


def plain(f0, where, air=.06, loss=8., rise=5., top=1100, other=None, spread=.006, rng=None):
    """a plain head struck at each of `where` (0 the middle, 1 the hoop): rows of hz, loss, sizes"""
    rows = []
    for m in range(8):
        for n, z in enumerate(jn_zeros(m, 5)):
            r = z / Z01
            f = f0 * r * (1 - (air / (1 + .8 * (r - 1)) if m else 0))
            if f > top: continue
            out = [1, .5, .3, .2, .14, .1, .07, .05][m] * (1 if n == 0 or m else .5) * r ** .15
            a = loss * (1.6 if (m, n) == (0, 0) else 1) + rise * (r - 1)        # (the whole head throws its sound away soonest)
            sizes = [shape(m, z, x) * out for x in where]
            if m == 0:
                rows.append([f, a, *sizes])
                if n == 0 and other: rows.append([f * other, a * 1.3, *[.35 * s for s in sizes]])
            else:
                for s in (-1, 1): rows.append([f * (1 + s * spread * (.6 + .8 * rng.random())), a, *[(.45 + .4 * rng.random()) * q for q in sizes]])
    return rows


def loaded(f0, family, loss, rng, spread=.004, sharp=0.):
    """a loaded head: family[stroke] = how strong each harmonic is in that stroke, loss one for each harmonic"""
    rows = []
    for h in range(len(loss)):
        for k in range(1 if h == 0 else 2 if h < 3 else 3):
            f = f0 * (h + 1) * (1 + sharp * max(0, h - 4)) * (1 + (0 if h == 0 else spread * (k - .5) * (1 + rng.random())))
            rows.append([f, loss[h] * (1 + .25 * k), *[s[h] * (1, .6, .35)[k] for s in family]])
    return rows


def shell(modes, where, loss=60., slope=.03):  # wood or metal struck, or stirred by the head: (hz, size) and how much of it each stroke hears
    return [[f, loss + f * slope, *[a * w for w in where]] for f, a in modes]


def noise(low, peak, wide=1.6, under=-60.):    # a slap's bands: a hill about `peak` Hz, `low` dB at its top
    return [max(under, low - 10 * (abs(np.log2(f / peak)) / wide) ** 2 * (1.5 if f < peak else 1)) if f < 13000 else -200. for f in OCT]


def keep(name, at, key, rows, band, seed=1, fast=(300, .3), slow=(40, .4), slowDb=-22., **more):
    rng = np.random.default_rng(seed)
    big = np.abs(np.array(rows)[:, 2:]).max()
    rows = [r for r in rows if max(np.abs(r[2:])) > .002 * big]
    if len(rows) > 64: rows = sorted(rows, key=lambda r: -max(np.abs(r[2:])))[:64]
    T = np.array(sorted(rows, key=lambda r: r[0]))
    g = T[:, 2:].T * np.where(rng.random(len(T)) < .5, -1, 1)
    n = len(g); band = [list(map(float, b)) for b in band] + [[-200.] * 16] * (3 - n)
    g = np.pad(g, ((0, 3 - n), (0, 64 - len(T))))       # (Struck.h's own shape: three strokes of 64)
    prof = dict(key=[key], nMode=[len(T)], nStroke=[n], hz=np.pad(T[:, 0], (0, 64 - len(T))).tolist(), loss=np.pad(T[:, 1], (0, 64 - len(T))).tolist(), g=g.ravel().tolist(), dead=[1., 1., 1.],
                band=np.ravel(band).tolist(), rise=(.5 * (OCT / 500) ** -.5).tolist(), fast=(fast[0] * (OCT / 1000) ** fast[1]).tolist(),
                slow=(slow[0] * (OCT / 1000) ** slow[1]).tolist(), slowDb=[slowDb] * 16, fc=[500., 1100., 2400.], lev=[-12., 0., 5.], tilt=[1.5],
                glide=[0.], wire=[0.], grains=[0.], gain=[.2])
    prof.update({k: list(v) if isinstance(v, (list, tuple)) else [v] for k, v in more.items()})
    json.dump(dict(name=name, at=at, note='worked out by tools/pluck/handmade.py, no recording', prof=prof), open(os.path.join(HERE, 'fitted', name + '.json'), 'w'))
    print('%-13s %2d modes' % (name, len(T)), np.round(T[:6, 0], 1))


def make():
    R = lambda s: np.random.default_rng(s)
    # a finger snapped on the palm's pad: air shut in the hollow of the hand, about 1.5 kHz and its next at 3
    keep('snap', 36, 60, [[1480, 260, 1.], [1720, 340, .7], [2650, 420, .5], [3350, 520, .35], [900, 300, .2], [5200, 800, .2]],
         [noise(-6, 2100, .9)], fast=(380, .25), slow=(70, .2), slowDb=-24., fc=[1500., 2600., 5000.], lev=[-12., 0., 4.])
    # tap shoes: an aluminium plate screwed under the toe, a smaller one under the heel, on a sprung wooden floor. Rows are
    # the toe plate, the ball of the foot, a brush
    floor = [(96, .5), (143, .7), (212, .55), (318, .45), (470, .35)]
    toe = [(1240, .4), (2150, .6), (2980, .8), (3920, .7), (5230, .6), (6900, .4), (8600, .25)]
    keep('toe', 37, 60, shell(floor, [.16, .5, .05], 60, .06) + shell(toe, [1., .6, .4], 190, .035),
         [noise(-7, 4000, 1.3), noise(-10, 2000, 1.6), noise(-6, 5000, 1.2)], fast=(380, .2), slow=(65, .3), slowDb=-20., fc=[1800., 4200., 9000.], lev=[-13., 0., 4.])
    heel = [(820, .5), (1530, .7), (2280, .7), (3100, .5), (4350, .35), (6100, .2)]
    keep('heel', 38, 60, shell(floor, [.7, 1.5, .2], 55, .06) + shell(heel, [.9, .6, .5], 170, .035),
         [noise(-10, 2400, 1.5), noise(-10, 1200, 1.8), noise(-7, 3800, 1.4)], fast=(330, .2), slow=(60, .3), slowDb=-20., fc=[1200., 2800., 7000.], lev=[-13., 0., 4.])
    # surdo: two heads on a deep metal shell, 50 to 60 cm, a soft beater: the hoop, the open note, the middle
    keep('surdo', 39, 36, plain(65.4, (.93, .45, .06), .07, 3.4, 5.5, 700, 1.32, rng=R(39))
         + shell([(486, .5), (742, .8), (1090, .9), (1530, .6), (2280, .4)], [1., .02, .01], 40, .03),
         [noise(-14, 1500), noise(-31, 280, 1.4), noise(-27, 250, 1.4)], fast=(210, .4), slow=(26, .5), slowDb=-22., fc=[110., 210., 600.], lev=[-12., 0., 4.5], glide=26.)
    # timbales: one thin head high on a shallow steel shell, a thin stick: the shell (cascara), the open head, the middle
    steel = [(618, .5), (905, .8), (1340, 1.), (1785, .9), (2390, .8), (3120, .7), (4080, .5), (5400, .35)]
    keep('timbale', 40, 57, plain(208, (.97, .42, .08), .10, 5.2, 4.2, 2600, None, .004, rng=R(40)) + shell(steel, [2.6, .16, .1], 22, .012),
         [noise(-9, 4200, 1.5), noise(-13, 2600, 1.5), noise(-14, 2200, 1.5)], fast=(260, .3), slow=(30, .4), slowDb=-20., fc=[1500., 3200., 8000.], lev=[-13., 0., 4.5], glide=34.)
    # dhol: the dagga, a thick goat skin with paste inside, beaten by a bent stick; the tilli, thin, beaten by a cane
    keep('dagga', 41, 41, plain(88, (.94, .55, .12), .09, 6.5, 8., 620, 1.5, .008, rng=R(41)) + shell([(390, .5), (610, .6), (980, .5), (1450, .3)], [1., .12, .06], 60, .04),
         [noise(-12, 1800), noise(-18, 700, 1.6), noise(-17, 600, 1.6)], fast=(240, .4), slow=(34, .5), slowDb=-20., fc=[320., 700., 1900.], lev=[-11., 0., 4.5], glide=48.)
    keep('tilli', 42, 41, plain(268, (.95, .5, .1), .08, 14., 9., 3400, None, .006, rng=R(42)) + shell([(520, .4), (980, .6), (1620, .5), (2450, .4)], [1.4, .2, .15], 70, .03),
         [noise(-6, 3600, 1.5), noise(-6, 3300, 1.6), noise(-8, 2600, 1.6)], fast=(330, .3), slow=(48, .4), slowDb=-18., fc=[1700., 3600., 9000.], lev=[-12., 0., 4.5], glide=22.)
    # pakhawaj, right: ta (the rim, a finger resting: the first shape held), din (open), ti (shut). Left, wet dough: ka, ., ga
    ring = [9., 4.6, 4.4, 6.5, 9., 16, 26, 38, 55]
    keep('pakhawaj_r', 43, 50, loaded(146.8, [[.12, 1., .85, .5, .3, .14, .08, .05, .03], [1., .75, .3, .14, .07, .03, .02, .01, 0], [.5, .4, .3, .22, .18, .14, .1, .08, .06]], ring, R(43), sharp=.012),
         [noise(-13, 2300, 1.5), noise(-20, 900, 1.6), noise(-7, 1000, 1.7)], fast=(280, .3), slow=(40, .5), slowDb=-22., dead=[1., 1., 13.], fc=[900., 2000., 5000.], glide=10.)
    keep('pakhawaj_l', 44, 50, plain(66, (.7, .5, .3), .22, 4.6, 12., 420, None, .01, rng=R(44)),
         [noise(-4, 700, 1.7), noise(-14, 500, 1.6), noise(-21, 300, 1.4)], fast=(230, .4), slow=(34, .5), slowDb=-22., dead=[9., 2., 1.], fc=[260., 520., 1300.], glide=38.)
    # mridangam, right: nam, dhin, thi; left: tha, ., thom. Smaller, tighter, jackwood; a straw or two under the skin buzzes
    south = [11., 5., 4.6, 6.4, 8.4, 14, 22, 34, 50]
    keep('mridangam_r', 45, 52, loaded(164.8, [[.06, .9, 1., .62, .42, .2, .12, .07, .05], [1., .85, .28, .16, .08, .04, .02, .01, 0], [.45, .4, .34, .28, .24, .2, .16, .12, .1]], south, R(45), sharp=.01),
         [noise(-10, 3200, 1.4), noise(-19, 1200, 1.6), noise(-5, 1300, 1.7)], fast=(300, .3), slow=(26, .4), slowDb=-17., dead=[1., 1., 14.], fc=[1100., 2400., 6000.], glide=8.)
    keep('mridangam_l', 46, 52, plain(82, (.7, .5, .3), .22, 5.2, 13., 520, None, .01, rng=R(46)),
         [noise(-4, 850, 1.7), noise(-14, 600, 1.6), noise(-20, 350, 1.4)], fast=(240, .4), slow=(36, .5), slowDb=-22., dead=[9., 2., 1.], fc=[280., 560., 1400.], glide=34.)
    # kendang (ciblon and ageng in one player's hands): two plain skins laced on jackfruit wood, bare hands
    wood = [(340, .4), (560, .6), (870, .6), (1290, .4)]
    keep('kendang_big', 47, 50, plain(98, (.92, .55, .2), .09, 6., 9., 900, 1.45, .008, rng=R(47)) + shell(wood, [.6, .1, .05], 60, .05),
         [noise(-5, 1300, 1.6), noise(-17, 700, 1.6), noise(-20, 450, 1.5)], fast=(250, .4), slow=(36, .5), slowDb=-22., dead=[6., 1.2, 1.], fc=[330., 700., 1800.], glide=40.)
    keep('kendang_small', 48, 50, plain(247, (.93, .6, .25), .09, 9., 8., 2400, None, .007, rng=R(48)) + shell(wood, [.6, .1, .05], 60, .05),
         [noise(-2, 2300, 1.5), noise(-14, 1300, 1.6), noise(-13, 900, 1.6)], fast=(300, .3), slow=(44, .4), slowDb=-20., dead=[4.5, 1., 1.4], fc=[800., 1800., 5000.], glide=24.)
    # a washboard: corrugated steel in a pine frame, thimbles
    tin = [(214, .3), (356, .5), (530, .5), (760, .6), (1080, .8), (1490, .8), (2010, .9), (2740, 1.), (3560, .9), (4470, .8), (5600, .6), (7100, .45), (9000, .3)]
    keep('washboard', 49, 60, shell(tin, [1.], 75, .03), [noise(-8, 4500, 1.6)], fast=(420, .2), slow=(80, .3), slowDb=-20., fc=[2500., 5000., 10000.], lev=[-12., 0., 4.])
    # saron: thick bronze over a trough of teak; the mallet's horn end
    bar = [[1., 1.25, 1.], [1.004, 1.6, .3], [2.71, 3.2, .42], [5.15, 7.5, .22], [8.4, 15, .1], [3.92, 9., .12], [1.86, 11, .06]]
    keep('saron', 50, 60, [[261.63 * r, q, a] for r, q, a in bar] + shell([(180, .1), (330, .13), (610, .1)], [1.], 60, .03),
         [noise(-22, 2600, 1.5)], fast=(260, .3), slow=(36, .4), slowDb=-22., fc=[1200., 2600., 6500.], lev=[-13., 0., 5.])
    # gong ageng and its smaller kin, struck on the boss by a padded club: rows are off the boss, and on it
    f0 = 98.
    big = [[1., .34, .3, 1.], [1.027, .36, .2, .5], [1.48, .9, .5, .08], [2., .62, .5, .36], [2.02, .7, .3, .2], [2.41, 1.3, .5, .07], [2.76, 1.3, .55, .1],
           [3.05, 1.1, .5, .14], [3.62, 1.7, .5, .08], [4.1, 1.5, .45, .09], [4.75, 2.2, .4, .05], [5.3, 2.4, .35, .04], [6.2, 3., .3, .03], [7.4, 3.8, .25, .02], [9.1, 5., .2, .01]]
    keep('gong', 51, 43, [[f0 * r, a, *g] for r, a, *g in big], [noise(-26, 500, 1.6), noise(-32, 250, 1.5)], fast=(120, .5), slow=(9, .5), slowDb=-16.,
         fc=[140., 300., 900.], lev=[-14., 0., 5.], glide=0.)


if __name__ == '__main__': make()
