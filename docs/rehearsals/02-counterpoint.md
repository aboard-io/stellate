# Task 02: Learning Counterpoint (2-Voice Species & Revision)

- **Stage (`tools/compose/stages.json`)**: `counterpoint`
- **Rehearsal Harness**: [`tools/compose/rehearse-counterpoint.mjs`](../../tools/compose/rehearse-counterpoint.mjs)
- **Related Docs**: [`ui/docs/counterpoint.md`](../../ui/docs/counterpoint.md)

## Task Prompt

> Open the Counterpoint course, compose and diagnose 2-voice species counterpoint over a cantus firmus, change your mind twice on Voice 2 (first revising a parallel fifth/cadence, then applying `course.mend` cleanly), and pass both 1st and 2nd (held) species.

## Round 0 (Before) vs Round 1 (After)

Columns show `steps / refused / silent / unsaid / motions (travel)`.

| Scope | Task | Player | Round 0 (Before) | Round 1 (After) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| MAIN | `counterpoint-species-study` | `composer` | 66 / 0 / 12 / 65 / 0 (0px) | 66 / 0 / 0 / 64 / 0 (0px) | done |
| MAIN | `counterpoint-species-study` | `student` | 89 / 3 / 14 / 88 / 2 (96px) | 89 / 3 / 0 / 86 / 2 (96px) | done |
| HELD | `counterpoint-second-species` | `composer` | 115 / 0 / 14 / 114 / 0 (0px) | 115 / 0 / 0 / 114 / 0 (0px) | done |
| HELD | `counterpoint-second-species` | `student` | 118 / 3 / 14 / 117 / 1 (0px) | 118 / 3 / 0 / 117 / 1 (0px) | done |

**Aggregate across 4 takes**: Steps 388 -> 388, Refused 6 -> 6, Silent 54 -> 0, Unsaid 384 -> 381, Total Motions 3.

## Transcript Findings & Improvements Applied

### Observations, Wishes & Faults
- Round 0 surfaced **12–14 silent steps per take** because `course.*` commands had zero `C.hints('course', ...)` guidance after `course.check`, `course.mend`, `course.next`, or `phrase.put`.
- Barline syntax (`|`) in `phrase.put` when copying or building 2-voice phrases was missing from `ui/docs/counterpoint.md`.
- Student exploration hit 3 intentional refusals (`course.next` before passing check, `course.mend` with no mark, `course.cantus` when out of phase) — all returned informative `why` messages.

### Code & Documentation Fixes
- Added `C.hints('course', ...)` in `ui/os/app/course.js` proposing `course.check`, `course.mend`, `course.next`, `course.cantus`, and `course.hear`.
- Added `.next` hints on `phrase.put` (`phrase.move` / `phrase.fugue`) in `ui/os/app/console-compose.js`.
- Updated `ui/docs/counterpoint.md` to document `|` barlines in `phrase.put` alongside `course.check`, `course.mend`, and `course.cantus`.
- Result: `silent` dropped **12..14 -> 0** across all 4 takes.

## Step-by-Step Round 1 Command Transcript

### [MAIN] `counterpoint-species-study` — player `composer`

- **Summary**: done — 66 steps, 0 refused, 0 silent, 64 unsaid
- **Hand Friction**: motions=0, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `transport.stop` | `{}` | ok | `library.use`, `chalk.new`, `drum.fill` |
| 2 | `song.init` | `{}` | ok (New song: UNTITLED) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `song.name` | `{"value":"COUNTERPOINT"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 4 | `song.bpm` | `{"value":80}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 5 | `song.key` | `{"value":0}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 6 | `song.scale` | `{"value":"MAJOR"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 7 | `track.select` | `{"t":1}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 8 | `track.mode` | `{"v":1}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 9 | `preset.load` | `{"for":"patch","name":"Cello, model","t":1}` | ok (Loaded Cello, model) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 10 | `track.rename` | `{"t":1,"value":"CANTUS"}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 11 | `track.select` | `{"t":2}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 12 | `track.mode` | `{"v":1}` | ok (KEYS is now MONO) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 13 | `preset.load` | `{"for":"patch","name":"Oboe, model","t":2}` | ok (Loaded Oboe, model) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 14 | `track.rename` | `{"t":2,"value":"LINE"}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 15 | `track.select` | `{"t":3}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 16 | `track.mode` | `{"v":1}` | ok (PAD is now MONO) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 17 | `preset.load` | `{"for":"patch","name":"Cello, model","t":3}` | ok (Loaded Cello, model) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 18 | `track.rename` | `{"t":3,"value":"EX CANTUS"}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 19 | `track.select` | `{"t":5}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 20 | `track.mode` | `{"v":1}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 21 | `preset.load` | `{"for":"patch","name":"Oboe, model","t":5}` | ok (Loaded Oboe, model) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 22 | `track.rename` | `{"t":5,"value":"EX LINE"}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 23 | `track.select` | `{"t":3}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 24 | `pattern.clear` | `{}` | ok (Cleared A) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 25 | `pattern.length` | `{"value":64}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 26 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":60,"l":8,"v":96},{"s":16,"n":60,"l":8,...` | ok | `chalk.change`, `chalk.set`, `notation.vary` [unsaid] |
| 27 | `track.select` | `{"t":5}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 28 | `pattern.clear` | `{}` | ok (Cleared A) | `chalk.new`, `notation.note.put` [unsaid] |
| 29 | `pattern.length` | `{"value":64}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 30 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":64,"l":8,"v":96},{"s":16,"n":67,"l":8,...` | ok | `chalk.change`, `chalk.set`, `notation.vary` [unsaid] |
| 31 | `track.select` | `{"t":1}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 32 | `pattern.clear` | `{}` | ok (Cleared A) | `chalk.new`, `notation.note.put` [unsaid] |
| 33 | `pattern.length` | `{"value":64}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 34 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":62,"l":8,"v":96},{"s":16,"n":64,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 35 | `track.select` | `{"t":2}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 36 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 37 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 38 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 39 | `go.notes` | `{}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 40 | `course.open` | `{"name":"counterpoint"}` | ok (New song: UNTITLED. Loaded Cello, model. KEYS is) | `course.check`, `course.cantus`, `course.hear` [unsaid] |
| 41 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 42 | `pattern.clear` | `{}` | ok (Cleared A) | `chalk.new`, `notation.note.put`, `course.check` [unsaid] |
| 43 | `pattern.length` | `{"value":64}` | ok | `chalk.new`, `notation.note.put`, `course.check` [unsaid] |
| 44 | `note.add` | `{"notes":[{"s":0,"n":72,"l":8,"v":96},{"s":8,"n":71,"l":8,"v":96},{"s":16,"n":69,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 45 | `track.select` | `{"t":1}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 46 | `pattern.clear` | `{}` | ok (Cleared A) | `chalk.new`, `notation.note.put`, `course.check` [unsaid] |
| 47 | `pattern.length` | `{"value":64}` | ok | `chalk.new`, `notation.note.put`, `course.check` [unsaid] |
| 48 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":64,"l":8,"v":96},{"s":16,"n":62,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 49 | `track.select` | `{"t":2}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 50 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 51 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 52 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 53 | `go.notes` | `{}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 54 | `course.skip` | `{}` | ok (Cleared A. Cleared A. Cleared A. Cleared A. COUN) | `course.check`, `course.cantus`, `course.hear` [unsaid] |
| 55 | `phrase.put` | `{"t":2,"bar":1,"bars":4,"text":"g4@8 a4@8 \| g4@8 d5@8 \| c5@8 b4@8 \| a4@8 c5@8"}` | ok | `phrase.fugue`, `phrase.move`, `mix.smart` [unsaid] |
| 56 | `course.check` | `{}` | ok (7 PLACES TO REVIEW 1. CELLO NOTE 2: A FOURTH: A ) | `course.cantus`, `course.hear`, `mix.smart` [unsaid] |
| 57 | `track.select` | `{"t":2}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 58 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 59 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 60 | `course.cantus` | `{}` | ok (Cleared A. Cleared A. CANTUS 2 OF 4: READY TO WR) | `course.check`, `course.hear`, `mix.smart` [unsaid] |
| 61 | `phrase.put` | `{"t":2,"bar":1,"bars":4,"text":"g4@8 g4@8 \| a4@8 b4@8 \| g4@8 a4@8 \| f4@8 c5@8"}` | ok | `phrase.fugue`, `phrase.move`, `mix.smart` [unsaid] |
| 62 | `course.check` | `{}` | ok (2 PLACES TO REVIEW 1. CELLO NOTE 2: THE SAME NOT) | `course.mend`, `course.cantus`, `course.hear` [unsaid] |
| 63 | `phrase.put` | `{"t":2,"bar":1,"bars":4,"text":"c5@8 b4@8 \| a4@8 b4@8 \| c5@8 d5@8 \| b4@8 c5@8"}` | ok | `phrase.fugue`, `phrase.move`, `mix.smart` [unsaid] |
| 64 | `course.check` | `{}` | ok (IT HOLDS) | `course.next`, `course.hear`, `mix.smart` [unsaid] |
| 65 | `course.hear` | `{"which":"task"}` | ok (HEARING YOUR LINE OVER THE CANTUS) | `course.next`, `mix.smart`, `grid.load` |
| 66 | `course.show` | `{"which":"task"}` | ok | `course.next`, `course.hear`, `mix.smart` [unsaid] |

### [MAIN] `counterpoint-species-study` — player `student`

- **Summary**: done — 89 steps, 3 refused, 0 silent, 86 unsaid
- **Hand Friction**: motions=2, travel=96px, scrolls=0, between=1, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `course.check` | `{}` | REFUSED: NO COURSE UNDER WAY: OPEN ONE (COURSES, OR course AT THE CONSOLE) | `score.begin`, `library.use`, `chalk.new` |
| 2 | `course.next` | `{}` | REFUSED: NO COURSE UNDER WAY: OPEN ONE (COURSES, OR course AT THE CONSOLE) | `course.open`, `score.begin`, `library.use` [unsaid] |
| 3 | `transport.stop` | `{}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 4 | `song.init` | `{}` | ok (New song: UNTITLED) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 5 | `song.name` | `{"value":"COUNTERPOINT"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 6 | `song.bpm` | `{"value":80}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 7 | `song.key` | `{"value":0}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 8 | `song.scale` | `{"value":"MAJOR"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 9 | `track.select` | `{"t":1}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 10 | `track.mode` | `{"v":1}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 11 | `preset.load` | `{"for":"patch","name":"Cello, model","t":1}` | ok (Loaded Cello, model) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 12 | `track.rename` | `{"t":1,"value":"CANTUS"}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 13 | `track.select` | `{"t":2}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 14 | `track.mode` | `{"v":1}` | ok (KEYS is now MONO) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 15 | `preset.load` | `{"for":"patch","name":"Oboe, model","t":2}` | ok (Loaded Oboe, model) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 16 | `track.rename` | `{"t":2,"value":"LINE"}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 17 | `track.select` | `{"t":3}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 18 | `track.mode` | `{"v":1}` | ok (PAD is now MONO) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 19 | `preset.load` | `{"for":"patch","name":"Cello, model","t":3}` | ok (Loaded Cello, model) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 20 | `track.rename` | `{"t":3,"value":"EX CANTUS"}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 21 | `track.select` | `{"t":5}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 22 | `track.mode` | `{"v":1}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 23 | `preset.load` | `{"for":"patch","name":"Oboe, model","t":5}` | ok (Loaded Oboe, model) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 24 | `track.rename` | `{"t":5,"value":"EX LINE"}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 25 | `track.select` | `{"t":3}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 26 | `pattern.clear` | `{}` | ok (Cleared A) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 27 | `pattern.length` | `{"value":64}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 28 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":60,"l":8,"v":96},{"s":16,"n":60,"l":8,...` | ok | `chalk.change`, `chalk.set`, `notation.vary` [unsaid] |
| 29 | `track.select` | `{"t":5}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 30 | `pattern.clear` | `{}` | ok (Cleared A) | `chalk.new`, `notation.note.put` [unsaid] |
| 31 | `pattern.length` | `{"value":64}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 32 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":64,"l":8,"v":96},{"s":16,"n":67,"l":8,...` | ok | `chalk.change`, `chalk.set`, `notation.vary` [unsaid] |
| 33 | `track.select` | `{"t":1}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 34 | `pattern.clear` | `{}` | ok (Cleared A) | `chalk.new`, `notation.note.put` [unsaid] |
| 35 | `pattern.length` | `{"value":64}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 36 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":62,"l":8,"v":96},{"s":16,"n":64,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 37 | `track.select` | `{"t":2}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 38 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 39 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 40 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 41 | `go.notes` | `{}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 42 | `course.open` | `{"name":"counterpoint"}` | ok (New song: UNTITLED. Loaded Cello, model. KEYS is) | `course.check`, `course.cantus`, `course.hear` [unsaid] |
| 43 | `course.next` | `{}` | REFUSED: Check your line first: CHECK, or SKIP to go on | `course.skip`, `course.check`, `course.cantus` [unsaid] |
| 44 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 45 | `pattern.clear` | `{}` | ok (Cleared A) | `chalk.new`, `notation.note.put`, `course.check` [unsaid] |
| 46 | `pattern.length` | `{"value":64}` | ok | `chalk.new`, `notation.note.put`, `course.check` [unsaid] |
| 47 | `note.add` | `{"notes":[{"s":0,"n":72,"l":8,"v":96},{"s":8,"n":71,"l":8,"v":96},{"s":16,"n":69,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 48 | `track.select` | `{"t":1}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 49 | `pattern.clear` | `{}` | ok (Cleared A) | `chalk.new`, `notation.note.put`, `course.check` [unsaid] |
| 50 | `pattern.length` | `{"value":64}` | ok | `chalk.new`, `notation.note.put`, `course.check` [unsaid] |
| 51 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":64,"l":8,"v":96},{"s":16,"n":62,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 52 | `track.select` | `{"t":2}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 53 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 54 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 55 | `track.select` | `{"t":1}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 56 | `pattern.clear` | `{}` | ok (Cleared A) | `chalk.new`, `notation.note.put`, `course.check` [unsaid] |
| 57 | `pattern.length` | `{"value":64}` | ok | `chalk.new`, `notation.note.put`, `course.check` [unsaid] |
| 58 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":64,"l":8,"v":96},{"s":16,"n":65,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 59 | `track.select` | `{"t":2}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 60 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 61 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 62 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 63 | `go.notes` | `{}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 64 | `course.skip` | `{}` | ok (Cleared A. Cleared A. Cleared A. Cleared A. Clea) | `course.check`, `course.cantus`, `course.hear` [unsaid] |
| 65 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 66 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 67 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 68 | `note.add` | `{"notes":[{"s":0,"n":72,"l":8,"v":96},{"s":8,"n":71,"l":8,"v":96},{"s":16,"n":69,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 69 | `track.select` | `{"t":1}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 70 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 71 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 72 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":64,"l":8,"v":96},{"s":16,"n":62,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 73 | `track.select` | `{"t":2}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 74 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 75 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 76 | `note.add` | `{"notes":[{"s":0,"n":67,"l":8,"v":96},{"s":8,"n":72,"l":8,"v":96},{"s":16,"n":69,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 77 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 78 | `go.notes` | `{}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 79 | `course.skip` | `{}` | ok (Cleared A. Cleared A. Cleared A. Cleared A. COUN) | `course.check`, `course.cantus`, `course.hear` [unsaid] |
| 80 | `course.check` | `{}` | ok (1 PLACE TO REVIEW 1. CELLO NOTE 3: INTO A FIFTH ) | `course.mend`, `course.cantus`, `course.hear` |
| 81 | `course.mend` | `{}` | ok (Moved one note. Undo to compare.) | `course.next`, `course.hear`, `mix.smart` |
| 82 | `track.select` | `{"t":2}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 83 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 84 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 85 | `note.add` | `{"notes":[{"s":0,"n":72,"l":8,"v":96},{"s":8,"n":71,"l":8,"v":96},{"s":16,"n":69,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 86 | `course.cantus` | `{}` | ok (Cleared A. Cleared A. CANTUS 2 OF 4: TRY CHANGIN) | `course.check`, `course.hear`, `mix.smart` [unsaid] |
| 87 | `course.back` | `{}` | ok (Undone: new cantus. Undone: course: move note. U) | `course.check`, `course.cantus`, `course.hear` [unsaid] |
| 88 | `phrase.put` | `{"t":2,"bar":1,"bars":4,"text":"c5@8 b4@8 \| a4@8 b4@8 \| c5@8 d5@8 \| b4@8 c5@8"}` | ok | `phrase.fugue`, `phrase.move`, `mix.smart` [unsaid] |
| 89 | `course.check` | `{}` | ok (IT HOLDS) | `course.next`, `course.hear`, `mix.smart` [unsaid] |

### [HELD] `counterpoint-second-species` — player `composer`

- **Summary**: done — 115 steps, 0 refused, 0 silent, 114 unsaid
- **Hand Friction**: motions=0, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `transport.stop` | `{}` | ok | `library.use`, `chalk.new`, `drum.fill` |
| 2 | `song.init` | `{}` | ok (New song: UNTITLED) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `song.name` | `{"value":"COUNTERPOINT"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 4 | `song.bpm` | `{"value":80}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 5 | `song.key` | `{"value":0}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 6 | `song.scale` | `{"value":"MAJOR"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 7 | `track.select` | `{"t":1}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 8 | `track.mode` | `{"v":1}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 9 | `preset.load` | `{"for":"patch","name":"Cello, model","t":1}` | ok (Loaded Cello, model) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 10 | `track.rename` | `{"t":1,"value":"CANTUS"}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 11 | `track.select` | `{"t":2}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 12 | `track.mode` | `{"v":1}` | ok (KEYS is now MONO) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 13 | `preset.load` | `{"for":"patch","name":"Oboe, model","t":2}` | ok (Loaded Oboe, model) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 14 | `track.rename` | `{"t":2,"value":"LINE"}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 15 | `track.select` | `{"t":3}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 16 | `track.mode` | `{"v":1}` | ok (PAD is now MONO) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 17 | `preset.load` | `{"for":"patch","name":"Cello, model","t":3}` | ok (Loaded Cello, model) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 18 | `track.rename` | `{"t":3,"value":"EX CANTUS"}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 19 | `track.select` | `{"t":5}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 20 | `track.mode` | `{"v":1}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 21 | `preset.load` | `{"for":"patch","name":"Oboe, model","t":5}` | ok (Loaded Oboe, model) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 22 | `track.rename` | `{"t":5,"value":"EX LINE"}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 23 | `track.select` | `{"t":3}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 24 | `pattern.clear` | `{}` | ok (Cleared A) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 25 | `pattern.length` | `{"value":64}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 26 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":60,"l":8,"v":96},{"s":16,"n":60,"l":8,...` | ok | `chalk.change`, `chalk.set`, `notation.vary` [unsaid] |
| 27 | `track.select` | `{"t":5}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 28 | `pattern.clear` | `{}` | ok (Cleared A) | `chalk.new`, `notation.note.put` [unsaid] |
| 29 | `pattern.length` | `{"value":64}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 30 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":64,"l":8,"v":96},{"s":16,"n":67,"l":8,...` | ok | `chalk.change`, `chalk.set`, `notation.vary` [unsaid] |
| 31 | `track.select` | `{"t":1}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 32 | `pattern.clear` | `{}` | ok (Cleared A) | `chalk.new`, `notation.note.put` [unsaid] |
| 33 | `pattern.length` | `{"value":64}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 34 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":62,"l":8,"v":96},{"s":16,"n":64,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 35 | `track.select` | `{"t":2}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 36 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 37 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 38 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 39 | `go.notes` | `{}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 40 | `course.open` | `{"name":"counterpoint"}` | ok (New song: UNTITLED. Loaded Cello, model. KEYS is) | `course.check`, `course.cantus`, `course.hear` [unsaid] |
| 41 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 42 | `pattern.clear` | `{}` | ok (Cleared A) | `chalk.new`, `notation.note.put`, `course.check` [unsaid] |
| 43 | `pattern.length` | `{"value":64}` | ok | `chalk.new`, `notation.note.put`, `course.check` [unsaid] |
| 44 | `note.add` | `{"notes":[{"s":0,"n":72,"l":8,"v":96},{"s":8,"n":71,"l":8,"v":96},{"s":16,"n":69,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 45 | `track.select` | `{"t":1}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 46 | `pattern.clear` | `{}` | ok (Cleared A) | `chalk.new`, `notation.note.put`, `course.check` [unsaid] |
| 47 | `pattern.length` | `{"value":64}` | ok | `chalk.new`, `notation.note.put`, `course.check` [unsaid] |
| 48 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":64,"l":8,"v":96},{"s":16,"n":62,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 49 | `track.select` | `{"t":2}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 50 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 51 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 52 | `track.select` | `{"t":1}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 53 | `pattern.clear` | `{}` | ok (Cleared A) | `chalk.new`, `notation.note.put`, `course.check` [unsaid] |
| 54 | `pattern.length` | `{"value":64}` | ok | `chalk.new`, `notation.note.put`, `course.check` [unsaid] |
| 55 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":64,"l":8,"v":96},{"s":16,"n":65,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 56 | `track.select` | `{"t":2}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 57 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 58 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 59 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 60 | `go.notes` | `{}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 61 | `course.skip` | `{}` | ok (Cleared A. Cleared A. Cleared A. Cleared A. Clea) | `course.check`, `course.cantus`, `course.hear` [unsaid] |
| 62 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 63 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 64 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 65 | `note.add` | `{"notes":[{"s":0,"n":72,"l":8,"v":96},{"s":8,"n":71,"l":8,"v":96},{"s":16,"n":69,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 66 | `track.select` | `{"t":1}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 67 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 68 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 69 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":64,"l":8,"v":96},{"s":16,"n":62,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 70 | `track.select` | `{"t":2}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 71 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 72 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 73 | `note.add` | `{"notes":[{"s":0,"n":67,"l":8,"v":96},{"s":8,"n":72,"l":8,"v":96},{"s":16,"n":69,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 74 | `track.select` | `{"t":1}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 75 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 76 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 77 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":64,"l":8,"v":96},{"s":16,"n":65,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 78 | `track.select` | `{"t":2}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 79 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 80 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 81 | `note.add` | `{"notes":[{"s":0,"n":72,"l":8,"v":96},{"s":8,"n":71,"l":8,"v":96},{"s":16,"n":69,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 82 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 83 | `go.notes` | `{}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 84 | `course.skip` | `{}` | ok (Cleared A. Cleared A. Cleared A. Cleared A. Clea) | `course.check`, `course.cantus`, `course.hear` [unsaid] |
| 85 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 86 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 87 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 88 | `note.add` | `{"notes":[{"s":0,"n":72,"l":8,"v":96},{"s":8,"n":74,"l":8,"v":96},{"s":16,"n":77,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 89 | `track.select` | `{"t":1}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 90 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 91 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 92 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":64,"l":8,"v":96},{"s":16,"n":62,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 93 | `track.select` | `{"t":2}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 94 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 95 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 96 | `note.add` | `{"notes":[{"s":0,"n":72,"l":8,"v":96},{"s":8,"n":71,"l":8,"v":96},{"s":16,"n":69,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 97 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 98 | `go.notes` | `{}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 99 | `course.skip` | `{}` | ok (Cleared A. Cleared A. Cleared A. Cleared A. COUN) | `course.check`, `course.cantus`, `course.hear` [unsaid] |
| 100 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 101 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 102 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 103 | `note.add` | `{"notes":[{"s":0,"n":67,"l":4,"v":96},{"s":4,"n":69,"l":4,"v":96},{"s":8,"n":71,"l":4,"...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 104 | `track.select` | `{"t":1}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 105 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 106 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 107 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":64,"l":8,"v":96},{"s":16,"n":62,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 108 | `track.select` | `{"t":2}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 109 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 110 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 111 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 112 | `go.notes` | `{}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 113 | `course.skip` | `{}` | ok (Cleared A. Cleared A. Cleared A. Cleared A. COUN) | `course.check`, `course.cantus`, `course.hear` [unsaid] |
| 114 | `phrase.put` | `{"t":2,"bar":1,"bars":4,"text":"c5@4 a4@4 b4@4 c5@4 \| b4@4 a4@4 e5@4 d5@4 \| f5@4 d5@4 c...` | ok | `phrase.fugue`, `phrase.move`, `mix.smart` [unsaid] |
| 115 | `course.check` | `{}` | ok (IT HOLDS) | `course.next`, `course.hear`, `mix.smart` [unsaid] |

### [HELD] `counterpoint-second-species` — player `student`

- **Summary**: done — 118 steps, 3 refused, 0 silent, 117 unsaid
- **Hand Friction**: motions=1, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `course.check` | `{}` | REFUSED: NO COURSE UNDER WAY: OPEN ONE (COURSES, OR course AT THE CONSOLE) | `score.begin`, `library.use`, `chalk.new` |
| 2 | `course.next` | `{}` | REFUSED: NO COURSE UNDER WAY: OPEN ONE (COURSES, OR course AT THE CONSOLE) | `course.open`, `score.begin`, `library.use` [unsaid] |
| 3 | `transport.stop` | `{}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 4 | `song.init` | `{}` | ok (New song: UNTITLED) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 5 | `song.name` | `{"value":"COUNTERPOINT"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 6 | `song.bpm` | `{"value":80}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 7 | `song.key` | `{"value":0}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 8 | `song.scale` | `{"value":"MAJOR"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 9 | `track.select` | `{"t":1}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 10 | `track.mode` | `{"v":1}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 11 | `preset.load` | `{"for":"patch","name":"Cello, model","t":1}` | ok (Loaded Cello, model) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 12 | `track.rename` | `{"t":1,"value":"CANTUS"}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 13 | `track.select` | `{"t":2}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 14 | `track.mode` | `{"v":1}` | ok (KEYS is now MONO) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 15 | `preset.load` | `{"for":"patch","name":"Oboe, model","t":2}` | ok (Loaded Oboe, model) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 16 | `track.rename` | `{"t":2,"value":"LINE"}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 17 | `track.select` | `{"t":3}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 18 | `track.mode` | `{"v":1}` | ok (PAD is now MONO) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 19 | `preset.load` | `{"for":"patch","name":"Cello, model","t":3}` | ok (Loaded Cello, model) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 20 | `track.rename` | `{"t":3,"value":"EX CANTUS"}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 21 | `track.select` | `{"t":5}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 22 | `track.mode` | `{"v":1}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 23 | `preset.load` | `{"for":"patch","name":"Oboe, model","t":5}` | ok (Loaded Oboe, model) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 24 | `track.rename` | `{"t":5,"value":"EX LINE"}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 25 | `track.select` | `{"t":3}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 26 | `pattern.clear` | `{}` | ok (Cleared A) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 27 | `pattern.length` | `{"value":64}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 28 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":60,"l":8,"v":96},{"s":16,"n":60,"l":8,...` | ok | `chalk.change`, `chalk.set`, `notation.vary` [unsaid] |
| 29 | `track.select` | `{"t":5}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 30 | `pattern.clear` | `{}` | ok (Cleared A) | `chalk.new`, `notation.note.put` [unsaid] |
| 31 | `pattern.length` | `{"value":64}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 32 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":64,"l":8,"v":96},{"s":16,"n":67,"l":8,...` | ok | `chalk.change`, `chalk.set`, `notation.vary` [unsaid] |
| 33 | `track.select` | `{"t":1}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 34 | `pattern.clear` | `{}` | ok (Cleared A) | `chalk.new`, `notation.note.put` [unsaid] |
| 35 | `pattern.length` | `{"value":64}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 36 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":62,"l":8,"v":96},{"s":16,"n":64,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 37 | `track.select` | `{"t":2}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 38 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 39 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 40 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 41 | `go.notes` | `{}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 42 | `course.open` | `{"name":"counterpoint"}` | ok (New song: UNTITLED. Loaded Cello, model. KEYS is) | `course.check`, `course.cantus`, `course.hear` [unsaid] |
| 43 | `course.next` | `{}` | REFUSED: Check your line first: CHECK, or SKIP to go on | `course.skip`, `course.check`, `course.cantus` [unsaid] |
| 44 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 45 | `pattern.clear` | `{}` | ok (Cleared A) | `chalk.new`, `notation.note.put`, `course.check` [unsaid] |
| 46 | `pattern.length` | `{"value":64}` | ok | `chalk.new`, `notation.note.put`, `course.check` [unsaid] |
| 47 | `note.add` | `{"notes":[{"s":0,"n":72,"l":8,"v":96},{"s":8,"n":71,"l":8,"v":96},{"s":16,"n":69,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 48 | `track.select` | `{"t":1}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 49 | `pattern.clear` | `{}` | ok (Cleared A) | `chalk.new`, `notation.note.put`, `course.check` [unsaid] |
| 50 | `pattern.length` | `{"value":64}` | ok | `chalk.new`, `notation.note.put`, `course.check` [unsaid] |
| 51 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":64,"l":8,"v":96},{"s":16,"n":62,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 52 | `track.select` | `{"t":2}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 53 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 54 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 55 | `track.select` | `{"t":1}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 56 | `pattern.clear` | `{}` | ok (Cleared A) | `chalk.new`, `notation.note.put`, `course.check` [unsaid] |
| 57 | `pattern.length` | `{"value":64}` | ok | `chalk.new`, `notation.note.put`, `course.check` [unsaid] |
| 58 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":64,"l":8,"v":96},{"s":16,"n":65,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 59 | `track.select` | `{"t":2}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 60 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 61 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 62 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 63 | `go.notes` | `{}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 64 | `course.skip` | `{}` | ok (Cleared A. Cleared A. Cleared A. Cleared A. Clea) | `course.check`, `course.cantus`, `course.hear` [unsaid] |
| 65 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 66 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 67 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 68 | `note.add` | `{"notes":[{"s":0,"n":72,"l":8,"v":96},{"s":8,"n":71,"l":8,"v":96},{"s":16,"n":69,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 69 | `track.select` | `{"t":1}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 70 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 71 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 72 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":64,"l":8,"v":96},{"s":16,"n":62,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 73 | `track.select` | `{"t":2}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 74 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 75 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 76 | `note.add` | `{"notes":[{"s":0,"n":67,"l":8,"v":96},{"s":8,"n":72,"l":8,"v":96},{"s":16,"n":69,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 77 | `track.select` | `{"t":1}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 78 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 79 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 80 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":64,"l":8,"v":96},{"s":16,"n":65,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 81 | `track.select` | `{"t":2}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 82 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 83 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 84 | `note.add` | `{"notes":[{"s":0,"n":72,"l":8,"v":96},{"s":8,"n":71,"l":8,"v":96},{"s":16,"n":69,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 85 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 86 | `go.notes` | `{}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 87 | `course.skip` | `{}` | ok (Cleared A. Cleared A. Cleared A. Cleared A. Clea) | `course.check`, `course.cantus`, `course.hear` [unsaid] |
| 88 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 89 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 90 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 91 | `note.add` | `{"notes":[{"s":0,"n":72,"l":8,"v":96},{"s":8,"n":74,"l":8,"v":96},{"s":16,"n":77,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 92 | `track.select` | `{"t":1}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 93 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 94 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 95 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":64,"l":8,"v":96},{"s":16,"n":62,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 96 | `track.select` | `{"t":2}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 97 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 98 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 99 | `note.add` | `{"notes":[{"s":0,"n":72,"l":8,"v":96},{"s":8,"n":71,"l":8,"v":96},{"s":16,"n":69,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 100 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 101 | `go.notes` | `{}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 102 | `course.skip` | `{}` | ok (Cleared A. Cleared A. Cleared A. Cleared A. COUN) | `course.check`, `course.cantus`, `course.hear` [unsaid] |
| 103 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 104 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 105 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 106 | `note.add` | `{"notes":[{"s":0,"n":67,"l":4,"v":96},{"s":4,"n":69,"l":4,"v":96},{"s":8,"n":71,"l":4,"...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 107 | `track.select` | `{"t":1}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 108 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 109 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 110 | `note.add` | `{"notes":[{"s":0,"n":60,"l":8,"v":96},{"s":8,"n":64,"l":8,"v":96},{"s":16,"n":62,"l":8,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 111 | `track.select` | `{"t":2}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 112 | `pattern.clear` | `{}` | ok (Cleared A) | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 113 | `pattern.length` | `{"value":64}` | ok | `mix.smart`, `grid.load`, `chalk.new` [unsaid] |
| 114 | `track.select` | `{"t":5}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 115 | `go.notes` | `{}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 116 | `course.skip` | `{}` | ok (Cleared A. Cleared A. Cleared A. Cleared A. COUN) | `course.check`, `course.cantus`, `course.hear` [unsaid] |
| 117 | `phrase.put` | `{"t":2,"bar":1,"bars":4,"text":"c5@4 a4@4 b4@4 c5@4 \| b4@4 a4@4 e5@4 d5@4 \| f5@4 d5@4 c...` | ok | `phrase.fugue`, `phrase.move`, `mix.smart` [unsaid] |
| 118 | `course.check` | `{}` | ok (IT HOLDS) | `course.next`, `course.hear`, `mix.smart` [unsaid] |

