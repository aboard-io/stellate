"""PLUCK LAB: the renderer driven, and the judge: how far a rendered note is from a recorded one, as heard.

The judge (`compare`): both notes through 40 bands an ERB-scale apart (50 Hz to 14 kHz), each band's energy in windows
that double in length from the onset (0 to 5, 10, 20, 40, 80, 160, 320, 640, 1280, 2560 ms), in dB. The error is the mean
|difference| after one gain for the whole note, each cell weighed by how loud it is in either note (full within 25 dB of
the loudest, none at 60 dB under, none under the recording's own noise). ATT is that over the first 40 ms, SUS from 40 to
640 ms, TAIL after. ENV: the whole level's error by window. BAL: the band levels over the note, time left out."""
import os, subprocess, sys, tempfile, functools
import numpy as np
import scipy.fft as sfft
from concurrent.futures import ThreadPoolExecutor
from refs import SR, ROOT, notes

LAB = os.path.join(ROOT, 'build/lab')
NB = 40
JOBS = int(os.environ.get('JOBS', 4))
EDGES = np.array([0, 5, 10, 20, 40, 80, 160, 320, 640, 1280, 2560]) / 1000
NF = 1 << 17


def _erb(f): return 21.4 * np.log10(1 + 0.00437 * f)
def _hz(e): return (10 ** (e / 21.4) - 1) / 0.00437


CEN = _hz(np.linspace(_erb(50), _erb(14000), NB))
BW = 24.7 * (1 + 0.00437 * CEN)


@functools.lru_cache(None)
def _bank():
    """the bands as weights on a short spectrum's bins, by window (a window of W ms sees its bands through its own FFT)"""
    M = 8192
    f = np.arange(NF // 2 + 1) * SR / NF
    lo = np.array([max(0, int((c - 2.2 * b) * NF / SR)) for c, b in zip(CEN, BW)])
    wid = min(M, int(4.5 * BW.max() * NF / SR))
    idx = np.minimum(lo[:, None] + np.arange(M)[None], NF // 2)
    g = np.exp(-0.5 * ((f[idx] - CEN[:, None]) / (0.6 * BW[:, None])) ** 2)
    g[np.abs(f[idx] - CEN[:, None]) > 2.2 * BW[:, None]] = 0
    t = np.arange(M) * (NF / M) / SR - 480 / SR
    cut = np.searchsorted(t, EDGES)
    return M, idx, g.astype(np.float32), cut


def bands(x, pre=480):
    """NB x windows of energy (power summed), x with 480 samples before the onset"""
    y = np.zeros(NF, np.float32); n = min(len(x), int(2.6 * SR) + pre); y[:n] = x[:n]
    X = sfft.rfft(y)
    M, idx, g, cut = _bank()
    z = sfft.ifft(X[idx] * g, axis=1)
    e = np.cumsum(z.real ** 2 + z.imag ** 2, axis=1, dtype=np.float64)
    e = np.concatenate([np.zeros((NB, 1)), e], 1)
    return (e[:, cut[1:]] - e[:, cut[:-1]]) / np.maximum(np.diff(cut), 1) * (M / NF * 2) ** 2


def noise_floor(N):
    """the recordings' own noise, by band, dB: each note's last quarter second, and the quietest tenth of the notes. Kept with
    each note (compare hears nothing within 5 dB of it)"""
    L = []
    for n in N:
        k = int(n['len'] * SR)
        if k < 24000: continue
        z = np.zeros(480 + 12000 + 480, np.float32); z[480:480 + 12000] = n['x'][k - 12000:k] * np.hanning(12000); L.append(10 * np.log10(bands(z)[:, :7] @ np.diff(EDGES)[:7] / .25 / .375 + 1e-14))
    f = np.quantile(np.array(L), .1, 0) if len(L) >= 4 else np.full(NB, -140.)
    for n in N: n['noise'] = f
    return N


_REC = {}


def compare(rec, mod, reclen=9, noise=None):
    """dict of the errors in dB; rec is either a waveform (480 pre-samples) or precomputed (NB, 10) dB bands"""
    if isinstance(rec, np.ndarray) and rec.ndim == 2 and rec.shape[0] == NB:
        A = rec
    else:
        k = (id(rec), len(rec), float(rec[600]))  # (a recording's own bands, kept)
        if k not in _REC: _REC[k] = 10 * np.log10(bands(rec) + 1e-14)
        A = _REC[k]
    B = 10 * np.log10(bands(mod) + 1e-14)
    top = A.max()
    use = np.ones_like(A, bool)
    use[:, EDGES[1:] > max(reclen - 0.03, 0.03)] = False
    fl = np.full((NB, 1), top - 60.) if noise is None else np.maximum(top - 60, noise + 5)[:, None]
    A = np.maximum(A, fl)
    def score(g):
        b = np.maximum(B + g, fl); w = np.clip((np.maximum(A, b) - np.maximum(fl, top - 60)) / 35 * (np.maximum(A, b) > fl + .5), 0, 1) * use
        return (w * np.abs(A - b)).sum() / w.sum()
    g0 = top - B.max()
    gs = g0 + np.arange(-12, 12.1, 1.0); g = gs[int(np.argmin([score(q) for q in gs]))]
    b = np.maximum(B + g, fl); w = np.clip((np.maximum(A, b) - np.maximum(fl, top - 60)) / 35 * (np.maximum(A, b) > fl + .5), 0, 1) * use
    D = np.abs(A - b)
    part = lambda lo, hi: float((w * D)[:, lo:hi].sum() / max(w[:, lo:hi].sum(), 1e-9))
    pw = lambda Z: 10 * np.log10((10 ** (Z / 10)).sum(0))
    env = np.abs(pw(A) - pw(b))[use[0]]
    dur = np.diff(EDGES)
    bal = lambda Z: 10 * np.log10((10 ** (Z / 10) * dur * use).sum(1) + 1e-14)
    ba, bb = bal(A), bal(b); wb = np.clip((np.maximum(ba, bb) - ba.max() + 50) / 30, 0, 1)
    return dict(E=score(g), ATT=part(0, 4), SUS=part(4, 8), TAIL=part(8, 10), ENV=float(env.mean()),
                BAL=float((wb * np.abs(ba - bb)).sum() / wb.sum()), gain=float(g), diff=(b - A) * (w > .2))


def build(name='probe', fit=True):
    """the probe: Guitar.cpp and HandPercussion.cpp from the tree (fit: a model's numbers readable from a file), the rest
    from build/native or build/engine's library"""
    out = os.path.join(LAB, name)
    os.makedirs(LAB, exist_ok=True)
    s = ROOT + '/src/stellate88/'
    libdir = ROOT + '/build/native' if os.path.exists(ROOT + '/build/native/libs88_engine.a') else ROOT + '/build/engine'
    libs = [libdir + '/libs88_%s.a' % l for l in ('engine', 'dsp_core', 'micro', 'pocketfft', 'yyjson', 'musl_math')]
    if os.path.exists(libdir + '/libs88_box3d.a'):
        libs.append(libdir + '/libs88_box3d.a')
    extra = ['-framework', 'Accelerate'] if sys.platform == 'darwin' else []
    subprocess.run(['c++', '-std=c++17', '-O3', *(['-DGUITAR_FIT'] if fit else []), '-I' + s, ROOT + '/tools/pluck/probe.cpp', s + 'Guitar.cpp', s + 'Kinds.cpp', s + 'HandPercussion.cpp', s + 'Struck.cpp',
                    *libs, *extra, '-o', out + '.new'], check=True)
    os.replace(out + '.new', out)  # (a fit under way keeps the one it has)
    return out


def render(specs, probe='probe', jobs=JOBS, args=()):
    """specs: dicts (type, model, key, vel 0..1, held, secs, pos.. seed): the notes, float32, 480 samples of quiet first"""
    d = tempfile.mkdtemp(prefix='pluck')
    lines = []
    for i, s in enumerate(specs):
        lines.append('%s/%d.f32 %s %d %d %d %g %g %g %g %g %g %g %g %d %g\n' % (
            d, i, s.get('type', 'GUITAR'), s['model'], s['key'], max(1, round(s['vel'] * 127)), s.get('held', 9), s.get('secs', 2.7),
            s.get('pos', 64), s.get('posY', 64), s.get('posZ', 0), s.get('damp', 50), s.get('snap', 50), s.get('cons', 50), s.get('seed', i + 1), s.get('cents', 0)))
    def run(k): subprocess.run([os.path.join(LAB, probe), *args], input=''.join(lines[k::jobs]), text=True, check=True)
    with ThreadPoolExecutor(jobs) as p: list(p.map(run, range(jobs)))
    out = []
    for i in range(len(specs)):
        f = '%s/%d.f32' % (d, i); y = np.fromfile(f, np.float32); os.remove(f)
        out.append(np.concatenate([np.zeros(480, np.float32), y]))
    os.rmdir(d)
    return out


MODELS = dict(nylon=('GUITAR', 0), steel=('GUITAR', 1), electric=('GUITAR', 2), bass=('GUITAR', 3), picked=('GUITAR', 4), upright=('GUITAR', 5))


def neck_for(open_, frets, key, string):
    """NECK (0..127) that puts a key on a string, or 0"""
    if string is None: return 0
    f = key - open_[string]
    return float(np.clip(f / frets, 0, 1) * 127)


OPEN = dict(nylon=([40, 45, 50, 55, 59, 64], 19), electric=([40, 45, 50, 55, 59, 64], 22))


def judge(set_, model, N, probe='probe', args=(), **kw):
    """every note of N rendered by the model and compared: list of dicts"""
    op = OPEN.get(set_)
    ty, m = MODELS[model]
    sp = [dict(type=ty, model=m, key=n['key'], vel=n['vel'], posZ=neck_for(*op, n['key'], n.get('string')) if op else 0, **kw) for n in N]
    R = render(sp, probe, args=args)
    with ThreadPoolExecutor(JOBS) as p:
        return list(p.map(lambda a: compare(a[0]['x'], a[1], a[0]['len'], a[0].get('noise')), zip(N, R)))


def table(res, N, by=None):
    """the medians, all, fitted and held out"""
    ks = ['E', 'ATT', 'SUS', 'TAIL', 'ENV', 'BAL']
    f = lambda sel: ' '.join('%s %.2f' % (k, np.median([r[k] for r, n in zip(res, N) if sel(n)])) for k in ks)
    s = 'fit  ' + f(lambda n: not n['held']) + '\nheld ' + f(lambda n: n['held'])
    return s


if __name__ == '__main__':
    pairs = [a.split(':') for a in sys.argv[2:]]
    for set_, model in pairs:
        N = noise_floor(notes(set_, most=90))
        r = judge(set_, model, N, probe=sys.argv[1])
        print(set_, 'as', model); print(table(r, N)); sys.stdout.flush()
