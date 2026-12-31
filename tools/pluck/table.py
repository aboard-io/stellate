"""PLUCK LAB: the fits into C++. Writes src/stellate88/GuitarTables.h from tools/pluck/fitted/NAME.json, or, for an instrument
this lab has not bettered, from tools/guitar/fitted/NAME.json (tools/guitar_fit.mjs); and StruckTables.h from the skins'.
  python tools/pluck/table.py [--guitars] [SKIN...]    (some skins: their rows alone are written again)"""
import json, os, re
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
GUITARS = ['nylon', 'steel', 'electric', 'bass', 'picked', 'upright', 'harp', 'ukulele', 'banjo', 'sitar', 'mandolin', 'oud', 'koto', 'dulcimer',
           'muted', 'harmonics', 'fretless', 'slap', 'pop', 'shamisen',
           'pipa', 'biwa', 'guqin', 'guzheng', 'qanun', 'bouzouki', 'tres', 'cavaquinho', 'charango', 'saz', 'theorbo', 'cello', 'resonator', 'pedalsteel', 'tumbi']
NAMES = dict(picked='PICKED', pedalsteel='PEDAL STEEL')
LEN = dict(gainUp=6, octave=6, buzz=6, open=6, B0=6, la=6, lb=6, lc=6, w=6, gain=6, G=49, H=217, R=49, fc=3, lev=3, bHz=6, bQ=6, bDb=6, fretLoss=2, feed=5, burstDb=7, burstDyn=3, mHz=96, mLoss=96, mG=96, len=6)
ORDER = ['strings', 'open', 'scale', 'frets', 'B0', 'la', 'lb', 'lc', 'w', 'gain', 'G', 'hG', 'H', 'R', 'polCents', 'pluckM', 'fc', 'lev', 'nBody', 'bHz', 'bQ', 'bDb', 'pickupM', 'pickHz', 'pickQ',
         'symp', 'relLoss', 'relMs', 'burstDb', 'burstMs', 'burstDyn', 'riseK', 'nMode', 'mHz', 'mLoss', 'mG', 'course', 'courseCents', 'under', 'wide', 'blur', 'follow', 'fretLoss', 'steep', 'feed', 'struck', 'glide', 'every', 'len', 'buzz', 'octave', 'gainUp']
INT = {'strings', 'frets', 'nBody', 'nMode', 'course'}


NEW = dict(steep=1, feed=[0, 0, 0, 1], struck=0, under=0, wide=0, blur=0, follow=0, fretLoss=[0, 0], glide=0, every=0, len=[], course=1, courseCents=0, buzz=[], octave=[], gainUp=[])  # (what an older fit has not got)


def num(v, k=''):
    if k in INT: return '%d' % v
    s = '%.4g' % v
    return s


def arr(a, n, k=''):
    a = [num(v) for v in a]
    while a and a[-1] == '0': a.pop()   # (the rest are nothing by themselves)
    return '{ ' + ', '.join(a) + ' }' if a else '{}'


def old(name):
    f = os.path.join(ROOT, 'tools/guitar/fitted', name + '.json')
    if not os.path.exists(f): return None
    j = json.load(open(f)); p = dict(j['prof']); b = p.pop('body')
    p.update(nBody=len(b), bHz=[x[0] for x in b], bQ=[x[1] for x in b], bDb=[x[2] for x in b], nMode=0, mHz=[], mLoss=[], mG=[], course=1, courseCents=0, steep=1, feed=[0, 0, 0, 1], struck=0, under=0, wide=0, blur=0, follow=0, fretLoss=[0, 0], glide=0, every=0, len=[], buzz=[], octave=[], gainUp=[])
    p.setdefault('burstDb', [-200] * 7); p.setdefault('burstMs', 8); p.setdefault('burstDyn', [0, 0, 0]); p.setdefault('riseK', 1)
    return p, 'tools/guitar_fit.mjs, ' + j['note']


def profile(g):
    """Final controls, including evenness corrections and playing setup."""
    f = os.path.join(ROOT, 'tools/pluck/fitted', g + '.json')
    if os.path.exists(f):
        with open(f) as src:
            j = json.load(src)
        p = dict(NEW, **{k: (v if k in LEN else v[0]) for k, v in j['prof'].items()})
        if 'even' in j: p.update(j['even'])
        else: print(g, 'not evened: python even.py --fix', g)
        note = j.get('note') or '%d notes fitted, %d held out' % tuple(j['notes'])
    else:
        r = old(g) or old('steel'); p, note = r if old(g) else (r[0], 'NOT FITTED: STEEL')
    # Playing setup over the measured response. Swing, obstacle, gap,
    # reach, loss and softness (Guitar.h).
    if g == 'upright':
        opens = [28, 33, 38, 43]
        # Keep the bridge losses and stiffness at a given pitch
        # when the measured strings move to their new open pitches.
        for i, key in enumerate(opens):
            ratio = 2 ** ((key - p['open'][i]) / 12)
            p['w'][i] *= ratio
            p['B0'][i] *= ratio ** 2
        p['open'] = opens
        p['gain'] = [6.02, .78, 1.45, 1.48]
        p['gainUp'][0] = -1.55
    if g == 'slap':
        p['buzz'] = [.76, 1, 1.7, 0, .04, .07]
        # Allow for the energy lost to the frets on hard strokes.
        p['lev'][2] += 1.0
        for i in range(int(p['strings'])): p['gain'][i] += .48
    if g == 'pop': p['buzz'] = [.75, 1, 1.7, 0, .03, .15]
    if g == 'fretless': p['buzz'] = [.84, 2, 1.7, .06, .01, 4.5]
    if g in ('slap', 'pop'): p['fc'][2] *= 1.12
    if g == 'dulcimer': p['fc'][2] = 2200
    return p, note


def guitar_rows():
    rows = [(g, *profile(g)) for g in GUITARS]
    out = ['// GUITAR\'s instruments (Guitar.h Prof), written by python tools/pluck/table.py from tools/pluck/fitted/*.json and, where that',
           '// has none, tools/guitar/fitted/*.json (docs/GUITAR.md). Generated: never edit by hand. Included by Guitar.cpp only.', '// clang-format off']
    out += ['// %s: %s' % (g.upper(), n) for g, _, n in rows] + ['const Prof FITTED[] = {']
    for g, p, _ in rows:
        out.append('    { "%s",' % NAMES.get(g, g.upper())); line = '     '
        for k in ORDER:
            s = arr(p[k], LEN[k]) if k in LEN else ('true' if p[k] else 'false') if k == 'every' else num(p[k], k)
            line += ' ' + s + (',' if k != ORDER[-1] else ' },')
            if len(line) > 150: out.append(line); line = '     '
        out.append(line)
    out.append('};')
    return '\n'.join(out) + '\n'


def guitars():
    path = os.path.join(ROOT, 'src/stellate88/GuitarTables.h')
    with open(path) as f:
        was = f.read()
    rows = guitar_rows()
    with open(path, 'w') as f:
        f.write(rows + was[was.index('#ifdef GUITAR_FIT'):])


SKLEN = dict(hz=64, loss=64, dead=3, ph=64, rise=16, fast=16, slow=16, slowDb=16, fc=3, lev=3)
SKORD = ['key', 'nMode', 'nStroke', 'hz', 'loss', 'g', 'dead', 'band', 'rise', 'fast', 'slow', 'slowDb', 'fc', 'lev', 'tilt', 'glide', 'wire', 'grains', 'gain', 'contact']

SKMORE = ['ph', 'wander', 'vary', 'varyLoss', 'varyCents', 'top', 'glideMs']  # (what differs from stroke to stroke: written where a fit has it)


def skins(only=()):  # (only: these rows alone are written again)
    from skins import SKIN
    from settle import settle
    path = os.path.join(ROOT, 'src/stellate88/StruckTables.h'); was = open(path).read().split('\n') if only else ['};']
    n = max(s['at'] for s in SKIN.values()) + 1; names = {s['at']: name for name, s in SKIN.items()}; at = [i for i, l in enumerate(was) if re.match(r'    (\{ "[^"]+",|\{\},) // \d+: ', l)] + [was.index('};')]
    kept = lambda i: was[at[i]:at[i + 1]]
    rows = [None] * n
    for name, s in SKIN.items():
        f = os.path.join(ROOT, 'tools/pluck/fitted', name + '.json')
        if os.path.exists(f): rows[s['at']] = (name, json.load(open(f)))
    out = ['// The struck instruments (Struck.h Skin), written by python tools/pluck/table.py from tools/pluck/fitted/*.json (each the', '// fit of tools/pluck/drumfit.py). Generated: never edit by hand. Included by Struck.cpp only, inside its namespace.', '// clang-format off', 'constexpr int NSKINS = %d;' % n, 'const Skin SKINS[NSKINS] = {']
    for i, r in enumerate(rows):
        if only and names.get(i) not in only and i < len(at) - 1: out += kept(i); continue  # (as it stands, whether or not its fit is here)
        if r is None: out.append('    {}, // %d: not fitted' % i); continue
        name, j = r; p = settle(name, j['prof']); p.setdefault('contact', [0]); out.append('    { "%s", // %d: %s' % (name.upper(), i, j.get('note') or '%d strokes fitted, %d held out' % tuple(j['strokes']))); line = '     '
        ord = SKORD + (SKMORE if 'ph' in p else [])
        for k in ord:
            if k in ('g', 'band'):
                w = len(p[k]) // 3; s = '{ ' + ', '.join(arr(p[k][a * w:a * w + w], w) for a in range(3)) + ' }'
            elif k in SKLEN: s = arr(p[k], SKLEN[k])
            else: s = num(p[k][0], 'strings' if k in ('nMode', 'nStroke') else '')
            line += ' ' + s + (',' if k != ord[-1] else ' },')
            if len(line) > 150: out.append(line); line = '     '
        out.append(line)
    out.append('};'); open(path, 'w').write('\n'.join(out) + '\n')


if __name__ == '__main__':
    import sys
    only = [a for a in sys.argv[1:] if not a.startswith('--')]
    if not only: guitars()
    if '--guitars' not in sys.argv: skins(only)  # (these are weighed by rendering them: they want build/lab/probe_d)
