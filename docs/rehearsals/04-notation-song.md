# Task 04: Writing a Song in Notation (Multi-Voice, Rests, Ties, Endings)

- **Stage (`tools/compose/stages.json`)**: `notation-song`
- **Rehearsal Harness**: [`tools/compose/rehearse-notation-song.mjs`](../../tools/compose/rehearse-notation-song.mjs)
- **Related Docs**: [`ui/docs/score.md`](../../ui/docs/score.md)

## Task Prompt

> Start a 3/4 piece in G via `score.begin`, compose a 2-voice notation phrase with chords, an explicit voice-2 rest, ties, slurs, dynamics, and inserted bar, then change your mind twice (key to D major, revise voice 2 + variation). Held: 4/4 repeat + 1st/2nd volta endings with direct `notation.note.put` markings.

## Round 0 (Before) vs Round 1 (After)

Columns show `steps / refused / silent / unsaid / motions (travel)`.

| Scope | Task | Player | Round 0 (Before) | Round 1 (After) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| MAIN | `notation-multi-voice-song` | `engraver` | 14 / 0 / 0 / 13 / 2 (102px) | 14 / 0 / 0 / 13 / 2 (102px) | done |
| MAIN | `notation-multi-voice-song` | `copyist` | 12 / 1 / 0 / 11 / 0 (0px) | 12 / 1 / 0 / 11 / 0 (0px) | done |
| HELD | `notation-repeat-ending` | `engraver` | 7 / 3 / 0 / 6 / 0 (0px) | 7 / 0 / 0 / 6 / 0 (0px) | done |
| HELD | `notation-repeat-ending` | `copyist` | 7 / 3 / 0 / 6 / 0 (0px) | 7 / 0 / 0 / 6 / 0 (0px) | done |

**Aggregate across 4 takes**: Steps 40 -> 40, Refused 7 -> 1, Silent 0 -> 0, Unsaid 36 -> 36, Total Motions 2.

## Transcript Findings & Improvements Applied

### Observations, Wishes & Faults
- Round 0 held job (`notation-repeat-ending`) exposed a concrete command-schema friction hotspot: **3 refusals** (`refused: 3`) because `notation.note.put` rejected `dy`, `slur`, and `art` arguments, forcing composers into a 2-step `notation.note.put` + `notation.note.edit` workflow.
- `notation.note.edit` lacked `.needs`, and `ui/docs/score.md` did not list multi-voice rest flags (`rest=true vc=2`) or direct markings on `notation.note.put`.

### Code & Documentation Fixes
- Extended `notation.note.put` in `ui/os/app/notation.js` to accept `tie`, `slur`, `art`, `orn`, `dy`, `wedge`, and `w` directly in one call, plus `.next` on `notation.note.put`, `.needs` on `notation.note.edit`, and `C.hints('notation', ...)`.
- Updated `ui/docs/score.md` with direct markings and multi-voice rest arguments (`rest=true vc=2`).
- Result: held job `notation-repeat-ending` refusals dropped **3 -> 0** for both `engraver` and `copyist`.

## Step-by-Step Round 1 Command Transcript

### [MAIN] `notation-multi-voice-song` — player `engraver`

- **Summary**: done — 14 steps, 0 refused, 0 silent, 13 unsaid
- **Hand Friction**: motions=2, travel=102px, scrolls=0, between=1, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `score.begin` | `{"meter":"3/4","key":"G","bpm":96,"bars":4,"sound":"Grand piano, model"}` | ok (NEW PIECE: 4 bars of 3/4 in G major, for two han) | `score.under`, `score.write`, `chalk.new` |
| 2 | `notation.note.put` | `{"t":0,"bar":0,"step":0,"n":67,"l":4,"vc":1}` | ok | `notation.vary`, `notation.attr.set`, `notation.repeat.set` [unsaid] |
| 3 | `notation.note.edit` | `{"t":0,"bar":0,"i":0,"dy":"mp","slur":"start"}` | ok | `notation.vary`, `notation.repeat.set`, `chalk.change` [unsaid] |
| 4 | `notation.note.put` | `{"t":0,"bar":0,"step":4,"n":71,"l":4,"vc":1}` | ok | `notation.vary`, `notation.attr.set`, `notation.repeat.set` [unsaid] |
| 5 | `notation.note.put` | `{"t":0,"bar":0,"step":8,"n":74,"l":4,"vc":1}` | ok | `notation.vary`, `notation.attr.set`, `notation.repeat.set` [unsaid] |
| 6 | `notation.note.edit` | `{"t":0,"bar":0,"i":2,"tie":"start","slur":"stop"}` | ok | `notation.vary`, `notation.repeat.set`, `chalk.change` [unsaid] |
| 7 | `notation.note.put` | `{"t":0,"bar":0,"step":0,"rest":true,"l":4,"vc":2}` | ok | `notation.vary`, `notation.attr.set`, `notation.repeat.set` [unsaid] |
| 8 | `notation.note.put` | `{"t":0,"bar":0,"step":4,"vc":2,"notes":[{"n":62,"l":8},{"n":67,"l":8}]}` | ok | `notation.vary`, `notation.attr.set`, `notation.repeat.set` [unsaid] |
| 9 | `notation.note.put` | `{"t":0,"bar":1,"step":4,"n":72,"l":8,"vc":1}` | ok | `notation.vary`, `notation.attr.set`, `notation.vary` [unsaid] |
| 10 | `notation.bar.insert` | `{"at":2,"count":1}` | ok | `notation.vary`, `notation.repeat.set`, `chalk.change` [unsaid] |
| 11 | `notation.vary` | `{"kind":"sequence","steps":1,"fromBar":0,"toBar":1,"mode":"after"}` | ok | `notation.vary`, `notation.repeat.set`, `chalk.change` [unsaid] |
| 12 | `notation.attr.set` | `{"t":0,"fifths":2,"minor":false}` | ok | `notation.vary`, `notation.repeat.set`, `chalk.change` [unsaid] |
| 13 | `notation.select` | `{"tracks":[0],"fromBar":0,"toBar":0}` | ok | `notation.vary`, `notation.repeat.set`, `chalk.change` [unsaid] |
| 14 | `notation.note.edit` | `{"t":0,"bar":0,"i":0,"dn":2,"art":"tenuto"}` | ok | `notation.vary`, `notation.repeat.set`, `chalk.change` [unsaid] |

### [MAIN] `notation-multi-voice-song` — player `copyist`

- **Summary**: done — 12 steps, 1 refused, 0 silent, 11 unsaid
- **Hand Friction**: motions=0, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `notation.note.put` | `{"t":0,"bar":0,"step":0,"n":200,"l":4}` | REFUSED: Choose a non-audio track and valid pitch/bar position | `score.begin`, `library.use`, `chalk.new` |
| 2 | `score.begin` | `{"meter":"3/4","key":"G","bpm":96,"bars":4,"sound":"Grand piano, model"}` | ok (NEW PIECE: 4 bars of 3/4 in G major, for two han) | `score.under`, `score.write`, `chalk.new` [unsaid] |
| 3 | `notation.note.put` | `{"t":0,"bar":0,"step":0,"n":67,"l":4,"vc":1}` | ok | `notation.vary`, `notation.attr.set`, `notation.repeat.set` [unsaid] |
| 4 | `notation.note.put` | `{"t":0,"bar":0,"step":4,"n":69,"l":4,"vc":1}` | ok | `notation.vary`, `notation.attr.set`, `notation.repeat.set` [unsaid] |
| 5 | `notation.note.put` | `{"t":0,"bar":0,"step":8,"n":71,"l":4,"vc":1}` | ok | `notation.vary`, `notation.attr.set`, `notation.repeat.set` [unsaid] |
| 6 | `notation.note.edit` | `{"t":0,"bar":0,"i":2,"tie":"start"}` | ok | `notation.vary`, `notation.repeat.set`, `chalk.change` [unsaid] |
| 7 | `notation.note.put` | `{"t":0,"bar":0,"step":0,"rest":true,"l":4,"vc":2}` | ok | `notation.vary`, `notation.attr.set`, `notation.repeat.set` [unsaid] |
| 8 | `notation.note.put` | `{"t":0,"bar":0,"step":4,"n":62,"l":8,"vc":2}` | ok | `notation.vary`, `notation.attr.set`, `notation.repeat.set` [unsaid] |
| 9 | `notation.note.put` | `{"t":0,"bar":1,"step":4,"n":74,"l":8,"vc":1}` | ok | `notation.vary`, `notation.attr.set`, `notation.vary` [unsaid] |
| 10 | `notation.attr.set` | `{"t":0,"fifths":2,"minor":false}` | ok | `notation.vary`, `notation.repeat.set`, `chalk.change` [unsaid] |
| 11 | `notation.vary` | `{"t":0,"kind":"sequence","steps":1,"fromBar":0,"toBar":1,"mode":"after"}` | ok | `notation.vary`, `notation.repeat.set`, `chalk.change` [unsaid] |
| 12 | `notation.note.edit` | `{"t":0,"bar":0,"i":0,"dy":"mf"}` | ok | `notation.vary`, `notation.repeat.set`, `chalk.change` [unsaid] |

### [HELD] `notation-repeat-ending` — player `engraver`

- **Summary**: done — 7 steps, 0 refused, 0 silent, 6 unsaid
- **Hand Friction**: motions=0, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `score.begin` | `{"meter":"4/4","key":"C","bpm":108,"bars":4,"sound":"Grand piano, model"}` | ok (NEW PIECE: 4 bars of 4/4 in C major, for two han) | `score.under`, `score.write`, `chalk.new` |
| 2 | `notation.note.put` | `{"t":0,"bar":0,"step":0,"n":64,"l":4,"dy":"mp","slur":"start"}` | ok | `notation.vary`, `notation.attr.set`, `notation.repeat.set` [unsaid] |
| 3 | `notation.note.put` | `{"t":0,"bar":0,"step":4,"n":67,"l":4}` | ok | `notation.vary`, `notation.attr.set`, `notation.repeat.set` [unsaid] |
| 4 | `notation.note.put` | `{"t":0,"bar":0,"step":8,"n":72,"l":8,"slur":"stop"}` | ok | `notation.vary`, `notation.attr.set`, `notation.repeat.set` [unsaid] |
| 5 | `notation.note.put` | `{"t":0,"bar":1,"step":0,"n":71,"l":8,"art":"tenuto"}` | ok | `notation.vary`, `notation.attr.set`, `notation.vary` [unsaid] |
| 6 | `notation.note.put` | `{"t":0,"bar":1,"step":8,"n":67,"l":8}` | ok | `notation.vary`, `notation.attr.set`, `notation.vary` [unsaid] |
| 7 | `notation.vary` | `{"t":0,"kind":"transpose","semitones":2,"fromBar":0,"toBar":1,"mode":"ending"}` | ok | `notation.vary`, `notation.repeat.set`, `chalk.change` [unsaid] |

### [HELD] `notation-repeat-ending` — player `copyist`

- **Summary**: done — 7 steps, 0 refused, 0 silent, 6 unsaid
- **Hand Friction**: motions=0, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `score.begin` | `{"meter":"4/4","key":"C","bpm":108,"bars":4,"sound":"Grand piano, model"}` | ok (NEW PIECE: 4 bars of 4/4 in C major, for two han) | `score.under`, `score.write`, `chalk.new` |
| 2 | `notation.note.put` | `{"t":0,"bar":0,"step":0,"n":64,"l":4,"dy":"mp","slur":"start"}` | ok | `notation.vary`, `notation.attr.set`, `notation.repeat.set` [unsaid] |
| 3 | `notation.note.put` | `{"t":0,"bar":0,"step":4,"n":67,"l":4}` | ok | `notation.vary`, `notation.attr.set`, `notation.repeat.set` [unsaid] |
| 4 | `notation.note.put` | `{"t":0,"bar":0,"step":8,"n":72,"l":8,"slur":"stop"}` | ok | `notation.vary`, `notation.attr.set`, `notation.repeat.set` [unsaid] |
| 5 | `notation.note.put` | `{"t":0,"bar":1,"step":0,"n":71,"l":8,"art":"tenuto"}` | ok | `notation.vary`, `notation.attr.set`, `notation.vary` [unsaid] |
| 6 | `notation.note.put` | `{"t":0,"bar":1,"step":8,"n":67,"l":8}` | ok | `notation.vary`, `notation.attr.set`, `notation.vary` [unsaid] |
| 7 | `notation.vary` | `{"t":0,"kind":"transpose","semitones":2,"fromBar":0,"toBar":1,"mode":"ending"}` | ok | `notation.vary`, `notation.repeat.set`, `chalk.change` [unsaid] |

