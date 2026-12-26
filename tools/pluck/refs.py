"""PLUCK LAB, the recordings: every plucked set on disk (~/dev/stellate-ref, never copied into the repository) as a
list of notes: file, start and end, key, string (when named), dynamic 0..1, take. Mono, 48 kHz, cut at the onset."""
from scipy.signal import butter, sosfilt
import os, re, subprocess, glob, json
import numpy as np

REF = os.environ.get('STELLATE_REF', os.path.expanduser('~/dev/stellate-ref'))
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
CACHE = os.path.join(REF, 'fit-cache/pluck')  # (decoded recordings stay with the recordings, never in a checkout)
SR = 48000
NAMES = dict(c=0, d=2, e=4, f=5, g=7, a=9, b=11)


def key_of(name):
    m = re.match(r'^([a-gA-G])([#b]?)(-?\d)$', name)
    return 12 * (int(m[3]) + 1) + NAMES[m[1].lower()] + {'#': 1, 'b': -1, '': 0}[m[2]]


def load(path):
    """a file as mono float32 at 48 kHz (decoded once, kept in the cache)"""
    os.makedirs(CACHE, exist_ok=True)
    out = os.path.join(CACHE, re.sub(r'[^A-Za-z0-9]+', '_', os.path.relpath(path, REF)) + '.npy')
    if os.path.exists(out):
        return np.load(out).astype(np.float32)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).copy()
    if '-iowa' not in path:  # (a single note: nine seconds are enough)
        x = x[:SR * 9]
    np.save(out, x.astype(np.float16))
    return x


def library(path):
    """a note of the installed sampler library: one channel where the two disagree, and no copy kept"""
    import heard
    return heard.library_load(path).astype(np.float32)


def clean(x, key):
    """a room's rumble taken out (a quiet note's can be as loud as the note, and is found first): a fourth-order high-pass at 28 Hz,
    lower under a lower note"""
    return sosfilt(butter(4, min(28., .6 * 440 * 2 ** ((key - 69) / 12)), 'high', fs=SR, output='sos'), x).astype(np.float32)


def onset(x):
    """the sample where the string is let go. A finger or pick touches the string some 5 to 20 ms before, 20 to 40 dB
    down: the onset is the foot of the steep rise that brings the note within 14 dB of its first peak"""
    hop, w = 24, 72
    n = min(len(x), SR * 2) // hop - 4
    c = np.concatenate([[0], np.cumsum(x[:SR * 2 + 400].astype(np.float64) ** 2)])
    i0 = np.arange(n) * hop
    e = 10 * np.log10((c[i0 + w] - c[i0]) / w + 1e-12)
    top = e.max()
    i = int(np.argmax(e > top - 24))          # the note is about here
    pk = e[i:i + 160].max()                   # its first 80 ms
    j = i + int(np.argmax(e[i:i + 160] > pk - 14))
    while j > 0 and e[j - 1] < e[j] - 0.4 and e[j] > pk - 32:
        j -= 1
    return j * hop + w // 2


def _files(sub, pat):
    return sorted(glob.glob(os.path.join(REF, sub, '**', pat), recursive=True))


def _iowa(sub, strings):
    """Iowa's runs: one string, a chromatic run a file; cut at its onsets"""
    out = []
    for f in _files(sub, '*.aif*'):
        m = re.search(r'\.(pp|mf|ff)\.sul(_?[A-Z])\.([A-G]b?\d)([A-G]b?\d)?\.aif', os.path.basename(f))
        if not m or '/notes/' in f:
            continue
        lo = key_of(m[3]); hi = key_of(m[4]) if m[4] else lo
        out.append(dict(file=f, run=(lo, hi), string=strings[m[2]] if m[2] in strings else None, vel=dict(pp=.26, mf=.63, ff=.88)[m[1]]))
    return out


def cut_run(x, lo, hi):
    """a run's onsets: hi - lo + 1 notes, the strongest rises, at least 0.4 s apart"""
    n = hi - lo + 1
    hop = 240
    from scipy.signal import butter, sosfilt
    y = sosfilt(butter(4, 70, 'hp', fs=SR, output='sos'), x)
    e = np.array([np.sqrt(np.mean(y[i:i + 2 * hop] ** 2)) for i in range(0, len(y) - 2 * hop, hop)]) + 1e-7
    d = 20 * np.log10(e)
    r = np.zeros_like(d)
    r[4:] = d[4:] - np.minimum(d[2:-2], d[:-4])  # rise over 20 ms
    r *= (d > d.max() - 30)
    picks = []
    order = np.argsort(-(r + 0.3 * (d - d.max())))
    for i in order:
        if r[i] < 6:
            continue
        if all(abs(i - p) * hop > 0.4 * SR for p in picks):
            picks.append(int(i))
        if len(picks) == n:
            break
    picks.sort()
    return [max(0, (p - 6) * hop) for p in picks]


def index(name):
    """a set's notes: dicts with file, key, vel (0..1), string or None, take; start and end in samples where cut"""
    N = []
    if name == 'nylon':
        S = dict(E=0, A=1, D=2, G=3, B=4)
        S['_E'] = 5
        return _iowa('guitars/classical-iowa/dynamics', S)
    if name == 'steel':
        for f in _files('guitars/steel-discordgm-martin', '*.wav'):
            m = re.search(r'_(\d{3})__?([A-G][#b]?\d)_', f)
            N.append(dict(file=f, key=int(m[1]), vel=.63))
    if name in ('archtop', 'archtop-pickup'):
        t = '1' if name == 'archtop' else '2'
        for f in _files('guitars/archtop-karoryfer-shiny', f'*_vl?_rr?_{t}.wav'):
            m = re.match(r'([a-g]b?\d)_vl(\d)_rr(\d)', os.path.basename(f))
            N.append(dict(file=f, key=key_of(m[1]), vel=[.26, .45, .65, .88][int(m[2]) - 1], take=int(m[3])))
    if name == 'electric':
        for f in _files('guitars/electric-freepats-fsbs-direct', '*.flac'):
            m = re.search(r'([A-G][#b]?\d)_s(\d)_(\w+)\.flac$', f)
            if m:
                N.append(dict(file=f, key=key_of(m[1]), string=int(m[2]) - 1, vel=.4 if 'soft' in f.lower() else .7, take=m[3]))
    if name.startswith('strat-'):
        OP = [64, 59, 55, 50, 45, 40]
        pos = dict(bridge='Bridge', middle='Middle', neck='Neck')[name[6:]]
        for f in _files('guitars/electric-egfxset-clean', '*.wav'):
            if os.path.basename(os.path.dirname(f)) != pos:
                continue
            m = re.match(r'(\d)-(\d+)\.wav', os.path.basename(f))
            N.append(dict(file=f, key=OP[int(m[1]) - 1] + int(m[2]), string=6 - int(m[1]), vel=.63))
    if name == 'emily':
        for f in _files('guitars/electric-karoryfer-emily', '*.wav'):
            m = re.match(r'([a-g]b?\d)_(p|mp|mf|f)_rr(\d)\.wav', os.path.basename(f))
            if m:
                N.append(dict(file=f, key=key_of(m[1]), vel=dict(p=.26, mp=.45, mf=.63, f=.88)[m[2]], take=int(m[3])))
    if name == 'bass':
        for f in _files('guitars/bass-karoryfer-darkblack', '*.wav'):
            m = re.match(r'darkblack_([a-g]b?\d)_(p|mp|mf|f)_rr(\d)\.wav', os.path.basename(f))
            if m:
                N.append(dict(file=f, key=key_of(m[1]) - 12, vel=dict(p=.26, mp=.45, mf=.63, f=.88)[m[2]], take=int(m[3])))
    if name == 'picked':
        P = dict(E=28, F=29, G=31, A=33, B=35, C=36, D=38)
        for f in _files('guitars/bass-freepats-yr-picked', '*.flac'):
            m = re.search(r'([A-G])(#?)(\d?)\.flac$', f)
            k = P[m[1]] + (1 if m[2] else 0) + (12 if m[3] == '2' else 0)
            N.append(dict(file=f, key=k, vel=.7))
    if name == 'upright':
        for f in _files('guitars/upright-dsmolken', 'pizz_*.wav'):
            m = re.match(r'pizz_([a-g]b?\d)_([pmf])([a-d]?)\.wav', os.path.basename(f))
            if m:
                N.append(dict(file=f, key=key_of(m[1]), vel=dict(p=.26, m=.63, f=.88)[m[2]], take=m[3]))
    if name == 'meatbass':
        for f in _files('guitars/upright-karoryfer-meatbass', '*.wav'):
            m = re.match(r'([a-g]b?\d)_vl(\d)_rr(\d)\.wav', os.path.basename(f))
            if m:
                N.append(dict(file=f, key=key_of(m[1]), vel=[.26, .45, .65, .88][int(m[2]) - 1], take=int(m[3])))
    if name == 'harp':
        for f in _files('guitars/harp-vcsl-concert', '*.wav'):
            m = re.match(r'KSHarp_([A-G]#?\d)_(p|mp|mf|f)\d', os.path.basename(f))
            N.append(dict(file=f, key=key_of(m[1]), vel=dict(p=.26, mp=.45, mf=.63, f=.88)[m[2]]))
    if name == 'folkharp':
        for f in _files('guitars/harp-vcsl-folk', '*.wav'):
            m = re.search(r'Normal_([A-G]#?\d)_v(\d)', f)
            N.append(dict(file=f, key=key_of(m[1]) + 12, vel=[.26, .55, .85][int(m[2]) - 1]))
    if name == 'ukulele':
        for f in _files('guitars/ukulele-freepats', '*.flac'):
            m = re.match(r'(?:Ukulele )?([A-G]#?\d)\.flac$', os.path.basename(f))
            if m:
                N.append(dict(file=f, key=key_of(m[1]), vel=.63))
    if name == 'banjo':
        for f in _files('guitars/ganjo', '*.wav'):
            m = re.search(r' - ([A-G]#?\d)(?:_(\d))?\.wav$', f)
            if m:
                N.append(dict(file=f, key=key_of(m[1]) - 12, vel=.7, take=m[2] or 1))
    if name == 'sitar':
        ks = [0, 2, 4, 5, 7, 9, 11]
        for i in range(26):
            f = os.path.join(REF, 'guitars/sitar-discordgm/105-Sitar/Str%02d.flac' % (i + 1))
            N.append(dict(file=f, key=36 + 12 * (i // 7) + ks[i % 7], vel=.63))
    if name == 'dantranh':
        for f in _files('guitars/dantranh-vcsl', '*.wav'):
            m = re.match(r'([A-G]#?\d)_(mf|f|ff)_(\d)\.wav$', os.path.basename(f)) or re.match(r'([A-G]#?\d)_\w*?_?(mf|f|ff)_(\d)\.wav$', os.path.basename(f))
            if m and '/Vibrato/' not in f and '/Gliss' not in f and '/Trem' not in f:
                N.append(dict(file=f, key=key_of(m[1]) + 12, vel=dict(mf=.5, f=.7, ff=.9)[m[2]], take=int(m[3])))
    if name in ('oud', 'koto', 'dulcimer', 'muted', 'harmonics', 'slap', 'pop', 'fretless', 'sitar2'):  # (the sampler library that comes with GarageBand, where it is installed: read where it lies, never copied, model_lab/heard.py)
        import sys; sys.path.insert(0, os.path.join(ROOT, 'tools/model_lab')); import heard
        for r in heard.library_index(name.rstrip('2')):
            N.append(dict(file=r['lib'], lib=True, key=r['key'], vel=dict(p=.4, f=.88, v3=.3, v5=.63, v7=.9, sft=.31, med=.63, hrd=.9).get(r['dyn'], r['vel'] / 127), take=r['take']))
    return N


def notes(name, most=130, secs=5.0):
    """the set's notes cut and loaded: x from the onset (with 10 ms before), key, vel, string, held (every fifth held out)"""
    out = []
    for r in index(name):
        x = clean(library(r['file']) if r.get('lib') else load(r['file']), min(r.get('key') or 40, r['run'][0] if 'run' in r else 127))
        if 'run' in r:
            lo, hi = r['run']
            at = cut_run(x, lo, hi)
            if len(at) != hi - lo + 1:
                continue
            for i, a in enumerate(at):
                b = at[i + 1] - 480 if i + 1 < len(at) else len(x)
                out.append(dict(r, key=lo + i, x=x[a:b]))
        else:
            out.append(dict(r, x=x))
    out.sort(key=lambda r: (r.get('string') if r.get('string') is not None else -1, round(r['vel'], 2), r['key'], str(r.get('take'))))
    if len(out) > most:
        out = [out[int(i)] for i in np.linspace(0, len(out) - 1, most)]
    for i, r in enumerate(out):
        x = r['x']
        o = onset(x)
        a = max(0, o - 480)
        y = np.zeros(int(secs * SR) + 480, np.float32)
        z = x[a:a + len(y)]
        y[480 - (o - a):480 - (o - a) + len(z)][:] = z[:len(y) - (480 - (o - a))]
        r['x'] = y
        r['len'] = min(len(z), len(y)) / SR
        r['held'] = i % 5 == 2
    return out


if __name__ == '__main__':
    import sys
    for s in sys.argv[1:]:
        N = notes(s)
        print(s, len(N), 'notes', sorted({n['key'] for n in N}), sorted({round(n['vel'], 2) for n in N}))
