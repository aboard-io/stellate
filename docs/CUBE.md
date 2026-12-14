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

---

# Part two: everything as cubes (a design, 2026-12-14; none of it built)

Part one made the cube the one oscillator. This part asks how far the idea goes: sound, mixing, theory,
composition, genres, effects, and at the end a whole song.

## The general cube

A cube is four things.

- **Corners.** Like things on a lattice, up to 4 x 4 x 4. In part one they are waves and generators.
- **A point.** X, Y, Z, each 0..127.
- **A read rule.** What "between two corners" means for this kind of thing.
- **Movers.** Whatever moves the point: a hand, a route, a lane, an envelope, an LFO, a chip register, a path.

The point and the movers are the same for every cube. The corners and the read rule are what differ. As a
function: a cube is a map from the unit cube into some space of values V, fixed by its values at the corners and
a rule for filling in between.

### Three read rules

| Rule | Between two corners | Right for | Needs |
|---|---|---|---|
| MIX | a weighted sum (trilinear) | waves, gains, settings, curves | V is a vector space, in the right units |
| STEP | the nearest corner | chords, scales, kits, directions | nothing: any set |
| CHANCE | one corner or the other, by the weights as odds | patterns, note treatments | a seed, so a bar repeats |

A cube may use more than one: a mangle's swing amount mixes, its direction steps, its ratchets fall by chance.
The rule belongs to each value's type, declared once, not to the cube.

### The units decide whether MIX is honest

The test of any cube is: **a small move of the point is a small change to the ear.** That holds only if the
corners are stored in the ear's units, because the ear measures ratios, not differences.

- Frequency mixes in octaves (log), not hertz. Halfway between 200 Hz and 3200 Hz is 800 Hz.
- Level mixes in decibels. Time (attack, decay, delay) mixes in log time.
- Two **unrelated** signals crossfade at equal power (weights as sine and cosine), or the middle dips 3 dB.
  Two **related** ones (two frames of one set, phase aligned) crossfade straight. Wave sets are stored aligned
  for this reason; a mix cube of unrelated sends must use the power law.
- Stereo and quad gains follow the same law: pan is a point, the gains are its sines and cosines.

A cube that fails the test is a menu wearing a costume, and should stay a list.

### Why three axes

Nothing in the arithmetic stops at three: n axes have 2^n corners and the same rule. Three is the number a
person can see, hold and drag, and research on hearing keeps finding about three dimensions in each field:

- **Timbre.** Listeners' similarity judgements of instrument tones fit a space of about three axes: brightness
  (where the spectrum's weight sits), attack (how fast it starts), and how much the spectrum moves over time.
- **Pitch.** A helix: chroma round the circle, height up the axis. Harmony adds the lattice of fifths and thirds.
- **Feeling.** Two or three: energy, valence, tension.

So three is a claim about the listener as much as about the screen.

## The cubes, by field

| Field | Corners hold | X / Y / Z | Rule | Status |
|---|---|---|---|---|
| Wave | cycles, generators | shape / width or colour / far wave | MIX | built |
| LFO | slow shapes | shape / (free) / (free) | MIX | built |
| Setting | snapshots of a sound's settings | by the snapshots | MIX, in ear units | design |
| Kernel | a shaper's curve, a filter's response, an echo's taps, an impulse | by the curves | MIX | design |
| Routing | how much goes to each effect | dry to echo / to reverb / to drive | MIX, equal power | design |
| Mix | gains to speakers or sends | left-right / front-back / depth or height | MIX, equal power | design |
| Harmony | chords, scales | fifths / major thirds / minor thirds | STEP | design |
| Pitch | scale degrees in register | degree / octave / alteration | STEP | design |
| Rhythm | patterns of a bar | density / syncopation / swing | CHANCE | design |
| Mangle | note treatments | rhythm changed / pitch changed / looseness | all three | design |
| Form | states of the whole band | energy / density / brightness | drives other points | design |
| Genre | bundles: a point in each cube above | by the eight genres chosen | drives other points | design |

Notes on the ones that need them.

**Harmony.** Music theory already has this lattice, the Tonnetz: one axis of fifths, one of major thirds, one of
minor thirds. A triad is a small triangle on it; the smoothest chord changes are flips of that triangle across
an edge (C major to A minor, to E minor, to C minor). Good voice leading is a short move. A scale cube is its
cousin: root by fifths, mode by brightness (Lydian down to Locrian, each a fifth darker), density (five notes
to twelve).

**Rhythm.** A bar is sixteen odds, one a step. Corners are patterns; between them each step sounds with the
blended odds, drawn from dice seeded by bar and step so the bar repeats. Density (how many hits), syncopation
(how many fall off the strong beats) and swing are the axes drummers already talk in.

**Mix.** In stereo today: pan, depth (how much reverb), width. Quad and height need output buses first.

**Effects.** A settings cube of one effect costs nothing to move. A routing cube between effects runs each one
it touches. Order is not in a cube: drive into reverb is not reverb into drive, so a routing cube is parallel
sends and a chain's order stays a list. Unlike effects do not blend; corners should be relatives.

**Mangles.** The origin is the notes as written, so a mangle cube at rest does nothing.

**Genre.** A genre is not a corner of one cube. It is a point in each of the others at once: a tempo, a place
in the rhythm cube, a region of harmony, a set of sounds, a mix. A genre cube has eight genres at its corners
and its read yields those points. Numbers (tempo, swing, density, levels) mix; discrete things (which scale,
which kit) step. The catalog has more than eight, so either choose eight, or scatter all of them in three axes
and read the nearest few.

### Cubes that hold points

The genre and form cubes show the one new idea: **a cube whose corners hold points of other cubes.** Reading it
gives a place in each child. This is the meta cube one level up, and it is what makes a hierarchy: one point
at the top, moved by one path, sets every point below.

## Paths

A path is a point moving in time: places (X, Y, Z), a time for each, a curve between, a loop and a release
point. AUTOMORPH is already a path with straight legs on one wave cube. Lifted out, a path is the one modulator
every cube takes, drawn in the cube and dragged by its places. Kinds of mover that give a point, not a number:

- a **path** (a 3-D MSEG);
- an **orbit** (three LFOs locked in phase: a circle, a lissajous figure, a spiral);
- a **walk** (smooth random in three);
- a **stick** (a hand, a pad, a controller).

## Can a song be a series of cubes?

**Yes, with one honest remainder.** The exact statement:

> A song is a small tree of cubes, and one path for each cube that is not driven from above.
> The cubes are the style. The paths are the piece.

### One shape at three speeds

Start from what an oscillator does. It reads a frame of a wave cube round and round: a point in the cube, and a
phase going round a circle. So a sounding note is already *a cube and a circle*.

The same shape appears twice more, slower.

| Speed | The circle | The cube read | What it makes |
|---|---|---|---|
| 20 Hz to 20 kHz | one cycle of the wave | wave cube | a tone |
| 0.5 to 20 Hz | one bar, one beat | rhythm, pitch and mangle cubes; LFO cube | notes, a groove |
| 0.002 to 0.1 Hz | one section, one song | form, harmony, genre, mix cubes | a piece |

Pitch and rhythm are one continuum: slow a tone below about 20 Hz and it becomes a pulse; speed a rhythm up
and it becomes a pitch with the rhythm as its timbre. A polyrhythm of 3 against 2 is a fifth; 5 against 4 a
major third. So it is no accident that one object serves at every speed. A song in cubes is the same machine
three times, each turning about a thousand times slower than the one beneath it.

### What a note is

A note needs a when and a what.

- **When:** the rhythm cube, read by CHANCE at each step of the bar.
- **What:** the pitch cube, read by STEP at that instant, inside the chord the harmony cube gives.

So **a melody is a path through the pitch cube, sampled by the rhythm cube.** This is how theory already speaks
of melody: contour (the path's shape), register (its height), tension (how far from the chord).

And composition's oldest tools are plain geometry on that path:

| Musical term | On the path |
|---|---|
| transposition | slide it |
| inversion | mirror it |
| retrograde | run it backwards |
| augmentation, diminution | stretch or squeeze its time |
| sequence | the same path, slid a step, again |
| variation | the same path through a moved cube |

A motif is a short path. Development is moving it. That table is the strongest reason to believe the model: it
was not designed to fit, it falls out.

### The song

    form path  ──►  FORM cube ──►  points for every part
                                     │
        ┌────────────┬───────────────┼───────────────┬───────────┐
     HARMONY      RHYTHM (per part)  PITCH (per part)  SOUND       MIX
     (STEP)       (CHANCE)           (STEP)            (MIX)       (MIX)
        │            │                  │                │           │
        └── chord ──►└──── when ───────►└── what ──► the chip ──► speakers
                         motif paths ───┘

- The **form path** is the arrangement: intro, verse, chorus are places in the form cube, and the song is the
  walk between them. A build is a slow leg; a drop is a jump.
- Each **part** (bass, lead, drums) has its motif paths and its own points, offset from the form's.
- **Sections** can also be cubes of their own, joined where they share a face: a verse cube and a chorus cube
  glued along the states they have in common. A transition is crossing the shared face. The song is then a
  path through a small complex of cubes, which is the literal reading of "a series of cubes".

### How much it holds

A song stored this way is small: about ten cubes of eight corners, and paths of a few dozen places. That is
the point, and also the limit. Each cube spans a three-dimensional sheet inside a much larger space; the song
must lie on or near those sheets. For the slow layers that is true of most music: energy, density, brightness
and harmony region move smoothly and together. For the fast layer it is true of timbre.

### The remainder

Three things do not fit, and should not be forced.

- **A particular melody's notes.** The path gives contour and the cube gives the notes available, which is
  enough to write and vary a tune, but a given famous tune is information, and it lives in the path's places,
  not in any cube. Paths carry the piece; this is by design.
- **Words.** A lyric has no between.
- **Recorded sound.** A sample can sit at a corner, but its inside is not a cube.

So the claim is not that cubes replace notes. It is that everything *around* the notes (which notes are
possible, when they may fall, how they sound, where they sit, how the whole thing rises and falls) is a few
cubes, and the notes themselves become short paths, which are easier to write, vary and move than a piano roll.

### What must be true for it to work

1. **Determinism.** CHANCE draws from dice seeded by song, part, bar and step. The same song plays the same.
2. **Ear units.** Every mixed value is stored in octaves, decibels or log time.
3. **One clock.** Paths, rhythm and the chip's tick count from the same bar.
4. **An escape.** Any note a path produces can be pinned by hand, and a part can be plain notes with no cube.
5. **The test.** For every cube shipped: a small move, a small change. Measured, not assumed.

## The chip, expanded

The chip can carry all of this, and it mostly means making general what it already has. Today it has a tick
clock, macros (a table stepped a tick), wave RAM, an LFSR for noise, and since part one a cube register and a
stepped read. A cube unit for the chip:

| Part | What it is | Grows from |
|---|---|---|
| Cube RAM | slots of up to 64 corners; each slot typed (wave, gains, settings, chord, pattern, points) | wave RAM, song tables |
| Point registers | X, Y, Z for each slot | the CUBE macro (X only today) |
| Rule register | MIX, STEP or CHANCE for each slot | the MIXED / STEPPED setting |
| Law register | straight or equal power; log or linear | new |
| Path RAM | places and times, a loop and a release point, stepped by the tick | the macros, AUTOMORPH |
| Dice | an LFSR seeded from bar and step | the noise LFSR |
| Cascade | a slot's read written to other slots' point registers | new: this is cubes that hold points |
| Clocks | three dividers of one clock: cycle, tick, bar | the tick; the period register |

With those eight parts the chip is a small cube computer: a song is a few slots of cube RAM, a few paths, and
the wiring between them. SPL then talks to the chip in cube terms (write a corner, set a point, start a path),
which keeps the work in scripts and data, not in new screen code.

What it costs: MIX between unlike generators or effects runs both; CHANCE and STEP are nearly free; a cascade
is a handful of multiplies a tick. The slow cubes are cheap. Only the wave cube runs at audio rate.

## Order of work for part two

1. **The path**, with PATH X, Y, Z as sources. Every cube needs it; AUTOMORPH becomes one.
2. **Y and Z registers and the rule register** in the chip, so a path can drive any slot.
3. **The harmony cube** on CHORDS (STEP). First cube outside sound; the lattice is given by theory.
4. **The rhythm cube** on NOTES (CHANCE, seeded), then the pitch cube and motif paths.
5. **The setting cube**, for sounds, effects and mangles at once.
6. **The form cube and cascade**, then the genre cube from the catalog.
7. **A proof:** the demo song rebuilt as cubes and paths, played beside the original.
8. **The mix cube**, after output buses.

Step 7 is the real answer to "can a song be a series of cubes": until a known song survives the trip, the
argument above is an argument.
