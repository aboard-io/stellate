"""What a struck sound is made of, at one peak: how loud it is, its crest, how much of it is tone, and its octaves at 0-10, 10-50 and
50-200 ms after the blow (dB, the peak of the file at 0).
  python3 -I tools/listen/strokes.py FILE[@SECONDS[:SECONDS]]...      (@: which blow to read, where a file holds many)"""
import os, subprocess, sys
import numpy as np
SR = 48000
OCT = [63, 125, 250, 500, 1000, 2000, 4000, 8000]


def load(name):
    f, _, at = name.partition('@')
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, '<f4').astype(float)
    if at:
        a, _, b = at.partition(':'); x = x[int(float(a) * SR):int(float(b) * SR) if b else None]
    return x


def octaves(x):                                             # rms in each octave of a piece, as if it were steady over the piece
    n = max(len(x), 4096); P = np.abs(np.fft.rfft(x, n)) ** 2 / (n / 2) / max(len(x), 1); f = np.fft.rfftfreq(n, 1 / SR)
    return [10 * np.log10(P[(f >= c / 2 ** .5) & (f < c * 2 ** .5)].sum() + 1e-12) for c in OCT]


def heard(x):                                               # the loudest 50 ms, weighed as an ear does (as phrases.py)
    n = len(x); f = np.fft.rfftfreq(n, 1 / SR); w = (f ** 2 / (f ** 2 + 60 ** 2)) * (1 + .58 * f ** 2 / (f ** 2 + 1700 ** 2))
    c = np.concatenate([[0], np.cumsum(np.fft.irfft(np.fft.rfft(x) * w, n) ** 2)]); m = int(.05 * SR); return 10 * np.log10((c[m:] - c[:-m]).max() / m + 1e-12)


def flatness(x):                                            # 1: hiss, near 0: a few notes; between 300 Hz and 8 kHz, over the first 60 ms
    P = np.abs(np.fft.rfft(x[:int(.06 * SR)] * np.hanning(2 * int(.06 * SR))[int(.06 * SR):][:len(x[:int(.06 * SR)])], 8192)) ** 2; f = np.fft.rfftfreq(8192, 1 / SR)
    P = P[(f > 300) & (f < 8000)] + 1e-15; return float(np.exp(np.log(P).mean()) / P.mean())


def measure(x):
    x = x / (np.abs(x).max() + 1e-12); at = max(0, int(np.argmax(np.abs(x) > .1)) - 8); y = np.pad(x[at:], (0, max(0, SR // 2 - len(x) + at)))
    ms = lambda a, b: y[int(a * SR / 1000):int(b * SR / 1000)]
    c = np.cumsum(y[:SR // 2] ** 2); t = [np.argmax(c >= c[-1] * q) / SR * 1000 for q in (.5, .9)]
    return dict(crest=-10 * np.log10((ms(0, 100) ** 2).mean()), heard=heard(np.pad(y, (0, 2400))), flat=flatness(y), half=t[0], most=t[1], bands=[octaves(ms(a, b)) for a, b in ((0, 10), (10, 50), (50, 200))])


if __name__ == '__main__':
    print('%-34s crest heard  flat  50%% 90%%ms | 63 125 250 500 1k 2k 4k 8k at 0-10 | 10-50 | 50-200 ms' % '')
    for f in sys.argv[1:]:
        m = measure(load(f))
        print('%-34s %5.1f %5.1f %5.2f %4.0f %4.0f | %s' % (os.path.basename(f)[-34:], m['crest'], m['heard'], m['flat'], m['half'], m['most'], ' | '.join(' '.join('%3.0f' % v for v in b) for b in m['bands'])))
