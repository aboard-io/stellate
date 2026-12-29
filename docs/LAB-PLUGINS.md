# The ten Lab plug-ins

Put a Lab on a mono or stereo track. The output is stereo. To make a kick drum control a bass part, put Limit Lab on the bass and route the kick to **Hears**. Disconnect Hears to listen to the track itself. Loop Lab has only the main input.

The host supplies tempo, beat position and meter. With no host clock, the standalone effects run at 120 BPM. Choose an audio input and allow microphone access. Use headphones to keep the speakers out of the microphone.

**Loop recordings last only for the session.** Print the output before closing the project or changing sample rate. A palette changes the deck sounds while leaving recording, length, undo, restore, On and Mix alone. A project remembers the settings and Beat Lab's rows. The app's recording shelf and offline comparison are unavailable here. Verb's built-in rooms work without the shelf.

## What the builds contain

All ten use the native CLAP processor, VST3 and Audio Unit wrappers and standalone host in [Targets](TARGETS.md). Each has its own CLAP ID, VST3 class ID and Audio Unit subtype under `aufx` and `Stlt`. The five old effects keep their retired codes and parameter histories.

These are the arm64 Release builds for the ten Labs together. Sizes in KiB are the sums of file lengths inside each bundle, rounded to the nearest KiB. The control counts exclude host bypass. Delay is the range measured in samples across the factory bank at 48 kHz. Tail is the declared allowance in seconds.

| Lab | Code | Controls | Presets | Delay | Tail | CLAP | VST3 | AU | App |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Fuzz | StFz | 174 | 44 | 0–15 | 4 | 453 | 800 | 627 | 730 |
| Filter | StFl | 157 | 41 | 0 | 6 | 441 | 788 | 615 | 718 |
| Limit | StLm | 166 | 24 | 0–32 | 4 | 409 | 756 | 582 | 685 |
| Freq | StFq | 223 | 28 | 0 | 6 | 481 | 828 | 654 | 757 |
| Delay | StDl | 227 | 34 | 0 | 60 | 483 | 830 | 656 | 759 |
| Verb | StVb | 188 | 31 | 0 | 60 or held | 463 | 810 | 636 | 739 |
| Mod | StMd | 224 | 33 | 0 | 16 | 505 | 852 | 678 | 781 |
| Pitch | StPt | 231 | 21 | 0–2,640 | 20 | 459 | 806 | 632 | 735 |
| Beat | StBt | 238 | 36 | 0 | 30 or held | 488 | 835 | 661 | 764 |
| Loop | StLp | 50 | 18 | 0 | Unlimited | 325 | 672 | 498 | 601 |

The matching shared library is 11.43 MiB. Count it once in each format folder and the totals are 15.83 MiB for CLAP, 19.22 for VST3, 17.53 for AU and 18.53 for the apps. Together they use 71.11 MiB before installer compression. The build tree uses hard links, so one copy plus the bundles totals 36.81 MiB. A build that includes instruments can have a different library revision and size.

## How the insert works

- `plugins/Lab.h` calls `InsertProc::routed` directly. This keeps the studio faders, monitor and master processing out of the signal path. It also keeps the original parameter floats when a host value would round them. A dry ring supplies the exact input at the reported delay after a 256-sample bypass fade.
- The control side parses state, prepares algorithms and publishes one of three slots. The render side takes the newest slot at a block boundary and reads atomic parameters. It keeps the previous slot until a replacement is ready. Beat rows leave through the same exchange. The processor feeds the shared tap and meter code.
- CLAP changes latency on activation. An active plug-in requests a restart and keeps the processor and delay history across a same-rate restart. The VST3 wrapper asks the host to read latency again. AU sends property changes at idle. A host may interrupt playback or defer compensation. Tail times are estimates. Loop, a held Beat freeze and a held Verb freeze request an unlimited tail.
- `plugins/bake.mjs` reads the registry, the shared board's library and its Loop palettes. The page uses `S88FxFace.face`, the app's pictures and help. Matrix menus map named choices to the engine's sparse codes. The wave clock settings have separate automation lanes. A new registry field appears on the next build. Record its ID with `node plugins/param-ids.mjs delay-lab verb-lab` for those products. Keep previous entries intact.
- The installer groups the Labs under Effects. Its license pages include the engine, wrapper, SDK and Fluent notices. The audio input entitlement belongs only to effect apps.

## Focused checks

From the repository root, with the project dependencies present, build the native targets without packaging.

```sh
cmake -S . -B build/labs -G Ninja -DCMAKE_BUILD_TYPE=Release -DS88_MAC_VSTS=ON \
  -DS88_PRODUCTS=fuzz-lab,filter-lab,limit-lab,freq-lab,delay-lab,verb-lab,mod-lab,pitch-lab,beat-lab,loop-lab
cmake --build build/labs --target plugins clap-check lab-check
ctest --test-dir build/labs -R '^(clap_|insert_|plugin_bundles|plugins_no_juce)' --output-on-failure
node plugins/lab-page-check.mjs build/labs/plugin_data
```

The CLAP test saves each preset, switches away and restores it. It compares both output channels byte for byte with a separate engine insert for 400 blocks of 257 frames. It changes tempo and jumps the playhead in 7/8. Each keyed Lab runs in stereo with Hears and in mono with Hears deactivated. Loop records and plays deck A in stereo. The test switches palettes during playback and compares the saved state before and after recording. Every preset also gets a mono bypass check and a stereo zero Mix check against delayed input.

The host test changes latency in Fuzz, Limit and Pitch. It compares wet audio with an uninterrupted insert and checks dry samples before and after reactivation. Beat switches Freeze on and off and checks tail notifications. A separate processor fixture moves all controls, reopens edited Beat rows in a fresh instance and checks a watched level tap on every Lab. The macOS allocator logger first checks itself with a known allocation and then counts activity on the render thread. It reported zero calls during the tested renders. The page test uses a simulated document to mount each assembled face, draw an SVG, switch presets and follow every automation value. It cannot check layout or pointer behavior.

The historical ID test still finds the instrument range change documented in [the previous checks](JUCE-FREE-ROUND2.md). The Lab additions leave every earlier entry intact.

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
