# A rack as a cube, and in a NEURON

Use **Cube** to vary one rack between eight settings. Use **Slots** to combine it with three other sources on a track. Both drawers apply to cabinets and Eurorack.

This chapter uses the historical NEURON terminology for the rack implementation. The SDK exposes a separate [Quartet interface](../kits/song-kit/SKILL.md) for mixing four sources.

![A Eurorack case with its Cube drawer open](pictures/rack-cube-1280.png)

The original tests measured signal behavior. The review did not include listening sessions.

## Cube

Each corner stores a patch of the same rack. Moving the point adjusts how much each corner contributes to the knob values and cable levels. A cord present at only one corner fades in as the point approaches it.

1. Choose **Make a cube** to copy the current patch to all eight corners.
2. Select a corner. Edit its knobs and cords, or choose **Vary the knobs** to randomize as many controls as the voice can hold. Randomization preserves levels, pitches and beat counts. All corners share the same modules.
3. Drag the point, adjust X, Y and Z, or choose a path and set the travel time to each corner. The green ring marks the position of the newest voice.
4. For independent motion per voice, assign LFOs, automation lanes or controllers to the operator's X, Y and Z destinations. These are the same axes as a wave cube.

The engine interpolates parameters before generating sound. Halfway between two pitches you hear one intermediate pitch. Switches and settings read only at voice start apply to all corners.

## Slots

A rack is one slot of its track's NEURON. The drawer sets the other three:

- Sound: a wave, or any other rack in the song. So a NEURON can be four racks.
- Heard: the slot's own level.
- Into the rack: how much of it comes out of the SLOTS module, to be filtered, folded or patched anywhere. It works with Heard at 0.
- Rack does: what the rack does to the slot, by the NEURON's own modes: phase, ring, subtract, excite, fold, follow.

From another track picks what the TRACK IN module hears: that track before its fader and its mute. With it a rack is an effect on
another track, or is opened by how loud it is. It runs while a key is held here, so hold a long note.

## As an effect

Slots, As an effect, Put it on: the rack hangs on that track as one of its inserts, always playing, with no key held. TRACK IN
is then the track it is on, and what the rack puts out is what the track becomes. Its key is the track's newest note. The
twelve knobs of the insert are X, Y, Z and the rack's own. The track's insert menu has the song's racks too, under Racks.
It is the same rack: a knob
turned here is turned there. Opening another patch on this track leaves the effect as it was. Sympathy is a patch made for this.

## Modules

| Module | What it gives |
|---|---|
| CUBE | the point as three voltages, X, Y and Z, with a circle of its own (ORBIT) every so many beats |
| CUBE MIX | eight inputs on the corners of a cube, and the mix at the point between them |
| TOUCH | how each key is played: pressure, the mod wheel, how fast it was let go |
| TRACK IN | another track's sound, how loud it is, and a gate |
| SLOTS | the NEURON's other slots, as one signal |

Patches: Eight corners has a cube with a path round it. Shadow is a chord another track opens; choose the track under Slots.

## Models as modules

The engine's models stand in a case beside everything else: BOW, HAMMER, REED, LIPS, FOLD, JET, STRING, BODY, TUBE, WOOD,
OPEN STRINGS, CROWD, DOOR STOP, CELLO, ANVIL, GRAND, TINE, CLARINET, TRUMPET, and NEURON, a whole NEURON patch whose PATCH
knob picks which. Each input is a knob and a jack.

![Two folds and a tube, joined](pictures/rack-models-1280.png)

A square jack is a joint. A cable between two of them is not a signal: each end feels the other, as a string feels a bow. A joint
goes only to a joint. One joint takes several, so two folds share a tube.

A rack with models in it is played as a NEURON patch: the rack is one slot, each model another. Cables back into the rack are
eight at most, and arrive a block late. The corners of a cube hold the models' knobs and joints too.

Patches: Bowed wood, Scrapyard (a cube of materials under one hammer), Two throats, Nine in a case, Sympathy.

A NEURON patch can name a rack of the song: `{"unit": "rack", "config": {"design": "SHADOW"}}`. The song keeps the name, and the
engine is sent the rack.

## In SPL

```
let corners = [{}, {"ladder.cut.v": 9}, {}, {}, {}, {}, {}, {"ladder.cut.v": 2}]
design.cube value={corners: corners, at: [0, 0, 0], path: {corners: [0, 1, 7], beats: 2}}
```

Number corners from 0 to 7. The X, Y and Z bits have values 1, 2 and 4. For example, corner 5 sets X and Z. If the wiring varies, `cords` contains eight lists, one per corner. Specify a shared knob once. The initial `at` and `path` values become part of the track sound.

## Limits

- A voice holds 256 values. A knob that differs at one corner takes two, at all eight up to fourteen. When there is no room, the
  change is refused and the page says so.
- TOUCH takes one of the rack's twelve controller slots for each jack it has, from the last. If all twelve are used, it reads 0.
- SLOTS gives the other three as one signal, not three. They arrive as phase, so past 100 % in all they wrap.
- TRACK IN is mono and one block late.
- Pressure for each note works from MIDI poly pressure. Splitting MPE by channel is the engine's, and is not here.

## Not done

- A jack for each of the track's other slots. SLOTS gives them as one signal.
- The slots and joints inside NEURON as jacks. It has its input, tune, X, Y, Z and two outputs.
- A rack with models sets no level from its own print, which cannot hear them. It is given a fixed gain.
- A cube whose corners are eight studios, such as eight settings of STELLATE 85. The corners are one rack's.

## Where it is

| What | Where |
|---|---|
| The corners | `ui/os/core/rack-cube.js` |
| Mixing them, and pressure and wheel as voltages, before compiling | `ui/os/core/rack-passes.js` |
| The drawers | `ui/rack-cube.js` |
| The modules | `ui/spl/libraries/modular/euro-cube.spl`, the models `euro-units.spl` |
| A rack as a patch: the one place that writes the format | `ui/os/core/rack-net.js` |
| The models' inputs, outputs and joints, from the engine | `ui/os/core/net-units.js`, made by `tools/net_units.mjs` |
| A rack as a slot, a patch as an insert | `UnitRack.cpp`, `NetInsert.cpp` in `src/stellate88` |
| Another track's sound in a live voice | `lvSide` in `src/stellate88/Micro.cpp`, `Synth.cpp` |
| Tests | `tests/rack-cube.test.mjs`, `tests/rack-net.test.mjs`, `tests/browser/rack-cube.mjs` |
