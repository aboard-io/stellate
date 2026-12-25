"""A phrase in its own idiom, and one note soft and loud, for each of the modelled instruments of docs/HANDS.md and
docs/MORE-INSTRUMENTS.md: build/more/NAME.wav, NAME-soft.wav, NAME-loud.wav, all at one loudness, through the whole engine.
  python3 tools/listen/phrases.py [NAME...]      (built: cmake --build build/engine --target s88wild)
A phrase: beats a minute, the note alone, and steps of a sixteenth. NOTE/LENGTH/VELOCITY, chords with +, _ a rest; a length may be
a fraction. key= the song's key, 0 to 11. slide= keys joined, the pitch travelling (ms)."""
import json, os, re, struct, subprocess, sys
import numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); OUT = os.path.join(ROOT, 'build/more')
SR, LOUD = 48000, -20.
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'phrases.json')


def number(name):
    m = re.fullmatch(r'([A-G])([#b]?)(-?\d)', name)
    return 12 * (int(m[3]) + 1) + dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)[m[1]] + {'#': 1, 'b': -1, '': 0}[m[2]]


def notes(text):
    out, at = [], 0.
    for t in text.split():
        n, *rest = t.split('/')
        length = float(rest[0]) if rest and rest[0] else 2.
        vel = int(rest[1]) if len(rest) > 1 else 96
        hold = float(rest[2]) if len(rest) > 2 else length      # (a fourth: how long it is held, past its own step)
        step = int(at + .5)     # (a song's step is whole, and what is left is an offset in hundredths: a fraction in it is dropped,
        if n != '_': out += [dict(s=step, o=round((at - step) * 100, 1), n=number(k), l=hold, v=vel) for k in n.split('+')] # and quick notes came out in pairs)
        at += length
    return out, at


def song(patch, ns, secs, bpm, key=0): # (long enough not to come round again)
    p = json.loads(json.dumps(patch)); bars = int(secs * bpm / 240) + 1
    return dict(v=4, name='PHRASE', bpm=bpm, key=key, scale='MINOR', master=80, machine=dict(dac='CLEAN'),
                tracks=[dict(name='A', mode=0, level=80, pan=0, sends=[0, 0, 0], follow='OFF', patch=p, patterns=[dict(name='A', len=16 * bars, notes=ns)])],
                scenes=[dict(id='s1', pats=[0])], sections=[dict(scene='s1', bars=bars)], fx=[dict(type='HALL', ret=0), dict(type='ECHO', ret=0), dict(type='ENSEMBLE', ret=0)])


def render(s, secs):
    f, w = os.path.join(OUT, '.song.json'), os.path.join(OUT, '.song.wav'); json.dump(s, open(f, 'w'))
    subprocess.run([os.path.join(ROOT, 'build/engine/s88wild'), 'song', f, w, '%.2f' % secs], cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
    x = np.frombuffer(open(w, 'rb').read()[44:], '<i2').reshape(-1, 2) / 32768
    os.remove(f); os.remove(w)
    return x


def loudness(x):                        # the loudest 400 ms, highs weighed a little up and lows down as an ear does
    n = len(x); f = np.fft.rfftfreq(n, 1 / SR); w = (f ** 2 / (f ** 2 + 60 ** 2)) * (1 + .58 * f ** 2 / (f ** 2 + 1700 ** 2))
    y = np.fft.irfft(np.fft.rfft(x, axis=0) * w[:, None], n, axis=0); e = (y ** 2).sum(1); m = int(.4 * SR)
    c = np.concatenate([[0], np.cumsum(e)]); return 10 * np.log10(max((c[m:] - c[:-m]).max() / m if n > m else c[-1] / m, 1e-12))


def write(name, x):
    top = np.abs(x).max() + 1e-9; g = min(10 ** ((LOUD - loudness(x)) / 20), .89 / top); y = np.round(np.clip(x * g, -1, 1) * 32767).astype('<i2').tobytes()
    open(os.path.join(OUT, name + '.wav'), 'wb').write(b'RIFF' + struct.pack('<I', 36 + len(y)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 2, SR, SR * 4, 4, 16) + b'data' + struct.pack('<I', len(y)) + y)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    patches = {p['name']: p['patch'] for p in json.load(open(os.path.join(ROOT, 'ui/presets/patches.json')))}
    for name, P in json.load(open(here)).items():
        if sys.argv[1:] and name not in sys.argv[1:]: continue
        patch = dict(patches[P['preset']])
        if 'slide' in P: patch.update(glide=P['slide'])
        ns, steps = notes(P['play']); bpm = P['bpm']; key = P.get('key', 0); tail = P.get('tail', 1.5)
        secs = steps * 15 / bpm + tail; s = song(patch, ns, secs, bpm, key)
        if 'slide' in P: s['tracks'][0]['mode'] = 1
        write(name, render(s, secs))
        for how, v in (('soft', 36), ('loud', 120)):
            one, n = notes('%s/8/%d' % (P['note'], v)); write(name + '-' + how, render(song(patch, one, 1.4 + tail, 90, key), 1.4 + tail))
        print(name, flush=True)
