# Native instruments, round two

Historical measurements. See [Targets](TARGETS.md#plug-ins) for the current 27 parts and bundle layout.

**Release is on hold.** The builds here are arm64 Release builds for local
checks. All 16 products have CLAP, VST3, AUv2 and standalone bundles.
Audio Unit registration, a live editor, standalone devices, installation
and distribution remain unverified. See MUST 13 and the trial list below.
The branch is `juce-free`. The engine, studio app, phone and hosting code
are unchanged. Nothing was signed for distribution, installed or submitted.

## Size

Logical file sizes in MiB, using 1,048,576 bytes per MiB. The baseline is the
round-one instrument set in `build/clap/time`. Both columns include icons
and data. The new column counts **one full library per format** even though
the build tree uses hard links. Exclude staging directories, old library
revisions and debug files outside bundles.

| Sixteen instruments | Before | After including library |
| --- | ---: | ---: |
| CLAP | 710.17 | 29.70 |
| VST3 | 715.57 | 35.12 |
| AUv2 | 713.61 | 32.66 |
| Standalone | 709.20 | 34.01 |
| All four | 2,848.55 | 131.48 |

2,986,924,327 bytes became 137,868,900 bytes, down 95.4%.
The three plug-in formats together take 97.47 MiB. One matching library
is 13,391,344 bytes. The following rows show the four bundles for each
instrument, excluding the library. Add 12.77 MiB for each format where
the same revision is missing. A first Silverfish CLAP takes 13.38 MiB.
Adding it to a matching set takes 0.61 MiB.

| Instrument | Before | After |
| --- | ---: | ---: |
| West Distributor | 170.43 | 3.71 |
| Drone Lab | 181.53 | 8.05 |
| Stellate Piano | 169.36 | 2.43 |
| Stellate Guitar | 169.38 | 2.46 |
| Stellate Strings | 169.18 | 2.25 |
| Stellate Brass | 169.21 | 2.28 |
| Stellate Winds | 169.44 | 2.51 |
| Stellate Struck | 169.31 | 2.38 |
| Silverfish | 181.55 | 3.22 |
| Walnut | 185.88 | 7.54 |
| Quintet | 186.51 | 8.16 |
| Field Case | 183.90 | 5.56 |
| Orrery | 193.73 | 15.35 |
| Hundred | 185.05 | 7.05 |
| Boom Machine | 182.30 | 3.97 |
| Club Machine | 181.80 | 3.47 |

The previous warm wrapper build took 177.10 s. This round's first
incremental all-product build took 163.10 s at four jobs. The final
311-step rebuild took 130.50 s at three jobs. The input sets and cache
states differed. These times do not establish a clean-build speedup.

## Review findings

Numbers match the summary of `build/REVIEW-JUCEFREE1.md`.
Source checks enforce code boundaries. They cannot establish real-time
timing, window behavior or host compatibility.

### MUST

1. **AU scheduling.** The override decodes immediate values and ramps into
   bounded slots without using the base event vector. It interpolates at
   the slice boundary for a negative start. The adapter reserves one note
   and two endpoints per slot. `plugin_incoming` checks immediate offset,
   ramp clipping, endpoint and invalid values. Automation remains block
   based. Intermediate positions may coalesce before the engine sees them.
2. **AU notifications.** Editor changes leave the instrument on idle, even
   with transport stopped. The main thread sends queued gestures and values.
   The native source test checks the queue and absence of direct delivery.
   Check actual host recording in trial 2.
3. **Reset.** Reset advances a generation. Render detaches the note batch,
   samples the generation, resets the adapter and processor and skips
   older notes. The source check excludes a second drain or processor
   reset in Reset. Run the overlapping transport trial below.
4. **Ingress.** A tagged free list and publish-after-fill queue replace
   the retry limit and reservation-order blocking. A paused producer costs
   one slot. `plugin_incoming` checks a true full queue, a writer stopped
   inside assignment and 300,000 ordered writes with zero retries or loss.
   The review's earlier 16-attempt failure was real. Its probe labels
   **every** rejection a false drop without measuring occupancy. Its
   600,000-write run here accepted 493,088 and rejected 106,912. That
   result alone cannot distinguish a full queue from a false drop.
   The new test offers at most 30,000 events to 32,768 slots per round.
   The production limit remains 8,192. Actual MIDI overflow resets voices.
5. **Idle and latency.** An active AU keeps the adapter on render. A
   private interface reads latency, sends a property change on idle and
   avoids a restart. The source check covers inactive-only flush and
   latency notification. `clap-check` exercises the private interface.
   Listen for gaps under changes in trial 3.
6. **Parameter lookup.** The render adapter sends IDs straight to the
   instrument's immutable ID list. No render lookup traverses the AU
   parameter tree. The source check and invalid-ID test cover this.
7. **State.** Validate the song and map before changing bypass or the song.
   Guard short numeric tables at evaluation. The CLAP check covers short
   streams, truncated state, empty songs, empty, singleton and nonnumeric
   tables and unchanged prior controls. The review probe rejected the
   bad map and survived processing. Both empty-song cases returned false.
8. **Lifetime.** Destruction runs synchronously on the main queue with the
   AU lock released. The timer is invalidated before teardown. Callbacks
   retain the processor during reentry. The CLAP test creates and disposes
   from workers and pumps the main loop through and after disposal.
9. **Thread identity.** Main-thread decisions use the platform's thread
   check. Worker creation followed by a deferred preset must produce one
   main-thread rescan on each instrument.
10. **Keys.** The native view distinguishes text focus and playing keys,
    passes host keys up the responder chain and handles editing shortcuts.
    The standalone has an Edit menu. Source checks cover forwarding and
    menu selectors. Test actual first-responder behavior in trial 5.
11. **Gestures.** Pointer and keyboard edits retain each changed parameter
    through pauses, release, cancellation and focus loss. The page test
    simulates a 370 ms pause and repeated arrow keys. The settings fixture
    checks host listening and feedback. Test real panels in trial 2.
12. **Tail and factory.** The AU advertises the tail extension. The CLAP
    test checks six seconds or twelve for Drone Lab. Bundle checks inspect
    all 16 instrument entries and exported factories. The template selects
    AUBaseFactory for aufx. There is no effect target to instantiate.
13. **Open.** The pilot's factory and interface loaded directly. The
    registrar and lookup both returned null. `auval` could not find the
    component. The host could not register it for pictures. The offline
    browser could not launch in the sandbox. Automatic approval review
    rejected retries for the browser, AU validation, AU pictures and
    standalone launch with “approval request failed”. No registrar restart,
    user-folder link or installation was made. No visual or device pass.
14. **Catalog.** Removed the five retired effects, their baking, pages and
    installer artwork. Old parameter keys remain reserved. No replacements
    or Lab products were added. Installer tests count 16 download cards
    and verify selection for one product and the collection.

### SHOULD

1. **Sharing.** A plug-in-only Clang overlay generates bounded declarations
   and one definition of the original form arrays. The engine source stays
   intact. Matching scripts, styles and control art share the engine
   library. Each bundle owns its identity, icon, bank and distinct page
   files. A single-product build shares no other product's bank.
   Separate receipts and versioned sibling filenames allow partial
   upgrades. Remove a bundle independently. Keep its library while any
   sibling needs it. The remover deliberately leaves shared files after
   the last product. The bundle test loaded Drone Lab in a fresh process
   after deleting only the staged West Distributor. The CLAP test compares
   each assembled resource byte for byte with its preview.
2. **VST3 queue.** Atomic lifecycle flags and checked writes protect the
   queue. Backpressure leaves a pending edit at the source. The queue
   test verifies rejection at capacity and ordered readback. The native
   source test checks all three edit paths.
3. **VST3 idle.** The inactive flush uses main-thread scope. Checked by
   source inspection test and the VST3 host runs.
4. **Web view.** The content policy limits scripts to the local page and
   custom scheme. Icons are compiled into the script. The bridge validates
   messages and bytes, checks lifetime after calls, cancels outstanding
   sheets, clears delegates and reloads terminated content. Checked in
   source and generated pages. Try the sheet and reload in trial 6.
5. **Display.** Light form styling, selectable text, backing color where
   available, parent bounds and adjusted sizes are in place. AU sizes
   use both available dimensions. CLAP checks bounds. Test both display
   scales and appearance modes by hand.
6. **Microphone.** Instrument apps use output only. Source checks cover the
   permission request. All 64 plists were checked for the absence of a
   microphone usage string.
7. **Suspend.** The worker waits for an atomic wakeup. The closed inactive
   timer backs off to 250 ms. Stop and deactivate reset the sound. The
   CLAP host exercises both calls and the shell checks live and offline
   behavior. Measure idle use and stale tails in trial 3.
8. **Preset events.** One values rescan replaces a stream of automation
   writes. The CLAP test counts rescans and rejects echoes. Initial load
   sends no rescan. This fixed lost live drum accents. The slow-listener
   fixture waits on the program change and retains its 400 ms stall and
   200 ms audio-thread limit.
9. **Shared statics, qualified.** Symbol storage alone does not prove
   cross-instance mutable song state. `Antialias.cpp:17,37` defines both
   tables as const. `MicroFrame.h:83-84` uses function-local const vectors.
   The ratio assignment in `Json.cpp:348-350` is WebAssembly-only.
   `Machine::restOn` really is global, but its writer is the test command
   in `Commands.cpp:864`, absent from the plug-in bridge. `Bodies.cpp:278-289,312`
   serializes world creation and destruction. None of the 303 presets
   requests Tabletop. Two instances in the same loaded module were checked
   for independent bypass. This does not certify arbitrary engine worlds
   or commands for concurrent use. No engine edit.
10. **License.** Restored the Apache-2.0 notice on the ARA declarations.
    The native test checks the header. Package tests check license text.
11. **Expression.** Piano, Guitar, Strings, Brass, Struck, Quintet, Field
    Case, Orrery and Hundred retain MIDI channels and accept typed notes.
    The lower zone uses channels 2–16, member bend ±48 semitones, pressure
    and CC74. The bounded translator checks separate same-key IDs, tuning,
    brightness, pressure, release and wildcard choke. It ends the ID on
    release or stealing. Actual audible response depends on the patch.
    The engine's voice allocation and release behavior are unchanged.

### COULD

1. Scope samples use relaxed stores and publish the cursor with release.
2. Bypass accepts mixed case. Show and hide reject absent views. Both
   are exercised by the CLAP host.
3. Large standalone callbacks are split into bounded chunks with channel
   offsets. The source test checks removal of termination. Device trial pending.
4. A resolution change rearms the media query and triggers a redraw.
5. Page scripts are minified. Parts are filtered by family, retaining
   common assets for panels that change at runtime.
6. Native shell sources carry MIT SPDX lines.

## Check record

All commands use the project root. The optional comparison fixtures in
`build/clap` use the existing local comparison framework. The product
tree in `build/clap/r2` builds independently.

```sh
export CCACHE_DISABLE=1
d=build/clap
r=$d/r2
cmake -G Ninja -S . -B "$r" -DS88_MAC_VSTS=ON -DCMAKE_BUILD_TYPE=Release
ninja -C "$r" -j3 -k2 plugins clap-check incoming-check notes-check
ctest --test-dir "$r" -R '^(clap_.*|plugin_bundles|plugins_no_juce|plugin_incoming|plugin_notes)$' --timeout 30 --output-on-failure
ninja -C "$d" -j1 shell-check settings-check
```

All 64 products built. CTest passed 20/20, including checks of 907
object dependencies, 64 binaries and the 64 bundles. The standalone
menu compiler logged simulator service warnings. The AU headers emitted
nonblocking/noexcept warnings. No compiler or linker failure remained.
The CLAP check is the local test host. No offline clap-validator executable
was available. `python3 build/clap/compat2.py` reused the build's compiler
flags with `-fsyntax-only -mmacosx-version-min=11.0` for both arm64 and
x86_64 on Clap.cpp, Mac.mm, PlugForms.cpp and Assets.cpp. Both passed.
No universal link or Intel execution was tested this round.

For each row of `plugins/catalog.json`, the local drivers used its
`id`, `name` and `target` in the following commands. Raw logs are in
`build/clap/r2/proof`. The scratch helpers under `build/clap` are local.

```sh
host=$d/PluginCheck_artefacts/Release/PluginCheck
bundle="$PWD/$r/${target}_artefacts/Release/VST3/$name.vst3"
"$d/settings-check" "$PWD/$r/plugin_data" --one "$id"
"$d/shell-check" "$PWD/$r/plugin_data/$id"
"$d/validator/bin/Release/validator" "$bundle"
"$host" "$bundle" --float "$PWD/$r/proof"
node plugins/compare.mjs "$r/plugin_data" "$d/previous-core" "$r/proof" \
  $(node -p "require('./plugins/catalog.json').plugins.map(x=>x.id).join(' ')")
python3 build/clap/sizes.py
```

- All 16 settings fixtures, 16 shell fixtures and 16 VST3 host checks
  passed. Each validator run passed 47 tests. Both drum machines gained
  10.9 dB on accents live and offline with 1, 64 and 517 frames.
- All **303 preset renders matched byte for byte**, including signed
  zero, against the previous processor's retained round-one reference
  files. Each render has 143,872 stereo frames. The host listed all
  **1,436 parameter IDs** without collisions. The first West Distributor
  run differed until the shell regained `-ffp-contract=off`.
- The fixed-block match does not imply identical audio under a different
  block schedule. The existing live check reported 145.0% relative
  waveform difference for Hundred and 94.5% for Club Machine, with
  level differences of −1.22 and +0.01 dB. Listen to both in trial 3.

```sh
TMPDIR="$PWD/$r" node --test --test-concurrency=1 tests/plugin-{package,ids,settings}.test.mjs
TMPDIR="$PWD/$r" node --test --test-concurrency=1 tests/plugin-{native,settings,ids}.test.mjs
node --test --test-name-pattern='device chunks' tests/plugin-native.test.mjs
node plugins/installer/art.mjs
xmllint --noout "$r/1.xml" "$r/16.xml"
node --check tools/package_mac_vsts.mjs
node --check plugins/page-check.mjs
node --check tests/browser/plugin-pages.mjs
git diff --check
```

Package tests, five native tests, settings tests, artwork generation,
the single and full distribution XML samples, syntax and whitespace
checks passed. An offline Node script parsed 658 script references with
`vm.Script`, rejected dynamic evaluation and resolved stylesheet paths.
This tests syntax and file selection only.

The first settings run exposed missing Drone Lab damper controls. Two
new IDs were appended with `node plugins/param-ids.mjs`. Wheel connections
and their coupled gear ratios stay with the saved patch.

**One existing ID-history test still fails.** Current meanings and hashes
pass. `git show 0d95b713f -- plugins/param-ids.json` shows that the
six modeled instruments widened Touch from 100 to 127 and Width from
100 to 200 under their original IDs. The history assertion compares
against the narrower entries in `44d57a35a`. Comparing the parsed table
with `git show HEAD:plugins/param-ids.json` found all 1,580 round-one
entries unchanged. Changing those IDs here would break the requested
compatibility. The historical assertion is intact.

```sh
sed 's,build/clap/Silverfish_,build/clap/r2/Silverfish_,' build/review/state-probe.cpp > "$r/state.cpp"
c++ -std=c++17 -Ithird_party/clap/include "$r/state.cpp" -lz -o "$r/state"
"$r/state" crash silverfish.i_cutoff.v
"$r/state"
c++ -std=c++17 -Ithird_party/clap-wrapper/src build/review/queue-probe.cpp -o "$r/queue"
"$r/queue"
```

Results are under MUST 4 and 7. The commands below are the blocked
pilot checks from MUST 13. The direct factory probe returned 0 despite
null registration. Validation exited 2 and the picture host exited 1.

```sh
pilot="$PWD/$r/Silverfish_artefacts/Release"
build/review/au-probe "$pilot/AU/Silverfish.component"
auval -v aumu StSf Stlt
"$host" "$pilot/AU/Silverfish.component" --picture "$PWD/$r/images"
node plugins/page-check.mjs "$r/plugin_data" "$r/faces"
"$pilot/Standalone/Silverfish.app/Contents/MacOS/Silverfish"
```

## Trials before release

Use a test machine with permission to register components and open
windows. Keep the matching library beside every set of bundles.
Record host version, format, CPU architecture, block size and sample rate.

1. **Scan and identify.** Scan all 16 in a CLAP host and a VST3 host.
   In an AU host, confirm 16 instruments under Stellate and no retired
   effects. After authorized registration, run `auval -v aumu StSf Stlt`
   and `auval -v aumu StSf Stlt -oop -strict`, then repeat with every
   catalog code. Run the picture command above for every AU and VST3.
   Open an existing round-one session. Check plug-in identity, automation
   lanes, selected presets, knob values, window size and sound after save,
   quit and reopen.
2. **Write automation.** In each format, especially AU in Logic and
   the host, arm touch recording. Drag a Silverfish knob, pause a full
   second without releasing, move again and release. Repeat on a modeled
   control, a rack, West Distributor and Drone Lab. Hold an arrow key,
   cancel a drag and switch focus. Expect one begin and end per touched
   parameter. The lane must return to read. Repeat with transport stopped.
   Play a ramp crossing a block boundary and a step. Confirm the endpoints
   and no feedback or stuck gestures. Load a preset from each side.
   Expect updated values without new automation points.
3. **Stress playback.** Hold notes and sustain. Start, stop, loop, seek,
   bypass, release while bypassed and resume. Change presets and any
   latency-changing settings while the editor is open and closed. Check
   for gaps, stale notes and timing against a click. Change buffer between
   32, 128, 512 and 1,024 frames at 44.1, 48 and 96 kHz. Compare a live
   print with offline export, especially Hundred and Club Machine. Check
   both drum machines at velocities 111 and 120 with Accent low and high.
   Verify reported tails of six seconds and twelve for Drone Lab. Suspend
   and reactivate a track. Check that old sound does not return and idle
   CPU falls with the editor closed.
4. **Expression and isolation.** Use a responsive polyphonic patch.
   Play two notes on channels 2 and 3. Bend one at ±48 range and vary
   its pressure and CC74. Repeat using CLAP IDs for overlapping same-key
   notes and VST3 note expression. Release or choke one, then all. Listen
   for leakage, stuck notes and stale expression on a reused channel.
   Repeat basic MIDI on the mono and drum products. Play two instances
   with different presets, unload one during playback and check the other.
5. **Window and keys.** Open each page in light and dark hosts. Resize
   wide and tall, move between 1× and 2× screens and inspect scope lines,
   text, controls and edges. Play with the computer keys and release them
   on focus loss. Outside a text field, Space, Delete and host shortcuts
   must reach the host. In a field, test selection, cut, copy, paste, undo
   and redo. Confirm the standalone Edit menu does the same.
6. **Close and recover.** Where a panel accepts files, drop a supported
   file and an invalid file, choose and cancel, and close the editor with
   the sheet up. Reopen and verify sound and controls. In a disposable
   session, terminate only that editor's web content process and verify
   automatic reload. Repeatedly open and close the editor during playback.
7. **Standalone and installation.** Start each app without prior microphone
   consent. Expect no prompt. Select MIDI input and stereo output, change
   rate and buffer, disconnect and reconnect the device, then quit and
   reopen. On an authorized installer test machine, try a single product,
   a second in the same format, a partial upgrade and the whole set.
   Exercise both user and system destinations. Remove one product, rescan
   and reopen the survivor. Verify older siblings still find their matching
   library and unchecked formats were never installed.
