"""The STRUCK voice from Python: a Spec (src/stellate88/StruckKeys.h) as named arrays, and a note of it."""
import ctypes, os
import numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..'))
NK, NMODE, NBOARD = 6, 24, 20
SHAPES = dict(BAR=0, TINE=1, REED=2, STRING=3)
_lib = None


def lib():
    global _lib
    if _lib is None:
        L = ctypes.CDLL(os.path.join(ROOT, 'build/struckfit.dylib'))
        L.struck_lines.restype = ctypes.c_char_p
        fp = ctypes.POINTER(ctypes.c_float)
        L.struck_note.argtypes = [fp, ctypes.c_double, ctypes.c_double, ctypes.c_float, ctypes.c_double, fp, ctypes.c_uint, fp, ctypes.c_int]
        _lib = L
    return _lib


def lines():
    return lib().struck_lines().decode().split()


DEFAULT = dict(TUNE=0, LOUD=0, VLO=.05, TAU=1, FELT=2.2, HYST=.2, LIGHT=.02, NDB=-20, NHZ=1500, NMS=25, TDB=-80, THZ=150, TMS=120, TUBER=1, TUBET=.3, TUBEG=0,
               DAMPT=.3, VARY=0, OFFSET=.3, REACH=1, COIL=8000, COILQ=.8, STIFF=0, LOSS0=1, LOSS1=1, LOSS2=0, PLACE=.12, WIDTH=.01,
               TWOR=.3, TWOG=0, TWOC=.3, OCTAVE=0, PLUCK=0, EAR=0, FEED=0, OFFDB=-99, RISE=0, FIRM=0)


class Spec:
    def __init__(self, shape='BAR', lo=36, hi=96, modes=0):
        self.shape, self.lo, self.hi, self.modes = shape, lo, hi, modes
        self.line = {n: np.full(NK, float(DEFAULT[n])) for n in lines()}
        self.ratio = np.ones((NMODE, NK))
        self.t60 = np.full((NMODE, NK), .1)
        self.gain = np.full((NMODE, NK), -99.)
        self.board = np.zeros(NBOARD)

    def copy(self):
        s = Spec(self.shape, self.lo, self.hi, self.modes)
        s.line = {k: v.copy() for k, v in self.line.items()}
        s.ratio, s.t60, s.gain, s.board = self.ratio.copy(), self.t60.copy(), self.gain.copy(), self.board.copy()
        return s

    def flat(self):
        return np.concatenate([[SHAPES[self.shape], self.lo, self.hi, self.modes]] + [self.line[n] for n in lines()] +
                              [self.ratio.ravel(), self.t60.ravel(), self.gain.ravel(), self.board]).astype(np.float32)

    def json(self):
        return dict(shape=self.shape, lo=self.lo, hi=self.hi, modes=self.modes, line={k: [float(f'{x:.5g}') for x in v] for k, v in self.line.items()},
                    ratio=[[float(f'{x:.5g}') for x in r] for r in self.ratio[:self.modes]], t60=[[float(f'{x:.4g}') for x in r] for r in self.t60[:self.modes]],
                    gain=[[float(f'{x:.4g}') for x in r] for r in self.gain[:self.modes]], board=[float(f'{x:.4g}') for x in self.board])

    @staticmethod
    def load(j):
        s = Spec(j['shape'], j['lo'], j['hi'], j['modes'])
        for k, v in j['line'].items():
            if k in s.line:
                s.line[k] = np.array(v, float)
        for a in ('ratio', 't60', 'gain'):
            if j[a]:
                getattr(s, a)[:len(j[a])] = j[a]
        s.board = np.array(j['board'], float)
        return s


def hz(key):
    return 440 * 2 ** ((key - 69) / 12)


def note(spec, key, vel, seconds, held=None, knobs=(63.5, 63.5, 63.5, 50, 50, 0), seed=1, sr=48000):
    n = int(seconds * sr)
    out = np.zeros(n, np.float32)
    f = spec if isinstance(spec, np.ndarray) else spec.flat()
    p = lambda a: a.ctypes.data_as(ctypes.POINTER(ctypes.c_float))
    k = np.array(knobs, np.float32)
    lib().struck_note(p(f), hz(key), sr, vel, seconds + 1 if held is None else held, p(k), seed, p(out), n)
    return out
