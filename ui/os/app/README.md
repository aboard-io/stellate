# app: the commands by subject, no drawing

The commands and the logic under them, so everything that uses a song runs the same thing by name. The Studio's lessons
and loops describe them (`S88C.describe`) and work them (`S88C.act`). A script names them. What the files share is on
`S88App` (A).

## What is here

- `jam-wire.js` shares `S88JamWire` with the relay. Messages are limited to 1 MiB of UTF-8 JSON and 1,024 ops.
  Edits and Sync use increasing positive sequence numbers per peer session.

- `video-synth.js` registers the `videosynth.*` commands.
  `S88VideoPatch` reads the patch on a Table thing and checks connections.
- `picture-bus.js` defines `S88PictureBus` and the `optics.*` commands for display cables and the video insert.
- `scope.js` registers the `scope.*` commands. `S88Bench` says where a probe is, what the scope is set to, and holds the temporary one of the mixer.
- `scores.js` adds score credits and exposes `S88Scores` (`creditForBuiltIn`).
- `notation.js` registers the `notation.*` commands (`notation.note.put`, `notation.note.edit`, `notation.erase`,
  `notation.bar.insert`, `notation.bar.remove`, `notation.attr.set`, `notation.repeat.set`, `notation.ending.set`,
  `notation.jump.set`, `notation.vary`, `notation.select`). `S88Notation` exposes score selection and variation
  catalog helpers. Grid changes go through the same Canvas rule as Arrange.

- `spl-editor.js` checks drafts, completes names and calculates text changes for Script, Design and Genre Code.
- `song.js`: the song's own values (TEMPO, SWING, KEY, SCALE, NAME) and its history (`edit.undo`, `edit.redo`;
  `A.undo`, `A.redo`), and the song's own edits: `A.INIT` (every part's init), `A.fxSlotOps` (a send slot set, the
  chain's order kept), `A.insertOps` (a track's inserts written).
- `chords.js`: the chord sequences and tunings: `chord.*`, `prog.*`, `scene.prog`, `chords.pick`, `song.tuning`,
  `tuning.*`. Shared: `A.progOfScene`, `A.chordLib`, `A.followers`, `A.tuningOpts`, `A.tuningAt`, `A.importTuning`.
- `mod.js`: MOD, the LFOs and the routes (`lfo.*`, `mod.*`), and MODULATE and AUTOMATE from any control
  (`mod.modulate`, `lane.automate`). Shared:
  - `A.destFor(cmd, args)`: the destination a control is (`{id, t}`), or null
  - `A.destLabel(id, t)`: a destination as a person reads it
  - `A.routesTo(dest)`: the routes that move it
  - `A.routeAmountText(route)`: a route's amount in its unit
  - `A.modLo`: what a page reads to draw the routes and LFOs (groups, sources, units)
- `desk.js`: the MXA-88 desk, MIX's half (section 35): `track.out`, `track.phase`, the sends before the fader, the GROUP
  buses (`group.*`), a DRUMS track's pad strips (`pad.*`), the KEYs (`insert.key`, `insert.keyHp`), the master EQ, MONO,
  the A/B. Shared: `A.insList`, `A.insOwner`, `A.insOps` (an insert of a track, a GROUP or a pad), `A.keyChoices`,
  `A.padStrip`, `A.groups`, `A.remapKeys`; `A.deskLo` for a page.
- `design.js`: DESIGN (section 49): the design tools; effects as patches of nodes compiled to the DSP-88's
  microcode (`S88Micro`) and kept in `song.micro` (`design.*`; `insert.prog` on MIX picks the one a USER insert plays).
  Shared: `A.DESIGN_TOOLS`, `A.DESIGN_FACTORY`, `A.DESIGN_NODE_TYPES`, `A.designProg`, `A.designEntry`, `A.designListing`.
- `design-genre.js`: DESIGN's GENRE DESIGN (section 49): a genre of your own, opened from any of the band's or from
  a plain start (`design.genre.*`: open, blank, search, drum, note, type, cycle, bars, pick, num, sound, hear, save,
  remove), kept as a `genres` preset and given to the band (`setOwnGenres`), so COMPOSE lists it. Loads after
  `genres.js` (it empties COMPOSE's list when yours change). Shared: `A.designGenreList` (yours, then the factory's,
  those the search finds), `A.designGenreSync`, `A.DESIGN_GENRE` (the lanes, the rows, the choices, `stepsOf`,
  `soundsOf`, `isOwn`).
- `paint.js`: PAINT, the VSE-88's paint program (43.18), a picture is a slot of the clip memory, its
  frames the pages of an animation, its palette 256 of 4,096 (`paint.*`). Each tool is a pure function of the pointer's
  points (`A.paint.tool({key, kind, apply})`, a file of its own each); `paint.stroke` replays one on the frame and
  stores that frame alone (a clip painted keeps a string a frame, `clip.fd`). Uses `S88Raster` and `S88Dve`, defined beside it:
  - `raster.js` (`S88Raster`): integer drawing on indexed pixels: lines, boxes, ellipses, flood fill, brushes and the
    draw modes; pure, so `tests/paint.test.mjs` runs it in node
  - `dve.js` (`S88Dve`): a brush (later a channel) turned about X, Y and Z, moved in X, Y and Z, in perspective, with
    MOVE's poses, easing and trails; integers only, so the chip's C++ can make the same pixels
- `motion.js`: MOTION and SOLID, the VSE-88's animation programs (43.33, 43.34): a scene
  (`song.video.motion`) of shapes on a stage with keys on a timeline in bars and beats (`motion.*`, `solid.*`), the
  camera and lights keyed too if asked, drawn by the chip into a slot of the clip memory as the song plays
  (`vid.liveScene`, asked by the chip's driver: the scene list and its time). Shared: `A.motion` (the scenes, the pose
  at the cursor, the cost against the chip's budget). The pure parts, run in node by `tests/motion.test.mjs`:
  - `motion-core.js` (`S88Motion`): the scene list the chip is sent (`MO.encode`), and the chip's drawing written out
    integer for integer (`MO.decode`, `MO.drawList`: the timeline in fixed point, the flat shapes filled and stroked),
    counted for the budget; `tests/vse88.test.mjs` holds it to `src/vse88/Motion.cpp` on random scenes
  - `solid-core.js` (`S88Solid`): meshes (the primitives, a lathe, extruded letters, the teapot) made here,
    and the chip's turning, lighting and filling written out (a depth buffer, FLAT, SMOOTH and WIRE shading down a
    row of the palette, with a dither)
  - `solid-lib.js` (`S88SolidLib`): SOLID's LIBRARY, some six hundred solids in twelve folders, each made when first
    wanted from a few numbers (hulls of point sets, their duals and stellations, turned profiles, tubes along curves,
    extruded outlines, surfaces over grids, things built of those); a model brought in (OBJ, STL) read, thinned and
    packed; thumbnails. `tests/solidlib.test.mjs` builds every item within the chip's limits
- `modular.js`: the racks. MODULAR on an operator (`op.modular`), what the rack page does to the rack a track plays
  (`rack.*`: a knob, a cord, a module, the case, the matrix lines, the corners of its cube; `A.rackError` says why one was
  refused), and an instrument with a page of its own (`instrument.*`). A whole sound goes on a track by `sound.put` (`sound.js`).
- `mix.js`: MIX (sections 3 and 35): the inserts (`insert.*`), the sends, levels, pans, roles, the effects and their
  chain (`fx.*`), the master (`mix.*`, `song.master`), SMART MIX. Shared:
  `A.smartReport`, `A.smartItems`, `A.cutText`; `A.mixLo` for a page.

- `consoles.js`: a CONSOLE for the song (`mix.console`, `mix.consoleAmount`, `mix.consoleOff`), worked out by
  [consoles.js](../../consoles.js) from `presets/consoles.json` ([CONSOLES.md](../../../docs/CONSOLES.md)). Shared:
  `A.consoles`, `A.consoleNow`, `A.consoleSays` (what it does to each part, in words), `A.consoleAt(amount)` (the ops at
  another amount, at once), `A.consoleReady`, `A.throughConsole(song, name)` for a song not on the screen.
- `zones.js`: KEY ZONES (section 59): `song.zones`, the keys of MIDI in and of the screen's keyboard sent to tracks by
  range, channel and velocity (`zone.*`), each track's MIDI channel (`track.midiCh`), Web MIDI (`midi.web`). Shared:
  `A.zones`, `A.zonesOf(key, vel, ch)` (the zones a key plays), `A.zoneKeys`, `A.zoneAddOps`, `A.zoneLearn`, `A.zonesPoll`.
- `looper.js`: THE LOOPER (section 60): four loops from the input, on the engine (M.looper its status); the footswitch
  (F2), REC, PLAY, OVERDUB, UNDO, HALF, DOUBLE, REVERSE, LEVEL, FADE, THROUGH, KEEP. `A.loopOf`, `A.loopWord`, `A.loopLen`.
- `vintage.js`: the old instruments (sections 64..68): an envelope's MSEG, PARAPHONIC, a track's PLACE, the LED filter

What they all share is the core's (`core/commands.js`): `A.tr()` and `A.patch()` (the track and sound in front),
`A.selectTrack(t)`, `A.inserts(track)`, `A.padName(track, k)`, `A.padShort(track, k)`. A command that opens a page asks the host
(`S88Host.go(page)`).

## Rules

- No drawing and no DOM. `tests/core.test.mjs` loads this package alone.
- A command whose value is not a place in the song declares `get` and `opts` or `range`, so its description is whole.

## Files

`packages.json` lists every file, in the order they load. The first line of each says what it is.

| Files | For |
| --- | --- |
| `shelves.js` | The library by command (`library.find`, `hear`, `use`, `forget`) and the ways round the page (`go.map`, `go.back`, `go.places` …) |
| `song.js`, `common.js`, `shell.js`, `pages.js`, `ready.js`, `files.js` | The song, what is in front, starting up, files |
| `notes.js`, `arrange.js`, `automation.js`, `words.js`, `chords.js`, `melody.js`, `path.js` | Writing a song |
| `score.js`, `notation.js` | Two-hand score helpers (`A.score`) and notation commands (`notation.*`, `S88Notation`) |
| `sound.js`, `fm.js`, `chip.js`, `voice.js`, `table.js`, `cube.js`, `sample.js`, `audio.js`, `modular.js`, `vintage.js`, `driver.js`, `budget.js`, `limits.js` | Sounds, and where they are kept |
| `mix.js`, `desk.js`, `mod.js`, `zones.js`, `mpe.js`, `looper.js`, `remix.js`, `tape.js`, `jam.js` | Mixing and playing |
| `band.js`, `genres.js`, `design.js`, `design-genre.js` | The composer and the design tools |
| `rooms.js`, `room-surfaces.js`, `rhythm-room.js`, `voices-room.js`, `line-room.js`, `chords-room.js`, `chance-room.js`, `pitch-room.js`, `studios.js`, `play-studios.js`, `dj.js`, `dnb.js`, `sdk.js`, `sdk-builder.js`, `course.js` | Studios, rooms and courses |
| `spl.js`, `spl-editor.js`, `spl-panel.js`, `spl-catalog.js` (made by `npm run spl:index`) | SPL: running it, checking a draft, the catalog |
| `../../scripts-kept.js` | `S88Scripts` keeps SPL text and shortcuts for the Scripts shelf and the console |
| `console.js`, `console-compose.js`, `console-inspect.js`, `console-macros.js`, `console-teach.js` | The console and its lessons |
| `vid.js`, `film.js`, `video.js`, `blocks.js`, `paint*.js`, `raster.js`, `dve.js`, `motion*.js`, `solid-*.js`, `art.js`, `render.js`, `karaoke.js` | Pictures |
| `gm.js`, `archive.js` | Cards of samples |
| `../../kit/instrument-specs.js` | SPL declarations and control projection for models and six families (`S88InstrumentKit`, `S88InstrumentSpecs`, `S88InstrumentFamilies`, `S88DrumZones`) |
| `../../instrument-photos.js` | `S88InstrumentPhotos` lists available shelf portraits. `S88InstrumentPoints` gives four projected control positions per model in 640 × 400 image coordinates. |
| `../../instrument-tree.js`, `track-instrument.js` | Unified instrument catalog (`S88Instruments`) and `track.instrument` command |
| `../../synthbook/*.js`, `synth-book.js` | The Synth Book (docs/SYNTH-BOOK.md): `S88SynthbookForm` checks a record, `S88SynthbookPlay` makes its sounds, `S88SynthbookDesk` holds the one that is open |

Uses: engine, host, music, doc, core.
