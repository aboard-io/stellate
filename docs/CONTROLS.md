# Controls and the portable controller

Open the **Controls** panel to test a menu on different combinations of knobs, pads and displays. The browser simulator is available without hardware. The Silverfish sound generator has been tested in a simulated Schwung host on a Mac. The steps for the portable controller describe hardware validation still needed. See [Targets](TARGETS.md) for the broader integration.

## The panel in the browser (step 1)

Choose **Controls** under Studios or open `#lab:controls/in`. Run `ui/spl/racks/silverfish.spl`, select track 2 and turn a knob to try the acid voice. The panel is registered in `ui/studio-labs.js` and loaded by `ui/room.html`.

- **Layouts:** 8 knobs, 32 pads and 16 steps (the controller's); 4 knobs; 1 knob. `S88ControlSurface.LAYOUTS` holds them; `controls.use` takes any other numbers.
- **Keys:** the arrows turn a knob, Page Up and Page Down turn it further, Home and End go to its ends. `[` and `]` turn the page, `M` is the menu, `Esc` goes up, `W` says where you are, Space plays.
- **Commands:** all of it is `controls.*` (`ui/os/app/controls.js`): `use touch turn set pad step page bar open back menu move enter track pads octave where`. A turn runs the knob's own command, so one touch is one undo step.

| File | What it does |
| --- | --- |
| `ui/os/core/menu.js` | The tree. An instrument's own knobs come first; every name has its word in `ui/locales/en/tree.ftl`, made by `tools/tree_words.mjs` |
| `ui/os/core/control-surface.js` | The contract (section 2): `view()`, `send(intent)`, `lights()`. It draws nothing |
| `ui/controls-screen.js` | The 128x64 screen: a view in, dots out. It needs no page, so a device can use it |
| `ui/controls-panel.js`, `.css` | The panel: knobs, pads, steps, menu, speech |

Use `S88ControlSurface` for the panel session. `S88Controls` in `ui/kit/controls.js` supplies the visual controls. Knobs require a bounded range or named choices. Actions that need more input or would make a destructive change stay in the menu. List choices use Fluent messages from `ui/locales/en/tree.ftl`. Chord pads are a proposal.

**What is left for step 2.** An 8-knob MIDI box needs pickup, so that a knob does not jump: `knobAbs` sets the value at once today.

## The module for the controller (step 3)

The Silverfish module targets Schwung's `sound_generator` interface. The original test used a local stand-in on a Mac. That run did not build or test the controller binary. Confirm the target build and hardware measurements independently.

    node tools/build.mjs portable

That bakes the instrument, builds the library for this machine, tries it, and puts the package in `dist/portable/`. If a compiler for the controller is there it builds that library too, and `stellate-silverfish-module.tar.gz`. If not, it says what is missing.

| File | What it does |
| --- | --- |
| `tools/portable/Module.cpp` | The module: the engine behind Schwung's calls, with no JUCE and no JavaScript |
| `tools/portable/schwung.h` | The few declarations it needs of Schwung's, written by us |
| `tools/portable/screen.js` | The screen, the knobs and the lights, in plain JavaScript. It makes the view; `ui/controls-screen.js` draws it |
| `tools/portable/bake.mjs` | From the plug-in's `plugin.json` and `bank.txt`: a header for the library, `module.json`, `ui.js`, `ui_chain.js` |
| `tools/portable/portable.cmake`, `tools/portable/aarch64.cmake`, `tools/portable/Dockerfile` | The build, and the compiler for the controller |
| `tests/portable/host.cpp` | The stand-in host: it checks and measures. With `--time` it only measures, and that runs on a controller too |
| `tests/portable/screen.test.mjs`, `tests/portable/parity.mjs` | The screen, sent what a controller sends; the sound beside the browser's engine |

**How it works.** Schwung makes nearly every call from the audio callback, setting a knob included. So the calls only write numbers down, and a thread of ours, off the audio's core, puts them in the song. For another preset the sound falls silent over 6 ms, the song changes, and it comes back in 1.5 ms; a note played meanwhile waits. Knobs go to the host as 0 to 1. The saved state is the preset's name and each knob by its id.

**On the screen.** It opens on the knobs. The wheel turns the page, a click opens the sounds, a click there takes one, and Back goes up. The controller keeps its own pads and steps, so we send no lights unless the host lends them to us.

**Measured on a Mac** (M1 Ultra, one instance, one voice, every note an accent or a slide):

| What | Result |
| --- | --- |
| A block of 128, which lasts 2902 µs | About 64 µs on average, 135 µs at the 99th percentile in one run |
| Memory | 29 MiB for the first instance, 24 MiB more for a second, down from 67 and 60 MiB |
| Loading | About 0.12 s, on its own thread |
| Beside the engine used directly, and beside the browser's engine | The same, to the rounding: 0.5 of 32767 |
| Allocations while playing | Zero observed on the Mac, including the first silent block |
| A new picture | About 0.7 ms in the Node test, 166 rectangles, at most 23 a second |

The fixed bank plays one track. The controller build skips the eight unused
send processors, 30 seconds of capture, the remix history and the spare
machines for user wave programs. It also skips building the sample and
oscillator tables. The bake checks that every preset uses Silverfish alone.
Other builds keep the full engine. The module reads
only `bank.txt`, checked against the bake before loading. It writes no files
and sends no logs. The host owns the state string buffer. Version 1 and
older unversioned objects are accepted. Unknown versions leave state alone.

The controller's processor is likely five to ten times slower than this Mac's at such work. That gives **0.3 to 0.65 ms a block of about 2.4 ms there is**. It is a guess from the kind of processor, not a measurement. A new picture may take 3 to 8 ms there, on a core the audio does not use.

### Checked on the web, 2026-12-25

Read, not copied, from the `main` branch of `github.com/charlesvestal/schwung`:

- `src/host/plugin_api_v1.h`: the order of the fields in both structures, the entry `move_plugin_init_v2`, the sources of MIDI (0 controller, 2 USB, 3 host), 44100 Hz and 128 frames. Every call may be on the audio callback; loading and unloading are on an ordinary thread. About 2370 µs of each block are free.
- `docs/MODULES.md`: the fields of `module.json` and its 8 KB limit, the name `dsp.so`, the folder, `chain_ui` with `handleBack` and `onSurfaceClaimed`, and that a synth must answer `ui_hierarchy` itself.
- `docs/API.md`: the numbers of the knobs, wheel, buttons, pads and steps; relative turns; the drawing calls; about 60 lights a frame; Shift + volume touch + jog click as the way out.
- `docs/REALTIME_SAFETY.md`: what an audio call may not do, and that core 3 is the audio's.
- `scripts/install.sh`, `scripts/uninstall.sh` and [the manual](https://schwung.dev/manual.html): what step 4 below says they do.
- `schwung-dx7`, `scripts/Dockerfile` and `build.sh`: its modules are built on Debian bookworm, with `-fno-gnu-unique` so that a library can be unloaded.
- [Raspberry Pi's page](https://www.raspberrypi.com/products/compute-module-4/): the Compute Module 4 has four Cortex-A72 cores at 1.5 GHz. That the controller holds one is from [iFixit](https://www.ifixit.com/Guide/Disassembling+Ableton+controller+Backplate/178652).

These pages were read through a tool that sums them up, so compare `tools/portable/schwung.h` with the real header once before the first load.

### Assumptions to check on the day

1. **glibc.** The controller's version is unknown. The Docker build uses Debian 12 (glibc 2.36), and the library it makes asks for no more than 2.35. Both ARM binaries must pass `readelf` checks for that ceiling and static C++ and GCC runtimes. Check actual requirements on the day.
2. **Memory.** How much the controller has free is unknown. Measure it with the timing host before installing.
3. **Time.** See above: a guess.
4. **`host_module_get_param` and `host_module_set_param` in `ui_chain.js`** reach the slot's own sound, under our own names for the knobs. A comment in Schwung's source suggests it; the page does not say.
5. **What reaches `onMidiMessageInternal` there:** the knobs (71 to 78), the wheel (14), its click (3), Shift (49) and the arrows (62, 63).
6. **A finger on a knob** arrives as notes 0 to 7, with 127 and 0. We ask for them with `raw_midi`, which also switches off other changes Schwung makes to MIDI. If the pads play oddly, take it out: a knob then shows large when it is turned.
7. **Drawing:** what `fill_rect` draws stays until it is cleared, and is shown without `host_flush_display`. We paint again every 100 ms in case something else has drawn.
8. **Clock.** Without `Date.now()` the screen estimates elapsed time from 344 ticks a second.
9. **`ui_hierarchy` and `chain_params`:** the exact fields for a list of presets (`list_param`, `count_param`, `name_param`, `children`) are pieced together from two pages.
10. **State:** the host asks for `state` as text and gives the same text back, under 8 KB.
11. **The tempo** comes from `get_bpm`, and whether it plays from `get_clock_status`. Only the screen uses them.
12. **The lights' colours** (118 grey, 120 white, 125 blue) and their form, only if the host ever lends us the pads.
13. **Running a program over SSH** from `/data/UserData` is allowed (step 4, part 4).

## Today in this repository

- **Tree:** `ui/os/core/menu.js` (`S88Menu`) walks `ui/os/doc/schema.js`, `ui/os/doc/settings.js` (`S88Settings`), and `ui/os/core/commands.js` (`S88C`). `S88Menu.controls(path, { knobs, pads, page })` already pages controls for any N and M (`short` ≤ 8, `text` ≤ 10), tested in `tests/graph.test.mjs`.
- **Host & MIDI:** `ui/os/host/host.js` (`S88Host`) holds `say`, `confirm`, `prompt`, `gesture`, `go`. `ui/os/app/midi-knobs.js` and `ui/midi-io.js` handle MIDI CC and clock. The surface contract is `ui/os/core/control-surface.js`.
- **Engine & bake:** `CMakeLists.txt` builds JUCE-free `s88_engine` (`-DS88_PLUGINS=OFF`). `src/stellate88/Studio.h` and `WasmApi.cpp` drive audio via JSON commands, `setValues`, MIDI, and `setHostClock`. `plugins/bake.mjs` and `plugins/PluginShell.cpp` play presets as plain numbers with no JS. (`src/host/` hosts *other* makers' plug-ins inside Stellate.) `tools/portable/` wraps the same bank for Schwung. Missing: lower song RAM (420–690 MB in browsers today, [TARGETS.md](TARGETS.md)).

## 1. The tree

Use `S88Menu` as the source of menus, knob pages and pad pages.

1. **Derive from schema, settings, and graph.** `S88Settings.how` derives kind (`turned`, `chosen`, `switched`, `steps`, `typed`, `drawn`), range, step, unit, and curve; `S88C` supplies commands. Knobs take `turned`/`chosen`/`switched`; pads take `pressed`/`played`/`steps`/`pad`. Exclude commands with unbound `wants` from pad pages.
2. **Promote hosted instrument knobs.** On tracks holding a rack, studio, or drum machine (`S88Hosts.at`), `Track > Sound` lists `S88Hosts.params(song, t)` first—live slots `0..11`, then the rest—ahead of generic patch fields.
3. **Override order only, never pages.** Hand-made priority lives only in `FIRST` (`menu.js`), `MODS` (`settings.js`), or an instrument's `slots`/`assign` list (`hosts.js`, `plugins/catalog.json`). Every device slices that order by its N and M.

Generating pages from shared declarations keeps them consistent across the plugin catalog, track kinds and commands. Check `plugins/catalog.json` and `tests/core.test.mjs` for coverage.

### Example data (N = 8 knobs, M = 8 pads)

- **Instrument — Silverfish** (`ui/spl/racks/silverfish.spl`, 11 live knobs from `S88Hosts.params` under `Track > Sound`):
  - *Page 1/2 (slots 0–7):* `Cutoff` (150..2600 Hz log), `Reso` (0..100%), `Env` (0..100%), `Decay` (0.2..2.5 s log), `Accent` (0..100%), `Tune` (-12..12 st), `Wave` (0..100%), `Drive` (0..100%).
  - *Page 2/2 (slots 8–10):* `Wild` (0..100%), `Sweep` (0..2), `Volume` (0..100%).
- **Track — Track 3 `KEYS`** (`ui/songs/river.json`, `S88Menu.controls('Track 3', { knobs: 8, pads: 8 })`):
  - *Knobs (page 1/7):* `Level` (0..100, `5`, `track.level`), `Place` (-100..100, `L10`, `track.pan`), `Bright` (0..127, `92`, `patch.value`), `Edge` (0..127, `8`, `patch.value`), `Decay` (0..100, `50`), `Drive` (0..127, `0`, `patch.value`), `Mute` (`Off`, `track.mute`), `Solo` (`Off`, `track.solo`).
  - *Menu:* `Sound`, `Pattern`, `Effect`, `Tone`, `Level`, `Timing`, `MIDI`, `Place in the room`, `Tuning`, `Clip`.

## 2. Contract between tree and surface

**Recommendation:** Add an `S88ControlSurface` session beside `S88Host`. Surfaces declare `{ knobs, encoder: 'rel'|'abs', knobTouch, pads, steps, buttons, lights: { colors, maxPerFrame }, screen: { w, h, bits }|null, speech }`. The session emits immutable **view frames** (breadcrumb, `page/pages`, N knobs, M pads/steps, toast, spoken cue) and accepts **intents** (`knobTouch`, `knobDelta`/`knobAbs`, `padNote`, `stepToggle`, `nav`, `act: play|rec|undo|redo|where`).

All words, units, and cues resolve via Mozilla Fluent (`ui/lib/l10n/index.js`, `ui/locales/en/*.ftl`) and `S88Units` (`ui/music-labels.js`), closing the `ui/os/` gap in [LANGUAGES.md](LANGUAGES.md). Light diffs cap at `lights.maxPerFrame` (≤ 60 on the controller).

Keep LED and drawing logic in the device adapter. The session handles paging, touch previews, undo grouping and translation so a nonvisual surface can use the same commands.

| Surface | Declares | Receives | Sends |
| --- | --- | --- | --- |
| **the portable controller** | 8 rel knobs (`knobTouch`), 32 pads, 16 steps, 4 track + jog/nav/transport, 128-colour LEDs (≤ 60/frame), 128×64 1-bit | Breadcrumb, 8 knobs + touch focus, 32 pad colours, 16 step LEDs, toast | `knobTouch`, `knobDelta`, velocity `padNote`, `stepToggle`, jog/nav, track, transport, `undo` |
| **8-knob MIDI box** | 8 abs knobs, 0–8 pads, no lights, no screen | Optional CC feedback; pickup state | `knobAbs` (CC via `ui/midi-io.js`), page prev/next |
| **Phone screen** | 4–8 virtual knobs, 16 pads, colour screen | Frame as sliders, pads, menu | `knobAbs` + `gesture`, `padNote`, taps |
| **Text only** | 0 knobs, 0 pads, terminal | Plain lines (`S88Menu.list`/`controls`, `Host.say`) | Paths, commands, values (`ui/repl-engine.js`) |
| **Screen reader** | Keyboard nav, semantic DOM, `speech: true` | ARIA tree, live cues, `where` | Arrows, Enter/Esc, step, `Space`, `W`, `/` ([ACCESSIBLE.md](ACCESSIBLE.md)) |

## 3. What runs on the controller first

The first module uses a prebuilt instrument through `sound_generator`. It can produce audio without loading the JavaScript command graph.

`s88_engine` compiles without JUCE, and `plugins/bake.mjs` outputs `plugin.json` + `bank.txt` (played without JS in `plugins/PluginShell.cpp`). Wrapping `s88_engine` in Schwung's `api_version 2` C API (`move_plugin_init_v2`, `render_block` at 44100 Hz / 128 frames int16, `on_midi`, `set_param`/`get_param`) with a QuickJS screen baked from `plugin.json` proves audio on the controller first, without betting on `ui/os` (6.8 MB JS) or 420–690 MB song RAM ([TARGETS.md](TARGETS.md)).

*Runners-up lose:*
- **Whole graph in QuickJS first:** QuickJS ticks ~344 Hz, warns against heavy per-tick work, and gives no RAM limit. Loading 6.8 MB JS plus `ui/samples.wav` (19 MB) and `ui/tables.wav` (18 MB) risks OOM or stalls.
- **Computer graph + portable controller first:** Needs a custom host bridge, requires a computer, and leaves the controller's RAM and core-3 2.9 ms budget unmeasured.

**Measure on the controller before Step 2:**
1. Free RAM (unknown), `dsp.so` RSS idle vs preset loaded, and QuickJS heap ceiling.
2. Core-3 `render_block` median and p99 time (2.9 ms budget) for Silverfish, Piano, and 4–8 tracks.
3. Parse time and 344 Hz tick jitter of stripped `ui/os` (no `video/`, `export/`, or `composer`).
4. `glibc` version (build ceiling 2.35) and whether Schwung forwards MIDI clock/transport to `sound_generator` (*assumption*).

## 4. Playing

**Recommendation:** Lock the controller's pads to track kind, follow the controller's clock in module mode, merge knob touches into one undo step, and hold a fixed three-band 128×64 layout.

- **32 pads (68–99, 4×8):** Melodic tracks (`mode` 0/1/2) play in-key fourths from `song.key`/`song.scale` (`M.SCALES`, `ui/model.js`), roots bright, scale tones dim, `Shift + Up/Down` shifts octave (`keys.octUp`/`keys.octDown`, `ui/os/app/shell.js`). Drum tracks (`mode` 3) play velocity kit pads (`keys.play`) and set `C.front({ pad })`. Chord mode plays `S88Chords` voicings (`ui/os/music/theory.js`, `keys.hear`).
- **16 steps (16–31):** Toggle steps on the active drum pad (`drum.hit`) or mono track (`step.*`, `ui/os/app/notes.js`); `Shift + Left/Right` pages bars.
- **4 track buttons:** Jump to tracks 1–4 (`C.front({ track })`), `Shift` for 5–8.
- **Clock & transport:** In `sound_generator`, lock to the controller via `Engine::clockInBlock` / `Engine::setHostClock` (`src/stellate88/Process.cpp:651-674`, `ClockIn.h`)—*assumption:* Schwung passes MIDI clock (`0xF8`/`0xFA`/`0xFC`) or transport params. In `overtake`/`standalone`, `Play`/`Record` drive `S88Transport` (`ui/os/core/transport.js`) and `Capture` calls `grabTape` (`Studio.h`).
- **Undo:** `Undo` runs `edit.undo`, `Shift + Undo` runs `edit.redo` (`ui/os/app/song.js`). Knob touch opens one `merge` gesture (`commands.js`) and release closes it. Step 1's `dsp.so` keeps a 16-entry `{param, prev}` ring buffer.
- **128×64 orientation (1-bit, ~11 Hz):** Top 10 px (inverted): `T2 BASS · Sound 1/2` + play/BPM. Middle 38 px: knobs or 3-row menu (`Jog` scrolls, click enters); **touching any knob** expands it full-width (`CUTOFF · 1.2 kHz` + bar) without changing value, returning 600 ms after release. Bottom 16 px: `Host.say` toast or hint. `Back` climbs one level. Never intercept `Shift + Volume touch + Jog click` (Schwung's exit).

Use the full 4 × 8 grid for the selected track type. Keep a visible menu heading on the 128 × 64 screen.

## 5. Low vision and no vision

**Recommendation:** Emit Fluent spoken cues on focus, knob touch, and value change, and encode pad state by position and brightness/pulse—never hue alone.

- **Spoken:** Focus or **touching a knob without turning** speaks `"<place>, <name>, <value>"` (`"Filter, Bright, 92"`), letting blind players inspect controls silently. Turning debounces speech (~150 ms). Disabled actions speak `why`. **Where am I** (`W` in [ACCESSIBLE.md](ACCESSIBLE.md), `Shift + Menu` on the controller) speaks `"Track 2, BASS, Pattern A, Filter, page 1 of 2"`. Web/phone use ARIA live regions; on the controller (*assumption:* no OS TTS), use earcons or optional built-in speech (`src/stellate88/Words.cpp`).
- **Lit & legible:** Roots bright steady, playhead pulsing, muted off. The controller offers a 16 px double-height single-knob readout; web/phone keep ≥ 7:1 contrast and ARIA sliders ([ACCESSIBLE.md](ACCESSIBLE.md)).

Generate spoken cues from the same tree as visible labels. See [accessibility](ACCESSIBLE.md) for keyboard and screen reader coverage.

## 6. Tests without the device

**Recommendation:** Gate changes on three device-free suites:

1. **Tree vs instruments (`tests/controls-tree.test.mjs`, Node + `tests/headless.js`):** Loads every track mode, physical model (`M.KINDS`), and rack/studio in `plugins/catalog.json`; checks unique `short` (≤ 8), `text` (≤ 10), ranges/steps, `S88Hosts.params` on pages 1–2, zero missing `S88L10n` IDs, and undo on every knob.
2. **Surface fuzz (`tests/controls-fuzz.test.mjs`, Node):** Seeded walk (like `tests/commands/run.js`) across `8/32`, `4/0`, `1/0` layouts firing touches, turns, pads, steps, Back, Menu, Undo, Play; checks zero throws, empty `Doc.errors`, schema validity, 1-step undo, and `Back` reaching root.
3. **Schwung simulator (`schwung-wasm`, MIT, Playwright via `tests/browser/run.mjs`):** Runs the QuickJS UI and wasm `dsp.so` to check 128×64 output, 11 Hz draw / 344 Hz tick budget, ≤ 60 LED msgs/frame, and audio parity with `ui/s88engine.wasm`.

Run these checks in CI before testing physical hardware. They catch errors without touching a device or needing to restore its firmware.

## 7. Steps in order

Aligned with [TARGETS.md](TARGETS.md) (Steps 4 and 7); each step gives something to hold and try:

1. **Tree polish + browser simulator** *(done; no device)* — Promote `S88Hosts.params`, localize labels via `S88L10n`, build `S88ControlSurface`, browser panel (N knobs, M pads, 128×64, ARIA), and tree/fuzz tests. *Proves:* one tree serves every layout. *Stopper:* `tools/l10n.mjs check` until catalogued.
2. **8-knob MIDI controller on Mac/browser** *(owner's hands; controller untouched)* — Wire a MIDI box via `ui/midi-io.js` to `S88ControlSurface`. *Proves:* paging, pickup, and undo by hand. *Stopper:* jumps on absolute pots.
3. **The module, tried without a controller** *(built, but for the controller's own library; no device)* — See [The module for the controller](#the-module-for-the-controller-step-3). *Proves:* the sound, the calls and the screen, in a stand-in host of ours. *Not yet:* the library for the controller, which needs a compiler; `schwung-wasm`, which needs a download.
4. **Silverfish on the controller, measured** *(owner's hands)* — See [Step 4, in order](#step-4-in-order). *Proves:* sound without gaps on a controller. *Stopper:* gaps, memory, or a firmware update that stops Schwung.
5. **Memory diet + QuickJS graph probe** *(memory off-device; final probe on the controller)* — Load only used samples/tables ([TARGETS.md](TARGETS.md) Step 4) and measure stripped `ui/os` RAM and 344 Hz tick jitter in controller's QuickJS. *Proves:* whether the full graph fits on-device. *Stopper:* QuickJS RAM/GC ceiling keeps controller on baked instruments or a computer-hosted graph.
6. **Full `overtake` / `standalone` on the controller** *(owner's hands; deploys to the controller)* — Multi-track song, scale/drum/chord pads, 16-step sequencer, transport, and full `S88Menu`, leaving `Shift + Volume touch + Jog click` untouched. *Proves:* standalone Stellate on the controller. *Stopper:* CPU/RAM under 4–8 tracks.

Treat a successful host test, a cross-compiled build and on-device resource measurements as separate results. Record which were verified before deciding whether to test a larger configuration.

### Step 4, in order

**Optional, for the owner.** Silverfish can stop sound for the whole host if
it fails. Schwung changes how the controller starts. You can stop after the Mac
tests or the temporary timing test. Neither requires installing Schwung.
If a check fails, stop there. Keep the controller on power, quiet and out of use.

1. **Build on the Mac first.** Run `node tools/build.mjs portable` from this
   checkout. A successful local test alone gives you no installable module.
   If you need a compiler, check Mac and Docker free space first. Allow
   several GB for the base image, compiler, build cache and object files.
   With Docker running, `docker build -t stellate-portable tools/portable` downloads
   Debian 12 and the tools. Run the build again. This changes only the Mac.
   Remove an image you created with `docker image rm stellate-portable`.
   Docker may keep the build cache.

   Look for **both** dependency reports, the ARM build and the archive.
   Keep the highest GLIBC number from either report. Check the sizes in KiB
   of the test files and the separate installation archive.

       du -sk dist/portable/portable_host dist/portable/stellate-silverfish
       du -sk dist/portable/stellate-silverfish-module.tar.gz

2. **Protect your work.** Save and close Sets. Use the device manager to copy
   your Sets, recordings, samples and presets to the Mac. Keep separate
   copies of anything used from outside a Set. Open the backups and check
   the sounds are there. If you already use Schwung, back up its files and
   settings too. Avoid replacing an existing installation in this trial.

   Record the firmware version and MIDI settings. Have the manufacturer's recovery
   instructions for that version, a data cable and a working restore path
   ready before continuing. Recovery can erase your work. If you cannot
   check the backup or recovery path, stop here.

3. **Allow temporary access.** On a trusted local network, confirm that
   Replace `controller.local` and `user` below with your device hostname and account. At `http://controller.local/development/ssh`, add
   only the Mac's **public** key. Keep the private key on the Mac. Check
   the host identity before accepting it. Stop on a changed or unexpected
   identity. Remove just the key you added on the same page when finished,
   including if a later step fails.

       ssh user@controller.local 'uname -m && ldd --version && df -k /data/UserData / /usr && free -m'

   Expect `aarch64` and glibc at least as new as the highest number from
   step 1. Check **Available** on the data volume against the sum of the
   first two test sizes, leaving plenty of room for normal use. RAM is
   separate. The test loads **two** instances. As a conservative trial
   margin, leave at least 256 MiB of available RAM before running it.
   If you cannot confirm the figures, stop before copying anything.

4. **Time a temporary copy.** Run one command at a time from the Mac.
   If the folder already exists, stop. Do not reuse or remove it.
   Only continue after each command succeeds.

       ssh user@controller.local 'mkdir /data/UserData/stellate-try'
       scp -r dist/portable/portable_host dist/portable/stellate-silverfish \
         user@controller.local:/data/UserData/stellate-try/
       ssh user@controller.local 'cd /data/UserData/stellate-try &&
         ./portable_host stellate-silverfish/dsp.so stellate-silverfish --time'

   This runs your code outside Schwung. You should hear nothing. Stop on
   a permission, library or load error, a crash or any interruption to controller.
   Leave system libraries and mount settings alone. Keep the results. Look
   for a 99th percentile below 1200 µs, worst below the estimated 2370 µs
   available per block and plenty of RAM left with two instances. The
   real host still needs a playing test.

   **Clean up even after a failed copy.** If you created this folder,
   list its contents first. Remove only your test files, then the empty
   folder. Stop if you see anything unexpected.

       ssh user@controller.local 'ls -laR /data/UserData/stellate-try'

   From the Mac, run this as one command. It names only the trial files.
   If a directory is still in use or contains other files, leave it alone.

       ssh user@controller.local '
         cd /data/UserData/stellate-try || exit 1
         rm -f portable_host
         if test -d stellate-silverfish; then
           (cd stellate-silverfish &&
             rm -f bank.txt dsp.so LICENSE module.json ui.js ui_chain.js)
           rmdir stellate-silverfish
         fi
         cd .. && rmdir stellate-try'

5. **Decide about Schwung.** This is the first system change. Schwung is
   unofficial. Before installing, check the [manual](https://schwung.dev/manual.html),
   firmware compatibility and the release's installer and uninstaller.
   Compare its `src/host/plugin_api_v1.h` with `tools/portable/schwung.h`, including
   field order, versions, signatures and string ownership. Stop on a mismatch.

   Check free space again. Budget on each volume for the unpacked release,
   staging files, original program, module **and** its archive, plus working
   space. A compressed download size alone cannot tell you what will fit.
   If you cannot confirm the requirements, stop. Keep the matching uninstall
   tools on the Mac. Use the release's desktop installer and let it finish
   restarting. Do not interrupt power.

   The installer reviewed above replaces `/opt/move/Move`, keeps
   `MoveOriginal`, adds a library under `/usr/lib`, a root helper and a
   system setting, and creates `/data/UserData/schwung`. Check that stock
   operation is available before proceeding. Back during “Loading Schwung”
   offers the stock firmware. That choice can persist and leaves Schwung installed.
   If startup fails, use the release's recovery procedure. Treat a DFU
   restore as a last resort with possible data loss.

6. **Add Silverfish.** In Modules at `http://controller.local:7700`, install
   `dist/portable/stellate-silverfish-module.tar.gz` and restart as directed.
   Stop if Silverfish already exists. Expect one module folder under
   `/data/UserData/schwung/modules/sound_generators/`. If it is missing or
   reports a bank error, remove it through Modules. Keep the library,
   screen and bank from the same build.

7. **Play a disposable Set at low volume.** Hold a track button for half a
   second. Select the middle of the chain with the wheel, click and choose
   Silverfish. Match MIDI Out on the track to Receive Ch on the slot.
   Check note releases, both knob pages, quick preset changes, Back and
   Shift + volume touch + jog click. Save and reopen the trial Set to
   check recall. Stop on stuck notes, gaps, wrong controls or a freeze.

8. **Undo in reverse order.** Clear the slot, restore the MIDI settings
   and close the trial Set. Remove Silverfish in Modules. If you installed
   Schwung for this trial, use that release's `scripts/uninstall.sh` as
   documented, then verify that the stock program starts and your Sets
   open. Check for remaining user files before removing anything else.
   Remove the temporary SSH key last. Keep the backups. After any firmware
   update, recheck compatibility before enabling Schwung again.

## Questions for the owner

1. **Modifying controller:** Willing to install Schwung for Step 4, or stop at `schwung-wasm` and USB-MIDI until a safer path exists?
2. **First controller instrument:** Start Step 4 with **Silverfish** (light rack, 11 knobs) or **Stellate Piano** (heavier model, harder 2.9 ms test)?
3. **Final controller role:** Aim for **`sound_generator` instruments inside the controller's sets**, or a **`standalone` / `overtake` Stellate groovebox**?
4. **Speech on the controller:** If the controller has no OS TTS, wire `src/stellate88/Words.cpp` for optional spoken knob readouts, or keep speech on web/Mac/phone and use earcons on the controller?
