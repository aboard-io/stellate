# Task 07: Writing Several One-Line Songs (~240-300 Char Post-Length Pieces)

- **Stage (`tools/compose/stages.json`)**: `one-line`
- **Rehearsal Harness**: [`tools/compose/rehearse-one-line.mjs`](../../tools/compose/rehearse-one-line.mjs)
- **Related Docs**: [`ui/docs/one-line.md`](../../ui/docs/one-line.md)

## Task Prompt

> Write and revise three contrasting post-length (~240–300 char) `song.line` pieces (Acid House, 3/4 Swing Waltz, Dub) with multi-section forms and `cut`/`echo`/`room` automation, changing your mind twice on waltz and dub arrangements. Held: 4th ~240-char D Hijaz piece.

## Round 0 (Before) vs Round 1 (After)

Columns show `steps / refused / silent / unsaid / motions (travel)`.

| Scope | Task | Player | Round 0 (Before) | Round 1 (After) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| MAIN | `three-contrasting-one-line-songs` | `coder` | 7 / 0 / 0 / 6 / 2 (90px) | 7 / 0 / 0 / 6 / 2 (90px) | done |
| MAIN | `three-contrasting-one-line-songs` | `experimenter` | 6 / 1 / 0 / 5 / 0 (0px) | 6 / 1 / 0 / 5 / 0 (0px) | done |
| HELD | `fourth-one-line-hijaz` | `coder` | 1 / 0 / 0 / 0 / 0 (0px) | 1 / 0 / 0 / 0 / 0 (0px) | done |
| HELD | `fourth-one-line-hijaz` | `experimenter` | 1 / 0 / 0 / 0 / 0 (0px) | 1 / 0 / 0 / 0 / 0 (0px) | done |

**Aggregate across 4 takes**: Steps 15 -> 15, Refused 1 -> 1, Silent 0 -> 0, Unsaid 11 -> 11, Total Motions 2.

## Transcript Findings & Improvements Applied

### Observations, Wishes & Faults
- Both `coder` and `experimenter` hit zero silent steps (`silent: 0`) and compiled all 4 contrasting one-line pieces (`244–278` chars each) cleanly.
- After running `song.line`, composers needed immediate guidance toward `song.bpm` and `transport.play` when iterating fast.

### Code & Documentation Fixes
- Added `.next` suggestions on `song.line` (`song.bpm`, `transport.play`) in `ui/os/app/one-line.js`.

## Step-by-Step Round 1 Command Transcript

### [MAIN] `three-contrasting-one-line-songs` — player `coder`

- **Summary**: done — 7 steps, 0 refused, 0 silent, 6 unsaid
- **Hand Friction**: motions=2, travel=90px, scrolls=0, between=1, about=1

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `song.line` | `{"text":"Am 126 AAaB <a f d e>; acid:a1 a2 a1 c2 a1 e2 b1 xDB !9 ^2 %4[c3 a2 g e c a1 c...` | ok | `transport.play`, `mix.smart`, `grid.load` |
| 2 | `song.line` | `{"text":"Dm 92 3/4 swing60 AAB <d g c f bb g a>; piano:[0,2,4]x8 room20..40 / [0,2,4,6]...` | ok | `transport.play`, `mix.smart`, `grid.load` [unsaid] |
| 3 | `song.line` | `{"text":"Dm 96 3/4 swing62 AABA <d g c f bb g a a>; piano:[0,2,4]x8 room22..45 / [0,2,4...` | ok | `transport.play`, `mix.smart`, `grid.load` [unsaid] |
| 4 | `song.line` | `{"text":"Em 114 ABAB <e d c b>; sub:e1 . e1 g1 \| d1 . d1 a1 \| c1 . c1 g1 \| b1 . a1 g1 c...` | ok | `transport.play`, `mix.smart`, `grid.load` [unsaid] |
| 5 | `song.line` | `{"text":"Em 116 AABB <e d c b>; sub:e1 . e1 g1 \| d1 . d1 a1 \| c1 . c1 g1 \| b1 . a1 g1 c...` | ok | `transport.play`, `mix.smart`, `grid.load` [unsaid] |
| 6 | `song.bpm` | `{"value":116}` | ok | `grid.load`, `chalk.change`, `chalk.set` [unsaid] |
| 7 | `transport.play` | `{}` | ok | `grid.load`, `chalk.change`, `chalk.set` [unsaid] |

### [MAIN] `three-contrasting-one-line-songs` — player `experimenter`

- **Summary**: done — 6 steps, 1 refused, 0 silent, 5 unsaid
- **Hand Friction**: motions=0, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `song.line` | `{"text":"just words without parts"}` | REFUSED: Write a key and a tempo, then parts: Am 126; bass: a c d x8; drums: k8 h2 | `score.begin`, `library.use`, `chalk.new` |
| 2 | `song.line` | `{"text":"Am 126 AAaB <a f d e>; acid:a1 a2 a1 c2 a1 e2 b1 xDB !9 ^2 %4[c3 a2 g e c a1 c...` | ok | `transport.play`, `mix.smart`, `grid.load` [unsaid] |
| 3 | `song.line` | `{"text":"Dm 92 3/4 swing60 AAB <d g c f bb g a>; piano:[0,2,4]x8 room20..40 / [0,2,4,6]...` | ok | `transport.play`, `mix.smart`, `grid.load` [unsaid] |
| 4 | `song.line` | `{"text":"Dm 96 3/4 swing62 AABA <d g c f bb g a a>; piano:[0,2,4]x8 room22..45 / [0,2,4...` | ok | `transport.play`, `mix.smart`, `grid.load` [unsaid] |
| 5 | `song.line` | `{"text":"Em 114 ABAB <e d c b>; sub:e1 . e1 g1 \| d1 . d1 a1 \| c1 . c1 g1 \| b1 . a1 g1 c...` | ok | `transport.play`, `mix.smart`, `grid.load` [unsaid] |
| 6 | `song.line` | `{"text":"Em 116 AABB <e d c b>; sub:e1 . e1 g1 \| d1 . d1 a1 \| c1 . c1 g1 \| b1 . a1 g1 c...` | ok | `transport.play`, `mix.smart`, `grid.load` [unsaid] |

### [HELD] `fourth-one-line-hijaz` — player `coder`

- **Summary**: done — 1 steps, 0 refused, 0 silent, 0 unsaid
- **Hand Friction**: motions=0, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `song.line` | `{"text":"Dhij 118 AAaB <d eb d c>; oud:d4 f#4 g4 a4 \| bb4 a4 g4 f#4 \| g4 f#4 eb4 d4 \| d...` | ok | `transport.play`, `mix.smart`, `grid.load` |

### [HELD] `fourth-one-line-hijaz` — player `experimenter`

- **Summary**: done — 1 steps, 0 refused, 0 silent, 0 unsaid
- **Hand Friction**: motions=0, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `song.line` | `{"text":"Dhij 118 AAaB <d eb d c>; oud:d4 f#4 g4 a4 \| bb4 a4 g4 f#4 \| g4 f#4 eb4 d4 \| d...` | ok | `transport.play`, `mix.smart`, `grid.load` |

