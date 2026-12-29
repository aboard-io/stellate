# The ten Lab plug-ins

Put a Lab on a mono or stereo track. The output is stereo. To make a kick drum control a bass part, put Limit Lab on the bass and route the kick to **Hears**. Disconnect Hears to listen to the track itself. Loop Lab has only the main input.

The host supplies tempo, beat position and meter. With no host clock, the standalone effects run at 120 BPM. Choose an audio input and allow microphone access. Use headphones to keep the speakers out of the microphone.

**Loop recordings last only for the session.** Print the output before closing the project or changing sample rate. A palette changes the deck sounds while leaving recording, length, undo, restore, On and Mix alone. A project remembers the settings and Beat Lab's rows. The app's recording shelf and offline comparison are unavailable here. Verb's built-in rooms work without the shelf.

## What the builds contain

All ten use the native CLAP processor, VST3 and Audio Unit wrappers and standalone host in [Targets](TARGETS.md). Each has its own CLAP ID, VST3 class ID and Audio Unit subtype under `aufx` and `Stlt`. The five old effects keep their retired codes and parameter histories.

Choose CLAP, VST3, Audio Unit or App in the installer. Each choice contains all the Labs and instruments. Stellate.app shares one audio and MIDI setup across windows and saves each open window’s settings. Open the remover on the same disk image to take the installed products off the Mac.

The Lab window starts at 1320 × 600. The picture and controls scale together. “Live meter unavailable” means that the host is processing blocks but the editor cannot get fresh meter readings. The warning clears when readings resume or processing stops.

The control counts exclude host bypass. Delay is the range measured in samples across the factory bank at 48 kHz. Tail is the declared allowance in seconds.

| Lab | Code | Controls | Presets | Delay | Tail |
| --- | --- | ---: | ---: | ---: | ---: |
| Fuzz | StFz | 174 | 44 | 0–15 | 4 |
| Filter | StFl | 157 | 41 | 0 | 6 |
| Limit | StLm | 166 | 24 | 0–32 | 4 |
| Freq | StFq | 223 | 28 | 0 | 6 |
| Delay | StDl | 227 | 34 | 0 | 60 |
| Verb | StVb | 188 | 31 | 0 | 60 or held |
| Mod | StMd | 224 | 33 | 0 | 16 |
| Pitch | StPt | 231 | 21 | 0–2,640 | 20 |
| Beat | StBt | 238 | 36 | 0 | 30 or held |
| Loop | StLp | 50 | 18 | 0 | Unlimited |

## How the insert works

- `plugins/Lab.h` calls `InsertProc::routed` directly. This keeps the studio faders, monitor and master processing out of the signal path. It also keeps the original parameter floats when a host value would round them. A dry ring supplies the exact input at the reported delay after a 256-sample bypass fade.
- The control side parses state, prepares algorithms and publishes one of three slots. The render side takes the newest slot at a block boundary and reads atomic parameters. It keeps the previous slot until a replacement is ready. Beat rows leave through the same exchange. The processor feeds the shared tap and meter code.
- CLAP changes latency on activation. An active plug-in requests a restart and keeps the processor and delay history across a same-rate restart. The VST3 wrapper asks the host to read latency again. AU sends property changes at idle. A host may interrupt playback or defer compensation. Tail times are estimates. Loop, a held Beat freeze and a held Verb freeze request an unlimited tail.
- `plugins/bake.mjs` reads the registry, the shared board's library and its Loop palettes. The page uses `S88FxFace.face`, the app's pictures and help. Matrix menus map named choices to the engine's sparse codes. The wave clock settings have separate automation lanes. A new registry field appears on the next build. Record its ID with `node plugins/param-ids.mjs delay-lab verb-lab` for those products. Keep previous entries intact.
- The download page groups the Labs under Effects. Its license pages include the engine, wrapper, SDK and Fluent notices. The audio input entitlement belongs only to Stellate.app. Input starts off. The microphone request follows the choice of an input.

## Focused checks

From the repository root, with the project dependencies present, build the native targets without packaging.

```sh
cmake -S . -B build/labs -G Ninja -DCMAKE_BUILD_TYPE=Release -DS88_MAC_VSTS=ON \
  -DS88_PRODUCTS=fuzz-lab,filter-lab,limit-lab,freq-lab,delay-lab,verb-lab,mod-lab,pitch-lab,beat-lab,loop-lab
cmake --build build/labs --target plugins clap-check lab-check au-check vst-check editor-check suite-check
ctest --test-dir build/labs -R '^(clap_|insert_|plugin_editor|plugin_suite|plugin_au|plugin_vst|plugin_bundles|plugins_no_juce)' --output-on-failure
node plugins/lab-page-check.mjs build/labs/plugin_data
```

The CLAP test saves each preset, switches away and restores it. It compares both output channels byte for byte with a separate engine insert for 400 blocks of 257 frames. It changes tempo and jumps the playhead in 7/8. Each keyed Lab runs in stereo with Hears and in mono with Hears deactivated. Loop records and plays deck A in stereo. The test switches palettes during playback and compares the saved state before and after recording. Every preset also gets a mono bypass check and a stereo zero Mix check against delayed input.

For Verb and Beat, a program change in the first offline block and a preset loaded before live playback must both match an independently prepared insert, byte for byte, without an editor timer. The host test changes latency in Fuzz, Limit and Pitch. It compares wet audio with an uninterrupted insert and checks dry samples before and after reactivation. Beat switches Freeze on and off and checks tail notifications. A separate processor fixture moves all controls, reopens edited Beat rows in a fresh instance and checks a watched level tap on every Lab. The macOS allocator logger first checks itself with a known allocation and then counts activity on the render thread. It reported zero calls during the tested renders. The build opens the pages in a browser. The separate simulated document test draws an SVG, switches presets, simulates a drag and checks every automation value.

The ID test allows only the historical widening of Touch and Width on the six modelled instruments. The Lab additions leave every earlier entry intact.

## Checks in a music program

Try each format at several sample rates and block sizes. Route mono and stereo Hears, disconnect it, resize the editor, use help, write automation and reopen the project. Compare live and offline playback. Profile the render thread for allocations, locks and file access during these changes. The bundle checks inspect factories and resources. They do not exercise registration, device permissions or host compensation.

| Lab | What to listen for or inspect |
| --- | --- |
| Fuzz | Switch oversampling and feedback while sustaining a note. Check the first block after the change. |
| Filter | Sweep cutoff with the follower and a separate key. Watch the curve. |
| Limit | Toggle lookahead and check gain reduction and alignment with a parallel track. |
| Freq | Audition a band and close the editor while listening. Check that the full signal returns. |
| Delay | Seek across a repeat and change tempo at high feedback. Listen through the tail. |
| Verb | Change spaces while a chord decays. Freeze and release it during export. |
| Mod | Check phase at loop boundaries, especially in odd meters. |
| Pitch | Switch correction modes while singing. Check the pitch trace and parallel alignment. |
| Beat | Edit all lanes, seek, freeze, save and reopen. Check the arrangement and repeats. |
| Loop | Record and overdub all four decks. Change palette, undo, stop and resume. Open a fresh instance and check that the audio is gone. |
