# The Eurorack builder

Open the Eurorack builder in the Library. Start with a patch or an empty case, add modules and connect them with cords. Play the result from a track.

The rack opens over the timeline. You can automate its knobs or assign controllers, and the song saves the rack. See [Studios as instruments](STUDIO-INSTRUMENTS.md) for track integration.

![A case with the module drawer open](pictures/eurorack-1280.png)

The original tests measured whether the patches produced sound, avoided clipping and stayed in tune where they tracked the key. The review did not include listening tests.

## The case

Start with one of six case sizes, from 1 × 84 HP to 4 × 126 HP, or enter your own dimensions. Set row width in HP and depth in millimeters. Each row has separate current limits in mA for +12 V, −12 V and +5 V.

Check the meters below the case for width, depth and current. Red indicates excess depth or current. The rack still plays. A module wider than the available space cannot be added. If you shrink a case, displaced modules remain marked below it until you move or remove them.

The panels are to scale. An HP is 5.08 mm, 14.55 px where a row is 368 px. A module's width follows from its panel, and its
panel from its declaration, so no width is typed by hand. Depth and current are made up, in the range real modules have.

A whole instrument stands in a case as one module, two rows tall or one, with its own face:
[Whole instruments](RACKS.md#whole-instruments). The numbers of every row are together at the foot of the case.

## The modules

One hundred, all engine parts. Search looks through names and descriptions. Drag one into a row, or click it to put it in the first
room there is. The cabinets', the matrix's and the west modules stand in the same case.

| Group | Modules |
|---|---|
| Control | ENVELOPE, SLOPES, LFO, FOLLOWER, KEYS, CUBE, TOUCH, CV ENVELOPE, QUARTERS, LATE LFO |
| Random | RANDOM, SAMPLE HOLD |
| Sequence | QUANTISER, CLOCK, SEQUENCER, TRIGGERS, BIG TRIGGERS, SPREAD BEATS, SWITCH, MANY TO ONE, ONE TO MANY, HAND DOWN, DIRECTOR, CHORD FINDER, RATCHET, DIVIDER |
| Utility | OFFSETS, GLIDE, LOGIC, MIXER, STEREO MIX, SCOPE, OUTPUT, AUX OUT, TRACK IN, SLOTS, GATE TOOLS, MOST AND LEAST |
| Model | BAR, SKIN, BELL, THROAT, PIPE; BOW, HAMMER, REED, LIPS, FOLD, JET, STRING, BODY, TUBE, WOOD, OPEN STRINGS, CROWD, DOOR STOP, CELLO, ANVIL, GRAND, TINE, CLARINET, TRUMPET, NEURAL |
| Filter | LADDER, STATE FILTER, DIODE FILTER, LOW PASS GATE, POLE MIXER, THREE PEAKS |
| Shape | VCA, FOLDER, RING, DRIVE, CRUSHER, PHASER, THREE BANDS, ECHO, SPRINGS, CUBE MIX, SUB OCTAVES, BUCKETS, FOUR FADES, WAVE CLOUD, TOP AND BOTTOM |
| Effects | every effect of the machine, by kind: [Effects as modules](RACKS.md#effects-as-modules) |
| Source | OSCILLATOR, COMPLEX OSC, HARMONICS, SWARM, NOISE, ENDLESS, MIXTURE, CHASER, DIGITAL NOISE |
| Voice | MONO32, ACID BOX, POLY SUB, DRUM88, KICK, SNARE, HATS |

BAR, SKIN, BELL, THROAT and PIPE are small models made here from resonators. Their inputs use the names the modeller's design
gives them: pitch, force, pressure, place, tension, size, damping. The others are the engine's own models, joined with square
jacks: [Models as modules](RACK-CUBE.md#models-as-modules).

CUBE, CUBE MIX, TOUCH, TRACK IN and SLOTS are in [A rack as a cube](RACK-CUBE.md), with the page's Cube and Slots drawers.

BUCKETS is the one delay inside a case: up to 85 ms, so a cord can sweep it, feed it back or carry its sound on. ECHO and
SPRINGS are longer, and come after OUTPUT.

SCOPE calculates a waveform from the patch using the held note, or A when no note is held. Use it as a preview. It does not sample live audio.

### When it is silent

If a key produces silence, read the message showing where the signal stops. Choose **Mend** to repair the routing (`rack.why`). To insert a module into a connection, hold the cable and select the module in the list. Use **Swap** to replace a selected module while retaining its cables and knob settings.

Run `node tools/rehearse.mjs patching` to exercise these tasks without opening the page.

### Which module does it

| To | Use |
|---|---|
| Swap filter slopes and shapes, sixteen of them | POLE MIXER |
| Put three resonant peaks on one sound, each with its own LFO | THREE PEAKS |
| Sweep notches, or many stages of phase | PHASER |
| Add octaves below a sound, or tones at the pitch divided by 1 to 24 | SUB OCTAVES, MIXTURE |
| Clip the top and bottom of a wave apart | TOP AND BOTTOM |
| Make one oscillator sound like five | WAVE CLOUD |
| Get metallic, clocked noise for cymbals and cowbells | DIGITAL NOISE |
| Have a tone that chases another, or one that rises for ever | CHASER, ENDLESS |
| Make a flanger, a chorus or a plucked string | BUCKETS, with a cord back to its input |
| Turn a signal upside down with a voltage | RING, OFFSETS |
| Fade through four sounds with one voltage | FOUR FADES |
| Set each stage of an envelope by a cord | CV ENVELOPE |
| Bring in vibrato late | LATE LFO |
| Have four sines a quarter turn apart | QUARTERS |
| Delay a trigger, compare two voltages, or toggle a gate | GATE TOOLS |
| Run a sequence backwards, back and forth or at random | DIRECTOR |
| Repeat a step quickly | RATCHET |
| Hold random pitches to a chord | CHORD FINDER |
| Pick the loudest or the lowest of four voltages | MOST AND LEAST |
| Step through eight inputs, send one sound to eight outputs, or pass a voltage down a line | MANY TO ONE, ONE TO MANY, HAND DOWN |

A rack is mono, so nothing in it pans. Each key held is a whole case, so a chord needs no module with four of a thing.

## A module of your own

NEW in the drawer. Its panel is drawn as you type.

```
use "euro"

# @module MY FOLD
# Folds what goes in.
def myfold(r, name)
  let m = unit(r, name, "SHAPE", 25, 40, 30, "#123456")
  let f = node(m, "f", "FOLD", {in: "IN"}, {out: "OUT"}, {fold: "FOLD"})
  dialed(f, "fold", 2, "x", 0, 10)
  return {input: jack(f, 0), out: jack(f, 0)}
end
```

`unit` takes the group, the depth, the current at +12 V and −12 V, and the plate's colour. A node's three maps name its inputs,
outputs and knobs on the panel. `dialed` gives a knob its start, unit and reach: `%`, `st`, `Hz`, `ms`, `s`, `oct`, `x`,
`beat`, `switch`, or names such as `SAW/PULSE`. The source is kept in the song with the rack.
[euro.spl](../ui/spl/libraries/modular/euro.spl) has the rest.

`capped(f, "fold", "lg", "red")` says how a knob looks. The panel widens to hold it, in whole HP.

- Size: `sm`, `md` or `lg`. A large one has numbers round it.
- Cap: `skirt`, `bar`, `dial`, `mini`, `black`, `pale`, `red`, `orange`, `yellow`, `green`, `navy` or `violet`.

A knob that does not say is small, with its drawer's cap. On the modules here the pitch or the cutoff is large, a resonance is
red, a drive orange, a decay green, and an amount a cord moves by is yellow.

## Limits

- One voice holds 512 instructions, 256 values and 32 filters. The page shows the instructions. The largest patch here takes
  463. A jack with no cord costs nothing. A module nothing listens to costs nothing.
- MONO32, DRUM88 and POLY SUB together are too many values for one voice. Put one of them on another track.
- A cord may make a loop: what comes back is one sample late ([RACKS.md](RACKS.md), Feedback).
- ECHO and SPRINGS stand at the end of a chain. They are the track's own echo and spring, so what is after them is not.
- Each key held is another whole case. The sequencers of two keys follow the same clock.

## CPU

A voice, on the computer it was made on, by `eurorack` 1.1 % of a core, `empty` 0.3 %, `acid` 0.7 %, `undertones` 0.7 %,
`swarm` 0.9 %, `plucks` 0.9 %, `semis` 1.0 %, `pipes` 1.0 %, `bells` 1.0 %, `drums` 1.4 %, `choir` 2.1 %,
`corners` 0.5 %, `shadow` 0.7 %.

Those with the engine's models, measured later on a busy machine where `eurorack` read 1.9 %: `scrapyard` 2.2 %,
`two-throats` 3.0 %, `nine-in-a-case` 4.9 %, `bowed-wood` 5.3 %.

## Where it is

| What | Where |
|---|---|
| The case: places, panels, what a row holds, a module of your own | `ui/os/core/rack-case.js` |
| The drawer, the rails, the scope | `ui/rack-case.js`, on the rack page `ui/rack-studio.js` |
| Empty jacks and fixed sums folded away before compiling | `lean` in `ui/os/core/rack-passes.js` |
| The modules | `ui/spl/libraries/modular/euro*.spl` |
| The patches | `ui/spl/racks/eurorack*.spl` |
| The effects as modules | `ui/os/core/rack-fx.js`, `euro-effects.spl` |
| The caps, scales and colours | `ui/kit/rack-faces.js` |
| Tests | `tests/eurorack.test.mjs`, `tests/browser/eurorack.mjs` |

It replaces the rig of Web Audio modules that was at this address.
