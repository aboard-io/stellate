# Task 10: Bonus A: Maqam & Canvas Improvisation (Microtonal + Chalk/Dots)

- **Stage (`tools/compose/stages.json`)**: `maqam-canvas`
- **Rehearsal Harness**: [`tools/compose/rehearse-maqam-canvas.mjs`](../../tools/compose/rehearse-maqam-canvas.mjs)
- **Related Docs**: [`docs/HANDWRITING.md`](../../docs/HANDWRITING.md), [`ui/docs/theory.md`](../../ui/docs/theory.md), [`ui/docs/tunings.md`](../../ui/docs/tunings.md)

## Task Prompt

> Bonus A: Set up a microtonal maqam (`D Bayati`), compose expressive Canvas Chalk/Dots strokes across drone + melody tracks, straighten (`chalk.straighten`), slice, and change your mind twice across bend edits and `keys` vs `slide` playback modes. Held: Call-and-response chalk motif.

## Round 0 (Before) vs Round 1 (After)

Columns show `steps / refused / silent / unsaid / motions (travel)`.

| Scope | Task | Player | Round 0 (Before) | Round 1 (After) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| MAIN | `maqam-canvas-improvisation` | `improviser` | 13 / 0 / 10 / 12 / 4 (318px) | 13 / 0 / 0 / 9 / 4 (318px) | done |
| MAIN | `maqam-canvas-improvisation` | `sketcher` | 14 / 1 / 10 / 13 / 4 (318px) | 14 / 1 / 0 / 10 / 4 (318px) | done |
| HELD | `maqam-canvas-call-response` | `improviser` | 6 / 0 / 3 / 5 / 2 (108px) | 6 / 0 / 0 / 5 / 2 (108px) | done |
| HELD | `maqam-canvas-call-response` | `sketcher` | 6 / 0 / 3 / 5 / 2 (108px) | 6 / 0 / 0 / 5 / 2 (108px) | done |

**Aggregate across 4 takes**: Steps 39 -> 39, Refused 1 -> 1, Silent 26 -> 0, Unsaid 35 -> 29, Total Motions 12.

## Transcript Findings & Improvements Applied

### Observations, Wishes & Faults
- Round 0 revealed the highest silence rate of any task: **10 silent steps out of 13–14** (`71–77%` silent!) because `chalk.new`, `chalk.draw`, `chalk.change`, `chalk.slice`, and `chalk.set` had zero `.next` or `C.hints('chalk', ...)` suggestions.
- docs/HANDWRITING.md lacked command-reference examples for `chalk.straighten`, `chalk.slice`, `chalk.change`, and `chalk.set`.

### Code & Documentation Fixes
- Added `.next` on `chalk.new` and `chalk.draw`, plus `C.hints('chalk', ...)` (`chalk.change`, `chalk.straighten`, `chalk.slice`, `chalk.set`) in `ui/os/app/chalk.js`.
- Documented `chalk.straighten`, `chalk.slice`, `chalk.change`, and `chalk.set` in `docs/HANDWRITING.md`.
- Result: `silent` dropped **10 -> 0** on main takes (and **3 -> 0** on held takes); `unsaid` dropped **12..13 -> 9..10**.

## Step-by-Step Round 1 Command Transcript

### [MAIN] `maqam-canvas-improvisation` — player `improviser`

- **Summary**: done — 13 steps, 0 refused, 0 silent, 9 unsaid
- **Hand Friction**: motions=4, travel=318px, scrolls=0, between=3, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `scale.write` | `{"text":"D Bayati"}` | ok (The song is in D minor. Its chords and notes wen) | `library.use`, `chalk.new`, `drum.fill` |
| 2 | `chalk.new` | `{"kind":"melody","name":"Oud Chalk"}` | ok | `chalk.draw`, `chalk.new`, `library.use` [unsaid] |
| 3 | `track.select` | `{"t":8}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 4 | `chalk.draw` | `{"t":8,"strokes":[{"k":0,"m":[0,6200,92,192,6400,88,384,6500,96,576,6200,84]},{"k":0,"m...` | ok | `chalk.straighten`, `chalk.slice`, `chalk.change` [unsaid] |
| 5 | `chalk.new` | `{"kind":"drums","name":"Riq Dots"}` | ok | `chalk.draw`, `chalk.change`, `chalk.set` [unsaid] |
| 6 | `chalk.draw` | `{"t":9,"strokes":[{"k":1,"m":[0,50,110]},{"k":1,"m":[256,150,85]},{"k":1,"m":[512,50,10...` | ok | `chalk.rhythm`, `chalk.change`, `chalk.set` [unsaid] |
| 7 | `chalk.rhythm` | `{"t":9,"id":"1/8"}` | ok | `chalk.change`, `chalk.set`, `notation.note.put` |
| 8 | `chalk.slice` | `{"t":8,"list":[0],"grid":4}` | ok | `chalk.change`, `chalk.set`, `notation.note.put` [unsaid] |
| 9 | `chalk.change` | `{"t":8,"list":[0],"by":4,"up":200}` | ok | `chalk.change`, `chalk.set`, `notation.note.put` [unsaid] |
| 10 | `track.select` | `{"t":8}` | ok | `chalk.change`, `chalk.set`, `notation.note.put` [unsaid] |
| 11 | `chalk.straighten` | `{"value":75}` | ok | `chalk.change`, `chalk.set`, `notation.note.put` [unsaid] |
| 12 | `chalk.set` | `{"t":8,"how":"keys"}` | ok | `chalk.change`, `chalk.set`, `notation.note.put` |
| 13 | `chalk.set` | `{"t":8,"how":"slide"}` | ok | `chalk.change`, `chalk.set`, `notation.note.put` |

### [MAIN] `maqam-canvas-improvisation` — player `sketcher`

- **Summary**: done — 14 steps, 1 refused, 0 silent, 10 unsaid
- **Hand Friction**: motions=4, travel=318px, scrolls=0, between=3, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `chalk.change` | `{"t":0,"by":4}` | REFUSED: Draw something first. | `chalk.draw`, `score.begin`, `library.use` |
| 2 | `scale.write` | `{"text":"D Bayati"}` | ok (The song is in D minor. Its chords and notes wen) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `chalk.new` | `{"kind":"melody","name":"Oud Chalk"}` | ok | `chalk.draw`, `chalk.new`, `library.use` [unsaid] |
| 4 | `track.select` | `{"t":8}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 5 | `chalk.draw` | `{"t":8,"strokes":[{"k":0,"m":[0,6200,92,192,6400,88,384,6500,96,576,6200,84]},{"k":0,"m...` | ok | `chalk.straighten`, `chalk.slice`, `chalk.change` [unsaid] |
| 6 | `chalk.new` | `{"kind":"drums","name":"Riq Dots"}` | ok | `chalk.draw`, `chalk.change`, `chalk.set` [unsaid] |
| 7 | `chalk.draw` | `{"t":9,"strokes":[{"k":1,"m":[0,50,110]},{"k":1,"m":[256,150,85]},{"k":1,"m":[512,50,10...` | ok | `chalk.rhythm`, `chalk.change`, `chalk.set` [unsaid] |
| 8 | `chalk.rhythm` | `{"t":9,"id":"1/8"}` | ok | `chalk.change`, `chalk.set`, `notation.note.put` |
| 9 | `chalk.slice` | `{"t":8,"list":[0],"grid":4}` | ok | `chalk.change`, `chalk.set`, `notation.note.put` [unsaid] |
| 10 | `chalk.change` | `{"t":8,"list":[0],"by":4,"up":200}` | ok | `chalk.change`, `chalk.set`, `notation.note.put` [unsaid] |
| 11 | `track.select` | `{"t":8}` | ok | `chalk.change`, `chalk.set`, `notation.note.put` [unsaid] |
| 12 | `chalk.straighten` | `{"value":75}` | ok | `chalk.change`, `chalk.set`, `notation.note.put` [unsaid] |
| 13 | `chalk.set` | `{"t":8,"how":"keys"}` | ok | `chalk.change`, `chalk.set`, `notation.note.put` |
| 14 | `chalk.set` | `{"t":8,"how":"slide"}` | ok | `chalk.change`, `chalk.set`, `notation.note.put` |

### [HELD] `maqam-canvas-call-response` — player `improviser`

- **Summary**: done — 6 steps, 0 refused, 0 silent, 5 unsaid
- **Hand Friction**: motions=2, travel=108px, scrolls=0, between=1, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `scale.write` | `{"text":"D Bayati"}` | ok (The song is in D minor. Its chords and notes wen) | `library.use`, `chalk.new`, `drum.fill` |
| 2 | `chalk.new` | `{"kind":"melody","name":"Oud Chalk"}` | ok | `chalk.draw`, `chalk.new`, `library.use` [unsaid] |
| 3 | `track.select` | `{"t":8}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 4 | `chalk.draw` | `{"t":8,"strokes":[{"k":0,"m":[0,6200,92,192,6400,88,384,6500,96,576,6200,84]},{"k":0,"m...` | ok | `chalk.straighten`, `chalk.slice`, `chalk.change` [unsaid] |
| 5 | `chalk.layer` | `{"t":8,"add":true}` | ok | `chalk.change`, `chalk.set`, `notation.note.put` [unsaid] |
| 6 | `chalk.draw` | `{"t":8,"strokes":[{"k":0,"layer":1,"m":[192,6900,88,576,6700,84]}]}` | ok | `chalk.straighten`, `chalk.slice`, `chalk.change` [unsaid] |

### [HELD] `maqam-canvas-call-response` — player `sketcher`

- **Summary**: done — 6 steps, 0 refused, 0 silent, 5 unsaid
- **Hand Friction**: motions=2, travel=108px, scrolls=0, between=1, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `scale.write` | `{"text":"D Bayati"}` | ok (The song is in D minor. Its chords and notes wen) | `library.use`, `chalk.new`, `drum.fill` |
| 2 | `chalk.new` | `{"kind":"melody","name":"Oud Chalk"}` | ok | `chalk.draw`, `chalk.new`, `library.use` [unsaid] |
| 3 | `track.select` | `{"t":8}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 4 | `chalk.draw` | `{"t":8,"strokes":[{"k":0,"m":[0,6200,92,192,6400,88,384,6500,96,576,6200,84]},{"k":0,"m...` | ok | `chalk.straighten`, `chalk.slice`, `chalk.change` [unsaid] |
| 5 | `chalk.layer` | `{"t":8,"add":true}` | ok | `chalk.change`, `chalk.set`, `notation.note.put` [unsaid] |
| 6 | `chalk.draw` | `{"t":8,"strokes":[{"k":0,"layer":1,"m":[192,6900,88,576,6700,84]}]}` | ok | `chalk.straighten`, `chalk.slice`, `chalk.change` [unsaid] |

