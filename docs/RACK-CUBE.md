# A rack as a cube, and in a Neural 9

Two buttons on every rack's page, cabinets and Eurorack alike: Cube and Slots.

![A Eurorack case with its Cube drawer open](pictures/rack-cube-1280.png)

Nobody has listened to any of this yet. The tests measure it.

## Cube

A cube is eight patches of one rack, one on each corner. The point between them says how much of each is heard. A knob that
differs between corners is mixed. A cord that is only at some corners is turned up and down.

- Make a cube starts with eight the same. Pick a corner and the panels show it. A knob or a cord changed there is changed at
  that corner only. Modules are at every corner.
- Vary the knobs moves this corner's knobs at random, as many as the voice has room for. It leaves levels, pitches and
  counts of beats alone.
- Drag the point, use X, Y and Z, or choose a path and how long it takes to each corner. The green ring is where the newest
  voice is.
- The point is the operator's X, Y and Z, the same three as a wave cube's. Its LFOs, lanes and controllers move this too, each
  voice by itself.

A switch, and a few settings a voice reads once, cannot be mixed. Changing one changes it at every corner. A cube does not
crossfade eight sounds: the mix is in the knobs and cords, so halfway between two pitches is a pitch halfway, not two notes.

## Slots

A rack is one slot of its track's Neural 9. The drawer sets the other three:

- Sound: a wave, or any other rack in the song. So a Neural 9 can be four racks.
- Heard: the slot's own level.
- Into the rack: how much of it comes out of the SLOTS module, to be filtered, folded or patched anywhere. It works with Heard at 0.
- Rack does: what the rack does to the slot, by the Neural 9's own modes: phase, ring, subtract, excite, fold, follow.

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
| SLOTS | the Neural 9's other slots, as one signal |

Patches: Eight corners has a cube with a path round it. Shadow is a chord another track opens; choose the track under Slots.

## Models as modules

The engine's models stand in a case beside everything else: BOW, HAMMER, REED, LIPS, FOLD, JET, STRING, BODY, TUBE, WOOD,
OPEN STRINGS, CROWD, DOOR STOP, CELLO, ANVIL, GRAND, TINE, CLARINET, TRUMPET, and NEURAL 9, a whole Neural 9 patch whose PATCH
knob picks which. Each input is a knob and a jack.

![Two folds and a tube, joined](pictures/rack-models-1280.png)

A square jack is a joint. A cable between two of them is not a signal: each end feels the other, as a string feels a bow. A joint
goes only to a joint. One joint takes several, so two folds share a tube.

A rack with models in it is played as a Neural 9 patch: the rack is one slot, each model another. Cables back into the rack are
eight at most, and arrive a block late. The corners of a cube hold the models' knobs and joints too.

Patches: Bowed wood, Scrapyard (a cube of materials under one hammer), Two throats, Nine in a case, Sympathy.

A Neural 9 patch can name a rack of the song: `{"unit": "rack", "config": {"design": "SHADOW"}}`. The song keeps the name, and the
engine is sent the rack.

## In SPL

```
let corners = [{}, {"ladder.cut.v": 9}, {}, {}, {}, {}, {}, {"ladder.cut.v": 2}]
design.cube value={corners: corners, at: [0, 0, 0], path: {corners: [0, 1, 7], beats: 2}}
```

Corner K counts from 0: 1 is X, 2 is Y, 4 is Z. `cords` is a list of eight lists of cords, when they differ. A knob is said once
unless it differs. `at` and `path` are how it starts; after that they belong to the track's sound.

## Limits

- A voice holds 256 values. A knob that differs at one corner takes two, at all eight up to fourteen. When there is no room, the
  change is refused and the page says so.
- TOUCH takes one of the rack's twelve controller slots for each jack it has, from the last. If all twelve are used, it reads 0.
- SLOTS gives the other three as one signal, not three. They arrive as phase, so past 100 % in all they wrap.
- TRACK IN is mono and one block late.
- Pressure for each note works from MIDI poly pressure. Splitting MPE by channel is the engine's, and is not here.

## Not done

- A jack for each of the track's other slots. SLOTS gives them as one signal.
- The slots and joints inside NEURAL 9 as jacks. It has its input, tune, X, Y, Z and two outputs.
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
