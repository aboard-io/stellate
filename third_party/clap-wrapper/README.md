# clap-wrapper

From plugin-study/clap-wrapper at c3a2531a5e66, MIT.
All paths here except this README and local build instructions follow
the upstream tree. Only the subset for the Mac plug-ins is included.

Mac wrappers only. Our CMake selects local dependencies and omits the
signing command in cmake/wrap_auv2.cmake. Bundled fmt carries its license
in the headers. libs/psl is public domain. The ARA interface declarations
in src/detail/ara and src/detail/vst3/aravst3.h are Apache-2.0 (see
../AudioUnitSDK/LICENSE.txt and the notices in those headers).
src/wrapasvst3.h uses the _iid argument name of SDK 3.8.1.
src/wrapasvst3.cpp preserves the program and MIDI controller tags and waits for the built-in bank before exposing programs.
The same file removes synthetic MIDI program lists and a diagnostic print.
src/detail/vst3/process.cpp forwards the program tag in order, bounds input and skips unused note-expression tracking.
cmake/base_sdks.cmake and shared_prologue.cmake omit downloads,
unused SDK setup and the validator. Build the validator separately.

The VST3 files above use a fixed preset list and flush only inactive
instances on idle. Active processing owns its adapter. Both process.cpp
files under src/detail/{auv2,vst3} bound event and gesture storage.
src/detail/standalone/standalone_host.{h,cpp}, standalone_host_audio.cpp
and macos/AppDelegate.mm count in-flight callbacks so only the device
control thread waits for them to finish.
The standalone macos/Info.plist.in uses the supplied catalog icon.
cmake/wrap_auv2.cmake configures one entry and one view per bundle.
cmake/AU.plist.in and cmake/generated_{entrypoints,cocoaclasses}.hxx.in
adapt src/detail/auv2/build-helper/{auv2_infoplist_top.in,build-helper.cpp}
from the same MIT revision. They omit network and general file permissions.

src/detail/auv2/incoming.h is new Stellate code, MIT. In
src/detail/auv2/auv2_base_classes.h and src/wrapasauv2.cpp, independent
bounded queues feed MIDI 1 and parameter changes to the adapter. SysEx
is unused. The control thread waits for outstanding renders before
teardown. The render thread owns reset and scheduled changes. The
new detail/auv2/scheduled.h decodes immediate events and ramp endpoints.
The private InstrumentAU connection drains editor messages and reports
latency on idle. Only inactive instances flush on idle.

Further local MIT edits to the same revision are in detail/clap/automation.h,
detail/shared/fixedqueue.h, both wrappers and detail/vst3/process.cpp for
bounded output, thread roles and note expression. generated_entrypoints.hxx.in
selects the AU factory by type. The standalone sources listed above and
macos/MainMenu.xib remove microphone use, split device blocks and add Edit.
The ARA notice on detail/vst3/aravst3.h follows the companion ARA interface
in detail/ara. No ARA implementation is included.
