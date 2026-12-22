# Open checks

What is known to be wrong, and what has not been checked. To close one, show it happening, mend it, and leave a test that passes.

## Seen in this version

Found on 22 December 2026 while the guides were rewritten.

| Where | What happens |
| --- | --- |
| The full machine's console and `tools/spl.js` | `help tempo`, and `node tools/spl.js --commands --json`, stop with a script error. [looper.js](../ui/os/app/looper.js) line 281 makes a label from `a.key`, and there is no key when the commands are only being listed |
| Every page load in the Studio | One request fails: `/api/local-samples/cds` is asked for and a file server has no such thing |
| [studio-walk.mjs](../tests/browser/studio-walk.mjs) line 9 | It starts at `#/library/...`. The addresses are now `#/modules/...`, so those starts open the timeline |
| [articulation.test.mjs](../tests/articulation.test.mjs) | Fails for the contrabassoon at note 49 |
| The Dub Cartridge room | The song form names every section SEC, and the dot in DUB ORB sits off its ring |
| Genres | 27 plan one insert fewer than they did when [the table](GENRE-EFFECTS.tsv) was last made. The table is now up to date. Whether the change was meant is not known |
| Phone studios at 390 pixels wide | A line of text runs off the right edge in Loss (choosing a source) and in Tape (under GENERATION LOSS) |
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
