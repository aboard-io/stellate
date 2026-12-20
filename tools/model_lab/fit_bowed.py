"""Fit body modes using isolated Philharmonia arco notes. No PCM is saved."""

import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from orchestra import SR, references, harmonics, shape
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[2]
# Engine wave, original body frequencies, search limits in Hz.
BODIES = {
    "violin": (9, [278, 445, 540, 2850], [230, 370, 505, 1800], [340, 495, 820, 4200]),
    "viola": (10, [225, 355, 440, 2250], [170, 285, 415, 1350], [280, 410, 710, 3600]),
    "cello": (11, [100, 175, 235, 1450], [75, 135, 210, 900], [130, 205, 450, 3200]),
    "double-bass": (12, [62, 102, 164, 900], [42, 80, 132, 540], [79, 130, 295, 2100]),
}


def probe(exe, keys, settings):
    data = "".join(
        f"{note} {vel} {force} {point} {speed}\n"
        for force, point, speed in settings
        for note, vel in keys
    ).encode()
    audio = subprocess.check_output(exe, input=data)
    return np.frombuffer(audio, dtype=np.float32).reshape(
        len(settings), len(keys), 2, 16384
    )


def response(params, freq):
    # Transfer function of AcousticMode::driven. All four modes see the same bridge.
    z = np.exp(-2j * np.pi * freq / SR)
    out = 1
    for center, decay_ms, gain in params.reshape(3, 4).T:
        r = np.exp(-1000 / (SR * decay_ms))
        angle = 2 * np.pi * center / SR
        out += (
            gain
            * 2
            * (1 - r)
            * r
            * np.sin(angle)
            * z
            / (1 - 2 * r * np.cos(angle) * z + r * r * z * z)
        )
    return abs(out)


def fit(path, exe):
    instrument = path.stem.replace(" ", "-")
    wave, centers, low, high = BODIES[instrument]
    exe = [exe, str(wave)]
    print(instrument, flush=True)
    notes, velocities, targets = zip(*references(path, instrument))
    keys = list(zip(notes, velocities))
    initial = np.array([*centers, 9, 9, 9, 0.45, 0.7, 0.6, 0.6, 1.8])
    # Compare bow setups on a pitch-stratified subset of training notes.
    choices = [(72, 38, 107)] + [
        (x, y, z)
        for x in (48, 76, 98, 114)
        for y in (18, 34, 54, 72)
        for z in (88, 105, 118)
    ]
    select = [
        i
        for i, (n, v) in enumerate(keys)
        if n % 5 and n % 3 == 0 and v in (32, 96) and (n, v) not in keys[:i]
    ]
    trial = [keys[i] for i in select]
    reference = shape(np.array(targets)[select])
    trial_hz = 440 * 2 ** ((np.array([n for n, v in trial]) - 69) / 12)
    prior = response(initial, trial_hz[:, None] * np.arange(1, 11))
    scores = []
    for batch in range(0, len(choices), 8):
        for cfg, pairs in zip(
            choices[batch : batch + 8], probe(exe, trial, choices[batch : batch + 8])
        ):
            response_peaks = np.array(
                [
                    harmonics(pair[0], SR, 440 * 2 ** ((n - 69) / 12))
                    for (n, v), pair in zip(trial, pairs)
                ]
            )
            scores.append(
                (np.mean(abs(shape(response_peaks * prior) - reference)), cfg)
            )
    print("Pressure, contact, speed", min(scores)[1], flush=True)
    audio = probe(exe, keys, [min(scores)[1]])[0]
    hz = 440 * 2 ** ((np.array(notes) - 69) / 12)
    bridge, actual = np.array(
        [[harmonics(x, SR, f) for x in pair] for pair, f in zip(audio, hz)]
    ).transpose(1, 0, 2)
    freqs = hz[:, None] * np.arange(1, 11)
    valid = freqs <= 5000
    test = np.array(notes) % 5 == 0  # Reserve whole pitches, including all dynamics.
    train = ~test
    target = shape(np.array(targets))
    original = probe(exe, keys, [choices[0]])[0]
    old_bridge = np.array([harmonics(pair[0], SR, f) for pair, f in zip(original, hz)])
    old = old_bridge * response(initial, freqs)

    def error(params):
        return shape(bridge * response(params, freqs)) - target

    def objective(params):
        data = error(params)[train][valid[train]]
        # Discourage extreme gains and loss of the air resonance.
        return np.r_[data, 10 * np.log(params / initial)]

    result = least_squares(
        objective,
        initial,
        x_scale="jac",
        loss="soft_l1",
        f_scale=4,
        bounds=(
            [*low, 2, 2, 2, 0.12, 0, 0, 0, 0],
            [*high, 20, 20, 20, 1.5, 5, 5, 5, 6],
        ),
        max_nfev=60,
    )
    print("Hz / decay ms / gain", result.x.reshape(3, 4))
    for label, subset in [("training", train), ("held out", test)]:
        print(
            label, subset.sum(), "notes", len(set(np.array(notes)[subset])), "pitches"
        )
        for name, diff in [
            ("baseline", shape(old) - target),
            ("fit", error(result.x)),
            ("compiled", shape(actual) - target),
        ]:
            print(name, "MAE dB", np.mean(abs(diff[subset][valid[subset]])))
    fitted = bridge * response(result.x, freqs)
    ratio = np.linalg.norm(old, axis=1) / np.linalg.norm(fitted, axis=1)
    print("Level compensation", np.median(ratio[train]))
    print("Compiled peak", np.max(abs(audio[:, 1])))


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        exe = Path(tmp) / "probe"
        subprocess.run(
            [
                "c++",
                "-std=c++17",
                "-O3",
                "-Isrc/stellate88",
                "tools/model_lab/bowed_probe.cpp",
                "-o",
                exe,
            ],
            cwd=ROOT,
            check=True,
        )
        if len(sys.argv) < 2:
            raise SystemExit("Supply one or more Philharmonia string ZIP paths")
        for path in sys.argv[1:]:
            fit(Path(path), exe)
