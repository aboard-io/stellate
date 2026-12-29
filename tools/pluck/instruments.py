"""PLUCK LAB, the instruments: what is known of each before its recordings are read. model: its place in GUITAR's MODEL
row. open: the open strings' keys, or (every) the anchors a string-a-key instrument is drawn between, with len the strings'
lengths there. B0: the stiffness expected (a prior, weakly held). pluck and pickup: (least, start, most) metres from the
bridge. Q: a body mode's least, usual and most. modes 0: no body (a pickup). was: a model already shipped to beat.

Pickup and release priors (pickHz, pickQ, relLoss, relMs) are hand-chosen magnetic-coil and damper defaults carried from
initial instrument definitions (03b951bee for electric/bass/picked; f9390e57c for muted/harmonics/fretless/slap/pop) rather
than fitted from closed recordings. All datasets listed in `sets` are verified open sources in refs.py."""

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
    # Sitar: CC0 single notes alone (guitars/sitar-discordgm) + curved-bridge obstacle physics
    # (Siddiq 2012, Archives of Acoustics 37(1):73-79; van Walstijn, Bridges & Mehes 2016, DAFx-16:175-182, tanpura Table 1)
    sitar=dict(model=9, buzz=[2.6, 3, .055, .016, .018, .07], touch='held', sets=['sitar'], open=[36, 43, 48, 55, 60], scale=.88, frets=20,
               B0=[1.8e-5, 1.5e-5, 1.2e-5, 1.0e-5, 8e-6], pluck=(.02, [.06, .12], .24), fc=[2000, 4200, 7800], lev=[-30, -23, -18],
               symp=.9, relLoss=22, relMs=30, Q=(10, 22, 42), modes=64, secs=5.0),
    dantranh=dict(model=12, sets=['dantranh'], every=True, open=[47, 56, 65, 74, 83], len=[1.0, .8, .55, .36, .22], B0=[2e-4, 2e-4, 2e-4, 2e-4, 2e-4], pluck=(.01, [.03, .08], .25), fc=[2500, 4500, 8000], relLoss=8, relMs=40),
    # Muted electric guitar: Guitar-TECHS PalmMute DI (CC BY 4.0, Pedroza et al. 2025) + palm damping near bridge (Biral et al. 2014, ICMC-SMC:1483-1490)
    # pickHz/pickQ/relLoss/relMs are hand-chosen coil/damper priors from f9390e57c.
    muted=dict(model=14, loud=-24, levels=False, sets=['muted'], open=GTR, scale=.648, frets=22,
               B0=[1.4e-4, 9e-5, 5e-5, 9e-5, 3e-5, 1.5e-5], pluck=(.03, [.08, .14], .26), fc=[900, 2100, 3800],
               pickup=(.02, [.04, .11], .20), lev=[-33, -25, -20], pickHz=3500, pickQ=2.0, symp=0, relLoss=40, relMs=12, modes=0, secs=1.2),
    # Guitar harmonics: Guitar-TECHS Natural Harmonics DI (CC BY 4.0, Pedroza et al. 2025); hand-chosen coil/damper priors from f9390e57c.
    harmonics=dict(model=15, loud=-26, levels=False, sets=['harmonics'], open=[k + 12 for k in GTR], scale=.324, frets=24,
                   B0=[8e-5, 6e-5, 4e-5, 4e-5, 2.5e-5, 1.5e-5], pluck=(.015, [.05, .09], .15), fc=[1400, 3000, 6000],
                   pickup=(.015, [.04, .09], .15), lev=[-32, -23, -18], pickHz=3800, pickQ=1.8, symp=.5, relLoss=28, relMs=22, modes=0, secs=4.0),
    # Fretless bass: open-sfz Ergo fretless electric upright pizzicato (CC0 1.0) + fingertip-flesh damping trend (Penttinen et al. 2006, JASA 120(6):4052-4063)
    # pickHz/pickQ/relLoss/relMs are hand-chosen coil/damper priors from 03b951bee / f9390e57c.
    fretless=dict(model=16, loud=-22, sets=['fretless'], open=[28, 33, 38, 43], scale=.864, frets=24,
                  B0=[1.3e-4, 1.0e-4, 5e-5, 3e-5], pluck=(.04, [.09, .18], .35), fc=[320, 1100, 2600],
                  pickup=(.02, [.06, .14], .28), lev=[-31, -22, -17], pickHz=3000, pickQ=1.5, symp=.25, relLoss=25, relMs=25, modes=0, secs=4.5),
    # Roundwound electric bass relative (CC0 1.0, Growlybass) used as open string/pickup baseline for popped bass; hand coil/damper priors from f9390e57c.
    growlybass=dict(model=17, loud=-22, sets=['growlybass'], open=[28, 33, 38, 43], scale=.864, frets=20,
                    B0=[1.3e-4, 1.0e-4, 5e-5, 3e-5], pluck=(.04, [.09, .18], .35), fc=[500, 1800, 4200],
                    pickup=(.02, [.06, .14], .28), lev=[-31, -22, -17], pickHz=3500, pickQ=1.5, symp=.3, relLoss=28, relMs=20, modes=0, secs=4.5),
    # Box-zither relative (CC0 1.0, Hungarian Zither) kept for reference checks.
    hungarian_zither=dict(model=13, loud=-26, sets=['hungarian_zither'], every=True, open=[43, 50, 57, 64, 71, 79],
                          len=[.70, .58, .46, .35, .26, .18], B0=[1.5e-4, 1.6e-4, 1.8e-4, 2.0e-4, 2.4e-4, 3.0e-4],
                          pluck=(.01, [.04, .09], .22), fc=[1500, 3200, 6200], lev=[-31, -23, -18],
                          symp=.7, relLoss=4, relMs=40, Q=(10, 24, 45), modes=64, secs=4.5),
    # Pear-bowl lute relative (PipaSet, CC BY 4.0) kept for reference checks.
    pipaset=dict(model=11, loud=-26, sets=['pipaset'], open=[45, 50, 52, 57], scale=.70, frets=30,
                 B0=[8e-5, 7e-5, 6e-5, 5e-5], pluck=(.02, [.06, .12], .24), fc=[1500, 3200, 6500], lev=[-31, -23, -18],
                 symp=.6, relLoss=25, relMs=25, Q=(10, 24, 45), modes=64, secs=3.5),
)
