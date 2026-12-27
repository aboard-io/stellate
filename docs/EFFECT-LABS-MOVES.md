# Proposed effect moves

Each row compares the old start with a playable lab preset. For Single filter, set A to the last name shown. No songs have been converted. Native SPL faces share the native row.

Run `node tools/labs-moves.mjs` after building in `build/mine`. The engine renders two seconds each of River's first drum, bass and keys patterns separately at 120 BPM and 48 kHz. Each stereo clip is scaled to −20 LUFS integrated before the insert. Both versions use their starting Mix. SPL programs run as USER at full slot Mix. Numbers are lab minus old in LU. The last column is the largest RMS difference relative to the old output in dB across those clips, without shifting time or matching gain. More negative means closer. A null means sample equality on all three clips. Phase and latency count. Equal loudness can hide a different sound.

The single-filter choices map by solver number and translate cutoff through Hz. Other moves are listening candidates. In particular the moving media lack the original transport noise and dropouts, the cabinets lack their original impulse responses and the dynamics and detector timings differ. Flat only covers a neutral start. Keep adaptive filters, surgical EQ, isolator, spectral and pitched effects for their own jobs. No removal is justified by this test alone.

| Old insert or program | Suggested starting point | Drums LU | Bass LU | Keys LU | Worst residual dB |
|---|---|---:|---:|---:|---:|
| FILTER | Filterlab / Sweep in time | 0.97 | -0.42 | -0.22 | -7.4 |
| DRIVE | Fuzzlab / Soft edge | -7.77 | -11.46 | -10.71 | -2.6 |
| CRUSHER | Fuzzlab / Old converter | -6.88 | -7.03 | -7.31 | -3.4 |
| FUZZ | Fuzzlab / Coupled pair | -3.19 | -1.08 | -1.64 | 1.0 |
| WAH | Filterlab / Pedal down | 11.12 | 11.05 | 7.70 | 9.7 |
| EXCITER | Fuzzlab / Bright air | -1.88 | -0.05 | -0.70 | -2.7 |
| FORMANT | Filterlab / Vowel centre | 16.77 | 12.58 | 8.79 | 17.2 |
| TAPE | Fuzzlab / Keys on old tape | 0.83 | -0.53 | 0.28 | 5.0 |
| RESONATOR | Filterlab / Ringing teeth | 1.59 | 0.06 | -1.10 | -1.4 |
| LO-FI | Fuzzlab / Small radio | 2.11 | 0.08 | -3.52 | 3.5 |
| VINYL | Fuzzlab / Worn groove | 0.65 | 0.00 | 0.25 | 3.7 |
| VHS | Fuzzlab / Worn groove | 1.14 | 0.01 | 0.10 | 4.2 |
| DIODE CLIP | Fuzzlab / Reactive pair | -13.73 | -17.28 | -15.99 | -1.3 |
| AMP | Fuzzlab / Open combo | 2.02 | -1.12 | 4.42 | 3.1 |
| MOTH | Filterlab / Thin radio | -7.14 | -5.94 | -2.48 | 0.7 |
| SURGICAL EQ | Filterlab / Flat | 0.00 | 0.00 | 0.00 | null |
| FURNACE | Fuzzlab / Warm the take | 0.54 | -0.56 | -0.33 | -6.0 |
| MORTAR | Fuzzlab / Kit together | 0.78 | -0.36 | 0.57 | -5.3 |
| MULTIMODE / LOW 12 | Filterlab / Single filter / Low | -0.00 | -0.00 | -0.00 | -59.0 |
| MULTIMODE / LOW 24 | Filterlab / Single filter / Low 24 | 0.00 | 0.00 | 0.00 | -51.1 |
| MULTIMODE / BAND | Filterlab / Single filter / Band | 0.01 | 0.01 | 0.01 | -53.6 |
| MULTIMODE / HIGH | Filterlab / Single filter / High | 0.00 | 0.02 | 0.02 | -49.4 |
| MULTIMODE / NOTCH | Filterlab / Single filter / Notch | -0.00 | -0.00 | -0.00 | -57.4 |
| MULTIMODE / ACID 24 | Filterlab / Single filter / Acid | 0.00 | 0.00 | 0.00 | -51.1 |
| MULTIMODE / LOW 6 | Filterlab / Single filter / Single | -0.00 | -0.00 | -0.00 | -64.2 |
| MULTIMODE / HIGH 24 | Filterlab / Single filter / High 24 | 0.00 | 0.03 | 0.01 | -43.7 |
| MULTIMODE / BAND 24 | Filterlab / Single filter / Band 24 | 0.01 | 0.02 | 0.02 | -44.3 |
| MULTIMODE / PEAK | Filterlab / Single filter / Bell | 0.00 | 0.00 | 0.00 | null |
| MULTIMODE / TILT | Filterlab / Single filter / Tilt | -0.00 | 0.00 | -0.00 | -157.0 |
| MULTIMODE / LADDER 24 | Filterlab / Single filter / Ladder | 0.00 | 0.00 | 0.00 | -52.4 |
| MULTIMODE / DIODE 24 | Filterlab / Single filter / Diode | -0.01 | -0.01 | -0.01 | -57.4 |
| MULTIMODE / OTA 24 | Filterlab / Single filter / OTA | 0.00 | 0.00 | 0.00 | -51.3 |
| MULTIMODE / POLE MIX | Filterlab / Single filter / Poles | 0.01 | 0.02 | 0.02 | -44.3 |
| MULTIMODE / SVF MORPH | Filterlab / Single filter / Morph | -0.00 | -0.00 | -0.00 | -57.4 |
| MULTIMODE / SVF 24 | Filterlab / Single filter / Double | 0.00 | 0.02 | 0.02 | -43.9 |
| MULTIMODE / MULTI 12 | Filterlab / Single filter / Multi | 0.01 | 0.01 | 0.01 | -53.5 |
| MULTIMODE / CLIP 12 | Filterlab / Single filter / Clip | -0.00 | -0.00 | -0.00 | -59.2 |
| MULTIMODE / DUAL 12 | Filterlab / Single filter / Twin | -0.00 | -0.00 | -0.00 | -57.1 |
| MULTIMODE / LPG | Filterlab / Single filter / Pluck | -0.01 | -0.01 | -0.01 | -57.1 |
| MULTIMODE / PHASER | Filterlab / Single filter / Phase | 0.00 | -0.00 | 0.02 | -42.3 |
| MULTIMODE / SLOPE | Filterlab / Single filter / Slope | -0.00 | -0.00 | -0.00 | -58.6 |
| MULTIMODE / VOWEL | Filterlab / Single filter / Vowel | -0.00 | -0.01 | -0.02 | -46.0 |
| MULTIMODE / THROAT | Filterlab / Single filter / Throat | -0.00 | -0.01 | -0.00 | -49.2 |
| MULTIMODE / COMB + | Filterlab / Single filter / Comb + | -0.00 | -0.00 | -0.00 | -50.1 |
| MULTIMODE / COMB - | Filterlab / Single filter / Comb − | 0.00 | 0.00 | 0.00 | -53.7 |
| MULTIMODE / FLANGE | Filterlab / Single filter / Flange | 0.00 | 0.00 | 0.00 | null |
| MULTIMODE / RESONATOR | Filterlab / Single filter / Resonate | -0.01 | -0.05 | -0.09 | -18.8 |
| MULTIMODE / FOLD 24 | Filterlab / Single filter / Fold 24 | -0.01 | -0.00 | -0.01 | 3.0 |
| MULTIMODE / RING 24 | Filterlab / Single filter / Ring | -0.02 | 0.00 | 0.01 | -6.5 |
| MULTIMODE / CHAOS | Filterlab / Single filter / Coupled | 0.00 | 0.00 | 0.00 | -57.5 |
| MULTIMODE / FM CUT | Filterlab / Single filter / FM | -0.00 | -0.00 | -0.00 | -59.1 |
| MULTIMODE / CRUSH 24 | Filterlab / Single filter / Crushed | 0.00 | 0.02 | 0.01 | -27.5 |
| MULTIMODE / CHIP 12 | Filterlab / Single filter / Chip | 0.00 | 0.04 | 0.04 | -43.4 |
| MULTIMODE / LED 12 | Filterlab / Single filter / Light | 0.00 | 0.00 | 0.00 | -101.1 |
| MULTIMODE / BUTTER | Filterlab / Single filter / Steep | -0.00 | 0.00 | 0.00 | -47.9 |
| MULTIMODE / RIPPLE | Filterlab / Single filter / Ripple | 0.00 | 0.00 | -0.00 | -46.9 |
| MULTIMODE / ELLIPTIC | Filterlab / Single filter / Elliptic | 0.00 | 0.00 | -0.00 | -47.3 |
| MULTIMODE / SCREAM 12 | Filterlab / Single filter / Scream | -0.00 | -0.00 | -0.00 | -59.0 |
| SPL / crusher.spl | Fuzzlab / Old converter | -6.85 | -7.03 | -7.30 | -3.4 |
| SPL / drive.spl | Fuzzlab / Soft edge | -7.78 | -11.45 | -10.70 | -2.7 |
| SPL / exciter.spl | Fuzzlab / Bright air | -1.83 | -0.05 | -0.70 | -4.6 |
| SPL / folder-2x.spl | Fuzzlab / Fold back | -5.20 | -4.50 | -5.69 | -2.8 |
| SPL / folder.spl | Fuzzlab / Fold back | -11.01 | -9.01 | -10.08 | -2.0 |
| SPL / fuzz-2x.spl | Fuzzlab / Soft edge | -13.16 | -17.49 | -17.06 | -1.1 |
| SPL / half-squash.spl | Fuzzlab / One side | 2.05 | 1.07 | 2.19 | -1.9 |
| SPL / lo-fi.spl | Fuzzlab / Small radio | 2.10 | 0.09 | -3.50 | 3.3 |
| SPL / magnetic-tape.spl | Fuzzlab / Keys on old tape | -0.18 | -0.02 | 0.49 | -4.4 |
| SPL / one-cell.spl | Fuzzlab / Pinched gate | 1.69 | 2.99 | 2.61 | -2.2 |
| SPL / patch-bass-split.spl | Fuzzlab / Keep the bottom | -6.64 | -3.49 | -4.78 | -2.9 |
| SPL / patch-cab-sim.spl | Fuzzlab / Three guitars | -18.43 | -26.88 | -21.83 | 0.3 |
| SPL / patch-dirt-box.spl | Fuzzlab / Soft edge | -4.71 | -8.66 | -8.08 | -3.8 |
| SPL / thick-bass.spl | Fuzzlab / Bass growl | 3.23 | 1.32 | 3.33 | -3.3 |
| SPL / diode-wdf.spl | Fuzzlab / Reactive pair | 0.91 | -1.57 | -0.63 | -11.8 |
| SPL / filter.spl | Filterlab / Sweep in time | 0.97 | -0.42 | -0.21 | -7.4 |
| SPL / formant.spl | Filterlab / Vowel centre | 16.31 | 12.56 | 8.80 | 15.2 |
| SPL / line-enhancer.spl | Filterlab / Soft hands | 1.73 | 0.18 | 1.10 | -4.4 |
| SPL / lowpass.spl | Filterlab / Single filter | 0.13 | 0.15 | 0.40 | -21.0 |
| SPL / ota-filter.spl | Filterlab / Current feedback | 0.16 | -0.82 | -5.97 | 0.5 |
| SPL / patch-auto-wah.spl | Filterlab / Pedal down | 0.38 | -0.13 | -3.89 | 1.6 |
| SPL / patch-isolator.spl | Filterlab / Flat | 0.04 | 0.01 | 0.01 | 3.7 |
| SPL / patch-steep-band.spl | Filterlab / Steep window | 6.89 | 4.16 | 0.45 | 8.5 |
| SPL / wah.spl | Filterlab / Pedal down | 10.81 | 11.02 | 7.76 | 9.6 |
| SPL / zdf-filter.spl | Filterlab / Single filter | 0.20 | 0.03 | 0.06 | -26.5 |
| SPL / zdf-ladder.spl | Filterlab / Four poles | 3.26 | 1.57 | -0.58 | -0.0 |
| SPL / tape.spl | Fuzzlab / Keys on old tape | 0.86 | -0.52 | 0.29 | 5.0 |
| SPL / vhs.spl | Fuzzlab / Worn groove | 1.17 | 0.02 | 0.11 | 4.0 |
| SPL / smoother.spl | Filterlab / Soft hands | 1.16 | 0.14 | 0.10 | -8.7 |
| SPL / vinyl.spl | Fuzzlab / Worn groove | 0.70 | 0.01 | 0.26 | 3.8 |
