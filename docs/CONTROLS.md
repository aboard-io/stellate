# Controls and Ableton Move

Design for the **Controls** face ([TARGETS.md](TARGETS.md)): one menu tree driving N knobs, M pads, and a small screen or none, with **Ableton Move** via **Schwung** as its first real device. Step 1 is built: the tree, the contract and a panel in the browser. The rest is design.

## The panel in the browser (step 1)

Open the room **Controls**: on the shelf under Studios, or at `#lab:controls/in` in the page's address. It opens as every studio does (`ui/studio-labs.js` lists it, `ui/room.html` loads its files). To try the acid voice, run `ui/spl/racks/silverfish.spl`, choose track 2, and turn.

- **Layouts:** 8 knobs, 32 pads and 16 steps (the Move's); 4 knobs; 1 knob. `S88ControlSurface.LAYOUTS` holds them; `controls.use` takes any other numbers.
- **Keys:** the arrows turn a knob, Page Up and Page Down turn it further, Home and End go to its ends. `[` and `]` turn the page, `M` is the menu, `Esc` goes up, `W` says where you are, Space plays.
- **Commands:** all of it is `controls.*` (`ui/os/app/controls.js`): `use touch turn set pad step page bar open back menu move enter track pads octave where`. A turn runs the knob's own command, so one touch is one undo step.

| File | What it does |
| --- | --- |
| `ui/os/core/menu.js` | The tree. An instrument's own knobs come first; every name has its word in `ui/locales/en/tree.ftl`, made by `tools/tree_words.mjs` |
| `ui/os/core/control-surface.js` | The contract (section 2): `view()`, `send(intent)`, `lights()`. It draws nothing |
| `ui/controls-screen.js` | The 128x64 screen: a view in, dots out. It needs no page, so a device can use it |
| `ui/controls-panel.js`, `.css` | The panel: knobs, pads, steps, menu, speech |

**Where the design changed.** The module is `S88ControlSurface`, because `ui/kit/controls.js` already has the name `S88Controls`. A setting with no end to its range, or a list with no names, gets no knob. Pads that need a further answer, or run something destructive at one touch, are left out and stay in the menu. Choices inside lists use Fluent words from `ui/locales/en/tree.ftl`. Chord pads wait for step 6.

**What step 3 needs next.** The small instrument on the Move has no command graph, so its screen code must make the same view from `plugin.json`: `path, title, page, pages, track, shows, rows, row, knobs, touched, pads, steps, bar, bars, bpm, playing`. `ui/controls-screen.js` can then draw it as it is. Its cost for each frame in QuickJS is not measured, and it uses `String.normalize` for letters with accents, which a small engine may lack. The lights want colours: `lights()` gives brightness from 0 to 3 and what changed, no more than the surface can take. An 8-knob MIDI box (step 2) needs pickup, so that a knob does not jump: `knobAbs` sets the value at once today.

## Today in this repository

- **Tree:** `ui/os/core/menu.js` (`S88Menu`) walks `ui/os/doc/schema.js`, `ui/os/doc/settings.js` (`S88Settings`), and `ui/os/core/commands.js` (`S88C`). `S88Menu.controls(path, { knobs, pads, page })` already pages controls for any N and M (`short` ≤ 8, `text` ≤ 10), tested in `tests/graph.test.mjs`.
- **Host & MIDI:** `ui/os/host/host.js` (`S88Host`) holds `say`, `confirm`, `prompt`, `gesture`, `go`. `ui/os/app/midi-knobs.js` and `ui/midi-io.js` handle MIDI CC and clock. The surface contract is `ui/os/core/control-surface.js`.
- **Engine & bake:** `CMakeLists.txt` builds JUCE-free `s88_engine` (`-DS88_PLUGINS=OFF`). `src/stellate88/Studio.h` and `WasmApi.cpp` drive audio via JSON commands, `setValues`, MIDI, and `setHostClock`. `plugins/bake.mjs` and `plugins/PluginShell.cpp` play presets as plain numbers with no JS. (`src/host/` hosts *other* makers' plug-ins inside Stellate.) Missing: an `aarch64` Schwung `api_version 2` `dsp.so`, QuickJS UI, and lower song RAM (420–690 MB in browsers today, [TARGETS.md](TARGETS.md)).

## 1. The tree

**Recommendation:** Keep `S88Menu` as the single source of menus, knob pages, and pad pages:

1. **Derive from schema, settings, and graph.** `S88Settings.how` derives kind (`turned`, `chosen`, `switched`, `steps`, `typed`, `drawn`), range, step, unit, and curve; `S88C` supplies commands. Knobs take `turned`/`chosen`/`switched`; pads take `pressed`/`played`/`steps`/`pad`. Exclude commands with unbound `wants` from pad pages.
2. **Promote hosted instrument knobs.** On tracks holding a rack, studio, or drum machine (`S88Hosts.at`), `Track > Sound` lists `S88Hosts.params(song, t)` first—live slots `0..11`, then the rest—ahead of generic patch fields.
3. **Override order only, never pages.** Hand-made priority lives only in `FIRST` (`menu.js`), `MODS` (`settings.js`), or an instrument's `slots`/`assign` list (`hosts.js`, `plugins/catalog.json`). Every device slices that order by its N and M.

*Runner-up loses:* Per-device page maps drift across 20 plug-ins (`plugins/catalog.json`), 8 track kinds, and 600+ commands (`tests/core.test.mjs`).

### Example data (N = 8 knobs, M = 8 pads)

- **Instrument — Silverfish** (`ui/spl/racks/silverfish.spl`, 11 live knobs from `S88Hosts.params` under `Track > Sound`):
  - *Page 1/2 (slots 0–7):* `Cutoff` (150..2600 Hz log), `Reso` (0..100%), `Env` (0..100%), `Decay` (0.2..2.5 s log), `Accent` (0..100%), `Tune` (-12..12 st), `Wave` (0..100%), `Drive` (0..100%).
  - *Page 2/2 (slots 8–10):* `Wild` (0..100%), `Sweep` (0..2), `Volume` (0..100%).
- **Track — Track 3 `KEYS`** (`ui/songs/river.json`, `S88Menu.controls('Track 3', { knobs: 8, pads: 8 })`):
  - *Knobs (page 1/7):* `Level` (0..100, `5`, `track.level`), `Place` (-100..100, `L10`, `track.pan`), `Bright` (0..127, `92`, `patch.value`), `Edge` (0..127, `8`, `patch.value`), `Decay` (0..100, `50`), `Drive` (0..127, `0`, `patch.value`), `Mute` (`Off`, `track.mute`), `Solo` (`Off`, `track.solo`).
  - *Menu:* `Sound`, `Pattern`, `Effect`, `Tone`, `Level`, `Timing`, `MIDI`, `Place in the room`, `Tuning`, `Clip`.

## 2. Contract between tree and surface

**Recommendation:** Add an `S88ControlSurface` session beside `S88Host`. Surfaces declare `{ knobs, encoder: 'rel'|'abs', knobTouch, pads, steps, buttons, lights: { colors, maxPerFrame }, screen: { w, h, bits }|null, speech }`. The session emits immutable **view frames** (breadcrumb, `page/pages`, N knobs, M pads/steps, toast, spoken cue) and accepts **intents** (`knobTouch`, `knobDelta`/`knobAbs`, `padNote`, `stepToggle`, `nav`, `act: play|rec|undo|redo|where`).

All words, units, and cues resolve via Mozilla Fluent (`ui/lib/l10n/index.js`, `ui/locales/en/*.ftl`) and `S88Units` (`ui/music-labels.js`), closing the `ui/os/` gap in [LANGUAGES.md](LANGUAGES.md). Light diffs cap at `lights.maxPerFrame` (≤ 60 on Move).

*Runner-up loses:* Core draw/LED calls break non-visual surfaces; surfaces calling `S88C.exec` directly duplicate paging, touch-peek, undo merging, and localization.

| Surface | Declares | Receives | Sends |
| --- | --- | --- | --- |
| **Ableton Move** | 8 rel knobs (`knobTouch`), 32 pads, 16 steps, 4 track + jog/nav/transport, 128-colour LEDs (≤ 60/frame), 128×64 1-bit | Breadcrumb, 8 knobs + touch focus, 32 pad colours, 16 step LEDs, toast | `knobTouch`, `knobDelta`, velocity `padNote`, `stepToggle`, jog/nav, track, transport, `undo` |
| **8-knob MIDI box** | 8 abs knobs, 0–8 pads, no lights, no screen | Optional CC feedback; pickup state | `knobAbs` (CC via `ui/midi-io.js`), page prev/next |
| **Phone screen** | 4–8 virtual knobs, 16 pads, colour screen | Frame as sliders, pads, menu | `knobAbs` + `gesture`, `padNote`, taps |
| **Text only** | 0 knobs, 0 pads, terminal | Plain lines (`S88Menu.list`/`controls`, `Host.say`) | Paths, commands, values (`ui/repl-engine.js`) |
| **Screen reader** | Keyboard nav, semantic DOM, `speech: true` | ARIA tree, live cues, `where` | Arrows, Enter/Esc, step, `Space`, `W`, `/` ([ACCESSIBLE.md](ACCESSIBLE.md)) |

## 3. What runs on Move first

**Recommendation:** **Step 1 is a baked instrument (`sound_generator`) with no command graph in JavaScript.**

`s88_engine` compiles without JUCE, and `plugins/bake.mjs` outputs `plugin.json` + `bank.txt` (played without JS in `plugins/PluginShell.cpp`). Wrapping `s88_engine` in Schwung's `api_version 2` C API (`move_plugin_init_v2`, `render_block` at 44100 Hz / 128 frames int16, `on_midi`, `set_param`/`get_param`) with a tiny QuickJS screen (< 20 KB) reading `plugin.json` proves audio on Move first, without betting on `ui/os` (6.8 MB JS) or 420–690 MB song RAM ([TARGETS.md](TARGETS.md)).

*Runners-up lose:*
- **Whole graph in QuickJS first:** QuickJS ticks ~344 Hz, warns against heavy per-tick work, and gives no RAM limit. Loading 6.8 MB JS plus `ui/samples.wav` (19 MB) and `ui/tables.wav` (18 MB) risks OOM or stalls.
- **Computer graph + Move controller first:** Needs a custom host bridge, requires a computer, and leaves Move's RAM and core-3 2.9 ms budget unmeasured.

**Measure on Move before Step 2:**
1. Free RAM (unknown), `dsp.so` RSS idle vs preset loaded, and QuickJS heap ceiling.
2. Core-3 `render_block` median and p99 time (2.9 ms budget) for Silverfish, Piano, and 4–8 tracks.
3. Parse time and 344 Hz tick jitter of stripped `ui/os` (no `video/`, `export/`, or `composer`).
4. `glibc` version (assumed ≤ 2.35) and whether Schwung forwards MIDI clock/transport to `sound_generator` (*assumption*).

## 4. Playing

**Recommendation:** Lock Move's pads to track kind, follow Move's clock in module mode, merge knob touches into one undo step, and hold a fixed three-band 128×64 layout.

- **32 pads (68–99, 4×8):** Melodic tracks (`mode` 0/1/2) play in-key fourths from `song.key`/`song.scale` (`M.SCALES`, `ui/model.js`), roots bright, scale tones dim, `Shift + Up/Down` shifts octave (`keys.octUp`/`keys.octDown`, `ui/os/app/shell.js`). Drum tracks (`mode` 3) play velocity kit pads (`keys.play`) and set `C.front({ pad })`. Chord mode plays `S88Chords` voicings (`ui/os/music/theory.js`, `keys.hear`).
- **16 steps (16–31):** Toggle steps on the active drum pad (`drum.hit`) or mono track (`step.*`, `ui/os/app/notes.js`); `Shift + Left/Right` pages bars.
- **4 track buttons:** Jump to tracks 1–4 (`C.front({ track })`), `Shift` for 5–8.
- **Clock & transport:** In `sound_generator`, lock to Move via `Engine::clockInBlock` / `Engine::setHostClock` (`src/stellate88/Process.cpp:651-674`, `ClockIn.h`)—*assumption:* Schwung passes MIDI clock (`0xF8`/`0xFA`/`0xFC`) or transport params. In `overtake`/`standalone`, `Play`/`Record` drive `S88Transport` (`ui/os/core/transport.js`) and `Capture` calls `grabTape` (`Studio.h`).
- **Undo:** `Undo` runs `edit.undo`, `Shift + Undo` runs `edit.redo` (`ui/os/app/song.js`). Knob touch opens one `merge` gesture (`commands.js`) and release closes it. Step 1's `dsp.so` keeps a 16-entry `{param, prev}` ring buffer.
- **128×64 orientation (1-bit, ~11 Hz):** Top 10 px (inverted): `T2 BASS · Sound 1/2` + play/BPM. Middle 38 px: knobs or 3-row menu (`Jog` scrolls, click enters); **touching any knob** expands it full-width (`CUTOFF · 1.2 kHz` + bar) without changing value, returning 600 ms after release. Bottom 16 px: `Host.say` toast or hint. `Back` climbs one level. Never intercept `Shift + Volume touch + Jog click` (Schwung's exit).

*Runner-up loses:* Chromatic-only pads waste half a 4×8 grid; headerless menus leave players lost on 128×64.

## 5. Low vision and no vision

**Recommendation:** Emit Fluent spoken cues on focus, knob touch, and value change, and encode pad state by position and brightness/pulse—never hue alone.

- **Spoken:** Focus or **touching a knob without turning** speaks `"<place>, <name>, <value>"` (`"Filter, Bright, 92"`), letting blind players inspect controls silently. Turning debounces speech (~150 ms). Disabled actions speak `why`. **Where am I** (`W` in [ACCESSIBLE.md](ACCESSIBLE.md), `Shift + Menu` on Move) speaks `"Track 2, BASS, Pattern A, Filter, page 1 of 2"`. Web/phone use ARIA live regions; on Move (*assumption:* no OS TTS), use earcons or optional built-in speech (`src/stellate88/Words.cpp`).
- **Lit & legible:** Roots bright steady, playhead pulsing, muted off. Move offers a 16 px double-height single-knob readout; web/phone keep ≥ 7:1 contrast and ARIA sliders ([ACCESSIBLE.md](ACCESSIBLE.md)).

*Runner-up loses:* A separate accessible layer bolted on later drifts from the tree ([ACCESSIBLE.md](ACCESSIBLE.md)).

## 6. Tests without the device

**Recommendation:** Gate changes on three device-free suites:

1. **Tree vs instruments (`tests/controls-tree.test.mjs`, Node + `tests/headless.js`):** Loads every track mode, physical model (`M.KINDS`), and rack/studio in `plugins/catalog.json`; checks unique `short` (≤ 8), `text` (≤ 10), ranges/steps, `S88Hosts.params` on pages 1–2, zero missing `S88L10n` IDs, and undo on every knob.
2. **Surface fuzz (`tests/controls-fuzz.test.mjs`, Node):** Seeded walk (like `tests/commands/run.js`) across `8/32`, `4/0`, `1/0` layouts firing touches, turns, pads, steps, Back, Menu, Undo, Play; checks zero throws, empty `Doc.errors`, schema validity, 1-step undo, and `Back` reaching root.
3. **Schwung simulator (`schwung-wasm`, MIT, Playwright via `tests/browser/run.mjs`):** Runs the QuickJS UI and wasm `dsp.so` to check 128×64 output, 11 Hz draw / 344 Hz tick budget, ≤ 60 LED msgs/frame, and audio parity with `ui/s88engine.wasm`.

*Runner-up loses:* Testing only on one Move is slow, unrepeatable in CI, and risks DFU restore for bugs Node catches in seconds.

## 7. Steps in order

Aligned with [TARGETS.md](TARGETS.md) (Steps 4 and 7); each step gives something to hold and try:

1. **Tree polish + browser simulator** *(done; no device)* — Promote `S88Hosts.params`, localize labels via `S88L10n`, build `S88ControlSurface`, browser panel (N knobs, M pads, 128×64, ARIA), and tree/fuzz tests. *Proves:* one tree serves every layout. *Stopper:* `tools/l10n.mjs check` until catalogued.
2. **8-knob MIDI controller on Mac/browser** *(owner's hands; Move untouched)* — Wire a MIDI box via `ui/midi-io.js` to `S88ControlSurface`. *Proves:* paging, pickup, and undo by hand. *Stopper:* jumps on absolute pots.
3. **`aarch64` `dsp.so` + QuickJS UI in `schwung-wasm`** *(no device)* — Cross-compile `s88_engine` + `plugins/bake.mjs` bank into Schwung `api_version 2`; test in `schwung-wasm`. *Proves:* engine, baked params, and 128×64 UI under ≤ 60 LED msgs/frame. *Stopper:* `glibc ≤ 2.35` or C++20 `Scala.cpp` toolchain issues.
4. **First baked instrument on Move + benchmarks** *(owner's hands; installs Schwung—modifies device software, DFU restore to revert)* — Deploy `/data/UserData/schwung/modules/sound_generators/stellate-silverfish/` (`module.json` ≤ 8 KB, `dsp.so`, `bank.txt`, UI); measure RAM, core-3 2.9 ms CPU, `glibc`, clock. *Proves:* glitch-free audio on Move. *Stopper:* underruns, RAM limit, or Ableton updates breaking Schwung.
5. **Memory diet + QuickJS graph probe** *(memory off-device; final probe on Move)* — Load only used samples/tables ([TARGETS.md](TARGETS.md) Step 4) and measure stripped `ui/os` RAM and 344 Hz tick jitter in Move's QuickJS. *Proves:* whether the full graph fits on-device. *Stopper:* QuickJS RAM/GC ceiling keeps Move on baked instruments or a computer-hosted graph.
6. **Full `overtake` / `standalone` on Move** *(owner's hands; deploys to Move)* — Multi-track song, scale/drum/chord pads, 16-step sequencer, transport, and full `S88Menu`, leaving `Shift + Volume touch + Jog click` untouched. *Proves:* standalone Stellate on Move. *Stopper:* CPU/RAM under 4–8 tracks.

*Runner-up loses:* Porting the full app first modifies Move before the tree, cross-compile, and memory budget are proven.

## Questions for the owner

1. **Modifying Move:** Willing to install Schwung for Step 4 (not for daily use; DFU restore to revert), or stop at `schwung-wasm` and USB-MIDI until a safer path exists?
2. **First Move instrument:** Start Step 4 with **Silverfish** (light rack, 11 knobs) or **Stellate Piano** (heavier model, harder 2.9 ms test)?
3. **Final Move role:** Aim for **`sound_generator` instruments inside Move's sets**, or a **`standalone` / `overtake` Stellate groovebox**?
4. **Speech on Move:** If Move has no OS TTS, wire `src/stellate88/Words.cpp` for optional spoken knob readouts, or keep speech on web/Mac/phone and use earcons on Move?
