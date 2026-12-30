# Native plug-ins

The 27 native parts share one processor. CLAP, clap-wrapper and the VST3 SDK use the MIT licence. AudioUnitSDK uses Apache-2.0. See [Targets](TARGETS.md#plug-ins) for the catalog, self-contained bundles and private build. The [first checks](JUCE-FREE-CHECKS.md) and [second round](JUCE-FREE-ROUND2.md) record earlier designs.

## The boundary

The host owns the top window, keyboard shortcuts, block size, clock and
automation. Keep the existing page controls and messages. Host keys should
pass up the responder chain unless a text field, a playing key or another
control consumes them. Use the system paste menu, file panel and web file
drop. Do not copy files to a global folder or grant general disk access.
Keyboard routing and file input need a host test.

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

Use both architectures in one CMake build. Check both slices, each plist,
the executable, preset bank and page in every bundle. Keep IDs and
the version identical across formats. Only Stellate.app needs an
input entitlement. The standalone must accept denied input and device
changes. The component needs neither blanket file nor network access.


## Scope of the replacement

The four bundles link the engine privately. The SDK subsets and their local changes are documented under `third_party/{clap,clap-wrapper,vst3sdk,AudioUnitSDK}`. The engine and song model stay shared with the studio.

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
3. Repeat for all 17 instruments and ten effects. Never substitute another sound under an existing ID.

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
