# Native plug-ins

See [round two](JUCE-FREE-ROUND2.md) for the current catalog, shared library and validation status.

[Check record, sizes, risks and manual trials](JUCE-FREE-CHECKS.md)

## Study

Paths below are relative to the named checkout in plugin-study/INDEX.tsv.
Line numbers for our old shell refer to 6f2086d51. The existing CLAP headers
match e0657772aac3. No source from webview-gui.

| Reference | Where to look and what to keep in mind |
| --- | --- |
| clap | include/clap/ext/gui.h:20 gives the create, size, parent, show order. Cocoa uses points. ext/params.h:35 and events.h:110 separate a saved value from modulation and give events a sample offset. |
| clap-helpers | include/clap/helpers/plugin.hh:102,220,323 forwards streams, flush and parenting to virtuals. The plain ABI is small enough here. |
| six-sines | src/clap/six-sines-clap.cpp:116,172,198,310,339 handles ports, MPE, clock, note IDs and expression in the synth. State at 354 and flush at 487 stay there. The JUCE component starts at createEditor, 590. |
| two-filters | src/clap/plugin-clap.cpp:86,191,204,220 handles optional mono key input independently of main audio and reads transport. State at 311, active versus inactive flush at 440, JUCE editor at 463. |
| clap-saw-demo and clap-saw-demo-imgui | src/clap-saw-demo.cpp:81,210,347,361,606,735 in the former and :78,207,344,428 in the latter. Same per-note flags, text and event walk across two editors. NOTE_END frees a host modulator. |
| signalsmith-clap-cpp | include/signalsmith-clap/params.h:57,69,183,229 separates host writes from outgoing gestures, text and flush. Study only (BSL). |
| ResonantGand | plugins/clap.cpp:35,60,83,128,129 exposes piano ports, preset enum, bypass, latency and a 30-second tail. plugins/common/engine.hpp:99 and engine.cpp:246 carry pedals 64, 66 and 67 separately. |
| firefly-synth-2 | src/firefly_base_clap/firefly_base_clap/FBCLAPParams.cpp:74,156 handles automation and poly modulation. JUCE still supplies FFT in src/firefly_base/firefly_base/base/state/main/FBGraphRenderState.cpp:100 and locks, preferences and JSON in base/shared/FBUtility.cpp:17,257. |
| DPF | distrho/src/DistrhoPluginCLAP.cpp:410,861,895,936 parents, reports latency, emits gestures and checks clock flags. distrho/extra/WebViewImpl.cpp:159,221,244,486 dispatches to main, opens a picker and bridges script. Avoid private paste preferences. |
| dpfwebui | webui/src/ui/macos/CocoaWebView.mm:66,91,104,145,171,206,254 attaches a child view, removes its handler, reads window scale, evaluates replies, passes keys back and handles file choice. |
| iPlug2 | IPlug/Extras/WebView/IPlugWKWebView.mm:76 covers paste menu handling. IPlug/AUv3/IPlugAUAudioUnit.mm:550,728 separates render block from fullState. Keep an extension's lifetime independent of the app. |
| webview | core/include/webview/detail/backends/cocoa_webkit.hh:181,241,311,334 shows main dispatch, evaluation, incoming messages and open panel. Prefer a native reply handler. Keep drops in the document's file handlers and paste in the focused field. |
| clap-host | host/plugin-host.cc:271,319,670,718,756 sets parent, processes without transport, sends values and listens for gestures. A clock may be absent. |
| clap-validator | src/tests/plugin_instance/params.rs:59,199,331,572 exercises text, null cookies, bounds and foreign namespaces. |
| clap-wrapper | src/detail/clap/preset_discovery.cpp:160,239 enumerates built-in presets. src/detail/auv2/auv2_base_classes.h:115,628,698 warns of concurrent parameter reads, lost automation on excessive preset notifications and resize loops. src/detail/standalone/macos/AppDelegate.mm:1528 avoids opening a mic by default. Info.plist.in:7 explains permission. cmake/wrap_vst3.cmake:94,162 and wrap_auv2.cmake:182,205 generate bundles and entry points. |
| vst3sdk and AudioUnitSDK | Use the wrapper's SDK subsets. Root, base, cmake, pluginterfaces, public.sdk and doc LICENSE.txt:1 are MIT. Exclude vstgui4. AudioUnitSDK/LICENSE.txt:1 is Apache 2.0. Keep its notice with the product. |

## The boundary

The host owns the top window, keyboard shortcuts, block size, clock and
automation. Keep the existing page controls and messages. Host keys should
pass up the responder chain unless a text field, a playing key or another
control consumes them. Use the system paste menu, file panel and web file
drop. Do not copy files to a global folder or grant general disk access.
See iPlug2/IGraphics/Platforms/IGraphicsMac_view.mm:455,1471,1481 for file
drops, IGraphicsMac.mm:684,701 for the clipboard and the web examples above
for the narrower page case. Keyboard routing and file input need a host test.

The old boundaries in plugins/PluginShell.cpp were bus layouts at 290,
automation and gestures at 390, state at 400, split processing and side
input at 711–718, sizing at 821–825 and the message handler at 895.
The new boundary is Core.h for song edits and processing, Clap.cpp for
the plug-in ABI and streams, Page.h for the commands and Mac.mm for
the timer, view, picker, resources and replies. The page polls for
meter values. A live callback consumes host events in place. Control
changes update atomic values. The worker edits the song. An offline
render waits for it, so an export can run without a main loop.

CLAP uses a positive 31-bit hash of each stable ASCII key. Check the
complete sorted VST3 ID set, including synthetic MIDI, program and
bypass IDs. State is S88, byte 1, four little-endian length bytes and
zlib-compressed JSON. Check the product and version and cap inflation
at 16 MiB. No legacy state reader. The wrapper owns its outer envelope.

Use both architectures in one CMake build as in clap-wrapper/
.github/workflows/pullreq.yml:56 and six-sines and two-filters
.github/workflows/build-plugin.yml:41. Check both slices, each plist,
the executable, preset bank and page in every bundle. Keep IDs and
the version identical across formats. Only the effect app needs an
input entitlement. The standalone must accept denied input and device
changes. The component needs neither blanket file nor network access.


## Scope of the replacement

The previous processor and page glue occupy 955 lines. The new files
are Core.h (1,312), Clap.cpp (600), Page.h (162) and Mac.mm (143).
This includes responsibilities the framework previously supplied.
Keep the thin C ABI and local page handler. Vendor the SDK subsets
listed in third_party/{clap,clap-wrapper,vst3sdk,AudioUnitSDK}/README.md.
The other projects above are reading material. The existing engine
and song model stay shared. Compare with the previous processor
before deleting any path.

## Order and acceptance

1. Silverfish has eleven controls, seven patches and a visible signal.
   Keep the song mapping, preset ordering, delayed dry path and overflow
   releases (PluginShell.cpp:110,338,635,756). Replace processor, timer,
   state and browser binding. The existing engine takes channel MIDI on one
   track. Advertise only that dialect until voice IDs and per-note modulation
   actually survive the trip. Preserve the positive 31-bit parameter hash
   and the component class ID as well as bundle and component codes.
2. Link that entry into all four formats. Use the same resources, generated
   offline, with arm64 and x86_64 selected together at configure time.
   Check every preset against the old build. Run settings, shell, wrapped
   host and validator checks before switching distribution. Test focus,
   editing, drag, paste, display changes, mic permission and reopen in hosts.
3. Repeat by catalog row. This checkout has 21 including Surgical EQ.
   The old bake assumes song.fx and removed insert names. Never substitute
   another sound under an existing ID. Keep the old path until parity.

## Later rounds, line counts at 6f2086d51

* Round 2. src/stellate88/Plugin.cpp (970 lines, resource access at 52,
  processor at 125) and AppInput.cpp (15) need a native device and MIDI
  owner, playhead, multi-output routing, file codecs and dialogs, page
  bridge, input permission, state and whole-studio plug-in. Preserve both
  song copies. Replace cmake/ios.cmake (75) with an app target, audio
  session, route and interruption recovery, touch, document picker and
  microphone descriptions. Put the AUv3 in an extension with a
  separate editor lifetime and a bounded render block. Check state,
  presets and parameters against the Mac core, then device sleep,
  denied input and restore. Keep the prior app and extension available
  until documents reopen and exports compare on a device.
* Round 3. Keep src/host/ClapHost.cpp/.h (423/202) and replace the JUCE
  path in PluginHostManager.cpp/.h (930/130). Revise the helper design
  in PLUGIN-HOSTING.md:17,29,34,48 (130 lines). Use the SDK component/controller and
  AudioToolbox component directly in one worker per instance. Extend
  SandboxWorker.cpp (366) and SandboxProtocol.h (222) with preallocated
  shared audio and timed event queues, side buses and delay. Move socket
  waits, scanning, state and editor windows off render. Persist stable IDs,
  quarantine scan crashes, bypass a hung worker and recover its last state.
  Test worker death, missing units, latency compensation and offline parity.
