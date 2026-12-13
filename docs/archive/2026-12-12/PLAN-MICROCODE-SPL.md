# Moving the machine into microcode and SPL

The aim: every factory sound, effect, mangle, preset and generator is a source the player can open, read, fork and
share. Nothing has launched, so there is no legacy to keep: a port that is good and within budget replaces the native
version outright (one implementation, not two), songs and goldens change on purpose, and no compatibility paths or
version ceremony are built for old programs, presets or songs.

Status at the start (2026-12-12): SPL holds the 516 genres, 10 demo songs, the courses and lessons, 12 mangles, the
studios, the racks and pictures. Microcode holds ECHO (139 cycles against 56 native), THE RACKS' blocks and three
formula voices; every other effect is a NATIVE box.

In flight: phase 1's inserts, phase 2's small presets and phase 3's EMIT.

## The rules for every port

- The port replaces the native where it fits the budget and sounds as good; the native stays only where microcode
  cannot do it yet (and the manual says why).
- C++ and JS tables stay equal (s88micro and the core tests).
- Each port ships with a test of what it should do (and of the cycle cost), and a manual line.
- The machine-wide cap (1536 cycles) holds. The new ops are priced honestly.
- Generated JSON is checked against its SPL in the checks, as `tools/genres.js --check` is: the SPL is the only
  source.

## Phase 1: effects (microcode)

| Step | What | Needs | Size |
|---|---|---|---|
| 1a | TRANCE GATE, TREMOLO, AUTOPAN, DRIVE, WAH, RING MOD, EXCITER, DE-ESSER, FILTER, CHOPPER, NOISE GATE | today's ops | S each |
| 1b | QUANT (per-sample floor/round), LOG/EXP or a gain computer: CRUSHER, LO-FI, COMPRESSOR, TRANSIENT | 2-3 ops | M |
| 1c | DOUBLER, ENSEMBLE, PHASER, chorus types | fractional DTAP, QAP | S-M |
| 1d | Short feedback lines (under 64 samples, inside the chunk): FLANGER feedback, COMB, KARPLUS | a per-sample feedback tap op | M |
| 1e | BSVF, BCOMB, BDIODE ops (one-sample zero-delay solvers, as BLADDER is): the filter library's state-variable, OTA, diode and comb types | 3 ops | L |
| 1f | 2x oversampling around a block (UP/DOWN pair): FOLD 24, FUZZ, the drives | 2 ops, a cost rule | M |
| 1g | TAPE, VINYL, VHS, LO-FI's wow | DRIFT, noise, short lines | M |
| 1h | Programs hear the insert's KEY as a second input; a song-locked beat/bar phase; a band bank (N band-passes and followers in one op, a vector value): CHAOS VOCODER, BAND SHUFFLE | 3 ops, a vector kind | L (running) |
| 1i | FFT frames: an FFT/IFFT pair on a hop, bins as vectors, per-bin ops (gain, freeze, blur, shift, morph two inputs, keep the loudest N): spectral freeze, blur, morph, robot, the native VOCODER's spectral twin | 2 ops plus bin ops, a cost rule per hop | L (done: spec 49.6) |
| 1j | Convolution: a partitioned FFT convolution op over an impulse in RAM (a sample slot), short (cabinets, bodies, under 50 ms) in the cap, long (rooms, halls) as a NATIVE box with the same impulse format; impulses from the audio library | 1 op, 1 native, an impulse format | L (done: spec 49.6; CONVOLVER insert) |
| 1k | Per-sample regions: `SAMPLE ... END`, the ops inside run a sample at a time with feedback allowed (a one-sample delay anywhere, as a functional DSP language's `~`), priced per sample; any zero-delay filter or waveguide written by hand. *Done 2026-12-12: spec 72* | the executor, a region op, the verifier | L (after the 1h/1i merge) |
| 1l | Compile-time structure in the SPL→microcode compiler: `par`, `seq`, loops unrolled when the program is built (a 64-band bank, a 16-line FDN in one line); with 5d2 | 5d2 | M |
| 1m | Larger programs: 16 knobs (not 4), delay memory per program priced by its size, the instruction limit raised with the decoded executor. *Done 2026-12-12: spec 72* | the format, the price | M |
| 1n | Factory programs compiled to C++ when the engine is built (the plugin cannot JIT): the factory designs at native speed, user programs still interpreted, bit for bit the same | a code generator, a test | M |
| 1o | The library: the useful pieces of a mature DSP library ported by technique (any-order Butterworth and elliptic, crossovers, VA ladders, FDN reverbs, ambisonics, look-ahead dynamics) as blocks and factory designs. *Done 2026-12-12: spec 75 BUTTER, ELLIPTIC, XOVER, ENCODE/ROTATE/DECODE, LOOK COMP, factory BASS SPLIT, STEEP BAND, ORBIT; spec 73 ZDF LADDER, OTA FILTER, DIODE WDF, DIFFUSER, STIFF STRING, SMOOTHER, LINE ENHANCER, FUZZ 2X, FOLDER; DESIGN nodes for BCLOCK, DLOOP, BUP/BDOWN, TREAD and the bank; routes to knobs 5-16* | 1k-1m | L |
| 1p | Events in audio programs: notes, MPE (pressure, slide, bend) and the KEY as typed, sample-accurate inputs; a program may allocate its own voices, so one design is a whole instrument (voice and note microcode joined) | an event input, a voice-allocator block | L |
| 1q | Any rate per region: x2, x4, x8 up and /2, /4 down around a region, filters inserted (BUP/BDOWN generalised), priced by the rate. *Done 2026-12-12, spec 75* | 1k | M |
| 1r | Ramped knobs: a knob's change glides over the chunk or N samples (no zipper), in microcode and in the engine's parameters. *Done 2026-12-12: spec 62.3* | none | S |
| 1s | A design exported as standalone C++ (and from it a plugin build), after 1n | 1n | L |

Stay native: HALL, PLATE, ROOM, SHIMMER, SPRING, VOCODER, REVERSE. They need more delay memory and FFT than the
cap allows; they stay reachable as NATIVE boxes.

## Phase 2: presets and factory designs (SPL)

| Step | What | Size |
|---|---|---|
| 2a | inserts, fx, chains, mangles, grooves presets as SPL, generated and checked | S |
| 2b | patches (670 KB) and kits (363 KB) as SPL, split by category to keep generation fast | M-L |
| 2c | The factory's designs (VOICE DESIGN, THE RACKS, the studios' tools) as SPL with their microcode, so every design is a script (spec 54 step 6) | M |
| 2d | Tunings, DAC models, video looks and palettes as SPL data | S |

## Phase 3: mangles (note microcode, SPL)

| Step | What | Needs | Size |
|---|---|---|---|
| 3a | EMIT (a program adds notes): CHORD, HARMONY, ROLL, ECHO, SPLIT | EMIT | M |
| 3b | Neighbour and chord-position inputs: JOIN, STRUM | 2 inputs | S-M |
| 3c | SLIDE and ACCENT outputs: SLIDE, VELOCITY's accent | 2 outputs | S |
| 3d | Key degree input: FOLLOW | 1 input | S |
| 3e | A held-note clock: ARP (live and pattern) | live state | M |
| 3f | DEVELOP, PROGRESSION, THEME, GROOVE as whole-bar SPL functions (they work on bars or text, not notes) | the bar API | M |

## Phase 4: sound sources (microcode)

| Step | What | Needs | Size |
|---|---|---|---|
| 4a | Drum voices (Drums.cpp) as oscillator programs: kick, snare, toms, hats, clap, metals; forkable kits | today's ops | M |
| 4b | VA and FM shapes of OscLib as programs | BVCO, phase ops | M |
| 4c | A table/sample read op (TREAD): wavetables played, not printed; SAMPLE-based kinds | 1 op, memory rules | M-L |
| 4d | LFO and lane shapes as programs, with a USER LFO slot in the voice's modulation | engine routing | M |

Stay native for now: the physical models (bowed, wind, modal), FOF, VOSIM and the glottis. They need per-sample
feedback at scale. Revisit after 1d and 1f.

## Phase 5: musical logic (SPL)

| Step | What | Needs | Size |
|---|---|---|---|
| 5a | The theory library: chord spelling and voicing once, in SPL, used by the screen and the engine's copy dropped where it can be | the library | S-M |
| 5b | The band's tables as SPL data: KIT_RULES, FAMILY_SOUNDS, the lyric seeds, ranges | none | S |
| 5c | Genre rules as code (the generator's hooks: section, variation, per-bar transform). The genre editor is doing this now | hooks | M |
| 5d | SPL speed: closure compilation, a raised step limit (spec 54 step 8). *Done 2026-12-12: spec 53.1* | compiler | L |
| 5d2 | One SPL compiler, two back ends: control code to synchronous JS; an `effect`, `voice` or `mangle` block's numeric code to audio or note microcode (state, delay lines, the filter and rack blocks as functions, loops unrolled). The mangle and FORMULA lowerings fold into it. Microcode may in turn be compiled to wasm per program in the browser. *In part 2026-12-12: spec 74, the `effect` block to audio microcode (one SAMPLE region, 16 knobs, lines, states, IF, REPEAT unrolled, DEFs inlined); `voice`, and folding the mangle and FORMULA lowerings in, left* | 5d, phase 1 ops | L |
| 5e | The composer (ui/stellate.js: composer, progsOf, produceSong, fxPackSong) in SPL, behind 5d, replacing the JS | 5d | XL |
| 5f | Arpeggiator and groove engines as SPL | 3e | M |

## Phase 6: picture and stage (SPL)

| Step | What | Size |
|---|---|---|
| 6a | Video scenes, channel setups and looks as SPL commands (MO.encode lists already) | M |
| 6b | MOTION paths and keyframes, the 3D library's generators, as SPL | M |
| 6c | The demo songs' video written in their SPL (KARAOKE, CHANNEL 88 already partly) | S |

## Phase 7: the screen's own scripts

| Step | What | Size |
|---|---|---|
| 7a | The console's aliases as SPL `def`s, a user's own beside them | S |
| 7b | Courses and lessons: more of them, authored in SPL | ongoing |
| 7c | Macros: a recorded run of commands saved as SPL | M |

## Order

1. Now: 1a, 1b, 2a, 3a (running).
2. Next: 2b, 3b-3d, 4a, 5a, 5b, 1c.
3. Then the new ops in one batch: 1d, 1e, 1f, 4c, 3e; 1h alongside (running).
3b. Then the frame ops: 1i (FFT), then 1j (convolution), which reuses 1i's FFT.
3c. Engine, now: per-track delay compensation (the FFT ops' frame latency, the CONVOLVER, any insert that reports latency). 1r beside it. *Done 2026-12-12: spec 62; a USER program's latency waits on `Prog::latency` (Insert.cpp `microLatency`)*
3d. Then 1k (per-sample regions) once 1h/1i/1j are merged; 1m beside it; 1l with 5d2; 1n; 1o last. *1k and 1m done 2026-12-12: spec 72; 1o done, specs 73 and 75; 1q done, spec 75*
4. Then what they unlock: the filter library, the drives, the wavetable kinds, ARP, 4d, 6a-6b.
5. Last, behind SPL's speed: 5d, then 5d2 (SPL as the one language for sound and logic), then 5e.

Each step merges on its own with its targeted tests. The gate runs once a phase, when asked.

## What the player sees at the end

Every factory thing has OPEN AS DESIGN or OPEN AS SPL. A fork is yours, named and saved, shared as a script. The
cost of a design is shown in cycles beside the native's. The manual says which are still native, and why.
