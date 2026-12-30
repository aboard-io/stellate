# Native plug-in check record

Historical measurements. See [Targets](TARGETS.md#plug-ins) for the current 27 parts and bundle layout.

See [round two](JUCE-FREE-ROUND2.md) for the current catalog, shared library and validation status.

This is a development build. No installer, signing, notarization,
system installation, app migration or hosting migration was run.
Commands use a POSIX shell at the repository root. Outputs remain under `build/clap`.

## Pilot

The old and new runs used the same engine, machine, Release build type,
four jobs and no LTO. Timings cover a clean Ninja build after configure.
They are single observations on a shared machine. The native timing
preceded the final icon packaging and wrapper synchronization changes.

```sh
export CCACHE_DISABLE=1 CMAKE_BUILD_PARALLEL_LEVEL=4
d=build/clap
sdk="$PWD/../stellate-ref/plugin-study"
juce="$PWD/../stellate/build/juce/_deps/juce-src"
cmake -G Ninja -S "$d/base" -B "$d/old" -DCMAKE_BUILD_TYPE=Release \
  -DS88_LTO=OFF -DS88_MAC_VSTS=ON -DFETCHCONTENT_FULLY_DISCONNECTED=ON \
  -DFETCHCONTENT_SOURCE_DIR_JUCE="$juce"
/usr/bin/time -p ninja -C "$d/old" -j4 Silverfish_All
ninja -C "$d/old" -j4 PluginCheck
cmake -S . -B "$d/time" -G Ninja -DCMAKE_BUILD_TYPE=Release \
  -DS88_MAC_VSTS=ON -DS88_LTO=OFF -DS88_PRODUCTS=silverfish \
  -DFETCHCONTENT_FULLY_DISCONNECTED=ON
/usr/bin/time -p ninja -C "$d/time" -j4 Silverfish_All
```

The comparison source in `build/clap/base` uses 6f2086d51's processor
and local JUCE 9.0.6. The temporary CMake copy selects Silverfish and
disables ad hoc signing. It uses the same bake and page fixes needed
by this checkout. The test host gained optional raw sample and ID output.
The legacy processor is still available with `S88_NATIVE_PLUGINS=OFF`
and `S88_PLUGINS=ON`. Use a separate build tree.

```sh
cmake -S . -B "$d" -G Ninja -DCMAKE_BUILD_TYPE=Release \
  -DS88_PLUGINS=OFF -DS88_MAC_VSTS=ON -DS88_LTO=OFF \
  -DS88_PRODUCTS=silverfish -DFETCHCONTENT_FULLY_DISCONNECTED=ON \
  -DS88_CHECK_JUCE="$juce"
ninja -C "$d" -j4 Silverfish_All clap-check shell-check settings-check
ctest --test-dir "$d" --output-on-failure \
  -R '^(plugin_settings|clap_silverfish|shell_silverfish|plugins_no_juce)$'
```

All four passed. The comparison fixtures link the test host framework.
The dependency test checks the selected plug-in compilation and link
commands, Ninja header dependencies, symbols and dynamic libraries.
The direct CLAP host also checks truncated input, short stream reads
and writes, parameter text, presets and audio. The saved test state was
3,198 bytes.

```sh
host="$d/old/PluginCheck_artefacts/Release/PluginCheck"
old="$d/old/Silverfish_artefacts/Release"
new="$d/Silverfish_artefacts/Release"
"$host" "$old"/VST3/*.vst3 --wav "$PWD/$d/oldwav"
"$host" "$old"/VST3/*.vst3 --float "$PWD/$d/float-old"
"$host" "$new"/VST3/*.vst3 --float "$PWD/$d/float-new" --wav "$PWD/$d/wavVST3"
diff -rq "$d/float-old" "$d/float-new"
diff -rq "$d/oldwav" "$d/wavVST3"
```

The nonvisual host runs passed. Both diffs were empty. Each of seven
presets produced 143,872 stereo frames at 48 kHz. All samples and the
sorted list of 2,093 host parameter IDs matched. State restoration
differed by 0.000% in the test. The first note at frame 500 began at
566 with reported latency 63. Four synthetic MIDI parameters were
inaudible in the first 16. Levels ranged from −31.8 to −25.0 dB.
The component class was ABCDEF019182FAEB53746C7453745366 in both builds.

## Independent tools

```sh
cmake -S "$sdk/vst3sdk" -B "$d/validator" -G Ninja \
  -DCMAKE_BUILD_TYPE=Release -DSMTG_RUN_VST_VALIDATOR=OFF \
  -DSMTG_ENABLE_VSTGUI_SUPPORT=OFF -DSMTG_ENABLE_VST3_PLUGIN_EXAMPLES=OFF \
  -DSMTG_CREATE_PLUGIN_LINK=OFF -DSMTG_DISABLE_CODE_SIGNING=ON
ninja -C "$d/validator" -j4 validator
"$d/validator/bin/Release/validator" "$PWD/$new"/VST3/*.vst3
cargo build --frozen -j4 --manifest-path "$sdk/clap-validator/Cargo.toml" \
  --target-dir "$d/rust"
```

VST3 passed 47 of 47. The frozen Rust build failed before compilation.
The local cache lacks clack-extensions revision 3f9b32dc. The direct
CLAP host above is the fallback.

```sh
"$host" "$old"/AU/*.component
"$host" "$new"/AU/*.component
auval -v aumu StSf Stlt
"$host" "$new"/VST3/*.vst3 --picture "$PWD/$d/pictures"
```

Both component runs failed to open. The new check diagnosed a failure
to register or find the local component. The system validator could
not find the uninstalled unit. The picture test opened the window
but web services denied access. Page, preset, control and note checks
failed. Automatic approval review rejected retries for both local AU and
desktop access with “approval request failed.” It supplied no further
reason. A later request to list two stalled test processes got the
same response. The test session was interrupted through its terminal. None of these
are passes. The standalone still needs a device and window check.


## Universal and packaging checks

```sh
u="$d/universal-build"
cmake -S . -B "$u" -G Ninja -DCMAKE_BUILD_TYPE=Release -DS88_LTO=OFF \
  -DS88_MAC_VSTS=ON -DS88_PLUGINS=OFF -DS88_PRODUCTS=silverfish \
  -DFETCHCONTENT_FULLY_DISCONNECTED=ON '-DCMAKE_OSX_ARCHITECTURES=arm64;x86_64' \
  -DCMAKE_OSX_DEPLOYMENT_TARGET=11.0
ninja -C "$u" -j4 Silverfish_All clap-check
ctest --test-dir "$u" -R '^(clap_silverfish|plugins_no_juce)$' --output-on-failure
for i in "$u"/Silverfish_artefacts/Release/*/*/Contents; do
  plutil -lint "$i/Info.plist"
  plutil -p "$i/Info.plist"
  lipo -archs "$i/MacOS/Silverfish"
  file "$i/Resources/AppIcon.icns"
done
vst="$PWD/$u/Silverfish_artefacts/Release/VST3/Silverfish.vst3"
"$d/validator/bin/Release/validator" "$vst"
"$host" "$vst" --float "$PWD/$d/float-universal"
diff -rq "$d/float-old" "$d/float-universal"
node plugins/no-juce.mjs "$d/old" ninja "$PWD/$old"/VST3/*/Contents/MacOS/Silverfish
```

All four bundles have arm64 and x86_64 slices, a readable plist, the
catalog icon, version 1.0.0 and identifier com.stellate.vst.silverfish.
The initial two CTests and all 47 VST3 validator cases passed. The host passed and
the float and ID diff was empty. These runs exercised the native slice.
The final negative control above failed as expected on a JUCE definition.
The universal build took 205.58 seconds **after** an initial compile of
the native core, Mac view and VST3 adapter objects and their dependencies.
It is not a clean timing. The interface builder logged simulator service
warnings but emitted the menu resource.

```sh
TMPDIR="$PWD/build/clap" node tests/plugin-package.test.mjs
node --check tools/targets/plugins.mjs
node --check tools/package_mac_vsts.mjs
node --check tests/plugin-remover.test.mjs
zsh -n plugins/installer/remove.command
xmllint --noout build/clap/{one,all}.xml
git diff --check
```

Five package tests passed. Syntax and XML passed. The two distribution
files were generated by calling `distribution` with mock package paths
for Silverfish and for the whole catalog. No package was produced.
The remover test itself uses codesign on fixtures and was intentionally
not run. The release command also signs, including by default.


## Other products

The catalog has 21 rows. The 16 instrument IDs in the following command
include the pilot. These are development probes, separate from replacing
an installed product.

```sh
ids=$(node -p "require('./plugins/catalog.json').plugins.filter(p=>p.kind!=='effect').map(p=>p.id).join(',')")
cmake -S . -B "$d/time" -DS88_PRODUCTS="$ids"
targets=$(node -p "require('./plugins/catalog.json').plugins.filter(p=>p.kind!=='effect').map(p=>p.target+'_CLAP').join(' ')")
# Use a POSIX shell for word splitting here.
ninja -C "$d/time" -j4 $targets clap-check
ctest --test-dir "$d/time" -R '^clap_' --output-on-failure
for id in west-distributor drone-lab stellate-brass; do
  "$d/shell-check" "$d/time/plugin_data/$id"
done
```

All 16 direct hosts passed. The three additional shell checks
passed. Drone Lab differed by 23.91% with irregular short blocks and
0.0000103% with oversized blocks. The test compares the latter to the
former because some engines update slow controls once per block.
Brass showed 1.82% and 1.72% respectively. Listen for timing drift.

## Size and build time

Disk use in KiB from `du -sk` for each format. The arm64 and universal
rows include the final icons. Four formats take more disk space in total
than the original three. These are bundle sizes, before packaging.

| Silverfish | CLAP | VST3 | AUv2 | App | Clean seconds |
| --- | ---: | ---: | ---: | ---: | ---: |
| Previous arm64 | — | 51,304 | 51,284 | 51,328 | 139.22 |
| Native arm64 | 46,536 | 46,880 | 46,756 | 46,476 | 134.57 |
| Native universal | 93,844 | 94,544 | 94,240 | 93,608 | — |

The other products have no comparable baseline measurement. The original
full-catalog build stops in data generation. With the engine and CLAP
targets warm, building the wrappers for the 16 instruments took 177.10 s,
including automatic reconfiguration. A later change replaced the AU
build helper with configured templates. Reconfiguration had overwritten
the component plist with a generic app plist for unchanged targets.

| Instrument, arm64 | CLAP | VST3 | AUv2 | App |
| --- | ---: | ---: | ---: | ---: |
| West Distributor | 43532 | 43876 | 43752 | 43472 |
| Drone Lab | 46520 | 46864 | 46740 | 46460 |
| Stellate Piano | 43264 | 43608 | 43484 | 43204 |
| Stellate Guitar | 43268 | 43612 | 43488 | 43208 |
| Stellate Strings | 43216 | 43560 | 43436 | 43156 |
| Stellate Brass | 43220 | 43564 | 43440 | 43160 |
| Stellate Winds | 43284 | 43628 | 43504 | 43224 |
| Stellate Struck | 43248 | 43592 | 43468 | 43188 |
| Silverfish | 46536 | 46880 | 46756 | 46476 |
| Walnut | 47644 | 47988 | 47864 | 47584 |
| Quintet | 47804 | 48148 | 48024 | 47744 |
| Field Case | 47140 | 47484 | 47360 | 47080 |
| Orrery | 49652 | 49996 | 49872 | 49592 |
| Hundred | 47432 | 47776 | 47652 | 47372 |
| Boom Machine | 46724 | 47068 | 46944 | 46664 |
| Club Machine | 46604 | 46948 | 46824 | 46544 |
| Total | 729088 | 734592 | 732608 | 728128 |

```sh
/usr/bin/time -p ninja -C "$d/time" -j4 plugins
cmake -S . -B "$d/time"
node plugins/bundle-check.mjs "$d"/time/*_artefacts/Release/*/*/Contents/MacOS/*
node plugins/bundle-check.mjs "$u"/*_artefacts/Release/*/*/Contents/MacOS/*
ctest --test-dir "$d/time" -V -R '^plugins_no_juce$'
```

After the fix the repeat configuration preserved all 64 identities,
versions, icons, banks, pages and AU registrations. The standalone
audit also verifies that the factory named by each component plist is
an exported symbol. The universal pilot passed that audit too. The
final dependency checks inspected 905 objects and 64 binaries in the
instrument tree, 410 objects and four binaries in the universal tree.
The negative control rejected the legacy target graph.

Commands for each additional instrument, with `id` the catalog ID and
`bundle` the absolute path to that row's VST3 in `build/clap/time`.
They ran in groups of at most three processes.

```sh
"$d/settings-check" "$d/time/plugin_data" --one "$id"
"$d/validator/bin/Release/validator" "$bundle"
"$d/shell-check" "$d/time/plugin_data/$id"
"$host" "$bundle"
```

All 16 instruments passed their settings checks and each passed all
47 validator cases. Only Silverfish has a wrapped old-versus-new ID comparison.

All 16 passed the nonvisual VST3 host checks and the shell checks.
These cover 303 presets and 1,434 product parameters. Both drum
machines passed the accent checks live and offline with 1, 64 and
517 samples. The Club Machine host run measured a 94.5% difference
on uneven blocks with a level change of only 0.01 dB. Hundred showed
132.008% in the shell run against a 128.978% short-block reference.
Those pass the existing tests. Check timing and phase by ear as well.

Walnut and Field Case initially left keys sounding under the 6,000
event burst and the 3,000 attacks in an empty block. The shell now
collapses duplicate attacks on an already held pitch when the burst
exceeds the buffer. Both passed the same release thresholds. Guitar
and Struck initially stalled in the slow-listener test. The second
patch changes no exposed knob. The test now advances until the first
notification, fails if there is none, and retains the 200 ms limit
while the host sleeps for 400 ms. Both passed on rerun.

## Comparison across the instrument banks

The old and new hosts share `plugins/CheckPhrase.h`. For all 16 banks
the reference was the original processor in the old settings fixture.
The new side was the built VST3 in the host. Both loaded the same
regenerated banks. This measures the processor change, not differences
from historical factory data. The reference step uses the updated
fixtures in the temporary comparison tree. Run the two middle commands
for each instrument and substitute the row's VST3 path for `bundle`.

```sh
ninja -C "$d/old" -j3 PluginCheck SettingsCheck
"$d/old/SettingsCheck_artefacts/Release/SettingsCheck" "$d/time/plugin_data" \
  --one "$id" --float "$PWD/$d/previous-core"
"$host" "$bundle" --float "$PWD/$d/new-host"
node plugins/compare.mjs "$d/time/plugin_data" "$d/previous-core" "$d/new-host" $(echo "$ids" | tr ',' ' ')
```

All 303 renders were identical, with 143,872 stereo frames apiece.
All 1,434 baked parameter keys had their original hash in the VST3
list. No duplicate host IDs appeared. The legacy hash is visible in
juce_audio_plugin_client_AU_1.mm:2448 with the high-bit mask enabled
by juce_audio_plugin_client.h:115. This does not test AU enumeration.

## Final adapter checks

```sh
ninja -C "$d" -j1 Silverfish_AU
ninja -C "$d" -j1 incoming-check settings-check
ninja -C "$d/time" -j4 plugins incoming-check
ctest --test-dir "$d/time" -V -R '^(clap_.*|plugin_incoming|plugins_no_juce|plugin_bundles)$'
ninja -C "$u" -j4 Silverfish_All incoming-check
ctest --test-dir "$u" -V -R '^(clap_silverfish|plugin_incoming|plugins_no_juce|plugin_bundles)$'
du -sk "$old"/* "$new"/* "$u"/Silverfish_artefacts/Release/*
"$host" "$new"/AU/*.component
```

The instrument suite passed 19 of 19 and the universal suite 4 of 4.
The queue test filled the ring, checked overflow and delivered 300,000
events from three producers in order per producer. It tests the queue
in isolation. The AU still failed registration after this change.
Compiler warnings include SDK statement expressions and nonblocking
methods without noexcept. Direct CLAP state sizes for the tested
settings ranged from 1,397 to 14,814 bytes.

A separate rebuild of the host from the native project also passed,
including the exact ID and sample comparison and all six pilot tests.

```sh
ninja -C "$d" -j4 PluginCheck
"$d/PluginCheck_artefacts/Release/PluginCheck" "$new"/VST3/*.vst3 --float "$PWD/$d/float-check"
diff -rq "$d/float-old" "$d/float-check"
ctest --test-dir "$d" --output-on-failure \
  -R '^(plugin_settings|shell_silverfish|clap_silverfish|plugin_bundles|plugin_incoming|plugins_no_juce)$'
```

## Effect blockers

The checkout initially failed to bake even the pilot because a song
no longer needs an fx array. The model presets also switched from
operators to instrument controls. `plugins/model-patches.json` holds the
affected operators' original patches from this project's MIT
`ui/presets/patches.json` at 0f48fa405c140aa5173905d9ab3f17f79f0c0fa6.
Struck adds mute, tip and rockers at generation 3. No ID was reassigned.
The Drone Lab probe uses four continuous controls to find paths and
ranges. It does not put a replacement effect into any preset.

```sh
for id in bucket worn-tape spring-tank grains surgical-eq; do
  node plugins/bake.mjs "$d/probe" "$id"
done
```

These fail. The old BBD, TAPE/VHS, SPRING, GRANULAR and SURGICAL EQ
insert types are absent from ui/model.js and src/stellate88/Model.h:131.
See the removal history in 796bd011f and fbf13f76d. The newer lab
processors do not have the same parameter paths. Some processing code
survives in GrainFx.cpp, FxPack.cpp
and SurgicalEq.cpp. The song can no longer route these inserts as
the old pages and automation require. The engine was left alone.
This blocks the full catalog build and any complete installer.
Do not distribute a renamed lab under an old component ID.

## In a music program

1. Use a separate test project and only one build of each format.
   Point a host at the build folder where supported. Scan, open two
   instances, play chords and overlapping bass notes, then remove one.
   Check for shared controls, hanging notes and windows left behind.
2. Turn each knob on the page and from the host. Record gestures, type
   values, undo, choose a program while playing and move a control
   immediately after it. Close the editor, reopen it and reload the
   saved project. Check values, program name, sound and window size.
   Legacy sound state is intentionally unreadable.
3. Move the window between displays and resize from minimum to double.
   Look for cut labels, stale scopes and stuck keys. Exercise transport
   shortcuts outside text fields, typing, paste and applicable drops
   or file picks. Try keyboard-only control and a screen reader.
4. Change device, tempo, buffer size and sample rate. Try sustain,
   sostenuto, soft pedal, stop, seek, loop, bypass and rapid release.
   Compare an offline export with live playback. Listen at transitions.
   Check delay compensation, tails and recovery after sleep. Repeat
   on Club Machine and Hundred with the same phrase in different
   block sizes and listen for changes in transient placement.
5. For the standalone, select MIDI in and audio out, deny input, reopen
   and unplug the interface. Once the effects return, verify explicit
   microphone consent, mono and stereo input, a missing or connected
   key bus and a sample-aligned null test for dry and bypass.

## Limits

The CLAP port advertises MIDI 1.0. It offers no per-note modulation,
MPE or independent note IDs. Live song automation is coalesced by the
worker. Do not promise sample-accurate ramps. The offline callback
waits for the worker. The fixed event queues need overflow and release
stress tests in every adapter. The AU adapter now uses fixed input rings and a
callback count. Control operations wait for active renders. A render
arriving during an idle flush or a restart can still be silent. A full
MIDI queue releases all notes. SysEx is ignored. The adapter changes
have only build, queue and metadata coverage here.
Do not claim end-to-end lock-free or allocation-free operation without
instrumenting all formats. The wrapper patches and static bank behavior
need review before any SDK update. Keep the comparison build available.

