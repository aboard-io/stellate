# Arco cello calibration

This is the record of an earlier model. The present one is in [Bowed strings](../../docs/BOWED-STRINGS.md).

The original Philharmonia fit supplies the starting body and the isolated-note
onsets. The second pass measures Pablo Casals transfers on Internet Archive.
Only per-pitch statistics enter the fit. No audio or performance timing is stored.

| Movement | Archive item | Stable windows | Keys with at least six windows |
| --- | --- | ---: | ---: |
| BWV 1007 Prelude | [Casals](https://archive.org/details/01No.1InGBwv10071.PreludeModerato) | 2214 | 24 |
| BWV 1007 Sarabande | [Casals](https://archive.org/details/04No.1InGBwv10074.SarabandeLento) | 2334 | 17 |
| BWV 1008 Allemande | [Casals](https://archive.org/details/08No.2InDBwv10088.Allemande) | 3678 | 25 |
| BWV 1009 Prelude (evaluation) | [Casals](https://archive.org/details/13No.3InCBwv100913.Praeludium) | 2545 | 22 |

Run from the repository root with NumPy, SciPy, SoundFile with MP3 support,
curl, Node and the current WASM build.

```sh
out=$(mktemp -d)
python3 tools/model_lab/cello_targets.py "$out/targets.npy"
node tools/model_lab/cello_probe.mjs "$out"
python3 tools/model_lab/fit_cello.py "$out/targets.npy" "$out/probe.raw"
```

The baseline NPZ contains ten harmonic levels per key from the previous engine
at MIDI 36–76, averaged over velocities 54 and 84. To regenerate it, restore
the OLD body parameters (decays in ms) and level 0.6208 in Bowed.cpp, rebuild,
and save the probe() result as features. The default contact of 18 beat
8, 14, 24, 32 and 42 in the initial training sweep. Bound the second resonance
to 8 ms and gain 7 to avoid a narrow peak around 190 Hz. Level 0.88 compensates
for the typical reduction in output. The normalized score ignores level.

Each key and movement contributes its median harmonic profile relative to the
mean level of the first four harmonics in dB. Compiled mean absolute error
fell from 5.78 to 4.74 dB in training and 5.45 to 5.31 dB on the reserved
movement. This measures sustained tone only. Pitch selection is approximate,
transfers color the spectrum, and all four movements share a performer.

## Bow onset revision

The subsequent contact revision initializes a partial travelling corner at
first excitation, ramps bow load, and couples hair noise through the body.
The plate output now attenuates low frequencies. With this revision the
compiled probe measured 4.65, 4.63, 3.76 and 4.96 dB respectively. The
estimated column in fit_cello.py describes the earlier body-only fit.
Across the same 82 probes, RMS in the first 62.5 ms relative to samples
7000–9999 rose from 0.12 to 0.40. This checks the slow swell separately
from the sustained harmonic profile.

## Plate and winding pass

The next pass compares Philharmonia arco-normal notes (velocities 45–96)
with the engine in three windows, samples 0–3399, 4200–9799 and 10000–19799
at 48 kHz. In the low register (MIDI 36–52) the mean share of total energy
between 1.3 and 1.8 kHz in the last window was -16 dB in the engine versus
-29 dB on the isolated notes. Course-dependent rolloff and plate response
bring that band to -21 dB. The remaining bias is audible.

The four body modes were then refitted on the new bow and plate, using
the original three training movements and a 1.6 weight on the Philharmonia
median harmonic profile per key. BWV 1009 error fell from 4.96 to 4.55 dB,
with higher errors of 4.87, 4.93 and 4.77 dB on the training movements.
The compiled comparison in fit_cello.py measures the current engine.

## Wound-string loop damping and local solo cello check

A second phase-compensated lowpass pole (`lp2`, `pole2 = 0.24 * warmth`) inside
the cello bridge reflection models thick lower-course winding loss and finite
bow-ribbon corner rounding. Body mode 4 (`1376.676 Hz`) gain was lowered from
`2.051` to `1.15`, passive bridge-load coupling rose from `0.012` to `0.018`,
initial bow-catch scrape noise (`bite`) was softened from `6×` to `2.2×`, and
`hillCut`/`rollRate` became course-weighted. High-register delay rounding
brought MIDI 64–76 tuning from `+4.6c` worst error to `±2.6c`.

Measured with `tools/model_lab/cello_sample_eval.py` against 81 local solo
cello WAVs (25 keys):

- Low register (`MIDI 36–52`) `1.3–1.8 kHz` energy share: `-23.90 dB` → `-25.57 dB` (real `-24.95 dB`)
- Attack RMS ratio (`0–62.5 ms / 145–208 ms`): low `0.346` → `0.370` (real `0.423`); all `0.398` → `0.439` (real `0.491`)
- MIDI 64–76 max pitch error: `4.6c` → `2.6c`
