# Hosting VST3 and Audio Unit Plug-ins on Mac

How the Mac desktop app (`STELLATE88_Standalone`) hosts other makers' VST3 and Audio Unit plug-ins on a track, as an instrument or an effect. Design only; no product code changes here.

## What exists today, and what is a stub

Hosting and native audio export are **OFF by default** (`S88_HOSTING_DEFAULT=OFF`) and require `S88_HOSTING=1` at run time or `-DS88_HOSTING_DEFAULT=ON` at build time in `STELLATE88_Standalone`. When hosting is off (or in a browser/DAW), songs containing plug-ins play frozen stems or pass through/silence as appropriate, show read-only **Frozen** / **Missing** cards, hide native hosting actions, and keep all plug-in metadata, `stateRef` blobs, and `frozenMediaId` takes on `.png` re-save.

| Layer | What exists today | What is still missing or left for the next round |
| --- | --- | --- |
| **Build & JUCE** | `CMakeLists.txt` builds `STELLATE88` with `JUCE_PLUGINHOST_VST3=1`, `JUCE_PLUGINHOST_AU=1` (macOS), and `S88_HOSTING_DEFAULT=OFF`, packages `s88-plugin-worker` inside `STELLATE 88.app/Contents/Helpers/s88-plugin-host.app` with `LSUIElement=1` (`cmake/s88-plugin-host-Info.plist`), and compiles `MacWake.mm` into `STELLATE88_Standalone`. `tools/sign_mac_app.mjs` signs inside-out (ad hoc by default, or `APPLE_SIGN_IDENTITY` / `S88_CODESIGN_IDENTITY` from the environment) with `cmake/stellate88-app.entitlements` on the app and `cmake/s88-plugin-host.entitlements` (`com.apple.security.cs.disable-library-validation`) on the helper alone, and verifies with `codesign --verify --deep --strict`. `s88-plugin-worker`, `s88_host`, `s88_test_clap_bundle`, `s88host`, and `s88rtcontract` also build without JUCE (`-DS88_PLUGINS=OFF`). | Developer ID notarization & `.dmg` distribution packaging for `STELLATE 88.app` (signing script is ready; notarization awaits release decision). |
| **C++ host & sandbox** | `src/host/PluginHostManager.{h,cpp}`, `SandboxWorker.cpp`, `SandboxProtocol.h`, and `ClapHost.cpp` run CLAP, VST3, AU, and `builtin://` probes out of process via `posix_spawn` (`POSIX_SPAWN_CLOEXEC_DEFAULT`, zero leaked open files) over private POSIX shm (`ShmAudioBlock`) + non-blocking pipe doorbells and an `AF_UNIX` control socket. Non-`builtin://` plug-ins load strictly from the user's scanned registry (`pluginId` + `format` + `uniqueId`, ignoring paths from opened songs), and state blobs from opened files are held silent/frozen until approved once. Audio-thread processing has zero locks, zero allocations, zero `waitpid`, atomic `pid` with safe unreaped-child-only signaling (`markCrashed` kills hung workers), non-starving wake-grace tolerance after sleep/callback gaps plus macOS `NSWorkspaceDidWakeNotification` (`MacWake.mm`), stale-doorbell filtering, 3-miss hang timeout with 64-sample fade (and immediate failure on offline timeout), `seq_cst` `AudioQuiesceGuard` (verified under ThreadSanitizer), lock-free worker `audioThread` (no CLAP audio-thread mutex or double-applied params + Apple RT thread policy), `sendAndWait` late-seq dropping + mid-message timeout teardown, chunked state transfer (1 MiB parts up to 64 MiB verifying declared totals and rejecting truncated/changing totals while keeping previous state), bounded ring indexes (at most 32 pops/call) and clamped `latencySamples`, recursive scanning with removed-bundle pruning and blacklist clearing on good rescan, offline render notices (JUCE `setNonRealtime`, AU `kAudioUnitProperty_OfflineRender`, CLAP `clap.render`), `PluginEditorWindow::closeButtonPressed()`, and gesture-end plus 300 ms debounced gesture-less `paramCommit` events carrying gesture-start values (`GestureDebouncer`). | CoreAudio `os_workgroup_t` propagation into the worker; CLAP native GUI (`clap.gui`); `io.configure` applying changes to `StandalonePluginHolder::deviceManager`. |
| **Page <-> native bridge** | `Plugin.cpp` gates `settings.hosting`, `settings.exportAudio`, `resolvePlugin`, `host.freezeSlot`, and `host.exportAudio` behind `S88_HOSTING=1` / `S88_HOSTING_DEFAULT`. `host.scanPlugins` (never touching a closed `Editor` on the background thread), `host.exportAudio`, and `host.freezeSlot` run asynchronously off the message thread with progress events (`scanComplete`, `exportProgress`, `freezeProgress`) and immediate `host.cancelExport` cancellation. `host.captureStates` returns `{refs, plugins, errors}` reporting failed `saveStateBlob` writes in both branches (and `bridge.js` `safeHostCall` surfaces host call failures as error entries); `host.loadStateBlob` / `host.saveStateBlob` transfer out-of-line blobs; `host.markStateUntrusted` / `host.approveStates` gate opened-file state blobs; fresh song opens reset dirty live workers; `prepareToPlay` updates `slot->frozen.outputRate`. `ui/os/core/lib.js` and `png.js` pack/unpack `extStates` in a deflated `stEs` PNG chunk with SHA-256 hash verification, resilient per-chunk corrupt-entry recovery, total size limits, IndexedDB persistence by `ref` across reloads, missing-blob warnings that refuse silent overwrites, and strict live-first-instrument + insert stamping comparing `pluginId`. | Forwarding Space/transport keys from floating worker editor windows back to the main window. |
| **Engine, schema & UI** | `ExternalNode.h`, `Engine.{h,cpp}`, `Process.cpp`, `Studio.cpp`, and `Model.cpp` key slots by stable descriptor `uid` (surviving track delete/reorder and giving duplicated tracks fresh `uid`s), use lock-free atomic slot publication with epoch retirement, batch `extRunInstruments` once per host block with sample-accurate MIDI/automation/sidechain/transport, send MIDI silence messages (CC 64/123/120) on the first block after bypass so held notes never stick, keep armed instruments active in Low Latency Mode while bypassing high-latency inserts, count only `->live` slots in `pdcSong` (saving web memory), reset track upstream PDC at frozen external inserts, and update `frozen.outputRate` on `Engine::prepare`. `ui/os/app/host-io-commands.js` provides all 11 `plugin.*` commands (`M.capturePluginStates` stamps live `stateRef` before remove/replace commits in the same undo step, plus deterministic `pluginFreezeHash`/`isFreezeStale`), `controls()` restores the live pre-turn baseline (or gesture-start value for native knobs) on first-turn undo, `daw-plugins.js` resolves events by `uid`, shows opened-file state approval prompts, handles `paramCommit`, renders Rescan, shows read-only Frozen/Missing cards when `!M.hosting`, and flags stale freezes with **Out of date** / **Re-freeze**. `daw-voice.js` and `daw-effects.js` gate hosting UI on `M.hosting`; `sound-kinds.js` supports `PLUGIN` kind `pick()` cleanly; `browse.js` refreshes on `scanComplete`. | None blocking first trial. |
| **Export & Freeze** | `OfflineRender.h`, `Plugin.cpp`, `ui/room-export.js`, and `ui/daw-plugins.js` run native Mix/Stems export and slot Freeze off the message thread behind the hosting gate (`M.host.canExportAudio`), honoring chosen bar ranges (`song`, `section N`, `bars`, `loop`) and tail, telling VST3/AU/CLAP plug-ins they are offline, aligning mix (`latencySamples`), stems (`pdcDelay`), and freeze capture (`externalSlotLatency`) to sample 0, stopping immediately on a dead/crashed/hung plug-in and naming which one (never writing a silent WAV), and supporting live progress + Cancel. | Broadcast WAV `bext` chunk and stems-through-master option in the native C++ exporter (currently handled by the Web/WASM exporter). |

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
  extPlugins: [{slot: 0, role: "instrument", format: "VST3", pluginId: "...", name: "Wavetable synth", vendor: "Example",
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
  - The optional studio host uses JUCE. See [Targets](TARGETS.md#decided) for its licence.
  - The 27 native parts build independently of the studio. CLAP, clap-wrapper and the VST3 SDK use MIT. AudioUnitSDK uses Apache-2.0. The installer includes their notices from `third_party`.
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
   *Recommendation:* Keep AGPLv3 + source zip for direct Mac DMG releases, and switch to paid JUCE + signed VST3 agreement before any App Store or closed distribution.
5. **Auto-Freeze timing — manual button only, or prompt automatically when saving/sharing a portable song?**
   *Recommendation:* Manual **Freeze** on each card while composing, plus a one-click prompt to freeze unfrozen plug-ins when exporting or saving a song to open on Web or iPhone.
