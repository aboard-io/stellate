# Stellate 88

Play a phrase, change its rhythm and listen to what happens when a second voice answers. Stellate is a programmable musical instrument with a score editor, synthesizers and a library of pieces you can take apart.

[Documentation](docs/README.md) · [Browse the SPL collection](ui/spl/README.md) · [Contribute a musical tool](ui/spl/README.md#your-first-pull-request)

## Play

Serve the bundled browser build from the repository root.

```sh
python3 -m http.server 8088 --bind 127.0.0.1 --directory ui
```

There are two ways in, over the same engine and the same songs.

- [The Studio](http://127.0.0.1:8088/) is the desktop workstation: a song on one page, with Energy, Mix, Sound and the rest in the toolbar. **Learn** opens the lessons.
- [The machine](http://127.0.0.1:8088/machine.html) is the drawn 1988 workstation with its console and phone screens. The native app runs this one.

The rest of this section uses the machine. Wait for the opening screen and press Space. Save any work you want to keep before starting a study. Each one begins a new song.

Choose **Learn** at the bottom left, then **One Note**. You can also press the backtick key to open the console, type `lesson one` and press Return. Try changing the first pitch with `= g4 ~ ~ ~`. Choose **Next** to hear what grows from it. **Show** lets you edit the notes. **Back** undoes the current step and your edits since it began. **Stop** leaves the piece open.

After the last step, choose **Finish**, then **Save As**. Give your piece a name. Open it again from **Files**. If you choose a name already in use, you can cancel before replacing the saved version.

| Try | Listen for |
| --- | --- |
| `lesson one` | The rhythm you can make with a single pitch |
| `lesson space` | A missing kick that comes back early |
| `lesson three` | Three equal notes against two |
| `lesson voices` | A cello and violin moving apart |
| `lesson ground` | A held note changing character over a descending bass |
| `lesson home` | A bass note changing where a chord leads |
| `lesson string` | The sound left after the pluck |
| `lesson bell` | The bright strike of a bell fading into a single pitch |
| `lesson tremolo` | A pulse inside a sustained organ note |
| `lesson echo` | A delay playing a second rhythm |
| `lesson acid` | A filter giving a repeating line new accents |
| `lesson fugue` | Three voices entering with the same tune |

During **A Pulse Inside a Note**, choose **Chip** on the second step. Move **Depth** to hear the pulse fade. Click **Effect On** to bypass the program and click again to bring it back. **Resume** returns to the score. The sliders change the current track. Editing the source and choosing **Apply** changes every instance of that design in the song.

In the Design preview, **Note** holds a pitch, **Arp** plays an arpeggio and **Phrase** repeats the selected track’s written notes. An empty pattern uses the arpeggio. Starting a preview stops the song. Press **Stop** or Escape to release the notes, then **Play** to hear the full piece. Use **Again** to replay a study step.

Hover over a microcode instruction to follow its direct register connections. Amber step numbers show where its inputs came from. Green numbers show which later steps use its result.

On the third step of `lesson acid`, type `trace 1`. Choose **Original** and **Next Stage** to hear the pattern before and after Acid adds notes. **Mix** brings back the full arrangement. You can also type `stage 0`, `stage 1` and `play`. The preview plays the pitches, timing and velocities through the current instrument. Use the mix to hear slides, accents and automation.

While a lesson is active, type `lesson source` to read the step or `lesson return` to undo the study from history. If that edit has expired, choose **Restore** to load the copy held for the active study. You can undo the restore. Closing the app or leaving the study discards that copy. The [listening guide](docs/LISTENING.md) pairs the studies with music and historical sources.

To see how an effect works, enter `open effects/tremolo`, then `open show` for its SPL source or `open chip` for its DSP instructions and cost. Neither command applies the effect. `open run` builds a design. Select the intended track and use `design.use` to apply it.

## Write a musical tool in SPL

In the machine's **Notes**, select a few hi-hats and choose **SPL → Drifting rhythm**. Press **Hear the cycle**. The hats move one step later on each pass while the other drum hits stay put. Choose **Make a looping SUB** to keep the variations in your song. The source button beside **Repeats** opens the script.

For a shorter experiment, select one snare hit and choose **SPL → Ripple**. Turn off the first switch to hear just the echoes. The others choose where the echoes land.

Choose a track with a melody. In **Design → Script → Open**, choose **Orbit** under **Panels** and press **Run**. Tap steps, turn **Rotation** and compare the original with the new phrase. Try **Swap inside and outside**. Can you keep the downbeats steady while the other pitches trade places?

In **Notes**, press **SPL** to close the panel, select just a phrase, then choose **SPL → Run open panel**. **Keep the rotation** applies the preview in one undo step. Edit [Orbit](ui/spl/panels/orbit.spl) to change the panel itself or read [how to build a panel](docs/SPL-PANELS.md).

## Build and check

The browser runs the checked-in WebAssembly and JavaScript. Native builds need a C++20 compiler for the [Surge tuning adapter](docs/ARCHITECTURE.md#check-scala-tunings). Rebuild the engines after native changes with the [WebAssembly scripts](wasm/). For a native engine test without plugin dependencies, use CMake 3.22 or newer and a C++17 compiler.

```sh
cmake -S . -B build/engine -DS88_PLUGINS=OFF -DS88_NATIVE=OFF -DCMAKE_BUILD_TYPE=Release
cmake --build build/engine --target s88micro
ctest --test-dir build/engine -R '^s88micro$' --output-on-failure
node tools/instructions.mjs
node tests/spl.test.mjs
node tools/test.mjs '/^console:/'
```

`tools/test.mjs` drives the machine's screens. The Studio and everything else that needs a real page is tested in a browser with Playwright. Give it part of a file's name, or nothing to run them all.

```sh
node tests/browser/run.mjs studio
```

To find your way around the source, start with [the two surfaces and the repository map](docs/ARCHITECTURE.md#the-two-surfaces).

Run a complete study without opening a window with `node tools/spl.js ui/spl/lessons/one.spl`. Use `npm ci` for the development type checker.

[Vision](docs/VISION.md) · [Architecture](docs/ARCHITECTURE.md) · [Roadmap](docs/ROADMAP.md) · [Machine reference](docs/STELLATE88.md) · [Known issues](docs/ISSUES.md)

For the original C64 project, host builds, sample provenance and licensing notes, see the [previous README](docs/archive/2026-12-12/README-original.md) and [license](LICENSE).
