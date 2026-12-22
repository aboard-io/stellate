# The library survey: what a mature DSP library has that STELLATE could use (2026-12-12)

The source is the standard library of an open functional DSP language: its modules for filters, reverbs, physical
models, analog-style effects, dynamics, miscellaneous effects, spatialisation, ambisonics, analysers, noise,
oscillators, envelopes, interpolators, delays, phasers and wave-digital circuits. Each module carries its own licence.
Nothing here copies its code: each item is rebuilt from the published method it cites (the papers and the maths),
in our own C++ and JS, and named by technique (the fiction rule: tools/real_names.js).

Plan step 1o (docs/PLAN-MICROCODE-SPL.md) is this library's port. Most of it needs 1k (per-sample regions) before it
can be written in the microcode; what follows lands what can land now.

## How an item lands

- **(a)** a native insert (C++, an insert type of its own, on MIX on both screens, and a NATIVE block in DESIGN);
- **(b)** a filter-library type (FilterLib.cpp: the voice's filter, the MULTIMODE insert);
- **(c)** a factory design built from today's microcode (a patch of existing nodes, no new op);
- **(d)** waiting on per-sample regions (1k): a loop shorter than the microcode's 64-sample chunk, or a zero-delay
  solve, which the block ops cannot write by hand.

## The shortlist, ranked (sound and novelty for a groovebox first)

| # | item | why it is neat here | STELLATE has | lands |
|---|---|---|---|---|
| 1 | A 16-line feedback-delay-network reverb, modulated, with a decay time for each of three bands (low, mid, high: two first-order splits in every line) and a Hadamard matrix | Big, smooth, dark-tailed or bright-tailed rooms on one track; the three times are the knobs engineers ask for | HALL is 8 lines with two-band absorption (DC and the top) | (a) HALL 16 |
| 2 | A figure-eight plate tank: input diffusers, two cross-coupled halves each a modulated allpass, a damped delay, a decay allpass, a second delay; seven output taps a side (after the published effect-design tutorial of 1997) | The classic lush plate on a vocal or snare; denser and stereo-er than an FDN of the same price | PLATE is the HALL's FDN with other settings | (a) TANK |
| 3 | A diffusing delay: a long modulated line in a loop through a cascade of modulated allpasses, damped, softly saturated | Echoes that smear into a wash: ambient pads, dub throws; the greyish cloud no echo here makes | ECHO, TAPE ECHO, SHIMMER (a reverb) | (a) CLOUD |
| 4 | A three-band compressor on 4th-order Linkwitz-Riley crossovers, the low band phase-matched by an allpass so the bands sum flat | Per-track multiband: tame a boomy bass, glue a drum bus | only the master's GLUE is multiband | (a) MULTIBAND |
| 5 | A look-ahead brickwall limiter: a sliding minimum of the gain each peak needs, smoothed by a box of the look-ahead's length, so no sample passes the ceiling | A loud drum bus or a clipped lead without the master's limiter | the master's limiter only; COMPRESSOR has no look-ahead | (a) LIMITER |
| 6 | A frequency shifter: a 90-degree phase-splitting pair of allpass chains (a Hilbert transformer), the analytic signal turned by a quadrature carrier; single-sideband ring modulation on the track's note | Inharmonic bells, barber-pole spirals with feedback, detuned stereo | RING MOD (both sidebands) | (a) FREQ SHIFT |
| 7 | A wave-digital diode clipper: a source resistance, a capacitor and an antiparallel diode pair, the diodes solved in closed form through the omega function (published 2015, its fast approximation 2019) | The pedal's real knee: soft, level-dependent tone, asymmetry for even harmonics | DRIVE, FUZZ (static curves) | (a) DIODE CLIP |
| 8 | Any-order Butterworth low-pass (2, 4, 6 or 8 poles as cascaded state-variable sections) | A clean, steep, honest slope; SHAPE is the order | LOW 12, LOW 24, SLOPE (fractional shelves) | (b) BUTTER |
| 9 | A 6-pole equiripple low-pass (type I: ripple in the pass band, steeper than Butterworth) | A brighter edge with a little bite at the cutoff; SHAPE is the ripple | none | (b) RIPPLE |
| 10 | A 6-pole elliptic low-pass (ripple both sides, three notches past the cutoff, the steepest of all) | A brick wall that sings; the notches give a metallic edge when swept | none | (b) ELLIPTIC |
| 11 | A Sallen-Key two-pole with a high-pass in its positive feedback and a diode limit there (the screaming 12 dB filter of 1970s semi-modular synths) | The aggressive 12 dB scream; RESONANCE to self-oscillation, SHAPE drives the diodes | none of this topology | (b) SCREAM 12 |
| 12 | A three-band isolator: Linkwitz-Riley crossovers from two LOWPASS/HIGHPASS pairs a band, the low band's allpass from ALLPASS | The DJ's kill switches, as a design to open and change | none | (c) ISOLATOR |
| 13 | A 4-line feedback-delay network written in the microcode (four DELAY nodes, a Hadamard 4 of ADD and GAIN, a LOWPASS in each line) | A reverb the player can read and fork | none in DESIGN | (c) FDN 4 |
| 14 | A phaser whose allpass stages sit in a feedback ladder (nonlinear allpass ladders) | Deep, vocal sweeps | PHASER (send and insert), the PHASER filter type | skip: covered |
| 15 | Waveguide strings, bowed and blown models, modal bars | Physical models | PLUCK, PHYS, the bowed and wind kinds | skip: ours are as good |
| 16 | Higher-order ambisonics: encode, rotate, binaural decode | Placing sources round a head | the spatial work in flight elsewhere | skip: overlap |
| 17 | Spectral analysers, filter banks of m-th octave, RMS and loudness meters | Analysis | the FFT frame ops (1i), the loudness meter, the VOCODER | skip: covered |
| 18 | Bucket-brigade delays, envelopes of many segments | | in flight elsewhere | skip: overlap |
| 19 | Zero-delay filters written by hand (state variable, the ladder, the diode ladder) | The filter library as microcode | BLADDER is the ladder as one op | (d) |
| 20 | Waveguide and wave-digital circuits in general (any tree of adaptors, a resistor, a capacitor, an inductor, a diode, a transformer) | A circuit drawn and heard | the DIODE CLIP above, natively | (d) |
| 21 | Short feedback combs and allpasses (under 64 samples), the comb-and-allpass reverbs of the 1960s and 70s, a feedback flanger, a plucked string by a delay | | natively elsewhere | (d) |
| 22 | Fractional-delay allpass interpolation (Thiran), the doppler line, the piano's dispersion allpasses | Smooth modulated lines, stretched partials | linear interpolation in DTAP | (d) |
| 23 | A one-euro or dynamic smoothing filter on controls | Knob jitter without lag | BLAG, SLEW | (d) |
| 24 | Adaptive filters (least mean squares), a state-space tracker | Feedback cancelling, a tracking filter | none | (d) |

## What was built (2026-12-12)

Items 1 to 13. Spec: docs/STELLATE88.md section 62 (each item's provenance, by technique and year). Engine:
src/stellate88/FxLib.{h,cpp} (the seven inserts), FilterLib.{h,cpp} (the four types, appended), the factory designs in
ui/os/app/design.js. Tests: tests/s88fxlib.cpp (ctest s88fxlib), tests/s88filters.cpp (the four types' responses).

## Waiting on 1k

Items 19 to 24, and the native items as microcode: the HALL 16 and TANK need lines that feed back inside a chunk's time
only where an allpass is shorter than 64 samples (the TANK's input diffusers are 3 to 8 ms: fine as DELAY nodes once a
loop may close inside a chunk); the shifter's allpass chains are first-order recursions a sample at a time; the diode
clipper is a per-sample solve; the limiter's sliding minimum is a per-sample deque.
