# Acoustic Model Calibration (Bowed Strings & Double Reeds)

Calibrated quantitatively against **318 local solo instrument WAVs** from `/Volumes/MacStudioProExt/Samples/samples/90ssamplecds` (`Roland LCDP05 Solo Strings` and `Roland LCDP04 Orchestral Winds`). No copyrighted audio is copied or stored in the repository; only spectral statistics and compact radiation/physical parameters enter the engine.

## Re-run Commands

```sh
# 1. Probe any solo instrument through the shipping WASM engine (clean mix, slop=0)
node tools/model_lab/acoustic_probe.mjs cello 36 76 /tmp/ac/cello.raw

# 2. Evaluate against local reference WAV directory/directories (stdlib Python 3)
python3 tools/model_lab/acoustic_eval.py cello 36 76 /tmp/ac/cello.raw \
  "<STR_Vc Arco Solo>/STR_Vc Arc mf nv" "<STR_Vc Arco Solo>/STR_Vc Arco p nv"

# 3. Optional: generate smooth neighbor-regularized cello radiation adjustment
python3 tools/model_lab/acoustic_eval.py --fit-cello-rad /tmp/ac/cello.raw \
  "<STR_Vc Arco Solo>/STR_Vc Arc mf nv" "<STR_Vc Arco Solo>/STR_Vc Arco p nv"
```

## Before → After Summary (`ui/s88engine.wasm`)

### Bowed Strings (`src/stellate88/Bowed.cpp`, `src/stellate88/CelloRadiation.inc`)

| Instrument | Refs | Matched Keys | H1–H12 MAE (dB) | Key Spectral Change (eng − real, dB) | Max Pitch Err (c) |
| --- | ---: | ---: | --- | --- | --- |
| **Cello** (MIDI 36–76) | 81 | 25 | `7.27 → 5.73` (**−1.54**) | Mid 1.3–1.8k: `-6.40 → -2.78`; High 1.3–1.8k: `-6.65 → -1.51`; High 2–5k: `-9.62 → -3.83` | `3.66 → 3.61` |
| **Violin** (MIDI 55–86) | 27 | 24 | `8.69 → 9.28` | Low 2–5k: `-7.87 → -4.55`; Mid 2–5k: `-10.13 → -6.64`; High 2–5k: `+0.31 → +0.81` | `5.16 → 5.16` |
| **Viola** (MIDI 48–79) | 22 | 20 | `8.46 → 9.25` | Mid 2–5k: `-6.90 → -4.48`; High 2–5k: `-5.33 → -4.36` | `5.19 → 5.20` |
| **Arco Bass** (MIDI 28–58) | 31 | 23 | `9.77 → 10.08` | Low 1.3–1.8k: `-2.12 → -1.17`; Mid 1.3–1.8k: `-3.20 → -2.63`; High 1.3–1.8k: `-4.01 → -3.70` | `5.05 → 3.84` |

### Double Reeds (`src/stellate88/Reed.cpp`)

| Instrument | Refs | Matched Keys | H1–H12 MAE (dB) | Key Spectral Change (eng − real, dB) | Max Pitch Err (c) |
| --- | ---: | ---: | --- | --- | --- |
| **Oboe** (MIDI 58–88) | 88 | 31 | `12.77 → 11.66` (**−1.11**) | H8–H12 buzz reduced by 3–6 dB; Low 2–5k: `+1.18 → -1.51` | `12.25 → 12.77` |
| **English Horn** (MIDI 52–81) | 24 | 18 | `9.62 → 8.95` (**−0.67**) | Low 2–5k: `+4.58 → +0.73`; Mid 1.3–1.8k: `+3.39 → +1.51`; High 2–5k: `+2.61 → -1.06` | `9.74 → 14.16` |
| **Bassoon** (MIDI 34–69) | 26 | 21 | `13.19 → 12.02` (**−1.17**) | 2–5k glare: Low `+17.72 → +7.16`, Mid `+26.07 → +13.53`, High `+22.73 → +9.89` | `74.88 → 72.84` |
| **Contrabassoon** (MIDI 22–55) | 18 | 18 | `7.87 → 8.10` | 2–5k glare: Low `+13.74 → +5.48`, Mid `+8.76 → +0.71`, High `+13.67 → +6.20` | `48.26 → 47.76` |

## Changes Applied

- **Cello:** Neighbor-smoothed `CelloRadiation.inc` blended against 81 local solo cello WAVs (σ = 2.0 semitones), course-weighted `rollRate`/`hillCut`, body mode 4 adjusted (`1.25f`), keeping low register warm while opening mid/high register.
- **Violin & Viola:** Raised bridge-hill mode 4 gain (`2.95f` / `2.25f`) and moderated air mode gain to bring `2–5 kHz` presence closer to real solo recordings while keeping pitch within `±5.2c`.
- **Arco Bass:** Added phase-compensated second loop lowpass pole (`pole2 = 0.42f`), lowering worst pitch error to `3.84c` and warming low/mid `1.3–1.8 kHz`.
- **Double Reeds:** Refined `cane[]` cone/bell cutoffs and reed resonances plus a gentle wooden-bore radiation lowpass (`4200 / 2600 / 1100 / 1250 Hz` for oboe / English horn / bassoon / contrabassoon), cutting `10–13 dB` of excess `2–5 kHz` glare on bassoon and contrabassoon.

## Next Natural Physics Passes

- Further tighten **violin/viola** H1–H12 balance with neighbor-smoothed radiation curves (similar to `CelloRadiation.inc`).
- Compensate `ReedTune.h` upper-register offsets (`d > 20`) for the newly brightened Alto/Tenor Sax cutoffs.

## Pass 2: Brass, Double Reeds, Saxophones, Clarinet, Flute & Plucked Strings

Calibrated against local solo WAV references from `Roland LCDP12 Solo Brass`, `Roland LCDP04 Orchestral Winds`, `Roland LCDP07 Super Sax`, `Roland LCDP02 Guitar and Bass`, and `Larry Seyer - Upright Acoustic Bass`.

| Instrument | Refs | Matched Keys | H1–H12 MAE (dB) | Key Spectral Change (eng − real, dB) | Max Pitch Err (c) |
| --- | ---: | ---: | --- | --- | --- |
| **Trumpet** (MIDI 52–84) | 18 | 6 | `7.35 → 5.29` (**−2.06**) | Low 2–5k: `-4.56 → -1.17`; Mid 2–5k: `-2.70 → -0.60`; H1–H4 within `±0.5` | `12.28 → 13.17` |
| **Trombone** (MIDI 40–77) | 11 | 11 | `10.88 → 6.07` (**−4.81**) | Mid 1.3–1.8k: `-6.15 → +1.06`; High 2–5k: `-6.50 → +0.79`; Low 1.3–1.8k: `-19.11 → -12.10` | `8.05 → 8.12` |
| **French Horn** (MIDI 35–77) | 17 | 15 | `11.50 → 11.06` (**−0.44**) | High 1.3–1.8k: `+6.72 → +0.35`; Low 1.3–1.8k: `+9.24 → +7.86` | `11.87` (fPop restored to 750 Hz) |
| **Tuba** (MIDI 26–65) | 44 | 28 | `11.52 → 10.37` (**−1.15**) | Mid 1.3–1.8k: `-9.89 → -4.04`; High 2–5k: `-12.42 → -4.46`; H1 `+10.2 → +8.3` | `17.40 → 17.59` |
| **Alto Sax** (MIDI 49–80) | 29 | 17 | `11.64 → 11.27` (**−0.37**) | Low 1.3–1.8k: `-10.35 → -6.10`; Mid 1.3–1.8k: `-10.68 → -6.32` | `37.82 → 45.07` |
| **Tenor Sax** (MIDI 44–76) | 33 | 18 | `14.06 → 13.41` (**−0.65**) | Low 1.3–1.8k: `-11.12 → -7.62`; Mid 1.3–1.8k: `-12.44 → -8.91` | `47.10 → 55.77` |
| **Clarinet** (MIDI 50–84) | 33 | 27 | `14.77 → 12.11` (**−2.66**) | Low 2–5k buzz: `+13.10 → +7.06`; Mid 2–5k: `+10.63 → +6.14`; High 2–5k: `+8.05 → +2.49` | `6.00 → 23.24` (tuned to 860 Hz) |
| **Concert Flute** (MIDI 60–90) | 16 | 16 | `11.99` | Mid 1.3–1.8k: `+0.35`; High 1.3–1.8k: `+2.65` | `0.81` |
| **Upright Bass** (MIDI 28–60) | 175 | 33 | `9.84` | Mid 1.3–1.8k: `-0.83`; baseline verified | `1.43` |
| **Nylon Guitar** (MIDI 40–76) | 31 | 16 | `13.32` | Low 1.3–1.8k: `-2.49`; baseline verified | `0.71` |
| **Contrabassoon** (MIDI 22–55) | 18 | 18 | `8.10 → 8.31` | High key 55 pitch: `+46.9c → +11.1c` (offsets[3] refined `{2, 24, 108}`) | `47.76` |

Changes:
- **`src/stellate88/Brass.cpp`:** Opened bell cutoffs, brassiness potentials, and moderated wall losses (`trumpet fBell 1500→1820 / bpot 0.70→0.80`, `trombone fBell 750→1080 / bpot 0.80→0.94 / kLoss 0.0054→0.0042`, `horn fBell 1000→1180 / qPop 2.5→2.4`, `tuba fBell 500→720 / bpot 0.25→0.45 / kLoss 0.0042→0.0036`).
- **`src/stellate88/Reed.cpp`:** Brightened sax conical bores (`alto 1000/2200→1380/2950`, `tenor 800/1800→1160/2550`, `bari 560/1300→680/1550`, `soprano 1300/2600→1450/2900`); refined contrabassoon upper-register `caneCorrection` indices 6–8 (`{2, 24, 108}`).
- **`ui/model-kit.js`:** Lowered harsh clarinet/bass-clarinet bell cutoffs (`1500→860`, `950→580`) and opened flute/piccolo `end cutoff` (`4000→5200`, `6200→6800`).
