"""How much a held note moves: the level, the fundamental against the rest, the pitch, in two bands (under 3 Hz, the
player's drift; 3 to 9 Hz, vibrato and flutter of the breath). unsteady.py PLAY PATCHES inst=preset ... prints the
recordings' medians beside the model's."""
import json, sys
import numpy as np
import windkit as w

HOP = .02


def track(x, f, sr=w.SR, n=8):
    N = int(max(.04, 5 / f) * sr); win = np.hanning(N); win /= win.sum() / 2; h = int(HOP * sr); t = np.arange(N) / sr
    n = min(n, int(sr * .45 / f)); E = np.exp(-2j * np.pi * f * np.outer(np.arange(1, n + 1), t)) * win
    return np.stack([E @ x[i:i + N] for i in range(0, len(x) - N, h)], 1)


def band(y, lo, hi):
    y = y - np.polyval(np.polyfit(np.arange(len(y)), y, 1), np.arange(len(y)))
    Y = np.fft.rfft(y * np.hanning(len(y))) ; fr = np.fft.rfftfreq(len(y), HOP); g = (fr >= lo) & (fr < hi)
    return float(np.sqrt(2 * (np.abs(Y[g]) ** 2).sum() / (.375 * len(y) ** 2)))


def note(x, f):
    H = track(x, f); 
    if H.shape[1] < 40: return None
    A = 20 * np.log10(np.abs(H) + 1e-7); lev = 10 * np.log10((np.abs(H) ** 2).sum(0) + 1e-12); hi = 10 * np.log10((np.abs(H[1:]) ** 2).sum(0) + 1e-12)
    ph = np.unwrap(np.angle(H[0])); c = np.diff(ph) / (2 * np.pi * HOP) / f * 1731; c = np.clip(c - np.median(c), -100, 100)
    c = np.convolve(c, np.ones(3) / 3, 'valid')
    return [band(lev, .3, 3), band(lev, 3, 9), band(hi - A[0], .3, 3), band(hi - A[0], 3, 9), band(c, .3, 3), band(c, 3, 9)]


def recorded(inst, most=40):
    out = []; R = [r for r in w.refs() if r['inst'] == inst]; R = R[::max(1, len(R) // most)]; last = None
    for r in R:
        if last != r['file']: x = w.load(r['file']); last = r['file']
        s = x[int((r['start'] + r.get('t_on', 0) + .45) * w.SR):int((r['end'] - .1) * w.SR)]
        e = w.envelope(s); m = np.median(e[:100]) if len(e) > 60 else 0
        k = np.argmax(e < m - 6) if (e < m - 6).any() else len(e); s = s[:int((k * .005 - .15) * w.SR)] if k < len(e) else s
        s = s[:int(4 * w.SR)]
        q = note(s, r['f0']) if len(s) > .9 * w.SR else None
        if q: out.append((r['dyn'], q))
    return out


def model(play, patch, keys, sets=None):
    import subprocess
    jobs = [dict(patch=patch, notes=[[.05, k, v, 4]], secs=4, out='', set=sets or {}) for k in keys for v in (45, 85, 115)]
    x = np.frombuffer(subprocess.run([play, '-'], input=json.dumps(dict(sr=w.SR, jobs=jobs)).encode(), capture_output=True).stdout, np.float32).reshape(len(jobs), -1)
    out = []
    for j, y in zip(jobs, x):
        k, v = j['notes'][0][1:3]; q = note(y[int(.5 * w.SR):int(3.8 * w.SR)], w.hz(k))
        if q: out.append(({45: 'pp', 85: 'mf', 115: 'ff'}[v], q))
    return out


def show(name, rows):
    a = np.array([q for _, q in rows])
    print(f'{name:28s} {len(rows):3d}  ' + '  '.join('%5.2f' % v for v in np.median(a, 0)) + '   90%: ' + ' '.join('%5.2f' % v for v in np.percentile(a, 90, 0)))


if __name__ == '__main__':
    play, patches, *what = sys.argv[1:]; P = json.load(open(patches))
    print(' ' * 34 + 'level dB  slow fast | color dB slow fast | cents slow fast')
    for q in what:
        inst, _, preset = q.partition('=')
        R = [r['key'] for r in w.refs() if r['inst'] == inst]
        show(inst, recorded(inst))
        if preset: show('  ' + preset, model(play, P[preset], np.linspace(min(R) + 2, max(R) - 4, 6).astype(int).tolist()))
