# The Sextant

Six sines that bend one another. FM with six operators, thirty-two algorithms and any of your own, played by a finger on six discs.
Open it from Racks: `rack:sextant`. It is a module too, so it stands beside others with cords in it.

**In ten seconds.** Press New sound. It makes one and plays it. Press Bells, Bass or Drums for one of that kind. Then pull a slider.

| You want | You do | What moves |
|---|---|---|
| Another sound | New sound, or a kind | A number is drawn; the same number is the same sound |
| Brighter, more metal, further away | One of nine sliders | Ratios, levels and rates. Its strip says what it stands at |
| Something quite different | Drag a disc onto another | What touches bends. What stands on the floor is heard |
| A slower bloom | Drag a handle of Brightness | That stage of every operator that bends |
| One operator | Tap its disc | Ratio, level, velocity, its own four stages |
| Every number | More, All settings | 146 of them, and voice files in and out |

The unit has KEYS too: high keys louder than low ones, or softer, 6 dB an octave at the end of its way. It is the slider LOW KEYS, HIGH on the face; it is a number of the module's, not of the voice.

Its 32 sounds are presets too: the arrows on the track's card step through them, and the card has Bright, Feedback, Metal, Time, Wheel and Level.

A slider goes back to its middle when let go. What it did is done, and one Undo takes it back.

On a phone the six discs, the partials and both graphs are on one screen. Tap a disc and its own settings take the place of the sliders.

## What the picture says

A disc is as big as its level. Its rim is the wave it gives: as many lobes as its ratio, bent by what leans on it. An operator out of
tune with the key has a rim that does not close. It is drawn in dots on an orange plasma panel (`DISPLAYS.md`): a whole rim is heard, a dotted one bends. The filling is how loud it is now. The ring at a disc's shoulder is feedback.

The partials are solid bars on the key's harmonics and two thin lines between them. Dim ones are what is left later in the note. Loudness and
Brightness run on a clock whose first tenth of a second has as much room as the rest.

## The sound

The voice is the FM6 of `src/stellate88/Fm6.cpp`: the old tables, eight-stage rates and levels, one LFO for all keys. In
`UnitSextant.cpp` it has more: any operator may bend any other (one that bends an operator above it is a sample late, as a wire round
a loop has to be); numbers change under a held key; each operator has a jack. Converter: `smooth` 0 is the old 12-bit grain, 1 is clean.

In: PHASE, BRIGHT, FEEDBACK, METAL, TIME, WHEEL, LEVEL. Out: the sound, and OP 1 to OP 6.

## By script

    rack.face name="SEXTANT" set={"op2.level": 70}
    rack.inside name="SEXTANT" run="sextant.make" args={family: "bells", seed: 77}
    rack.inside name="SEXTANT" run="sextant.move" args={what: "metal", by: 0.4}
    rack.inside name="SEXTANT" run="sextant.bend" args={from: 4, to: 1}

`use`, `make`, `move`, `ratio`, `bend`, `hear`, `loop`, `shape`, `copy`, `voice`, and `set` for a number.

## Where it is

| | |
|---|---|
| State, moves, new sounds | `ui/os/core/lab-sextant.js` |
| Its thirty-two sounds | `ui/spl/rooms/sextant.spl` ([content in SPL](SPL-CONTENT.md)) |
| The sums the pictures are drawn from | `ui/os/core/sextant-voice.js` |
| The page | `ui/sextant.js`, `ui/sextant.css`, `ui/kit/classics/sextant.js` |
| Rehearsal | `node tools/rehearse.mjs sextant` |
| Tests | `tests/sextant.test.mjs`, `tests/browser/sextant.mjs` |

## Measured

The page's sums are within 1.8 dB of the engine (4 dB where operators bend in a ring). The 32 sounds are within 1.6 dB of one another.
Of 168 new sounds in the rehearsal (Strange left out, since anything is), 146 were what their button said. No clicks but the strokes of drums and bars. A key costs about
2 % of one core of a slow machine, six keys 11 %.

## Not proved

Nobody has heard it. That a sound is good is judged by numbers alone: level, attack, decay, partials.
