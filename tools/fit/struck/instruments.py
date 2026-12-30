"""The struck instruments, one entry each: its recordings, how its modes are made, and what is searched. A rail is the
physical range of a value; `over` says how it may run along the keyboard (const, slope, curve, free)."""

MALLET = dict(
    VLO=dict(rail=(.004, .6), log=True, pull=.5), TAU=dict(rail=(.03, 9), log=True, over='curve'), FELT=dict(rail=(1.3, 9), over='slope', pull=1.5),
    HYST=dict(rail=(0, 1.2)), FIRM=dict(rail=(.01, 1.5), log=True, over='slope', pull=.7), LIGHT=dict(rail=(.0001, .8), log=True, over='slope'),
    NDB=dict(rail=(-80, 20), over='curve', pull=12), NHZ=dict(rail=(80, 9000), log=True, over='slope'), NMS=dict(rail=(4, 160), log=True, over='slope'),
    TDB=dict(rail=(-80, 20), over='curve', pull=12), THZ=dict(rail=(50, 1200), log=True, over='slope', pull=.4), TMS=dict(rail=(20, 700), log=True, over='slope'),
)


LOOSE = ('NDB', 'NHZ', 'NMS', 'TDB', 'THZ', 'TMS')


def bar(rec, **k):
    d = dict(shape='BAR', recordings=[rec], search=dict(MALLET), begin=dict(FIRM=.12, VLO=.06, TAU=[2.5, .5], LIGHT=.02, NDB=-22, NHZ=[400, 1500], NMS=30, TDB=-25, THZ=180, TMS=200), levels='played', modes=14, expect=[1.0], freet60=24, blows=['pp', 'mf'],
             starts=[dict(FELT=4.5, TAU=[1.6, .35], LIGHT=.08)])
    d.update(k)
    return d


def tube(d):
    """A resonator under the bars: its pitch, its own decay, its share."""
    d['search'].update(TUBEG=dict(rail=(0, 40), over='curve', pull=3), TUBET=dict(rail=(.03, 2.5), log=True, over='slope'), TUBER=dict(rail=(.94, 1.06), over='slope', pull=.02))
    d.setdefault('avoid', (.78, 1.3))
    d['begin'].update(TUBEG=.7, TUBET=[.5, .1])
    return d


PICKUP = dict(OFFSET=dict(rail=(-1.6, 1.6), over='curve', pull=.5), REACH=dict(rail=(.02, 12), log=True, over='curve'), COIL=dict(rail=(900, 16000), log=True, over='slope'), COILQ=dict(rail=(.4, 4), over='slope'),
              LOUD=dict(rail=(-45, 25), over='curve', pull=8))


def reeded(shape, rec, **k):
    """A tine or a reed over a pickup: few modes, and the pickup makes the rest."""
    d = bar(rec, shape=shape, begin=dict(FIRM=.12, VLO=.06, TAU=[4, 1], FELT=2.5, LIGHT=.05, NDB=-30, NHZ=[600, 2500], NMS=30, TDB=-40, THZ=180, TMS=120, OFFSET=.35, REACH=[1.2, .5], COIL=6000, COILQ=.8),
            modes=8, blows=[], gainpull=10,
            starts=[dict(OFFSET=.8, REACH=[2, .8]), dict(OFFSET=.15, REACH=[.8, .3], FELT=3.5), dict(OFFSET=.6, REACH=[4, 1.5], VLO=.03), dict(OFFSET=.5, REACH=[.5, 2.], VLO=[.04, .3], TAU=[3, .5], FELT=[2.5, 3.5], LIGHT=[.5, .05])])
    d['search'].update(PICKUP)
    d['search']['VLO'] = dict(rail=(.004, .7), log=True, over='slope', pull=.5)  # (how much a soft key is a soft blow: less, up the keyboard)
    d.update(k)
    return d


def swells(d):
    d['search'].update(FEED=dict(rail=(-9000, 9000), over='slope', pull=1500))
    d['starts'] = [dict(FELT=4.5, TAU=[1.6, .5], LIGHT=.03, FEED=1500, HUSH=25), dict(FELT=3, TAU=[1, .4], LIGHT=.03, FEED=-1500, HUSH=25), dict(FELT=3, TAU=[1, .4], LIGHT=.03, FEED=4000, HUSH=40)]
    d['near'] = .03
    return d


def plucked(d):
    """Drawn aside and let go: no contact to search but how fast it leaves."""
    d['search'] = {k: v for k, v in d['search'].items() if k in LOOSE + ('TAU',)}
    d['begin'].update(PLUCK=1, TAU=.3)
    return d


STRINGS = dict(
    RISE=dict(rail=(.03, 14), log=True, over='slope', pull=1.),
    LOUD=dict(rail=(-25, 25), over='free', pull=4), STIFF=dict(rail=(1e-6, .08), log=True, over='curve', pull=.1),
    LOSS0=dict(rail=(.02, 60), log=True, over='free', pull=.35), LOSS1=dict(rail=(1e-3, 60), log=True, over='curve', pull=.5), LOSS2=dict(rail=(1e-4, 40), log=True, over='curve', pull=.5),
    PLACE=dict(rail=(.03, .5), over='curve', pull=.03), WIDTH=dict(rail=(.0005, .15), log=True, over='slope', pull=.5),
    TWOG=dict(rail=(0, .8), over='slope', pull=.2), TWOR=dict(rail=(.05, 1.5), log=True), TWOC=dict(rail=(-4, 4), over='slope', pull=.7),
)


def string(rec, struck, **k):
    """A stiff string, struck or plucked, over a board (or into a pickup)."""
    s = {n: MALLET[n] for n in (MALLET if struck else LOOSE + ('TAU',))}
    s.update(STRINGS)
    if struck: s['VLO'] = dict(rail=(.004, .7), log=True, over='curve', pull=.5); s['LIGHT'] = dict(rail=(.0001, 6), log=True, over='slope')  # (a treble hammer outweighs its strings)
    d = dict(shape='STRING', recordings=rec if isinstance(rec, list) else [rec], search=s, board=True, levels='played', blows=[],
             begin=dict(FIRM=.12, VLO=.06, TAU=[3.5, .8] if struck else .12, FELT=2.8, LIGHT=[.02, .15], NDB=-30, NHZ=[600, 2500], NMS=30, TDB=-30, THZ=160, TMS=150, PLUCK=0 if struck else 1,
                        PLACE=.12 if struck else [.12, .3], WIDTH=[.004, .02], TWOG=.15, TWOR=.3, TWOC=.3, RISE=2.))
    d['begin'].update(k.pop('begin', {}))
    if struck: d['starts'] = [dict(FELT=[2.2, 6], TAU=[3.5, .6], LIGHT=[.1, .7], VLO=.03), dict(FELT=[3.5, 8], TAU=[2.2, .8], LIGHT=[.3, .8], VLO=.1, HYST=.2, FIRM=.05), dict(FELT=[8, 2.5], TAU=[1.6, .5], LIGHT=[.6, 1.2], VLO=[.08, .2], HYST=.2)]
    d.update(k)
    if 'EAR' in d['begin']: s['EAR'] = dict(rail=(.04, .5), over='slope', pull=.05)
    return d


INSTRUMENTS = dict(
    tine=reeded('TINE', 'tine', expect=[1, (1.75, 1.55, 1.36), (7.5, 7.3, 7.3), 20.5], near=.07, only=True, unheard=-30, blows=['5', '4', '3', '2'], levels='each'),
    reed=reeded('REED', 'reed', expect=[1, 6.4, 17.6], near=.03, only=True, unheard=-30, blows=['pp', 'mp', 'f'], levels='each'),
    pluckreed=reeded('REED', 'pluckreed', expect=[1, 6.3, 17.6], near=.03, only=True, unheard=-30, blows=['P'], levels='each'),
    harpsi=string(['harpsi-unk'], False),
    flemish=string(['harpsi-flemish'], False),
    # (no recording of an electric clavichord was found: the shipped sample's three zones, and the instrument's build)
    clav=string('ui:CLAV', False, given=True, levels='each', hear=.35, begin=dict(EAR=[.12, .3], PLACE=.03, TAU=.15, LOSS0=[1.2, 4], LOSS1=[.6, 2], LOSS2=.02, STIFF=[1.5e-4, 1.2e-3], VLO=.05, RISE=.05), gainpull=6),
    egrand=string('egrand', True, levels='each', blows=['PP', 'MP', 'F']),
    upright=string('upright', True, blows=['v0', 'v1', 'v2'], hear=4.9),
    grand=string('grand', True, blows=['v1', 'v4', 'v8', 'v12'], hear=4.9),
    marimba=tube(bar('marimba', expect=[1, 3.95, 9.9], least=.07, slant=.4)),
    vibes=tube(bar('vibes', expect=[1, 4.0, 10.0], seconds=6, least=.07, slant=.4)),
    xylo=tube(bar('xylo', expect=[1, 3.0, 6.3], least=.07, slant=.4)),
    glock=bar('glock', expect=[1, (3.32, 3.03, 2.75), (7.26, 5.85, 4.6), (11.37, 6.1, 3.55), (16.6, 13.4, 10.5)], near=.05, least=.07, slant=.4, avoid=(.9, 1.1)),
    crotale=bar('crotale', expect=[1, (2.157, 2.034, 1.93), (3.775, 3.494, 3.22), (5.757, 5.276, 4.8), (8.06, 7.35, 6.7), (6.65, 6.3, 5.9), (10.67, 9.8, 9.0), 3.05], near=.03, least=.1, slant=.3, hear=4.9, avoid=(.9, 1.1)),
    chimes=bar('chimes', expect=[1, 1.23, 2.005, (2.965, 2.945, 2.92), (4.09, 4.03, 3.95), (5.36, 5.24, 5.07), (6.77, 6.56, 6.3), (8.29, 7.97, 7.6), (9.92, 9.5, 9.0), .634, (11.63, 11.0, 10.4)], near=.025, only=True, unheard=-60, blows=['v2'], hear=4.9),
    celesta=tube(bar('celesta', expect=[1, 2.75, 5.4, 8.9], only=True, near=.03, blows=[], levels='layer', seconds=6)),
    # (nor of a music box: the shipped sample's three zones)
    musicbox=plucked(bar('ui:MUSIC BOX', expect=[1, 6.27, 17.55], near=.04, only=True, unheard=-35, blows=[], levels='each', starts=[])),
    pan=swells(bar('pan', blows=['1', '2', '3', '3a', '4'], levels='each', expect=[1, 2.01, 3.01, 4.03, 5.03, 6.05, 8.05, 1.33, .752, 7.0], only=True, unheard=-60)),
    kalimba=plucked(bar('kalimba', expect=[1, 6.1, 1.24, 1.97, 3.0, 4.8, 1.76, .81], near=.05, only=True, unheard=-60, blows=[], levels='each', starts=[])),
)

# The damper once the key is up: the 60 dB decay at the bottom and the top of the keyboard, in seconds. The plucked reed piano's from its
# recorded releases, the harpsichord's and the vibraphone's from theirs; the tine piano's from its sampler's notes. What has no damper rings on.
RINGS = [40, 40]
RELEASE = dict(tine=[.5, .22], reed=[.3, .15], pluckreed=[.2, .2], clav=[.12, .07], harpsi=[.6, .3], egrand=[.35, .2], upright=[.45, .22], grand=[.4, .2], vibes=[.9, .7], celesta=[.5, .25],
               marimba=RINGS, xylo=RINGS, glock=RINGS, crotale=RINGS, chimes=[6, 6], musicbox=RINGS, kalimba=RINGS, pan=RINGS)
LETGO = dict(harpsi=-33)  # (measured: the jack's fall against its note, 59 keys)
