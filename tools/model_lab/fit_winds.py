"""Search playing controls for the native double reeds and brass."""

import subprocess
import sys
import tempfile
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from orchestra import SR, references, harmonics, shape

ROOT = Path(__file__).resolve().parents[2]
# ZIP stem, instrument in the archive, measured register, original pressure, stiffness or brassiness, tract or slide.
models = [
    ("oboe", "oboe", 58, 90, 105, 50, 36),
    ("cor anglais", "english-horn", 52, 84, 105, 50, 36),
    ("bassoon", "bassoon", 34, 66, 105, 50, 36),
    ("contrabassoon", "contrabassoon", 22, 54, 105, 50, 36),
    ("trumpet", "trumpet", 52, 84, 90, 50, 0),
    ("trombone", "trombone", 40, 77, 88, 52, 28),
    ("french horn", "french-horn", 35, 77, 86, 47, 0),
    ("tuba", "tuba", 26, 65, 86, 48, 0),
]


def pitch_error(x, f):
    # Check octave mistakes as well as pitch drift. Take the shortest strong autocorrelation peak.
    period = SR / f
    ac = np.fft.irfft(abs(np.fft.rfft(x, 32768)) ** 2)
    if ac[0] < 1e-7:
        return 1200.0
    peaks = np.flatnonzero((ac[1:-1] > ac[:-2]) & (ac[1:-1] >= ac[2:])) + 1
    peaks = peaks[(peaks > 0.4 * period) & (peaks < 2.2 * period)]
    if not len(peaks):
        return 1200.0
    quality = ac[peaks] / (1 - peaks / len(x))
    if max(quality) < 0.5 * ac[0]:
        return 1200.0
    p = peaks[quality >= 0.96 * max(quality)][0]
    a, b, c = ac[p - 1 : p + 2]
    return abs(1200 * np.log2((p + 0.5 * (a - c) / (a - 2 * b + c)) / period))


def fit(exe, folder, i):
    stem, inst, low, high, pressure, stiffness, tract = models[i]
    refs = [
        r
        for r in references(folder / (stem + ".zip"), inst, "normal")
        if low <= r[0] <= high
    ]
    notes, vels, targets = zip(*refs)
    target = shape(np.array(targets))
    keys = list(zip(notes, vels))
    freq = 440 * 2 ** ((np.array(notes) - 69) / 12)
    valid = freq[:, None] * np.arange(1, 11) <= 5000
    test = np.array(notes) % 5 == 0
    train = ~test
    ids = np.flatnonzero(train)
    subset = ids[np.linspace(0, len(ids) - 1, min(22, len(ids)), dtype=int)]

    def evaluate(params, indices):
        p, d, z = params
        wanted = list(dict.fromkeys(keys[k] for k in indices))
        data = "".join(f"{i} {n} {v} {p} {d} {z}\n" for n, v in wanted).encode()
        pcm = subprocess.check_output([exe], input=data)
        audio = np.frombuffer(pcm, dtype=np.float32).reshape(len(wanted), 16384)
        measurements = {}
        for key, x in zip(wanted, audio):
            f = 440 * 2 ** ((key[0] - 69) / 12)
            measurements[key] = (harmonics(x, SR, f), pitch_error(x, f))
        spectral, errors = zip(*(measurements[keys[k]] for k in indices))
        diff = np.abs(shape(np.array(spectral)) - target[indices])
        return diff, np.array(errors)

    def score(params):
        delta, cents = evaluate(params, subset)
        return np.mean(delta[valid[subset]]) + 0.018 * np.mean(np.minimum(400, cents))

    base = (pressure, stiffness, tract)
    choices = [base] + [
        (p, d, z)
        for p in [pressure - 10, pressure, pressure + 10]
        for d in [25, 50, 75]
        for z in ([36, 70] if i < 4 else [tract])
    ]
    # A small screening set can miss failed attacks. Check the shortlist
    # against every training note before looking at held-out pitches.
    ranking = sorted(dict.fromkeys(choices), key=score)
    best = base
    for cfg in dict.fromkeys([base] + ranking[:5]):
        diff, cents = evaluate(cfg, ids)
        loss = np.mean(diff[valid[ids]])
        failures = np.count_nonzero(cents > 100)
        if cfg == base:
            ceiling = failures
            lowest = loss
        if failures <= ceiling and loss < lowest:
            lowest, best = loss, cfg
    rows = []
    for cfg in dict.fromkeys([base, best]):
        diff, cents = evaluate(cfg, range(len(keys)))

        def report(mask):
            return [
                int(mask.sum()),
                round(float(np.mean(diff[mask][valid[mask]])), 3),
                round(float(np.median(cents[mask])), 1),
                int(sum(cents[mask] > 100)),
            ]

        rows.append((cfg, report(train), report(test)))
    print(inst, rows, flush=True)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        exe = Path(tmp) / "probe"
        subprocess.run(
            [
                "c++",
                "-std=c++17",
                "-O3",
                "-Isrc/stellate88",
                "tools/model_lab/wind_probe.cpp",
                "src/stellate88/Reed.cpp",
                "src/stellate88/Brass.cpp",
                "-o",
                exe,
            ],
            cwd=ROOT,
            check=True,
        )
        with ThreadPoolExecutor(max_workers=3) as pool:
            list(pool.map(lambda i: fit(exe, Path(sys.argv[1]), i), range(len(models))))
