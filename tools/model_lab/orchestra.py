"""Shared descriptors for isolated Philharmonia notes, with no phrase loading."""

import io
import re
import zipfile
import numpy as np
import soundfile as sf

VELOCITY = {
    "molto-pianissimo": 22,
    "mezzo-forte": 80,
    "pianissimo": 32,
    "piano": 48,
    "mezzo-piano": 64,
    "forte": 96,
    "fortissimo": 116,
}
PITCH = "C Cs D Ds E F Fs G Gs A As B".split()
SR = 48000


def harmonics(x, rate, hz):
    # Measure peak amplitude close to each partial, tolerating vibrato and tuning offsets.
    spectrum = np.abs(np.fft.rfft(x * np.hanning(len(x)), n=32768))
    peaks = []
    for h in range(1, 11):
        center = h * hz
        width = min(hz * 0.43, max(9, 0.045 * center))
        lo, hi = np.rint(
            np.array([center - width, center + width]) * 32768 / rate
        ).astype(int)
        peaks.append(spectrum[lo : hi + 1].max(initial=0))
    return np.array(peaks)


def references(path, instrument, technique="arco-normal"):
    with zipfile.ZipFile(path) as archive:
        for name in sorted(archive.namelist()):
            match = re.fullmatch(
                re.escape(instrument)
                + r"_([A-G]s?)([1-7])_(1|15)_([a-z-]+)_"
                + re.escape(technique)
                + r"[.]mp3",
                name,
            )
            if not match or match[4] not in VELOCITY:
                continue
            midi = 12 * (int(match[2]) + 1) + PITCH.index(match[1])
            hz = 440 * 2 ** ((midi - 69) / 12)
            x, rate = sf.read(io.BytesIO(archive.read(name)), always_2d=True)
            x = x.mean(axis=1)
            onset = np.argmax(np.abs(x) > 0.1 * np.max(np.abs(x)))
            segment = x[onset + int(0.25 * rate) : onset + int(0.65 * rate)]
            if len(segment) < 0.3 * rate or not np.any(segment):
                continue
            yield midi, VELOCITY[match[4]], harmonics(segment, rate, hz)


def shape(x):
    # Remove loudness per note and floor very weak harmonics.
    return 20 * np.log10(
        np.maximum(
            0.01, x / np.maximum(1e-14, np.linalg.norm(x, axis=1, keepdims=True))
        )
    )
