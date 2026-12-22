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
- **The cube on the card.** On SOUND each oscillator draws its cube beside its envelope, in its own colour
  (A blue, B green, C orange, D purple): the lattice ticked along the edges, the point where it reads now with a
  trail, and through the point the wave it plays there, running. The engine reports every operator's place.
- **The LFO cube.** LFO shape CUBE reads a set's frames; LFO SHAPES holds the nine periodic shapes. `LFO 1..4 SHAPE`
  are destinations, so one LFO can turn another's shape. MOD shows the set, SHAPE and the picture.

What is not built is listed once, at the end of this document ("What is not built").

## Meta cubes

A meta cube has a generator at a corner, not a stored wave, and mixes it with the waves at its other corners. The
first is NOISE, a cube of [2, 4, 4]: X is noise on the left and a wave on the right, both between; Y is the noise's
colour (brown, pink, white, violet, and between); Z is the wave at the far end (sine, triangle, saw, pulse, and
between). The NOISE kind on SOUND makes it, with MIX, WAVE and COLOUR bars. Standing on a wave it is that plain
oscillator, sample for sample.

## The chip and the cube (2026-12-14)

- **A cube register.** The chip has a sixth macro, CUBE: a place on X (0..127), set a tick, for every cube oscillator
  of the sound. It moves the point, so it works on any cube: stored frames, generated shapes (sine to pulse), a meta
  cube (noise, then a wave, by turns). A register has no glide: it jumps.
- **A stepped read.** The chip's CUBE setting, MIXED or STEPPED. Stepped plays the nearest frame, never two mixed.
  On a generated set it steps X (the shape); Y stays a setting (a width, a DCW). On NOISE it steps all three.
- **Wave RAM as a set.** An oscillator on CHIP RAM reads the sound's own chip waves as frames along X, each of its
  32 steps held. It is in the shape menu when the sound has a chip.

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

## Kernel cubes

A kernel is the shape an effect is made of. A kernel cube stores that shape at each corner as a curve, the same
256 points a wave frame has, and reads it with MIX. It is the closest relative of the wave cube, and the idea
that carries furthest into effects.

| Effect | Its kernel, as a curve | Corners might be |
|---|---|---|
| Shaper, drive | output against input | soft, hard, fold, crush |
| Filter, EQ | gain against frequency (log) | low-pass, band, comb, vowel |
| Echo | tap level against time (log) | single, dotted, swarm, reverse |
| Reverb | energy against time, and tone against time | room, plate, hall, shimmer |
| Vocoder | four curves against frequency: see below | by voice |

**The vocoder, worked.** Run sixteen bands always. Its character is four curves across the spectrum, each stored
as a frame and sampled at the band centres:

- *layout*: where each band sits and how wide;
- *mapping*: which band of the voice drives which band of the carrier (a shift of it is the formant shift);
- *emphasis*: each band's gain;
- *response*: each band's attack and release.

Eight bands is sixteen with each neighbouring pair tied to its shared level. So the number of bands is a
continuous axis: each band's level is a mix of its own and its pair's, and between 8 and 16 the pairs come
apart with no click and no rebuild. A fifth curve, *motion*, gives each band a phase and a depth on one shared
LFO: flat is tremolo, a ramp is a wave climbing the spectrum, a zigzag sets odd bands against even. One LFO and
one curve stand in for sixteen routes. A cube for it: X the bands (8 to 16), Y the mapping (formant down to up),
Z the motion (still to alternating). And the sixteen levels are a source too: the voice's spectrum as a vector,
which a small projection turns into a point that can move any other cube.

**Each setting says how it is read.** An effects cube is mostly MIX, with exceptions, and the setting declares
which:

| Setting | Mixed naively | Declared as |
|---|---|---|
| delay time | the pitch slides, as tape does | STEP, or two taps crossfaded |
| a synced division | lands off the grid | STEP |
| feedback | 0.90 to 0.99 is a leap | decay time, in log time |
| reverb size | zipper, pitch artefacts | two reverbs crossfaded, or STEP |
| cutoff, a band's centre | bunches at the top | octaves |
| drive, wet level | fine | decibels; wet against dry at equal power |
| a compressor's ratio | fine | its slope |

Effects are slow cubes. In a song they sit beside the mix cube and take their points from the form path: a
build is one leg that opens a filter, lengthens a reverb and raises an echo's feedback together.

(Built so far: every effect's SETTING cube, its three settings a point with these read rules, and its path its
automation. No kernel is stored as a curve yet: see "What is built: effects as cubes, and FORM's play position".)

## Cubes in SPL

SPL has what this needs already (maps, lists, functions, `use`, bars written as strings), so cubes are a
library, `use "cube"`, and no new syntax. Five ideas carry it.

1. **A cube is a map** made by one call. Its kind says what the corners hold and how they are read.
2. **Corners come from a function of the axes**, so nobody writes out 64.
3. **Places have names**, so a path reads as an arrangement.
4. **A path is a list**, and a motif's transformations are functions on it.
5. **Wiring is one verb:** something drives a cube's point.

```spl
use "cube"

# a wave cube: X from sine to saw, Y folds it, Z adds noise
def growl_corner(x, y, z)
  return noise(z * 0.3) + fold(blend(sine, saw, x), y * 4)
end
let growl = cube("wave", [4, 4, 2], growl_corner)

# a rhythm cube: corners are bars, written as grooves already are
let hats = cube("rhythm", [2, 2, 1], {
  "0 0": "x...x...x...x...",  "1 0": "x.x.x.x.x.x.x.x.",
  "0 1": "..x...x...x...x.",  "1 1": "x.xxx.x.x.xxx.x."
})

# a harmony cube has no corners to write: theory gives the lattice
let keys = cube("harmony", {root: "D", mode: "dorian"})

# names, then an arrangement: a place, and the bars taken to reach the next
mark(form, "intro", [10, 20, 30])
mark(form, "verse", [60, 50, 40])
mark(form, "chorus", [120, 110, 90])
drive(form, path(["intro", 4, "verse", 8, "chorus", 8]))

# a motif is a short path; development is geometry
let hook = path([[0, 3, 0], 1, [2, 3, 0], 1, [4, 3, 10], 2])
play(lead, [hook, slide(mirror(hook), 2), hook, stretch(reverse(hook), 2)])

# movers and wiring
drive(growl, orbit({shape: "circle", bars: 2}))
drive(hats, walk({speed: 0.2, seed: 7}))
drive(growl.x, chip.cube)
cascade(form, {hats: "same", growl: "same"})

# asking
say read(hats, [64, 0, 0])
say near(form)
```

| Word | Does |
|---|---|
| `cube(kind, dims, corners)` | makes one; corners from a function, a map of places, or nothing where the kind gives them |
| `mark(c, name, place)` | names a place |
| `path(list)` | places (or names) and the bars between; `loop`, `release` as options |
| `slide`, `mirror`, `reverse`, `stretch` | a path moved: transpose, invert, retrograde, augment |
| `orbit`, `walk` | movers that give a point: three locked LFOs; smooth random in three |
| `drive(target, mover)` | a cube, or one axis of one, follows a mover |
| `cascade(parent, children)` | the parent's read sets the children's points |
| `read(c, place)`, `near(c)` | what a place yields; the named place nearest the point |
| `curve(fn)`, `curve("0 .2 .8 1")` | a kernel's frame from a function or from breakpoints |

The library guarantees three things: the same song gives the same result (CHANCE is seeded from song, part, bar
and step); one statement is one undo; an error names the corner ("corner 1 0 1: a rhythm needs 16 steps").

Buildable on the engine as it stands: `cube("wave", ...)` writing a song's own set, `mark`, a `path` as
AUTOMORPH's legs, and `drive(x, chip.cube)`. The other kinds, `cascade`, `orbit` and `walk` wait for the engine
work below. (SPL functions are written with `def`; whether one can be passed by name was not checked.)

## RIVER in cubes and paths

The demo song, read from its definition (ui/model.js, `demo()`): D dorian, 104 BPM, swing 56 %, sixteen bars,
eight parts. Nothing here is built; it is the proof of step 7 on paper.

**What RIVER is.** It builds once and never falls back.

| Bars | Sounding | Parts |
|---|---|---|
| 1 to 2 | PERC, TEXTURE | 2 |
| 3 to 4 | + DRUMS | 3 |
| 5 to 8 | + BASS, PAD (TEXTURE stops) | 4 |
| 9 to 12 | + KEYS, SINGER | 6 |
| 13 to 16 | + LEAD; a drum fill in bar 16 | 7 |

**The form cube and its path.** X is density (parts sounding), Y brightness (how high and open), Z depth (how
much hall and echo). Five places: DRIP, PULSE, GROOVE, SONG, PEAK. The path is the one above: five places, legs
of 2, 2, 4, 4 and 4 bars, always toward more. It starts deep and thin (a kalimba in echo) and ends full and
forward. One path, five places: that is the arrangement.

**The harmony cube and its path.** KEYS plays Dm7, B flat maj7, Cmaj7, Am7, then A7 for the last beat. On the
lattice of fifths and thirds:

| Move | On the lattice | Notes that stay |
|---|---|---|
| Dm to B flat | one flip of the triangle | D, F |
| B flat to C | a slide of two fifths | none: the one real step |
| C to Am | one flip | C, E |
| Am to A7 | one flip (C rises to C sharp), a seventh added | A, E |
| A7 to Dm, round again | one fifth down | A |

So the progression is a loop of five places, four bars round, three of its moves the smallest there are. The
A7 is the only note outside dorian in the song, and on the lattice it is plainly what it sounds like: a lean
toward home. STEP reads it; PAD reads the same path at half speed (two chords for the four).

**The rhythm cubes.** DRUMS has three bars already: SPARSE, BEAT, FILL. They are three places along density and
syncopation, and the form path picks among them: SPARSE in the intro scene, BEAT through the body, FILL in bar
16. As a CHANCE cube the bars between them come free: a half-fill in bar 8, a thinner beat under the singer.
PERC is a second cube, and its SEVEN pattern (seven steps against sixteen) is a corner whose circle is a
different length: the cube and circle picture covers polymetre without a special case.

**The pitch cube and the motifs.** Degrees of D dorian across, octaves up, alteration back. Five short paths:

| Part | The path | Places |
|---|---|---|
| LEAD, HOOK | falls D C A G, rests on A; then rises D E F and comes back E D | 10 |
| SINGER | climbs D D F A, steps down G F E, then D C D, and drops to A C | 12 |
| BASS, RIFF | the root low, leaping an octave and back, walking C, A, F, G beneath | 14 |
| TEXTURE, DRIP | wide leaps high up: D A F C, A E D | 7 |
| PAD, SWELL | two held places | 2 |

The hook is a fall answered by an arch: in scale steps, down 1, down 2, down 1, up 1; then up 1, up 1, down 1,
down 1. (An earlier draft of this page called the second half the first mirrored. Checked, it is not: the
mirror would be up 1, up 2, up 1, down 1. Same direction of travel, different tune. `mirror` would not write
it; it is ten places.) The bass is the harmony path's root with one rule (leap the octave on the off-beat) and
a few passing places.

**The sound cubes.** PAD is already one: a wave cube with two LFOs on its X, which is a slow orbit. BASS, KEYS
and LEAD are oscillator cubes standing still, with a filter each. TEXTURE is a sample with a wave under it.
SINGER is the voice cube the VOICE page already draws. As setting cubes, each would have two or three places
the form path moves between (the bass's filter opens from GROOVE to PEAK: it already has a lane doing so).

**The mix cube.** Left and right: KEYS a little left, LEAD a little right, the rest centred. Depth: PAD,
SINGER and KEYS in the hall; TEXTURE and LEAD in the ping-pong echo; DRUMS and BASS dry and forward. Each part
is one fixed place. The form path could move them (the lead stepping forward at bar 13) but RIVER does not.

**Count.**

| | How many | Size |
|---|---|---|
| Form cube and path | 1 | 5 places |
| Harmony cube and path | 1 | 5 places |
| Rhythm cubes | 2 | 3 and 2 corners |
| Pitch cube, motif paths | 1 and 5 | 45 places in all |
| Sound cubes | 6 | one moving |
| Mix cube | 1 | 8 fixed places |
| Effects, as settings | 3 | fixed |

About a dozen cubes and seven paths holding some sixty places.

**The remainder, as predicted.** The words ("listen to the rhythm of the river in the night"); the samples
(the drum hits, the kalimba, the gong); and the motifs' exact places, which are the tune and live in the paths.

**What the exercise shows.** Two things fell out that were not put in: the chord loop is nearly all smallest
moves, and the arrangement is one line. One thing hoped for did not: the hook is not a transformation of itself. And one honest limit: RIVER is sixteen
bars that only rise. A song with a verse it returns to, a key change, or a part that drops out and comes back
changed would test the form cube harder, and is the better second proof.

## Paths are first-class

A cube is a place to be. A path is what you do there. The piece is its paths; they are not a patch over what
cubes cannot do. Where the next section says a cube alone "does not hold", read: this is a path's job.

**What a path is.** A named thing in the song, with a colour, kept in a library beside the cubes:

- places (lattice places, marks by name, or free points), a time to each, a curve for each leg;
- a loop mark, a release mark, and its own clock (length, ratio, RESET or FREE);
- no cube of its own: the same path can be laid through any cube, and through several at once.

**Where paths come from.** Drawn (click places in a cube). Played (hold and move: the gesture is recorded, and
loops on release). Generated (wander, orbit, a Euclid recipe, a walk on the chord lattice). Derived from
another path (mirror, reverse, slide, stretch, delay, quantise to the lattice).

**What paths already are.** An envelope is a path on one axis. AUTOMORPH is a path. A chord progression is a
path on the harmony lattice. A tune is a path through pitch. A scene list is a path through the form cube
whose places are scenes: the list was always a path, now with its journeys defined. A canon is one path laid
twice, late and slid. Automation is a path through a setting cube.

**Paths together.** Rules between parts are relations between paths: follow, mirror, answer, stay apart. A
checker (parallel fifths, a clash) reads two paths, not two cubes.

**What paths need.**

- UX: a PATHS library; drawing and playing in every cube view; the RIBBON view as the path editor; drag a path
  onto a cube to lay it there; see every path through a cube at once, each in its colour, each with its moving
  point.
- SPL: a path is a value. `path(...)`, `mirror`, `reverse`, `slide`, `stretch`, `delay`, `then` (join),
  `along(cube, path)`, `record`, `wander`, and relations (`follow`, `answer`). A song reads as paths laid
  through cubes.
- Strategy: build the cube and the path together, never a cube without a way to move through it.
- LO-RES: a cube, a point, a path. Touch plays the point; a held gesture is a path.

## Where it stops working

Harder cases, worked before anything is built. Numbers are from `node tools/cube_limits.mjs`, which anyone can
run. Each case ends in a verdict: **holds**, **holds with a change**, or **does not hold**.

### 1. Euclidean rhythms: CHANCE is the wrong rule for patterns

A Euclidean bar spreads k hits as evenly as n steps allow. Take two as corners and read halfway by CHANCE:

| Corners (16 steps) | Mean hits | Exactly the middle count | As even as a Euclidean bar | Next bar differs by |
|---|---|---|---|---|
| 3 hits and 5 | 3.98 (want 4) | 31 % | 4.7 % | 3.0 steps |
| 4 and 8 | 6.00 | 38 % | 12.4 % | 2.0 steps |
| 5 and 7 | 6.01 | 31 % | 6.0 % | 3.0 steps |

Three failures, all plain. The density is right only on average. The evenness, which is the whole idea of the
pattern, survives one time in twenty. And every bar is different from the last by a few steps, so there is no
groove: a groove is the same bar again.

Nor can a threshold sweep fix it for Euclid: the bar of k hits sits inside the bar of k + 1 in only 2 of 14
cases, so the patterns are not a ladder you climb.

What does work, and both are already in the design:

- **A generator at the corner.** Euclid is a recipe with three numbers: hits, steps, turn. Put the recipe at the
  corner (a meta cube), move the numbers, STEP the whole ones. Between 3 hits and 5 is 4 hits, exactly.
- **A rank read.** Give each step of the bar a rank; density d plays the d lowest. Ranked by metric weight
  (downbeat, half, quarters, eighths) it is maximally even at 12 of 16 densities, each density contains the one
  below, and it is the same every bar. Corners hold rankings; between two, the ranks mix.

CHANCE keeps one honest job: ornament. Ghost notes and ratchets on top of a fixed bar, with the dice **held for
a phrase**, not thrown each bar.

**Verdict: does not hold as designed. The rhythm cube changes from CHANCE to RANK, with generators at corners.**

### 2. A key change: the axes are circles, and the key is not a place

Two findings.

**The lattice wraps.** Pitch classes do not sit on a segment. Major thirds come round after three, minor thirds
after four, and three by four is the twelve roots, each once; with major and minor, all 24 triads. So the
harmony cube is exactly [3, 4, 2], and two of its axes are circles. A cube with ends cannot hold a circle of
fifths: it runs off the edge after a few chords. (The fifth is not a third axis: it is one step along each of
the other two.)

**A key is a frame, not a point.** A chord is a place on the lattice. A key is where you stand to name it:
which place is home and which seven are the scale. A modulation moves the frame and leaves the places alone,
which is why a pivot chord works: one place, two names. So:

- the progression is a path written relative to home (i, VI, VII, v);
- a key change is a move of the frame: to the fifth above, one step; to the relative, none (the same seven
  notes, a new home); to the parallel minor, a flip of the mode;
- every motif path, written in scale degrees, follows without being touched.

A cube has no frame today. It needs an **origin** (and for a scale, an orientation) that a path can move.

**Verdict: holds with two changes. An axis may be declared a circle (WRAP), and a cube has a movable origin.**

There is no "halfway through a key change" to mix: it is STEP, softened in practice by a stretch where the path
keeps to places both keys share.

### 3. Parts of different lengths

The cube and circle picture holds for one part: its circle is as long as it likes. Trouble starts between parts.

| Lengths, in steps | Line up again after |
|---|---|
| 16 and 7 | 7 bars |
| 16 and 12 | 3 bars |
| 16 and 15 | 15 bars |
| 16, 7 and 5 | 35 bars |
| 16, 12, 10 and 7 | 105 bars |

- **No common bar.** "Seeded by bar and step" has no meaning when parts disagree about the bar. Each part
  counts its own cycles and seeds from them.
- **Section changes cut cycles.** When the form path arrives at the chorus, a seven-step part is mid-cycle. It
  must be told: start again, or carry on. That is a setting per part (RESET or FREE), not something a cube
  decides.
- **Phasing.** Two parts playing one pattern at slightly different speeds (drift, not a different length) needs
  a clock ratio that is any number, not a divider.

**Verdict: holds with a change. Every part has its own clock: a length, a ratio, and RESET or FREE at a
section.** The chip design's "three dividers of one clock" was too tidy.

### 4. An arrangement that does not just rise

RIVER switches parts on in order, which any line through a cube can do. A real arrangement drops the bass for
the breakdown and brings it back, mutes drums under the second verse, and so on: a table of parts against
sections with no pattern. Can one point in a cube produce any such table? One part, a random on/off choice a
section:

| Sections | A cube's eight corners can do it | Three plain thresholds can |
|---|---|---|
| 4 | 100 % | 100 % |
| 6 | 100 % | 79 % |
| 8 | 99 % | 46 % |
| 10 | 96 % | 27 % |
| 12 | 85 % | 9 % |
| 16 | 39 % | 0 % |

(For all eight parts at once, raise the figure to the eighth power: at 12 sections about one arrangement in
four; at 16, none.)

So three bare axes (density, brightness, depth) stop at **four** distinct section states. A cube with levels at
its eight corners reaches **eight**, which is the trivial case of a section at each corner. Past eight the
lattice has to grow, to as many as 64 places, and at that point the form cube is a list of scenes with one new
thing: the journey between two scenes is defined.

That is still worth having. But it is a smaller claim than "the arrangement is a point in a space", and the
axes stop meaning density or brightness once every corner is an arbitrary scene.

**Verdict: holds up to eight section states as a real cube; beyond that it is a scene list with transitions,
and should be drawn as one.**

### 5. Tunes

Checked on RIVER's hook above: the hoped-for transformation was not there. This will be common. Sequences,
inversions and canons are real and the path functions fit them; but most tunes are mostly themselves. A piece
with no repetition (through-composed) gets nothing from paths: they are a piano roll with a third axis.

**Verdict: holds as a way to write and vary; gives no saving unless the music repeats.**

### 6. Rules between parts

Counterpoint is about two lines at once: no parallel fifths, contrary motion at a cadence, a dissonance
prepared and resolved. A cube is read at one point by one part. Nothing in the model can say "this path
against that one". The app already has the right tool, a checker that reads the notes (the Fux studio); it
stays a checker.

What cubes can do between parts is copy: a canon is one path driven twice, late and slid.

**Verdict: does not hold. Rules between parts stay outside, as rules over the finished notes.**

### 7. Feel

Swing as one number is too little; a groove is an offset and a weight for each step of the bar. That is a
curve over the bar: a kernel. Two feels mix honestly (offsets in time, weights in decibels).

**Verdict: holds, as a kernel cube. Not a new idea, just one the rhythm section needs.**

### 8. Tempo and metre

Tempo is a value the form cube can hold, mixed in log (a ritardando is a leg of the path). A change of metre
(4/4 to 6/8) is a change of the circle's length for every part at once: a STEP, and the same RESET or FREE
question as in case 3.

**Verdict: holds with the per-part clock.**

### 9. The person

A dozen cubes is thirty-six axes. If they are not named in words a musician uses, a slider called CUTOFF was
better. And a cube's point hides what it does: the reason the test (a small move, a small change) matters is
that it is the only thing that makes an unnamed space learnable.

**Verdict: a risk, not a break. Every axis gets a name from the field's own vocabulary or the cube is not
shipped.**

### What changes in the design

| Was | Becomes | From case |
|---|---|---|
| three read rules: MIX, STEP, CHANCE | four: **RANK** added; CHANCE kept for ornament, dice held a phrase | 1 |
| rhythm corners are bars | rhythm corners are **recipes** (Euclid's three numbers) or rankings | 1 |
| every axis has two ends | an axis may be a **circle** (WRAP) | 2 |
| a cube has a point | a cube has a point and an **origin** a path can move | 2 |
| harmony on a 4 x 4 x 4 lattice | harmony is exactly **[3, 4, 2]**, wrapped | 2 |
| one clock, three dividers | a **clock a part**: length, ratio, RESET or FREE | 3, 8 |
| the form cube is a space | a space up to **eight** states; past that, scenes with journeys | 4 |
| motifs compress tunes | motifs **vary** tunes; no saving promised | 5 |
| (unsaid) | rules between parts are **outside** the model | 6 |
| swing is a number | feel is a **kernel** over the bar | 7 |

### Where the idea is strongest, and weakest

Strongest where the thing is continuous and the ear's units are known: waves, settings, kernels, gains, feel,
tempo. There MIX is honest and three axes are close to what hearing uses.

Sound where the structure is given by theory and the rule is STEP: harmony, once the lattice wraps and the key
is a frame.

Weakest where the thing is combinatorial: which parts play, which notes a tune has, what two lines may do
together. There a cube is at best a tidy list with defined journeys, and at worst the wrong tool.

So the honest sentence is narrower than part two's first draft: **a song's sound, feel, harmony and mix are
cubes and paths; its arrangement is scenes joined by paths; its tunes are paths that cubes help you vary; and
its counterpoint is not in the model.**

### Still untested

- Whether a rank read sounds like a drummer adding hits or like a machine filling slots.
- Whether moving a key's frame under a held chord sounds like a modulation or a mistake.
- Whether anyone can learn a form cube with scenes at its corners faster than a list of scenes.
- MIX between two impulse responses, two reverbs, two unlike kernels: by ear only.
- A long piece (a hundred bars, a return, a key change) rebuilt and played beside the original.

## Order of work for part two

0. **The `cube` library in SPL**, its first slice: wave cubes, marks, paths as AUTOMORPH's legs, the chip's
   register. It runs on the engine as it stands, and every later step adds a kind to it, not a screen.
1. **The path**, with PATH X, Y, Z as sources. Every cube needs it; AUTOMORPH becomes one.
2. **Y and Z registers, the rule register (MIX, STEP, RANK, CHANCE), WRAP and an origin** in the chip, so a path
   can drive any slot.
3. **The harmony cube** on CHORDS (STEP): [3, 4, 2], two axes wrapped, a movable origin for the key. First cube
   outside sound; the lattice is given by theory.
4. **The rhythm cube** on NOTES: RANK read, Euclid and its relatives as recipes at the corners, feel as a kernel;
   CHANCE only for ornament. With it the **per-part clock**. Then the pitch cube and motif paths.
5. **The setting cube**, for sounds, effects and mangles at once.
   Then **kernel cubes**: the shaper first (SHAPER reads a curve already), then the vocoder's five curves.
6. **The form cube and cascade**, then the genre cube from the catalog.
7. **A proof:** the demo song rebuilt as cubes and paths, played beside the original.
8. **The mix cube**, after output buses.

Step 7 is the real answer to "can a song be a series of cubes": until a known song survives the trip, the
argument above is an argument.

## What is built for part two (2026-12-14): steps 1 and 2, the engine half

- **The path** (`Path` in `Model.h`, the walk in `Path.h`, its mirror `M.pathStep` in `ui/model.js`). A sound has up to
  four (`patch.paths`), each up to sixteen places `{x, y, z, time, sync, smooth}`, a loop point and a release point. It
  starts on its first place with each note; a held note turns at the release point (or the last place), going back
  to the loop point if there is one before it, else waiting; let go, it heads from where it is to the place after the
  release point and stays on the last. With no release point the loop runs held or not. The first place's time is
  the leg back to it when a loop returns there. Times follow the voice card's envelope times, as the envelopes do.
- **Sources** PATH 1 X .. PATH 4 Z (`MS_PATH1X` = 16; 0..1 an axis), usable in any route and as a VIA. A route at 100
  to TABLE X from PATH n X puts the point where the path is (tested: the same sweep as MORPH ENV, to 5e-4).
- **Drive** is a field of the cube operator, `drive` (1..4, 0 none): the path's place is its point, in place of pos,
  posY, posZ and their lanes; routes, MORPH ENV and the origin still add. One setting, three axes; sample for sample
  the three routes PATH n X, Y, Z at 100.
- **The read rule** is the operator's, `rule` (0 MIX, 1 STEP). The chip's STEPPED forces STEP on every cube operator.
  The chip has **Y and Z registers** (`MAC_CUBEY`, `MAC_CUBEZ`; macros `cubeY`, `cubeZ`).
- **WRAP**: `wrapX`, `wrapY`, `wrapZ`. A wrapped axis is a circle of one turn 128: frame k of n stands at 128 k / n, and
  past the last frame the read mixes it with the first (`cornersOf`'s wrap, `latticeOf`; the meta cube's Y and Z in
  `VoiceDsp.h`; a generated set's Y, a setting, goes round 0..127).
- **The origin**: `originX`, `originY`, `originZ` (-127..127), added to the point before the read and glided with it.
  Routes move it apart from the point: destinations OP A ORIGIN X .. OP D ORIGIN Z (appended to the table).
- **Lowering** leaves alone an operator a path drives, one with any axis wrapped, one whose X (or its own Y) a route,
  a lane or an origin route moves, and one under the chip's cube registers. A still origin is folded in; STEP lowers
  onto the nearest shape. (It also fixes an old slip: the X check read destination 5, OP A LEVEL, not TABLE X.)
- **Cost**: a generated set driven by a path costs two slots, as a morphing one (`opCost`, `M.opCost`).
- **Status**: `pathPos[t][n]` = [x, y, z, the place left, the place headed for, 0..1 along], for the newest voice.
- **Commands**: `path.add`, `path.remove`, `path.set`, `path.place`, `path.addPlace`, `path.delPlace`, `path.point`;
  the operator's settings through `op.value` (`drive`, `rule`, `wrapX/Y/Z`, `originX/Y/Z`); `chip.set` with mac 6, 7.
  No screen yet (LO.EXCLUDE says so).

AUTOMORPH and the path are one on the screen (done since, "the pages on the kit"): the CUBE page draws and edits
AUTOMORPH's legs as the cube's path, and KEEP (`paths.fromMorph`) puts them in the song's PATHS for the operator to
walk. Inside the engine AUTOMORPH still runs on its own clock, from the note, as a pure function of time, aiming at
frames of its own set as well as points and with BACK AND FORTH, which a path does not have; that is kept by choice,
not left undone. RANK, the per-part clock and the harmony cube came in steps 3 and 4 (below).

## What is built for part two: step 0, the cube library in SPL (2026-12-14)

`use "cube"` (ui/spl/libraries/cube.spl, with cube-frames.spl and cube-paths.spl, each under the editor's 20000
characters). It needed one addition to the language: **`call(f, ...)`**, a function given by its name, and a def's
name alone as a value (the string of its name), so a library can take a script's function. A function that runs a
command cannot be called this way (it could not be awaited where it was not foreseen); a corner function never needs to.

| Word | Does | Through |
|---|---|---|
| `cube(kind, dims, corners)`, `cube_as(name, ...)` | "wave" or "lfo"; up to 4 a side (a row up to 64); corners from a function of (x, y, z) 0..1, a map `{"i j k": frame}` or a list; the set scaled by one number if a frame passes 1 | `table.put` (new: a whole set, written over by name) |
| `sine`, `saw`, `triangle`, `square`, `pulse_wave(w)`, `noise_wave(amount, dice)`, `blend`, `fold`, `harmonics`, `curve(fn or "0 .5 1")`, `layer`, `gain` | frames of 256 points | |
| `play_on(c, "A")`, `play_on(c, "LFO 2")` | an operator plays it, or an LFO reads its shape from it | `op.shape`; `lfo.shape`, `lfo.table` |
| `mark`, `nearest(c, place)`, `near(c)`, `point(c)`, `read(c, place)` | names; the wave a place gives, read as the engine would (wrap, rule, origin) | |
| `path(list)` | places (names or [x, y, z]) and the times between (bars, "3 beats", "500 ms", "1/8 T"; a division stays synced); a map sets loop, release, smooth | `path.set` |
| `slide_path`, `mirror_path`, `stretch_path`, SPL's own `reverse`, `+` | transposition, inversion (across the middle), augmentation, retrograde, a sequence | |
| `drive(c or axis(c, "y"), mover)` | a path (all three axes by the operator's PATH, one by a route), `by_lfo(n)`, `chip_ticks(list)` (X chip.cube, Y chip.cubeY, Z chip.cubeZ), `none` | `op.value drive`, `mod.wire` (new: a route in one step), `chip.set` |
| `wrap(c, "xz")`, `rule(c, "step")`, `origin_at(c, place)` | the operator's settings | `op.value` |
| `euclid_walk(places, steps, hits, rot)`, `steps_path(list, "1/16")` | Euclid's recipe as a list of places, a step each; a path that jumps on the hits (two places a change, so eight) | euclid.spl |

Names that would have met other libraries' are changed: `pulse_wave`, `noise_wave`, `slide_path`, `stretch_path`,
`origin_at` (music, racks, songs and genre-room own `pulse`, `noise`, `slide`, `stretch`, `origin`, and a script may use
both). Paths are plain lists, so `reverse` is SPL's. No CHANCE read for patterns (case 1 above). The same script gives
the same song; RUN (and a console line) is one undo step; a corner that gives a bad frame is named. A lesson
(`lesson cube`, eight steps) and three examples (ui/spl/examples/cube-*.spl). Tests: tests/ui/spl-cube.js, and
call() in tests/spl.test.mjs.

## What is built for part two: steps 3 and 4, the harmony and rhythm cubes (2026-12-14)

Both are data over the song as it is: `song.progs` stays the source of chords, a pattern's notes the source of a bar.
A place is computed from them and written back to them, so nothing new is saved but a track's `clock`.

**The harmony cube** (`S88Chords` in ui/os/music/theory.js; SPL `cube-harmony.spl`). The lattice [3, 4, 2]: X the
circle of major thirds (3), Y of minor thirds (4), Z major or minor; root = home + 4x + 3y, both circles wrapped, the
24 triads each once. A place is written from home `{at: [x, y, z], beats, add?}`: `add` is the colour (7, MAJ7, 6, 9,
ADD9, 11, 13; a minor's 7, 6, 9), so sevenths are a setting on a place. The read rule is STEP. Moves: **P**, **L**,
**R** (two notes kept; twice is home) and **UP**, **DOWN** a fifth (one kept). The key is the frame: a key change
moves home (a fifth, the relative, the parallel, or any key and scale) and every degree chord and every pitched note
goes with it by scale degree; a fixed root moves with home. Checked (tests/cube-music.test.mjs, tools/cube_limits.mjs):
24 triads once; every quality, root, degree, inversion, bass and key to a place and back unchanged (6480 chords);
RIVER's Dm7 Bbmaj7 Cmaj7 Am7 A7 in D dorian is 001+7 200+MAJ7 120+MAJ7 111+7 110+7 and back, by name or degree.

What does not convert to the lattice: DIM, M7B5, AUG, SUS2, SUS4 and 5 sit at their root's place with their own
quality (`q`), and a slash bass and inversion ride along (`bass`, `inv`), so the trip is still lossless; but a move
from one lands on a plain triad and drops the bass. A chromatic chord in a key change keeps its quality as written
(II7 stays a dominant). SPL's `chord_at` spells a moved fixed root by a fixed list of names (Bb, not A#).

| Command | Does | SPL |
|---|---|---|
| `chord.walk p i move` | adds the chord one move away after chord i (one undo) | `walk_chord(p, i, move)`, `harmony_move(place, move)` |
| `prog.path p path` | a sequence from a list of places (one undo) | `set_progression(p, path)`, `progression_path(p)` |
| `song.modulate move` or `key scale` | the frame moves; chords and notes follow (one undo) | `modulate(move)` |
| | a chord's place, a place's chord, a place as a point of a cube | `place_of`, `chord_at`, `lattice_point` |

**The rhythm cube** (`S88Rhythm` in ui/os/music/rhythm.js, new; SPL `cube-rhythm.spl`). RANK read: a corner ranks every
step, two corners mix their ranks by Y (SYNCOPATION), density X plays the d lowest, TURN Z rotates. So a bar is nested
(a hit more keeps the others) and the same every time: no dice (case 1). Corners: METRIC (16 steps: the bit reversal),
SYNC (the 3-3-2 first, then the off-beats), `EUCLID k [turn]` (at density k it is Euclid's bar exactly), a list of
hits, and on NOTES `PATTERN name`, a pattern of the track. The nearest place of a bar searches 33 syncopations by up to
64 turns at its own density; it says how many steps it misses. Feels (case 7) are kernels, a curve of offsets and of
dB a step: STRAIGHT, SWING, PUSH, LAID BACK, ACCENT; two mix. They write the notes' offset and level, so they add to
the song's SWING and the track's LATE and HUMAN. Checked: nested at every density of 4352 places, the same bar each
time, 12 of 16 densities maximally even, Euclid exact for 1..15 of 16.

The per-part clock (case 3): a track's `clock` RESET (as before: its patterns start again at each section) or FREE
(counted from the song's start: `stepSource` in Sequencer.cpp; Fold keeps tracks of different clocks apart).

| Command | Does | SPL |
|---|---|---|
| `rhythm.make x y z a b n pad` | a row's bar from a place (one undo; other rows untouched) | `rhythm_make(row, place)`, `rhythm_read(n, place, a, b)` |
| `rhythm.density d` | a hit fewer or more, the row's place kept | `sweep_density(row, d)` |
| `rhythm.feel a b f` | the pattern's timing and levels from a feel or two mixed | `feel_mix(a, b, f)` |
| `track.clock` | RESET or FREE at a section | `part_clock(mode)` |
| | the nearest place of a bar | `bar_place(track, pattern, row)`, `rhythm_place(hits, n, a, b)` |

Screens, only what reaches the commands: CHORDS has WALK (P L R and the fifths) on the chord's row and MOVE THE SONG
under FIFTHS; NOTES has RHYTHM under MORE (the row's place, density, bars from places, feels, the clock). LO-RES: the
CHORD view's WALK row, the SEQUENCE view's MOVE THE SONG, the PATTERN view's FEWER / MORE, a RHYTHM sheet and the clock.
`prog.path` is a script's (LO.EXCLUDE). Tests: tests/ui/cubes-music.js, tests/cube-music.test.mjs.

Their pictures came later ("a cube on every page": CHORDS' CUBE view, NOTES' RHYTHM panel).

## What is built for part two: the cube in the kit (2026-12-14)

The cube is one element of the toolkit, `K.cube(id, x, y, w, h, o)` (ui/os/toolkit/cube.js, docs/HIG.md 1). A page
gives a description, never drawing code: `dims`, `wrap`, `axes`, `origin`, `point` (three bound values: a drag is one
undo step, a right-click on an axis's name offers MODULATE and AUTOMATE), `live` (the engine's point), `read(x, y, z)`
(a wave, a name, a colour), `marks`, `paths` with the one edited (`edit`, `pathEdit`: A.cubePathEdit(n) binds the
path.* commands), `col`, and the commands every cube gets (`wander`, `retrace`) and `expand`.

| View | Shows | You do |
|---|---|---|
| WIRE | the cube in perspective, the lattice as dots, the point with its drop line and trail, the paths (each leg ticked at equal times, so an eased leg's ticks bunch at its ends), the wave read at the point running on its plane | drag empty space to turn it; drag the point (Shift: along Z) |
| SLICES | X-Y, X-Z and Z-Y as pads, and what is read at the point; the default under 110 x 90 | drag in any pad; the wheel moves the axis the pad does not show |
| FRAMES | the lattice laid flat, a picture of each corner, the corners the point mixes lit by their weights; a wrapped axis's first column again after the last, joined by a seam | click a corner to go there |
| RIBBON | a path in time: a column a moment of what it reads, X, Y and Z under it, the loop and release points, the playhead from the engine's pathPos | drag a place's time |
| TORUS | (an axis wrapped) the plane tiled, the copies faint, so the edges visibly join | as SLICES |

While a path is edited (an operator's PATH setting names it), a click in space adds a place after the selected one
(`path.addPlace` takes `at` now), a place drags, the handle in a leg's middle pulls a new place out of it (one undo
step with the drag; a double-click eases or straightens the leg: legs are straight in space, SMOOTH eases their time),
a double-click takes a place off, LOOP and REL flags drag onto places. Near the lattice a place snaps (Alt: always);
hovering shows where the next place lands and what is read there. The arrow keys move the point or the selected
place a lattice step (Shift with up and down: Z; Alt: one), Delete takes the place off. Without a note playing, a
faint ring walks the edited path (M.pathStep) so it can be seen. K.still stops every motion.

Commands: `cube.view {id, v, yaw, pitch}` (a cube's view and turn, kept in U.cubeView and on this machine),
`cube.wander {k, seed}` (eight eased places round where the point stands and home again, looping, the operator's PATH
on it; again re-rolls the same path), `cube.retrace {k, places}` (the trail the screen saw, at most sixteen places with
their times, made the operator's path), `cube.wide {k}` (EXPAND: the card's controls down the left, the cube the rest).
On HI-RES SOUND only: an OSC card's cube (cubePic is gone) and its expanded form. LO.EXCLUDE has `cube.*` and `path.*`.

Done since (the next sections): the sung vowels, ARRANGE and PERFORM's glyph, the CUBE page and its AUTOMORPH path,
the LFO cube, the harmony and rhythm cubes and LO-RES (`LO.cube`) are all drawn by K.cube. A press held still on the
point plays it (`o.audition`).

## What is built for part two: a cube on every page (2026-12-14)

Every cube the machine has is now drawn by `K.cube`, and the old pictures are gone.

| Page | The cube | You do |
|---|---|---|
| SOUND | each cube oscillator's card, in its own colour (A to D); EXPAND opens it over the page (not a page of its own): every view as tabs, the set, ITS PATH (`cube.path`: a new path from where the point stands), MIX or STEP, WRAP X Y Z, ORIGIN, the three axes as bars | drag the point; draw the path; NARROW goes back. An LFO chip whose shape is CUBE shows its set as a small cube |
| CUBE (was TABLE) | the CUBE view: WIRE and FRAMES above, SLICES and RIBBON under, one point and one set of paths in all four; the path the operator's PATH names is edited, or else AUTOMORPH's legs (a click adds a leg, a drag moves a leg's end: `morph.move`, a double-click takes one off). GENERATE (`menu.cubeMake`): a script's cube, NEW CUBE, RESAMPLE. GALLERY: the ROM's sets, the generated ones, LFO SHAPES, the scripts' cubes (ui/spl/examples/cube-glass, -pipe, -tide, -gravel) and the harmony cube, each drawn live | PLAY (`cube.try`) puts one on the operator (an LFO shape on LFO 1) and plays a note; MAKE (`cube.make`) runs a script first |
| CHORDS | CUBE, the first view (`chords.view`): the 24 triads in FRAMES where they are (C at the corner), the sequence a path, HOME a mark; P, L, R and the fifths as arrows from the chord chosen | click a triad to add it, drag a chord to move it, double-click to take it out, click an arrow (`chord.walk`), drag HOME (`song.modulate`). VOICES and FIFTHS are the other views; under CUBE the chord row's WALK buttons fold away |
| NOTES | RHYTHM (`rhythm.show`): a panel at the right, DENSITY x SYNCOPATION x TURN [5, 3, 4], each place drawn as its bar; the feel under it as a curve (the row's notes early or late, their levels; a FEEL button's curve shown while the mouse is on it) | drag the point: `rhythm.make` merged, one undo a drag; MORE keeps the old menu |
| MOD | PATHS under the LFOs: each path a source with its cube glyph; a CUBE LFO's set as a cube under SET | drag a path onto a control (PATH n X moves it) or onto a cube oscillator's cube (its PATH set); click or drag in the LFO's cube for SHAPE and Y |
| CHIP | CUBE, CUBE Y and CUBE Z: their ticks as a path through the operator's set, the tick sounding the point | (a picture beside the bars) |
| VOICE | THE CUBE: the sung vowels [8, 5, 5], the singer the live point, its last places a dim path; the vowels and registers beside it | turn its view |
| ARRANGE, PERFORM | the row's glyph is `K.cube` at 16 px (`o.click`), the paths drawn in it | a click opens CUBE on the set, every view |

The kit grew: `views` (the views a cube offers), `click` (a glyph's click), `bare` (no strip: LO-RES's vowel cube),
`depthNames` (a name under each FRAMES block), marks with `drop` (dragged to another place), `moves` (arrows from the
selected place), and in FRAMES a path's places drawn and dragged cell to cell. Under 40 px a cube is a glyph.

LO-RES's pages have their K.cube since ("cubes and paths on the pages": `LO.cube`).

## What is built for part two: cubes you can learn (2026-12-14)

**The CUBES studio** (ui/spl/studios/cubes.spl, surface `cube` in ui/os/app/room-surfaces.js, drawn by
v-room-surfaces.js, LO-RES in lo-studios.js). Seven lessons on the HOUSE band with the GLASS cube (spl/examples/cube-glass)
on the keys, each lit in the view it uses (a dot on its view tab; the other views a click away, and a hint names the step's
view when you leave it):

| Step | Cube, view | Met when | SHOW ME |
|---|---|---|---|
| Move the point | the keys' operator, SLICES | the point moved 48 steps in all | glides X, Y, Z |
| Draw a path | WIRE | a path of 3 places (`cube.path` and clicks, or `cube.wander`) | wanders |
| Wrap an axis | FRAMES (TORUS once wrapped) | X, Y or Z wraps | WRAP X, a glide past the edge |
| Step, not mix | FRAMES | the read rule is STEP | STEP |
| Walk the chords | the harmony cube, FRAMES | 4 chords, each a P, L, R or fifth from the last | R, L, UP |
| Sweep the density | the rhythm cube (hat), FRAMES | DENSITY moved 4 times | MORE x4 |
| Drive it from the chip | the chip's cube registers on the keys' set | 3 ticks in CUBE, CUBE Y, CUBE Z | three ticks |

A click in the cube in the last step adds a tick to the three registers (`A.roomChipEdit`, three `chip.set`s). The
studio's checks are room.spl's `point_moved`, `path_drawn`, `axis_wrapped`, `read_stepped`, `chords_walked`,
`density_swept`, `chip_ticked`; each SHOW ME is undone after. Tests: `rooms: CUBES ...` (2) and `lo-res: STUDIOS: CUBES`.

**HELP: the CUBES chapter** (ui/manual/cubes.json, after CUBE): a cube, the point, a path, mix or step, wrap, the origin,
the views, the harmony cube, the rhythm cube, the chip. An area may now carry `pic`: a moving picture drawn under its
words (v-help.js `PICS`, a bare `K.cube` with a made-up wave cube, the 24 triads, or a 16-step rhythm cube; the point
moves by itself, still under `K.still`). A picture is ten rows of the list, drawn only when all of it is in view (a list
row is clipped, and a half-drawn cube put its regions off the page); `K.list` took `bare(i)` for rows with no region.

**Tips**: every cube control's tip states its effect in under 80 characters (K.cube's corners, places, legs, flags, axes;
the path, rhythm and chord commands; the STUDIOS tiles). The tooltip copy check went from 175 faults to 135, none of them
a cube's.

**Left over from before, fixed**: a place's time is clamped to 600000 ms everywhere (path.place, path.set, path.make,
the ribbon's drag, cube-paths.spl's `cube_leg`), as the schema and the engine already allowed. In K.cube, the LOOP and
REL flags move off a handle rather than cover it.

Looked at in a browser at 1280x800 and 1024x640 with RIVER playing: SOUND (cards, expanded, with a path), CUBE and
GALLERY, MOD, CHIP, CHORDS, NOTES' rhythm cube, VOICE's cube, HELP's CUBES chapter and the seven CUBES steps; the kit's
lints (overlap, fit, bounds, text over controls) find nothing on any of them. There is one theme, so no dark pass.

LO-RES draws its cubes by `K.cube` since, and the test `table: the cube turns by dragging...` drives the CUBE view's
four views; the old `cube()` is gone. The rhythm panel in NOTES opens its own `K.panel` and captures controls drawn
after it, so a page drawing beside it must draw first or stop the panel (`K.panels.push({stop:true})`).

## What is built for part two: the cube as an interactive, and paths in the song (2026-12-14)

**The song's PATHS library: copy with sync.** `song.paths` (schema S.libPath, at most 32) holds named, coloured paths:
places, loop, release, and a clock (BARS 0..64, RATIO 1/8..8, FREE). A sound does not point into the library; LAY
copies a library path into the sound's `patch.paths`, marked `lib` (its name), `scale` (the factor its times were laid
at) and `free`. Why a copy and not a reference: the engine, every saved sound, a sound sent to another song, every
`path.*` command and the MOD sources `PATH n X/Y/Z` already speak of the sound's own paths, and keep working; a sound
taken out of the song still plays. The cost, paid in one place (ui/os/app/path.js, `synced`): any `path.*` edit of a
copy writes back to the library (times divided by its scale) and lays every other copy again, in the same undo step;
an edit of the library (rename, clock, FREE) lays every copy again; deleting a library path leaves the copies as the
sounds' own (`lib` emptied). KEEP (`paths.keep`) puts a sound's own path into the library.

**The clock.** BARS 0 keeps the times as drawn; otherwise one round (the legs, and the way home when it loops) takes
BARS × 4 × 60000 / BPM ms. RATIO divides the times. Both are applied as the copy is laid (`scale`). FREE is the engine's:
`Path.free` (Model.h); in `Engine::start` (Synth.cpp) a new note of the track takes its path state from the voice that
played the track's last note (`TrackRt.pathVoice`) instead of starting from the first place. Tested in
tests/cube.test.mjs (a second note four steps in: FREE goes on from where the first left it, RESET starts again).

**Deriving.** `A.pathMath` (path.js) is the one place for the maths: mirror (axes), reverse (the legs kept in their
order of travel), slide (clamped, or wrapped by the cube), stretch (times × k, or to bars), delay (a held copy of the
first place), quantise (to an n-corner lattice), and `thin` (a gesture to at most 15 places, keeping the turning points).
`paths.derive {i, how}` makes a new library path, named after the old one. SPL has its own copies (below), because a
script's paths are values with names, not numbers.

**Changing a path where it is.** Five tools change the path itself, one undo step each, every copy laid again:
SLOWER and FASTER (every leg twice or half as long; a tempo division moves to the next division where there is one;
a library path whose clock holds its round to BARS doubles or halves the bars instead, its places as they were),
SMOOTH (every leg eased, again every leg straight), SIMPLER (about a third of the places go, the ones where the path
turns least; its loop and release places stay, the legs that swallow others take their times, never under two) and
EVEN (the same time on every leg, the whole as long). `paths.tool {i, how}` is the library's, `path.tool {n, how}` a
sound's (a copy of a library path changes the library's). The maths is `A.pathMath` (`tempo`, `ease`, `simpler`,
`even`, `length`, `said`); `A.pathTools({i} | {n})` gives a screen the command, its items and how long one round is,
said as bars or beats at the tempo, else seconds. Where they are: the chosen path's row in the PATHS panel (`K.paths`;
too low for a second row, the head of MAKE's menu), and on every strip the path's name with its length, a button whose
menu is the five (`K.cubeBar`, through `pathEdit.tools` for the edited path, else the library path the cube shows by
name: an LFO's, the filter's). LO-RES: a row under the chosen path on MOD's PATHS, and a PATH button beside any cube
that shows one (the `pathTools` sheet). Paths that are not sound or library paths (the song's FORM, CHORDS, an effect's
automation, PLACE's lanes) have no such tools yet.

**Played paths.** With REC armed on the cube's strip (`cube.rec`), or Cmd/Ctrl held, a drag of the point is recorded;
let go, `paths.record` makes a library path `TAKE n` of what the hand did (thinned, its times kept, looping) and lays
it on the operator in the same undo step as the drag. REC disarms after one take. RETRACE is the same command fed the
trail of where the point has been (`cube.retrace` is gone). WANDER now makes (or re-rolls) a library path too.

**K.cube, the feel.** WIRE: edges drawn far to near (far ones faint, near ones heavier), the lattice dots by depth,
numbered ticks along the three origin edges when there is room, the axis names past each end (left out when an axis is
seen end on). A drag of empty space turns it freely in yaw and pitch (pitch wraps; no stop), edits nothing, and is
remembered per cube (`cube.view`); let go, it coasts to a stop (none under `K.still`); a double-click squares it on.
Cursors: rotate on empty WIRE, a cross in a pad, a pencil when REC is armed, a hand on the point. SLICES: a faint field
under each pad of what is read there (a wave's brightness, a chord's shade), the axis names whole, a larger point.
Hover names what is under the pointer on the strip (`HERE …`); a press held still for 350 ms plays it (`sound.audition`)
until let go. The wheel zooms WIRE or steps the third axis; arrows move the point, with Shift the third axis.

**One strip a page (HIG 13 "Sizes").** `K.cubeBar(id, x, y, w, o)` draws the strip alone (its read, WANDER, RETRACE,
REC, EXPAND, the view button), and `K.cube(..., {bar: false})` a cube without one. The CUBE page draws one strip over
its four views (`tb.k`), no view buttons, no position bars beside the cube (the cube is the point), and the PATHS panel
in the right column.

**K.paths(id, x, y, w, h, o).** The library as ribbons: NEW, a chip per path in its colour (drag onto a cube to lay it:
the drop target is the cube's `lay {k}`, so K.source learned `lays`; a click selects), the sound's own paths after
them (a click keeps one; a drag routes it), and for the chosen path: its name, FREE, BARS and RATIO (when wide), MAKE
(the derive menu), DUP and DEL. On CUBE (beside the cube) and MOD (a drop there lays it and routes it in one step).

**SPL** (cube-paths.spl): `delay_path(p, t)`, `then(a, b)`, `along(c, p)` (a path's names as C's numbers), `record(g)`
(a gesture as places and ms), `wander(place, n)`, `follow_path(p, offset)` (late by a time, slid by a move, or both),
`answer_path(p)` (back, the other way up), `save_path(name, p)` (via `paths.save`) and `path_named(name)` (reads
`song.paths`). `follow` and `answer` carry `_path` because `answer` is a course's word (course.spl) and `follow` reads
as a verb on a cube. Tests: `spl-cube: a path is a value ...`.

**LO-RES.** The CUBE row is WANDER, RETRACE, REC, A PATH; REC arms the same take. The library itself is HI-RES's PATHS
panel (excused in LO.EXCLUDE with that reason): on LO-RES a path is made on the cube and kept by script.

Since: a cube draws every path it is given, the edited one 2 px and each with its moving point ("the cube made
sturdy"); `paths.lay` on a DRUMS track lays the path into the chosen pad's sound, so MOD lays into kit pads.

## What is built for part two: cubes and paths on the pages (2026-12-14)

HIG rule 13 taken page by page. Where three values pass the test the cube became the face and the bars went under
MORE; where they fail, docs/archive/2026-12-22/SIMPLIFY.md says why and the page keeps its bars.

**New cubes.** SOUND's filter (`v.cube`: CUT, RES, ENV in the track's colour, declared by the VOICE face's `cube:`,
the response read at each place, the filter envelope drawn as a path along CUT). CHIP's three cube registers are one
path through one cube (`chip.place`, `chip.unplace`: a tick of all three, one undo), on HI-RES, on LO-RES (the same
description, `V.chip.tickDesc`) and in the CUBES studio. PLACE is a stage (`pl.cube`: AZIMUTH wrapped, DISTANCE in log
metres, HEIGHT; the other tracks named places): the track's motion is its pattern's three place lanes read as a path
(`A.placePath`), made by WANDER (`place.orbit`), REC and RETRACE (`place.path`), taken away by STILL; while the song
plays the point is where the lanes have it (`A.placeAt`, live). ARRANGE has a third view, FORM: each scene a place
read from what it plays (`A.formOf`: DENSITY, ENERGY, BRIGHTNESS, its name a mark), the sections in order the path;
a section's place dragged onto another scene's plays it (`section.scene`). DJ's mixer is THE BLEND (`dj.blend`:
CROSSFADE, BASS, HIGHS, each from A to B). DESIGN's GENRE has FEEL (`dg.feel`: TEMPO, SWING, DENSITY, the factory's
genres as dots, the tradition by year a path; `design.genre.density`). PAINT's PALETTE is the colour cube
(`paint.pl.cube`: the 12-bit guns, the run to the background its path). CHORDS's sequence joins the library:
`prog.wander`, `prog.keep` (KEEP on the strip), `prog.lay` (a library path dropped on the harmony cube).

**One strip a page.** SOUND's cards draw no strip of their own; `snd.k`, in the algorithm's row, speaks for the cube
under the pointer, else the chosen operator's (and the filter's). EXPAND keeps its cube's own strip. FORM has one,
`song.form`, over its two views.

**The kit** (ui/os/toolkit/cube.js). `K.cubeBar` says each axis in the field's units: `o.fmt[a]`, else the point's
bound value (its min, max and fmt), so TEMPO reads in BPM, ENV as +40, PLACE in degrees and metres. It has a KEEP slot
(`o.keep`). A mark's name is not written over the point, a place's handle or a leg's: it tries under, over, then
beside (FORM's scene names show beside the path's places). `o.touch` (LO-RES: `LO.MIN`) makes every handle a
finger's size and a wheel-only region no target, in the kit and not after it. faces.js refuses a face whose `cube` is
not three settings.

**LO-RES.** One cube screen, `LO.cube` (lo-kit.js): HI-RES's description, bare, in SLICES unless the page shows the
cube every way; its named places big buttons (a tap goes there, a hold adds it to the path); REC, WANDER, and on CUBE
the view. Used on SOUND (a TABLE operator's own cube, `V.opCubeDesc`), CUBE, NOTES (the rhythm cube), MOD (a CUBE
LFO), CHIP and PLACE (`V.placeCube`, AHEAD, LEFT, RIGHT, BEHIND its places). MOD has a PATHS view (LAY on the
operator, MAKE, DUP, DELETE, the clock, KEEP).

## What is built for part two: the kit the pages wait on (2026-12-14)

All in `K.cube`, `K.cubeBar` and `K.paths` (ui/os/toolkit/cube.js), tested in tests/ui/cube-kit.js.

- **Several points.** `o.points: [{ id, name, col, point, live }]`: every one a point of three bound values, drawn in its
  colour with its name beside it (never over another name, a handle or a point), each a handle in every view; a press
  chooses it (`U.cubeSel[id + '.pt']`, or the page's `o.chosen` and `o.choose(j)`), a drag moves it in one undo step. The
  chosen one is the cube's point: its handle, the arrow keys, the strip. `o.point` stays the one-point form.
- **Fixed places, an edited path.** `o.lattice: 'marks'`: the marks are the only places a path stands on, drawn as
  stones. A click on a mark adds it after the selected place (once a double-click's time has passed: a double-click on a
  place takes it off); a place dragged goes from mark to mark; a click on a place adds its mark after the selected one; no leg
  handles; FRAMES' mark tags do not drag; on the RIBBON a place dragged along goes earlier or later
  (`pathEdit.order(i, to)`). No point is needed: none is drawn.
- **Edit beside drag.** With a path edited, the point keeps its own handle in every view and the places theirs; empty
  space turns WIRE, or adds a place (WIRE after the double-click's wait). A path along one axis (`paths[i].axis`, an
  envelope) stands on the line through the point along that axis, its places spread across the line by their times
  (written beside them); a place dragged moves only that axis; the RIBBON drags its times.
- **Units.** The strip says each axis through `o.fmt`, else the point's bound value: its `fmt`, its choices, its number
  to its step. It never elides: the title, then Z, Y, what is read and X are dropped, in that order, until it fits.
- **Flat sets.** A set one layer deep (dims `[n, 1, 1]` or `[n, m, 1]`) is a sheet on the floor in WIRE (a ribbon when Y
  is one place and not bound), its frames standing on it as ridges back to front, the one at the point running in the
  cube's colour; it turns as a cube does and squares on looking down at it (`flat: false` keeps the box).
- **One set of path tools.** The strip holds REC, WANDER, RETRACE, KEEP and the edited path's name (`paths[i].name`);
  NEW, a path's name and clock, MAKE, DUP and DEL are `K.paths` alone. The edited path's name on the strip is a button
  (its length beside it): SLOWER, FASTER, SMOOTH, SIMPLER, EVEN, which the PATHS panel shows as a row. SOUND's EXPAND lost NEW (`cube.path`) and REMOVE
  (`path.remove`) from ITS PATH, its PATHS panel drawn always (one line with NEW when empty); both commands stay on
  LO-RES and in the CUBES studio. MOD draws one strip (`md.k`) for its CUBE LFOs.
- **Every path moving.** Each path's live place is its own point in its colour (ringed, the centre amber).
- **Live without the engine.** `K.cube.songAt(key, path, o)` walks a path by the transport's time (`posSteps` at the
  song's tempo) as M.pathStep does, kept by key and stepped on, begun again on a seek back; null while stopped. A path
  marked `song: true` is walked so by the kit.
- **Coast.** A turn let go eases out within 400 ms, its speed capped, however fast the drag.

## What is built for part two: the pages on the kit (2026-12-14)

The page stages took up the kit (SOUND and the CUBE page; ARRANGE, PERFORM, MIX, PLACE, DJ, NOTES and CHORDS; GENRE,
PALETTE and LO-RES), and the kit took the changes they asked for, each page's workaround then removed.

**The kit, again** (ui/os/toolkit/cube.js, tests/ui/cube-kit.js):

- **A path of fixed length.** `pathEdit.fixed` (an envelope's stages): no place added or taken off, no leg handles, no
  add cursor or tip; empty space is the point's, as with no path edited. `add` and `del` are optional.
- **Drops on an edited cube.** Empty space keeps the first axis's drop target (`dest`) and `lay` with a path edited, so
  an LFO dropped there moves it (HIG 10).
- **A path along one axis** spreads its places over a quarter of the space, up to 120 px; a place where the point is
  (the sustain at S 0, the held level CUT's) stands clear of it, on its side. Its time names give way to leg handles too.
- **The point on top.** The point's handle is drawn over every place, mark and other point, so a press on it is always
  the point's (and REC records it): a recorded path's newest place, where the point is, is reached once the point moves
  off. Of several points the page's chosen (`o.chosen`, a track chosen anywhere) is the point; the kit keeps its own
  only where the page has none.
- **What is read under the pointer** is written whole in a box as wide as it, beside the pointer where it covers no
  name, number or handle, and none where none is free.
- **Fixed places, finished.** The marks' handles go under the point's (a genre under the point is the point's), and the
  mark nearest the pointer takes a click, not the last drawn. A click on a place adds its mark after the selected
  place (a drag chooses it). Marks are taken space, so axis names give way. On the RIBBON each place is a block named by
  its mark (whole or not at all), and a grip over its line drags its time (`pathEdit.time`) beside the reorder handle.
- **A take on the strip.** `o.take: { cmd, args, on }`: REC on the strip of a cube with no point, the page's own take.
- **FRAMES** draws the weight tags (53%) over the paths. **SLICES** draws a set one layer deep whose depth no hand
  sets as its X-Y pad alone, larger, with what is read beside it.
- `K.paths` says "No paths yet" whole, on as many lines as it needs.

**The pages:**

- SOUND's filter envelope is a fixed path along CUT, edited in every view (the voice panel's small WIRE and pads
  too); REC, RETRACE and WANDER make the path the filter walks (`filter.record`, `filter.wander`, `filter.lay`,
  `filter.wide`), routed by MOD to CUTOFF, RESONANCE and ENV. `V.filterCube` is the one description; LO-RES VOICE
  draws it.
- The CUBE page's AUTOMORPH is a path (KEEP: `paths.fromMorph`). FM was tested as a cube and fails (docs/archive/2026-12-22/SIMPLIFY.md).
- FORM: scenes as fixed places, the form the path, walked by `K.cube.songAt`; its RIBBON names the sections and drags
  their bars. PERFORM: the same map, REC on its strip a take (`form.go`, `form.take`).
- MIX's STAGE (`mix.view`, `U.mix.view`): every track a point (pan, level, send A; a placed track's azimuth and
  distance), the chosen track's lanes its path (`mix.path`). PLACE: every placed track a point.
- DJ's BLEND has a move (`dj.blendWander`, `dj.blendPath`, `dj.blendGo`). NOTES' rhythm cube has a path over the bars
  (`rhythm.path`). CHORDS' third axis is KIND; `V.harmonyDesc` is its description (LO-RES CHORDS draws it).
- GENRE's FEEL: DENSITY a real value, the genres marks, the SET LIST a library path (`design.genre.wander`,
  `design.genre.record`). PALETTE's run is an edited gradient path.
- CHIP: the newest tick is the point, REC and WANDER (`chip.record`, `chip.wander`, now in os/app/chip.js) on HI-RES and
  LO-RES alike. LO-RES MIX ends with THE STAGE; LO-RES ARRANGE has FORM; `LO.cube` places may run a command.

Since: FORM's WANDER and REC, MIX STAGE's WANDER, CHORDS' REC and point, the LFO cube's REC, WANDER and live point,
the filter's live point, LO-RES NOTES' rhythm REC and WANDER ("the LFO cube, and the path gaps", below).

## What is built: the cube made sturdy, and EXPAND on every cube (2026-12-14)

**Sturdy.** `K.cube` draws by the pixel rules (docs/HIG.md 13, "Pixel rules", `K.cube.PIX`): no alpha and no dotted
lattice; near edges 2 px, far 1 px, the 8 corners and at most 9 strong ticks an axis; the point a 7 px white disc,
outlined, ringed 2 px in its colour, outlined again (15 px); a path's moving point ringed in its colour; the edited path
2 px, the others 1 px, the leg under the pointer white; places 7 px squares outlined; one flat `well` behind every cube
and pad with a 1 px frame; what is read 2 px; names on a dark backing, whole or not drawn, outside SLICES' pads; every
handle grabbed at least 13 px and 4 px past what is drawn; WIRE turns only after a 4 px drag. The size ladder
(`K.cube.LADDER`: glyph under 40, the point on one face to 70, two pads to 110, else full) is `K.cube.state(id).step`,
and `K.cube.state(id).m` holds what the frame drew, read back by the tests.

**EXPAND.** Every cube 40 px or larger (not the CUBE page's four views, which are the cube large) has a 13 px EXPAND
square at its top right; it, or Enter, runs `cube.focus {id}`. On LO-RES it is a button beside REC and WANDER in
`LO.cube` (a column of squares beside the places when the row is too low for both), not on the cube. The page still draws its cube, which leaves a place
holder and its description; `K.cube.overlay(R)`, called by the screen after the page (main.js; LO.frame after the transport and
the tabs, over the whole screen, with finger sizes), lays that cube over the page as a modal layer: WIRE (its own view and turn, under `id.fx`, so the page's
come back as they were), SLICES and the RIBBON; down the right a K.field per axis bound as the point is (`LO.num` on
LO-RES), what is read large, `o.extra(x, y, w)` (SOUND's oscillator: the set, level, PATH, MIX or STEP, WRAP, ORIGIN;
the filter: its kind, shape and drive) and `K.paths` with `o.library` (the filter's drop). Shift drags at a tenth;
arrows step the bound value. Escape (`K.cubeKey`, before the keys go to the focused control), the same square or a
click outside closes it. `cube.wide`, `filter.wide`, `A.cubeWideOp`, `A.filterWide`, `U.cubeWide` and SOUND's
`cubeFocus`/`filterFocus` are gone. The text and overlap lints treat a modal region as hiding what was drawn under it.

GENRE's and DJ's cubes set values the song's history does not keep. (A typed place on MIX's STAGE for a track not yet
placed is one undo step now: below.)

## What is built: the LFO cube, and the path gaps (2026-12-14)

**Every LFO a point in its cube.** The nine closed-form shapes are the nine frames of LFO SHAPES, in order
(`M.LFO_PLACE_SHAPES` = SINE, TRIANGLE, SAW UP, SAW DOWN, SQUARE, PULSE, STEPS, BOUNCE, EXPO RISE; place i at
X = i × 127 / 8, `M.lfoPlacePos`; Model.h `lfoPlace`), so no frame was added. A closed-form LFO is that shape exactly
(the engine still runs its closed form, sample for sample) and stands at its place (`M.lfo` sets `table`, `pos` and
`posY` from the shape); a SHAPE route bends it along the set from there, as it would a CUBE LFO standing on that
place (Synth.cpp `lfoValue`: a bent place reads the set; Model.cpp resolves LFO SHAPES for every place). Every edge
of a closed form falls on one of a frame's 256 samples (PULSE's duty is 51/256, a hair under 20%, in Synth.cpp,
Tables.cpp and `M.lfoValue` alike), and a frame's step is held, not ramped, so all nine places are their shapes exactly. Between two
places, or in another set (SET, `lfo.table`), it is CUBE. A point set within half a step of a place of LFO SHAPES is
that place's shape again (mod.js `toPlace`). The generators (S&H, SMOOTH RANDOM, GLIDE S&H, DRAWN) are no place: they
keep their picture. Tested in tests/cube.test.mjs (SINE bent equals CUBE on the SINE place; each of the nine shapes is
its frame: the steps, SQUARE, PULSE and STEPS, to the sample).

**Its face.** MOD draws every placed LFO as its cube (`V.lfoCube`, SLICES as one row: each shape's picture over the line
the point rides, the cycle at the point a band over it; K.cube `row`): a click on a picture is that shape, one undo
step; a drag between two blends them. The SHAPE menu stays (it holds the generators), SET under it when placed. The
strip `md.k` speaks for them with REC, RETRACE and WANDER: `lfo.record {k, places}` and `lfo.wander {k}` (path.js) put
a sound path in a slot routed PATH n X → LFO n SHAPE at 100, the LFO's own place the gesture's lowest (the filter's
rule), drawn along X with its moving point. While it plays the amber ring is the engine's place (Status `lfoPos`,
Studio.cpp, `M.lfoPos`). EXPAND's rows: SHAPE, SET, SYNC, RATE, DEPTH. SOUND's LFO chips show the same cube as a
glyph. LO-RES MOD: `LO.cube`, its nine shapes three by three a finger each (`o.cols`). The CUBES studio has a step,
"Bend an LFO" (`lfo_bent(n)`, the keys' LFO 1 routed to their cutoff by the room).

**The path gaps.**
- CHORDS: the harmony cube has a point of its own, a finger on the lattice (`U.chords.walk`, not the song's); REC and a
  drag of it (in FRAMES, frame to frame: the kit's frames take the point's drag while REC is armed) make the walk the
  sequence, `prog.record` (each triad held as many beats as the point stayed, 1 to 16).
- FORM: WANDER (`form.wander`: eight sections walked over the map, each a scene near the last) and REC, PERFORM's
  take: while it records a click on a scene goes there and is the take's next place.
- MIX STAGE: WANDER (`mix.wander`, a drift about where the track stands, home again, as `mix.path`'s lanes). Points
  that stand on one another fan out under the pointer (the kit's, any cube of several points; `K.cube.state(id).m.fanned`).
- LO-RES NOTES: the rhythm cube's REC and WANDER (`rhythm.path`) and its path bar by bar.
- The filter's live point: the engine's Status `filtPos` (CUT and RES with their routes and lanes, ENV, from the newest
  voice; Synth.cpp `filtAt`), drawn as the amber ring when it is a step or more from the point.

(The test `arrange: FORM ... a click on a scene adds a section` passes again: a click on a free scene's mark adds that
mark, the nearest.)

## What is built: EXPAND and cubes by touch, finished (2026-12-14)

- **The whole screen.** On LO-RES `K.cube.overlay` is called by LO.frame after the transport and the tabs, with the
  screen's rect: they are covered and out of reach. A band at the top names the cube and holds BACK (`<id>.fx.back`,
  LO.btn, a finger's size, `cube.focus`), the one way back; the overlay's main cube has no corner square by touch.
- **Typing agrees with what is shown.** A field (`LO.num`) whose axis's places all have names (no digit in any: an LFO's
  nine shapes), or whose point gives its own (`b.picks`: an effect's STEP axis of up to 24 places, ECHO's 1/16 .. 1 BAR,
  FIR ECHO's 16 MS .. 240 MS), carries `picks`, and a tap opens the kit's menu over the screen (`K.openMenu`, LO.drawMenu) titled with the
  axis; a pick is that place exactly, one undo. Any other field opens the number pad, which reads the typed number through
  the field's own `parse` (`valueHooks.parse`): 3 on DISTANCE is 3 M, not 3 of 127.
- **One undo.** The overlay's fields put a value that is several commands (`b.put`) under one merge key, and PLACE's
  point does too (`V.placeCube`, `stagePoints`): a typed or picked place for a track not yet placed (PLACE on, then the
  place) is one undo step.
- **The CUBES studio by touch.** Its words go through `LO.touchWords` (Click is Tap, as the tips are). The LFO step
  (`lead` from `surface`) puts LFO 1's cube and its nine shapes first, in view as it comes, the step's words under it.
- **Names.** WIRE draws an axis's name out past its corner or not at all (`axisName(..., past)`): one the box would push
  down onto the cube's top (the singer's VOWEL on LO-RES THROAT; the column beside it says VOWEL) is not drawn. Every
  axis name stays inside the cube's own box (a SLICES pad's up name may run on over the band beside it): FORM's NOTES A
  BAR, upright on LO-RES, no longer runs across WANDER. A named
  place's button by touch says its name whole, a word a line where it is tall and narrow (3 / IN / 64 on NOTES), or a
  shorter true one (`CubeRead.short`, `LoCubePlace.short`: 3/64), else its picture; never cut short.
- **FRAMES' places** are grabbed as in the other views: each its reach (`grabOf(9)`) under all, then its own `PIX.grab`
  square over them, so places crowded into one cell stay apart.

Tested: tests/ui/lores.js (`a cube EXPANDed fills the whole screen...`, `SOUND THROAT...`, the CUBES studio's LFO step
and its words, NOTES' place names), tests/ui/cube-pages.js (LO-RES EXPAND: the whole screen, BACK), tests/ui/cube-kit.js
(`FRAMES' places have the two-layer grab`).

## What is built: effects as cubes, and FORM's play position (2026-12-14)

- **Every effect's face is a SETTING cube.** Its three most musical settings are X, Y and Z, chosen by data beside the
  effect's definition: `M.FX_CUBE` (ui/model.js) gives each of the 56 insert types three strings, `id rule [scale low high
  unit]`, the scale and units the engine's own mapping (FILTER's cutoff 40 Hz to 15.5 kHz in octaves, DRIVE 1 to 25 times
  in decibels, ECHO's feedback ×0.85 as decay). An SPL effect names its own: `cube TIME step FEEDBACK decay TONE oct`
  (ui/spl/effects/delay/echo.spl; spl-effect.js reads it into `face.cube`); without the line, its first three controls
  that are not switches, each read by its own scale. A list setting is always STEP.
- **Each axis declares its read rule** (`A.fxAxes`, ui/os/app/mix.js; `FxAxis`): `step` (each value its own place, never
  between: the delay's divisions, a list), `oct` (log of the quantity), `db` (log of the gain; linear where the unit is
  already dB), `time` (log), `decay` (−log(1−f): said as the repeats it takes to die away), `slope` (1 − 1/ratio), `lin`.
  The axis is even in its rule: halfway along FILTER's cutoff is halfway in octaves; the stored value goes back from a
  place to the nearest setting (`of`), and fields say and parse the units (`fmt`, `parse`).
- **On MIX** (`V.fxCube`, v-mix.js) the cube stands at the insert editor's left, the panel's height; the type row and the
  other settings beside it (a panel's MORE is not needed: the rest are few). An SPL effect with many controls, or a
  narrow panel, has a small cube (its face and EXPAND) and the controls the room. A drag of the point is one undo step
  (the kit's merge). REC, RETRACE, WANDER, SLICES and EXPAND as on every cube; KEEP saves the automation's path to the
  PATHS library; a library path dropped on it plays (`insert.lay`).
- **The path is the effect's automation**: `insert.path {t, slot, places}` writes the gesture as the lanes INSERT n P1..P16
  of the track's current pattern, one round a pattern, one undo step (as MIX STAGE's `mix.path`); `insert.wander` six
  places about where it is set and home; `insert.lay` a library path. `A.fxPath` reads the lanes back as the path drawn,
  and `A.fxAt` the place they put the point at the step playing (the live point). The engine reads these lanes already
  (DC_LIN, 0..127 over the setting's 0..100).
- **LO-RES** gets the same through `LO.cube` (lo-mix.js, `lo.mx.ic`): under the effect's type and program, REC, WANDER and
  EXPAND a finger's size; the rest of the settings under it.
- **Read.** FIR ECHO's taps are drawn as what is read (`M.firTaps`), the one kernel the screen already holds; no other
  effect has a read, since the engine keeps none as a curve.
- A timed TAPE LOOP's first knob is its LOOP length, a pick of its own (bars or ms): its cube is the three after it.

**FORM's play position, one rule.** STOP leaves the song where it stopped: the section it stopped in is chosen
(`U.arrange.at`), FORM's point stays at the place the song had reached (`U.arrange.stopBar`, walked by `K.cube.songAt`,
no ease back), and PLAY goes on from that section, or from a section chosen since (the statechart's `fromAt`: the
transport's existing locate). STOP when stopped goes back to section 1 (`home`: locate 0). Said in the manual's ARRANGE
chapter (THE FORM) and in the statechart's table (ui/os/core/transport.js).

Tested: tests/ui/song-cubes.js (`mix: an effect's SETTING cube`: the rules, the SPL line, MIX's cube and lints, a drag one
undo, REC as lanes and their live point playing, WANDER and a library path, EXPAND with the song unchanged, LO-RES with its
lints and EXPAND; `arrange: FORM's play position`), tests/ui/cube-pages.js (an effect among the pages EXPAND is checked on),
tests/ui/kernel.js (the statechart's PLAY and STOP).

**Closed in review** (the same day). The manual's THE SETTING CUBE and THE FORM are under 400 characters. Beside the cube
the insert editor's settings take one column where they fit, else two with narrower labels, and FIR ECHO's taps two rows
of four, so no value is cut short (WAH, MULTIMODE, CONVOLVER, BBD, FIR ECHO). A typed value on a list axis is its
place's name (`1/4`); a bare number is an index only where no name holds a digit. On the face, KEEP is the first tool
dropped when the row is short, so REC stays; each axis is named once before any is named twice, at another corner of
its pads if need be, and two names stand a space apart. A BLOCKS box playing YOUR SONG starts it at section 1 (PLAY
goes from the chosen section). LO-RES card headings draw an icon at 12 where it has no 16 (the studios' own).

## What is built: the picture is each effect's face (2026-12-14)

An insert whose effect has a picture (docs/PICTURES.md, docs/HIG.md 14) shows the picture where its SETTING cube
was, on HI-RES and LO-RES MIX. The cube is behind EXPAND, the picture's own corner (the cube's, `K.cube.corner`). Laid
over the page, the cube's read is the picture measured at its point (`CubeRead.picture`), drawn large beside it. The
built-ins that have pictures are listed in docs/PICTURES.md. Tested in tests/ui/picture-faces.js.

## What is not built

The cube work's parts one and two are built: every cube is drawn by `K.cube` on both screens, paths are the song's, and
every effect is a SETTING cube. Left, by area:

- **Sound.** VECTOR on the lattice; chip waves through the cube; the chip and driver table engines as one; NOISE as its
  own engine type (it is a TABLE on NOISE); the library waves and OSC ADDITIVE play in kept sounds but are in no menu; a song's own set as an LFO's set draws as
  the first ROM set.
  Meta cubes: a wave set as the far end, a pluck or a formant as a generator, a generator as a corner. The chip: Y and Z
  registers, a generator's output captured into RAM, a chip voice playing a cube, raw (unlevelled) wave RAM frames, its
  other macros as one-axis paths.
- **Effects.** True kernel cubes (a stored curve at each corner, read by the insert, run by the engine: no storage
  exists). The send effects (FX A, B, C) have no cube; a GROUP's or a pad's insert has no lanes, so no REC or WANDER.
  Some axes are `lin` where the engine's mapping was not read.
- **SPL.** `orbit`, `walk`, `cascade`, and the setting and form kinds; marks live in the script, not the song; a path's
  places are clamped to the cube. CHANCE for patterns, by design (case 1).
- **Music.** Grooves of the library as corners; motif paths and the pitch cube; an engine test of the FREE clock. A
  path's own curve per leg (it is the sound's, MIX or smooth). MOD's LFO as a looping path, its envelope and MSEG one
  family in `K.paths`; an LFO's DRAWN steps as a path. VOICE's vowel cube has no point and no phrase path.
- **Seeing and touching.** A hover audition (a place heard before it is clicked). The fan-out of points on one another
  needs a hover, so LO-RES has none. LO-RES has no WIRE, its CUBE card no point, and its CHORDS path is edited only by
  WALK. The rhythm cube's and the operator's axes have no units (0 to 127); AZIMUTH's pad has no L or R. FORM's WIRE
  lines cross the scene names; a short RIBBON section has no name. Small spaces crowd (the voice panel's filter); the
  rhythm cube's frames are small at 32 steps; one-axis paths stand at raw x, y, z in FRAMES. A name gives way to the
  point's handles, so a face with its point in the corners (CONVOLVER's) may leave an axis unnamed. On LO-RES an
  effect's cube is reached by scrolling the INSERTS list. PAINT's GRADIENT fills its RANGE from the drawing colour, not
  along the edited run.
- **Tests.** No test lays a path on a DRUMS track's pad. The walks, the gate and the CPU-time tests were not run on this
  work. The demo songs differ from what tools/make_songs.js writes today (ctest s88songs, two `spl: the demo song` UI
  tests): whether to take the new output or fix the composer is the owner's call.

## CHORDS: the circle, the table, the voices

CHORDS has two views. SEQUENCE (the default) puts the circle of fifths at the page's full height on the left: the 12
major triads outside, their relative minors inside, the key's home at the top, its own chords lit and the scale's notes
marked. The sequence is drawn over it in order, a numbered coloured dot a chord joined by arrows, each dot ringed by
ticks for its beats (dragged round or wheeled, in half bars). A click on a triad adds it after the chord chosen, a dot
dragged to another triad changes that chord, a dot double-clicked goes; HOME dragged round the circle moves the key
(`song.modulate`), and a row of chips shows every scale and mode the song can be in (`song.mode`). Beside the circle,
the operations: the whole sequence a semitone or a fifth, to the relative or the parallel, reversed, rotated, in double
or half time (`prog.*`); for the chord chosen a semitone, a fifth, P, L, R (`chord.walk`) and WHAT COMES NEXT. On the
right, a table: a row a chord with its name, root or degree, quality, inversion, bass, ADD BASS, PEDAL and beats, each
edited in place, and under it WHO FOLLOWS. VOICES is the piano roll of each chord's notes with the voice-leading
lines; a note dragged to another tone or octave voices the chord (`chord.voicing`: an inversion where it is one, else
the chord's own notes, MINE), and a bass lane holds pedals (`chord.pedal`).

LOOP (`prog.loop`) plays the sequence round and round on its own keys sound, no scene needed, the song untouched; the
chord sounding is lit on the circle, in the table and in VOICES. Sequences have names: ADD TO ARRANGEMENT gives one to
a scene by name (`prog.toArrange`), ARRANGE's chord lane and section menus choose a section's sequence by name
(`scene.prog`) or make a copy for it alone (`scene.newProg`), and SETS holds the factory's sequences and the composer's
own, kept with the library across songs (`prog.set.*`). LO-RES CHORDS is the same model on the small screen: the
sequence as a table, a row a chord (name, beats, quality, inversion, bass a finger each), LOOP, MOVE ALL, the scales
as chips, SETS and ADD TO ARRANGEMENT as sheets, and the chord opened with its voicing, pedal and moves.

The harmony cube is no longer a view of CHORDS: it stays on CUBE's GALLERY and in the rooms (`V.harmonyCube`,
`V.harmonyDesc`), with its paths, WANDER, REC and KEEP. The Tonnetz and the side-by-side keys are gone.
