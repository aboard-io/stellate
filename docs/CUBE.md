# One oscillator: the cube

An evaluation, 2026-12-14. The question: can the wave cube take the place of the other oscillators, so there is one
oscillator to make better, every shape can move, and the LFOs and the vector synth use the same thing?

Short answer: yes for everything that is a single cycle, which is most of what the oscillator kinds are. No for noise
and for the kinds that are processes (a plucked string, a sample, a singer). It needs three engine changes first, or
the cube is a worse saw than the one we have.

## What there is now

- **The cube** (`WaveSet`, `src/stellate88/Tables.h`): a lattice of up to 4x4x4 frames of 256 points (ROM and drawn
  sets) or 8x8x8 frames of 1024 or 2048 points (card and song cubes). Each frame has 8 band-limited copies. A read
  mixes up to 8 corners (16 while the point moves). X, Y and Z are modulation destinations; AUTOMORPH walks a path of
  up to 8 legs; MORPH ENV puts an envelope on an axis.
- **TABLE already does what OSC does inside an algorithm**: phase modulation, feedback, hard sync, ring, unison, BEND.
  It goes through the same `opWave`.
- **Nineteen kinds** an operator can be. Factory presets use seven OSC waves (SAW 45, PULSE 31, TRIANGLE 11, SINE 10,
  WHITE NOISE 8, two combined waves once each), no library wave at all, and TABLE 63 times.

## What can be a cube

| Now | As a cube | Note |
|---|---|---|
| OSC SINE, TRIANGLE, SAW | frames | |
| OSC PULSE and its width | one axis | exact as SAW read twice, half a width apart: no row of frames needed |
| OSC combined waves (TRI&SAW…) | frames, width an axis | they alias on purpose: need the raw read below |
| OSC library waves 13..26 | already rows of frames with SHAPE | this is a cube in all but name |
| OSC ADDITIVE, the ADD kind held still | a frame from 16 partials | `table.harmonics` does this today |
| OSC SUPERSAW | the SAW frame with unison 7 | TABLE has unison; the spread curve must match |
| PD and its DCW | shape by DCW, a face of a cube | a PD wave at one DCW is one cycle |
| VECTOR | a 2x2 face, the stick is X and Y | needs corners detuned apart; SEQUENCE is a tempo path |
| CHIP PULSE, TRI, WAVE (wave RAM, 8 x 32 steps) | 8 frames, the DUTY macro steps the point | needs the raw read |
| TABLE | itself | |

## What cannot

- **Noise** (twelve waves): not a cycle. It stays, as its own small kind.
- **FM's operator** with the oversampled feedback, and **PLUCK, SAMPLE, VOICE, DRUM, PHYS, SPECTRA, SPLICE, SHAPER,
  FORMANT, CHAOS, FM6, FM4**: these are processes or instruments, not shapes.

So the kinds that make a cycle go from six (OSC, TABLE, PD, VECTOR, ADD, chip voices) to one, plus NOISE.

## What has to change in the engine first

1. **Cost.** TABLE takes 3 slots of the pool and up to 16 frame reads a sample; OSC takes 1 slot and one BLEP. A point
   that sits on a frame and does not move must cost one read and one slot, or every plain saw bass costs three times
   what it does now. The price of an operator becomes what it is doing, not its kind.
2. **Fidelity.** ROM and drawn frames are 256 points, 128 harmonics; a song's own tables are 8-bit. A saw at 55 Hz has
   400 harmonics under 22 kHz: from a 256-point frame it is dull above 7 kHz. The basic shapes need 2048-point frames
   (the song cubes already have them). The honest test is a null test against today's BLEP saw and pulse.
3. **A raw read.** The chip's wave RAM and the combined waves are their steps and their aliasing. A cube needs a flag:
   no interpolation between points, no band-limited copy, a hard step between frames.

Then two smaller ones:

4. **VECTOR** reads four frames at fixed fractions and ignores the lattice. It should read the corners of a face and
   take AUTOMORPH for its stick, or become a mode of the cube (CORNERS APART: each corner its own detuned voice).
5. **Old songs.** `op.wave` numbers are frozen in files. Keep reading them; map them at load to a cube and a point.
   Driver WAVE rows and chip voices name OSC waves by number and must map the same way.

## The LFO cube

Good idea, and the cheap one. An LFO is worked out once a control block by a switch over 13 closed forms; there is no
band-limiting to worry about. Give `lfoValue` a table read and:

- the eleven periodic shapes are frames of one ROM set, LFO SHAPES;
- DRAWN (16 or 32 steps, with GLIDE) is a frame with the raw read, GLIDE the interpolation;
- a new value, SHAPE, moves between frames, and is itself a destination, so one LFO can bend another's shape;
- S&H and SMOOTH RANDOM stay generators: they are not cycles.

Presets use four LFO shapes (SINE 495, SMOOTH RANDOM 342, TRIANGLE 27, S&H 2), so nothing old breaks. Every LFO
picture on screen already comes from one function, `D.lfoArt`, so the chips, menus and MOD draw the morph for free.

## What it buys

- One card, one picker, one picture for every pitched source. PW, DCW, SHAPE, the vector stick and the chip's duty
  are the same control: the point in the cube.
- Every shape can move, by the three things that already move the cube: a route, AUTOMORPH, MORPH ENV.
- Work on the cube (better interpolation, more ways to fill it, resample to cube) improves every sound.
- The screen loses the OSC wave menu of 39, the PD card, the VECTOR card and CHIP's WAVE RAM panel as separate things.

## What it risks

- Old songs sounding different. This is the one that matters: a null test per wave before anything is retired.
- CPU, if the one-read path is not there first. The budget tests exist for this.
- ROM size: `ui/tables.wav` is 18.6 MB already; 2048-point basics add little (a few frames).

## Order of work

- **A. On screen only (no engine change).** One kind, OSC, whose WAVE picker lists the basic shapes and then the cubes.
  Picking a basic shape stores an OSC as now; picking a cube stores a TABLE as now. Width, SHAPE and X are one slider
  in one place. PD, VECTOR and CHIP stay as they are. Nothing sounds different; the person sees one oscillator.
- **B. The engine.** The one-read path and price; 2048-point basics; the raw read; the LFO's table read and SHAPE.
  Null tests against BLEP. VECTOR on the lattice.
- **C. Retire.** Map OSC waves, PD, VECTOR and chip waves to cubes at load; remove their cards; NOISE its own kind.

A is days of JavaScript and SPL. B is C++ and wants the CPU-time tests on a quiet machine. C should wait until B has
passed its null tests on the factory songs.

## What is built (2026-12-14)

- **Generated sets.** BASICS (sine, triangle, saw, pulse), COMBINED (the four AND-ed waves) and PD (eight shapes) are
  wave sets whose frames the engine works out, so they are exact at any pitch. X is the shape; Y is the pulse's width or
  the DCW. `tests/cube.test.mjs` plays each against the old oscillator: the difference is zero, sample for sample.
- **Lowering.** A cube standing still on one shape is played by the plain oscillator on the fast lanes, one slot.
  Moving (MORPH on, or a route to TABLE X) it mixes two shapes and costs two.
- **One oscillator on SOUND.** OSC in the kinds makes a TABLE on BASICS. Its menu lists the shapes of the three
  generated sets, then the wave sets. Two bars: SHAPE and WIDTH (or DCW). TABLE and PD are no longer kinds; NOISE is one.
  A sound's plain OSC and PD operators become cube shapes when it loads (`M.cubeOps`), except those a chip voice or a
  driver's WAVE or PULSE table drives.
- **The LFO cube.** LFO shape CUBE reads a set's frames; LFO SHAPES holds the nine periodic shapes. `LFO 1..4 SHAPE`
  are destinations, so one LFO can turn another's shape. MOD shows the set, SHAPE and the picture.

Not built: VECTOR on the lattice; chip waves through the cube; the chip and driver table engines as one; NOISE as its
own type in the engine (it is an OSC on a noise wave); the library waves and OSC ADDITIVE still play in kept sounds
but are in no menu; the closed-form LFO shapes are still there beside CUBE; a song's own set as an LFO's set draws as
the first ROM set; the native build and ctest were not run (wasm only).

## Meta cubes

A meta cube has a generator at a corner, not a stored wave, and mixes it with the waves at its other corners. The
first is NOISE, a cube of [2, 4, 4]: X is noise on the left and a wave on the right, both between; Y is the noise's
colour (brown, pink, white, violet, and between); Z is the wave at the far end (sine, triangle, saw, pulse, and
between). The NOISE kind on SOUND makes it, with MIX, WAVE and COLOUR bars. Standing on a wave it is that plain
oscillator, sample for sample. Not yet: any wave set as the far end; a pluck or a formant as a generator.

## The chip and the cube (2026-12-14)

- **A cube register.** The chip has a sixth macro, CUBE: a place on X (0..127), set a tick, for every cube oscillator
  of the sound. It moves the point, so it works on any cube: stored frames, generated shapes (sine to pulse), a meta
  cube (noise, then a wave, by turns). A register has no glide: it jumps.
- **A stepped read.** The chip's CUBE setting, MIXED or STEPPED. Stepped plays the nearest frame, never two mixed.
  On a generated set it steps X (the shape); Y stays a setting (a width, a DCW). On NOISE it steps all three.
- **Wave RAM as a set.** An oscillator on CHIP RAM reads the sound's own chip waves as frames along X, each of its
  32 steps held. It is in the shape menu when the sound has a chip.

Not built: Y and Z registers; capturing a generator's output into RAM; a chip voice (the period register, the
console mixer) playing a cube; the wave RAM's frames are band-limited and levelled as any set's are, not raw.

## Vectors: a place in the cube as data (a design, not built)

A cube holds waves today: a place in it yields one cycle. The same lattice can hold anything a place should yield.

- **A mix cube.** Each corner holds a set of gains (four or eight speakers, or sends). A place yields the gains
  between its corners. X, Y and Z are then left-right, front-back and height: quad or 3-D panning is a point moved
  in a cube, and every route, lane, MORPH envelope, chip register and LFO that moves a cube point moves a sound in
  the room. The engine has two outputs now, so this needs output buses first.
- **A setting cube.** Each corner holds a snapshot of a sound's settings (cutoff, drive, levels). A place morphs
  between eight snapshots. This is VECTOR synthesis generalised, and it needs no new outputs.
- **A 3-D MSEG.** A path through the lattice: points with X, Y, Z and a time, a curve between them, a loop and a
  release point. AUTOMORPH is already this with straight legs on one cube; lifted out it becomes a modulator with
  three outputs (PATH X, PATH Y, PATH Z) that any three destinations can take, and one picture: the path drawn in
  the cube, dragged by its points.
- **3-D modulators.** A source that gives a vector, not a number: the PATH above, an orbit (three LFOs locked in
  phase: circle, lissajous, spiral), a walk (smooth random in three), a joystick or pad. One route takes all three
  axes to a cube point at once.
