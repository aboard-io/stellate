# Proposed effect moves

Each row compares the old start with a playable lab preset. For Single filter, set A to the last name shown. No songs have been converted. Native SPL faces share the native row.

Run `node tools/labs-moves.mjs` after building in `build/mine`. The engine renders two seconds each of River's first drum, bass and keys patterns separately at 120 BPM and 48 kHz. Each stereo clip is scaled to −20 LUFS integrated before the insert. Both versions use their starting Mix. SPL programs run as USER at full slot Mix. Numbers are lab minus old in LU. The last column is the largest RMS difference relative to the old output in dB across those clips, without shifting time or matching gain. More negative means closer. A null means sample equality on all three clips. Phase and latency count. Equal loudness can hide a different sound.

## Add menus

Only MULTIMODE leaves the add menus. Single filter calls the same 40 solvers, with the cutoff translated through Hz. The undriven starts agree to 0.01 LU on these clips. Fold 24 has the largest residual. The old driven path uses a different converter, so songs and scripts keep MULTIMODE itself.

- FILTER keeps its beat clock. WAH, FORMANT and RESONATOR retain their own sweeps, vowel banks and tunings. MOTH remains an experiment.
- SURGICAL EQ has independent bands and detectors. The null here tests only a flat start.
- DRIVE, CRUSHER, FUZZ, EXCITER and DIODE CLIP differ in curve, timing, oversampling or tone. AMP has its own cabinet. FURNACE keeps its flexible loop and MORTAR its detector and low note.
- TAPE, LO-FI, VINYL and VHS retain their transport, noise and wear. All editable SPL programs stay available. Even the close level matches leave different audio, including the adaptive filters, isolator and patch examples.

| Old insert or program | Suggested starting point | Drums LU | Bass LU | Keys LU | Worst residual dB |
|---|---|---:|---:|---:|---:|
| FILTER | Filterlab / Sweep in time | -0.43 | -0.54 | -0.45 | -8.0 |
| DRIVE | Fuzzlab / Soft edge | -8.51 | -10.84 | -10.46 | -2.8 |
| CRUSHER | Fuzzlab / Old converter | -6.55 | -6.14 | -6.28 | -3.6 |
| FUZZ | Fuzzlab / Coupled pair | -5.36 | -4.51 | -4.99 | 0.6 |
| WAH | Filterlab / Pedal down | 2.80 | 6.00 | 4.96 | 4.6 |
| EXCITER | Fuzzlab / Bright air | -1.26 | -0.56 | -0.60 | -3.4 |
| FORMANT | Filterlab / Vowel centre | 11.93 | 13.43 | 9.32 | 14.6 |
| TAPE | Fuzzlab / Keys on old tape | 0.56 | -0.26 | 0.57 | 5.1 |
| RESONATOR | Filterlab / Ringing teeth | -1.40 | -3.05 | -0.56 | -2.4 |
| LO-FI | Fuzzlab / Small radio | 3.31 | 1.23 | -2.11 | 5.9 |
| VINYL | Fuzzlab / Worn groove | 0.35 | 0.72 | 0.63 | 4.1 |
| VHS | Fuzzlab / Worn groove | 0.84 | 0.73 | 0.48 | 3.9 |
| DIODE CLIP | Fuzzlab / Reactive pair | -13.86 | -17.71 | -16.56 | -1.2 |
| AMP | Fuzzlab / Open combo | 1.76 | -1.03 | 3.74 | 2.5 |
| MOTH | Filterlab / Thin radio | -11.15 | -10.01 | -4.32 | 0.3 |
| SURGICAL EQ | Filterlab / Flat | 0.00 | 0.00 | 0.00 | null |
| FURNACE | Fuzzlab / Warm the take | 1.06 | 0.03 | 0.44 | -5.6 |
| MORTAR | Fuzzlab / Kit together | 0.28 | 0.26 | 0.27 | -5.7 |
| MULTIMODE / LOW 12 | Filterlab / Single filter / Low | 0.00 | 0.00 | 0.00 | -98.0 |
| MULTIMODE / LOW 24 | Filterlab / Single filter / Low 24 | -0.00 | -0.00 | 0.00 | -92.9 |
| MULTIMODE / BAND | Filterlab / Single filter / Band | -0.00 | -0.00 | -0.00 | -79.8 |
| MULTIMODE / HIGH | Filterlab / Single filter / High | 0.00 | 0.00 | 0.00 | -75.5 |
| MULTIMODE / NOTCH | Filterlab / Single filter / Notch | -0.00 | -0.00 | -0.00 | -98.2 |
| MULTIMODE / ACID 24 | Filterlab / Single filter / Acid | -0.00 | -0.00 | 0.00 | -92.9 |
| MULTIMODE / LOW 6 | Filterlab / Single filter / Single | -0.00 | 0.00 | 0.00 | -101.5 |
| MULTIMODE / HIGH 24 | Filterlab / Single filter / High 24 | 0.00 | 0.00 | 0.00 | -67.0 |
| MULTIMODE / BAND 24 | Filterlab / Single filter / Band 24 | 0.00 | 0.00 | 0.00 | -80.0 |
| MULTIMODE / PEAK | Filterlab / Single filter / Bell | 0.00 | 0.00 | 0.00 | null |
| MULTIMODE / TILT | Filterlab / Single filter / Tilt | 0.00 | 0.00 | 0.00 | null |
| MULTIMODE / LADDER 24 | Filterlab / Single filter / Ladder | -0.00 | -0.00 | -0.00 | -96.6 |
| MULTIMODE / DIODE 24 | Filterlab / Single filter / Diode | 0.00 | 0.00 | 0.00 | -89.6 |
| MULTIMODE / OTA 24 | Filterlab / Single filter / OTA | -0.00 | 0.00 | 0.00 | -94.9 |
| MULTIMODE / POLE MIX | Filterlab / Single filter / Poles | 0.00 | 0.00 | 0.00 | -80.0 |
| MULTIMODE / SVF MORPH | Filterlab / Single filter / Morph | -0.00 | -0.00 | -0.00 | -98.2 |
| MULTIMODE / SVF 24 | Filterlab / Single filter / Double | 0.00 | 0.00 | 0.00 | -76.1 |
| MULTIMODE / MULTI 12 | Filterlab / Single filter / Multi | 0.00 | 0.00 | 0.00 | -86.2 |
| MULTIMODE / CLIP 12 | Filterlab / Single filter / Clip | -0.00 | 0.00 | 0.00 | -97.8 |
| MULTIMODE / DUAL 12 | Filterlab / Single filter / Twin | 0.00 | 0.00 | 0.00 | -81.9 |
| MULTIMODE / LPG | Filterlab / Single filter / Pluck | -0.00 | -0.00 | -0.00 | -90.8 |
| MULTIMODE / PHASER | Filterlab / Single filter / Phase | 0.00 | -0.00 | 0.00 | -93.8 |
| MULTIMODE / SLOPE | Filterlab / Single filter / Slope | 0.00 | 0.00 | 0.00 | -96.6 |
| MULTIMODE / VOWEL | Filterlab / Single filter / Vowel | 0.00 | 0.00 | 0.00 | -89.7 |
| MULTIMODE / THROAT | Filterlab / Single filter / Throat | -0.00 | -0.00 | -0.00 | -96.0 |
| MULTIMODE / COMB + | Filterlab / Single filter / Comb + | 0.00 | 0.00 | -0.00 | -105.3 |
| MULTIMODE / COMB - | Filterlab / Single filter / Comb − | -0.00 | -0.00 | -0.00 | -105.1 |
| MULTIMODE / FLANGE | Filterlab / Single filter / Flange | 0.00 | 0.00 | 0.00 | null |
| MULTIMODE / RESONATOR | Filterlab / Single filter / Resonate | 0.00 | 0.00 | 0.00 | -85.4 |
| MULTIMODE / FOLD 24 | Filterlab / Single filter / Fold 24 | 0.00 | 0.00 | 0.00 | -54.1 |
| MULTIMODE / RING 24 | Filterlab / Single filter / Ring | 0.00 | 0.00 | 0.00 | -68.5 |
| MULTIMODE / CHAOS | Filterlab / Single filter / Coupled | -0.00 | -0.00 | -0.00 | -97.3 |
| MULTIMODE / FM CUT | Filterlab / Single filter / FM | 0.00 | 0.00 | 0.00 | -98.1 |
| MULTIMODE / CRUSH 24 | Filterlab / Single filter / Crushed | -0.00 | -0.00 | -0.00 | -85.4 |
| MULTIMODE / CHIP 12 | Filterlab / Single filter / Chip | -0.00 | 0.00 | 0.00 | -83.1 |
| MULTIMODE / LED 12 | Filterlab / Single filter / Light | 0.00 | 0.00 | 0.00 | -101.1 |
| MULTIMODE / BUTTER | Filterlab / Single filter / Steep | 0.00 | 0.00 | 0.00 | -92.8 |
| MULTIMODE / RIPPLE | Filterlab / Single filter / Ripple | 0.00 | 0.00 | 0.00 | -91.1 |
| MULTIMODE / ELLIPTIC | Filterlab / Single filter / Elliptic | 0.00 | 0.00 | 0.00 | -92.4 |
| MULTIMODE / SCREAM 12 | Filterlab / Single filter / Scream | 0.00 | 0.00 | 0.00 | -98.2 |
| SPL / crusher.spl | Fuzzlab / Old converter | -6.53 | -6.14 | -6.27 | -3.6 |
| SPL / drive.spl | Fuzzlab / Soft edge | -8.51 | -10.83 | -10.45 | -2.9 |
| SPL / exciter.spl | Fuzzlab / Bright air | -1.20 | -0.56 | -0.60 | -5.2 |
| SPL / folder-2x.spl | Fuzzlab / Fold back | -6.66 | -8.89 | -8.71 | -2.8 |
| SPL / folder.spl | Fuzzlab / Fold back | -12.46 | -13.41 | -13.09 | -1.7 |
| SPL / fuzz-2x.spl | Fuzzlab / Soft edge | -13.90 | -16.87 | -16.81 | -1.2 |
| SPL / half-squash.spl | Fuzzlab / One side | 1.42 | 1.98 | 2.07 | -2.8 |
| SPL / lo-fi.spl | Fuzzlab / Small radio | 3.29 | 1.24 | -2.09 | 5.6 |
| SPL / magnetic-tape.spl | Fuzzlab / Keys on old tape | -0.46 | 0.25 | 0.78 | -4.3 |
| SPL / one-cell.spl | Fuzzlab / Pinched gate | -0.35 | 0.29 | 0.06 | -4.7 |
| SPL / patch-bass-split.spl | Fuzzlab / Keep the bottom | -11.78 | -10.43 | -12.90 | -2.1 |
| SPL / patch-cab-sim.spl | Fuzzlab / Three guitars | -16.41 | -19.18 | -10.23 | -0.3 |
| SPL / patch-dirt-box.spl | Fuzzlab / Soft edge | -5.44 | -8.03 | -7.83 | -3.9 |
| SPL / thick-bass.spl | Fuzzlab / Bass growl | 4.27 | 2.78 | 2.72 | -3.9 |
| SPL / diode-wdf.spl | Fuzzlab / Reactive pair | 0.77 | -2.00 | -1.19 | -9.8 |
| SPL / filter.spl | Filterlab / Sweep in time | -0.43 | -0.54 | -0.44 | -8.0 |
| SPL / formant.spl | Filterlab / Vowel centre | 11.46 | 13.40 | 9.32 | 14.5 |
| SPL / line-enhancer.spl | Filterlab / Soft hands | 0.75 | 0.17 | 1.02 | -5.4 |
| SPL / lowpass.spl | Filterlab / Single filter | 0.13 | 0.15 | 0.40 | -20.9 |
| SPL / ota-filter.spl | Filterlab / Ducking chords | 1.52 | -0.42 | -2.47 | -0.6 |
| SPL / patch-auto-wah.spl | Filterlab / Pedal down | -7.94 | -5.17 | -6.63 | 0.8 |
| SPL / patch-isolator.spl | Filterlab / Flat | 0.04 | 0.01 | 0.01 | 3.7 |
| SPL / patch-steep-band.spl | Filterlab / Steep window | -8.79 | -13.05 | -11.34 | -0.1 |
| SPL / wah.spl | Filterlab / Pedal down | 2.49 | 5.98 | 5.01 | 4.5 |
| SPL / zdf-filter.spl | Filterlab / Single filter | 0.20 | 0.03 | 0.06 | -26.5 |
| SPL / zdf-ladder.spl | Filterlab / Four poles | 1.40 | 2.08 | 2.66 | 1.8 |
| SPL / tape.spl | Fuzzlab / Keys on old tape | 0.59 | -0.25 | 0.59 | 5.2 |
| SPL / vhs.spl | Fuzzlab / Worn groove | 0.87 | 0.73 | 0.49 | 3.9 |
| SPL / smoother.spl | Filterlab / Soft hands | 0.18 | 0.13 | 0.02 | -9.7 |
| SPL / vinyl.spl | Fuzzlab / Worn groove | 0.39 | 0.72 | 0.65 | 4.1 |
