"""How far off the pitch asked for each key of an instrument comes out, and the table that puts it right: for the instruments no
fit was made for (docs/MORE-INSTRUMENTS.md). A table is a header of its own beside the engine, a line for each instrument.
  python3.11 tools/model_lab/tune.py [NAME...]     (once a round, and cmake --build build/engine --target s88wild between them)
  names: fiddles flutes uilleann cornett"""
import os, re, subprocess, sys, tempfile, wave
import numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
BOW = 'pos=64 posY=54 posZ=88 damp=18'
SETS = dict( # (a wind is held at full breath, as its presets are: at the default of 80 it was tuned flat of them)
    # kind, file, the table, its keys, how it is played; and each instrument with the key its line starts at (and the last of its range: past it another size plays, and the line holds)
    fiddles=('PHYS', 'FiddleTune', 'FIDDLE_TUNE', 60, BOW, dict(VIOL=26, SARANGI=36, JINGHU=57, ERHU=50)),
    flutes=('WIND', 'FluteTune', 'FLUTE_TUNE', 48, 'pos=102 posY=64 posZ=0 damp=50 breath=30 cons=30', {'NEY': (57, 93), 'KAVAL': (60, 96), 'QUENA': (67, 100), 'TIN WHISTLE': (74, 98)}),
    uilleann=('WIND', 'UilleannTune', 'UILLEANN_TUNE', 48, 'pos=102 posY=50 posZ=0 damp=46 breath=4 cons=20', dict(UILLEANN=62)),
    cornett=('BRASS', 'CornettTune', 'CORNETT_TUNE', 48, 'pos=90 posY=64 posZ=0 damp=50 snap=0 cons=60', dict(CORNETT=57)))


def heard(kind, model, key, vel, how):
    f = tempfile.mktemp('.wav'); subprocess.run([ROOT + '/build/engine/s88wild', kind, 'play', model, f, 'note=%d' % key, 'hold=1.6', 'secs=1.6', 'vel=%g' % vel, *(['sus=100'] if kind != 'PHYS' else []), *how.split()], check=True, stdout=subprocess.DEVNULL)
    w = wave.open(f); x = np.frombuffer(w.readframes(-1), '<i2').reshape(-1, w.getnchannels())[:, 0].astype(float); sr = w.getframerate(); os.remove(f)
    x = x[int(.5 * sr):int(1.5 * sr)]; want = 440 * 2 ** ((key - 69) / 12); X = np.abs(np.fft.rfft(x * np.hanning(len(x)), 8 * len(x))); fr = np.fft.rfftfreq(8 * len(x), 1 / sr)
    num = den = 0
    for k in range(1, 9):
        i = np.flatnonzero(np.abs(fr / (k * want) - 1) < .04)
        if len(i) < 3: continue
        j = i[X[i].argmax()]; num += X[j] * 1200 * np.log2(fr[j] / (k * want)); den += X[j]
    return num / max(den, 1e-9)


for name in sys.argv[1:] or SETS:
    kind, file, table, N, how, who = SETS[name]; path = os.path.join(ROOT, 'src/stellate88', file + '.h')
    t = [[float(v) for v in re.findall(r'(-?[\d.]+)f', r)] for r in re.findall(r'\{ ((?:-?[\d.]+f,? ?)+)\}', open(path).read())] or [[0.] * N for _ in who]
    for row, (model, low) in zip(t, who.items()):
        low, n = (low[0], low[1] - low[0] + 1) if isinstance(low, tuple) else (low, N)
        c = np.array([np.mean([heard(kind, model, low + i, v, how) for v in (.4, .8)]) for i in range(n)])
        print('%-12s off by' % model, ' '.join('%+.0f' % v for v in c[::4]), '| largest %.1f, median %.1f' % (np.abs(c).max(), np.median(np.abs(c))))
        for i in range(n): row[i] += float(np.clip(c[i], -45, 45))
        row[n:] = [row[n - 1]] * (N - n)
    out = ['// Written by tools/model_lab/tune.py: how many cents each key of %s would be off.' % ', '.join(m.capitalize() for m in who), '#pragma once', 'namespace s88 { namespace kind {', 'constexpr float %s[%d][%d] = {' % (table, len(who), N)]
    out += ['    { ' + ', '.join('%.1ff' % v for v in r) + ' },' for r in t] + ['};', '} }', '']
    open(path, 'w').write('\n'.join(out))
