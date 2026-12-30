"""fitted/*.json into src/stellate88/StruckKeysTables.inc: the instruments in the order of StruckKeys.h's enum, each at a common
loudness. python3 tables.py; python3 tables.py pan: that one only, the others left as they are"""
import json, os, re, sys
import numpy as np
import model
from instruments import RELEASE, LETGO, INSTRUMENTS
HERE = os.path.dirname(os.path.abspath(__file__))
ORDER = ['tine', 'reed', 'pluckreed', 'clav', 'harpsi', 'egrand', 'marimba', 'vibes', 'xylo', 'glock', 'celesta', 'crotale', 'chimes', 'musicbox', 'kalimba', 'pan', 'upright', 'grand']
STANDIN = dict(reed='tine', pluckreed='reed', clav='harpsi', egrand='upright', xylo='marimba', glock='vibes', celesta='vibes', crotale='glock', chimes='glock', musicbox='celesta', kalimba='marimba', pan='marimba', upright='harpsi', grand='upright', tine='vibes', harpsi='marimba')


def loudness(S, key, vel=.79):
    y = model.note(S, key, vel, .6)
    return max(weighed(y[i:i + 9600]) for i in range(0, 19200, 2400))  # (the loudest fifth of a second)


def weighed(y):
    b = np.abs(np.fft.rfft(y * np.hanning(len(y)))) ** 2
    f = np.fft.rfftfreq(len(y), 1 / 48000)
    a = (12194 ** 2 * f ** 4 / ((f * f + 20.6 ** 2) * np.sqrt((f * f + 107.7 ** 2) * (f * f + 737.9 ** 2)) * (f * f + 12194 ** 2))) ** 2 + 1e-3  # (A weight, and a little for the deep bass)
    return 10 * np.log10(np.sum(b * a) * 2 / .375 / len(y) ** 2 + 1e-20)  # dBFS


def main():
    out = []; only = sys.argv[1:]; path = os.path.join(model.ROOT, 'src/stellate88/StruckKeysTables.inc'); was = open(path).read() if only else ''
    for name in ORDER:
        n = name
        if only and name not in only: out.append((name, n, None)); continue
        while not os.path.exists(os.path.join(HERE, 'fitted', n + '.json')):
            n = STANDIN[n]
        S = model.Spec.load(json.load(open(os.path.join(HERE, 'fitted', n + '.json')))['spec'])
        S.line['DAMPT'] = np.interp(np.linspace(0, 1, model.NK), [0, 1], RELEASE[name])
        S.line['OFFDB'] = np.full(model.NK, float(LETGO.get(name, -99)))
        ks = np.linspace(S.lo + .2 * (S.hi - S.lo), S.lo + .8 * (S.hi - S.lo), 5)
        if INSTRUMENTS[name].get('levels') in ('each', 'layer') and n == name:  # (recorded note by note at no known level: evened out)
            at = np.linspace(S.lo, S.hi, model.NK)
            for _ in range(4):
                l = np.array([loudness(S, int(round(k))) for k in at])
                S.line['LOUD'] = S.line['LOUD'] + np.clip(.85 * (np.median(l[1:-1]) - (at - at.mean()) / 24 - l), -20, 20)
        elif n == name:  # (recorded at one setting: the register's own slope is kept, up to 5 dB an octave, and most of what jumps from key to key is taken out)
            at = np.linspace(S.lo, S.hi, model.NK)
            for _ in range(2):
                l = np.array([loudness(S, int(round(k))) for k in at])
                slope = np.clip(np.polyfit(at, l, 1)[0], -5 / 12, 5 / 12)
                line = np.median(l - slope * at) + slope * at
                S.line['LOUD'] = S.line['LOUD'] + np.clip(.7 * (line - l), -12, 12)
        S.line['LOUD'] = S.line['LOUD'] + TARGET - np.median([loudness(S, int(k)) for k in ks])
        at = np.linspace(S.lo, S.hi, model.NK)
        top = lambda: np.array([20 * np.log10(np.abs(model.note(S, int(round(k)), 1.0, .3)).max() + 1e-9) for k in at])
        for _ in range(2): S.line['LOUD'] = S.line['LOUD'] + np.minimum(0, PEAK - top())  # (only where it is over)
        peak = top().max()
        print(f"{name:10} {n:10} LOUD {S.line['LOUD'][2]:+.1f} dB, peak {peak:+.1f}")
        out.append((name, n, S.flat()))
    with open(path, 'w') as f:
        f.write('// Written by tools/fit/struck/tables.py from tools/fit/struck/fitted: do not edit. An instrument is a Spec (StruckKeys.h), in its order.\n')
        f.write(f'constexpr int NSPEC = {len(out)};\nconst Spec SPECS[NSPEC] = {{\n')
        for name, n, v in out:
            if v is None: f.write(re.search(r'    // %s\b.*?\} \},\n(?=    // |\};)' % name, was, re.S)[0]); continue
            f.write(f'    // {name}' + (f' ({n} until it is fitted)' if n != name else '') + '\n')
            g = lambda a: ', '.join(('%.5g' % x) + ('.f' if not set('.en') & set('%.5g' % x) else 'f') for x in a)
            nl = len(model.lines()); K = model.NK; i = 4
            f.write('    { ' + g(v[:4]) + ',\n      {')
            f.write(',\n        '.join('{ ' + g(v[i + j * K:i + j * K + K]) + ' }' for j in range(nl)) + ' },\n')
            i += nl * K
            for _ in range(3):
                rows = [v[i + j * K:i + j * K + K] for j in range(model.NMODE)]
                f.write('      {' + ',\n        '.join('{ ' + g(r) + ' }' for r in rows[:max(1, int(v[3]))]) + ' },\n')
                i += model.NMODE * K
            f.write('      { ' + g(v[i:]) + ' } },\n')
        f.write('};\n')


TARGET, PEAK = -20, 12  # (a hard mallet's click stands 20 to 40 dB over the note: it may pass full scale at the hardest blow)
if __name__ == '__main__':
    main()
