"""The listening page: for each instrument the same short passage played by what the engine had before, by the model, and
by the recordings' own notes (each key the nearest recorded one, moved to pitch), at one loudness.
    python3 listen.py [instrument ...]     writes build/listen/index.html and its WAVs (never committed)"""
import html, json, os, subprocess, sys, tempfile, wave
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import recordings, model
OUT = os.path.join(model.ROOT, 'build/listen')
SR = 48000


def chords(rows):
    return [(t, k, v, d) for t, ks, v, d in rows for k in ks]


EP = chords([(0, [45, 60, 64, 67, 71], 70, 1.9), (2, [50, 60, 65, 69], 85, 1.9), (4, [43, 59, 62, 65, 69], 100, 1.9), (6, [48, 59, 64, 67], 60, 2.5)]) + \
    [(6.0 + .25 * i, k, v, .24) for i, (k, v) in enumerate([(72, 60), (74, 80), (76, 100), (79, 120), (83, 127), (79, 90), (76, 70), (72, 50)])] + [(8.6, 36, 120, 2), (8.6, 48, 120, 2)]
PIANO = chords([(0, [36, 48], 60, 1.4), (0, [64], 80, .7), (.75, [67], 70, .7), (1.5, [43, 55, 59], 70, 1.4), (1.5, [71], 90, 1.4), (3, [33, 45], 90, 1.4), (3, [72, 76], 100, .7), (3.75, [74], 80, .7), (4.5, [41, 53, 57, 60], 110, 1.4), (4.5, [81], 115, 1.4), (6, [36, 48, 52, 55, 60, 64], 45, 3)])
HARPSI = [(.16 * i, k, 90, .3) for i, k in enumerate([48, 52, 55, 60, 64, 55, 60, 64, 48, 52, 57, 62, 65, 57, 62, 65, 47, 50, 55, 62, 65, 55, 62, 65])] + chords([(4.0, [36, 48, 52, 55, 60, 64, 67, 72], 90, 2.5)])
CLAV = [(t * .15, k, v, d) for t, k, v, d in [(0, 40, 110, .2), (2, 52, 80, .08), (3, 50, 70, .08), (4, 52, 115, .15), (6, 55, 90, .1), (7, 57, 80, .1), (8, 40, 110, .2), (10, 52, 90, .08), (11, 59, 100, .12), (12, 62, 120, .2), (14, 57, 80, .1), (15, 55, 80, .1), (16, 40, 120, 1.2), (16, 52, 120, 1.2), (16, 59, 100, 1.2), (16, 64, 100, 1.2)]]


def mallet(base, step=.18, hold=.15):
    n = [(0, 60), (4, 70), (7, 80), (12, 100), (7, 70), (4, 60), (5, 70), (9, 90), (12, 110), (17, 120), (12, 90), (9, 70), (7, 60), (11, 80), (14, 100), (19, 120)]
    return [(i * step, base + k, v, hold) for i, (k, v) in enumerate(n)] + [(16 * step + .1, base + k, 110, 2) for k in (0, 7, 12, 16)] + [(16 * step + 1.7, base + 24, 40, 2)]


# instrument: (title, the preset now, before: preset(s), recordings, passage, seconds, what changed)
PAGE = dict(
    tine=('Tine electric piano', 'MODEL TINE PIANO', ['TINE EP', '#43'], 'tine', EP, 11, ''),
    reed=('Reed electric piano', 'MODEL REED PIANO', ['CUBE REED EP', '#44'], 'reed', EP, 11, ''),
    pluckreed=('Plucked-reed electric piano', 'MODEL PLUCKREED', ['SAMPLED EP'], 'pluckreed', EP, 11, ''),
    clav=('Clavkeys', 'MODEL CLAV', ['CLAV', '#45'], None, CLAV, 5, ''),
    harpsi=('Harpsichord', 'MODEL HARPSICHORD', ['HARPSICHORD', 'PLUCKED STRINGS'], 'harpsi-unk', HARPSI, 7.5, ''),
    egrand=('Electric grand', 'MODEL STAGE GRAND', ['CUBE ELEC GRAND'], 'egrand', PIANO, 10, ''),
    upright=('Upright piano', 'MODEL UPRIGHT', ['UPRIGHT PIANO', 'MODEL GRAND'], 'upright', PIANO, 10, ''),
    grand=('Grand piano', 'STRUCK GRAND', ['MODEL GRAND', 'CONCERT GRAND'], 'grand', PIANO, 10, ''),
    marimba=('Marimba', 'MODEL MARIMBA', ['MARIMBA', '#53'], 'marimba', mallet(48), 6, ''),
    vibes=('Vibraphone', 'MODEL VIBRAPHONE', ['VIBES', '#54'], 'vibes', mallet(53, .22, .6), 8, ''),
    xylo=('Xylophone', 'MODEL XYLOPHONE', ['XYLOPHONE'], 'xylo', mallet(72, .14), 5, ''),
    glock=('Glockenspiel', 'MODEL GLOCKENSPIEL', ['TABLE BELLS'], 'glock', mallet(84, .2, 1), 7, ''),
    celesta=('Celesta', 'MODEL CELESTA', ['CELESTA'], 'celesta', mallet(72, .22, .5), 7, ''),
    crotale=('Crotales', 'MODEL CROTALES', ['STRUCK BELL'], 'crotale', mallet(84, .3, 2), 9, ''),
    chimes=('Chimes', 'MODEL CHIMES', ['TUBULAR BELLS'], 'chimes', [(0, 72, 100, 2), (.8, 68, 90, 2), (1.6, 70, 100, 2), (2.4, 63, 110, 3), (5, 63, 90, 2), (5.8, 70, 100, 2), (6.6, 72, 110, 2), (7.4, 68, 120, 4)], 13, ''),
    musicbox=('Music box', 'MODEL MUSIC BOX', ['MUSIC BOX'], None, mallet(72, .25, .2), 7, ''),
    kalimba=('Kalimba', 'MODEL KALIMBA', ['KALIMBA'], 'kalimba', mallet(53, .2, .2), 7, ''),
    pan=('Steel pan', 'MODEL STEEL PAN', ['STEEL PANS'], 'pan', mallet(60, .18, .15), 6, ''),
)


def loud(x):
    """BS.1770's weighting near enough: the mean square over the loud part."""
    m = np.asarray(x, float).reshape(len(x), -1)
    X = np.fft.rfft(m, axis=0)
    f = np.fft.rfftfreq(len(m), 1 / SR)
    w = (f / np.sqrt(f * f + 60 ** 2)) ** 2 * (1 + .58 * f * f / (f * f + 1500 ** 2))
    y = np.fft.irfft(X * w[:, None], len(m), axis=0)
    k = SR * 2 // 5
    e = np.array([np.mean(np.sum(y[i:i + k] ** 2, 1)) for i in range(0, len(y) - k, k // 4)])
    e = e[e > e.max() * .03]
    return 10 * np.log10(np.mean(e) + 1e-12)


def blocks(x):
    """The engine's own order: 32 samples of the left, 32 of the right."""
    return x[:len(x) // 64 * 64].reshape(-1, 2, 32).transpose(0, 2, 1).reshape(-1, 2)


def save(name, x, to=-20):
    x = np.asarray(x, float).reshape(len(x), -1)
    if x.shape[1] == 1: x = np.repeat(x, 2, 1)
    x = x * 10 ** ((to - loud(x)) / 20)
    pk = np.abs(x).max()
    if pk > .98: print(f'   {name}: peak {pk:.2f}, turned down {20 * np.log10(pk / .98):.1f} dB'); x *= .98 / pk
    f = min(len(x), SR // 5)
    x[-f:] *= np.linspace(1, 0, f)[:, None]
    with wave.open(os.path.join(OUT, name), 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())


def from_recordings(name, passage, secs, damp):
    rows = recordings.rows(name)
    y = np.zeros(int((secs + 1) * SR))
    for t, k, v, d in passage:
        near = min(abs(r['key'] - k) for r in rows)
        c = [r for r in rows if abs(r['key'] - k) == near]
        r = min(c, key=lambda r: abs(r['vel'] - v / 127))
        x = recordings.note(r, 6.0).astype(float)
        if near:
            q = 2 ** ((k - r['key']) / 12)
            x = np.interp(np.arange(int(len(x) / q)) * q, np.arange(len(x)), x)
        g = 1.0
        if len({q['layer'] for q in rows}) == 1 or name in ('reed', 'pluckreed', 'pan', 'kalimba'): g = (v / 100) ** (1.3 if 'harpsi' not in name else 0)
        a = int(t * SR); n = min(len(x), len(y) - a)
        if damp:
            h = int(d * SR); m = np.ones(len(x)); m[h:] = np.exp(-np.arange(len(x) - h) / (SR * .035)) if h < len(x) else 1; x = x * m
        y[a:a + n] += g * x[:n]
    return y[:int(secs * SR)]


def main():
    os.makedirs(OUT, exist_ok=True)
    log = os.path.join(OUT, 'notes.json')
    said = json.load(open(log)) if os.path.exists(log) else {}
    for name in sys.argv[1:] or list(PAGE):
        title, now, before, rec, passage, secs, _ = PAGE[name]
        files = []
        with tempfile.TemporaryDirectory() as T:
            for i, p in enumerate(before + [now]):
                f = f'{T}/{i}.f32'
                ev = ' '.join(f'{t:.4f},{k},{v},{d:.3f}' for t, k, v, d in passage)
                if p[0] == '#': line = f'phys {f} {p} {secs} {ev}\n'
                else: line = f'score {f} "{p}" {secs} {ev}\n'
                r = subprocess.run([model.ROOT + '/build/struckplay', model.ROOT + '/ui'], input=line.encode())
                if r.returncode: print('   no', p); continue
                w = f'{name}-{"after" if p == now else "before" + str(i + 1)}.wav'
                save(w, blocks(np.fromfile(f, np.float32)) if p[0] != '#' else np.fromfile(f, np.float32))
                files.append(('After: ' + p if p == now else 'Before: ' + (p if p[0] != '#' else 'the voice NEURON had'), w))
        if rec:
            w = f'{name}-recording.wav'
            save(w, from_recordings(rec, passage, secs, rec not in ('chimes', 'crotale', 'glock', 'xylo', 'marimba', 'pan', 'kalimba')))
            files.append(('The recorded instrument, note by note', w))
        said[name] = dict(said.get(name, {}), files=files)
        print(name, 'ok')
    json.dump(said, open(log, 'w'), indent=1)
    changed = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'changed.json')))
    h = ['<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Struck instruments: before and after</title><style>body{font:16px/1.5 system-ui;max-width:52rem;margin:2rem auto;padding:0 1rem}h2{margin:2rem 0 .2rem;font-size:1.1rem}p{margin:.2rem 0 .6rem}div{display:grid;grid-template-columns:20rem 1fr;align-items:center;gap:.3rem 1rem}audio{width:100%;height:32px}@media(max-width:40rem){div{grid-template-columns:1fr}}</style>',
         '<h1>Struck instruments: before and after</h1><p>The same passage each time, at one loudness. The recorded instrument is its single notes put in the passage\'s places.</p>']
    for name in PAGE:
        if name not in said: continue
        h.append(f'<h2>{html.escape(PAGE[name][0])}</h2><p>{html.escape(changed.get(name, ""))}</p><div>' + ''.join(f'<span>{html.escape(a)}</span><audio controls preload="none" src="{b}"></audio>' for a, b in said[name]['files']) + '</div>')
    open(os.path.join(OUT, 'index.html'), 'w').write('\n'.join(h))


if __name__ == '__main__':
    main()
