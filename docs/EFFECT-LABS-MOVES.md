# Proposed effect moves

Each row compares the old start with a playable lab preset. For Single filter, set A to the last name shown. These are suggestions for starting by ear. Converted songs use individual settings or the original delays and spaces described in [the folding notes](EFFECT-LABS.md#the-six-shipping-labs). Native SPL faces share the native row.

Run `S88_ENGINE_DIR=build/mine node tools/labs-moves.mjs` after building in `build/mine`. The engine renders two seconds each of River's first drum, bass and keys patterns separately at 120 BPM and 48 kHz. Each stereo clip is scaled to −20 LUFS integrated before the insert. Both versions use their starting Mix. SPL programs run as USER at full slot Mix. Numbers are lab minus old in LU. The last column is the largest RMS difference relative to the old output in dB across those clips, without shifting time or matching gain. More negative means closer. A null means sample equality on all three clips. Phase and latency count. Equal loudness can hide a different sound.

## Add menus

MULTIMODE has moved out of the add menus. Single filter calls the same 40 solvers, with the cutoff translated through Hz. The undriven starts agree to 0.01 LU on these clips. Fold 24 has the largest residual. The old driven path uses a different converter, so songs and scripts keep MULTIMODE itself.

- FILTER keeps its beat clock. WAH, FORMANT and RESONATOR retain their own sweeps, vowel banks and tunings.
- Freqlab uses the Surgical EQ sections. The comparison below puts a shallow bell against the old flat start. The factory songs keep their actual cuts, thresholds and trigger routing.
- Delaylab retains the original Echo, Ping-pong, Tape echo, Ball, Mail, Chip, Cloud and long bucket processors under Path. The rows below compare the editable tap presets to the originals. BBD uses its long echo mode here and remains available for chorus and flange.
- Verblab retains the ten original spaces under Tuning. Four lines follows the network example. Held air starts with Freeze off. The old spectral patches stay editable.
- DRIVE, CRUSHER, FUZZ, EXCITER and DIODE CLIP differ in curve, timing, oversampling or tone. AMP has its own cabinet. FURNACE keeps its flexible loop and MORTAR its detector and low note.
- TAPE, LO-FI, VINYL and VHS retain their transport, noise and wear. All editable SPL programs stay available. Even the close level matches leave different audio, including the adaptive filters, isolator and patch examples.

| Old insert or program | Suggested starting point | Drums LU | Bass LU | Keys LU | Worst residual dB |
|---|---|---:|---:|---:|---:|
| FILTER | Filterlab / Sweep in time | 0.45 | -0.33 | -0.39 | -6.3 |
| DRIVE | Fuzzlab / Soft edge | -8.78 | -11.64 | -10.02 | 1.5 |
| CRUSHER | Fuzzlab / Old converter | -6.56 | -6.54 | -6.79 | -4.2 |
| FUZZ | Fuzzlab / Coupled pair | -5.34 | -4.50 | -5.00 | 0.7 |
| SPRING | Verblab / Dub spring | 1.55 | 1.65 | 1.63 | -9.6 |
| WAH | Filterlab / Pedal down | 5.15 | 4.40 | 4.45 | 0.6 |
| EXCITER | Fuzzlab / Bright air | -1.18 | -0.63 | -0.67 | -16.5 |
| FORMANT | Filterlab / Vowel centre | 11.34 | 10.87 | 6.88 | 12.2 |
| TAPE | Fuzzlab / Keys on old tape | 0.19 | -0.14 | 0.61 | 5.0 |
| RESONATOR | Filterlab / Ringing teeth | 0.66 | -1.04 | -0.26 | -2.9 |
| LO-FI | Fuzzlab / Small radio | 3.40 | 1.23 | -2.11 | 6.1 |
| VINYL | Fuzzlab / Worn groove | 0.42 | 0.78 | 0.69 | 4.1 |
| HALL | Verblab / Ducked hall | 0.62 | 0.14 | 0.87 | -10.6 |
| PLATE | Verblab / Shared plate | 1.05 | 0.94 | 1.28 | -8.4 |
| ROOM | Verblab / Small room | 2.04 | 1.88 | 1.95 | -10.4 |
| GATED | Verblab / Snare gate | -0.20 | 0.69 | 0.38 | -4.7 |
| SHIMMER | Verblab / High shadow | 1.40 | 1.18 | 1.16 | -8.6 |
| REVERSE | Verblab / After the stroke | 0.59 | 0.33 | -1.17 | -4.2 |
| ECHO | Delaylab / One answer | 0.86 | 0.83 | -0.22 | -5.5 |
| PING-PONG | Delaylab / Across the room | 1.39 | 1.24 | 0.64 | -7.4 |
| TAPE ECHO | Delaylab / Tape sway | 1.30 | 1.18 | 0.48 | -5.7 |
| PING-PONG II | Delaylab / Falling taps | -2.23 | -2.02 | -2.87 | -6.1 |
| MAIL ECHO | Delaylab / Shuffle left | -2.53 | -2.10 | -2.43 | -7.2 |
| VHS | Fuzzlab / Worn groove | 0.90 | 0.79 | 0.53 | 3.9 |
| SHOEBOX | Verblab / Slow bloom | -3.82 | -8.79 | -13.47 | 0.4 |
| CONVOLVER | Verblab / Stone chamber | 0.11 | 0.37 | -0.72 | -5.0 |
| FIR ECHO | Delaylab / Slap echo | -3.08 | -3.45 | -0.40 | -4.4 |
| BBD | Delaylab / Dark repeats | -2.20 | -2.11 | -2.90 | -6.2 |
| HALL 16 | Verblab / Long wood | 1.10 | 0.74 | 0.90 | -8.4 |
| TANK | Verblab / Soft sheet | 0.39 | 0.04 | -0.26 | -6.4 |
| CLOUD | Delaylab / Distant roll | 1.30 | 0.93 | 0.53 | -5.3 |
| DIODE CLIP | Fuzzlab / Reactive pair | -13.78 | -17.55 | -16.45 | -1.2 |
| AMP | Fuzzlab / Open combo | 1.76 | -1.32 | 3.83 | 2.1 |
| SURGICAL EQ | Freqlab / Clear mud | -0.96 | -1.82 | -2.20 | -11.3 |
| FURNACE | Fuzzlab / Warm the take | 1.05 | 0.09 | 0.44 | -10.8 |
| MORTAR | Fuzzlab / Kit together | 0.26 | 0.38 | 0.40 | -15.2 |
| MULTIMODE / LOW 12 | Filterlab / Single filter / Low | 0.85 | 0.01 | 0.08 | -6.2 |
| MULTIMODE / LOW 24 | Filterlab / Single filter / Low 24 | 3.84 | 2.56 | 1.89 | -1.2 |
| MULTIMODE / BAND | Filterlab / Single filter / Band | 10.85 | 8.98 | 5.15 | 11.4 |
| MULTIMODE / HIGH | Filterlab / Single filter / High | 2.04 | 14.08 | 8.46 | 16.9 |
| MULTIMODE / NOTCH | Filterlab / Single filter / Notch | 0.13 | 0.38 | 1.05 | -5.8 |
| MULTIMODE / ACID 24 | Filterlab / Single filter / Acid | 3.83 | 2.56 | 1.88 | -1.1 |
| MULTIMODE / LOW 6 | Filterlab / Single filter / Single | 1.05 | 0.17 | 0.49 | -9.8 |
| MULTIMODE / HIGH 24 | Filterlab / Single filter / High 24 | 2.04 | 22.07 | 6.96 | 25.3 |
| MULTIMODE / BAND 24 | Filterlab / Single filter / Band 24 | 8.99 | 5.36 | 1.70 | 11.6 |
| MULTIMODE / PEAK | Filterlab / Single filter / Bell | 0.00 | 0.00 | 0.00 | null |
| MULTIMODE / TILT | Filterlab / Single filter / Tilt | -0.00 | 0.00 | 0.00 | -159.5 |
| MULTIMODE / LADDER 24 | Filterlab / Single filter / Ladder | 3.58 | 2.25 | 1.29 | -4.8 |
| MULTIMODE / DIODE 24 | Filterlab / Single filter / Diode | 1.65 | 1.60 | 4.30 | 1.9 |
| MULTIMODE / OTA 24 | Filterlab / Single filter / OTA | 1.47 | 0.34 | -0.30 | -2.9 |
| MULTIMODE / POLE MIX | Filterlab / Single filter / Poles | 8.99 | 5.36 | 1.70 | 11.6 |
| MULTIMODE / SVF MORPH | Filterlab / Single filter / Morph | 0.13 | 0.38 | 1.05 | -5.8 |
| MULTIMODE / SVF 24 | Filterlab / Single filter / Double | 13.01 | 10.21 | 6.27 | 15.3 |
| MULTIMODE / MULTI 12 | Filterlab / Single filter / Multi | 5.23 | 3.11 | -0.37 | 5.0 |
| MULTIMODE / CLIP 12 | Filterlab / Single filter / Clip | 1.53 | 0.13 | 0.32 | -6.0 |
| MULTIMODE / DUAL 12 | Filterlab / Single filter / Twin | 8.30 | 5.71 | 1.95 | 9.2 |
| MULTIMODE / LPG | Filterlab / Single filter / Pluck | 6.24 | 5.11 | 5.33 | 1.1 |
| MULTIMODE / PHASER | Filterlab / Single filter / Phase | 1.54 | 3.99 | -0.63 | 1.1 |
| MULTIMODE / SLOPE | Filterlab / Single filter / Slope | 1.10 | 0.30 | 0.82 | -4.3 |
| MULTIMODE / VOWEL | Filterlab / Single filter / Vowel | 2.30 | -1.75 | 3.56 | 3.2 |
| MULTIMODE / THROAT | Filterlab / Single filter / Throat | 3.14 | 1.93 | 3.49 | -2.9 |
| MULTIMODE / COMB + | Filterlab / Single filter / Comb + | -0.17 | -0.19 | 1.51 | -11.0 |
| MULTIMODE / COMB - | Filterlab / Single filter / Comb − | 1.04 | 1.40 | 0.74 | -12.2 |
| MULTIMODE / FLANGE | Filterlab / Single filter / Flange | 0.00 | 0.00 | 0.00 | null |
| MULTIMODE / RESONATOR | Filterlab / Single filter / Resonate | -1.72 | 4.16 | 2.63 | 7.3 |
| MULTIMODE / FOLD 24 | Filterlab / Single filter / Fold 24 | -11.14 | -10.92 | -10.91 | 0.2 |
| MULTIMODE / RING 24 | Filterlab / Single filter / Ring | -0.33 | -1.22 | -1.62 | -1.1 |
| MULTIMODE / CHAOS | Filterlab / Single filter / Coupled | 2.78 | 1.63 | 1.11 | -6.4 |
| MULTIMODE / FM CUT | Filterlab / Single filter / FM | 0.86 | 0.01 | 0.08 | -6.3 |
| MULTIMODE / CRUSH 24 | Filterlab / Single filter / Crushed | 5.86 | 10.87 | 6.74 | 8.9 |
| MULTIMODE / CHIP 12 | Filterlab / Single filter / Chip | 3.04 | 8.11 | 3.67 | 9.3 |
| MULTIMODE / LED 12 | Filterlab / Single filter / Light | 0.87 | -0.01 | -0.02 | -10.6 |
| MULTIMODE / BUTTER | Filterlab / Single filter / Steep | 0.70 | -0.22 | -0.56 | 0.4 |
| MULTIMODE / RIPPLE | Filterlab / Single filter / Ripple | 0.98 | -0.11 | -0.59 | 2.2 |
| MULTIMODE / ELLIPTIC | Filterlab / Single filter / Elliptic | 0.90 | -0.08 | -0.48 | 0.9 |
| MULTIMODE / SCREAM 12 | Filterlab / Single filter / Scream | 0.81 | -0.03 | -0.03 | -6.5 |
| SPL / crusher.spl | Fuzzlab / Old converter | -6.54 | -6.53 | -6.78 | -4.3 |
| SPL / drive.spl | Fuzzlab / Soft edge | -8.79 | -11.63 | -10.01 | 1.3 |
| SPL / exciter.spl | Fuzzlab / Bright air | -1.12 | -0.63 | -0.66 | -4.1 |
| SPL / folder-2x.spl | Fuzzlab / Fold back | -6.73 | -7.96 | -8.38 | -3.4 |
| SPL / folder.spl | Fuzzlab / Fold back | -12.54 | -12.47 | -12.76 | -1.7 |
| SPL / fuzz-2x.spl | Fuzzlab / Soft edge | -14.17 | -17.67 | -16.37 | 0.8 |
| SPL / half-squash.spl | Fuzzlab / One side | 1.18 | 2.10 | 2.19 | -3.3 |
| SPL / lo-fi.spl | Fuzzlab / Small radio | 3.39 | 1.24 | -2.09 | 5.7 |
| SPL / magnetic-tape.spl | Fuzzlab / Keys on old tape | -0.83 | 0.37 | 0.82 | -7.6 |
| SPL / one-cell.spl | Fuzzlab / Pinched gate | -0.37 | 0.03 | -0.21 | -9.7 |
| SPL / patch-bass-split.spl | Fuzzlab / Keep the bottom | -11.75 | -10.44 | -12.90 | -1.6 |
| SPL / patch-cab-sim.spl | Fuzzlab / Three guitars | -16.18 | -19.85 | -10.59 | -0.5 |
| SPL / patch-dirt-box.spl | Fuzzlab / Soft edge | -5.72 | -8.83 | -7.39 | 2.2 |
| SPL / thick-bass.spl | Fuzzlab / Bass growl | 4.31 | 2.80 | 2.71 | -4.1 |
| SPL / diode-wdf.spl | Fuzzlab / Reactive pair | 0.86 | -1.84 | -1.09 | -6.7 |
| SPL / filter.spl | Filterlab / Sweep in time | 0.45 | -0.33 | -0.38 | -6.5 |
| SPL / formant.spl | Filterlab / Vowel centre | 10.88 | 10.84 | 6.89 | 11.9 |
| SPL / line-enhancer.spl | Freqlab / Find the note | -0.06 | -0.57 | 0.19 | -9.2 |
| SPL / lowpass.spl | Filterlab / Single filter | 0.98 | 0.17 | 0.48 | -5.7 |
| SPL / ota-filter.spl | Filterlab / Ducking chords | -1.53 | -1.34 | -5.92 | 0.4 |
| SPL / patch-auto-wah.spl | Filterlab / Pedal down | -5.60 | -6.78 | -7.14 | -1.7 |
| SPL / patch-isolator.spl | Freqlab / Three handles | -0.45 | -1.50 | -4.11 | -1.8 |
| SPL / patch-steep-band.spl | Freqlab / Thin window | -0.86 | -2.02 | -5.07 | -0.5 |
| SPL / wah.spl | Filterlab / Pedal down | 4.84 | 4.37 | 4.50 | -1.6 |
| SPL / zdf-filter.spl | Filterlab / Single filter | 1.05 | 0.04 | 0.14 | -6.4 |
| SPL / zdf-ladder.spl | Filterlab / Four poles | 1.15 | 0.91 | 0.74 | -0.3 |
| SPL / echo.spl | Delaylab / Shared quarter | 0.86 | 1.21 | 0.99 | -7.8 |
| SPL / float-delay.spl | Delaylab / Open fifth | 1.92 | 2.21 | 1.38 | -1.3 |
| SPL / machine-echo.spl | Delaylab / One answer | -0.68 | -0.65 | -2.66 | 3.0 |
| SPL / patch-tape-delay.spl | Delaylab / Tape sway | -13.05 | -13.17 | -15.52 | 0.3 |
| SPL / ping-pong.spl | Delaylab / Across the room | 0.13 | -0.48 | -1.74 | 3.2 |
| SPL / tape.spl | Fuzzlab / Keys on old tape | 0.22 | -0.13 | 0.62 | 5.0 |
| SPL / vhs.spl | Fuzzlab / Worn groove | 0.94 | 0.80 | 0.54 | 3.8 |
| SPL / smoother.spl | Freqlab / Round the bells | 0.53 | 0.55 | 0.97 | -8.9 |
| SPL / diffuser.spl | Verblab / Close booth | 0.22 | 0.90 | 0.36 | -1.8 |
| SPL / mid-side.spl | Freqlab / Clear side bass | -0.44 | -1.05 | -0.14 | -3.2 |
| SPL / patch-fdn-4.spl | Verblab / Small room | -4.46 | -4.55 | -5.37 | 1.6 |
| SPL / patch-spectral-blur.spl | Verblab / Held air | 0.18 | -1.14 | -1.96 | 2.9 |
| SPL / patch-spectral-freeze.spl | Verblab / Held air | -2.01 | -2.04 | -1.98 | 2.6 |
| SPL / vinyl.spl | Fuzzlab / Worn groove | 0.46 | 0.79 | 0.70 | 4.1 |
