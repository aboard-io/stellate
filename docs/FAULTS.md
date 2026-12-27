# Faults

When something breaks, the console has one block that says where. It is the same in Safari, Chrome and Firefox, in the source and in the built version:

    STELLATE  fault in Stoats (room lab:stoats)
    TypeError: undefined is not an object (evaluating 'data.len')
    at draw, ui/stoats-stage.js:143:58
    from draw, ui/stoats.js:233:11; tick, ui/stoats.js:241:120
    while: transport.play, 2.1 s before; playing    address #lab:stoats/in    build 109 a1b2c3d    Safari 27

| Line | |
| --- | --- |
| 1 | The part, by the name a person knows; the worker or the worklet; the room that is open |
| 2 | What was wrong. `(in a promise)` when nobody waited for it |
| `in the command` | The command that broke, with the names of its arguments and none of their values |
| `at`, `from` | Function, file, line and column in `ui/`, and what called it |
| `did not load` | Files that were refused in the 10 seconds before |
| `while` | The last three commands, how long before, and whether the song was playing. The address after the `#`. The engine's `?v=` and the commit (`+`: with changes not committed), or `not built` |

The same fault again is not printed. It is counted, and the count is said after 5 seconds, then after 10, 20 and so on: `STELLATE  again, 240 times: …`. After 60 kinds of fault the rest are only counted.

`faults.copy` and `faults.list` give the last ten as text, and a comment takes them with it. They stay in the tab when the page is loaded again. Nothing is sent by itself.

## Audio glitches

The browser keeps the last 200 reports in `S88Glitches.list`. Use `glitches.copy` or
`S88Glitches.text()` for a table. Each second with trouble has a count and the worst
example per kind. Age is in ms from page start. The other times since an action
are seconds. A star means scrolling. Stall estimates page delay from status
delivery, so it can include time waiting for the worklet. Average and peak are
block times for the reporting interval.

- **gap** estimates missed sound from a sustained rise above 3 ms in the least
  clock delay over two quarters of a second. A changed output buffer can look
  like a gap. A device click after the browser finished rendering can be invisible.
- **dry** counts blocks that were not ready where the page makes the sound ahead
  (Safari, `docs/SOUND-BUFFER.md`). Its amount is the ms of sound missed. A slow
  block there is one that took longer than all that was ready.
- **slow** counts late blocks, with the longest run, peak time and the call just
  before that peak. A 1 ms clock can round a close call up.
- **silence** counts runs of zero or invalid blocks between loud blocks during
  play. An intentional rest or mute can qualify.
- **jump** looks for an isolated step of at least 0.2 full scale, twelve times
  the surrounding second differences. A lone hard edit or drum over a quiet
  tone can qualify. A busy mix or repeating edges can hide a real click.

A comment includes the table. Only a server that keeps comments also gets new
reports automatically, at most once in ten seconds, without song data. Run
`node tools/feedback/glitches.mjs` to group `glitches.jsonl` and the last 5 MB
file beside it. Run `node tests/glitches.test.mjs` to check the detector and log.

## In the code

`ui/faults.js` is the first script of every page, room, worker and worklet. It does nothing until there is a fault.

    S88Faults.error('the page did not start', e)    // something did not work
    S88Faults.warn('a picture was left out', e)     // it goes on without something
    S88Faults.run(draw, bar)                        // one part of what is drawn each frame: the others go on

- Use these and not `console.error`. A file that node loads as well writes `(root.S88Faults || console).warn(…)`.
- The words say what did not work, for a person. The part, the file and the line are found from the error, so do not write them. With no words, pass `''`.
- A loop that draws asks for its next frame first, so that a fault in one frame does not stop it.
- A worker begins with `try { importScripts('faults.js'); } catch {}`. What it catches and answers as `{ error }` it also gives to `S88Faults.error`, because only there is the place known.
- A command that lets go of a `TypeError`, a `ReferenceError` or a `RangeError` is told, and the person reads a line that says whether the song changed. An `Error` with words of our own is a refusal: who ran the command says it.
- Never put a part of the song in the words. `clean()` takes out names in the open song, quoted text, addresses, paths and keys, but it is the last guard and not the first.

`ui/faults.json` says which part each file is. `shared` has the files that many parts use: for those, the part that called them is named. `tests/faults.test.mjs` says when a new file has none.

## In the built version

The build joins the scripts and leaves each line as it is (`tools/targets/web-bundle.mjs`). It adds `lines` to `faults.json`: where in a joined file each file of `ui/` begins. The reporter reads it when the first fault happens. Beside each joined file there is a source map as well, for the browser's own tools.

## Tests

    node --test tests/faults.test.mjs                                # the text, what is left out, the parts
    S88_ENGINE_DIR=build/heap node tests/browser/faults.mjs          # a fault in each place, source and built, two browsers

In a browser that a test drives, the browser's own notice of an error is left as it is, since the tests count those. For a person it is held back, so an error is not printed twice.
