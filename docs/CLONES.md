# More synths and drum machines

[Stellate](README.md) · [the classics](CLASSICS.md) · [the cabinets](RACKS.md) · [the Synth Book](SYNTH-BOOK.md)

Seven monosynths and six drum machines, each with one idea of its circuit at the front, and a survey of the kinds of polyphonic synth that we have. The first round is
in [the classics](CLASSICS.md). No maker or model is named: an instrument is called what it is. The surveys that this rests on, with their sources, are in
this file's history before 27 December 2026.

## Monosynths

| Ours | What it is | Its circuit ideas | Heard for |
| --- | --- | --- | --- |
| **SNAPPER** | two oscillators, two filters | a high-pass and a low-pass of diodes, each with a loop, that both sing | the scream |
| **BASEMENT** | one oscillator and its sub | the sub comes from a divider, so it never beats; four sliders are the whole mixer | weight, and short envelopes |
| **CRICKET** | two counted oscillators | digital counters, a filter made of logic chips, a battery | rasp |
| **TANDEM** | two oscillators, two keys at once | sync, and a filter in three makes | sync, and the two notes |
| **TAPROOT** | two oscillators and four divided from them | dividers by 1 to 16 under each tone, and four more for the rhythm | chords that grow downward |
| **TRIPHAMMER** | two oscillators, FM, noise, eight steps, an anvil | one voice struck by a row of steps, each with a pitch and a force; eight tones of iron that ring on | struck metal |
| **TELLTALE** | one oscillator, its sub and 32 steps | a tune that is told again a little differently each time, in the song's scale | riffs that wander |

Kinds that were looked at and are not here: a small one-oscillator synth with cords (WALNUT and the cabinets are near), a bass on pedals (the same),
and two oscillators that slide from shape to shape.

### What was built

Each is a unit (`src/stellate88/Unit*.cpp`), a rack that mounts whole, with a jack for every input and its own drawing
(`ui/kit/classics/`), twelve presets, eight front knobs, and a page in the Synth Book. The word in its library is its name:
`include "modular/monos"`.

| Ours | Its idea | What the drawing teaches | What its lamps say |
| --- | --- | --- | --- |
| SNAPPER | two filters are two edges of a band | the sound is what gets through between them, ribbon behind ribbon on a green tube (`docs/DISPLAYS.md`) | the note's partials, as high as the filters leave them |
| BASEMENT | one oscillator, and all it can be at once | a line for each of its waves over the same four turns, on a white tube, and what comes out under them (`docs/DISPLAYS.md`) | what comes out, as the filter has it now |
| CRICKET | two counters on a battery | rows of dies that count, each half as fast as the one over it: four of them added up are a saw of sixteen steps | the rows run as it sounds, and dim with the battery |
| TANDEM | two oscillators on two keys | one against the other as a figure, still when they are in a whole ratio; beside it the filter, in three makes | the figure's turning is their beat; under it the key that each has |
| TAPROOT | two tones and their undertones | each tone is rings on a field of dies, and one divided by 1 to 16 makes one ring in that many brighter | the four counters' marks as they come round, and a bulb over the step that is heard |
| TRIPHAMMER | eight steps, each a blow | a mark for each as high as its pitch and as bright as its force. A key strikes the next one, or they run by themselves | the step, its blow as it dies away, and the pitch as it falls |

### The circuits

New shared blocks are in `src/stellate88/Monos.h` and `MonoUnit.h`: a chip of four amplifiers, the two-pole pair with diodes (high and
low), the logic-chip filter, a ring of two integrators, a counted oscillator, an oscillator with sync, contours that charge. They run
at twice the rate, each filter solved with no delay in its loop.

Measured by `build/monos` (`tests/monos.cpp`), in the native build:

| | |
| --- | --- |
| The pair of diode filters against the circuit's equation, small signal | within 0.001 dB |
| Self-oscillation of those, 110 Hz to 3.5 kHz | within 3.5 cents |
| Slopes | 12 dB an octave for the two-pole ones, 24 for the ladder and the chip |
| The instruments' own tuning | within 2.3 cents |
| Self-oscillation over five octaves | SNAPPER 14 cents, BASEMENT 31, TANDEM's three 1, 34 and 25 |
| Aliasing | below −60 dB |
| Blocks of 8 against 16 | no difference |
| A sample, one voice, on a busy shared machine | 134 to 330 ns. Not a proof of the budget |

The 72 presets are trimmed to the loudness of the others (`tools/rack_levels.mjs`). Played for five seconds each with their own
patterns, all 72 sound, none has an offset, and four touch the Main strip's limiter (`snapper-kick`, `tandem-picnic`, `tandem-sprint`,
`triphammer-chain`). The pages' 60 controls are each heard, and none
clicks or drops out under a held note (`tests/synthbook-real.test.mjs`). The 18 claims in the six records pass the book's ear.

### Chosen, not measured

- No machine was here, and nobody has listened. How far the diodes, the last of TANDEM's filters and the logic chips bend is by ear of nobody:
  it follows the published circuits where they give a figure and is a choice where they do not.
- CRICKET's stair of 16 and its battery are ours. How the old one made its saw was not confirmed.
- TAPROOT's rhythm dividers go to 16. The range of the original's was not confirmed.
- Two limits of the native test were moved while it was written: folding from −66 to −60 dB, and the greatest peak from 1.5 to 1.9.

### To hear

Each rack brings a pattern of its own: put it on a track and press play. Ten seconds of each: `snapper-shriek`, `snapper-throat`, `basement-stairs`, `cricket-rasp`,
`tandem-duet`, `tandem-puncture`, `taproot-ivy`, `taproot-clock`, `triphammer-anvil`, `triphammer`. What to listen for: does SNAPPER scream or
only whistle, does BASEMENT weigh enough, is CRICKET's rasp a pleasure.

### Next

Oscillators that slide from one shape to the next: the one whose sound nothing here has.

## Polyphonics

| The kind | What it is made of | Ours | What is special |
| --- | --- | --- | --- |
| Four oscillators, one ladder | paraphonic | **TURNSTILE** | the oscillators are shared out among the keys |
| 5 voice, modulated at audio rate | two oscillators and a filter each | QUINTET | the second oscillator and the envelope bend the first |
| 12 voice with a matrix | two oscillators each, a filter of many shapes | ORRERY | anything may move anything |
| Stepped waves into an analogue filter | short tables of waves | the Synth Book's stepped wavetable, WAVE CUBE | the grain of a short table under a round filter |
| Strings, choir and vocoder | every key at once from one clock, ten bands, a bucket ensemble | **VESPERS** | a voice opens the strings, band by band |
| String ensemble | every key at once, sections, a triple bucket chorus | VESPERS | three delays that never agree |
| 6 voice + chorus | one oscillator and one under it, chorus and ensemble | **PROMENADE** | the chorus stands in for the second oscillator |
| 6 voice, three oscillators each | 18 oscillators, 6 ladders | **CHANDELIER** | three oscillators pressing on one ladder |

Not here: two filters in a row with a ring modulator and touch on each key, and an unruly filter with no capacitors in the usual place. They are the best of
what is left.

### Six voices of three oscillators, as far as it could be read

- 18 oscillators, envelopes on chips, a 24 dB transistor ladder for each voice.
- Oscillator 2 can be locked to 1. Voice modulation goes from oscillator 3 and the filter's contour to the pitch and width of 1 and 2, and to the filter. The contour can also shape how much of oscillator 3 goes.
- Oscillator 3 runs from 0.2 Hz to 8 kHz.
- Unconditional contour: attack and release run whole, whatever the key does. Keyboard follow: shorter times higher up.
- Return to zero is told in two ways: that the contour starts from nothing at a new key, or that an old note's release is cut off. Ours is the first.

## Drum machines

| Ours | What it is | What is special in its sound |
| --- | --- | --- |
| BOOM MACHINE | Analogue. Bridged-T resonators, six squares, noise | The long kick; toms and congas that hum; the ringing cymbal. Its steps have chance, roll and tune |
| CLUB MACHINE | Hybrid: analogue drums, and metal at a clock | A kick with a hard front; a snare of two oscillators. The metal is our own |
| **MAYFLY** | Analogue. A kick of two resonators, a snare, two toms, six square waves for hats and cymbal | Small, dry, much treble. The six squares, high-passed, are nearly all one hears of the metal |
| **SIDEBOARD** | Analogue, preset rhythms that are pressed together | Short polite rings, noise through narrow band-passes, a metallic beat of three high tones, a guiro, a tambourine |
| **JACQUARD** | A coil and a capacitor for each drum. Sixteen steps on rows of lit buttons, and rhythms kept on punched cards | A full core rings sharp |
| **LOOKING GLASS** | Drums in an 8-bit memory, companded, with analogue filters on some voices. Nothing in it was recorded | The pitch is the clock, 28 to 35 kHz; most voices have no filter after them; the hat's memory loops all the time and a gate opens on it |
| **CASCADE** | A module for each drum: noise level, tone level, bend, decay, the noise's filter, a click | An oscillator and noise, both bent by one envelope |

### The five

Each is a drum track with its own circuits (`src/stellate88/DrumsMore.cpp`), a panel (`ui/kit/classics`), twelve kits
(`ui/spl/presets/kits/more-machines.spl`), twenty beats (`ui/kit/drum-beats.js`), a page in the Synth Book, a rack that mounts whole
with a jack for each drum, and an example to listen to (`ui/spl/examples/drums-NAME.spl`).

| Machine | Its circuits | Its one idea |
| --- | --- | --- |
| MAYFLY | Two rung resonators in the kick; toms that bend from the stroke; six squares for both hats and the cymbal, which steal from one another | A phosphor grid. A drum is rings, as wide as it is long and as close as it is high; over them stand the six square waves, and pulled apart they detune |
| SIDEBOARD | Small resonators, noise through band-passes, three tones for the metal beat, a guiro that scrapes over notches | A window of coloured glass, a lamp behind each piece. Each rhythm is a piece, as bright as it is heard. The puck stands between them, and what is played is likelier the nearer it is |
| JACQUARD | A coil and a capacitor for each drum. COIL is how full the core is driven, and a full core rings sharp | The card is the pattern, and a light passes behind it. Flip it, turn it, shift it, or stack two and see which holes the light still gets through |
| LOOKING GLASS | The drums are worked out by us, kept in 8 bits by a μ-law, read by a clock that TUNE turns, and held between readings. The hat's memory loops all the time | The spectrum in columns of light with a sheet of mirror glass in it, at half the clock. Turn TUNE and the glass moves, and the drum's reflection with it |
| CASCADE | A triangle that falls, noise through a four-pole filter that falls with it, the click of the stick | Each drum is a hot wire: the upper bead is where the pitch starts, the lower one is where it lands, the coil round it is the noise. Drag either end |

In all of them a second stroke loads what still rings, drums that are struck together pull each other down a little, and an accent
changes the tone and not only the level. LOOKING GLASS is the exception, as it should be: its accent is only louder, and its snare is
the same each time.

On each step, in these five and in BOOM and CLUB: a hit, an accent, a chance, a roll, a tune. The steps are the notes of the
track's pattern (`drum.step`, `drum.tune`, `drum.beat`), so the note editor shows the same, and changes it.

### The drums, measured

`tests/drum-clones.cpp`. *Published* is somebody else's figure. *Ours* means that no figure was found, and the number is only where
we chose to put it, held there by the test. Most are ours.

| | Here | Wanted |
| --- | --- | --- |
| MAYFLY kick, lower ring; its decay | 62 Hz; 80 ms | 60 Hz; 86 ms (Q 7), published |
| MAYFLY kick, upper ring | 128 Hz | 130 Hz, published |
| MAYFLY cymbal, its six squares | at 245, 306, 365, 415, 437, 619 Hz, each 27 dB or more over what is beside it | the same six, published from a simulation |
| MAYFLY snare; tom; closed hat, open hat, cymbal | 205 Hz, 50 ms; 167 Hz, 110 ms; 43, 305, 545 ms | ours |
| SIDEBOARD kick; snare; rim; claves | 64 Hz, 110 ms; 225 Hz; 1726 Hz; 2352 Hz, 32 ms | ours |
| SIDEBOARD low conga, high bongo; maracas; cymbal; guiro | 206, 624 Hz; 36 ms; 275 ms; 18 notches | ours |
| JACQUARD kick; tom; bell; cymbal | 57 Hz; 175 Hz; 816 Hz; 403 ms | ours |
| JACQUARD kick with its core full | starts 1.4 times as high as it ends | over 1.25, ours |
| LOOKING GLASS bell, an octave down | 281.6 Hz, from 563.1 | half, since the clock is |
| LOOKING GLASS, the first image of that bell | 36 dB under it | 34 dB, what holding each step makes |
| LOOKING GLASS hat, struck twice; snare, struck twice | not alike; the same to the sample | published; what a memory does |
| CASCADE kick; tom, both unbent | 50; 104 Hz | ours |
| CASCADE tom, a triangle: third harmonic over first | 0.109 | 0.111 |
| CASCADE tom's noise, two octaves up | 69 dB down; the filter shuts as the drum falls | a four-pole low-pass, published. 48 dB standing still |

Through the whole engine, the examples of 13 seconds: peaks at or under the Main strip's ceiling of -1 dB, -18 to -21 dB on average, silence
when nothing plays, 8 to 11% of one core of a shared machine, of which 1% is the engine alone. A voice costs 13 to 360 ns a
sample (the older drums, 12 to 235). All kits of all five were run: none has an offset, and the largest jump from one sample to the next in a drum
that rings is under 0.15, which is its stroke.

**Not the same with every block size.** The same song twice is the same to the bit. With blocks of 64 in place of 128 the engine puts a
note one sample aside now and then, and drums whose oscillators run on between hits then start elsewhere in their wave. BOOM and
CLUB do this too, and did before.

**Nobody has listened.** All of this was made and measured by a program.
