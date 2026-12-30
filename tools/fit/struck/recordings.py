"""The recordings of struck and plucked keyboards, bars and bells, as notes: which file (or which stretch of a run) is
which key at which dynamic. Reference only: nothing here is copied into the repository."""
import os, re, subprocess, hashlib, glob
import numpy as np
from scipy import signal

REF = os.environ.get('STELLATE_REF') or os.path.abspath(os.path.join(os.path.dirname(__file__), '../../../../stellate-ref'))
CACHE = os.environ.get('STRUCK_CACHE', os.path.join(os.path.dirname(__file__), '../../../build/struck-cache'))
SR = 48000
PC = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def key_of(name, offset=0):
    m = re.fullmatch(r'([A-Ga-g])([#b]?)(-?\d)', name)
    return 12 * (int(m[3]) + 1 + offset) + PC[m[1].upper()] + {'#': 1, 'b': -1, '': 0}[m[2]]


def shipped(name):
    """The zones of one of the engine's own samples (ui/samples.json), where no better recording was found."""
    import json
    ui = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../ui')
    return [r for r in json.load(open(ui + '/samples.json')) if r['name'] == name], ui + '/samples.wav'


def decode(path, start=0.0, dur=None):
    """One channel at 48 kHz: the louder side, never the sum (spaced microphones cancel)."""
    if path.startswith('ui:'):
        zones, wav = shipped(path.split(':')[1])
        z = zones[int(path.split(':')[2])]
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', wav, '-f', 's16le', '-ac', '1', '-'], capture_output=True, check=True).stdout
        x = np.frombuffer(raw, np.int16)[z['offset']:z['offset'] + (z['loop'][0] if z['loop'] else z['len'])] / 32768
        n = int(len(x) * SR / z['rate'])
        return np.interp(np.arange(n) * z['rate'] / SR, np.arange(len(x)), x).astype(np.float32)
    cmd = ['ffmpeg', '-v', 'error', '-i', path] + (['-ss', f'{start:.4f}'] if start else []) + (['-t', f'{dur:.4f}'] if dur else [])
    raw = subprocess.run(cmd + ['-f', 'f32le', '-ar', str(SR), '-ac', '2', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).reshape(-1, 2)
    return x[:, int(np.sum(x[:, 1] ** 2) > np.sum(x[:, 0] ** 2))].astype(np.float32)


def envelope(x, ms=2):
    n = int(SR * ms / 1000)
    k = len(x) // n
    return np.sqrt(np.mean(x[:k * n].reshape(k, n).astype(float) ** 2, axis=1) + 1e-20)


def onset(x, within=None):
    """The strike: the first 0.25 ms step that reaches -26 dB of the loudest in the first part of the file."""
    n = 12
    y = x[:within] if within else x
    k = len(y) // n
    e = np.sqrt(np.mean(y[:k * n].reshape(k, n).astype(float) ** 2, axis=1) + 1e-20)
    pk = int(np.argmax(e))
    floor = min(np.percentile(e[:pk], 15), .08 * e[pk]) if pk > 60 else 0  # (a flat ring's loudest moment may be long after its strike)
    thr = max(e[pk] * 10 ** (-26 / 20), 3 * floor)
    i = pk
    lo = max(0, pk - int(0.25 * SR / n))
    while i > lo and np.max(e[max(lo, i - 12):i]) > thr:
        i -= 1
    return i * n


def run_notes(path, keys, lead=0.0):
    """A chromatic run cut into its notes: each expected pitch's own band rises where its bar is struck; the strikes
    must come in order, found by dynamic programming over the rises."""
    x = decode(path)
    hop = 480
    n = len(x) // hop
    t = np.arange(len(x)) / SR
    rises = []
    for k in keys:
        f = 440 * 2 ** ((k - 69) / 12)
        z = x[:n * hop] * np.exp(-2j * np.pi * f * t[:n * hop])
        z = z.reshape(n, hop).mean(axis=1)
        z = np.convolve(z, np.ones(3) / 3, 'same')
        e = 20 * np.log10(np.abs(z) + 1e-9)
        r = np.zeros(n)
        r[4:-4] = np.maximum(0, e[8:] - np.maximum.accumulate(e)[:-8]) if False else np.maximum(0, e[8:] - e[:-8])
        lev = np.clip((e - np.max(e)) / 20, -2, 0)
        r += 0
        r[:-8] *= np.clip(1 + lev[8:], 0, 1)
        rises.append(r)
    R = np.array(rises)
    gap = max(3, int(0.12 * SR / hop))
    best = R[0].copy()
    back = []
    for i in range(1, len(keys)):
        pm = np.maximum.accumulate(best)
        arg = np.zeros(n, int)
        a = 0
        for j in range(n):
            if best[j] > best[a]:
                a = j
            arg[j] = a
        nb = np.full(n, -1e9)
        nb[gap:] = pm[:-gap] + R[i][gap:]
        back.append(np.concatenate([np.zeros(gap, int), arg[:-gap]]))
        best = nb
    j = int(np.argmax(best))
    at = [j]
    for b in reversed(back):
        j = int(b[j])
        at.append(j)
    at = at[::-1]
    e = envelope(x, 1)
    out = []
    for i, j in enumerate(at):
        a = max(0, int((j * hop / SR - 0.08) * 1000))
        z = int((j * hop / SR + 0.12) * 1000)
        seg = e[a:z]
        r = seg[4:] / (np.maximum.accumulate(seg)[:-4] + 1e-9)
        s = (a + int(np.argmax(np.log(r + 1e-9) + 0.5 * np.log(seg[4:] + 1e-9)))) / 1000
        out.append(s)
    notes = []
    for i, (k, s) in enumerate(zip(keys, out)):
        end = out[i + 1] - 0.03 if i + 1 < len(out) else len(x) / SR
        # (a cut that does not sound its own pitch is a miss, and is left out)
        w = x[int((s + .03) * SR):int((s + .18) * SR)]
        if end - s < .4 or len(w) < 2000:
            continue
        tt = np.arange(len(w)) / SR
        near = [abs(np.sum(w * np.hanning(len(w)) * np.exp(-2j * np.pi * 440 * 2 ** ((k + d - 69) / 12) * tt))) for d in (-2, -1, 0, 1, 2)]
        if np.argmax(near) == 2:
            notes.append((k, max(0, s - 0.02), end - s + 0.02))
    return notes


def note(row, seconds=6.0):
    """A row's audio from its strike on, seconds long at most."""
    os.makedirs(CACHE, exist_ok=True)
    tag = hashlib.sha1(f"{row['path']}|{row.get('start', 0):.4f}|{row.get('dur')}|{seconds}|8".encode()).hexdigest()[:16]
    p = os.path.join(CACHE, tag + '.npy')
    if os.path.exists(p):
        return np.load(p)
    lead = min(.3, row.get('start') or 0)  # (the filter below settles before the note)
    x = decode(row['path'], (row.get('start') or 0) - lead, lead + min(row['dur'], seconds + 1) if row.get('dur') else seconds + 2)
    # (the room's rumble, under what is played: cut across, it leaks over the whole strike)
    fc = max(14., min(35., .6 * 440 * 2 ** ((row['key'] - 69) / 12)))
    hp = signal.butter(4, fc, 'hp', fs=SR, output='sos')
    x = signal.sosfilt(hp, x, zi=signal.sosfilt_zi(hp) * x[0])[0].astype(np.float32)[int(lead * SR):]
    a = onset(x, int(0.6 * SR) if row.get('start') is not None else None)
    x = x[max(0, a - 24):][:int(seconds * SR)]
    np.save(p, x)
    return x


def _cached(tag, make):
    import json
    os.makedirs(CACHE, exist_ok=True)
    c = os.path.join(CACHE, 'at-' + hashlib.sha1(tag.encode()).hexdigest()[:12] + '.json')
    if not os.path.exists(c):
        json.dump(make(), open(c, 'w'))
    return json.load(open(c))


def _pitch(path):
    """The strongest partial's key: for a sound whose lowest mode is the loudest."""
    def make():
        x = decode(path, 0, 2)
        w = x[onset(x) + 1500:][:24000]
        X = np.abs(np.fft.rfft(w * np.hanning(len(w)), 1 << 18))
        X[:int(100 * (1 << 18) / SR)] = 0
        return float(69 + 12 * np.log2(np.argmax(X) * SR / (1 << 18) / 440))
    return _cached(path + '|pitch1', make)


def _scale(path, lo, hi, cents):
    """A long recording of single notes up the keyboard: every strike whose loudest partial is the next key's (or the
    last's again)."""
    def make():
        x = decode(path)
        e = 20 * np.log10(envelope(np.diff(x), 10) + 1e-9)
        r = e[6:] - np.array([e[i:i + 5].max() for i in range(len(e) - 6)])
        on, i = [], 0
        while i < len(r):
            if r[i] > 9:
                j = i + int(np.argmax(r[i:i + 8]))
                on.append((j + 5) * .01)
                i = j + 40
            else:
                i += 1
        out, last = [], lo - 1
        for a, b in zip(on, on[1:] + [len(x) / SR]):
            w = x[int((a + .05) * SR):int((a + .55) * SR)]
            if len(w) < 20000: continue
            X = np.abs(np.fft.rfft(w * np.hanning(len(w)), 1 << 18))
            k = 69 + 12 * np.log2((200 * (1 << 18) // SR + np.argmax(X[200 * (1 << 18) // SR:])) * SR / (1 << 18) / 440) - cents / 100
            if abs(k - round(k)) < .06 and last <= round(k) <= last + 1 and round(k) <= hi:
                last = int(round(k))
                out.append((last, a, min(8, b - a - .08)))
        return out
    return _cached(path + '|scale1', make)


def _files(*pat):
    return sorted(glob.glob(os.path.join(REF, *pat), recursive=True))


def _runs(folder, regex, vel):
    import json
    os.makedirs(CACHE, exist_ok=True)
    rows = []
    for p in _files(folder, '*.aif'):
        m = re.search(regex, os.path.basename(p))
        if not m:
            continue
        a, b = m['a'], m['b'] or m['a']
        keys = list(range(key_of(a), key_of(b) + 1))
        c = os.path.join(CACHE, 'run-' + hashlib.sha1((p + '|4').encode()).hexdigest()[:12] + '.json')
        if os.path.exists(c):
            cut = json.load(open(c))
        else:
            cut = run_notes(p, keys)
            json.dump(cut, open(c, 'w'))
        for k, s, d in cut:
            rows.append(dict(path=p, key=k, layer=m['d'], vel=vel[m['d']], start=s, dur=d))
    return rows


def rows(name):
    """An instrument's notes: path, key, layer (the recording's own name for the dynamic), vel (0..1, our reading of it)."""
    R = []
    if name == 'tine':  # (its layer 1 is the loudest: the source's sfz)
        for p in _files('epianos/rhodes-jrhodes3d/jRhodes3d-mono', 'A_*.flac'):
            m = re.search(r'A_(\d+)__.*_(\d)\.flac', p)
            R.append(dict(path=p, key=int(m[1]), layer=m[2], vel=[1.0, .85, .7, .55, .35][int(m[2]) - 1]))
    elif name == 'reed':
        for p in _files('epianos/gregsullivan/Wurlitzer EP200/Samples', '*.flac'):
            m = re.search(r'([a-g]b?)(\d)(pp|mp|ff|f)\.flac', os.path.basename(p))
            R.append(dict(path=p, key=key_of(m[1] + m[2]), layer=m[3], vel=dict(pp=.25, mp=.5, f=.8, ff=1.0)[m[3]]))
    elif name == 'pluckreed':
        for p in _files('epianos/gregsullivan/Pianet T/Samples', '*.flac'):
            m = re.search(r'(\d+)_.*_(P|FF|release)\.flac', os.path.basename(p))
            if m[2] != 'release':
                R.append(dict(path=p, key=int(m[1]), layer=m[2], vel=dict(P=.4, FF=1.0)[m[2]]))
    elif name == 'egrand':
        for p in _files('epianos/gregsullivan/CP80/Samples', '*.flac'):
            m = re.search(r'(\d+)-.*-(PP|MP|FF|F)\.flac', os.path.basename(p))
            R.append(dict(path=p, key=int(m[1]), layer=m[2], vel=dict(PP=.25, MP=.5, F=.75, FF=1.0)[m[2]]))
    elif name.startswith('harpsi'):
        which = name.split('-')[1] if '-' in name else 'unk'
        for p in _files('keys', f'harpsichord-vcsl-{which}', 'Sustains', '**', '*.wav'):
            m = re.search(r'_([A-G]#?\d)_', os.path.basename(p))
            if m:
                R.append(dict(path=p, key=key_of(m[1], 1), layer='one', vel=.8))
    elif name == 'upright':
        for p in _files('keys/upright-vcsl-knight', '**', 'Player_vl*.wav'):
            m = re.search(r'vl(\d)_rr\d_([A-G]#?-?\d)\.wav', os.path.basename(p))
            R.append(dict(path=p, key=key_of(m[2], 1), layer='v' + m[1], vel=[.5, .85][int(m[1]) - 1]))
        for p in _files('keys/upright-vsco2-player', 'Player_dyn1*.wav'):
            m = re.search(r'_(\d+)\.wav', os.path.basename(p))
            R.append(dict(path=p, key=21 + 2 * int(m[1]), layer='v0', vel=.2))
    elif name == 'grand':
        for p in _files('keys/grand-salamander/Samples', '*v*.flac'):
            m = re.fullmatch(r'([A-G]#?\d)v(\d+)\.flac', os.path.basename(p))
            R.append(dict(path=p, key=key_of(m[1]), layer='v' + m[2], vel={1: .2, 4: .37, 8: .54, 12: .75, 16: 1.0}[int(m[2])]))
    elif name in ('marimba', 'marimba-rubber'):
        R = _runs('mallets/marimba-iowa/dynamics', ('rubber' if 'rubber' in name else 'yarn') + r'\.(?P<d>\w+)\.(?P<a>[A-G]b?\d)(?P<b>[A-G]b?\d)?\.aif', dict(pp=.25, mf=.6, ff=1.0))
    elif name in ('vibes', 'vibes-damp'):
        R = _runs('mallets/vibraphone-iowa/dynamics', ('dampen' if 'damp' in name else 'sustain') + r'\.(?P<d>\w+)\.(?P<a>[A-G]b?\d)(?P<b>[A-G]b?\d)?\.aif', dict(pp=.25, mf=.6, ff=1.0))
    elif name in ('xylo', 'xylo-wood'):
        R = _runs('mallets/xylophone-iowa/dynamics', ('rosewood' if 'wood' in name else 'hardrubber') + r'\.(?P<d>\w+)\.(?P<a>[A-G]b?\d)(?P<b>[A-G]b?\d)?\.aif', dict(pp=.25, mf=.6, ff=1.0))
    elif name == 'glock':
        R = _runs('mallets/bells-iowa/dynamics', r'plastic\.(?P<d>\w+)\.(?P<a>[A-G]b?\d)(?P<b>[A-G]b?\d)?\.aif', dict(pp=.25, ff=1.0))
    elif name == 'crotale':
        for p in _files('mallets/crotales-iowa/dynamics', '*.aif'):
            m = re.search(r'crotale\.([A-G]b?\d)\.(pp|ff)\.aif', os.path.basename(p))
            R.append(dict(path=p, key=key_of(m[1]), layer=m[2], vel=dict(pp=.25, ff=1.0)[m[2]]))
    elif name == 'chimes':
        for p in _files('mallets/tubular-bells-2-vcsl', '*.wav'):
            m = re.search(r'_([A-G]#?\d)_v(\d)', os.path.basename(p))
            R.append(dict(path=p, key=key_of(m[1]), layer='v' + m[2], vel=dict(v2=.45, v4=1.0)['v' + m[2]]))
    elif name == 'chimes1':
        for p in _files('mallets/tubular-bells-1-vcsl', '*.wav'):
            m = re.search(r'_([A-G]#?\d)_(p+|f+)_', os.path.basename(p))
            R.append(dict(path=p, key=key_of(m[1]), layer=m[2], vel=dict(pp=.25, p=.4, f=.8, ff=.95, fff=1.0)[m[2]]))
    elif name == 'celesta':
        for p in _files('mallets/celesta-bickford', '*.wav'):
            R += [dict(path=p, key=k, layer='one', vel=.7, start=max(0, a - .03), dur=d) for k, a, d in _scale(p, 60, 108, 9)]
    elif name.startswith('ui:'):
        R = [dict(path=f'{name}:{i}', key=int(z['root']), layer='one', vel=.7) for i, z in enumerate(shipped(name[3:])[0])]
    elif name == 'pan':
        for p in _files('drums/steelpan-jlearman/flac', '*.flac'):
            # (two sessions of the one pan, SteelDrum and jsdb, and the low octave's softer strokes are only in the second.
            # The velocities are the middles of its .sfz file's crossfades)
            m = re.search(r'_(\d+)_+[A-G]b?\d_(\da?)(-\d)?\.flac', os.path.basename(p))
            if m: R.append(dict(path=p, key=int(m[1]), layer=m[2], vel={'1': .2, '2': .42, '3': .6, '3a': .79, '4': .95}[m[2]]))
    elif name == 'kalimba':
        for p in _files('drums/kalimba-freepats', '*', 'samples', '*.wav'):
            m = re.search(r'(\d)_(\d+)\.wav', os.path.basename(p))
            if m:
                k = _pitch(p)
                R.append(dict(path=p, key=int(round(k)), off=k - round(k), layer='one', vel=.7))
    else:
        raise KeyError(name)
    return R
