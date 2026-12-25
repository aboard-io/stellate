"""The steel pan's partials, fitted apart from fit.py (whose strike was then set by ear: docs/STRUCK.md). Key by key, the
third to the eighth partials stood 15 to 20 dB too high once the pan had swelled in, so it rang like a bell: the fit had
heard only half the recordings, and of the low octave only the hardest stroke. Here only these move: the partials' levels
and how long each rings, how much the dent feeds them, the slowest blow and the time of contact. Each partial is to be as
loud against the note as it was recorded, at the strike, just after it and from 0.35 s. Every fifth key is held out.
  sh build.sh; python3 pan.py; python3 tables.py pan"""
import json, os, subprocess
from multiprocessing.pool import ThreadPool
import numpy as np
import model, recordings
SR, NK, HELD = 48000, model.NK, [62, 67, 72, 77, 82]
WINDOWS = ((0, .05), (.05, .25), (.35, .4))
PARTIALS = (1, 2, 3, 4, 5, 6, 8)
HERE = os.path.dirname(os.path.abspath(__file__))
hz = lambda key: 440 * 2 ** ((key - 69) / 12)


def partials(x, f0):
    """dB, by window and partial"""
    out = []
    for t, T in WINDOWS:
        y = x[int(t * SR):int((t + T) * SR)]; w = np.hanning(len(y)); n = 1 << 15
        Y = np.abs(np.fft.rfft(y * w, n)) / w.sum() * 2; f = np.arange(len(Y)) * SR / n
        out.append([20 * np.log10(max(Y[(f > f0 * h * .96) & (f < f0 * h * 1.04)].max(), 1e-7)) for h in PARTIALS])
    out = np.array(out)
    return out - 10 * np.log10((10 ** (out[1] / 10)).sum())   # (against the note's own loudness)


def recorded():
    """the median of each key's repeats at each strength"""
    R, vel = {}, {}
    for r in recordings.rows('pan'):
        vel[r['layer']] = r['vel']
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', r['path'], '-ac', '1', '-ar', str(SR), '-t', '2', '-f', 'f32le', '-'], capture_output=True).stdout
        x = np.frombuffer(raw, np.float32); on = np.argmax(np.abs(x) > .05 * np.abs(x).max())
        R.setdefault((r['key'], r['layer']), []).append(partials(np.pad(x[max(0, on - 96):], (0, SR)), hz(r['key'])))
    return {k: np.median(v, 0) for k, v in R.items()}, vel


def moved(S, x):
    Q = S.copy(); Q.line['FEED'] = Q.line['FEED'] * np.exp(.5 * x[:6])
    Q.line['VLO'] = Q.line['VLO'] * np.exp(.3 * x[6]); Q.line['TAU'] = Q.line['TAU'] * np.exp(.3 * x[7])
    n = S.modes
    for m in range(n): Q.t60[m] = Q.t60[m] * np.exp(.2 * x[8 + m])
    for m, g in enumerate(x[8 + n:].reshape(-1, 3)): Q.gain[m] += 3 * np.interp(np.arange(NK), [0, (NK - 1) / 2, NK - 1], g)
    return Q


def main():
    path = os.path.join(HERE, 'fitted/pan.json'); j = json.load(open(path)); S = model.Spec.load(j['spec']); R, vel = recorded()
    N = 8 + 4 * S.modes; pool = ThreadPool(3)

    def error(x, keys):
        Q = moved(S, x); at = [k for k in sorted(R) if k[0] in keys]
        M = pool.map(lambda k: partials(model.note(Q, k[0], vel[k[1]], .75), hz(k[0])), at)
        heard = [np.clip((np.maximum(R[k], m) + 45) / 45, 0, 1) ** .5 for k, m in zip(at, M)]
        return np.concatenate([((np.maximum(m, -50) - np.maximum(R[k], -50)) * w).ravel() for k, m, w in zip(at, M, heard)])
    weigh = lambda r: np.where(np.abs(r) < 8, 1, np.sqrt(8 / np.maximum(np.abs(r), 1e-9)))   # (Huber's: one odd key does not lead)
    cost = lambda r, x: ((r * weigh(r)) ** 2).sum() + (x ** 2).sum()
    say = lambda x: tuple(np.sqrt((np.clip(error(x, k), -25, 25) ** 2).mean()) for k in (fitted, HELD))
    fitted = [k for k in range(60, 84) if k not in HELD]; x = np.zeros(N); lam = 20; r = error(x, fitted)
    print('partials, rms dB: %.2f on the keys fitted, %.2f on those held out' % say(x), flush=True)
    for _ in range(9):
        J = np.stack([(error(x + .15 * e, fitted) - r) / .15 for e in np.eye(N)], 1); w = weigh(r)[:, None] ** 2
        for _ in range(6):
            y = x + np.clip(-np.linalg.solve((J * w).T @ J + (1 + lam) * np.eye(N), (J * w).T @ r + x), -1.5, 1.5); q = error(y, fitted)
            if cost(q, y) < cost(r, x): x, r, lam = y, q, lam * .4; break
            lam *= 3
        print('  %.2f, %.2f' % say(x), flush=True)
    Q = moved(S, x); j.update(spec=Q.json(), vel=vel, partials_held_out=round(float(say(x)[1]), 2)); json.dump(j, open(path, 'w'))


if __name__ == '__main__': main()
