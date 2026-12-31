# Task 03: Minimal-Note Fugue (Sparse Subject & Stretto)

- **Stage (`tools/compose/stages.json`)**: `minimal-fugue`
- **Rehearsal Harness**: [`tools/compose/rehearse-minimal-fugue.mjs`](../../tools/compose/rehearse-minimal-fugue.mjs)
- **Related Docs**: [`ui/docs/counterpoint.md`](../../ui/docs/counterpoint.md)

## Task Prompt

> Write a 3-voice fugue with as few notes as possible (<= 6 notes per voice per bar) using sparse `phrase.put` subjects and `phrase.fugue`, changing your mind twice on subject rhythm/register and truncating bars to keep note density low. Held: 2-voice tight stretto canon.

## Round 0 (Before) vs Round 1 (After)

Columns show `steps / refused / silent / unsaid / motions (travel)`.

| Scope | Task | Player | Round 0 (Before) | Round 1 (After) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| MAIN | `minimal-note-fugue` | `minimalist` | 22 / 0 / 8 / 21 / 0 (0px) | 22 / 0 / 0 / 21 / 0 (0px) | done |
| MAIN | `minimal-note-fugue` | `explorer` | 21 / 1 / 5 / 20 / 2 (108px) | 21 / 1 / 0 / 20 / 2 (108px) | done |
| HELD | `minimal-stretto-canon` | `minimalist` | 17 / 0 / 7 / 16 / 0 (0px) | 17 / 0 / 0 / 16 / 0 (0px) | done |
| HELD | `minimal-stretto-canon` | `explorer` | 17 / 1 / 6 / 16 / 0 (0px) | 17 / 1 / 0 / 16 / 0 (0px) | done |

**Aggregate across 4 takes**: Steps 77 -> 77, Refused 2 -> 2, Silent 26 -> 0, Unsaid 73 -> 73, Total Motions 2.

## Transcript Findings & Improvements Applied

### Observations, Wishes & Faults
- Round 0 surfaced **5–8 silent steps per take** during sparse subject creation and fugue generation (`phrase.put` and `phrase.fugue` had no `.next` or `.needs` links).
- Explorer intentionally invoked `phrase.fugue` on an empty track first; adding `.needs` on `phrase.fugue` lets guided flows seed a sparse motif automatically when invoked interactively while preserving strict validation on direct calls.

### Code & Documentation Fixes
- Added `.next` on `phrase.put` (`phrase.fugue`, `phrase.move`) and `.needs` + `.next` (`transport.play`) on `phrase.fugue` in `ui/os/app/console-compose.js`.
- Result: `silent` dropped **5..8 -> 0** across all 4 takes.

## Step-by-Step Round 1 Command Transcript

### [MAIN] `minimal-note-fugue` — player `minimalist`

- **Summary**: done — 22 steps, 0 refused, 0 silent, 21 unsaid
- **Hand Friction**: motions=0, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `song.key` | `{"value":2}` | ok | `library.use`, `chalk.new`, `drum.fill` |
| 2 | `song.scale` | `{"value":"MINOR"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `song.bpm` | `{"value":84}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 4 | `track.addPreset` | `{"name":"Harpsichord, model","as":"Soprano","kind":"patch"}` | ok (Added Soprano) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 5 | `track.addPreset` | `{"name":"Violin, model","as":"Alto","kind":"patch"}` | ok (Added Alto) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 6 | `track.addPreset` | `{"name":"Cello, model","as":"Bass","kind":"patch"}` | ok (Added Bass) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 7 | `track.remove` | `{"t":0}` | ok (Removed DRUMS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 8 | `track.remove` | `{"t":0}` | ok (Removed BASS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 9 | `track.remove` | `{"t":0}` | ok (Removed KEYS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 10 | `track.remove` | `{"t":0}` | ok (Removed PAD) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 11 | `track.remove` | `{"t":0}` | ok (Removed PERC) | `chalk.new`, `notation.note.put` [unsaid] |
| 12 | `track.remove` | `{"t":0}` | ok (Removed LEAD) | `chalk.new`, `notation.note.put` [unsaid] |
| 13 | `track.remove` | `{"t":0}` | ok (Removed VOICE) | `chalk.new`, `notation.note.put` [unsaid] |
| 14 | `track.remove` | `{"t":0}` | ok (Removed TEXTURE) | `chalk.new`, `notation.note.put` [unsaid] |
| 15 | `track.select` | `{"t":0}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 16 | `phrase.put` | `{"t":0,"bar":1,"bars":1,"text":"d5@4 a4@2 bb4@2 a4@4 f4@4"}` | ok | `phrase.fugue`, `phrase.move`, `chalk.change` [unsaid] |
| 17 | `phrase.fugue` | `{"t":0,"bar":1,"voices":3,"stage":6}` | ok (Added OUTRO) | `transport.play`, `mix.smart`, `grid.load` [unsaid] |
| 18 | `edit.undo` | `{}` | ok (Undone: A fugue) | `transport.play`, `chalk.change`, `chalk.set` [unsaid] |
| 19 | `phrase.put` | `{"t":0,"bar":1,"bars":1,"text":"d5@4 a4@4 g4@4 f4@4"}` | ok | `phrase.fugue`, `phrase.move`, `chalk.change` [unsaid] |
| 20 | `phrase.fugue` | `{"t":0,"bar":1,"voices":3,"stage":3}` | ok | `transport.play`, `mix.smart`, `grid.load` [unsaid] |
| 21 | `phrase.put` | `{"t":0,"bar":1,"bars":1,"text":"d5@4 a4@4 e5@8"}` | ok | `phrase.fugue`, `phrase.move`, `mix.smart` [unsaid] |
| 22 | `phrase.fugue` | `{"t":0,"bar":1,"voices":3,"stage":3}` | ok | `transport.play`, `mix.smart`, `grid.load` [unsaid] |

### [MAIN] `minimal-note-fugue` — player `explorer`

- **Summary**: done — 21 steps, 1 refused, 0 silent, 20 unsaid
- **Hand Friction**: motions=2, travel=108px, scrolls=0, between=1, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `song.key` | `{"value":2}` | ok | `library.use`, `chalk.new`, `drum.fill` |
| 2 | `song.scale` | `{"value":"MINOR"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `track.select` | `{"t":1}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 4 | `phrase.fugue` | `{"voices":3,"stage":3}` | REFUSED: BAR 1 HAS NO NOTES: A FUGUE WANTS A FIGURE THERE | `phrase.put`, `library.use`, `chalk.new` [unsaid] |
| 5 | `track.addPreset` | `{"name":"Flute, model","as":"Subject","kind":"patch"}` | ok (Added Subject) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 6 | `track.addPreset` | `{"name":"Clarinet, model","as":"Answer","kind":"patch"}` | ok (Added Answer) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 7 | `track.addPreset` | `{"name":"Cello, model","as":"Bass","kind":"patch"}` | ok (Added Bass) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 8 | `track.remove` | `{"t":0}` | ok (Removed DRUMS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 9 | `track.remove` | `{"t":0}` | ok (Removed BASS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 10 | `track.remove` | `{"t":0}` | ok (Removed KEYS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 11 | `track.remove` | `{"t":0}` | ok (Removed PAD) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 12 | `track.remove` | `{"t":0}` | ok (Removed PERC) | `chalk.new`, `notation.note.put` [unsaid] |
| 13 | `track.remove` | `{"t":0}` | ok (Removed LEAD) | `chalk.new`, `notation.note.put` [unsaid] |
| 14 | `track.remove` | `{"t":0}` | ok (Removed VOICE) | `chalk.new`, `notation.note.put` [unsaid] |
| 15 | `track.remove` | `{"t":0}` | ok (Removed TEXTURE) | `chalk.new`, `notation.note.put` [unsaid] |
| 16 | `phrase.put` | `{"t":0,"bar":1,"bars":1,"text":"d5@4 e5@4 f5@4 a4@4"}` | ok | `phrase.fugue`, `phrase.move`, `chalk.change` [unsaid] |
| 17 | `phrase.fugue` | `{"voices":3,"stage":6}` | ok (Added OUTRO) | `transport.play`, `mix.smart`, `grid.load` [unsaid] |
| 18 | `phrase.move` | `{"how":"inv","bar":1}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 19 | `phrase.fugue` | `{"t":0,"bar":1,"voices":3,"stage":3}` | ok | `transport.play`, `mix.smart`, `grid.load` [unsaid] |
| 20 | `phrase.put` | `{"t":0,"bar":1,"bars":1,"text":"d5@6 f5@2 a4@8"}` | ok | `phrase.fugue`, `phrase.move`, `mix.smart` [unsaid] |
| 21 | `phrase.fugue` | `{"t":0,"bar":1,"voices":3,"stage":3}` | ok | `transport.play`, `mix.smart`, `grid.load` [unsaid] |

### [HELD] `minimal-stretto-canon` — player `minimalist`

- **Summary**: done — 17 steps, 0 refused, 0 silent, 16 unsaid
- **Hand Friction**: motions=0, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `song.key` | `{"value":2}` | ok | `library.use`, `chalk.new`, `drum.fill` |
| 2 | `song.scale` | `{"value":"MINOR"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `song.bpm` | `{"value":84}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 4 | `track.addPreset` | `{"name":"Harpsichord, model","as":"Soprano","kind":"patch"}` | ok (Added Soprano) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 5 | `track.addPreset` | `{"name":"Violin, model","as":"Alto","kind":"patch"}` | ok (Added Alto) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 6 | `track.addPreset` | `{"name":"Cello, model","as":"Bass","kind":"patch"}` | ok (Added Bass) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 7 | `track.remove` | `{"t":0}` | ok (Removed DRUMS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 8 | `track.remove` | `{"t":0}` | ok (Removed BASS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 9 | `track.remove` | `{"t":0}` | ok (Removed KEYS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 10 | `track.remove` | `{"t":0}` | ok (Removed PAD) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 11 | `track.remove` | `{"t":0}` | ok (Removed PERC) | `chalk.new`, `notation.note.put` [unsaid] |
| 12 | `track.remove` | `{"t":0}` | ok (Removed LEAD) | `chalk.new`, `notation.note.put` [unsaid] |
| 13 | `track.remove` | `{"t":0}` | ok (Removed VOICE) | `chalk.new`, `notation.note.put` [unsaid] |
| 14 | `track.remove` | `{"t":0}` | ok (Removed TEXTURE) | `chalk.new`, `notation.note.put` [unsaid] |
| 15 | `track.select` | `{"t":0}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 16 | `phrase.put` | `{"t":0,"bar":1,"bars":1,"text":"d5@4 a4@4 f5@8"}` | ok | `phrase.fugue`, `phrase.move`, `chalk.change` [unsaid] |
| 17 | `phrase.fugue` | `{"t":0,"bar":1,"voices":2,"stage":2}` | ok | `transport.play`, `chalk.change`, `chalk.set` [unsaid] |

### [HELD] `minimal-stretto-canon` — player `explorer`

- **Summary**: done — 17 steps, 1 refused, 0 silent, 16 unsaid
- **Hand Friction**: motions=0, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `song.key` | `{"value":2}` | ok | `library.use`, `chalk.new`, `drum.fill` |
| 2 | `song.scale` | `{"value":"MINOR"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `track.select` | `{"t":1}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 4 | `phrase.fugue` | `{"voices":3,"stage":3}` | REFUSED: BAR 1 HAS NO NOTES: A FUGUE WANTS A FIGURE THERE | `phrase.put`, `library.use`, `chalk.new` [unsaid] |
| 5 | `track.addPreset` | `{"name":"Flute, model","as":"Subject","kind":"patch"}` | ok (Added Subject) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 6 | `track.addPreset` | `{"name":"Clarinet, model","as":"Answer","kind":"patch"}` | ok (Added Answer) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 7 | `track.addPreset` | `{"name":"Cello, model","as":"Bass","kind":"patch"}` | ok (Added Bass) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 8 | `track.remove` | `{"t":0}` | ok (Removed DRUMS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 9 | `track.remove` | `{"t":0}` | ok (Removed BASS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 10 | `track.remove` | `{"t":0}` | ok (Removed KEYS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 11 | `track.remove` | `{"t":0}` | ok (Removed PAD) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 12 | `track.remove` | `{"t":0}` | ok (Removed PERC) | `chalk.new`, `notation.note.put` [unsaid] |
| 13 | `track.remove` | `{"t":0}` | ok (Removed LEAD) | `chalk.new`, `notation.note.put` [unsaid] |
| 14 | `track.remove` | `{"t":0}` | ok (Removed VOICE) | `chalk.new`, `notation.note.put` [unsaid] |
| 15 | `track.remove` | `{"t":0}` | ok (Removed TEXTURE) | `chalk.new`, `notation.note.put` [unsaid] |
| 16 | `phrase.put` | `{"t":0,"bar":1,"bars":1,"text":"d5@4 c#5@4 d5@8"}` | ok | `phrase.fugue`, `phrase.move`, `chalk.change` [unsaid] |
| 17 | `phrase.fugue` | `{"t":0,"bar":1,"voices":2,"stage":2}` | ok | `transport.play`, `chalk.change`, `chalk.set` [unsaid] |

