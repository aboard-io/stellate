"""PLUCK LAB: the listening page, build/listen/index.html. For each instrument the same short passage by the models as they
were (build/lab/probe_before) and as they are now, level-matched, and a few recorded notes beside the same notes by both.
The recordings stay in build/ (never committed). python listen.py [NAMES]; CHANGED below is the line under each."""
import sys, os, json, wave, numpy as np, lab, fit, drumfit as D
from refs import notes
OUT = os.path.join(lab.ROOT, 'build/listen'); os.makedirs(OUT, exist_ok=True); SR = 48000


def save(name, y, rms=-20):
    y = np.asarray(y, float); a = np.abs(y) > 1e-3 * np.abs(y).max(); g = 10 ** (rms / 20) / max(np.sqrt((y[a] ** 2).mean()), 1e-9); g = min(g, .97 / max(np.abs(y).max(), 1e-9))
    w = wave.open(os.path.join(OUT, name + '.wav'), 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((y * g * 32767).astype('<i2').tobytes()); w.close()


def play(score, probe, base):
    """score: (seconds, key, vel, held seconds, more)"""
    sp = [dict(base, key=k, vel=v, held=h, secs=min(h + 1.2, 6), seed=i + 1, **(m[0] if m else {})) for i, (t, k, v, h, *m) in enumerate(score)]
    ys = lab.render(sp, probe); out = np.zeros(int((max(s[0] for s in score) + 7) * SR))
    for s, y in zip(score, ys): i = int(s[0] * SR); out[i:i + len(y)] += y[:len(out) - i]
    e = np.nonzero(np.abs(out) > 3e-4 * np.abs(out).max())[0][-1]; return out[:e + 1]


def arp(ch, step=.22, vel=.6, hold=1.6):
    s, t = [], 0
    for c in ch:
        for i, k in enumerate(c): s.append((t, k, vel + (.12 if i == 0 else -.06 * (i % 2)), hold)); t += step
    return s
def line(ks, step=.3, vel=.65, hold=1.0): return [(i * step, k, vel + .12 * ((i % 4) == 0), hold * step) for i, k in enumerate(ks) if k]


GTR = arp([[40, 47, 52, 56, 59, 64, 59, 56], [45, 52, 57, 60, 64, 69, 64, 60], [47, 54, 57, 63, 66, 71, 66, 63], [40, 47, 52, 56, 59, 64, 68, 76]]) + [(7.2 + .015 * i, k, .8, 3) for i, k in enumerate((40, 47, 52, 56, 59, 64))]
PLAY = dict(
    nylon=GTR, steel=GTR, electric=GTR, ukulele=arp([[67, 60, 64, 72], [69, 60, 65, 69], [67, 62, 67, 71], [67, 60, 64, 72]] * 2, .2),
    bass=line([28, 0, 40, 35, 33, 0, 45, 40, 38, 38, 0, 36, 35, 31, 30, 28], .25), picked=line([28, 28, 40, 28, 33, 33, 45, 33, 38, 38, 50, 38, 35, 35, 47, 35], .2),
    upright=line([33, 37, 40, 42, 45, 42, 40, 37, 38, 42, 45, 47, 43, 40, 35, 28], .42, .7, 1.1),
    harp=arp([[36, 43, 48, 52, 55, 60, 64, 67, 72, 76, 79, 84, 88, 91], [41, 48, 53, 57, 60, 65, 69, 72, 77, 81, 84, 89, 93, 96]], .13, .6, 4),
    banjo=arp([[55, 59, 62, 67, 59, 62, 67, 62], [60, 64, 67, 72, 64, 67, 72, 67], [62, 66, 69, 74, 66, 69, 74, 69], [55, 59, 62, 67, 71, 74, 79, 74]], .13, .7, .8),
    mandolin=arp([[55, 62, 71, 79]] * 2, .3, .7, 1.2) + [(2.6 + i * .09, 74 if i < 14 else 76, .6, .3) for i in range(28)],
    sitar=line([48, 0, 55, 57, 60, 62, 64, 62, 60, 0, 59, 60, 55, 53, 52, 48], .4, .7, 2.5), oud=line([45, 50, 53, 55, 57, 58, 57, 55, 53, 52, 50, 48, 50, 0, 45, 38], .3, .7, 2),
    koto=line([62, 63, 67, 69, 70, 74, 75, 74, 70, 69, 67, 63, 62, 58, 57, 50], .33, .65, 4), dulcimer=arp([[55, 62, 67, 71, 74, 79, 74, 71], [57, 64, 69, 72, 76, 81, 76, 72]] * 2, .16, .6, 2))
CHANGED = json.load(open(os.path.join(lab.HERE if hasattr(lab, 'HERE') else os.path.dirname(os.path.abspath(__file__)), 'changed.json')))


def plucked(name, before, sets):
    model = fit.INST.get(name, {}).get('model', dict(mandolin=10, oud=11, koto=12, dulcimer=13).get(name)); row = []
    s = [x for x in PLAY[name] if x[1]]; base = dict(type='GUITAR', model=model)
    if before: save(name + '-passage-before', play(s, 'probe_before', base)); row.append(('passage, before', name + '-passage-before'))
    save(name + '-passage-after', play(s, 'probe', base)); row.append(('passage, after', name + '-passage-after'))
    if name in ('electric', 'bass'): # (through the AMP insert: its presets' settings)
        from amplook import amp
        y = play(s, 'probe', base); y = y * .3 / np.abs(y).max()
        for t, p in ((('small combo', (45, 45, 60, 60, 55, 1)), ('big cabinet', (62, 40, 65, 60, 60, 2)), ('lead', (85, 45, 70, 55, 45, 2))) if name == 'electric' else (('bass rig', (35, 60, 55, 40, 50, 3)),)):
            f = name + '-amp-' + t.replace(' ', '-'); save(f, amp(y, *p)); row.append(('passage, ' + t, f))
    if sets:
        I = dict(fit.INST[name], name=name); N = [n for q in sets for n in notes(q, most=I.get('most', 110), secs=5)]; H = [n for n in N if n['held'] and n['vel'] > .4] or [n for n in N if n['held']]
        H = sorted(H, key=lambda n: n['key']); H = [H[i] for i in sorted(set(np.linspace(0, len(H) - 1, 6).astype(int)))]; sp = [dict(q, secs=2.4, held=2.2) for q in fit.specs(I, H)]
        def join(ys): return np.concatenate([(y[:int(min(n['len'], 2.4) * SR)] * np.minimum(1, np.arange(int(min(n['len'], 2.4) * SR), 0, -1) / 2400)[:len(y)]) / (np.sqrt((y[:SR] ** 2).mean()) + 1e-9) for y, n in zip(ys, H)])
        if before: save(name + '-notes-before', join(lab.render(sp, 'probe_before')))
        save(name + '-notes-after', join(lab.render(sp, 'probe'))); save(name + '-notes-recorded', join([n['x'] for n in H]))
        row += ([('notes, before', name + '-notes-before')] if before else []) + [('notes, after', name + '-notes-after'), ('notes, recorded', name + '-notes-recorded')]
    return row


OLD = dict(conga=16, bongo=17, dayan=18, bayan=19, djembe=20, frame=21, shaker=22, tambourine=23)
KIT = dict(jazzkick=(31, .283, .094, .52, .58, .48, .3), roomkick=(32, .331, .11, .56, .64, .54, .36), jazzsnare=(33, .331, .535, .46, .64, .6, .3), roomsnare=(34, .362, .583, .54, .68, .64, .38), jazztom=(36, .346, .063, .56, .48, .52, .32),
           floortom=(37, .315, .079, .64, .52, .46, .36), sidestick=(38, .535, 0, .32, .86, .62, .22), closedhat=(39, .283, .236, .24, .62, .64, .24), openhat=(40, .362, .378, .68, .54, .66, .38), ride=(41, .378, .409, .78, .72, .6, .44), crash=(42, .488, .567, .86, .64, .68, .52))


def kit(which, name, vel, secs=3):
    import subprocess
    k = KIT[name]; return np.frombuffer(subprocess.run([os.path.join(lab.LAB, 'kitprobe'), which, str(k[0]), str(vel), str(secs), *map(str, k[1:]), '261.63'], stdout=subprocess.PIPE, check=True).stdout, np.float32)


def drum(name):
    S = dict(D.SKIN[name], name=name); N = D.strokes(S); row = []; H = []
    for s in range(len(S['strokes'])):
        q = sorted([n for n in N if n['stroke'] == s], key=lambda n: (n['vel'], not n['held'])); H += [q[i] for i in sorted(set(np.linspace(0, len(q) - 1, 4).astype(int)))]
    sec = min(S.get('secs', 1.), 2.6); cut = lambda y, n: np.pad(np.asarray(y, float), (0, SR * 3))[:int(sec * SR)] * np.minimum(1, np.arange(int(sec * SR), 0, -1) / 2400)
    join = lambda ys: np.concatenate([cut(y, n) for y, n in zip(ys, H)])
    if name in KIT:
        save(name + '-before', join([kit('old', name, n['vel']) for n in H])); save(name + '-after', join([kit('new', name, n['vel']) for n in H])); row += [('before', name + '-before'), ('after', name + '-after')]
    else:
        if name in OLD: save(name + '-before', join(lab.render([dict(type='PHYS', model=OLD[name], key=S['key'], vel=n['vel'], posY=127 * n['place'], damp=30, snap=0, secs=2.7) for n in H], 'probe_before'))); row.append(('before', name + '-before'))
        phys = 16 + S['at'] if S['at'] < 8 else 5 + S['at']
        save(name + '-after', join(lab.render([dict(type='PHYS', model=phys, key=S['key'], vel=n['vel'], posY=127 * n['place'], damp=50, snap=0, secs=2.7) for n in H]))); row.append(('after', name + '-after'))
    # the recorded strokes as they are, each layer's level its own
    save(name + '-recorded', join([n['x'] for n in H])); return row + [('recorded', name + '-recorded')]


if __name__ == '__main__':
    st = os.path.join(OUT, 'rows.json'); rows = json.load(open(st)) if os.path.exists(st) else {}
    for n in sys.argv[1:]:
        rows[n] = drum(n) if n in D.SKIN else plucked(n, n in ('nylon', 'steel', 'electric', 'bass', 'picked', 'upright'), dict(koto=['dantranh']).get(n, fit.INST.get(n, {}).get('sets')) if n != 'koto' else None); print(n, flush=True)
        json.dump(rows, open(st, 'w'))
    h = ['<!doctype html><meta charset="utf-8"><title>Plucked and struck models: before, after, recorded</title><style>body{font:15px/1.45 system-ui;max-width:62rem;margin:2rem auto;padding:0 1rem}section{border-top:1px solid #ccc;padding:.7rem 0}h2{font-size:1.05rem;margin:.2rem 0}figure{display:inline-block;margin:.3rem .8rem .3rem 0}figcaption{font-size:.8rem;color:#555}audio{width:17rem;height:2.2rem}</style><h1>Plucked and struck models</h1><p>Before, after and recorded, level-matched. Where there is no “before” the instrument is new. The recordings are for comparison only and stay on this machine.</p>']
    for n in CHANGED:
        if n in rows: h.append('<section><h2>%s</h2><p>%s</p>%s</section>' % (CHANGED[n][0], CHANGED[n][1], ''.join('<figure><figcaption>%s</figcaption><audio controls preload="none" src="%s.wav"></audio></figure>' % (a, f) for a, f in rows[n])))
    open(os.path.join(OUT, 'index.html'), 'w').write('\n'.join(h))
