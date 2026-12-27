# Proposed effect moves

Each row compares the old start with a playable lab preset. For Single filter, set A to the last name shown. No songs have been converted. Native SPL faces share the native row.

Run `node tools/labs-moves.mjs` after building in `build/mine`. The engine renders two seconds each of River's first drum, bass and keys patterns separately at 120 BPM and 48 kHz. Each stereo clip is scaled to −20 LUFS integrated before the insert. Both versions use their starting Mix. SPL programs run as USER at full slot Mix. Numbers are lab minus old in LU. The last column is the largest RMS difference relative to the old output in dB across those clips, without shifting time or matching gain. More negative means closer. A null means sample equality on all three clips. Phase and latency count. Equal loudness can hide a different sound.

## Add menus

Only MULTIMODE leaves the add menus. Single filter calls the same 40 solvers, with the cutoff translated through Hz. The undriven starts agree to 0.01 LU on these clips. Fold 24 has the largest residual. The old driven path uses a different converter, so songs and scripts keep MULTIMODE itself.

- FILTER keeps its beat clock. WAH, FORMANT and RESONATOR retain their own sweeps, vowel banks and tunings.
- SURGICAL EQ has independent bands and detectors. The null here tests only a flat start.
- DRIVE, CRUSHER, FUZZ, EXCITER and DIODE CLIP differ in curve, timing, oversampling or tone. AMP has its own cabinet. FURNACE keeps its flexible loop and MORTAR its detector and low note.
- TAPE, LO-FI, VINYL and VHS retain their transport, noise and wear. All editable SPL programs stay available. Even the close level matches leave different audio, including the adaptive filters, isolator and patch examples.

| Old insert or program | Suggested starting point | Drums LU | Bass LU | Keys LU | Worst residual dB |
|---|---|---:|---:|---:|---:|
| FILTER | Filterlab / Sweep in time | -0.38 | -0.64 | 0.48 | -7.7 |
| DRIVE | Fuzzlab / Soft edge | -8.43 | -10.84 | -10.47 | -2.8 |
| CRUSHER | Fuzzlab / Old converter | -6.56 | -6.13 | -6.28 | -3.6 |
| FUZZ | Fuzzlab / Coupled pair | -5.34 | -4.50 | -5.00 | 0.7 |
| WAH | Filterlab / Pedal down | 3.30 | 4.91 | 4.94 | 3.5 |
| EXCITER | Fuzzlab / Bright air | -1.18 | -0.63 | -0.67 | -16.5 |
| FORMANT | Filterlab / Vowel centre | 11.96 | 13.42 | 9.32 | 14.6 |
| TAPE | Fuzzlab / Keys on old tape | 0.19 | -0.14 | 0.61 | 5.0 |
| RESONATOR | Filterlab / Ringing teeth | -1.34 | -3.05 | -0.56 | -2.4 |
| LO-FI | Fuzzlab / Small radio | 3.40 | 1.23 | -2.11 | 6.1 |
| VINYL | Fuzzlab / Worn groove | 0.42 | 0.78 | 0.69 | 4.1 |
| VHS | Fuzzlab / Worn groove | 0.90 | 0.79 | 0.53 | 3.9 |
| DIODE CLIP | Fuzzlab / Reactive pair | -13.78 | -17.55 | -16.45 | -1.2 |
| AMP | Fuzzlab / Open combo | 1.76 | -1.32 | 3.83 | 2.1 |
| SURGICAL EQ | Filterlab / Flat | 0.00 | 0.00 | 0.00 | null |
| FURNACE | Fuzzlab / Warm the take | 1.05 | 0.09 | 0.44 | -10.8 |
| MORTAR | Fuzzlab / Kit together | 0.26 | 0.38 | 0.40 | -15.2 |
| MULTIMODE / LOW 12 | Filterlab / Single filter / Low | 0.00 | -0.00 | -0.00 | -26.1 |
| MULTIMODE / LOW 24 | Filterlab / Single filter / Low 24 | 0.09 | 0.01 | -0.01 | -17.8 |
| MULTIMODE / BAND | Filterlab / Single filter / Band | 0.67 | 0.06 | 0.05 | -0.3 |
| MULTIMODE / HIGH | Filterlab / Single filter / High | 0.06 | -0.06 | -0.07 | -4.7 |
| MULTIMODE / NOTCH | Filterlab / Single filter / Notch | 0.00 | 0.00 | 0.00 | -27.0 |
| MULTIMODE / ACID 24 | Filterlab / Single filter / Acid | 0.09 | 0.01 | -0.01 | -17.8 |
| MULTIMODE / LOW 6 | Filterlab / Single filter / Single | 0.00 | 0.00 | 0.00 | -29.4 |
| MULTIMODE / HIGH 24 | Filterlab / Single filter / High 24 | 0.07 | 1.01 | -0.13 | 3.9 |
| MULTIMODE / BAND 24 | Filterlab / Single filter / Band 24 | 0.42 | -0.26 | -0.08 | -0.7 |
| MULTIMODE / PEAK | Filterlab / Single filter / Bell | 0.00 | 0.00 | 0.00 | null |
| MULTIMODE / TILT | Filterlab / Single filter / Tilt | 0.00 | 0.00 | 0.00 | -185.4 |
| MULTIMODE / LADDER 24 | Filterlab / Single filter / Ladder | 0.09 | 0.01 | -0.01 | -18.9 |
| MULTIMODE / DIODE 24 | Filterlab / Single filter / Diode | -0.07 | -0.00 | 0.00 | -17.2 |
| MULTIMODE / OTA 24 | Filterlab / Single filter / OTA | 0.02 | 0.00 | -0.02 | -23.1 |
| MULTIMODE / POLE MIX | Filterlab / Single filter / Poles | 0.42 | -0.26 | -0.08 | -0.7 |
| MULTIMODE / SVF MORPH | Filterlab / Single filter / Morph | 0.00 | 0.00 | 0.00 | -27.0 |
| MULTIMODE / SVF 24 | Filterlab / Single filter / Double | 1.06 | -0.19 | -0.04 | 3.3 |
| MULTIMODE / MULTI 12 | Filterlab / Single filter / Multi | 0.18 | 0.01 | -0.01 | -7.2 |
| MULTIMODE / CLIP 12 | Filterlab / Single filter / Clip | 0.03 | 0.00 | -0.00 | -24.6 |
| MULTIMODE / DUAL 12 | Filterlab / Single filter / Twin | 0.36 | 0.02 | 0.01 | -2.6 |
| MULTIMODE / LPG | Filterlab / Single filter / Pluck | 0.16 | 0.01 | 0.01 | -15.1 |
| MULTIMODE / PHASER | Filterlab / Single filter / Phase | 0.13 | 0.08 | -3.24 | -7.3 |
| MULTIMODE / SLOPE | Filterlab / Single filter / Slope | 0.00 | 0.00 | -0.00 | -25.3 |
| MULTIMODE / VOWEL | Filterlab / Single filter / Vowel | 0.04 | -0.00 | -0.00 | -11.1 |
| MULTIMODE / THROAT | Filterlab / Single filter / Throat | 0.08 | 0.01 | -0.02 | -16.9 |
| MULTIMODE / COMB + | Filterlab / Single filter / Comb + | -0.02 | -0.00 | 0.00 | -28.1 |
| MULTIMODE / COMB - | Filterlab / Single filter / Comb − | 0.02 | 0.00 | -0.00 | -25.8 |
| MULTIMODE / FLANGE | Filterlab / Single filter / Flange | 0.00 | 0.00 | 0.00 | null |
| MULTIMODE / RESONATOR | Filterlab / Single filter / Resonate | 0.02 | -0.26 | -0.17 | -12.1 |
| MULTIMODE / FOLD 24 | Filterlab / Single filter / Fold 24 | -0.00 | -0.00 | -0.00 | -25.5 |
| MULTIMODE / RING 24 | Filterlab / Single filter / Ring | -0.04 | 0.01 | -0.01 | -8.2 |
| MULTIMODE / CHAOS | Filterlab / Single filter / Coupled | 0.06 | 0.00 | -0.00 | -21.7 |
| MULTIMODE / FM CUT | Filterlab / Single filter / FM | 0.00 | -0.00 | -0.00 | -26.3 |
| MULTIMODE / CRUSH 24 | Filterlab / Single filter / Crushed | 0.16 | 0.06 | -0.03 | -15.0 |
| MULTIMODE / CHIP 12 | Filterlab / Single filter / Chip | 0.08 | 0.05 | -0.03 | -6.6 |
| MULTIMODE / LED 12 | Filterlab / Single filter / Light | 0.02 | -0.02 | -0.05 | -17.1 |
| MULTIMODE / BUTTER | Filterlab / Single filter / Steep | -0.09 | -0.09 | -0.25 | -10.0 |
| MULTIMODE / RIPPLE | Filterlab / Single filter / Ripple | 0.00 | -0.00 | -0.01 | -20.9 |
| MULTIMODE / ELLIPTIC | Filterlab / Single filter / Elliptic | 0.00 | -0.00 | -0.02 | -22.5 |
| MULTIMODE / SCREAM 12 | Filterlab / Single filter / Scream | -0.00 | -0.00 | -0.00 | -26.2 |
| SPL / crusher.spl | Fuzzlab / Old converter | -6.53 | -6.13 | -6.27 | -3.7 |
| SPL / drive.spl | Fuzzlab / Soft edge | -8.44 | -10.83 | -10.45 | -2.6 |
| SPL / exciter.spl | Fuzzlab / Bright air | -1.12 | -0.63 | -0.66 | -4.1 |
| SPL / folder-2x.spl | Fuzzlab / Fold back | -6.59 | -8.97 | -8.71 | -3.0 |
| SPL / folder.spl | Fuzzlab / Fold back | -12.39 | -13.48 | -13.10 | -1.5 |
| SPL / fuzz-2x.spl | Fuzzlab / Soft edge | -13.82 | -16.87 | -16.81 | -1.2 |
| SPL / half-squash.spl | Fuzzlab / One side | 1.43 | 2.01 | 2.07 | -2.1 |
| SPL / lo-fi.spl | Fuzzlab / Small radio | 3.39 | 1.24 | -2.09 | 5.7 |
| SPL / magnetic-tape.spl | Fuzzlab / Keys on old tape | -0.83 | 0.37 | 0.82 | -7.6 |
| SPL / one-cell.spl | Fuzzlab / Pinched gate | -0.29 | 0.30 | 0.06 | -9.1 |
| SPL / patch-bass-split.spl | Fuzzlab / Keep the bottom | -11.75 | -10.44 | -12.90 | -1.6 |
| SPL / patch-cab-sim.spl | Fuzzlab / Three guitars | -16.18 | -19.85 | -10.59 | -0.5 |
| SPL / patch-dirt-box.spl | Fuzzlab / Soft edge | -5.37 | -8.04 | -7.83 | -4.4 |
| SPL / thick-bass.spl | Fuzzlab / Bass growl | 4.31 | 2.80 | 2.71 | -4.1 |
| SPL / diode-wdf.spl | Fuzzlab / Reactive pair | 0.86 | -1.84 | -1.09 | -6.7 |
| SPL / filter.spl | Filterlab / Sweep in time | -0.38 | -0.64 | 0.49 | -7.7 |
| SPL / formant.spl | Filterlab / Vowel centre | 11.50 | 13.40 | 9.32 | 14.5 |
| SPL / line-enhancer.spl | Filterlab / Soft hands | 0.75 | 0.17 | 1.02 | -5.4 |
| SPL / lowpass.spl | Filterlab / Single filter | 0.13 | 0.15 | 0.40 | -22.6 |
| SPL / ota-filter.spl | Filterlab / Ducking chords | 0.75 | -0.15 | -2.54 | -0.6 |
| SPL / patch-auto-wah.spl | Filterlab / Pedal down | -7.45 | -6.27 | -6.65 | 0.8 |
| SPL / patch-isolator.spl | Filterlab / Flat | 0.04 | 0.01 | 0.01 | 3.7 |
| SPL / patch-steep-band.spl | Filterlab / Steep window | -8.92 | -13.45 | -12.04 | 0.1 |
| SPL / wah.spl | Filterlab / Pedal down | 2.98 | 4.88 | 5.00 | 3.4 |
| SPL / zdf-filter.spl | Filterlab / Single filter | 0.20 | 0.03 | 0.05 | -28.6 |
| SPL / zdf-ladder.spl | Filterlab / Four poles | 1.42 | 2.08 | 2.64 | 1.8 |
| SPL / tape.spl | Fuzzlab / Keys on old tape | 0.22 | -0.13 | 0.62 | 5.0 |
| SPL / vhs.spl | Fuzzlab / Worn groove | 0.94 | 0.80 | 0.54 | 3.8 |
| SPL / smoother.spl | Filterlab / Soft hands | 0.18 | 0.14 | 0.02 | -9.7 |
| SPL / vinyl.spl | Fuzzlab / Worn groove | 0.46 | 0.79 | 0.70 | 4.1 |
