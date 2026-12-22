"""PLUCK LAB, the instruments: what is known of each before its recordings are read. model: its place in GUITAR's MODEL
row. open: the open strings' keys, or (every) the anchors a string-a-key instrument is drawn between, with len the strings'
lengths there. B0: the stiffness expected (a prior, weakly held). pluck and pickup: (least, start, most) metres from the
bridge. Q: a body mode's least, usual and most. modes 0: no body (a pickup). was: a model already shipped to beat."""

GTR = [40, 45, 50, 55, 59, 64]
INST = dict(
    nylon=dict(least=(.2, 1e-3), model=0, sets=['nylon'], open=GTR, scale=.65, frets=19, B0=[3e-5, 2e-5, 2e-5, 1.2e-4, 6e-5, 4e-5], pluck=(.05, [.12, .2], .32), fc=[1300, 2200, 5000],
               symp=1, relLoss=30, relMs=25, was=True, loud='before'),
    steel=dict(model=1, sets=['steel'], open=GTR, scale=.645, frets=20, B0=[1e-4, 8e-5, 6e-5, 4e-5, 3e-5, 2e-5], pluck=(.03, [.08, .14], .3), fc=[2600, 4200, 6300], lev=[-32, -23, -17],
               relLoss=30, relMs=20, was=True, loud='before', secs=3),
    electric=dict(model=2, sets=['electric'], open=GTR, scale=.648, frets=22, B0=[1.5e-4, 9e-5, 5e-5, 1e-4, 3e-5, 1.5e-5], pluck=(.03, [.08, .14], .3), fc=[1000, 2300, 4000], pickup=(.02, [.04], .1), levels=False, lev=[-36, -27, -21],
                  pickHz=3500, pickQ=2.5, symp=.3, relLoss=30, relMs=20, was=True, loud='before', modes=0),
    bass=dict(model=3, sets=['bass'], open=[28, 33, 38, 43], scale=.864, frets=20, B0=[1.3e-4, 1.1e-4, 5e-5, 3e-5], pluck=(.04, [.09, .16], .35), fc=[300, 1500, 4000], pickup=(.02, [.05, .1, .15], .3),
              pickHz=3000, pickQ=1.5, symp=.3, relLoss=25, relMs=25, was=True, loud='before', modes=0),
    picked=dict(model=4, sets=['picked'], open=[28, 33, 38, 43], scale=.864, frets=20, B0=[9e-5, 8e-5, 6e-5, 5e-5], pluck=(.03, [.08], .3), fc=[1500, 3000, 5000], pickup=(.02, [.05, .1], .2), levels=False, lev=[-36, -27, -22],
                pickHz=3000, pickQ=1.5, symp=.3, relLoss=25, relMs=25, was=True, loud='before', modes=0),
    upright=dict(least=(.2, 1e-3), model=5, sets=['upright'], open=[24, 31, 38, 45], scale=1.06, frets=24, B0=[2e-4, 1.5e-4, 3e-5, 2e-5], pluck=(.12, [.2, .3], .5), fc=[500, 700, 1600], Q=(8, 18, 40),
                 relLoss=20, relMs=30, was=True, loud='before'),
    harp=dict(model=6, sets=['harp'], every=True, open=[28, 41, 54, 67, 80, 101], len=[1.42, 1.05, .66, .36, .19, .075], B0=[1e-4, 6e-5, 2e-4, 2e-4, 2e-4, 5e-4], pluck=(.01, [.1, .25], .5), fc=[900, 2000, 5000],
              relLoss=4, relMs=60, symp=1),
    ukulele=dict(loud=-23.5, least=(.2, 1e-3), model=7, sets=['ukulele'], open=[67, 60, 64, 69], scale=.43, frets=19, B0=[5e-5, 8e-5, 7e-5, 5e-5], pluck=(.04, [.1], .22), fc=[1500, 2800, 6000], lev=[-32, -23, -17], relLoss=30, relMs=20, secs=3),
    banjo=dict(model=8, loud=-22.5, sets=['banjo'], open=GTR, scale=.63, frets=20, B0=[1.5e-4, 1.2e-4, 8e-5, 5e-5, 3e-5, 2e-5], pluck=(.02, [.05, .1], .2), fc=[2500, 5000, 9000], lev=[-32, -23, -17], relLoss=30, relMs=18, secs=2.2, Q=(6, 14, 30)),
    sitar=dict(model=9, feed=[.15, -7, 14, 1.2, .5], sets=['sitar'], open=[36, 43, 48, 55, 60], scale=.88, frets=20, B0=[1e-5, 8e-6, 5e-6, 5e-6, 5e-6], pluck=(.02, [.06, .12], .25), fc=[2500, 5000, 9000], lev=[-32, -23, -17], relLoss=22, relMs=30),
    dantranh=dict(model=12, sets=['dantranh'], every=True, open=[47, 56, 65, 74, 83], len=[1.0, .8, .55, .36, .22], B0=[2e-4, 2e-4, 2e-4, 2e-4, 2e-4], pluck=(.01, [.03, .08], .25), fc=[2500, 4500, 8000], relLoss=8, relMs=40),
    # these two were worked out by derive.py while there was no recording; the strings stay as worked out there
    oud=dict(model=11, loud=-26, sets=['oud'], open=[36, 41, 45, 50, 55, 60], scale=.585, frets=16, B0=[1.4e-5, 7.6e-6, 4.6e-6, 2.6e-6, 1.1e-4, 3.8e-5], pluck=(.03, [.06, .12], .25), fc=[1300, 2600, 6000], levels=False, lev=[-34, -26, -21],
             course=2, courseCents=4, symp=.8, relLoss=28, relMs=22, secs=2.6, Q=(6, 18, 60)),
    koto=dict(model=12, loud=-26, sets=['koto'], every=True, open=[50, 57, 64, 71, 78, 86], len=[1.25, .98, .72, .52, .38, .26], B0=[5e-5, 6e-5, 9e-5, 1.5e-4, 2.4e-4, 4.3e-4], pluck=(.01, [.03, .08], .25), fc=[1200, 2700, 6000],
              symp=.6, relLoss=4, relMs=40, secs=4),
    # three plain steel strings a course, hammered: recorded at three strengths, twice each, at their own levels
    dulcimer=dict(model=13, loud=-26, sets=['dulcimer'], every=True, struck=1, open=[43, 52, 61, 70, 79, 90], len=[.86, .74, .56, .41, .29, .17], B0=[7.0e-5, 2.2e-4, 1.7e-4, 1.6e-4, 2.0e-4, 4.1e-4], pluck=(.01, [.05, .1], .25), fc=[800, 1800, 4000],
                  course=3, courseCents=3, symp=.6, relLoss=2, relMs=40, secs=5, tilts=True, least=(.04, 1.2e-4)),
)
