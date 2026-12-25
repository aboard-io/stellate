"""PLUCK LAB: a fitted drum put exactly on its key. A recorded drum is tuned to nothing in particular, and its lowest note is
two or three modes a hertz or two apart, so their loudness decides what is heard: that sum is moved to the key, and
every other mode with it. The skins of General MIDI's tuned drums need it. python onkey.py NAME ...; then table.py.
NAME=CENTS moves it by that much instead, when the engine has been measured (tests/gm-models.test.mjs says by how much)"""
import json, os, sys
import numpy as np
FIT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fitted')


def heard(p):
    """the pitch of its lowest note: the peak of the spectrum of what the modes near the key do from 60 to 360 ms"""
    n, s = int(p['nMode'][0]), int(p['nStroke'][0]); key = 440 * 2 ** ((p['key'][0] - 69) / 12)
    hz, loss, g = np.array(p['hz'][:n]), np.array(p['loss'][:n]), np.array(p['g']).reshape(3, -1)[s - 1][:n]
    t = np.arange(.06, .36, 1 / 8000); near = np.abs(np.log2(hz / key)) < .12
    y = sum(a * np.exp(-d * t) * np.sin(2 * np.pi * f * t) for f, d, a in zip(hz[near], loss[near], g[near])) * np.hanning(len(t))
    f = np.arange(key * .9, key * 1.1, key * 2e-4)
    return key, f[np.abs(np.exp(-2j * np.pi * f[:, None] * t) @ y).argmax()]


for arg in sys.argv[1:]:
    name, _, by = arg.partition('=')
    path = os.path.join(FIT, name + '.json'); j = json.load(open(path)); p = j['prof']; key, f = heard(p)
    if by: f = key * 2 ** (-float(by) / 1200)
    p['hz'] = [h * key / f for h in p['hz']]
    print('%s: heard at %.2f Hz, the key is %.2f: moved %+.1f cents' % (name, f, key, 1200 * np.log2(key / f)))
    json.dump(j, open(path, 'w'))
