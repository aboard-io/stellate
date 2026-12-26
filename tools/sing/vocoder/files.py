"""WAV and .npz, in and out."""
import wave

import numpy as np

from .grid import HOP


def read_wav(path):
    """A 16 or 24 bit WAV, mixed to one channel: (samples in -1..1, rate)."""
    with wave.open(str(path)) as w:
        width, channels, rate = w.getsampwidth(), w.getnchannels(), w.getframerate()
        raw = np.frombuffer(w.readframes(w.getnframes()), np.uint8)
    if width == 2:
        x = raw.view('<i2') / 32768
    elif width == 3:
        padded = np.zeros((len(raw) // 3, 4), np.uint8)
        padded[:, 1:] = raw.reshape(-1, 3)
        x = padded.view('<i4')[:, 0] / 2147483648
    else:
        raise ValueError(f'{path}: {width * 8} bit is not read')
    return x.reshape(-1, channels).mean(1), rate


def write_wav(path, x, rate=48000):
    with wave.open(str(path), 'wb') as w:
        w.setparams((1, 2, rate, 0, 'NONE', ''))
        w.writeframes((np.clip(x, -1, 1) * 32767).round().astype('<i2').tobytes())


def save(path, frames):
    kept = {k: np.asarray(v, np.float32) for k, v in frames.items() if k != 'hop'}
    np.savez_compressed(path, hop=HOP, **kept)


def load(path):
    with np.load(path) as f:
        frames = {k: f[k] for k in f.files}
    if abs(float(frames['hop']) - HOP) > 1e-9:
        raise ValueError(f'{path}: a frame is {float(frames["hop"])} s, not {HOP}')
    frames['hop'] = HOP
    return frames
