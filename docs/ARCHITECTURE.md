# How it is built

For people who change the code. It says where things are, what happens between a press and a sound, and what to run after a change. Sounds, controls and numbers are in [the machine's reference](STELLATE88.md).

## The two surfaces

One engine and one song sit under two screens.

| | The Studio | The full machine |
| --- | --- | --- |
| Page | `ui/index.html` | `ui/machine.html` |
| What it is | The front door: a song on one page, and the Library | The older screen, drawn on a canvas, its phone screens, and the phone studios (`?studio=acid`) |
| Drawn by | SPL, `ui/spl/libraries/ui-*.spl`. It returns a tree and `ui/spl-ui.js` makes HTML of it | `ui/os/toolkit` on a canvas, for `ui/os/hires` and `ui/os/lores` |
| Code | `ui/spl-ui.js` and the scripts `ui/index.html` lists | `ui/os/`, by package ([guide](../ui/os/README.md)) |
| Runs in | The browser | The browser, the native app, the plugin and the UI tests |

They share the engine (`ui/model.js`, `ui/bridge.js`, `ui/web-backend.js`, `ui/worklet.js`), the song and its undo (`ui/os/doc`), the composer (`ui/stellate.js`) and SPL (`ui/os/core/spl.js`).

The Studio also uses the full machine from inside:

- [machine-frame.js](../ui/machine-frame.js) shows it in a frame for rooms, loop studios, courses, tutorials and pictures. A framed room has a song of its own. **KEEP AS MY SONG** brings it over.
- [song-runner.js](../ui/song-runner.js) runs a script in a hidden one when the script needs every command. A script that only puts a song runs in the page.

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

- A song is an SPL script that makes it, in `ui/spl/songs`. The public-domain pieces are in `ui/spl/scores`, written from MIDI and MusicXML files by [import_midi.mjs](../tools/import_midi.mjs). [song-spl.js](../ui/os/doc/song-spl.js) writes a script from a song and builds a song from a script. The JSON in `ui/songs` is what the full machine's FILES and the tests open.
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
| `src/machine` | The native app: an SDL window with the full machine's JavaScript in QuickJS |
| `src/*.cpp`, `ops/` | The C64 plugin the repository began as |
| `tests/` | Unit tests (`*.test.mjs`), the engine's (`s88*.cpp`), the full machine's screens (`tests/ui`), real browsers (`tests/browser`, `tests/daw`) |
| `tools/` | Generators, checks and measuring tools. Each file starts with what it does and how to run it |
| `docs/` | [The contents](README.md). Finished plans are in `docs/archive` |

## Who owns what

| Responsibility | Source | Check |
| --- | --- | --- |
| Devices, file access and playback | `ui/web-backend.js`, `ui/worklet.js`, `src/machine`, native hosts | Compare host output and timing |
| Rendering, scheduling and memory | `src/stellate88`, `src/vse88` | Native tests and WebAssembly renders |
| DSP instruction metadata | `src/stellate88/Instructions.inc` | `node tools/instructions.mjs`, then native `s88micro` |
| DSP compiler and verifier | `ui/os/core/micro.js`, `ui/os/core/spl-effect.js` | `node tests/micro.test.mjs`, `node tests/spl.test.mjs` |
| Musical values and reusable programs | `ui/spl/libraries/music.spl`, `ui/spl/` | Run the script whole and in a session |
| Editing, undo and command descriptions | `ui/os/doc`, `ui/os/core`, `ui/os/app` | Command and undo tests |
| The Studio's views and actions | `ui/spl/libraries/ui-*.spl`, `ui/spl-ui.js` | `node tests/browser/run.mjs studio` |
| The machine's views and controls | `ui/os/toolkit`, `ui/os/shell`, `ui/os/hires`, `ui/os/lores` | Layout checks and real clicks at both sizes |
| Historical audio renders | `tests/reference/audio` | Preserved for comparison. Fresh renders belong under `build/` |

Follow the [package boundaries](../ui/os/README.md). The application runs without a bundler in several hosts. Keep the document and musical operations independent of drawing.

## What to run after a change

| You changed | Run |
| --- | --- |
| Any `.spl` file | `npm run spl:check`. If it says something is out of date, `npm run spl:index` |
| The full machine's screen | `node tools/test.mjs '/^console:/'`, with the page's own name |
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
cmake -S . -B build/engine -DS88_PLUGINS=OFF -DS88_NATIVE=OFF -DCMAKE_BUILD_TYPE=Release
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

The [editor tests](../tests/ui/spl.js) check spelling, imports and undo. [SPL tests](../tests/spl.test.mjs) compare the compiled output with reference calculations. [Insert tests](../tests/insert-levels.test.mjs) check the signals on each side of the insert.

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

The full machine's page and the native hosts load its files one at a time, in package order.
For the installed web app, `tools/build_pwa.mjs` groups consecutive required
scripts from that list. The Studio's files are copied one by one, and each address carries the build's version. The browser fetches the groups together and executes
them in order. Optional scripts keep their own URLs. The offline cache stores
the groups once and omits the individual scripts inside them.

The screen and web audio engine share the wavetable download. The worklet
receives a copy so transferring its buffer leaves the original readable for
the display and audio recovery.

Build with `node tools/build_pwa.mjs build/pages`, then serve that directory
on localhost. Run `node tests/browser/pwa-startup.mjs http://localhost:8107/` with
the server's port. A fresh studio installation caches Acid and Pulse. The
first handoff to the full editor needs a connection. The test checks both
studios offline, then the shared wavetable download and both editor displays
offline after handoff.

Run `node tests/browser/pwa-update.mjs build/pages` to serve two releases locally.
The page and worker share a build identifier. The studio compares its
stamp with the active worker after a change of controller or a return from
the background. An untouched launch can reload on activation within 45 seconds.
After input, Files offers a reload once installation succeeds. The test checks
automatic adoption, playback, an unavailable draft store and offline recovery
of the selected section.

Early Acid builds registered bare `sw.js` and served the same cached shell for every navigation. They cannot react to a change of controller. On an explicit `acid.html?studio=acid` visit (or the older `?refresh=acid` link), the replacement worker installs the studio files and reopens only that recovery window. Navigation must start without awaiting its response inside activation, since the fetch waits for activation to finish. The current shell consumes the request immediately. The full editor registers separately with `?editor=1` so its offline installation still runs after recovery.

Run `node tests/browser/pwa-recovery.mjs build/pages` for the stale shell case. Pass an archived Acid release directory as a second argument to check an actual saved tempo across migration and offline reload. Set `WEBKIT=1` to repeat in WebKit.

## Layered sounds

Every instrument, layer and drum pad turns its four slots into a [Neural9 program](../src/stellate88/Neural9.h), and [Neural9.cpp](../src/stellate88/Neural9.cpp) plays it. In the song, a row of `n9Mat` is a source slot, a destination slot, a way of joining them and an amount. An earlier slot gives its sample now, a later one its last. A row of `n9Input` names a track in place of a slot: it reads that track after its inserts and before its fader, one block late.

The sounds in the Voice factory come from [ui/spl/voices](../ui/spl/voices). `npm run spl:index` compiles them. A song keeps its own copy, so changing the factory does not change old songs.

[Panels](../ui/docs/panels.md) run in [spl-panel.js](../ui/os/app/spl-panel.js). A panel that repeats stores its script in the song, but opening or playing a song never runs it. The notes it made are ordinary ones.

## Movie export

[Render](../ui/os/app/render.js) plays the song off line and codes the film with the browser's own encoder. [mkv.js](../ui/os/host/mkv.js) writes the file. A Node program can use FFmpeg in its place, if it is installed: import `encoder` from [ffmpeg-encoder.mjs](../tools/ffmpeg-encoder.mjs) and give it to `S88Host.use({encoder})`. Stellate ships no FFmpeg.

`node tests/browser/run.mjs movie-export` makes the same card with both, and checks a flash against a click. When it was last measured, before December 2026, both kept every frame and 48,000 samples a second with the two in step. FFmpeg keeps transparency and the browser does not. It needs `ffmpeg` and `ffprobe` and was not run for this guide.

## Spinning Solid renderer comparison

[Spinning Solid](../ui/spl/pictures/solid.spl) can also be drawn by three.js, through [three-solid.mjs](../tools/three-solid.mjs), to check the chip's drawing. `node tests/browser/three-solid.mjs` compares the two and writes pictures to `build/review/three/`. It needs the page on port 8088 and was not run for this guide.

Measured before December 2026, with no graphics card in use: the chip took 0.6 to 0.7 ms for a 320 by 200 frame and three.js 2.6 to 2.7 ms. So the chip draws the pictures, and the app does not download three.js.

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
