# How it is built

For people who change the code. It says where things are, what happens between a press and a sound, and what to run after a change. Sounds, controls and numbers are in [the specification](STELLATE88.md).

## One interface, and the commands behind it

The Studio is the only interface. It is `ui/index.html`, and it runs in the browser, in the plugin and in the iPhone app.

| | The Studio's page | The hidden page |
| --- | --- | --- |
| Page | `ui/index.html` | `ui/script.html`, opened by [kernel.js](../ui/kernel.js) |
| What it is | The song on one page, the Library, and every editor | The song's commands, with a song and an engine of its own and no screen |
| Code | `ui/spl-ui.js`, the SPL screens `ui/spl/libraries/ui-*.spl`, and the scripts `ui/index.html` lists | The packages in `ui/os`, in the order of `ui/os/packages.json` ([guide](../ui/os/README.md)) |

They share the engine (`ui/model.js`, `ui/bridge.js`, `ui/web-backend.js`, `ui/worklet.js`), the song and its undo (`ui/os/doc`), the composer (`ui/stellate.js`) and SPL (`ui/os/core/spl.js`).

These parts of the Studio use the hidden page. What happens there does not change the open song.

| Part | Code | What runs there |
| --- | --- | --- |
| Songs that use commands | [song-runner.js](../ui/song-runner.js) | The script, from an empty song. The song it makes comes back. A script that only puts a song runs in the Studio's page |
| Lessons | [lesson-room.js](../ui/lesson-room.js), `ui/lesson-views*.js` | The lesson's rules, `ui/os/app/rooms.js` and `room-surfaces.js` |
| Acid, Pulse and Loss | [loop-studio.js](../ui/loop-studio.js) | The loop's song. **Keep as my song** puts it in place of the open one, and Undo brings yours back |
| Pictures and video effects | [picture-page.js](../ui/picture-page.js) | The picture's script |

A guided tutorial ([tutorial.js](../ui/tutorial.js)) works on the open song. In Node, `tests/headless.js` loads the same packages.

## Inside the Studio

- `index.html` lists the scripts. They download together and run in order. `spl-ui.js` is the page's host: it runs `render_home()` in `ui-home.spl`, at most once a frame, and makes the tree it returns into HTML.
- The shared pieces are `ui-prim`, `ui-hw` and `ui-dialogs`. The timeline is `ui-tl-*`, the desk `ui-desk-*`, and the rest one file to a page or panel.
- A control in SPL carries an action, `{do: "mix_track_level", track: 2}`. `dispatchAction` in `spl-ui.js` answers it.
- Every edit to the song goes through `Doc.dispatch`, or `dispatchQuiet` while a drag moves. So it can be undone.
- Knobs and sliders are [hw-controls.js](../ui/hw-controls.js). [Section 16 of the interface rules](HIG.md#16-the-studios-knobs-and-sliders) says how they behave.
- `ui/raw.css` has the look. `hw-controls.css`, `rack-studio.css`, `rack-case.css`, `components.css` and `kit/*.css` have the widgets.

### Addresses

Everything has one, written after the `#`. [routes.js](../ui/routes.js) reads and writes them.

| Address | Shows |
| --- | --- |
| `#/` | The timeline |
| `#/track/2` or `#/track/2/pad/3` | One track, or one drum of it |
| `#/score` | The score |
| `#/library/songs` | The Library, at a category |
| `#/open/room/acid-line` | A room, running. Also `tutorial`, `course`, `picture`, `lab` |
| `#/source/effects/echo` | The source of an effect. Also `songs`, `genres`, `ui` and the rest of `ui/spl` |
| `#/docs/first-song` | A document that runs |

### Songs, scripts and documents

- A song is an SPL script that makes it, in `ui/spl/songs`. The public-domain pieces are in `ui/spl/scores`, written from MIDI and MusicXML files by [import_midi.mjs](../tools/import_midi.mjs). [song-spl.js](../ui/os/doc/song-spl.js) writes a script from a song and builds a song from a script. The JSON in `ui/songs` is what commands and the tests open.
- The Library lists scripts by folder from `ui/spl/scripts.json`. [spl_scripts.mjs](../tools/spl_scripts.mjs) writes that file.
- Documents are Markdown in `ui/docs`, with boxes that play. [How these documents work](../ui/docs/documents.md) is one of them.

### Add a page

Put its SPL in `ui/spl/libraries/ui-<page>.spl`, its data and actions in `ui/spl-ui.js`, its styles in `ui/raw.css` and its address in `ui/routes.js`.

## The repository

| Folder | What is in it |
| --- | --- |
| `ui/` | The web app, served as it is with no build step. `s88engine.wasm` is the engine, built by `wasm/build.sh` and checked in |
| `ui/spl/` | Everything written in SPL: genres, songs, studios, effects, presets, lessons, the Studio's screens |
| `src/stellate88`, `src/vse88` | The sound engine and the video engine, in C++ |
| `src/*.cpp`, `ops/` | The C64 plugin the repository began as |
| `tests/` | Unit tests (`*.test.mjs`), the engine's (`s88*.cpp`), the song's commands (`tests/commands`), real browsers (`tests/browser`, `tests/daw`) |
| `tools/` | Generators, checks and measuring tools. Each file starts with what it does and how to run it |
| `docs/` | [The contents](README.md). Finished plans are in `docs/archive` |

## Who owns what

| Responsibility | Source | Check |
| --- | --- | --- |
| Devices, file access and playback | `ui/web-backend.js`, `ui/worklet.js`, `src/stellate88/Plugin.cpp` | Compare host output and timing |
| Rendering, scheduling and memory | `src/stellate88`, `src/vse88` | Native tests and WebAssembly renders |
| DSP instruction metadata | `src/stellate88/Instructions.inc` | `node tools/instructions.mjs`, then native `s88micro` |
| DSP compiler and verifier | `ui/os/core/micro.js`, `ui/os/core/spl-effect.js` | `node tests/micro.test.mjs`, `node tests/spl.test.mjs` |
| Musical values and reusable programs | `ui/spl/libraries/music.spl`, `ui/spl/` | Run the script whole and in a session |
| Editing, undo and command descriptions | `ui/os/doc`, `ui/os/core`, `ui/os/app` | `node tools/test.mjs "/^spl:/"`, with the command's own page |
| The Studio's views and actions | `ui/spl/libraries/ui-*.spl`, `ui/spl-ui.js` | `node tests/browser/run.mjs studio` |
| Lessons, loops, tutorials and pictures | `ui/lesson-room.js`, `ui/loop-studio.js`, `ui/tutorial.js`, `ui/picture-page.js` | `node tests/browser/run.mjs lessons`, `loop-page`, `tutorials`, `pictures` |
| Historical audio renders | `tests/reference/audio` | Preserved for comparison. Fresh renders belong under `build/` |

Follow the [package boundaries](../ui/os/README.md). The application runs without a bundler in several hosts. Keep the document and musical operations independent of drawing.

## What to run after a change

| You changed | Run |
| --- | --- |
| Any `.spl` file | `npm run spl:check`. If it says something is out of date, `npm run spl:index` |
| The song's commands | `node tools/test.mjs '/^console:/'`, with the part's own name |
| The Studio | `node tests/browser/run.mjs docs`, with part of a file name from `tests/browser` |
| One module | Its file: `node tests/spl.test.mjs` |
| A document | `node tests/doc-links.test.mjs` and `node tests/doc-spl.test.mjs` |
| The engine | The build below, then the unit test for what you changed |

`npm ci` installs what the browser tests and `npm run typecheck` need (neither command was run for this guide). [CLAUDE.md](../CLAUDE.md) has the house rules for testing. `tests/browser/studio-walk.mjs` presses whatever is on the Studio's screen for some minutes and checks after each move that the song is still valid. Run it when that is what you want to know.

## Build

The browser's engine needs Emscripten. It writes `ui/s88engine.js` and `ui/s88engine.wasm`, which are checked in, and compiles only what changed.

```sh
JOBS=6 sh wasm/build.sh
```

The engine's own tests need CMake 3.22 and a C++20 compiler, and no plugin libraries:

```sh
cmake -S . -B build/engine -DS88_PLUGINS=OFF -DCMAKE_BUILD_TYPE=Release
cmake --build build/engine --target s88micro
ctest --test-dir build/engine -R '^s88micro$' --output-on-failure
```

`zsh tools/check.sh quick` builds and tests what a change to the engine can affect. `full` adds both builds, every test and the fuzzers, before a release. Neither was run for this guide, nor was the browser engine's build: they are long.

## From source to the DSP

[DSP patches](../ui/docs/effects.md) use `design.dsp` in the [factory](../ui/spl/effects/modulation/patch-tremolo.spl) and [studios](../ui/spl/studios/tool-tape-loop.spl). The catalog generator validates their nodes and wires with `S88Micro.patch` and compiles them before publishing the definitions. The board, Script and studio cards use the same graph builder. Graphs with formulas, nested blocks or rack metadata retain their individual editing commands.

Follow [Tremolo](../ui/spl/effects/modulation/tremolo.spl) from the editor to an insert.

1. **Read the draft.** [The SPL reader](../ui/os/core/spl.js) splits statements into tokens. The editor passes a command check to the parser. [The editor](../ui/os/app/spl-editor.js) compares command and argument names with the registry without evaluating their values. The console, completion and command browser share the argument list. For Tab, the reader can recover names above the caret even before the last `end` exists. The [catalog builder](../tools/spl_catalog.mjs) indexes library definitions and imports.
2. **Compile the effect.** The reader passes the `effect` block to [the effect compiler](../ui/os/core/spl-effect.js). It reads declarations and maps the signal expressions back to their source lines. In Tremolo, `speed` depends on a knob. Its calculation goes before `SAMPLE`. The `beatPhase(1 / speed)` call compiles to a `BCLOCK` block before `SAMPLE`. Inside the loop, `KLAST` reads the phase for each sample. Both channels use the same gain. Clocked effects preview one bar at the current tempo. The compiler checks the emitted instructions with [the JavaScript verifier](../ui/os/core/micro.js).
3. **Install the program.** Running the block calls [effect_build](../ui/spl/libraries/effects.spl). Its `design.program` command stores the program in the song. Use the design on a track to put its index in a USER insert. The faceplate changes knob values by index. Moving a control on screen leaves its parameter address intact.
4. **Process the track.** [InsertProc::user](../src/stellate88/Insert.cpp) supplies the stereo buffers, controls and clock. [Micro.cpp](../src/stellate88/Micro.cpp) verifies the program on the engine side and runs the instructions in `Machine::run`. The browser builds this same C++ for WebAssembly. [Process.cpp](../src/stellate88/Process.cpp) measures the signal before and after the insert for Design.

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

`ui/index.html` lists the Studio's scripts. The browser downloads them together and runs them in order. The hidden page loads its packages from `ui/os/packages.json`.

For the installed web app, `node tools/build.mjs web` makes a copy of `ui` for a site of its own. It writes the build's version into every address and into the service worker, `sw.js`. The worker keeps every file the app needs, so the app works with no connection. The build also joins each page's scripts and styles, and packs the data it starts with, so a page makes about 20 requests instead of hundreds; the worker's files come in a few packs too ([web-bundle.mjs](../tools/targets/web-bundle.mjs)). `ui` itself stays in separate files and needs no build. A page's scripts must stay in the list the page names, for the build to find them.

The engine and the screen share one download of the wavetables. The worklet gets a copy, so the original stays readable.

`?studio=acid`, `?studio=pulse` and `?studio=loss` open those studios in the Studio. The copy also has small pages at two old addresses, `acid.html` and `machine.html`, that lead to the same places.

These tests serve `dist/web`, so make it first:

| Run | It checks |
| --- | --- |
| `node tests/browser/run.mjs pwa-startup` | Acid, Pulse and Loss open online and offline, with their sound and drafts, at every address |
| `node tests/browser/run.mjs pwa-studio` | The Studio can be installed, works offline and keeps its draft and lessons |
| `node tests/browser/run.mjs pwa-update` | A new release arrives while Acid plays. The song goes on, the page's title says **Update ready**, and a reload has the new release and the same draft |
| `node tests/browser/run.mjs pwa-recovery` | A phone that still has the first Acid release gets the current one, and its draft |

The first Acid releases registered a bare `sw.js` that served one saved page for every address, so they cannot say that they are out of date. A visit to `acid.html` or `?refresh=acid` on such a phone reopens that window in the current Studio. Its other tabs are left alone. The current worker registers as `sw.js?editor=1`.

## Kinds of sound

A track is NEURON, CUBE, SAMPLE, AUDIO, STUDIO or VOICE. [sound-kinds.js](../ui/sound-kinds.js) has the rule that says which, for a track and for each sound in the library, and what a press of a kind's button does. The song does not store the kind: it is read from what the track plays. Each track keeps the last sound it had of the other kinds in `kindWas`, which the engine is not sent.

## Layered sounds

Every instrument, layer and drum pad turns its four slots into a [NEURON program](../src/stellate88/Neural9.h), and [Neural9.cpp](../src/stellate88/Neural9.cpp) plays it. In the song, a row of `n9Mat` is a source slot, a destination slot, a way of joining them and an amount. An earlier slot gives its sample now, a later one its last. A row of `n9Input` names a track in place of a slot: it reads that track after its inserts and before its fader, one block late.

The sounds in the Voice factory come from [ui/spl/voices](../ui/spl/voices). `npm run spl:index` compiles them. A song keeps its own copy, so changing the factory does not change old songs.

[Panels](../ui/docs/panels.md) run in [spl-panel.js](../ui/os/app/spl-panel.js). A panel that repeats stores its script in the song, but opening or playing a song never runs it. The notes it made are ordinary ones.

## Movie export

[Render](../ui/os/app/render.js) plays the song off line and codes the film with the browser's own encoder. [mkv.js](../ui/os/host/mkv.js) writes the file. A Node program can use FFmpeg in its place, if it is installed: import `encoder` from [ffmpeg-encoder.mjs](../tools/ffmpeg-encoder.mjs) and give it to `S88Host.use({encoder})`. Stellate ships no FFmpeg.

`node tests/browser/run.mjs movie-export` makes the same card with both, and checks a flash against a click. When it was last measured, before December 2026, both kept every frame and 48,000 samples a second with the two in step. FFmpeg keeps transparency and the browser does not. It needs `ffmpeg` and `ffprobe` and was not run for this guide.

## Libraries from elsewhere

- [Tonal](https://github.com/tonaljs/tonal) gives the names of intervals, through [a generator](../tools/spl_intervals.mjs). The SPL it writes is checked in and runs without npm.
- The [Surge Tuning Library](https://github.com/surge-synthesizer/tuning-library) reads Scala scales and keyboard maps. [Scala.cpp](../src/stellate88/Scala.cpp) is the adapter, used by the native build and the browser.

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
