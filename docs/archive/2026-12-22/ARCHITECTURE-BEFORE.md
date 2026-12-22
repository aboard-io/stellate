# Where a musical change belongs

## The two surfaces

One engine and one document sit under two screens.

| | The Studio | The machine |
| --- | --- | --- |
| Page | `ui/index.html` | `ui/machine.html` |
| What it is | A desktop workstation in the browser's own controls | The drawn 1988 workstation (DMAOS): the full screens, the phone's, and the phone studios (`?studio=acid`) |
| Drawn by | SPL, `ui/spl/libraries/ui-*.spl`, returning a tree that `ui/spl-ui.js` makes into DOM | `ui/os/toolkit` on a canvas, `ui/os/hires` and `ui/os/lores` |
| Code | `ui/spl-ui.js` and the scripts `ui/index.html` lists | `ui/os/`, by package ([guide](../ui/os/README.md)) |
| Runs in | The browser | The browser, the native app (QuickJS), the plugin and the UI tests |

The Studio shows the machine in a frame for **Learn** and for phone studio previews. Both use the engine (`ui/model.js`,
`ui/bridge.js`, `ui/web-backend.js`, `ui/worklet.js`), the document (`ui/os/doc`), the composer (`ui/stellate.js`) and SPL.

### Inside the Studio

- `index.html` lists the scripts. They download together and run in order. Each of the small ones puts one thing on
  `window`; `spl-ui.js`, last, is the page's host: it runs `render_home()` in `ui-home.spl`, at most once a frame, and
  makes the tree it returns into DOM.
- `ui-home.spl` is the page. Its shared pieces are `ui-prim`, `ui-hw` and `ui-dialogs`; the desk is `ui-desk` and `ui-desk-*`,
  the timeline `ui-tl-*`, and the rest one file to a page or panel.
- A control in SPL carries an action, `{do: "mix_track_level", track: 2}`. `dispatchAction` in `spl-ui.js` answers it.
- `ui/raw.css` has the black and white look; `hw-controls.css`, `eurorack.css` and `components.css` the widgets.
- Every edit to the song goes through `Doc.dispatch`, or `dispatchQuiet` while a drag is moving. It can be undone.
- Add a page: its SPL in `ui/spl/libraries/ui-<page>.spl`, its data and actions in `ui/spl-ui.js`, its styles in `ui/raw.css`.

## The repository

| Folder | What is in it |
| --- | --- |
| `ui/` | The web app, served as it is with no build step. `s88engine.wasm` is the engine, built by `wasm/build.sh` and checked in |
| `ui/spl/` | Everything written in SPL: genres, songs, studios, effects, presets, lessons, the Studio's screens |
| `src/stellate88`, `src/vse88` | The sound engine and the video engine, in C++ |
| `src/machine` | The native app: an SDL window with the machine's JavaScript in QuickJS |
| `src/*.cpp`, `ops/` | The C64 plugin the repository began as |
| `tests/` | Unit tests (`*.test.mjs`), the engine's (`s88*.cpp`), the machine's screens (`tests/ui`), real browsers (`tests/browser`) |
| `tools/` | Generators, checks and measuring tools. Each file starts with what it does and how to run it |
| `docs/` | [The index](README.md). Finished plans are in `docs/archive` |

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

## Web startup

The machine's development page and native hosts load individual files in package order.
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

## Reuse across hosts

Stellate can use a library in the tools, in a reference test, or in the running machine. Choose the smallest place that solves the problem. Document the version, license and update path. Keep offline use and reproducible output across hosts.

[Tonal](https://github.com/tonaljs/tonal) supplies interval qualities through [a generator](../tools/spl_intervals.mjs). The package lock pins the implementation. Run `npm ci`, `npm run spl:index` and `node tests/spl-intervals.test.mjs` to rebuild the data and compare every pair in the study with Tonal. The checked-in SPL runs without npm.

[Surge Tuning Library](https://github.com/surge-synthesizer/tuning-library) reads Scala scales and keyboard maps and computes keyboard pitches. [Scala.cpp](../src/stellate88/Scala.cpp) is the adapter shared by native playback and WebAssembly. The keyboard requests pitches through `scala({tuning,key})`. Include `format` and `text` for import. The result contains the document tuning and 128 fractional note numbers, or a problem to display. [Check the integration](#check-scala-tunings).

### Candidates for evaluation

| Library | First comparison | Decision |
| --- | --- | --- |
| [libebur128](https://github.com/jiixyj/libebur128) | Measure the same stereo samples on both sides of a silence, level change and intersample peak. Match time windows and gate resets. | Use an external check of the master meter alongside the local test helpers. |
| [KissFFT](https://github.com/mborgerding/kissfft) | Compare an impulse, a single frequency and seeded noise in Tables, Chip, Glottis and Kinds. Account for inverse scaling and precision. | Consolidate only after comparing output, allocations and cost in native and WebAssembly builds. |
| [image-q](https://github.com/ibezkrovnyi/image-quantization) | Compare Paint photo imports at 16, 32 and 255 usable colours. Round to the chip palette and preserve the transparent entry. | Judge edge detail, gradients and processing time at display size. |
| [Signalsmith Stretch](https://github.com/Signalsmith-Audio/signalsmith-stretch) | Compare offline stretches against the existing WSOLA path on speech, sustained sounds and transients. | Check duration, onset placement and loop seams before considering live use. |

### Check Scala tunings

The [pinned MIT headers](../third_party/surge-tunings/) ship with the source. Only the adapter needs C++20 and exception handling. Compare WebAssembly, native playback tables and direct library calls with a single-configuration Unix build under `build/native`.

```sh
cmake --build build/native --target s88tunings
build/native/s88tunings
c++ -std=c++20 -Ithird_party/surge-tunings tests/tuning-reference.cpp build/native/libs88_engine.a build/native/libs88_musl_math.a -o build/tuneref
node tests/tuning-reference.mjs build/tuneref
```

The [Scala keyboard map example](https://huygens-fokker.org/scala/examples.html) defines the formal octave as the pitch difference between adjacent repeats. The partial-period case advances six degrees of a twelve-degree scale every three keys. At this revision Surge advances by a full period for some entries. Compare against the equivalent six-key map spanning all twelve degrees and check both encodings in Stellate. The test checks excluded keys against equal temperament and unmapped keys against Stellate’s preceding-key rule separately.

## From a phrase to the score

```text
use "music"
let subject = pitches(60, [0, 2, 3, 7])
let answer = transpose(subject, 7)
track.select t=2
note.add notes=pulse(answer, 0, 4, 3, 80)
```

The first two expressions create lists of pitches. The command writes notes to the current pattern. The five arguments to pulse are pitches, first step, distance between attacks, length and velocity. Steps here are sixteenths. Keep alternate phrases as values until the player chooses one.

## From source to the DSP

[DSP patches](../ui/spl/README.md#wire-a-dsp-patch) use `design.dsp` in the [factory](../ui/spl/effects/modulation/patch-tremolo.spl) and [studios](../ui/spl/studios/tool-tape-loop.spl). The catalog generator validates their nodes and wires with `S88Micro.patch` and compiles them before publishing the definitions. The board, Script and studio cards use the same graph builder. Graphs with formulas, nested blocks or rack metadata retain their individual editing commands.

Follow [Tremolo](../ui/spl/effects/modulation/tremolo.spl) from the editor to an insert.

1. **Read the draft.** [The SPL reader](../ui/os/core/spl.js) splits statements into tokens. The editor passes a command check to the parser. [The editor](../ui/os/app/spl-editor.js) compares command and argument names with the registry without evaluating their values. The console, completion and command browser share the argument list. For Tab, the reader can recover names above the caret even before the last `end` exists. The [catalog builder](../tools/spl_catalog.mjs) indexes library definitions and imports.
2. **Compile the effect.** The reader passes the `effect` block to [the effect compiler](../ui/os/core/spl-effect.js). It reads declarations and maps the signal expressions back to their source lines. In Tremolo, `speed` depends on a knob. Its calculation goes before `SAMPLE`. The `beatPhase(1 / speed)` call compiles to a `BCLOCK` block before `SAMPLE`. Inside the loop, `KLAST` reads the phase for each sample. Both channels use the same gain. Clocked effects preview one bar at the current tempo. The compiler checks the emitted instructions with [the JavaScript verifier](../ui/os/core/micro.js).
3. **Install the program.** Running the block calls [effect_build](../ui/spl/libraries/effects.spl). Its `design.program` command stores the program in the song. Use the design on a track to put its index in a USER insert. The faceplate changes knob values by index. Moving a control on screen leaves its parameter address intact.
4. **Process the track.** [InsertProc::user](../src/stellate88/Insert.cpp) supplies the stereo buffers, controls and clock. [Micro.cpp](../src/stellate88/Micro.cpp) verifies the program on the engine side and runs the instructions in `Machine::run`. The browser builds this same C++ for WebAssembly. [Process.cpp](../src/stellate88/Process.cpp) measures the signal before and after the insert for Design.

The [editor tests](../tests/ui/spl.js) check spelling, imports and undo. [SPL tests](../tests/spl.test.mjs) compare the compiled output with reference calculations. [Insert tests](../tests/insert-levels.test.mjs) check the signals on each side of the insert.

An SPL effect compiles to a verified program. Inspect a standalone effect with `open chip` before building it. The program stores source alongside its instructions. Keep optimized kernels native where a port loses sound quality or exceeds the machine budget. Compare the SPL reference, JavaScript machine and WebAssembly output at several settings, then test one audible property directly.

Edit instruction metadata in the native initializer, in opcode order. Run `node tools/instructions.mjs --write` to update the browser table and check in both changes. The opcode enum, interpreter and independent verifiers still require engineering review. The generator rejects unfamiliar expressions.

## Comparing picture programs

[Lava](../ui/spl/pictures/lava.spl) implements the two-wave Plasma setting in [Lava Lamp](../ui/backdrops/06-lava-lamp.json). The VSE-88 schedules the phase offsets and both bends by row and column. Only the final phase sums, sines and palette mapping need both coordinates. The patch uses all 64 instructions. It costs four cycles per pixel before blending. Native Plasma costs three and also supports other wave counts and a wider range of scales. Keep the native source for the existing presets and for tight layer budgets.

Run `node tests/vse88.test.mjs` to compare the two implementations in WebAssembly. The test checks all RGBA bytes of 96 frames across two sizes, including idle and pitched input. It times ticks separately from readback and checks the virtual chip charge independently. A local Node 24 run measured these median times in milliseconds. These are host observations, not a promise about playback on other devices.

| Frame | Native Plasma | SPL Lava | Native cycles including blend | SPL cycles including blend |
| --- | ---: | ---: | ---: | ---: |
| 320 × 200 | 1.16 | 1.01 | 256,000 | 320,000 |
| 384 × 216 | 1.50 | 1.30 | 331,776 | 414,720 |

## Adding a study

Write `ui/spl/lessons/NAME.spl`. Put library imports before the first step. The console splits at top-level step declarations and preserves the session between them. Use existing commands for edits. Give the lesson a `# @study ORDER DESCRIPTION` line and run `npm run spl:index`. Help, completion and the script picker use the [generated catalog](../ui/spl/README.md). Check the composition, a learner edit, Back, replay and the ending. Check pagination in both display modes. Use `lesson source` to inspect the current step and `lesson return` to undo through the first edit of an active study.

## Timing and inspection

In [Answer](../ui/spl/examples/answer.spl), `beats(1, 3)` represents one third of a beat. `melody` pairs pitches and durations. Use `none` for a rest. Reverse or stretch the phrase before calling `score`, which converts absolute onsets to steps and offsets and rounds lengths to at least one step.

Use `use "fx-tremolo"` and call `fx_tremolo()` to compile the library effect in a study. Inspect operator routing with `route A`. The console command `trace 1` runs successive prefixes of the transformation chain in a private engine. `stage 0` plays the untransformed notes. `stage 1` includes the first slot. The preview uses the selected instrument and observes note offsets. Use `play` for sequencer articulations and automation. See `ui/os/app/console-inspect.js`.

## A string in microcode

[Second String](../ui/spl/effects/string/string.spl) models a string driven by the sound that reaches it. Each channel has its own delay line. The average of two successive samples damps high frequencies and adds half a sample of delay. Subtract that time from the requested period to keep the resonance in tune. The feedback gain stays below one even at maximum RING.

Run `lesson string` and compare the last two steps. TUNE 50 selects 220 Hz. TUNE 79 brings the resonance near 330 Hz. The original pluck still uses the native voice. Its sympathetic partner is editable SPL compiled for the DSP.

## Working with a running program

On the large display, **Chip** follows the selected track's first programmable SPL effect into Design. The live controls address that insert. Bypass lets the player compare the original and processed track. **Resume** returns to Notes without running the step again. A pending Design draft must be applied or reverted before opening a different program. On the small display, type `lesson chip` to read the program.

The [effects library](../ui/spl/libraries/effects.spl) accepts control names. Run this after the second step of the tremolo study.

```spl
turn("depth", 31)
```

In a standalone script import `use "effects"` first. Names ignore case. The value is a whole number from 0 to 100. If two effects on a track both have DEPTH, choose a specific instance with `turn_on(2, 0, "depth", 31)`. This addresses the first insert on the third track. Changes use the same undoable command as the slider. Editing a program's source can change all instances of that design.

## Neural9

Every instrument, layer and kit pad compiles its four slots into [Neural9 programs](../src/stellate88/Neural9.h). The [renderer](../src/stellate88/Neural9.cpp) keeps each synthesis algorithm intact. Independent compatible voices can run in SIMD. Routing switches to scalar processing. The twelve selectable A/B models are choices within a graph program.

The Interaction panel connects voices before the patch filter. Each `n9Mat` row holds source slot, destination slot, mode and amount. Earlier slots supply the current sample and later slots supply the preceding sample. Phase and Excite feed the generator. Ring, Subtract, Fold and Follow shape its output.

Each destination can also take one `n9Input` row with a track index in place of the source slot. It reads the previous audio block’s mono signal after track inserts and before the fader. The engine bounds this input and treats missing frames as silence. Reciprocal connections therefore have a delay in each direction. Follow uses a 4 ms envelope, with negative amounts for ducking. Both tracks need active audio for ducking to be audible.

## Factory voices

[Voice sources](../ui/spl/voices) build the Voice factory. `npm run spl:index` first indexes the text collection, then runs [the voice builder](../tools/spl_voices.mjs). The builder uses a headless song with only graph construction commands enabled. It verifies each compiled program and emits a [graph table](../ui/os/core/micro-voices.js) loaded immediately after the DSP core. The menu opens a copy of the graph. A song keeps that copy when the factory changes.

## Interfaces in SPL

[Panels](SPL-PANELS.md) use ordinary SPL values. The library in `ui/spl/libraries/panels.spl` builds control descriptions. The application in `ui/os/app/spl-panel.js` evaluates them in an isolated session, validates proposed note changes and translates them into document operations. Design and Notes share one renderer. Keep musical decisions in the script. The interpreter and renderer share the same control vocabulary for every example.

A loop button supplies a list of edits per variation. The host maps selection indices to pattern notes and validates each pass against the same original. `S88Edits.makeCycle` finds the rectangle that includes the old and new positions, keeps A on the grid and encodes other variants in local coordinates. The operation stores the SPL source and control values under `Sub.panel` in the song. Only explicit source recall opens that text. Loading a song and playing a pattern never execute stored SPL. The native engine uses its existing SUB chain. A recalled panel can propose revisions when A is on the grid. The saved and proposed variations share a rectangle that covers both sets of edits. `S88Edits.expandCycle` preserves newly enclosed notes in the saved passes. The player chooses a version of each letter and commits the combined chain as one document operation. A change to the target, script, selection or choices invalidates an outstanding confirmation.

An effect block also accepts `faceplate`, `control`, `switch` and `meter level` declarations before the signal code. See [Tremolo](../ui/spl/effects/modulation/tremolo.spl). Design and Mix read those declarations from the saved source without adding instructions to the DSP. Graph designs store [design.control declarations](SPL-PANELS.md#give-a-voice-its-own-controls) in `graph.controls` by knob number. The SPL writer emits those declarations alongside knob names. Design, Sound, Mix and Video share the renderer in `v-faceplate.js`. Each binding keeps the native range of its command. SPL supplies group names and declaration order. The renderer orders rows separately from the knob indices used for automation. The host chooses spacing and how to show headings at each size. The small display uses `LO.faceRow` for full-width touch controls in Sound, Mix and Video. Both displays share the same ordering and value formatting.

Design previews draft control declarations from the parsed source without executing the program. The editor caches the parse while the source and tool stay the same. The draft draws read-only values alongside the current signal and compiled listing. Applying a draft runs the existing design replacement command.

## Movie export

The browser uses WebCodecs. A Node host can import `encoder` from [ffmpeg-encoder.mjs](../tools/ffmpeg-encoder.mjs) and register it with `S88Host.use({encoder})`. This is an optional adapter for 48 kHz stereo at 25 or 30 fps. It encodes picture and sound independently, then combines the compressed streams without encoding again. Allow temporary disk space for both tracks and the final file. Call `close()` on cancellation. The browser and native app do not launch FFmpeg.

Run `node tests/browser/movie-export.mjs` with Playwright Chromium, FFmpeg and ffprobe. The test passes the same moving card to both encoders, decodes the result and checks a flash against an audio impulse. On this machine, one second at 960 × 600 produced these VP9 and Opus WebM files.

| Frames per second | Chromium bytes | FFmpeg bytes |
| --- | ---: | ---: |
| 25 | 92,649 | 103,336 |
| 30 | 114,957 | 130,287 |

Both preserved frame count and decoded to exactly 48,000 samples per channel with zero measured offset at the marker. The 31 and 32 frame cases at 30 fps also ended on the requested sample. The browser writes [DiscardPadding](https://www.matroska.org/technical/elements.html) on the final Opus block to trim encoder padding. Chromium flattened alpha to 255. FFmpeg decoded the three test strips as 0, 129 and 255. Choose FFmpeg for transparent source frames. Finished scenes already composited onto an opaque background remain opaque. Size differences depend on the scene and encoder versions.

The adapter calls local executables. Stellate bundles no FFmpeg binaries. The tested FFmpeg 9.1 build reports GPL under `ffmpeg -L`. Before bundling anything, check the actual [FFmpeg build configuration and license](https://ffmpeg.org/legal.html), including any GPL or nonredistributable options. [libvpx](https://chromium.googlesource.com/webm/libvpx/+/refs/heads/main/LICENSE) and [libopus](https://opus-codec.org/license/) use BSD licenses with notice requirements for redistribution.

## Spinning Solid renderer comparison

[Spinning Solid](../ui/spl/pictures/solid.spl) owns the light, tilt and turn controls. The [Three.js trial](../tools/three-solid.mjs) takes the same scene, meshes and poses as the chip. It draws the lettering with flat shading, the teapot with smooth Lambert lighting and the cage with line segments. A render target carries brightness and object identity back to the scene's 16-step colour ramps. This adapter handles this kit's static camera and lights. It omits animated cameras, chart expansion and note cues.

Run `node tests/browser/three-solid.mjs` with Playwright Chromium installed and the local `ui/` server on port 8088. The test checks both Script previews, changes SPL controls and saves comparisons in `build/review/three/`. Across 64 poses, at least 93.7% of the combined foreground area occupied matching palette rows. On matching teapot pixels, the largest per-frame mean brightness difference was 1.64 steps out of 15. The two renderers differ in edge coverage and light interpolation.

| Script display | Chip median / 95th percentile | Three.js median / 95th percentile |
| --- | ---: | ---: |
| HI-RES | 0.67 / 0.91 ms | 2.67 / 2.88 ms |
| LO-RES | 0.57 / 0.63 ms | 2.58 / 2.75 ms |

These are 320 × 200 frame generation times in headless Chromium with SwiftShader software rendering. They include palette conversion and WebGL readback, exclude editor presentation and do not measure hardware GPU performance. Keep the chip for real-time previews and native output. The experiment stays in development tools so the app downloads no Three.js code.
