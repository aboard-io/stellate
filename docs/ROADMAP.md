# Stellate 88 roadmap

## Done lately

- MIT licence for our code; legacy C64 plug-in, old Studio screens, and dead commands removed.
- One page (`ui/index.html`) with Song and the standalone zooming Map ([SURFACE.md](SURFACE.md), [ZUI-STELLATE.md](ZUI-STELLATE.md)).
- Make this an instrument: save any rack with eight knobs, MIDI CC, and automation ([RACKS.md](RACKS.md)).
- The Post Office: a delay run by two postal workers and a snail ([POST-OFFICE.md](POST-OFFICE.md)).
- Five little worlds join the Post Office. [Weather](WEATHER.md), [Ant Farm](ANT-FARM.md),
  [The Aquarium](AQUARIUM.md), [Bad Translator](BAD-TRANSLATOR.md) and [The Moth](MOTH.md).
- Two effects that work on a picture of the sound: [Third Copy](THIRD-COPY.md) and [Advance Notice](ADVANCE-NOTICE.md).
- Two sketches: [Handwriting](HANDWRITING.md), a blackboard that writes it again in time, and [Fork](FORK.md), which finds the
  scale that suits any sound.
- Genre Slider: move a song across eight musical layers with live comparison ([GENRE-SLIDER.md](GENRE-SLIDER.md)).
- Thirty-two tracks, eight sends, four VCA groups, parallel track rendering, and 1.36 s delay compensation.
- Twenty Mac plug-ins (VST3, AU, app) with packager, remover, rehearsal signing; Mac and iPhone builds compile again ([TARGETS.md](TARGETS.md)).
- Video editor with nine cutting commands, sixteen glitch effects, ten wipes, and GPU picture shaders ([GLITCH.md](GLITCH.md)).
- SPL v2 (pipes, lambdas, modules, CLI/LSP) and tests written in SPL ([SPL-V2.md](SPL-V2.md), [SPL-TESTS.md](SPL-TESTS.md)).
- A very long goodnight ([GOODNIGHT.md](GOODNIGHT.md)), Learn and Compose start, and Fluent localization across eleven locales ([LANGUAGES.md](LANGUAGES.md)).
- Bit-exact math across browser and native, faster microcode, vendored offline libraries, and rebuilt browser engine.

## Being built

- Putting a performance in tune: a live effect and an editor of sung notes ([the design](PITCH.md)). Being built.
- One look for every room: move framed studios, labs, racks, and lessons onto the page's controls ([HIG.md](HIG.md)).
- Every effect as a Eurorack module in the [Eurorack](EURORACK.md) drawer.

## Next

- Plug-in hosting in the Mac app: out-of-process VST3/AU worker, native offline export, and auto-freeze ([PLUGIN-HOSTING.md](PLUGIN-HOSTING.md); five questions open).
- Ableton Move, as instruments first: Controls face on one menu tree, baked Schwung instruments, then standalone ([CONTROLS.md](CONTROLS.md)).
- The iPhone and Mac apps: end-to-end hardware checks and the iOS AUv3 bundle ([TARGETS.md](TARGETS.md), [IPHONE.md](IPHONE.md)).
- Signing and notarizing the Mac plug-ins, plus `auval` and third-party DAW checks ([TARGETS.md](TARGETS.md)).

## Waits for a person

- Answer the five open plug-in hosting questions ([PLUGIN-HOSTING.md](PLUGIN-HOSTING.md)).
- Listen by ear: WILD ([WILD.md](WILD.md)), The Post Office, Genre Slider modal and jazz edges, cello timbre, six seed-flagged genres, and failing engine tests.
- Play [Stoats](STOATS.md) on a real phone: the finger, the drums against the stoats over Bluetooth, and whether the levels teach.
- Hardware, certificates, and licences: Apple Developer signing/notarization, real DAWs, Mac/iPhone runs, App Store licence choice, MIDI box, and Move.
- Uncoached first-time player tests and native-speaker translations for the ten non-English locales ([LANGUAGES.md](LANGUAGES.md)).

## Later

- Isolate each product in its own page and folder, moving `ui/os` into Song ([PRODUCTS.md](PRODUCTS.md)).
- Write the shared host contract and ship an installable `stellate` CLI ([TARGETS.md](TARGETS.md)).
- Cut song RAM by loading only used samples, tables, and singing state ([TARGETS.md](TARGETS.md), [ISSUES.md](ISSUES.md)).
- Port the plug-in suite to Windows and add CLAP if cheap ([TARGETS.md](TARGETS.md)).
- Close remaining old-Studio gaps: picture-script editing, NEURON orbits/cube/learn-thru, rewrite/grow commands, score click-to-add, saved transforms, patch macros ([MOVE.md](MOVE.md)).
- Finish cello transitions ([BOWED-STRINGS.md](BOWED-STRINGS.md)), piano key-100 repeatability, shared-body coupling, chip regressions, and a Loss engine test.
- Let a beat begin inside unmetered music, build the sounds that most genres ask for ([GENRES-SOUNDS.md](GENRES-SOUNDS.md)), and commission non-Western rooms ([GENRES.md](GENRES.md)).
- Add an East/West Coast sequencer, finish cube follow-ups ([CUBE.md](CUBE.md)), widen SPL panels, and port suitable native effects.
- Support two players in one studio and finish the icon and playing-size review.
- Train sound cards on real audio corpora beyond synthetic targets.

[Principles](VISION.md) · [Engineering map](ARCHITECTURE.md) · [Open checks](ISSUES.md)
