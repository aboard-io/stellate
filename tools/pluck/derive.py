"""PLUCK LAB: the instruments there is no open recording of (docs/GUITAR.md): a mandolin, an oud, a koto, a hammered dulcimer, a shamisen, and fifteen more.
Each is worked out: its strings from their gauge, tension and length (tension, stiffness), its losses and its box from the
nearest relative this lab has fitted, the box scaled in size (a box s times smaller has every mode s times higher, at the
same Q, and moves s squared times more). What then is not known (the pick's hardness, how much the bridge takes, the noise)
is six numbers, set by the machine's own sample of the instrument where it has one (ui/samples.json, FluidR3: three short
notes, a check on the ear and no more) and by its relative's where not.
  python tools/pluck/derive.py mandolin oud koto dulcimer"""
import json, os, sys, wave, numpy as np
from scipy.signal import resample_poly
import lab, fit
from fit import HHZ, GHZ
HERE = os.path.dirname(os.path.abspath(__file__)); PI = np.pi


def relative(n):
    for f in (os.path.join(HERE, 'fitted', n + '.json'), os.path.join(lab.LAB, 'fit_%s.json' % n)):
        if os.path.exists(f): return json.load(open(f))['prof']
    raise SystemExit('no fit of ' + n)


def string(key, L, mu, core, E): # tension, stiffness
    f = 440 * 2 ** ((key - 69) / 12); T = mu * (2 * L * f) ** 2; return T, PI ** 3 * E * core ** 4 / (64 * T * L * L)
wire = lambda d, rho=7850: rho * PI / 4 * d * d
STEEL, NYLON, TETRON = 2.05e11, 4.5e9, 8e9

I = dict(
    # J74 strings: .011 and .015 plain, .026 and .040 wound; an f-hole or A box, its air near 195 Hz where a dreadnought's is near 100
    mandolin=dict(model=10, frm='steel', of=[2, 3, 4, 5], size=1.9, open=[55, 62, 69, 76], L=.352, frets=20, mu=[5.5e-3, 2.36e-3, wire(.381e-3), wire(.279e-3)], core=[.45e-3, .35e-3, .381e-3, .279e-3], E=STEEL,
                  pluck=.075, fc=1.6, course=2, courseCents=5, lossUp=1., sample='MANDOLIN', key=(55, 88)),
    # an Arabic oud, C F A D G C, nylon and wound silk in pairs, a wide bowl; no frets: the finger itself stops the string
    oud=dict(model=11, frm='nylon', of=[0, 0, 1, 2, 4, 5], size=1.05, open=[36, 41, 45, 50, 55, 60], L=.585, frets=16, mu=[7.0e-3, 5.0e-3, 3.4e-3, 2.1e-3, wire(.9e-3, 1140), wire(.71e-3, 1140)], core=[.55e-3, .5e-3, .45e-3, .4e-3, .9e-3, .71e-3], E=NYLON,
             pluck=.085, fc=1.7, course=2, courseCents=4, lossUp=1.15, fretLoss=[1.6, 1.2], sample=None, key=(38, 72)),
    # thirteen strings of one gauge on moving bridges, tetron, an ivory pick by the fixed bridge; the long paulownia box
    koto=dict(model=12, frm='dantranh', of=None, size=.62, open=[50, 57, 64, 71, 78, 86], L=[1.25, .98, .72, .52, .38, .26], every=1, mu=[wire(1.75e-3, 1380)] * 6, core=[1.75e-3] * 6, E=TETRON, frets=0,
              pluck=.05, fc=.9, course=1, courseCents=0, lossUp=1.6, sample='KOTO', key=(48, 80), early=.35), # (its sample is looped from there: it says nothing of the decay. fall: a sample that does, how far to follow it)
    # courses of three plain steel strings, struck by light wooden hammers an eighth of the way along; a shallow flat box
    dulcimer=dict(model=13, frm='dantranh', of=None, size=1.6, open=[43, 52, 61, 70, 79, 90], L=[.86, .74, .56, .41, .29, .17], every=1, mu=[wire(d) for d in (1.0e-3, .66e-3, .56e-3, .5e-3, .46e-3, .43e-3)], core=[.55e-3, .66e-3, .56e-3, .5e-3, .46e-3, .43e-3], E=STEEL, frets=0,
                  pluck=.05, fc=.7, course=3, courseCents=3, lossUp=1., struck=1, sample='DULCIMER', key=(45, 96)),
    # three strings of twisted silk over a bridge on a tight skin, a banjo's head two thirds the size; a broad plectrum that
    # comes down on the skin as it passes the string; no frets. The lowest string has no nut of its own and lies on the neck's
    # edge: the sawari. Gauges and lengths are a nagauta player's
    shamisen=dict(model=19, frm='banjo', strings='nylon', of=[3, 4, 5], size=1.45, open=[48, 53, 60], L=.79, frets=26, mu=[wire(.9e-3, 1330), wire(.66e-3, 1330), wire(.5e-3, 1330)], core=[.5e-3, .4e-3, .3e-3], E=6e9,
                  pluck=.11, fc=1.6, course=1, courseCents=0, lossUp=1., fretLoss=[1., .8], buzz=[1.2, 4, .04, .012, .05, .15], sample='SHAMISEN', key=(54, 84), early=.3, fall=.5, skin=800),
    # From here T is each string's tension in newtons, its weight follows from the pitch; no recording of any of these was to
    # be had, so nothing is set by ear or by a sample. octave: the second string of a course so many semitones off the first
    # four strings A D E A, steel under nylon, over thirty frets; false nails; a solid back and a thin top, no hole
    pipa=dict(model=20, frm='steel', of=[2, 3, 4, 5], size=2.1, open=[45, 50, 52, 57], L=.70, frets=31, T=[70, 75, 70, 75], core=[.30e-3, .28e-3, .28e-3, .30e-3], E=STEEL,
              pluck=.07, fc=1.3, lossUp=1.3, fretLoss=[1.2, .6], lean=2.5),
    # the court's tuning E B e a (hyojo), twisted silk, a broad wooden plectrum that comes down on the belly; four or five
    # tall frets as wide as a finger: the string lies along the top of one and buzzes on it (sawari)
    biwa=dict(model=21, frm='steel', of=[1, 2, 3, 4], strings='nylon', size=1.6, open=[40, 47, 52, 57], L=.80, frets=22, T=[55, 55, 50, 50], silk=1330, twist=.55, E=6e9,
              pluck=.12, fc=1.5, lossUp=1.15, fretLoss=[1.2, .8], buzz=[1.0, 5, .035, .010, .05, .12], noise=9, lean=2),
    # seven strings over a long lacquered board, no frets and no bridge but its end: the thumb's nail or flesh stops and slides
    guqin=dict(model=22, frm='dantranh', of=None, size=.55, open=[36, 38, 41, 43, 45, 48], L=1.10, frets=36, T=[62, 62, 60, 60, 58, 58], core=[.45e-3, .42e-3, .38e-3, .36e-3, .34e-3, .30e-3], E=STEEL,
               pluck=.08, fc=.75, lossUp=1.6, holds=1, fretLoss=[1.6, .9], lean=-1, noise=8), # (silk, or steel under nylon, plucked by flesh and nail near the bridge: a crisp start that soon goes dark. A thumb on lacquer holds a string less firmly than a fret does, so a stopped note dies sooner than an open one. As dark and as long as a first guess had it, it was a fretless bass)
    # twenty-one strings on moving bridges, steel under nylon, false nails near the fixed bridge, a paulownia box
    guzheng=dict(model=23, frm='dantranh', of=None, size=.8, open=[38, 50, 62, 69, 74, 86], L=[1.10, .92, .68, .55, .45, .25], every=1, T=[110, 100, 90, 85, 80, 75], core=[.42e-3, .37e-3, .33e-3, .31e-3, .29e-3, .25e-3], E=STEEL, frets=0,
                 pluck=.05, fc=1.05, lossUp=.9),
    # three strings to a note, nylon, two picks on rings; the bridge stands on fish skin, which takes the sound fast and is loud
    qanun=dict(model=24, frm='dantranh', of=None, size=1.35, open=[45, 55, 64, 72, 79, 88], L=[.88, .70, .50, .36, .26, .16], every=1, T=[48, 48, 46, 44, 42, 40], silk=1140, twist=1, E=NYLON, frets=0,
               pluck=.05, fc=1.3, course=3, courseCents=3, lossUp=.6, holds=.5, lean=1.5),
    # C F A D in pairs, the two low ones with an octave; a deep bowl, a long neck, a thin pick
    bouzouki=dict(model=25, frm='steel', of=[2, 3, 4, 5], size=1.6, open=[48, 53, 57, 62], L=.67, frets=26, T=[68, 66, 66, 66], core=[.42e-3, .34e-3, .35e-3, .26e-3], E=STEEL,
                  pluck=.075, fc=1.5, course=2, courseCents=4, lossUp=1., octave=[12, 12, 0, 0], lean=1.5),
    # the Cuban three: G in octaves, C in unison, E in octaves; a hard pick by the bridge
    tres=dict(model=26, frm='steel', of=[2, 3, 5], size=1.3, open=[55, 60, 64], L=.56, frets=20, T=[72, 72, 70], core=[.40e-3, .42e-3, .34e-3], E=STEEL,
              pluck=.065, fc=1.6, course=2, courseCents=4, lossUp=1., octave=[12, 0, -12], lean=1.2),
    # D G B D in steel on a box as small as a ukulele's
    cavaquinho=dict(model=27, frm='ukulele', of=[0, 1, 2, 3], strings='steel', stringsOf=[3, 4, 4, 5], size=1., open=[62, 67, 71, 74], L=.335, frets=17, T=[56, 56, 54, 52], core=[.30e-3, .36e-3, .28e-3, .24e-3], E=STEEL,
                    pluck=.06, fc=1.8, lossUp=1.1),
    # five pairs of nylon, G C E A E, the middle one in octaves, the lowest note in the middle; a small round-backed box
    charango=dict(model=28, frm='ukulele', of=[0, 1, 2, 3, 3], size=1.1, open=[67, 72, 76, 69, 76], L=.37, frets=18, T=[42, 42, 40, 42, 40], silk=1140, twist=1, E=NYLON,
                  pluck=.09, fc=1.5, course=2, courseCents=5, lossUp=1., octave=[0, 0, -12, 0, 0], lean=0.7),
    # the long-necked saz: A D G, thin steel at a low pull, the first pair with a wound octave under it; a flake of cherry bark
    saz=dict(model=29, frm='steel', of=[4, 3, 4], size=1.6, open=[57, 50, 55], L=.80, frets=25, T=[42, 40, 42], core=[.23e-3, .28e-3, .25e-3], E=STEEL,
             pluck=.10, fc=1.7, course=2, courseCents=5, lossUp=1., holds=.85, octave=[-12, 0, 0], lean=2),
    # gut: six stopped strings, and eight that run on past them to a second pegbox, a step apart, never stopped
    theorbo=dict(model=30, frm='nylon', of=None, size=.95, open=[31, 41, 45, 50, 57, 69], L=[1.65, 1.40, .89, .89, .74, .40], every=1, T=[34, 34, 36, 36, 36, 36], silk=1300, twist=.7, E=5e9, frets=0,
                 pluck=.13, fc=1.0, lossUp=1.1, lean=1.5),
    # a cello plucked by the finger: no fret, and flesh for a nut. The box is the bass's, smaller
    cello=dict(model=31, frm='upright', of=[0, 1, 2, 3], size=1.7, open=[36, 43, 50, 57], L=.69, frets=28, T=[132, 132, 138, 160], core=[.60e-3, .50e-3, .45e-3, .42e-3], E=STEEL * .5,
               pluck=.17, fc=1.5, lossUp=1., fretLoss=[2.6, 1.6], lean=0.8),
    # open G, a steel bar for a fret, finger picks; an aluminium cone under the bridge in place of a top
    resonator=dict(model=32, frm='banjo', body='cone', of=None, strings='steel', stringsOf=[0, 1, 2, 3, 4, 5], size=.72, open=[43, 47, 50, 55, 59, 62], L=.635, frets=26, T=[110, 110, 110, 105, 80, 80], core=[.50e-3, .45e-3, .40e-3, .36e-3, .41e-3, .36e-3], E=STEEL,
               pluck=.075, fc=1.3, lossUp=.7, holds=.27, fretLoss=[.12, .06]),
    # E9's strings, a bar and a pickup, no box to speak of
    pedalsteel=dict(model=33, frm='electric', of=[1, 2, 3, 4, 5, 5], size=1., open=[47, 52, 56, 59, 64, 68], L=.61, frets=30, T=[125, 125, 125, 130, 130, 125], core=[.50e-3, .46e-3, .44e-3, .43e-3, .35e-3, .28e-3], E=STEEL,
                    pluck=.12, fc=.9, lossUp=.55, fretLoss=[.1, .05], lean=-2.5), # (and a tone control half down)
    # one thin wire over a small goatskin on a gourd, struck by the first finger's nail
    tumbi=dict(model=34, frm='banjo', of=[3], size=1.9, open=[60], L=.50, frets=16, T=[40], core=[.30e-3], E=STEEL,
               pluck=.07, fc=1.6, lossUp=.9, fretLoss=[1., .5], lean=2, holds=.25),
)


def weigh(d, Ls): # a string's weight from its tension; one of a single stuff is as thick as that makes it
    if 'T' not in d: return
    d['mu'] = [T / (2 * L * 440 * 2 ** ((k - 69) / 12)) ** 2 for T, L, k in zip(d['T'], Ls, d['open'])]
    if 'silk' in d: d['core'] = [d['twist'] * float(np.sqrt(4 * m / (PI * d['silk']))) for m in d['mu']] # (twist: how far it bends as one rod)


def shift(grid_hz, v, s): # what a box s times smaller has at f is what this one has at f / s
    return np.interp(np.log2(grid_hz / s), np.log2(grid_hz), v)


def cone():
    """a resonator's box: the air behind the coverplate's holes, and a spun aluminium cone 24 cm across. Light, stiff and nearly
    without loss, so it speaks loudest between 500 Hz and 2 kHz, where a wooden top has fallen away, in many narrow peaks (the
    bark). Where the strong modes lie and how high they stand is a guess; the many small ones between are what a thin shell has"""
    import random; r = random.Random(32)
    strong = [(118, 6, -6), (190, 7, -4), (292, 9, -2), (415, 11, 1), (560, 12, 4), (735, 13, 4), (980, 14, 6), (1290, 15, 7), (1700, 16, 7), (2280, 17, 2), (3050, 18, -5)]
    shape = lambda f: float(np.interp(np.log2(f), np.log2([90, 200, 400, 600, 1300, 2200, 4000, 8000]), [-26, -20, -13, -7, -4, -6, -14, -26]))
    m = strong + [(f, r.uniform(16, 30), shape(f) + r.uniform(-5, 3)) for f in (135 * 58 ** ((i + r.uniform(.1, .9)) / 69) for i in range(69))]
    sign = [(-1) ** i for i in range(len(strong))] + [r.choice((-1, 1)) for _ in range(69)] # (two neighbours of opposite sign leave no hole between them)
    hz, q, db, sign = map(np.array, zip(*sorted((*a, b) for a, b in zip(m, sign)))); loss = PI * hz / q
    return hz, loss, 2 * loss * 10 ** (db / 20) * sign


def build(n):
    d = I[n]; R = relative(d['frm']); P = {k: (np.array(v, float) if len(v) > 1 else v[0]) for k, v in R.items()}; s = d['size']; ns = len(d['open']); Ls = d['L'] if isinstance(d['L'], list) else [d['L']] * ns
    weigh(d, Ls); T, B = zip(*[string(k, L, m, c, d['E']) for k, L, m, c in zip(d['open'], Ls, d['mu'], d['core'])])
    pick = lambda a, of=None: np.array([a[i] for i in of or d['of']]) if of or d['of'] else np.interp(d['open'], R['open'][:int(R['strings'][0])], a[:int(R['strings'][0])])
    own = R['open'][:int(R['strings'][0])]; oL = R['len'][:len(own)] if R['every'][0] else [R['scale'][0]] * len(own)
    for k in ('la', 'lb', 'lc', 'w', 'gain'): P[k] = pick(np.array(R[k]))
    if 'strings' in d: # (strings of another relative's stuff)
        S = relative(d['strings'])
        for k in ('la', 'lb', 'lc'): P[k] = pick(np.array(S[k]), d.get('stringsOf'))
    if 'buzz' in d: P['buzz'] = d['buzz']
    P['la'] = P['la'] * d['lossUp']; P['lb'] = P['lb'] * d['lossUp'] * (2.2 if d['E'] < 1e10 and d['frm'] == 'dantranh' else 1)
    P['gain'] = P['gain'] * .3; P['B0'] = np.array(B); P['open'] = d['open']; P['strings'] = ns; P['scale'] = Ls[0]; P['frets'] = d['frets']; P['every'] = d.get('every', 0); P['len'] = Ls if d.get('every') else []
    P['G'] = shift(GHZ, P['G'], s) * s; P['H'] = shift(HHZ, P['H'], s); P['R'] = shift(GHZ, P['R'], s)
    P['G'] = P['G'] * d.get('holds', 1); P['burstDb'] = np.array(P['burstDb']) + d.get('noise', 0); P['octave'] = d.get('octave', [])
    if 'lean' in d: # (dB an octave about 1 kHz, from 250 Hz to 6 kHz: a stiffer, thinner or smaller box than its relative's gives more of the top)
        lean = lambda f: d['lean'] * np.log2(np.clip(f, 250, 6000) / 1000); P['H'] = P['H'] + lean(HHZ)
        if P['nMode']: P['mG'] = np.array(P['mG'], float); m_ = int(P['nMode']); P['mG'][:m_] *= 10 ** (lean(np.array(P['mHz'][:m_], float) * s) / 20)
    if P['nMode']: P['mHz'] = np.array(P['mHz'][:int(P['nMode'])]) * s; P['mLoss'] = np.array(P['mLoss'][:int(P['nMode'])]) * s; P['mG'] = np.array(P['mG'][:int(P['nMode'])]) * s; q = P['mHz'] < 15000; P['mHz'], P['mLoss'], P['mG'] = P['mHz'][q], P['mLoss'][q], P['mG'][q]
    if d.get('body') == 'cone': P['mHz'], P['mLoss'], P['mG'] = cone(); P['nMode'] = len(P['mHz'])
    P['pluckM'] = d['pluck'] if not d.get('every') else P['pluckM'] * .8
    P['fc'] = np.array(P['fc']) * d['fc']; P['course'], P['courseCents'] = d.get('course', 1), d.get('courseCents', 0); P['struck'] = d.get('struck', 0)
    P['fc'][0], P['fc'][2] = P['fc'][1] * .45, min(P['fc'][2], P['fc'][1] * 2.2); P['lev'] = [P['lev'][1] - 11, P['lev'][1], P['lev'][1] + 5] # (a relative's extremes are its player's, not the instrument's)
    if d.get('struck'): P['steep'], P['pluckM'], P['follow'] = 2.2, d['pluck'], 1
    if 'fretLoss' in d: P['fretLoss'] = d['fretLoss']
    print('==', n, 'from', d['frm'], '| tension', ' '.join('%.0f' % t for t in T), 'N | stiffness', ' '.join('%.1e' % b for b in B)); return d, P


def samples(name, lo, hi):
    J = [z for z in json.load(open(os.path.join(lab.ROOT, 'ui/samples.json'))) if z['name'] == name and lo <= z['root'] <= hi]
    w = wave.open(os.path.join(lab.ROOT, 'ui/samples.wav')); out = []
    for z in J:
        w.setpos(z['offset']); x = np.frombuffer(w.readframes(z['len']), '<i2') / 32768.; x = resample_poly(x, 3, 2); x = x[:int(.92 * len(x))]
        i = int(np.argmax(np.abs(x) > .02 * np.abs(x).max())); x = np.concatenate([np.zeros(480), x[max(0, i - 24):]]).astype(np.float32)
        out.append(dict(key=z['root'], vel=.63, x=x, len=(len(x) - 480) / 48000, cents=-z.get('tune', 0) * 0))
    return out


n_of = lambda d: next(k for k in I if I[k] is d)


def full(d, P): return fit.full(dict(name='derived', model=d['model'], open=d['open'], scale=P['scale'], frets=d['frets'], every=d.get('every'), len=P['len'], course=d.get('course', 1), symp=.6 if d.get('every') else .8, relLoss=dict(koto=4, dulcimer=2).get(n_of(d), 28), relMs=40 if d.get('every') else 22), P)


def run(n):
    d, P = build(n); J = dict(name=n, model=d['model'], open=d['open'], frets=d['frets'], every=d.get('every'), scale=P['scale'], len=P['len'], course=d.get('course', 1)); ref = samples(d['sample'], *d['key']) if d.get('sample') else []
    for r in ref: r['len'] = min(r['len'], d.get('early', 9))
    sig = np.array([.7 if 'skin' in d else .5, 1., d.get('fall', 0. if 'early' in d else .6), 5, 2., 5])

    def apply(x):
        z = x[:6] * sig; Q = dict(P); Q['fc'] = np.clip(np.array(P['fc']) * np.exp(z[0]), 100, 20000); Q['w'] = np.array(P['w']) * np.exp(z[1]); Q['la'] = np.array(P['la']) * np.exp(z[2]); Q['lb'] = np.array(P['lb']) * np.exp(z[2]); Q['lc'] = np.array(P['lc']) * np.exp(z[2])
        if P.get('burstDb') is not None: Q['burstDb'] = np.clip(np.array(P['burstDb']) + z[3], -120, -14)
        Q['R'] = np.minimum(np.array(P['R']) + z[5], 0)
        t = z[4] * np.log2(HHZ / 1000)
        if 'skin' in d: t = t - 8 * max(1 + x[6], 0) * np.maximum(np.log2(d['skin'] * np.exp(.35 * x[7]) / HHZ), 0) # (under its lowest mode a small tight skin moves little air)
        Q['H'] = P['H'] + t
        if P['nMode']: Q['mG'] = P['mG'] * 10 ** (np.interp(np.log(P['mHz']), np.log(HHZ), t) / 20)
        return Q
    if ref:
        from drumfit import polish
        dims = 8 if 'skin' in d else 6
        sc = lambda Q: fit.score(J, ref, full(d, Q), tag='_drv'); print('  against the sample, as worked out:', fit.summary(sc(P)))
        _, _, x = polish(lambda x: float(np.mean([min(q['E'] + .25 * q['ATT'], 25) for q in sc(apply(x))]) + .08 * (x ** 2).sum()), np.zeros(dims), np.arange(dims), 110 if dims == 6 else 220); P = apply(x)
        a = fit.summary(sc(P)); print('  with the six numbers set:         ', a, '| pick x%.2f bridge x%.2f strings x%.2f noise %+.0f dB tilt %+.1f dB/oct slow %+.0f dB' % tuple([*np.exp(x[:3] * sig[:3]), x[3] * 5, x[4] * 2, x[5] * 5]), '| under %.0f Hz %.0f dB an octave down' % (d['skin'] * np.exp(.35 * x[7]), 8 * max(1 + x[6], 0)) if dims == 8 else '')
    else: a = 'no recording'
    fit.loudness(dict(J, loud=-26), [], P)
    json.dump(dict(name=n, model=d['model'], notes=[len(ref), 0], note='worked out from its strings and %s\'s box and losses%s' % (d['frm'].upper(), ', some numbers set by the machine\'s own sample' if ref else '; no recording'), before=None, after=a, prof=full(d, P)), open(os.path.join(HERE, 'fitted', n + '.json'), 'w'))


if __name__ == '__main__':
    for n in sys.argv[1:] or I: run(n)
