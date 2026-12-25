"""The bodies of four bowed instruments there is no open recording of: a bass viol, a sarangi, a jinghu, an erhu. Writes
src/stellate88/FiddleTables.h (docs/MORE-INSTRUMENTS.md).
  python3 tools/model_lab/fiddles.py
The viol is the cello's fitted wood, a tenth smaller and lighter: higher modes, a little sharper, more of the top. The other
three have a skin where a violin has a top. A few modes of the skin and its tube stand well apart and are heard as vowels;
over them lie the many small ones of the wood behind. The strong ones are placed by the size of the skin and the tube, which
are known; their sharpness and the small ones are a guess. OPEN is the strings nobody bows: the viol's six, the sarangi's
three dozen under the skin (a row of semitones), and the two of a fiddle."""
import math, os, random, re
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); SRC = os.path.join(ROOT, 'src/stellate88')
key = lambda k: 440 * 2 ** ((k - 69) / 12)


def parent(name, wood):
    s = open(os.path.join(SRC, 'WoodTables.h')).read(); b = s[s.index('Mode %s[]' % name):]
    return [tuple(map(float, x)) for x in re.findall(r'\{ ([-\d.e]+)f,([-\d.e]+)f,([-\d.e]+)f,([-\d.e]+)f \}', b[:b.index('};')])][:wood]


def viol():
    return [(hz * 1.12, q * (1.15 if q > 3 else 1), a * 10 ** (min(max(1.6 * math.log2(hz / 700), -3), 4) / 20), side) for hz, q, a, side in parent('CELLO', 343)]


def skin(strong, small, seed):
    """strong: (hz, q, height); small: how many, from, to, their height at 1 kHz and its fall, dB an octave each way"""
    r = random.Random(seed); out = [(hz, q, a * (1 if i % 2 else -1), r.uniform(-.1, .1)) for i, (hz, q, a) in enumerate(strong)]
    n, lo, hi, at, fall = small
    for i in range(n):
        hz = lo * (hi / lo) ** ((i + r.uniform(.1, .9)) / n)
        out.append((hz, r.uniform(16, 34), r.choice((-1, 1)) * at * 10 ** (-fall * abs(math.log2(hz / 1000)) / 20) * r.uniform(.35, 1.5), r.uniform(-.35, .35)))
    return sorted(out)


def strings(keys, partials, ring, height, stiff):
    """each string its first partials; ring: seconds to fall 60 dB at 260 Hz"""
    r, out = random.Random(5), []
    for k in keys:
        for n in range(1, partials + 1):
            hz = key(k) * n * math.sqrt(1 + stiff * n * n); t = ring * (260 / hz) ** .55
            out.append((hz, math.pi * hz * t / 6.91, height * n ** -.45, r.uniform(-.6, .6)))
    return (out + [(0, 1, 0, 0)] * 100)[:100]


def loud(modes):
    """how loud a body makes a bowed note, against the bare bridge: over a fall of 6 dB an octave from 150 Hz to 6 kHz"""
    e = b = 0
    for i in range(400):
        f = 150 * 40 ** (i / 399); w = f ** -1.; z = 0j
        for hz, q, a, _ in modes:
            if hz > 0: d = math.pi * hz / q; z += a * 2 * d / (2j * math.pi * (f - hz) + d) / 2
        e += (abs(z) * w) ** 2; b += w * w
    return math.sqrt(e / b)


BODY = dict(
    VIOL=(viol(), strings([38, 43, 48, 52, 57, 62], 16, 2.2, .15, 3e-5)),
    # a block of toon wood hollowed out and covered with goatskin, the bridge on a leather strap across it
    SARANGI=(skin([(205, 12, 1.0), (330, 14, 1.3), (455, 13, 1.5), (640, 15, 1.2), (890, 14, 1.4), (1230, 14, 1.3), (1690, 15, 1.1), (2350, 15, 1.2), (3100, 16, .8)], (130, 260, 8500, .75, 1.6), 3),
             strings(range(60, 85), 4, 4.5, .30, 1e-5)),
    # a bamboo tube five centimetres across and twelve long, snakeskin on one end and nothing on the other
    JINGHU=(skin([(640, 9, .9), (1040, 11, 1.7), (1720, 12, 1.5), (2300, 12, 1.4), (2950, 13, 1.6), (3900, 14, 1.0)], (90, 700, 9500, .6, 1.8), 11),
            strings([69, 76], 25, 1.2, .08, 2e-5)),
    # a hexagon of hardwood nine centimetres across and thirteen long, python on the front, a grille behind
    ERHU=(skin([(300, 9, .8), (470, 11, 1.7), (760, 12, 1.4), (1020, 12, 1.3), (1480, 13, 1.0), (2150, 13, 1.1), (2900, 14, .9)], (110, 350, 9000, .6, 2.2), 7),
          strings([62, 69], 25, 1.6, .08, 2e-5)),
)
if __name__ == '__main__':
    f = lambda v: '%.4g' % v + ('' if '.' in '%.4g' % v or 'e' in '%.4g' % v else '.') + 'f'
    out = ['// Written by tools/model_lab/fiddles.py: the bodies and the open strings of a viol, a sarangi, a jinghu and an erhu. Worked out,', '// not fitted: there is no recording behind them.', '#pragma once', '#include "Wood.h"', 'namespace s88 { namespace wood {']
    ref = loud(parent('VIOLIN', 181)) * 1.214; rows = []
    for n, (wood, strs) in BODY.items():
        out.append('constexpr Mode %s[] = { // %d of the body, then the strings' % (n, len(wood))); m = ['{ %s }' % ','.join(map(f, x)) for x in wood + strs]
        out += ['    ' + ', '.join(m[i:i + 6]) + ',' for i in range(0, len(m), 6)] + ['};']; rows.append('{ %s, %d, 100, %s }' % (n, len(wood), f(ref / loud(wood))))
    out += ['constexpr Table FIDDLES[4] = { %s };' % ', '.join(rows), '} }', '']
    open(os.path.join(SRC, 'FiddleTables.h'), 'w').write('\n'.join(out)); print('\n'.join(rows))
