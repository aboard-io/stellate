# Working with the modeller

Use a NET patch to connect sound generators and signal processors. The first example lets a reed drive a cello string. Section 2 puts the patch in a song. Section 8 covers a new unit and section 10 shows how to test it.

NET patches use JSON. For the SPL instrument graph see [BUILT](INSTRUMENT.md). For a physical object in the Room see [Making instruments](INSTRUMENTS.md).

[The design record](MODELLER.md) explains the tradeoffs. The implementation lives in [Unit.h](../src/stellate88/Unit.h), [Joint.h](../src/stellate88/Joint.h), [Graph.h](../src/stellate88/Graph.h) and [Net.h](../src/stellate88/Net.h).

**Five terms describe the patch.**

- A **unit** is one model or signal block: a string, a reed, an envelope.
- A **cable** carries a signal one way, from an output to an input.
- A **joint** ties two ports. Force goes one way and movement comes back, in the same sample.
- A **patch** is units in slots, with cables and joints. A **cube** is up to eight patches, and each note has a place in it.
- **NET** is the operator that plays a patch.

## 1. A patch

```json
{"v": 2, "name": "REED ON A CELLO",
 "slots": [
   {"unit": "reed"},
   {"unit": "cello"},
   {"name": "wobble", "unit": "lfo", "set": {"rate": 5}}],
 "cables": [
   ["note.press", "reed.breath", 0.3],
   ["wobble", "cello.tune", 0.004]],
 "joints": [
   ["reed.mouth", "cello.contact", "turn"]]}
```

- **slots**: up to 16. `name` is the unit's name unless you give one; two of the same unit need names. `set` gives inputs in their own units. `level` (0 to 4, usually 1) and `pan` (-1 to 1) say how it is heard. `config` is for what cannot change while it sounds, such as how many strings there are.
- **cables**: `[from, to, amount]`. `from` is `slot.output` (or just the slot, for its first output) or one of the note's values below. `to` is `slot.input`, `slot.level` or `slot.pan`. An amount of 1 moves the input over its whole range.
- **joints**: `[slot.port, slot.port, kind, {settings}]`. See section 3.

A slot is heard at `level` 1 if you say nothing, except a player such as a bow, reed or hammer, which makes no sound of its own. Set the string to 0 to hear only the body it shakes.

What a note gives, as the start of a cable:

| Name | What it is |
| --- | --- |
| `note.vel`, `note.lift` | How fast the key went down, and came up: 0 to 1. Into a slot the track has once, `note.vel` is the last note struck |
| `note.press` | How hard it is held: 0 to 1 |
| `note.slide` | Where the finger is along the key: -1 to 1, 0 in the middle |
| `note.bend` | The bend, 1 for 48 semitones. The note's pitch already follows it |
| `note.dpress`, `note.dslide`, `note.dbend` | How fast each of those is moving |
| `note.key`, `note.gate`, `note.age`, `note.random` | The key, whether it is down, its first four seconds, one throw of the dice |
| `knob.x`, `knob.y`, `knob.z` | The operator's X, Y and Z |
| `song.beat`, `song.bar`, `song.tempo` | A ramp from 0 to 1 over each beat and each four beats, and the tempo, 1 for 240. The first two run on when the song is stopped |
| `in.audio` | The operators that modulate this one |

The players (`bow`, `reed`, `lips`, `fold`, `jet`) and the hammer follow the key's velocity without a cable. `touch` on a player says how much, 0 for not at all. The bow also listens: it leans in when the string slips twice a cycle, or only slides, and eases off when the string is held fast. It leans up to sixteen times its own weight, so it can bow a bell or a plate as well as a string; the heavier the thing, the longer it takes to speak.

A tube has two ends to play. Reeds, lips and folds shut the end they blow: join them to `tube.mouth`. A jet blows across an open one: join it to `tube.edge`, and the tube is then open at both ends, as a flute is, and in tune. Use one or the other. A body held hard against either end can load the tube so much that nothing speaks; join it with a `spring`.

## 2. Putting it in a song

From SPL, on the selected operator:

```spl
design.net net={v: 2, name: "TWO FOLDS", slots: [{name: "left", unit: "fold"}, {name: "right", unit: "fold", set: {tune: 7}}, {unit: "tube", level: 4}], joints: [["left.mouth", "tube.mouth"], ["right.mouth", "tube.mouth"]]}
```

In the song's JSON the operator is `{"type": "NET", "net": {...}}`. Without `net`, `wave` picks a shipped patch.

The engine's commands: `net.units` gives every unit with its inputs, outputs and ports, which is what an editor draws from. `net.check` says whether a patch plays, why not, and its slots a voice. `net.library` gives the shipped patches.

## 3. Joints

Joints go between two **line** ports (a string, a body, a tube: they ring by themselves), or a line port and a **law** port (a bow, a reed, a hammer: they play).

| Kind | What it does | Settings |
| --- | --- | --- |
| `hold` | The two move as one. A bridge on a body, a hammer on a string | `amount`: 0 apart, 1 rigid, between them a slipping grip that loses energy |
| `spring` | As `hold`, through something soft | `stiff` 0 to 1, `loss` 0 to 1 |
| `turn` | One's movement is the other's force. Air on a string, lips on a gong | `ratio`: how strongly |

All of them take `amount` and `ratio`. `ratio` works as a lever or a piston does: more force, less movement. Use `turn` between a mechanical port and an acoustic one; it is also what lets a reed play a string. If a joint is silent or chokes, change `ratio` first: it matches a light thing to a heavy one.

No joint makes energy. What the players put in goes out as sound and heat or stays in the units, and `build/s88graph books` checks it to the rounding of the numbers, with everything moving.

Several players may share a port. They are solved one after another, each feeling the last.

## 4. Lives

| `life` | What it means |
| --- | --- |
| `note` | Starts afresh with each note |
| `player` | Goes on through a slur: a bow keeps its place and speed |
| `instrument` | Stands once for the track. Every voice drives it and hears it, and it rings on after them |

A unit has a life of its own (a bow is `player`, `open_strings` is `instrument`), and a slot may ask for another. A joint from a note's unit to an instrument's costs a third of a millisecond each way and loses nothing. So eight voices on a piano's open strings pay for one set of strings.

A player may be `instrument` too: one bow, motor or press for every note's string. It has no note of its own, so its pitch is 440 Hz (set `tune`), its velocity is full, and it plays for as long as anything sounds.

## 5. Changing a patch while it sounds

A patch is data and may change at any time. If only numbers changed, they glide. If units, cables or joints changed, what is gone fades out over 10 ms, what stays goes on ringing, and what is new fades in. The string is not struck again.

A unit is the same one if its slot's `name`, `unit`, `config` and `life` are the same. So keep the names of slots when you edit.

## 6. A cube

```json
{"v": 2, "name": "FINGER CUBE",
 "cube": [
   {"slots": [{"unit": "bow"}, {"unit": "string"}],
    "joints": [["bow.hair", "string.contact"]]},
   {"slots": [{"unit": "bow"}, {"unit": "string", "level": 0}, {"unit": "body", "set": {"shape": 3}, "level": 3}],
    "joints": [["bow.hair", "string.contact"], ["string.bridge", "body.mount"]]}],
 "place": [0, 0, 0],
 "paths": [["note.slide", "x", 1], ["knob.x", "x", 1]]}
```

One, two, four or eight corners, along x, then y, then z. All the corners are made into one patch with everything any of them has, so a slot with the same name and unit in two corners is one unit, and its numbers move between them. What a corner lacks is silent there, and a unit that is silent and joined to nothing costs nothing.

`paths` move a note's place, so every note may stand somewhere else.

## 7. A patch in a slot

The unit `nest` takes a patch as its `config`, up to three deep. It has an input, two outputs and three knobs. It has no ports: joints do not reach into it, and it may not hold units of the instrument's life.

The unit `rack` plays a voice design, a [rack](RACK-CUBE.md), in a slot. In a song its `config` may be `{"design": "NAME"}`: the page puts the design in before the engine sees it. Inputs `in.1` to `in.8` and outputs `out.1` to `out.8` are the rack's receives and sends. `key` is the track it hears, `x`, `y`, `z` its cube's point, `1` to `12` its controllers. In a cube of patches, a later corner's slot with no `config` has that of the first corner's slot of the same name and unit.

A USER insert may hold a patch as its `net`. It plays always, `in.audio` is the track it is on, and its twelve knobs and point arrive as `knob.1` and on.

## 8. Adding a model

One file, and one word in a list.

1. Write `src/stellate88/UnitThing.cpp`. The whole of [UnitDoorstop.cpp](../src/stellate88/UnitDoorstop.cpp) is an example, under a hundred lines, with one audio input, one port and the energy accounts. It is built and tested.
2. End it with a line of its own, `S88_UNIT(thing)`. Nothing else is to be changed: both builds read those lines out of `src/stellate88/Unit*.cpp`.

In `control()`, `Block::song` says where the song is: `beat` in quarter notes at the block's first sample, `step` a sample, `bpm`, and `running`. A machine that should turn with the song follows that to the sample.

It is then in every patch, in `net.units`, and in the tests, which make it, play it, and check that it stays finite and allocates nothing.

What you write:

- **The declaration**: name, one line about it, inputs, outputs, ports, needs, life. An input has a unit, a range, a default, a rate and a curve. Use the common names where they fit: `push`, `tune`, `decay`, `bright`, `place`, `size`, `force`, `speed`, `breath`, `tension`.
- **`make`** builds one, off the audio thread. All memory is taken here.
- **`reset`**, then **`start`** when a note begins. `slur` in it means the last note goes on.
- **`control`**, once every 16 samples or fewer: read the control inputs, work out coefficients. No allocation, no lock, and only `s88m::` maths, so that the browser and the plugin agree.
- **`end`**, every sample: the sound. Audio inputs are in `in`, ready to use.

With ports there is one more, **`begin`**, before the joints are solved. A line port says there how it will answer: `line[p].f0`, its flow if nothing pushes, and `line[p].Y`, how much each unit of effort adds. If `Y` changed, set `lineMoved`. In `end`, `effort[p]` holds what the joints decided. A law port has `law(p, line)` in place of that: it is shown the line and returns the effort. `flow` times `effort` is power, so keep both in real units.

For anything that rings in modes use `ModeBank.h`. It keeps each mode as energy, so changing its pitch, size or weight while it sounds cannot add any.

A fitted instrument whose code has its own shape needs none of this to be used: every kind and model is already a unit, named `KIND:MODEL`, such as `WIND:ALTO`. The bowed strings (`PHYS:VIOLIN` to `PHYS:ARCO BASS`) have a `contact` port as well.

## 9. The finger

`Expr.h` holds the four values a note carries, `bend`, `press`, `slide` and `lift`, with their speeds. The engine fills one for each voice in one place, `Engine::expression` in `KindVoice.cpp`. Everything above reads it from there.

## 10. Testing

    build/s88graph [name]     # the units, the energy accounts, the joints, the lives, the cube
    build/s88net [name]       # the same through the engine: songs, edits, slurs, allocation
    build/s88graph --play '{"slots": [...]}'   # a patch's level and pitch at three keys
    build/s88graph --time     # what each unit costs

The patches in this guide are read from it and checked by `s88net`.

To hear or measure a patch outside the Studio, give it to `s88play`. Every field but the operator's type has a default that sounds:

    echo '{"sr":48000,"jobs":[{"out":"a.wav","secs":2,"notes":[[0.05,57,100,1.5]],"patch":{"ops":[{"type":"NET","wave":2}]}}]}' > a.json
    build/s88play a.json

A `net` in a job is the patch itself, as an object. A bowed or blown patch takes a tenth of a second or more to speak, so render at least a second.

## A wooden body

`wood` is a body with hundreds of modes, for anything that sounds too smooth. It belongs to the instrument, so all voices share it. Play into it by a cable to `wood.push`, where an amount of 1 is the sound as it comes. Join its `bridge` to a string's `bridge` and its eight lowest modes load the string. `size` 2 is an octave lower, and it can move during a note. The two outputs are the two ears.

It has the bodies of the violin, viola, cello and bass. Any other is a table of modes, `[hz, Q, height, side]`, up to 500:

```json
{"v":2,"slots":[{"unit":"string","level":0},{"unit":"hammer"},{"unit":"wood","config":{"modes":[[98,22,1],[190,30,-0.8],[225,34,0.7,0.2],[410,36,-0.6,-0.3]]}}],"cables":[["string","wood.push",1]],"joints":[["hammer.head","string.contact"]]}
```

When a cable carries the sound, set `heard` to 0, or the joint is heard as well. The patch CELLO IN WOOD does this. The bowed strings also have a port `bridge` now, beside `contact`: join a body, open strings or a mute there and the bow plays on.
