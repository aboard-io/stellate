"""PLUCK LAB: the instruments there is no open recording of (docs/GUITAR.md): a mandolin, an oud, a koto, a hammered dulcimer, a shamisen.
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
)


def shift(grid_hz, v, s): # what a box s times smaller has at f is what this one has at f / s
    return np.interp(np.log2(grid_hz / s), np.log2(grid_hz), v)


def build(n):
    d = I[n]; R = relative(d['frm']); P = {k: (np.array(v, float) if len(v) > 1 else v[0]) for k, v in R.items()}; s = d['size']; ns = len(d['open']); Ls = d['L'] if isinstance(d['L'], list) else [d['L']] * ns
    T, B = zip(*[string(k, L, m, c, d['E']) for k, L, m, c in zip(d['open'], Ls, d['mu'], d['core'])])
    pick = lambda a: np.array([a[i] for i in d['of']]) if d['of'] else np.interp(d['open'], R['open'][:int(R['strings'][0])], a[:int(R['strings'][0])])
    own = R['open'][:int(R['strings'][0])]; oL = R['len'][:len(own)] if R['every'][0] else [R['scale'][0]] * len(own)
    for k in ('la', 'lb', 'lc', 'w', 'gain'): P[k] = pick(np.array(R[k]))
    if 'strings' in d: # (strings of another relative's stuff)
        S = relative(d['strings'])
        for k in ('la', 'lb', 'lc'): P[k] = pick(np.array(S[k]))
    if 'buzz' in d: P['buzz'] = d['buzz']
    P['la'] = P['la'] * d['lossUp']; P['lb'] = P['lb'] * d['lossUp'] * (2.2 if d['E'] == TETRON else 1)
    P['gain'] = P['gain'] * .3; P['B0'] = np.array(B); P['open'] = d['open']; P['strings'] = ns; P['scale'] = Ls[0]; P['frets'] = d['frets']; P['every'] = d.get('every', 0); P['len'] = Ls if d.get('every') else []
    P['G'] = shift(GHZ, P['G'], s) * s; P['H'] = shift(HHZ, P['H'], s); P['R'] = shift(GHZ, P['R'], s)
    if P['nMode']: P['mHz'] = np.array(P['mHz'][:int(P['nMode'])]) * s; P['mLoss'] = np.array(P['mLoss'][:int(P['nMode'])]) * s; P['mG'] = np.array(P['mG'][:int(P['nMode'])]) * s; q = P['mHz'] < 15000; P['mHz'], P['mLoss'], P['mG'] = P['mHz'][q], P['mLoss'][q], P['mG'][q]
    P['pluckM'] = d['pluck'] if not d.get('every') else P['pluckM'] * .8
    P['fc'] = np.array(P['fc']) * d['fc']; P['course'], P['courseCents'] = d['course'], d['courseCents']; P['struck'] = d.get('struck', 0)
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


def full(d, P): return fit.full(dict(name='derived', model=d['model'], open=d['open'], scale=P['scale'], frets=d['frets'], every=d.get('every'), len=P['len'], course=d['course'], symp=.6 if d.get('every') else .8, relLoss=dict(koto=4, dulcimer=2).get(n_of(d), 28), relMs=40 if d.get('every') else 22), P)


def run(n):
    d, P = build(n); J = dict(name=n, model=d['model'], open=d['open'], frets=d['frets'], every=d.get('every'), scale=P['scale'], len=P['len'], course=d['course']); ref = samples(d['sample'], *d['key']) if d['sample'] else []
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
