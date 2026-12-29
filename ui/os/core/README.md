# core: the commands' core

`S88VideoScore` holds the modules, sockets, controls and pictures made from the video desk SPL.

The command registry, what is in front, the tables, the transport, and files. No drawing, no DOM: it runs
headless (`tests/core.test.mjs`).

## Public API

- **`S88C`**: the command registry. Every action a person can take is a command.
  - Defining: `def(spec)`, `defs(scope, list)`, `need(name, test, says)`.
  - Running: `exec(id, args)`.
  - For any page: `describe(id, args)` (a control as data) and `act(id, args, value)`.
  - Asking: `all()`, `get(id)`, `can(id, args)`, `whyNot`, `needsOf`, `labelOf`, `tipOf`, `range`, `getValue`.
  - `forKey(key)`, `lint()`, and `bind(id, args)` (a control's options).
  - `fmt`: how a value reads everywhere (`pct`, `ms`, `db`, `signed`, `pan`).
  - A command's shape is in `ui/types/commands.d.ts` (`CommandSpec`).
- **`S88Menu`**: the menu tree. Every command and setting at one place, and what is on any number of knobs and pads there
  (docs/GRAPH.md).
- **`S88App`**: the commands' shared logic (package app). The core puts in what is in front: `tr()`, `patch()`, `selectTrack(t)`, `selectPad(pad, openStrip)`, `drumFace(track, k)`, `inserts(track)`, `padName(track, k)`, `padShort(track, k)`.
- **`S88State`**: what is selected and shown, in one store, declared with its shape (`SHAPE`, `U`, `check()`, `reset()`). Not the song.
- **`S88D`**: the tables: operator types, algorithms, filters, inserts, mangles, effects ... It prefers the engine's own.
  `normalize(song)`.
- **`S88Transport`**: the transport as a statechart (`initial`, `next`, `fromEngine`, `STATES`, `EVENTS`).
- **`S88Micro`**: the DSP-88's microcode (spec 49): its instructions (`OPS`, held to the engine's by s88micro),
  `verify(prog)` (the engine's checks and price), `listing(prog)`, and `compile(graph)`: DESIGN's patch of nodes
  (`NODES`: IN, OUT, KNOB, filters, DELAY, LFO, ...) to a program, the song's `micro`.
- **`S88MicroWasm`**: pure zero-dependency binary WebAssembly emitter compiling verified straight-line DSP-88 programs
  (`canCompile`, `emit`, `compile`) into `.wasm` modules instantiated via `WebAssembly.Module` + `WebAssembly.Instance`
  (optional `v128` SIMD128 mode via `{ simd: true }`, zero `eval`/`MAP_JIT`, AudioWorklet & iOS Safari safe).
- **`S88Hosts`**: a studio or a rack as a track's instrument (docs/STUDIO-INSTRUMENTS.md): what each keeps in the song, its
  knobs for lanes and controllers, and the parts a studio of several plays the engine as (`expand`).
- **`S88ControlSurface`**: what a surface of knobs and pads and the menu tree say to each other (docs/CONTROLS.md): `declare` (what
  it has), `view` (all there is to show, light and say, frozen), `send` (a touch, a turn, a pad, as a command), `lights`. No drawing.
- **`S88LabStore`**: the labs' working state, one for all of them: `song.labs.NAME`, or a track's instrument. A lab says its
  settings by name (`setting`, `keys`) and its acts; `change` and `ops` do one, `acts` finds what a hand did as commands, and
  `page` is how a lab's page runs them. Each lab is a file, `lab-*.js`; its commands are in `ui/os/app/lab-*.js`.
- **`S88DronePlayer`**: the drone's sound while no track plays it (`start`, `stop`): an engine of its own that follows the song's drone.
- **`S88MachineBuilder`**: Machine Builder: what stands on its plate, built-in mechanisms and Room clockwork machines, and what the engine is given (`spec`, `track`, `keep`, `fromRoom`).
- **`S88MachinePlate`**: that plate as shapes: what turns what and how fast (`plate`), where a part fits (`fit`), what is in its way (`room`). No movement.
- **`S88Lab85`** (`lab-s85.js`): the STELLATE 85 as a lab, which is how it stands in a rack: its state (what the keys play,
  whether its piece or a pattern of it goes with the song, the piece), its acts, and `tracks(state)`, its four parts as
  tracks for the engine.
- **`S88MachinePlayer`**: its sound while no track plays it (`start`, `stop`, `pluck`), an engine of its own as the drone has.
- **`S88WestLab`**, **`S88SynthbookLab`**, **`S88RackPlayer`**: the racks of the West Distributor and the Synthbook, each on a track, and the notes they are held by.
- **`S88LabTakes`**: the sounds the labs share, in this window only. **`S88VisualLab`** (lab-visuals.js): a picture and its steps, what can move their settings, and the looks.
- **`S88LabBenches`**: the Radiophonic Bench and the Chord Harp: what they are set to and how they sound.
- **`S88SeqKit`**: what the four unruly sequencers share: their seed, bars and range, the notes in the key, and one way to define such a lab (docs/UNRULY.md).
- **`S88SextantVoice`**: the Sextant's sums as its page sees them: envelopes, waves, partials and loudness, to draw and to level by.
- **`S88Sextant`**: the Sextant's settings, its thirty-two sounds, what a word does to them, and how a new one is made (docs/SEXTANT.md).
- **`S88LifePlay`**: Life Lab's grid as a LIFE Sub's box, its notes, and the grid played round and round.
- **`S88Yard`**: what stands in the Yard and its settings, as they are kept in the song (docs/YARD.md).
- **`S88YardWorld`**: the Yard's world, moved by Rapier, and the notes it gives.
- **`S88YardPlayer`**: the Yard's own clock and voice, apart from the song's.
- **`S88DrumBeats`** reads the drum machine beat books for the Room and the rack.
- **`S88DrumMachines`**: the drum machines' voices as kits: which modelled drum each pad plays, and its name.
- **`S88RackPasses`**: what a rack's knobs, matrix and corners become before it is compiled (`prepare`).
- **`S88NetUnits`**: the engine's units as the page draws them, made by tools/net_units.mjs: each one's inputs, outputs and joints, and the shipped patches.
- **`S88RackFx`**: an effect as a module of a rack (docs/RACKS.md, Effects as modules): every insert and microcode effect
  read from its own description, its knobs, jacks, panel and price, and the limit on heavy ones.
- **`S88RackNet`**: a rack among the engine's models (docs/RACK-CUBE.md): a model's module, and the rack with its models as one
  NEURON patch (`netOf`). The one place that writes the patch format for a rack.
- **`S88RackMatrix`**: a rack's matrix switches (docs/MATRIX-CABINET.md): sliders, sides, links, and what each line joins.
- **`S88Wholes`**: a synth with a face of its own as one module of a rack (docs/RACKS.md, Whole instruments): which there are, their
  jacks, their own program beside the rack's, their size in a case, and one put in, taken apart or set to another of its programs
- **`S88RackLabs`**: a lab as a module of a rack, each module with a state of its own: what it is set to, one turn of its face as the ops for one
  step, a command of the lab done to it, what its unit in the engine is told, and what that unit says back for its face to draw.
- **`S88RackTracks`**: a drum machine as one module of a rack: its kit and beat kept in the track (`units`), given an engine track of
  their own when the song goes to the engine, and any track command done to one of them (docs/RACKS.md, Whole instruments).
- **`S88RackPresets`**: the presets of a rack, a drawn synth or a drum machine (docs/RACKS.md, A rack as an instrument): those that came
  with it and your own, which one a track began from, and whether anything was turned since.
- **`S88RackCase`**: a rack's Eurorack case (docs/EURORACK.md): its rows, HP, depth and supply, where its modules stand, what a
  module of your own is, and the layout of every panel from what its module declares.
- **`S88RackCube`**: a rack as a cube (docs/RACK-CUBE.md): eight patches at its corners, one seen and edited at a time.
- **`S88Racks`**: a rack as data (docs/RACKS.md): its modules, jacks and knobs read from a design (`rackOf`), and the edits
  that wire, turn, add, move and remove them (`editOps`, `mountOps`). The `design.*` commands and the Studio's rack page share it.
- **`S88MicroFrame`**: the microcode's frame instructions (spec 49.6): spectra on a hop (FFT, IFFT, the bin
  instructions), convolution (CONV, the convolver), the factory's impulses; `S88Micro`'s verifier and machine call it.
- **`S88Pix`**: the VSE-88's pixel microcode (spec 43.20): its instructions (`OPS`, held to the chip's by
  vse88.test.mjs), `verify`, `cost`, `encode` (the chip's integers), `run` (one pixel, as the chip gets it),
  `listing`, and `compile(graph, name, kind)`: VIDEO EFFECT and WIPE DESIGN's patch to a USER source, effect or wipe;
  the machine's own as patches (`GEN_OWN`, `FX_OWN`).
- **`S88Note`**: MANGLER DESIGN's note microcode (spec 49): its instructions (`OPS`, held to the engine's by
  note.test.mjs), `verify`, `run` (one note, as the engine runs it), `listing`, `hash32` (the engine's dice), and
  `compile(graph, name)`: the patch to a USER mangle that changes each note (OUT) or makes one a step (MAKE); the
  machine's own as patches (`OWN`).
- **`S88Spl`**: SPL, the Stellate Programming Language (spec 53): `parse(src)` and `run(src, host)`, a script of the
  core's commands by id with LET, REPEAT, IF, SAY and reads of the song; the host gives the commands and the song.
- **`S88SplFmt`**: the canonical SPL v1/v2 formatter (`format(src, opts)`), comment-preserving, string-safe, and idempotent.
- **`S88SplLint`**: the linter (`lint(src, host)`): what is wrong or left over in a script, by line, with nothing run. The same rules in the editor and in `npm run spl -- lint`.
- **`S88Mangle`**: a mangle written in SPL (spec 55): `read`, a `mangle NAME ... end` block of formulas into MANGLER
  DESIGN's graph (the FORMULA node's parser, the note's words); `text`, a design's graph back as its block.
- **`S88Game`**: a small game written in SPL, `game NAME ... end` (ui/docs/spl-games.md): `read` its actors, tiles, rules
  and levels, `row` and `text` for a path, `world` and `meet` for who meets what at a pace. No clock and no drawing.
- **`S88SplBands`** allocates vector registers for SPL filter banks, level followers, rotations and stereo mixes.
- **`S88Effect`** compiles an `effect NAME ... end` block to DSP-88 microcode (spec 74). Programs can use
  block operations, SAMPLE regions (one at each rate its `oversample` blocks ask for) and up to 16 knobs. Tests compare scalar programs with plain SPL
  through `reference` and vector programs with the engine through `microRun`.
- **`S88TapeHeads`** is what can be wrong with a head of the Tape Table and how each looks (docs/TAPE-HEADS.md): the settings and
  their starting points, and its shapes, as numbers.
- **`S88TapePath`** is the way of the Tape Table's tape (docs/TAPE-TABLE.md): one closed line, threaded and pulled tight round its posts
  and logs, over its hooks, and never through anything. `solve(things)`, `point(path, s)`, `nearest(path, x, y)`, `clear(table, was)`. The commands and the picture share it.
- **`S88Ending`** (ending.js) says how long what was made in a lesson is heard once a step is done: to the end of the time round, once
  more whole, and on to the next step on a bar line; a busy hand is waited for. Pure: `long`, `next`, `read`.
- **`S88TapeTime`** is the Tape Table in time: the stretches of the loop as lengths of music, and a head kept so many sixteenths after
  another, by where it stands.
- **`S88Path`** draws an effect's signal path from what `S88Effect.read` made of it (spec 74.3): `graph(read)`, its boxes,
  wires and groups, each box a line of the script; `layout(graph, width)`, where they go in a column. No drawing here.
- **`S88PNG`**: the song as a floppy PNG: `exportSong`, `importSong`, the picture, `deflate` and `inflate`.
- **`S88Fm`**: FM6 and FM4's voices as bank files (spec 70): `parse(bytes)` (a six-operator bank (.syx) or one voice, a
  four-operator bank or one voice with its additional numbers; checksums checked), `bank`, `single`, `pack`, `unpack`, the
  numbers' places (`AT`, `opAt`, `xAt`), ranges (`MAX`), `INIT`, the algorithms (`ALGS`, `layout` for a diagram).
- **`S88SFZ`** reads SFZ text and local archives, resolves regions, writes WAV packages and captures tracks.
- **`S88Inst`**: an instrument from files: SFZ, SoundFont, or WAVs named by note (`load`, `fromSFZ`, `fromNamed`).
- **`S88L`**: files and presets. `api(cmd, ...)` goes to the engine and falls back to a local stand-in. Also the songs,
  presets, genres and samples, and `download` (the host's).
- **`S88Tabletop`**: the Table: which things stand on it, where, what is tied to what, and its commands (docs/TABLE-THINGS.md).
- **`S88PhonemesI18n`**: deterministic multilingual singing G2P targeting `PhonemeStream.h`'s inventory (`EN`, `LA`, `JA`, `ES`, `KO`, `FR`, `DE`, `IT`, `PT`, `IPA`): `g2p`, `splitLyric`, `decomposeHangul`, `kanaToRomaji`, `parseIpa`, `detectLang`.

## Files

`packages.json` lists every file, in the order they load. The first line of each says what it is.

| Files | For |
| --- | --- |
| `state.js`, `defs.js`, `commands.js`, `transport.js` | What is in front, the tables, the commands, play and stop |
| `command-graph.js` | S88CommandGraph: the command-graph package of Zoom Atlas as one script. Made by `tools/atlas-vendor.mjs` |
| `ask.js` | `C.run`, `C.heard`, `C.hints` and `C.help`: a command asked for and answered in words, and the help |
| `spl-test.js` | S88SplTest: tests written in SPL. What judges an `expect`, makes up values for a test that holds for any, runs a test and says what went wrong |
| `spl.js`, `spl-fmt.js`, `spl-effect.js`, `spl-bands.js`, `spl-path.js`, `spl-mangle.js` | SPL: the language, formatter, effects, their signal path, mangles |
| `micro.js`, `micro-frame.js`, `micro-note.js`, `micro-pix.js` | The microcode of effects, notes and pictures |
| `micro-ported.js`, `micro-voices.js`, `micro-pictures.js` | Made from the scripts in `ui/spl` by `npm run spl:index`. Edit the scripts |
| `png.js`, `instrument.js`, `fm.js`, `lib.js` | Files in and out |

Uses: engine, host, music, doc.
