# Hosting VST3 and Audio Unit Plug-ins on Mac

How the Mac desktop app (`STELLATE88_Standalone`) hosts other makers' VST3 and Audio Unit plug-ins on a track, as an instrument or an effect. Design only; no product code changes here.

## What exists today, and what is a stub

A large scaffold is already checked in, but the live path is disconnected and gated off (`M.hosting = false`).

| Layer | What exists (files and lines) | What is missing or a stub |
| --- | --- | --- |
| **Build & JUCE** | `CMakeLists.txt:417-455` builds `STELLATE88` (VST3, AU, Standalone) with `S88_HAS_JUCE=1` and links `PluginHostManager.cpp` and `ClapHost.cpp`. `CMakeLists.txt:891-905` builds `s88-plugin-worker`, `s88_host`, and `s88host`. | `STELLATE88` does **not** set `JUCE_PLUGINHOST_VST3=1` or `JUCE_PLUGINHOST_AU=1` (only `PluginCheck` in `plugins/plugins.cmake:54` does), so `addDefaultFormatsToManager` registers no VST3/AU formats. `s88-plugin-worker` is never bundled or passed to `setWorkerPath`. |
| **C++ host & sandbox** | `src/host/PluginHostManager.h`, `PluginHostManager.cpp:89-423` (`SandboxClientInstance` via `fork`/`AF_UNIX`/`shm_open` for CLAP/`builtin://`), `429-499` (`JuceHostImpl` with `AudioPluginFormatManager`, `AudioPluginInstance`, floating `DocumentWindow` at `764-790`), `615-672` (scanner + `plugins.json` blacklist), `800-928` (`callBridge`). `SandboxWorker.cpp` + `SandboxProtocol.h`. | `JuceHostImpl` runs VST3/AU **in-process**, has no `KnownPluginList`, no `AudioPlayHead`, no offline flag, no sidechain bus, and indexes `getParameters()` by position. `SandboxClientInstance::process` (`314-367`) locks `ipcMu`, allocates, and blocks on a socket with no hang timeout. `s88-plugin-worker` has no JUCE/VST3/AU or editor support. `host.freezeTrack` (`855-861`) is an explicit stub. `loadSlot` never calls `Engine::setExternal*Slot`. |
| **Page <-> native bridge** | `ui/bridge.js:261-287,952-965` calls native `s88` via `window.__JUCE__.backend` (`__juce__invoke` / `__juce__complete`), exposes `M.host.*`, sets `M.hosting = false`. `Plugin.cpp:507,575-586,805-816,847` registers `s88` on `WebBrowserComponent`, forwards `host.*`/`io.*` to `hostManager`, and emits `s88status` at 30 Hz. | `Plugin.cpp:349-473` never saves plugin state blobs or syncs `song.tracks[t].extPlugins` to `hostManager` or `Engine`. No push event exists yet for live plug-in parameter/crash updates (only `s88status` polling). |
| **Engine & schema** | `src/stellate88/ExternalNode.h` (`PluginSlotSpec`, `ExternalHostSlot`, `FrozenStemBuffer`). `Engine.h:333-337,859-860`, `Engine.cpp:92-112,320` (atomic `shared_ptr` slot arrays, `pdcSong` checks insert latency). `Pdc.h:18` (`PDC_CAP = 65536`, `PDC_FADE = 256`). `Process.cpp:518,713-716,1086-1089` run slots. `ui/os/doc/schema.js:255-261` (`track.extPlugins[0..3]`), `ui/os/app/host-io-commands.js:218-337` (6 undoable `plugin.*` commands), `ui/daw-plugins.js:1-147` (gated at `142`), `tests/io-matrix.test.mjs`, `tests/s88host.cpp`. | `Process.cpp:716` passes **no MIDI** to `extInst`; `1086` overrides a built-in insert slot and passes no sidechain `KEY`; `pdcSong` ignores instrument latency. `Model.h:465,856` (`InsertSlot::ext`, `Track::extInst`) are never parsed in `Model.cpp` (only `extHwSend/Ret/Lat` at `359-361` are). No `stateRef` blob field, no parameter-ID mapping/automation target, no `browse.js` or `sound-kinds.js` integration. `song-spl.js` writes `extPlugins` as raw track diffs. |
| **Export** | `ui/room-export.js:24-27,140`, `ui/export-page.js`, `ui/export-worker.js`, `ui/os/app/render.js`, `docs/machine/export.md`. | Offline audio/stems/movie export only runs in a browser Web Worker (`window.S88Web.exportRoms`). In the Mac app (`!web`), Mix, Stems, and Video are disabled; only written MIDI exports. |

## 1. Process model, crashes, hangs, and scanning

- **Decision:** Host every third-party VST3 and AU **out of process** in a small JUCE helper app bundle (`STELLATE 88.app/Contents/Helpers/s88-plugin-host.app`, `LSUIElement=1` so it adds no Dock icon), **one worker process per hosted plug-in instance** by default. Audio, MIDI, and parameter changes cross a pre-allocated POSIX shared-memory block (`ShmAudioBlock`) synchronized by a Mach semaphore (`semaphore_signal` / `semaphore_timedwait`); control, scanning, state, and window commands use a separate `AF_UNIX` socket on the message thread.
- **Crashes and hangs:** On the audio thread, wait on the worker's done semaphore with a hard deadline (50% of the audio callback period, at least 1.5 ms). If the worker dies (`waitpid` / closed socket) or misses the deadline 3 blocks in a row, the audio thread fades to the frozen stem or silence over 64 samples, zeroes reported latency, marks the slot `Crashed`, and asks the message thread to kill any hung worker and show **Reload** on the card. The song and all other plug-ins play on.
- **Scanning without freezing:** Run scanning out of process via `s88-plugin-host --scan <bundle>` on a background thread pool (one bundle per short-lived child, 15 s timeout). Cache results plus bundle `mtime` and crash blacklist in `~/Music/STELLATE 88/plugins.json` (storing `juce::KnownPluginList`-equivalent metadata). Re-scans check only added or modified bundles; a crashing plug-in is blacklisted automatically without stalling the UI.
- **Why / Rejected:**
  - *Rejected: In-process hosting (today's `JuceHostImpl`).* One faulty VST3/AU crashes the user's unsaved song and forces disabling macOS Library Validation on the main app.
  - *Rejected: One shared worker for all plug-ins.* One crash silences every hosted plug-in in the project; per-plug-in isolation is safer (grouping identical plug-ins can be an optional memory-saving mode later).
  - *Rejected: Keeping today's socket `sendAndWait` + `ipcMu` in `SandboxClientInstance::process`.* Locking a mutex and reading a stream socket with `std::vector` on the audio thread causes glitches and hangs indefinitely on deadlock.

## 2. The audio path

- **Block splitting and sample-accurate notes/automation:** `Engine::process` (`Process.cpp:1735-1790`) splits blocks at every sequencer/MIDI event for built-in voices. Calling an out-of-process plug-in on 1-sample splits would destroy IPC overhead and break plug-ins that expect normal block sizes. Instead, accumulate the block's timestamped `ExternalMidiMsg` (note on/off, CC, pitch bend, MPE, offsets `0..n-1`) and parameter-change events (`{offset, paramId, value}`) while the sequencer runs, then invoke each hosted instrument or effect **once per host block** (splitting only at hard loop wraps or `maxBlock`). Inside the worker, deliver sample-offset MIDI (`juce::MidiBuffer`) and VST3 `IParameterChanges` / AU `AudioUnitScheduleParameters` (with a 32-sample internal sub-block fallback for plug-ins that ignore mid-block parameter offsets).
- **Latency and PDC across tracks:** Include `externalInstrumentSlot(t)` latency alongside external track/group inserts in `Engine::pdcPlan` (`Process.cpp:495-568`) and `pdcSong` (`Engine.cpp:316-329`), and provision `PdcLine`s whenever any song has `extPlugins`. `PDC_CAP = 65536` (1.36 s @ 48 kHz) already covers mastering linear-phase plug-ins; dynamic latency changes crossfade smoothly via `PdcLine` (`PDC_FADE = 256`). Armed tracks obey existing `shouldBypassForLowLatency` (`AudioGraph.h:51`).
- **Sidechain:** Feed `InsertSlot::key` / `keyPad` (already tapped and PDC-aligned in `keyBuf` / `pdcKey`, `Process.cpp:956-995`) into channels 2–3 of `ShmAudioBlock` when the plug-in exposes a sidechain input bus.
- **Tempo and transport:** Copy the engine's per-block transport (`playing`, `bpm`, `ppqPosition`, `barStartPpq`, `timeSig`, `samplePos`, `looping`, `loopBounds`, honoring `TempoMap`/`warpOn`) into `ShmAudioBlock` and serve it via a `juce::AudioPlayHead` inside the worker.
- **No locks or allocation on the audio thread:** Replace `std::atomic_load(std::shared_ptr)` in `Engine.cpp:106,111` (which uses a mutex pool in libc++) with a fixed slot array of raw pointers swapped via atomic snapshot and retired through `Engine::retired` off the audio thread. All `ShmAudioBlock` buffers (max 4096 frames, 4 in / 2 out channels, 256 MIDI, 64 param changes) are allocated once in `prepare`. Verify under `S88_TEST_RT_ALLOC_GUARD`.
- **Faster-than-real-time export:** Add a native offline render path in `Studio` / `Plugin.cpp` (`host.exportAudio` and `host.freezeSlot`) so `STELLATE88_Standalone` exports Mix, Stems, and Freeze takes without WASM. In offline mode, set `inst->setNonRealtime(true)` **and** AU `kAudioUnitProperty_OfflineRender` (already proven in `plugins/check.mm:53`), raise the worker timeout to 5 s/block, drop the PDC lead-in so bar 1 lands on sample 0, and pump blocks synchronously at full CPU speed.
- **Why / Rejected:**
  - *Rejected: Running external plug-ins on `AudioGraph` DAG worker threads with `shared_ptr` + socket IPC.* Not RT-safe, and blocks workgroup threads on IPC.
  - *Rejected: Real-time-only bouncing.* Too slow for stems export and Auto-Freeze.

## 3. The song file (SPL), state, automation, and portability

- **Readable SPL:** Keep `track.extPlugins` concise and human-editable in `song-spl.js`:
  ```text
  extPlugins: [{slot: 0, role: "instrument", format: "VST3", pluginId: "...", name: "Serum", vendor: "Xfer",
    bypass: 0, stateRef: "sha256:9f2a...", macros: [0.5, ...], macroMap: [{paramId: 42, name: "Cutoff"}],
    frozenMediaId: 12, frozenHash: "sha256:3c1b...", preferFreeze: 0}]
  ```
- **Binary state storage:** Never paste multi-megabyte base64 VST3/AU chunks inline in `.spl`. Store each opaque chunk out-of-line by `stateRef` (`sha256:...`): in `~/Music/STELLATE 88/States/<hash>.bin` locally, inside the saved `.png` song bundle's media map (and `Plugin.cpp` `ValueTree` state) when sharing. Tiny states (< 4 KB) may still use `stateRef` uniformly so SPL stays clean and diffable.
- **Automation:** Extend `song.automation` (`ui/song-automation.js`) and pattern lanes with targets `plugin:<slot>:<paramId>` (keyed by stable VST3 `ParamID` / AU `AudioUnitParameterID`, never array index) and `plugin:<slot>:macro:<0..7>`. Both live play and offline export evaluate lanes to sample-offset `ParamChange` events inside the engine rather than 50 ms UI timer commits.
- **Missing plug-in, browser, and iPhone:** Use **Auto-Freeze stems** (building on `ExternalNode.h`'s `FrozenStemBuffer` and `frozenMediaId`, stored as a normal Engine media take).
  - **Mac with plug-in:** Plays live unless frozen. Clicking **Freeze** renders the plug-in output offline to a take (`frozenMediaId`) and records `frozenHash` (hash of track notes, automation, and `stateRef`). If the track is later edited, the UI flags the freeze as stale.
  - **Mac without plug-in, Web/WASM, or iPhone:** Automatically plays `frozenMediaId` at 0 latency with a **Frozen** pill; if no freeze exists, an instrument plays silent and an effect passes audio through dry with a **Missing** pill. Metadata, `stateRef`, and automation stay untouched in the song so reopening on the original Mac restores the live plug-in.
- **Why / Rejected:**
  - *Rejected: Inline base64 blobs in SPL.* Ruins readability, diffs, and `song.put` scripts.
  - *Rejected: Stripping missing plug-ins on Web/iPhone.* Destroys the song on round-trip.
  - *Rejected: Trying to host desktop AU/VST3 on iPhone.* iOS only allows AUv3 extensions.

## 4. The command graph, undo, and headless Node tests

Every song edit stays a command in `ui/os/app/host-io-commands.js`, returning pure `S88Ops` (`O.set`) for `Doc.dispatch` undo. Live plug-in UI edits report `beginGesture`/`endGesture` from the worker and commit one coalesced `plugin.param` or `plugin.state` op on gesture end, so Cmd+Z undoes edits made inside the maker's window too.

| Command | Arguments | Undoable | Effect |
| --- | --- | --- | --- |
| `plugin.scan` | `{dirs?}` | No | Triggers out-of-process scan and refreshes registry cache |
| `plugin.load` | `{t, slot?, role?, plugin}` | Yes | Mounts VST3/AU descriptor (`role`: `instrument` or `effect`) in `tracks[t].extPlugins` |
| `plugin.remove` | `{t, slot}` | Yes | Removes slot from track (worker torn down on next sync) |
| `plugin.bypass` | `{t, slot, value?}` | Yes | Toggles or sets slot bypass |
| `plugin.param` | `{t, slot, paramId, value, name?}` | Yes | Sets a plug-in parameter (`0..1`), coalesced per drag gesture |
| `plugin.macro` | `{t, slot, index, value}` | Yes | Sets macro `0..7` (`0..1`), coalesced per drag |
| `plugin.macroMap` | `{t, slot, index, paramId, name?, lo?, hi?}` | Yes | Binds macro `0..7` to a plug-in `paramId` |
| `plugin.state` | `{t, slot, state?, stateRef?, latencySamples?}` | `stateRef` yes; health no | Records new opaque state hash (undoable) or runtime health (`Live`/`Crashed`/`Missing`) |
| `plugin.freeze` | `{t, slot, frozen, frozenMediaId?, frozenHash?}` | Yes | Switches slot to/from frozen take (native render runs before commit) |
| `plugin.window` | `{t, slot, open?}` | No | Opens, focuses, or closes the maker's floating window |
| `plugin.reload` | `{t, slot}` | No | Respawns a crashed worker and restores `stateRef` |

- **Headless Node testing (no plug-ins present):** Add a deterministic mock `host.*` handler in `tests/headless.js` (returning a fake synth + fake effect, fixed parameter lists, fake `stateRef` hashes, a synthetic take ID on `host.freezeSlot`, and simulated crash/reload). `tests/io-matrix.test.mjs` and `tests/commands/plugins.js` run every command, undo/redo, SPL round-trip, automation lane, and missing/frozen fallback with zero native plug-ins installed. Native C++ tests in `tests/s88host.cpp` exercise the real worker with `builtin://gain`, `builtin://latency`, `builtin://crash`, and a new `builtin://synth` MIDI probe.
- **Why / Rejected:**
  - *Rejected: Calling `M.host.loadPlugin` directly from UI buttons without `S88C.exec`.* Breaks undo, scripting, and the rule in `docs/TARGETS.md` that targets add no unscriptable actions.

## 5. The screen

- **Where the maker's window goes:** Our UI is a `WKWebView` (`Plugin.cpp:544,575-586`), which cannot host a Cocoa `NSView` inside HTML. Open each plug-in editor in a **floating native `NSWindow`** owned by its worker (`s88-plugin-host.app`), coordinated with STELLATE's main window (floats above while STELLATE is active, hides when STELLATE deactivates, closes when the slot is removed, and forwards Space/transport keys when no text field is focused). Because the window lives in the worker, a buggy Metal/OpenGL plug-in UI cannot crash STELLATE's page.
- **Parameters as our own controls:** On load, the worker sends its parameter list (`id`, `name`, `min/max/default`, `unit`, `steps`, `automatable`, display text). `ui/daw-plugins.js` renders: (1) a compact card with `AU`/`VST3` badge, health pill, **Window**, **Freeze**, **Bypass**, and **8 Macro knobs** (`ui/kit/plain.js`) with **Learn** (touch a knob in the maker's window to bind it); (2) an expandable, searchable **All Parameters** list with live display text and one-click **Automate** or **Map to Macro**.
- **Finding plug-ins in the library:** When `M.hosting` is true, `ui/browse.js` reads `M.host.listPlugins()` and adds **Plug-ins** families under **Sounds** (`isInstrument: true`) and **Effects** (`isInstrument: false`), searchable by name, vendor, and format in `ui/finder.js` beside STELLATE's own sounds. `ui/sound-kinds.js` adds a `PLUGIN` kind (shown only when `M.hosting` is true) so switching between a built-in sound and a VST3/AU preserves the old sound in `kindWas`.
- **Why / Rejected:**
  - *Rejected: Embedding a native `NSView` over a `<div>` in `WKWebView`.* Breaks HTML z-order (menus, modals) and fails on the zoomable Map plane.
  - *Rejected: A separate plug-in-only browser modal.* Splits the library in two instead of keeping one finder for everything.

## 6. Licence and signing

- **Supported by files in this repository:**
  - `LICENSE` and `docs/TARGETS.md:116-123`: STELLATE's own code is MIT.
  - `CMakeLists.txt:154`, `docs/TARGETS.md:72,118`, `tools/package_mac_vsts.mjs:59-61`: JUCE 9.0.6 is linked under **AGPLv3** unless a paid JUCE licence is bought; distributed JUCE binaries must ship with matching source (`Stellate plug-ins source.zip` pattern).
  - `tools/package_mac_vsts.mjs:42`: JUCE bundles the Audio Unit SDK (`AudioUnitSDK/LICENSE.txt`) and Steinberg VST3 SDK (`VST3_SDK/LICENSE.txt`).
  - `tools/package_mac_vsts.mjs:142-143`: Standalone Mac builds are signed with Hardened Runtime (`codesign --options runtime --timestamp`) and currently carry only `com.apple.security.device.audio-input`.
  - `docs/TARGETS.md:125-133`: Apple's App Store conflicts with AGPL/GPL (relevant to iOS and Mac App Store, not direct notarized DMG downloads).
- **To be checked before shipping:**
  - **VST3 SDK terms & AGPLv3:** Check `VST3_SDK/LICENSE.txt` inside JUCE 9.0.6 (Steinberg dual GPLv3 / proprietary terms), confirm GPLv3 §13 + AGPLv3 compatibility for a host, and check whether Steinberg requires a signed VST3 licence agreement for distributing a host or using the "VST" mark.
  - **Hardened Runtime & Library Validation:** Loading third-party-signed `.vst3`/`.component` bundles under Hardened Runtime requires `com.apple.security.cs.disable-library-validation` (and some plug-ins need `allow-unsigned-executable-memory` / `allow-jit`). **To be checked:** Apple notarization acceptance when placing these entitlements **only** on `s88-plugin-host.app` (keeping `STELLATE 88.app` strictly validated), and AUv2/AUv3 loading from a nested helper bundle on macOS 14/15+.
  - **Universal / Rosetta:** Whether `s88-plugin-host` needs an `x86_64` slice (or separate Intel helper) to host Intel-only plug-ins on Apple Silicon (**to be checked**).

## 7. Order of work and risks

Each step ships behind `M.hosting` (flipped on in Step 5) and adds focused tests:

1. **RT-safe Engine slot table, MIDI, PDC, and sidechain:** Replace `shared_ptr` RT loads, parse `extPlugins` in `Model.cpp`, feed timestamped MIDI/params/playhead/sidechain to `ExternalHostSlot`, add instrument latency to `pdcPlan`. *Tests:* `s88host` + `s88rtcontract` (`S88_TEST_RT_ALLOC_GUARD`).
2. **Out-of-process JUCE VST3/AU worker & scanner:** Build `s88-plugin-host.app` with `JUCE_PLUGINHOST_VST3=1` and `JUCE_PLUGINHOST_AU=1`, Mach-semaphore shm audio with hang timeout, out-of-process `plugins.json` scanner, bundled in `STELLATE88_Standalone`. *Tests:* `s88host` loading our own built Mac `.vst3`/`.component` (e.g. `Bucket`, `Silverfish`) for audio, MIDI, latency, state recall, and crash recovery.
3. **Commands, `stateRef` blobs, SPL, and automation:** Finish `plugin.*` commands, out-of-line state storage in `Plugin.cpp`/`song-spl.js`, and `plugin:<slot>:<paramId>` automation lanes. *Tests:* `node tests/io-matrix.test.mjs`, new `tests/commands/plugins.js`, and SPL round-trip in `tests/spl.test.mjs` (zero plug-ins needed).
4. **Native offline export and Auto-Freeze:** Add native offline render (`setNonRealtime(true)` + `kAudioUnitProperty_OfflineRender`), implement `host.freezeSlot`, enable Mix/Stems export in the Mac app. *Tests:* C++ offline-vs-live null check in `s88host` and frozen-stem fallback in `tests/wasm.test.mjs`.
5. **Screen, floating windows, and library:** Enable `M.hosting` in the Mac app, wire helper `NSWindow` + gesture undo + Learn / All Parameters in `ui/daw-plugins.js`, add Plug-ins to `ui/browse.js` and `PLUGIN` kind to `ui/sound-kinds.js`. *Tests:* mocked browser test (`tests/browser/run.mjs`) + manual Mac smoke test with real AU/VST3 plug-ins.
6. **Signing, entitlements, and notarization:** Entitle `s88-plugin-host.app`, verify `codesign --verify --strict` and `notarytool` on a `.dmg`. *Tests:* clean-account Mac test loading third-party signed and ad-hoc VST3/AU plug-ins.

**Risks (worst first):**
1. **Audio dropouts from IPC jitter:** Worker not joining CoreAudio's `os_workgroup_t` causes crackles at 64–128 samples. *Mitigation:* propagate workgroup / `THREAD_TIME_CONSTRAINT_POLICY` into worker; benchmark at 64 samples in Step 2.
2. **Helper `NSWindow` focus and shortcut fights:** Floating windows in another process can trap Spacebar/Cmd+Z or fall behind the main window. *Mitigation:* prototype window/key coordination early; fallback to in-process editor only if helper windowing proves untenable.
3. **Notarization / Library Validation blocks third-party bundles:** Missing or rejected entitlements break real user plug-ins. *Mitigation:* verify notarized helper loading third-party bundles before announcing hosting.
4. **Misbehaving plug-ins during offline render or state save:** Plug-ins that ignore `OfflineRender`, emit huge states, or drop MIDI at block boundaries. *Mitigation:* per-block offline timeout, out-of-line hashed blobs, and real-time bounce fallback if a plug-in refuses offline.
5. **Licence constraints (AGPLv3 / VST3 SDK):** Legal terms could restrict App Store or closed distribution. *Mitigation:* resolve before public release.

## Questions for the owner

1. **Scope — standalone Mac app only, or also inside the whole-studio VST3/AU plug-in?**
   *Recommendation:* Mac standalone app (`STELLATE88_Standalone`) only; when a song with hosted plug-ins opens inside another DAW, play frozen stems to avoid nested host windowing and PDC bugs.
2. **Keep CLAP alongside VST3 and AU, or defer CLAP?**
   *Recommendation:* Ship VST3 and AU first (what Mac musicians already own) and keep CLAP wired through the same worker interface as a later step once VST3/AU are solid.
3. **Default isolation — one worker process per plug-in instance, or shared worker to save RAM?**
   *Recommendation:* One worker per plug-in instance by default for full crash isolation, adding a "share worker" preference only if 16-plug-in memory tests show it is needed.
4. **Licence path for the Mac app — AGPLv3 with source zip, or paid JUCE + Steinberg VST3 agreement now?**
   *Recommendation:* Keep AGPLv3 + source zip for direct Mac DMG releases (matching the 20 plug-ins in `docs/TARGETS.md`), and switch to paid JUCE + signed VST3 agreement before any App Store or closed distribution.
5. **Auto-Freeze timing — manual button only, or prompt automatically when saving/sharing a portable song?**
   *Recommendation:* Manual **Freeze** on each card while composing, plus a one-click prompt to freeze unfrozen plug-ins when exporting or saving a song to open on Web or iPhone.
