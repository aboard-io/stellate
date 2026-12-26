"""How a held bowed note lives: how the finger rocks, what lies between the partials, and how the tone begins.

    python tools/model_lab/alive.py ~/dev/stellate-ref/strings/tinysol/Strings/Violin/ordinario --keys 74-91
    python tools/model_lab/alive.py notes.wav notes.json

A folder holds one recorded note a file, its key and dynamic in the name (Vn-ord-A4-mf-...). A render is one file with a list of its
notes beside it: [{"key": 69, "a": 0.5, "b": 2.4}], in seconds. The recordings stay outside this repository.

The pitch is followed first and then taken out, by reading the note at an even pitch, so that each partial's level, and what lies
between the partials, can be measured however far the finger rocks. A room's own movement is in a recording's numbers."""
import argparse, json, pathlib, re, subprocess
import numpy as np
from scipy.signal import butter, fftconvolve, firwin, sosfiltfilt

RATE, HOP = 44100, 220
STEPS = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def hz(key):
    return 440 * 2 ** ((key - 69) / 12)


def load(path):
    line = ['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-']
    return np.frombuffer(subprocess.run(line, capture_output=True, check=True).stdout, np.float32).astype(float)


def partial(x, f, width):
    """the partial at f, as a slowly turning number"""
    window = firwin(int(RATE / width * 1.6) | 1, width, fs=RATE)
    return 2 * fftconvolve(x * np.exp(-2j * np.pi * f * np.arange(len(x)) / RATE), window, 'same')


def pitch(x, f):
    """cents from f at every sample, from the first few partials by their strength"""
    turned = weight = 0
    for h in range(1, min(5, int(.4 * RATE / f)) + 1):
        y = partial(x, h * f, .3 * f)
        step = np.r_[0, np.angle(y[1:] * np.conj(y[:-1]))] * RATE / (2 * np.pi) / h
        turned, weight = turned + step * abs(y) ** 2, weight + abs(y) ** 2
    window = np.hanning(int(.012 * RATE) | 1)
    even = fftconvolve(turned / (weight + 1e-20), window / window.sum(), 'same')
    return 1200 * np.log2(np.clip(1 + even / f, .5, 2))


def band(y, low, high, rate):
    return sosfiltfilt(butter(2, [low, high], 'band', fs=rate, output='sos'), y)


def loudness(x, ms):
    window = np.hanning(int(ms * RATE / 1000))
    return 10 * np.log10(fftconvolve(x * x, window / window.sum(), 'same').clip(1e-12))


def rocking(cents):
    """half width in cents, turns a second, and how much one turn's width differs from the next, per cent"""
    rate = RATE / HOP
    v = band(cents[::HOP], 3.5, 9, rate)
    at = np.flatnonzero((v[:-1] < 0) & (v[1:] >= 0))
    held = v[int(.35 * rate):-int(.15 * rate)]
    wide = [np.ptp(v[a:b + 1]) / 2 for a, b in zip(at, at[1:])][3:-1]
    turns = np.median(np.diff(at)) if len(at) > 3 else np.nan
    uneven = 100 * np.std(wide) / np.mean(wide) if len(wide) > 3 else np.nan
    return np.sqrt(2) * np.std(held), rate / turns, uneven


def between(x, cents, f):
    """what lies between the partials from 300 Hz to 1 kHz and from 6 to 12 kHz, dB under the partials"""
    phase = np.cumsum(2 ** (cents / 1200)) / RATE
    even = np.interp(np.arange(phase[0], phase[-1], 1 / RATE), phase, x)
    size = 16384 if len(even) > 1.2 * RATE else 8192
    held = even[int(.3 * RATE):-int(.1 * RATE)]
    looks = [held[i:i + size] for i in range(0, len(held) - size, size // 2)]
    if not looks:
        return np.nan, np.nan
    power = sum(abs(np.fft.rfft(y * np.hanning(size))) ** 2 for y in looks)
    at = np.fft.rfftfreq(size, 1 / RATE)
    off = abs(at / f - np.round(at / f))
    tone = power[(off < .06) & (at > .5 * f)].sum()
    of = lambda low, high: 10 * np.log10(1e-12 + power[(off > .2) & (at > max(low, .6 * f)) & (at < high)].sum() / .6 / tone)
    return of(300, 1000), of(6000, 12000)


def beginning(x, f):
    """by how many ms the top of the tone comes before its body (10 dB under where they settle), and how far over its share it goes, dB"""
    split = lambda low, high: loudness(sosfiltfilt(butter(4, [low, high], 'band', fs=RATE, output='sos'), x), 8)
    body, top = split(.7 * f, 2.4 * f), split(3500, 9000)
    settled = slice(int(.5 * RATE), min(len(x), int(1.2 * RATE)))
    body, top = body - np.median(body[settled]), top - np.median(top[settled])
    on = np.argmax(body > -20)
    return 1000 * (np.argmax(body > -10) - np.argmax(top > -10)) / RATE, np.max((top - body)[on:on + int(.05 * RATE)])


def study(x, key):
    """one note, from a little before it begins"""
    level = loudness(x, 20)
    loud = np.flatnonzero(level > np.percentile(level, 80) - 12)
    held = x[loud[0]:loud[-1]]
    if len(held) < .9 * RATE:
        return None
    cents = pitch(held, hz(key))
    own = np.median(cents)
    return (*rocking(cents - own), *between(held, cents - own, hz(key) * 2 ** (own / 1200)), *beginning(x, hz(key)))


def recorded(folder, keys, dynamic):
    for path in sorted(folder.iterdir()):
        name = re.search(rf'-([A-G])(#?)(\d)-{dynamic}-', path.name)
        if name:
            key = STEPS[name[1]] + len(name[2]) + 12 * (int(name[3]) + 1)
            if key in keys:
                yield load(path), key


def rendered(path, notes, keys):
    x = load(path)
    for n in json.loads(notes.read_text()):
        if n['key'] in keys:
            yield x[max(0, int((n['a'] - .05) * RATE)):int(n['b'] * RATE)], n['key']


if __name__ == '__main__':
    ask = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ask.add_argument('sound', type=pathlib.Path)
    ask.add_argument('notes', type=pathlib.Path, nargs='?')
    ask.add_argument('--keys', default='0-127')
    ask.add_argument('--dynamic', default='mf')
    a = ask.parse_args()
    low, high = map(int, a.keys.split('-'))
    keys = range(low, high + 1)
    each = recorded(a.sound, keys, a.dynamic) if a.sound.is_dir() else rendered(a.sound, a.notes, keys)
    got = np.array([r for r in (study(x, key) for x, key in each) if r])
    print(f'{len(got)} notes: the middle one, and the quarter on each side')
    names = ('rocks, cents', 'turns a second', 'turn to turn, %', 'between, .3-1 kHz, dB', 'between, 6-12 kHz, dB', 'the top is before, ms', 'the top is over, dB')
    for name, column in zip(names, got.T):
        print('  %-24s %7.1f  (%.1f to %.1f)' % (name, *np.nanpercentile(column, [50, 25, 75])))
