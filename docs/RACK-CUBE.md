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

## Modules

| Module | What it gives |
|---|---|
| CUBE | the point as three voltages, X, Y and Z, with a circle of its own (ORBIT) every so many beats |
| CUBE MIX | eight inputs on the corners of a cube, and the mix at the point between them |
| TOUCH | how each key is played: pressure, the mod wheel, how fast it was let go |
| TRACK IN | another track's sound, how loud it is, and a gate |
| SLOTS | the Neural 9's other slots, as one signal |

Patches: Eight corners has a cube with a path round it. Shadow is a chord another track opens; choose the track under Slots.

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

- A rack as an insert that is always on. TRACK IN with a held key is the nearest.
- A jack for each other slot, and joints between models such as a string on a body. Both wait for the new Neural 9
  ([MODELLER.md](MODELLER.md)).
- A cube whose corners are eight studios, such as eight settings of STELLATE 85. The corners are one rack's.

## Where it is

| What | Where |
|---|---|
| The corners | `ui/os/core/rack-cube.js` |
| Mixing them, and pressure and wheel as voltages, before compiling | `ui/os/core/rack-passes.js` |
| The drawers | `ui/rack-cube.js` |
| The modules | `ui/spl/libraries/modular/euro-cube.spl` |
| Another track's sound in a live voice | `lvSide` in `src/stellate88/Micro.cpp`, `Synth.cpp` |
| Tests | `tests/rack-cube.test.mjs`, `tests/browser/rack-cube.mjs` |
