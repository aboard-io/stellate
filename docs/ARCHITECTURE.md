# How it is built

For people who change the code. It says where things are, what happens between a press and a sound, and what to run after a change. Sounds, controls and numbers are in [the specification](STELLATE88.md).

## One interface, and the commands behind it

There is one page, `ui/index.html`. It runs in the browser, in the plug-in and in the iPhone app. It has two views: **Song** is an ordinary DAW, and **Map** is everything there is on one plane to zoom into ([SURFACE.md](SURFACE.md)).

| | The page | The hidden page |
| --- | --- | --- |
| Page | `ui/index.html` | `ui/script.html`, opened by [kernel.js](../ui/kernel.js) |
| What it is | The song, the library, and every room | The song's commands, with a song and an engine of its own and no screen |
| Code | The scripts `ui/page.json` lists | The packages in `ui/os`, in the order of `ui/os/packages.json` ([guide](../ui/os/README.md)) |

They share the engine (`ui/model.js`, `ui/bridge.js`, `ui/web-backend.js`, `ui/worklet.js`), the song and its undo (`ui/os/doc`), the composer (`ui/stellate.js`) and SPL (`ui/os/core/spl.js`).

What happens on the hidden page does not change the open song. These use it:

| Part | Code | What runs there |
| --- | --- | --- |
| Songs that use commands | [song-runner.js](../ui/song-runner.js) | The script, from an empty song. The song it makes comes back. A script that only puts a song runs on the page itself |
| The manual's cells | [doc-run.js](../ui/doc-run.js) | One cell at a time |
| Lessons | [lesson-room.js](../ui/lesson-room.js), `ui/lesson-views*.js` | The lesson's rules, `ui/os/app/rooms.js` and `room-surfaces.js` |
| Acid, Pulse and Loss | [loop-studio.js](../ui/loop-studio.js) | The loop's song. **Keep as my song** puts it in place of the open one, and Undo brings yours back |
| Pictures and video effects | [picture-page.js](../ui/picture-page.js) | The picture's script |

In Node, `tests/headless.js` loads the same packages.

## Inside the page

| Part | Code |
| --- | --- |
| The places, the shells they stand in, addresses | [surface.js](../ui/surface.js) and `surface-places.js` ([SHELLS.md](SHELLS.md)), over [Zoom Atlas](LIBRARY.md). What a frame costs: [DRAWING.md](DRAWING.md) |
| The library, and its map | `finder.js`, `surface-atlas.js` and `library-source.js` |
| The rows of the song, the bar and the drawer | `ui/daw.js` and `ui/daw-*.js` ([DAW.md](DAW.md)) |
| What the library lists, and hearing and using each thing | [browse.js](../ui/browse.js), [audition.js](../ui/audition.js) |
| Rooms drawn on the page: chords, score, scripts, recording, export, decks | [rooms.js](../ui/rooms.js) and `ui/room-*.js` |
| Rooms that open in a frame: the studios, labs, racks and lessons | [room.html](../ui/room.html), [room-host.js](../ui/room-host.js) |
| The manual's chapters | [chapter.js](../ui/chapter.js), [doc-cells-plane.js](../ui/doc-cells-plane.js) |
| What shared parts and commands ask of the page | [home.js](../ui/home.js) |
| Controls, colours, icons | [kit/plain.js](../ui/kit/plain.js), `ui/kit/plain.css`, `ui/kit/icons.js` |
| What follows the song or a hand, each frame | [kit/frames.js](../ui/kit/frames.js): one clock, which rests when nothing moves. What moves by itself goes `alone` or is drawn by a `pen` there, so that the page is not painted for it |
| What an edit has not changed | `kept` in [daw-tracks.js](../ui/daw-tracks.js): a row of the song or a strip of the mixer lists all that it is made from, and is made again when that is another thing. [rows-kept.mjs](../tests/browser/rows-kept.mjs) finds what a list has left out; [speed.mjs](../tests/browser/speed.mjs) has the limits of what the page may cost |
| What is still coming, as the page starts and later | the string in `ui/index.html`, [kit/loading.js](../ui/kit/loading.js), the end of `ui/surface.css` |

- The scripts a song needs download together and run in order. The rest run when they are first used ([Web startup](#web-startup)). A room's own files are fetched when it opens.
- Every edit to the song is a command (`S88C.exec`), or a `Doc.dispatch` of one step. A drag is one step. So all of it can be undone and scripted.
- A room in a frame borrows the page's song, commands and engine. It has none of its own.
- Knobs and sliders in the older rooms are [hw-controls.js](../ui/hw-controls.js). [Section 16 of the interface rules](HIG.md#16-the-studios-knobs-and-sliders) says how they behave.

### Addresses

Everything has one, written after the `#`. [surface.js](../ui/surface.js) reads and writes them. Where in a
place a person is comes after an `@`, read and written by [surface-where.js](../ui/surface-where.js): [SHELLS.md](SHELLS.md) has the list.

| Address | Shows |
| --- | --- |
| nothing, or `#song` | The song |
| `#map` and `#map/at/lib%2Fsounds` | The Map: all of it, and at a folder of the library |
| `#room:recording/in`, `#studio:acid/in`, `#rack:eurorack-plucks/in` | A room, open |
| `#manual.first-song/in` | A chapter of the manual |
| `#s=…` and `#p=…` | A song or a sound carried in the link itself |

### Songs, scripts and documents

- A song is an SPL script that makes it, in `ui/spl/songs`. The public-domain pieces are in `ui/spl/scores`, written from MIDI and MusicXML files by [import_midi.mjs](../tools/import_midi.mjs). [song-spl.js](../ui/os/doc/song-spl.js) writes a script from a song and builds a song from a script. The JSON in `ui/songs` is what commands and the tests open.
- The Library lists scripts by folder from `ui/spl/scripts.json`. [spl_scripts.mjs](../tools/spl_scripts.mjs) writes that file.
- Documents are Markdown in `ui/docs`, with boxes that play. [How these documents work](../ui/docs/documents.md) is one of them.

### Add a room, or a tab

- A tab of the drawer: `S88Daw.plug(tab, …)` in a file of its own, `ui/daw-NAME.js` ([DAW.md](DAW.md)).
- A room on the page: `S88Rooms.made.NAME` in `ui/room-NAME.js`, and its line in `ui/rooms.js`. Its address is `#room:NAME/in`.
- A studio, lab or rack: its files in a group of `ui/room-parts.js`, and its entry in the catalogue (`ui/sys-modules.js`).

### What is let go

The browser collects what nothing points to any more. A page grows when something still points to what is gone. Three habits keep it from growing:

- **A list keyed by an element** drops those that are no longer on the page, or is a `WeakMap`. One such list, of where each box was scrolled to, kept every Song view that had ever been drawn, with its canvases.
- **What a room asks for is copied.** One object made in a room's frame holds the frame's whole window. `O.ours` (`ui/os/doc/ops.js`) makes a command's arguments again as the page's own, before a log or an undo step keeps them. A room hears the engine by `M.statusTo`, and leaves it on `pagehide`.
- **At rest no frame is asked for.** `wake()` in `ui/daw.js` starts the page's loop for a song, a note, a hand or a repaint, and it stops four seconds later.

`tests/browser/steady.mjs` holds the page to this, in under a minute.

## The repository

| Folder | What is in it |
| --- | --- |
| `ui/` | The web app, served as it is with no build step. `s88engine.wasm` is the engine, built by `wasm/build.sh` and checked in |
| `ui/spl/` | Everything written in SPL: genres, songs, studios, effects, presets, lessons |
| `src/stellate88`, `src/vse88` | The sound engine and the video engine, in C++ |
| `src/host` | Plug-ins of other makers, opened inside the app |
| `ops/` | How the web server is set up |
| `tests/` | Unit tests (`*.test.mjs`), the engine's (`s88*.cpp`), the song's commands (`tests/commands`), real browsers (`tests/browser`, `tests/daw`) |
| `tools/` | Generators, checks and measuring tools. Each file starts with what it does and how to run it |
| `docs/` | [The contents](README.md). Finished plans and old reports are in git's history |

## Who owns what

| Responsibility | Source | Check |
| --- | --- | --- |
| Devices, file access and playback | `ui/web-backend.js`, `ui/worklet.js`, `src/stellate88/Plugin.cpp` | Compare host output and timing |
| Rendering, scheduling and memory | `src/stellate88`, `src/vse88` | Native tests and WebAssembly renders |
| DSP instruction metadata | `src/stellate88/Instructions.inc` | `node tools/instructions.mjs`, then native `s88micro` |
| DSP compiler and verifier | `ui/os/core/micro.js`, `ui/os/core/spl-effect.js` | `node tests/micro.test.mjs`, `node tests/spl.test.mjs` |
| Musical values and reusable programs | `ui/spl/libraries/music.spl`, `ui/spl/` | Run the script whole and in a session |
| Editing, undo and command descriptions | `ui/os/doc`, `ui/os/core`, `ui/os/app` | `node tools/test.mjs "/^spl:/"`, with the command's own page |
| The page: the plane, the song's rows, the drawer | `ui/surface*.js`, `ui/daw*.js` | `node tests/browser/run.mjs surface`, `plane`, `daw` |
| The rooms | `ui/rooms.js`, `ui/room*.js` | `node tests/browser/run.mjs room` |
| Lessons, loops and pictures | `ui/lesson-room.js`, `ui/loop-studio.js`, `ui/picture-page.js` | `node tests/browser/run.mjs lessons`, `loop-page`, `room-learn`, `pictures` |

Follow the [package boundaries](../ui/os/README.md). The application runs without a bundler in several hosts. Keep the document and musical operations independent of drawing.

## Standalone libraries & catalogs

Reusable, zero-build pieces live under [ui/lib/](../ui/lib/index.html) (`surface`, `plain`, `audio-visuals`, `music`, `ops`) and are exposed via `package.json` `"exports"`. The full JS, OS-package, and JUCE-free C++ static library map (`s88_dsp_core`, `s88_micro`, `vse88`/`s88_vse`, `s88_engine`) is in [MODULES.md](../MODULES.md) and [llms.txt](../llms.txt). Check [open source credits](handbook/credits.md) before choosing a dependency.

## What to run after a change

| You changed | Run |
| --- | --- |
| Any `.spl` file | `node tools/spl-test.mjs NAME` ([SPL-TESTS.md](SPL-TESTS.md)), then `npm run spl:check`. If it says something is out of date, `npm run spl:index` |
| The song's commands | `node tools/test.mjs '/^console:/'`, with the part's own name |
| The page | `node tests/browser/run.mjs surface`, with part of a file name from `tests/browser` |
| One module | Its file: `node tests/spl.test.mjs` |
| A document | `node tests/doc-links.test.mjs` and `node tests/doc-spl.test.mjs` |
| The engine | The build below, then the unit test for what you changed |

`npm ci` installs what the browser tests and `npm run typecheck` need (neither command was run for this guide). [CLAUDE.md](../CLAUDE.md) has the house rules for testing.

## Build

The browser's engine needs Emscripten. It writes `ui/s88engine.js` and `ui/s88engine.wasm`, which are checked in, and compiles only what changed.

```sh
JOBS=6 sh wasm/build.sh
```

A web build refuses an engine that is older than the page ([engine-now.mjs](../tools/targets/engine-now.mjs)).

The engine's own tests need CMake 3.22 and a C++20 compiler, and no plugin libraries:

```sh
cmake -S . -B build/engine -DS88_PLUGINS=OFF -DCMAKE_BUILD_TYPE=Release
cmake --build build/engine --target s88micro
ctest --test-dir build/engine -R '^s88micro$' --output-on-failure
```

`zsh tools/check.sh quick` builds and tests what a change to the engine can affect. `full` adds both builds, every test and the fuzzers, before a release. Neither was run for this guide, nor was the browser engine's build: they are long.

## From source to the DSP

[DSP patches](../ui/docs/effects.md) use `design.dsp` in studios such as [Echo Chamber](../ui/spl/studios/tool-echo-chamber.spl) and [Tape Loop](../ui/spl/studios/tool-tape-loop.spl). The catalog generator validates their nodes and wires with `S88Micro.patch` and compiles them before publishing the definitions. The board, Script and studio cards use the same graph builder. Graphs with formulas, nested blocks or rack metadata retain their individual editing commands.

Follow [Tremolo](../tests/fixtures/spl-effects/tremolo.spl) from the editor to an insert.

1. **Read the draft.** [The SPL reader](../ui/os/core/spl.js) splits statements into tokens. The editor passes a command check to the parser. [The editor](../ui/os/app/spl-editor.js) compares command and argument names with the registry without evaluating their values. The console, completion and command browser share the argument list. For Tab, the reader can recover names above the caret even before the last `end` exists. The [catalog builder](../tools/spl_catalog.mjs) indexes library definitions and imports.
2. **Compile the effect.** The reader passes the `effect` block to [the effect compiler](../ui/os/core/spl-effect.js). It reads declarations and maps the signal expressions back to their source lines. In Tremolo, `speed` depends on a knob. Its calculation goes before `SAMPLE`. The `beatPhase(1 / speed)` call compiles to a `BCLOCK` block before `SAMPLE`. Inside the loop, `KLAST` reads the phase for each sample. Both channels use the same gain. Clocked effects preview one bar at the current tempo. The compiler checks the emitted instructions with [the JavaScript verifier](../ui/os/core/micro.js).
3. **Install the program.** Running the block calls [effect_build](../ui/spl/libraries/effects.spl). Its `design.program` command stores the program in the song. Use the design on a track to put its index in a USER insert. The faceplate changes knob values by index. Moving a control on screen leaves its parameter address intact.
4. **Process the track.** [InsertProc::user](../src/stellate88/Insert.cpp) supplies the stereo buffers, controls and clock. A control that a hand turns arrives about twenty times a second; [Turning.h](../src/stellate88/Turning.h) carries it from one step to the next, because a value that jumps clicks. [Micro.cpp](../src/stellate88/Micro.cpp) verifies the program on the engine side and runs the instructions in `Machine::run`. The browser builds this same C++ for WebAssembly. In silence the program rests: [MicroRest.cpp](../src/stellate88/MicroRest.cpp) works out from its instructions whether it may ([49.13](machine/microcode.md#4913-at-rest)). [Process.cpp](../src/stellate88/Process.cpp) measures the signal before and after the insert for Design.

The [editor tests](../tests/commands/spl.js) check spelling, imports and undo. [SPL tests](../tests/spl.test.mjs) compare the compiled output with reference calculations. [Insert tests](../tests/insert-levels.test.mjs) check the signals on each side of the insert.

An SPL effect compiles to a verified program. Inspect a standalone effect with `open chip` before building it. The program stores source alongside its instructions. Keep optimized kernels native where a port loses sound quality or exceeds the machine budget. Compare the SPL reference, JavaScript machine and WebAssembly output at several settings, then test one audible property directly.

Edit instruction metadata in the native initializer, in opcode order. Run `node tools/instructions.mjs --write` to update the browser table and check in both changes. The opcode enum, interpreter and independent verifiers still require engineering review. The generator rejects unfamiliar expressions.

## Comparing picture programs

[Lava](../ui/spl/pictures/lava.spl) implements the two-wave Plasma setting in [Lava Lamp](../ui/backdrops/06-lava-lamp.json). The video chip schedules the phase offsets and both bends by row and column. Only the final phase sums, sines and palette mapping need both coordinates. The patch uses all 64 instructions. It costs four cycles per pixel before blending. Native Plasma costs three and also supports other wave counts and a wider range of scales. Keep the native source for the existing presets and for tight layer budgets.

Run `node tests/vse88.test.mjs` to compare the two implementations in WebAssembly. The test checks all RGBA bytes of 96 frames across two sizes, including idle and pitched input. It times ticks separately from readback and checks the virtual chip charge independently. One run on Node 24, on a Mac, before December 2026, gave these median times in milliseconds. These are host observations, not a promise about playback on other devices.

| Frame | Native Plasma | SPL Lava | Native cycles including blend | SPL cycles including blend |
| --- | ---: | ---: | ---: | ---: |
| 320 × 200 | 1.16 | 1.01 | 256,000 | 320,000 |
| 384 × 216 | 1.50 | 1.30 | 331,776 | 414,720 |

## Web startup

`ui/page.json` lists the page's scripts, and `ui/room-parts.js` those of each kind of room in a frame. The hidden page loads its packages from `ui/os/packages.json`.

Only the scripts a song needs run as the page starts. Each of the others runs the first time something in it is used, at once, so whoever uses it need not know ([later.js](../ui/later.js)). `ui/later-index.js` says which wait and what each of them makes: its names, its commands, what menus and search show of them. [later.mjs](../tools/later.mjs) works that out by running every file and reading its text. A file that listens, plugs itself in or keeps a list stays at the start. [later.json](../tools/later.json) names those that must, and why.

After adding a script or a command, or changing what a command is called:

```sh
node tools/later.mjs            # writes the index (--report: what starts and why, biggest first)
node tests/later.test.mjs       # the index is up to date, and no more starts than before
```

For the installed web app, `node tools/build.mjs web` makes a copy of `ui` for a site of its own. It writes the build's version into every address and into the service worker, `sw.js`. The worker keeps every file the app needs, so the app works with no connection. The build also joins each page's scripts and styles, puts the scripts that wait in one file, `parts-*.js`, fetched when the page is idle, and packs the data it starts with, so a page makes about 15 requests instead of hundreds; the worker's files come in a few packs too ([web-bundle.mjs](../tools/targets/web-bundle.mjs)). `ui` itself stays in separate files and needs no build. A page's scripts must stay in the list the page names, for the build to find them.

A page may be open while the next release comes to its site. It runs nothing of that release ([later.js](../ui/later.js)):

- `ui/later-index.js` has a hash of each script that waits. A text that has another is not run. The build works out its own.
- Before any other script is fetched late (a room, a worker, the engine's files, a language's script), the page asks which release the site has: `build.txt` in the build, `ui/later-index.js` in `ui`. A new place that fetches a script late calls `S88Later.sure()` first.
- When it is another release, the page keeps the song and shows **Reload**, the same notice as after the service worker's update. What plays goes on. The reload has the same song and address.
- The packs and `parts-*.js` have their contents' hash in their names. A build into the same folder, and a deploy, keep the last release's, so an open page still finds its own.
- In `ui`, a script that was only edited runs, with a line in the console, until `node tools/later.mjs` is run and the page is loaded again.

The engine and the screen share one download of the wavetables, which the page keeps as a file.

### What data is read, and when

People edit `ui/genres.json` and `ui/presets/*.json`, or tools write them. The page reads none of them for the genres, sounds, kits and operators: it reads the drawers that `node tools/drawers.mjs` makes of them ([drawers.js](../ui/drawers.js)). A drawer is a list, `ui/drawers/NAME.json`, with each entry's name, folder, tags and what else a menu or a search shows, and its contents, `NAME.bin`, packed. An entry opens when one of its other fields is read, and what has not been used for a while is let go. `tools/genres.js` and `tools/presets.js` make the drawers again when they write, and `tests/drawers.test.mjs` compares every entry with its file.

| When | What |
| --- | --- |
| Before the page is ready | The song and its recordings, the list of genres, the small lists (grooves, effects, consoles), the sound banks' contents |
| About a second and a half later | The other lists and all contents, packed: about 500 KB |
| The finder, the map, or an address that needs them | The library, the lists of scripts and scores, the manual's contents |
| A chapter, a genre's study, a picture | Itself |

In node, and in `script.html`, everything is there before the first command. `tests/browser/start-data.mjs` holds the page to a budget; run it with `SHOW=1` to list the files. In the built app the same groups are the packs `start`, `sounds` and `surface`.

`?studio=acid`, `?studio=pulse` and `?studio=loss` open those studios. The copy also has small pages at two old addresses, `acid.html` and `machine.html`, that lead to the same places.

These tests serve `dist/web`, so make it first:

| Run | It checks |
| --- | --- |
| `node tests/browser/run.mjs pwa-startup` | Acid, Pulse and Loss open online and offline, with their sound and drafts, at every address |
| `node tests/browser/run.mjs pwa-studio` | The page can be installed, works offline and keeps its draft and lessons |
| `node tests/browser/run.mjs pwa-update` | A new release arrives while Acid plays. The song goes on, the page's title says **Update ready**, and a reload has the new release and the same draft |
| `node tests/browser/run.mjs newer-release` | The files under an open page change, from `ui` and in the build. **Chords** shows a notice with **Reload** and no fault, and the reload has the same song |
| `node tests/browser/run.mjs pwa-recovery` | A phone that still has the first Acid release gets the current one, and its draft |

The first Acid releases registered a bare `sw.js` that served one saved page for every address, so they cannot say that they are out of date. A visit to `acid.html` or `?refresh=acid` on such a phone reopens that window in the current page. Its other tabs are left alone. The current worker registers as `sw.js?editor=1`.

## Sounds a piece at a time

Opening a document with `setSong` starts a new performance, even for the same title. The snapshot carries its performance number through subsequent edits and sample arrivals. On adoption the audio thread clears voices, effect tails, delay compensation, mixer glides and free-running phases. Its sample clock stays monotonic. A whole-document edit from the page uses `setSong(text, 0)` to keep the performance, as do `setValues` and `editSong`. The queued change at a bar uses `replaceSong`.

The engine begins with 64 MB of memory, and takes more only for a song that needs it: when the song and its pieces load, never while a block is made, and 256 MB at most (128 on a phone). What does not fit even then is left out, and the page says what ([Heap.h](../src/stellate88/Heap.h), `tests/s88heap.test.mjs`). So it does not hold the banks. The page keeps `samples.wav`, `tables.wav` and the cards as files (Blobs), and gives an engine their lists alone. When a song is made ready, the engine says which pieces it lacks (`s88_need`), the page sends them, and what no song reads is given back ([Pieces.h](../src/stellate88/Pieces.h), [StudioPieces.cpp](../src/stellate88/StudioPieces.cpp), [post.js](../wasm/post.js)). PLAY waits for them, two seconds at most. A sound that is asked for while the song plays comes in when its piece does. The program and the plug-ins read from their own files, by the same lists.

### Strings and models for the notes

A note on a string or a model borrows 18 KB while it sounds, from a stock made as the song is opened ([Room.cpp](../src/stellate88/Room.cpp)). A track that is struck or plucked has 32, since its notes ring on after their keys are up: a piano's sixteenths at 160 have 26 in the air. Other tracks have 12, and a mono one 2. Up to eight more are kept free. When fewer are, the quietest note that has been let go fades out over 12 ms, so its string is free before a new note asks for it. No note is stopped dead, because that is a click (`tests/notes-give-way.test.mjs`).

### Long recordings

A minute of a take is 22 MB. So a take longer than 262,144 frames (5.5 seconds) stays in the page's storage once it is kept there, and the engine has a few seconds of it at a time, about 4 MB for a clip that plays ([StudioStreams.cpp](../src/stellate88/StudioStreams.cpp), [takes.js](../ui/takes.js)).

A take is stored in parts of 65,536 frames, the same in the engine and in IndexedDB. The page puts a long one in as its length alone (`takePut` with `away: 1`). Each part is then a piece like any other, in the file `take/<id>`. A part that is not there is silent.

| What happens | Which parts are in the engine |
| --- | --- |
| The song is open | the first 0.75 seconds of each clip, all the time, and 3 seconds from where PLAY would start |
| It plays | the next 3 seconds of every clip, worked out along the song: its loop, its scenes and the clip's own loops are followed round |
| It is sent to another bar | 3 seconds from that bar, as soon as it is asked for. PLAY waits for them. While the song plays, it goes there at the next bar line |
| A clip is reversed | the same, from the end back |
| A clip is stretched or straightened | the same, through the clip's own map, with a margin for the stretch's windows |
| A part was last wanted 2 seconds ago | it is let go |

Some things read a take from end to end, so it is brought in whole: a clip whose singing is changed, a loop of the looper, the Tape Table's tape and the free clips. An edit, a hash or a cube made from a take asks for all of it first, and it is let go afterwards. The picture of a take, a song's file and an export read the page's storage instead.

If the page is late, that stretch of the clip is silent, and the take comes in where it should be by then. Nothing is played late or out of time. The edge is not faded, so it can click. A part that storage cannot read is asked for again each second.

A take that is still being recorded is whole in the engine until it is kept. The recordings that come with the program are whole too. The plug-ins and the Mac app do not use this: their takes are in their own memory.

`node tests/streams.test.mjs` plays each kind of clip both ways and compares every sample.

## Kinds of sound

A track is NEURON, CUBE, SAMPLE, AUDIO, STUDIO or VOICE. [sound-kinds.js](../ui/sound-kinds.js) has the rule that says which, for a track and for each sound in the library, and what a press of a kind's button does. The song does not store the kind: it is read from what the track plays. Each track keeps the last sound it had of the other kinds in `kindWas`, which the engine is not sent.

### Effect labs

Each strip stores an insert cell and a list of joins addressed by cell. Slots keep their automation addresses. The song reader resolves cells to slots and sorts the graph with ties in slot order. A unity chain keeps the original in-place render. [LabGrid](../src/stellate88/LabGrid.h) sums branches and aligns the key, dry reference and outputs. [Parts](../src/stellate88/Parts.cpp) prepares its buffers before publication. A join from cell −1 takes the strip input. A join from −1 to −1 runs straight to the output. Only paths with a possible latency difference reserve delay lines. The Delaylab and Verblab hosts gate the wet input. The control thread provisions two seconds of wet history when the mode, a step or a lane can reach Hold. It reclaims the buffer after release. Grid storage and Hold both count toward the song's memory estimate.

The [SPL frame](../ui/spl/libraries/labs/frame.spl) assembles the front, variable length parts, movement sources, trims and 32 routes. [The compiler](../tools/spl_labs.mjs) emits the face and bounded path together. The [shared board](../ui/kit/fx-labs.js) binds each letter to its stored index. The [host](../src/stellate88/Labs.cpp) supplies clocks, key, matched dry signal and meters. The engine prepares the selected host on demand. Freqlab calls Surgical EQ sections and the compiled adaptive programs. Delaylab owns one stereo history for its taps and provisions special heads on request. [Verblab](../src/stellate88/LabSpace.h) separates the first walls from the tail. It prepares extra tanks and impulse partitions off the audio thread. [Modlab](../src/stellate88/LabMotion.h) reserves one history per letter and prepares original processors on demand. See [how to choose a lab](EFFECT-LABS.md).

## Layered sounds

Every instrument, layer and drum pad turns its four slots into a [NEURON program](../src/stellate88/Neural9.h), and [Neural9.cpp](../src/stellate88/Neural9.cpp) plays it. In the song, a row of `n9Mat` is a source slot, a destination slot, a way of joining them and an amount. An earlier slot gives its sample now, a later one its last. A row of `n9Input` names a track in place of a slot: it reads that track after its inserts and before its fader, one block late.

The sounds in the Voice factory come from [ui/spl/voices](../ui/spl/voices). `npm run spl:index` compiles them. A song keeps its own copy, so changing the factory does not change old songs.

[Panels](../ui/docs/panels.md) run in [spl-panel.js](../ui/os/app/spl-panel.js). A panel that repeats stores its script in the song, but opening or playing a song never runs it. The notes it made are ordinary ones.

## Movie export

[Render](../ui/os/app/render.js) plays the song off line and codes the film with the browser's own encoder. [mkv.js](../ui/os/host/mkv.js) writes the file. A Node program can use FFmpeg in its place, if it is installed: import `encoder` from [ffmpeg-encoder.mjs](../tools/ffmpeg-encoder.mjs) and give it to `S88Host.use({encoder})`. Stellate ships no FFmpeg.

`node tests/browser/run.mjs movie-export` makes the same card with both, and checks a flash against a click. When it was last measured, before December 2026, both kept every frame and 48,000 samples a second with the two in step. FFmpeg keeps transparency and the browser does not. It needs `ffmpeg` and `ffprobe` and was not run for this guide.

## Libraries from elsewhere

- [Tonal](https://github.com/tonaljs/tonal) gives the names of intervals through [a generator](../tools/spl_intervals.mjs) (the SPL it writes is checked in and runs without npm).
- [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) ([mp4-muxer.js](../ui/vendor/mp4-muxer.js)) writes MP4 films for [encoder.js](../ui/os/host/encoder.js), which fetches it when the first is made.
- [marked](https://github.com/markedjs/marked) ([marked.js](../ui/vendor/marked.js)) reads the manual's Markdown for [chapter.js](../ui/chapter.js), which fetches it with the first chapter.
- [abc2svg](../ui/vendor/abc2svg-1.js) and its paired font [abc2svg.ttf](../ui/vendor/abc2svg.ttf) engrave notation on demand in `ui/room-score.js` / `ui/os/music/abc.js`.
- [Excalibur](https://github.com/excaliburjs/Excalibur) 1.0.1 ([ui/lib/excalibur](../ui/lib/excalibur/README.md), BSD-2-Clause) draws the world of [Stoats](STOATS.md), which fetches it when the room opens.
- Box3D ([third_party/box3d](../third_party/box3d), MIT) moves everything in the [Room](ROOM.md): in the engine ([PHYSICS.md](PHYSICS.md)), and, for what a finger pushes about, in a small module of its own ([wasm/hand.cpp](../wasm/hand.cpp), `ui/table/hand.wasm`), which the page fetches when the Room opens.
- [Rapier](https://github.com/dimforge/rapier) 0.21.0 ([ui/lib/rapier](../ui/lib/rapier/README.md), Apache-2.0) moves everything in [the Yard](YARD.md), which fetches it when it opens.
- The [Surge Tuning Library](https://github.com/surge-synthesizer/tuning-library) reads Scala scales and keyboard maps. [Scala.cpp](../src/stellate88/Scala.cpp) is the adapter, used by the native build and the browser.
- [PocketFFT](https://github.com/mreineck/pocketfft) (`third_party/pocketfft/`, BSD-3-Clause, pinned C99 branch `81d171a6d5562e3aaa2c73489b70f564c633ff81`) does the engine's Fourier transforms by way of [S88Fft.h](../src/stellate88/S88Fft.h). The frame instructions of a rack keep their own, in [MicroFrame.cpp](../src/stellate88/MicroFrame.cpp), because the page computes the same bits.
- [dr_libs](https://github.com/mackron/dr_libs) (`third_party/dr_libs/`, MIT-0 / Public Domain, pinned `dfbebc36e7a17a0f9511798c1bd77d96f0e74413`) decodes WAV, FLAC and MP3 in memory inside [Audio.cpp](../src/stellate88/Audio.cpp) with `DR_*_NO_STDIO`.
- [yyjson](https://github.com/ibireme/yyjson) (`third_party/yyjson/`, MIT, pinned `a20d571a4f209db1be4d6028774cf29ab57d9e34`) reads and writes JSON in [Json.cpp](../src/stellate88/Json.cpp), which makes good a broken character in a name first, so a song always opens again.
- [CLAP headers](https://github.com/free-audio/clap) v1.2.11 (`third_party/clap/`, MIT, pinned `e0657772aac32bb40ab383d9bc2e342ee77aab6a`) are exposed via the `s88_clap_headers` CMake interface target.
- Optional native `S88_USE_ESPEAK_NG` (`OFF` by default) links a system `espeak-ng` via `pkg-config` inside [Words.cpp](../src/stellate88/Words.cpp) with automatic fallback to the built-in CMU dictionary and NRL rules when off or under WebAssembly.

All vendored web bundles live under [ui/vendor](../ui/vendor/README.md) with pinned versions, licenses in `ui/vendor/licenses/`, and update steps. They load offline with no CDN and no build step.

Before adding one, write down its version, its license and how it will be updated. It has to work offline.

### Check Scala tunings

The [pinned MIT headers](../third_party/surge-tunings/) ship with the source. Only the adapter needs C++20 and exception handling. Compare WebAssembly, native playback tables and direct library calls with a single-configuration Unix build under `build/native`.

```sh
cmake --build build/native --target s88tunings
build/native/s88tunings
c++ -std=c++20 -Ithird_party/surge-tunings tests/tuning-reference.cpp build/native/libs88_engine.a build/native/libs88_musl_math.a -o build/tuneref
node tests/tuning-reference.mjs build/tuneref
```

The [Scala keyboard map example](https://huygens-fokker.org/scala/examples.html) defines the formal octave as the pitch difference between adjacent repeats. The partial-period case advances six degrees of a twelve-degree scale every three keys. At this revision Surge advances by a full period for some entries. Compare against the equivalent six-key map spanning all twelve degrees and check both encodings in Stellate. The test checks excluded keys against equal temperament and unmapped keys against Stellate’s preceding-key rule separately.

These commands need a build of `build/native` and were not run for this guide.
