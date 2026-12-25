"""Recorded and rendered notes of sustained instruments, measured alike (docs/FIT.md 9).

A note is described by its pitch, its harmonics' levels (dB, absolute), the noise between them (third octaves, dB
against the harmonics' power), its attack (how long it takes to speak, the harmonics as it does) and its level.
"""
import json, os, pickle, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
REF = Path.home() / 'dev/stellate-ref'
WORK = ROOT / 'build/work'
SR = 44100
THIRD = 50 * 2 ** (np.arange(26) / 3)  # third-octave centres, 50 Hz to 16 kHz
NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def hz(key):
    return 440 * 2 ** ((np.asarray(key, float) - 69) / 12)


def key_of(name):
    """C4 is 60; Db3, C#3."""
    m = re.fullmatch(r'([A-G])([b#]?)(-?\d)', name)
    return NAMES[m[1]] + {'': 0, 'b': -1, '#': 1}[m[2]] + 12 * (int(m[3]) + 1)


def load(path, sr=SR):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)


def wav(path, x, sr=SR):
    x = np.clip(np.asarray(x), -1, 1)
    d = (x * 32767).astype('<i2').tobytes()
    import struct
    with open(path, 'wb') as f:
        f.write(b'RIFF' + struct.pack('<I', 36 + len(d)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, sr, sr * 2, 2, 16) + b'data' + struct.pack('<I', len(d)) + d)


def envelope(x, sr=SR, win=0.01, hop=0.005):
    w, h = int(win * sr), int(hop * sr)
    c = np.concatenate([[0], np.cumsum(x * x)])
    i = np.arange(0, max(1, len(x) - w), h)
    return 10 * np.log10((c[i + w] - c[i]) / w + 1e-14)


def pitch(x, f, sr=SR, semis=1.2):
    """The fundamental near f (Hz) by the harmonics' comb, refined; and how clear it is (0..1, autocorrelation)."""
    n = len(x)
    w = np.hanning(n)
    N = 1 << int(np.ceil(np.log2(n * 4)))
    P = np.abs(np.fft.rfft(x * w, N))
    c = np.arange(-semis * 100, semis * 100 + 1, 2)
    fs = f * 2 ** (c / 1200)
    s = np.zeros(len(c))
    for h in range(1, 13):
        k = fs * h * N / sr
        if k[-1] > N / 2 - 2: break
        s += np.interp(k, np.arange(len(P)), P) ** 0.5
    f1 = fs[np.argmax(s)]
    num = den = 0
    for h in range(1, 7):
        k0 = int(round(f1 * h * N / sr)); r = max(2, int(0.02 * f1 * h * N / sr))
        if k0 + r >= len(P) - 1: break
        k = k0 - r + int(np.argmax(P[k0 - r:k0 + r + 1]))
        if k < 1: continue
        a, b, d = np.log(P[k - 1:k + 2] + 1e-20)
        o = 0.5 * (a - d) / (a - 2 * b + d) if a - 2 * b + d < 0 else 0
        wt = P[k] ** 2
        num += wt * (k + o) * sr / N / h; den += wt
    f2 = num / den if den else f1
    ac = np.fft.irfft(np.abs(np.fft.rfft(x - x.mean(), 2 * n)) ** 2)
    lag = sr / f2
    q = np.interp(lag, np.arange(n), ac[:n]) / (ac[0] + 1e-30) / max(1e-3, 1 - lag / n)
    return f2, float(np.clip(q, 0, 1))


def spectrum(x, f0, sr=SR, top=16000, at=0.3, until=None):
    """Steady harmonics (dB of a sine's power), the noise density between them by third octave (dB power in band)."""
    N = int(max(2048, round(8 * sr / f0)))
    w = np.blackman(N); cg = w.sum() / 2; ng = (w * w).sum()
    H = max(1, int(min(top, sr / 2 - 200) / f0))
    F = 1 << int(np.ceil(np.log2(N * 2)))
    frames = []
    a = int(at * sr); b = len(x) if until is None else int(until * sr)
    if b - a < N: a = max(0, b - N)
    st = max(1, min(int(0.03 * sr), max(1, (b - a - N)) // 4 + 1))
    noises = []
    fr = np.arange(F // 2 + 1) * sr / F
    near = np.abs(fr / f0 - np.round(fr / f0)) * f0 * N / sr > 3.2  # (outside the harmonics' lobes)
    band = np.round(3 * np.log2(np.maximum(fr, 1) / 50)).astype(int)
    for i in list(range(a, max(a + 1, b - N + 1), st))[:40]:
        s = x[i:i + N]
        if len(s) < N: s = np.pad(s, (0, N - len(s)))
        P = np.abs(np.fft.rfft(s * w, F)) ** 2
        h = np.empty(H)
        for j in range(H):
            k = (j + 1) * f0 * F / sr; r = max(1, int(round(F / N * 0.8 + 0.004 * k)))
            k0 = int(round(k)); h[j] = P[max(0, k0 - r):k0 + r + 1].max()
        frames.append(h / cg ** 2 / 2)
        nb = np.full(len(THIRD), np.nan)
        for t in range(len(THIRD)):
            m = near & (band == t)
            lo, hi = THIRD[t] * 2 ** (-1 / 6), THIRD[t] * 2 ** (1 / 6)
            if m.sum() >= 3: nb[t] = np.mean(P[m]) / ng * 2 * (hi - lo) / sr
        noises.append(nb)
    H_ = 10 * np.log10(np.median(frames, 0) + 1e-14)
    n = np.median(noises, 0)
    return H_, 10 * np.log10(n + 1e-14)


def measure(x, key, sr=SR, f0=None, steady=None, dur=None):
    """One note (its onset inside x, silence or nothing before it)."""
    e = envelope(x, sr)
    if e.max() < -100: return None
    L = steady_level = np.median(np.sort(e)[int(len(e) * .5):])
    on = int(np.argmax(e > L - 25))
    t_on = on * 0.005
    dur = dur or len(x) / sr
    a = min(t_on + 0.35, max(0, dur - 0.35)); b = max(a + 0.25, min(dur - 0.08, a + 1.6))
    seg = x[int(a * sr):int(b * sr)]
    if len(seg) < 0.1 * sr: return None
    f, q = pitch(seg, f0 or hz(key), sr)
    h, n = spectrum(x, f, sr, at=a, until=b)
    tot = 10 * np.log10(np.sum(10 ** (h / 10)) + 1e-14)
    def cross(v): i = np.argmax(e > L - v); return i * 0.005 - t_on
    # the harmonics as it speaks: every 10 ms, a window of three periods
    N = int(max(512, 4 * sr / f)); w = np.hanning(N)
    early = []
    for t in (0.0, .02, .04, .07, .1, .15, .22, .3):
        i = int((t_on + t) * sr); s = x[max(0, i):i + N]
        if len(s) < N: s = np.pad(s, (0, N - len(s)))
        s = s * w
        ph = np.exp(-2j * np.pi * f / sr * np.outer(np.arange(1, 9), np.arange(N)))
        early.append(10 * np.log10(np.abs(ph @ s) ** 2 / (w.sum() / 2) ** 2 / 2 + 1e-14) - tot)
    fr = f * np.arange(1, len(h) + 1)
    p = 10 ** (h / 10)
    # how the pitch settles: cents off the steady note at 30..200 ms
    pt = []
    for t in (.03, .06, .1, .15, .2):
        i = int((t_on + t) * sr); W = int(max(.03 * sr, 5 * sr / f)); s = x[i:i + W]
        g = pitch(s, f, sr, 2)[0] if len(s) == W and np.any(s) else 0
        pt.append(1200 * np.log2(g / f) if g > 0 else np.nan)
    # vibrato and drift: the pitch and the level in the steady part, 20 ms a step
    return dict(key=int(key), f0=f, cents=1200 * np.log2(f / hz(key)), clear=q, harm=h, noise=n, total=tot, level=L,
                nhr=10 * np.log10(np.nansum(10 ** (n / 10)) + 1e-14) - tot, centroid=float((fr * p).sum() / p.sum()),
                ampcent=float((fr * p ** .5).sum() / (p ** .5).sum()), speak=cross(3), rise=cross(6) - cross(20), early=np.array(early),
                settle=np.array(pt), dur=dur)


# ---- the recordings: runs cut into notes, single notes

def cut(x, keys, sr=SR):
    """A chromatic run cut into its notes: [(key, start, end)], the keys from the file's name in order."""
    e = envelope(x, sr, .02, .01)
    lo, hi = np.percentile(e, 5), np.percentile(e, 98)
    out = None
    for frac in (.45, .55, .35, .65, .25, .75, .15):
        th = lo + frac * (hi - lo)
        on = e > th
        # gaps under 60 ms closed, sounds under 200 ms dropped
        d = np.flatnonzero(np.diff(np.concatenate([[0], on.astype(int), [0]])))
        s = [[a, b] for a, b in d.reshape(-1, 2)]
        m = []
        for a, b in s:
            if m and a - m[-1][1] < 6: m[-1][1] = b
            else: m.append([a, b])
        m = [(a, b) for a, b in m if b - a > 25]
        if out is None or abs(len(m) - len(keys)) < abs(len(out) - len(keys)): out = m
        if len(m) == len(keys): break
    res = []
    floor = np.percentile(e, 5)
    prev = 0
    for i, (a, b) in enumerate(out):
        nxt = out[i + 1][0] if i + 1 < len(out) else len(e)
        s = x[int((a + .3 * (b - a)) * .01 * sr):int((a + .8 * (b - a)) * .01 * sr)]
        s = s[:int(1.0 * sr)]
        best = max(((pitch(s, hz(k), sr, .5)[1] - .0 * abs(k - keys[0]), k) for k in keys), default=None)
        # among keys an octave apart the clearest shortest period: take the best score, ties to the higher
        k = keys[i] if len(out) == len(keys) else best[1]  # (as many as the name says: in its order)
        res.append([k, max(prev, a * .01 - .12), min(nxt * .01, b * .01 + .15), best[0], (b - a) * .01])
        prev = b * .01
    return res


def run_keys(name):
    m = re.fullmatch(r'([A-G][b#]?\d)([A-G][b#]?\d)?', name)
    a = key_of(m[1]); b = key_of(m[2]) if m[2] else a
    if b < a: b = a + 11 if False else key_of(m[2]) + 12 * ((a - b) // 12 + 1)
    return list(range(a, b + 1))


def job(args):
    path, dyn, kind, info, inst = args
    out = []
    try:
        x = load(path)
        if kind == 'run':
            got = cut(x, info)
            for k, a, b, q, d in got:
                if q < .6: continue
                r = measure(x[int(a * SR):int(b * SR)], k)
                if r and r['clear'] > .5: r.update(file=str(path), start=a, end=b, dyn=dyn, inst=inst); out.append(r)
        else:
            r = measure(x, info)
            if r and r['clear'] > .5: r.update(file=str(path), start=0, end=len(x) / SR, dyn=dyn, inst=inst); out.append(r)
    except Exception as ex:
        print('!', path, ex, file=sys.stderr)
    return out


def tasks():
    t = []
    W, F, O = REF / 'winds-iowa', REF / 'flutes-reeds', REF / 'organs'
    def iowa(inst, d, pat):
        for p in sorted(d.glob('*.aif*')):
            m = re.fullmatch(pat + r'\.(pp|mf|ff)\.([A-G][b#]?\d(?:[A-G][b#]?\d)?)\.aiff?', p.name)
            if m: t.append((p, m[1], 'run', run_keys(m[2]), inst))
    iowa('soprano', W / 'dynamics', r'SopSax\.NoVib'); iowa('alto', W / 'dynamics', r'AltoSax\.NoVib')
    iowa('trumpet', W / 'dynamics', r'Trumpet\.novib'); iowa('trombone', W / 'dynamics', 'TenorTrombone')
    iowa('horn', W / 'dynamics', 'Horn'); iowa('tuba', W / 'dynamics', 'Tuba'); iowa('basstrombone', W / 'dynamics', 'BassTrombone')
    iowa('flute', F / 'flute-iowa/dynamics', r'flute\.nonvib'); iowa('altoflute', F / 'altoflute-iowa/dynamics', 'AltoFlute')
    iowa('clarinet', F / 'clarinet-bb-iowa/dynamics', 'BbClar'); iowa('bassclarinet', F / 'clarinet-bass-iowa/dynamics', 'BassClarinet')
    iowa('oboe', F / 'oboe-iowa/dynamics', 'oboe'); iowa('bassoon', F / 'bassoon-iowa/dynamics', 'Bassoon')
    iowa('flutevib', F / 'flute-iowa/dynamics', r'flute\.vib')
    def single(inst, d, pat, dyn='mf', up=12):
        for p in sorted(d.glob('*.wav')):
            m = re.search(pat, p.name)
            if m and p.stat().st_size > 1000: t.append((p, dyn, 'one', key_of(m[1]) + up, inst))
    note = r'_([A-G]#?\d)_'
    for a, b in (('sopranorecorder', 'soprano'), ('altorecorder', 'alto'), ('tenorrecorder', 'tenor'), ('bassrecorder', 'bass')):
        single(a, F / f'baroque-{b}-recorder-vcsl/Sustain', note)
    single('ocarina', F / 'ocarina-small-vcsl/Sustain', note)
    single('ocarina2', F / 'ocarina-typical-vcsl/Sustains/Sus', note)
    single('piccolo', F / 'piccolo-vsco2/Sus', note)
    single('tenor', F / 'tenorsax-vcsl/Non-Vibrato', r'_([A-G]#?\d)_vl2', 'mf'); single('tenor', F / 'tenorsax-vcsl/Non-Vibrato', r'_([A-G]#?\d)_vl3', 'ff')
    for p in sorted((F / 'bari-mtg-wav').glob('bar_[pmf]_*.wav')):  # (numbered up the keys from concert C2)
        d, i = p.stem.split('_')[1:]
        t.append((p, {'p': 'pp', 'm': 'mf', 'f': 'ff'}[d], 'one', 35 + int(i), 'baritone'))
    for n in ('special20-c', 'special20-f', 'super64'):
        for d in ('Normal', 'Soft', 'Accented'):
            single('harmonica', O / f'harmonica-hohner-{n}-vcsl/Sustains/{d}', r'_([A-G]#?\d)[_.]', {'Normal': 'mf', 'Soft': 'pp', 'Accented': 'ff'}[d])
    single('organ8', O / "renaissance-organ-vcsl/8'", note); single('organ4', O / "renaissance-organ-vcsl/4'", note, up=24)
    single('organfull', O / 'renaissance-organ-vcsl/Full', note)
    single('churchquiet', O / 'pipeorgan-vcsl/Quiet', note); single('churchloud', O / 'pipeorgan-vcsl/Loud', r'_([A-G]#?\d)[_.]')
    single('harmonium', O / 'harmonium-euterpea/euterpea harmonium/Samples', r'Harmonium_([A-G]#?\d)\.', up=12)  # (named an octave low: only their even harmonics sound)
    for d in ('pp', 'mf', 'ff'):
        single('accordion', O / 'accordion-tinysol/Keyboards/Accordion/ordinario', rf'Acc-ord-([A-G]#?\d)-{d}-(?:N|alt1)-N', d, 0)
    # (recordings kept anywhere else, never in the repository: S88_REF_EXTRA/<instrument>/<key>_<pp|mf|ff>.wav)
    X = os.environ.get('S88_REF_EXTRA')
    for p in sorted(Path(X).glob('*/*.wav')) if X else ():
        m = re.fullmatch(r'(\d+)_(pp|mf|ff)', p.stem)
        if m: t.append((p, m[2], 'one', int(m[1]), p.parent.name))
    # Philharmonia's archive, unpacked once: cor anglais, contrabassoon
    P = Path.home() / 'Library/Caches/Stellate/Philharmonia'
    for z, inst in (('cor anglais', 'englishhorn'), ('contrabassoon', 'contrabassoon')):
        d = WORK / 'phil' / inst
        if not d.exists() and (P / (z + '.zip')).exists():
            d.mkdir(parents=True); subprocess.run(['unzip', '-qj', str(P / (z + '.zip')), '-d', str(d)], check=True)
        for p in sorted(d.glob('*.mp3')):
            m = re.fullmatch(r'[\w-]+?_([A-G]s?\d)_(1|15|long)_(pianissimo|piano|mezzo-forte|forte|fortissimo)_normal\.mp3', p.name)
            if m: t.append((p, {'pianissimo': 'pp', 'piano': 'pp', 'mezzo-forte': 'mf', 'forte': 'ff', 'fortissimo': 'ff'}[m[3]], 'one', key_of(m[1].replace('s', '#')), inst))
    return t


def refs(rebuild=False):
    p = WORK / 'refs.pkl'
    if p.exists() and not rebuild: return pickle.load(open(p, 'rb'))
    with ProcessPoolExecutor(6) as ex: r = [n for l in ex.map(job, tasks()) for n in l]
    q = p.with_suffix('.tmp')
    with open(q, 'wb') as f: pickle.dump(r, f)
    q.replace(p)
    return r


if __name__ == '__main__':
    R = refs(True)
    from collections import Counter
    c = Counter((r['inst'], r['dyn']) for r in R)
    for k in sorted(c): 
        ks = sorted(r['key'] for r in R if (r['inst'], r['dyn']) == k)
        print(k, c[k], ks)

