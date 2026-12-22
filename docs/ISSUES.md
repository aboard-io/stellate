# Open checks

What is known to be wrong, and what has not been checked. To close one, show it happening, mend it, and leave a test that passes.

## Seen in this version

Found on 22 December 2026 while the guides were rewritten.

| Where | What happens |
| --- | --- |
| [piano-model.test.mjs](../tests/piano-model.test.mjs) | Fails since 19 December, when Grand 3 became the grand that plays: loud and soft at key 33 are 19.5 dB apart, and the test expects the older grand's 27.4, within 6 |
| [articulation.test.mjs](../tests/articulation.test.mjs) | Fails for the contrabassoon at note 49 |
| A note's timing offset | A song may hold up to 100 either way ([schema.js](../ui/os/doc/schema.js)); the engine stops at 50 |
| Memory for singing | A sound that sings takes about 12 MB, kept until the engine closes, for each track it has sung on ([Engine.cpp](../src/stellate88/Engine.cpp), `setSnapshot`). Many singing songs opened in one session add up |
| A chord's own voicing | A song may hold eight notes; the engine keeps six |
| [package.json](../package.json) | It says the license is GPL 3 or later. [LICENSE](../LICENSE) is MIT |

A lesson's place, its undo and the edits since the last save are kept only while the page is open. [Study recovery](#study-recovery) says what survives.

## Check before a release

- Sound comes back after the audio stops, with inserts being changed again and again.
- In the plugin: MIDI out, delay compensation and FM.
- Loudness, with SCHOLA and the patch check.
- The mix desk's destinations.
- FM envelopes and pitch against recordings. Say it is an approximation where there is none.
- Placing a photo with no screen, and writing a long piece with the composer.

Older lists, some of it mended since: [gaps](archive/2026-12-12/GAPS.md), [walkthrough](archive/2026-12-12/PLAN-2026-12-12.md), [chip plan](archive/2026-12-12/PLAN-MICROCODE-SPL.md), [engine review](archive/2026-12-12/ENGINE-REVIEW.md). Look at the code before opening one again.

## Study recovery

Tried by hand on a Mac before December 2026, and not repeated since. A study started without saving can be undone only until the page closes.

- **In Chromium.** RIVER at 137 BPM, a study started with **Save & Start**, then the page crashed. RIVER opened from Files at 137.
- **In the native app.** The same with `lesson three save` and the program stopped. RIVER opened at 137, and a second copy became RIVER 2. [A test](../tests/native/study.s88) checks that two saves at once leave the first file readable.
- **In the plugin**, AU and VST3, in a test host. The tempo, a note and its timing came back from the host's project in a new process. Hosts on sale were not tried.
