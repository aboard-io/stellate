# Task 11: Bonus B: Custom Genre Remix & Mastering (Genre Editor + Final Mix Chain)

- **Stage (`tools/compose/stages.json`)**: `custom-genre-master`
- **Rehearsal Harness**: [`tools/compose/rehearse-custom-genre-master.mjs`](../../tools/compose/rehearse-custom-genre-master.mjs)
- **Related Docs**: [`ui/docs/genres.md`](../../ui/docs/genres.md), [`ui/docs/mixing.md`](../../ui/docs/mixing.md)

## Task Prompt

> Bonus B: Open a blank custom genre (`design.genre.blank`), set mode to Dorian (`DOR`), tempo, progressions (`design.genre.prog.add`), themes (`design.genre.tune.set`), drum hits (`design.genre.beat.hit`), change your mind twice, save, generate a song (`design.genre.make`), and finish with Final Mix -> Reverb -> Delay (`g: -1`). Held: Blend custom genre + master reverb/delay.

## Round 0 (Before) vs Round 1 (After)

Columns show `steps / refused / silent / unsaid / motions (travel)`.

| Scope | Task | Player | Round 0 (Before) | Round 1 (After) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| MAIN | `custom-genre-and-master-chain` | `designer` | 22 / 1 / 0 / 21 / 4 (324px) | 22 / 0 / 0 / 15 / 4 (324px) | done |
| MAIN | `custom-genre-and-master-chain` | `remixer` | 23 / 1 / 0 / 22 / 4 (324px) | 23 / 0 / 0 / 16 / 4 (324px) | done |
| HELD | `custom-genre-blend-master` | `designer` | 10 / 0 / 0 / 9 / 0 (0px) | 10 / 0 / 0 / 7 / 0 (0px) | done |
| HELD | `custom-genre-blend-master` | `remixer` | 10 / 0 / 0 / 9 / 0 (0px) | 10 / 0 / 0 / 7 / 0 (0px) | done |

**Aggregate across 4 takes**: Steps 65 -> 65, Refused 2 -> 0, Silent 0 -> 0, Unsaid 61 -> 45, Total Motions 8.

## Transcript Findings & Improvements Applied

### Observations, Wishes & Faults
- Round 0 surfaced an immediate friction refusal (**`refused: 1`** on both `designer` and `remixer`): `design.genre.pick` only accepted an integer index for `value` and rejected `value: "DOR"`, forcing users to look up opaque array indices.
- `design.*` commands had zero `C.hints('design', ...)` prompts guiding composers from progression/theme edits -> `design.genre.save` -> `design.genre.make`.
- `ui/docs/genres.md` lacked command examples for `design.genre.blank`, `design.genre.pick` by name (`mode="DOR"`), `design.genre.prog.add`, `design.genre.tune.set`, `design.genre.beat.hit`, `design.genre.save`, and `design.genre.make`.

### Code & Documentation Fixes
- Updated `design.genre.pick` in `ui/os/app/design-genre.js` (`args.value: 'int|str'`) to resolve mode/meter/key/plan names case-insensitively with clear `whyNot` feedback (`Choose one of: ...`), and added `C.hints('design', ...)`.
- Documented the custom genre editor & mastering commands in `ui/docs/genres.md`.
- Result: `refused` dropped **1 -> 0** on both `designer` and `remixer`, and `unsaid` dropped **22..23 -> 15..16** (`-32%`).

## Step-by-Step Round 1 Command Transcript

### [MAIN] `custom-genre-and-master-chain` — player `designer`

- **Summary**: done — 22 steps, 0 refused, 0 silent, 15 unsaid
- **Hand Friction**: motions=4, travel=324px, scrolls=0, between=3, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `design.genre.blank` | `{}` | ok | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` |
| 2 | `design.genre.num` | `{"f":"bpm","value":118}` | ok | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` [unsaid] |
| 3 | `design.genre.pick` | `{"f":"mode","value":"DOR"}` | ok | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` [unsaid] |
| 4 | `design.genre.prog.add` | `{"value":"I VI IV V"}` | ok | `design.genre.save`, `design.genre.make`, `library.use` |
| 5 | `design.genre.tune.set` | `{"c":0,"k":0,"value":"1-..1-..5-..3-.."}` | ok | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` [unsaid] |
| 6 | `design.genre.beat.hit` | `{"k":0,"lane":"K","step":2,"value":"x"}` | ok | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` [unsaid] |
| 7 | `design.genre.save` | `{"value":"MY DORIAN GROOVE"}` | ok (Saved MY DORIAN GROOVE) | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` |
| 8 | `design.genre.make` | `{}` | ok (New MY DORIAN GROOVE song, seed 1: 118 BPM, C DO) | `design.genre.prog.add`, `design.genre.save`, `insert.makeRoom` |
| 9 | `design.genre.prog.set` | `{"p":1,"value":"IV V I VI"}` | ok | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` [unsaid] |
| 10 | `design.genre.tune.set` | `{"c":2,"k":0,"value":"5-6-5-3-1---3-2-"}` | ok | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` [unsaid] |
| 11 | `design.genre.save` | `{"value":"MY DORIAN GROOVE"}` | ok (Saved MY DORIAN GROOVE) | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` |
| 12 | `design.genre.make` | `{}` | ok (New MY DORIAN GROOVE song, seed 1: 118 BPM, C DO) | `design.genre.prog.add`, `design.genre.save`, `insert.makeRoom` |
| 13 | `mix.smart` | `{}` | ok (Listening…. SMART MIX: 3 changes) | `insert.makeRoom`, `grid.load`, `chalk.rhythm` [unsaid] |
| 14 | `mix.console` | `{"value":"Guitar wall"}` | ok (Guitar wall: wider, plate, 1.6 s) | `insert.makeRoom`, `grid.load`, `chalk.rhythm` [unsaid] |
| 15 | `mix.limiter` | `{}` | ok | `insert.makeRoom`, `grid.load`, `chalk.rhythm` [unsaid] |
| 16 | `grid.put` | `{"g":-1,"cell":0,"type":"VERBLAB"}` | ok | `grid.put`, `insert.makeRoom`, `chalk.rhythm` [unsaid] |
| 17 | `grid.put` | `{"g":-1,"cell":1,"type":"DELAYLAB"}` | ok | `insert.mix`, `insert.makeRoom`, `chalk.rhythm` |
| 18 | `grid.join` | `{"g":-1,"from":-1,"to":0,"kind":"all","level":100}` | ok | `insert.makeRoom`, `chalk.rhythm`, `design.genre.prog.add` [unsaid] |
| 19 | `grid.join` | `{"g":-1,"from":0,"to":1,"kind":"all","level":100}` | ok | `insert.makeRoom`, `chalk.rhythm`, `design.genre.prog.add` [unsaid] |
| 20 | `insert.mix` | `{"g":-1,"slot":0,"value":22}` | ok | `insert.makeRoom`, `chalk.rhythm`, `design.genre.prog.add` [unsaid] |
| 21 | `insert.mix` | `{"g":-1,"slot":1,"value":16}` | ok | `insert.makeRoom`, `chalk.rhythm`, `design.genre.prog.add` [unsaid] |
| 22 | `mix.gain` | `{"value":2}` | ok | `insert.makeRoom`, `chalk.rhythm`, `design.genre.prog.add` [unsaid] |

### [MAIN] `custom-genre-and-master-chain` — player `remixer`

- **Summary**: done — 23 steps, 0 refused, 0 silent, 16 unsaid
- **Hand Friction**: motions=4, travel=324px, scrolls=0, between=3, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `design.genre.save` | `{"value":"EARLY SAVE"}` | ok (Saved EARLY SAVE) | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` |
| 2 | `design.genre.blank` | `{}` | ok | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` [unsaid] |
| 3 | `design.genre.num` | `{"f":"bpm","value":118}` | ok | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` [unsaid] |
| 4 | `design.genre.pick` | `{"f":"mode","value":"DOR"}` | ok | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` [unsaid] |
| 5 | `design.genre.prog.add` | `{"value":"I VI IV V"}` | ok | `design.genre.save`, `design.genre.make`, `library.use` |
| 6 | `design.genre.tune.set` | `{"c":0,"k":0,"value":"1-..1-..5-..3-.."}` | ok | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` [unsaid] |
| 7 | `design.genre.beat.hit` | `{"k":0,"lane":"K","step":2,"value":"x"}` | ok | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` [unsaid] |
| 8 | `design.genre.save` | `{"value":"MY DORIAN GROOVE"}` | ok (Saved MY DORIAN GROOVE) | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` |
| 9 | `design.genre.make` | `{}` | ok (New MY DORIAN GROOVE song, seed 1: 118 BPM, C DO) | `design.genre.prog.add`, `design.genre.save`, `insert.makeRoom` |
| 10 | `design.genre.prog.set` | `{"p":1,"value":"IV V I VI"}` | ok | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` [unsaid] |
| 11 | `design.genre.tune.set` | `{"c":2,"k":0,"value":"5-6-5-3-1---3-2-"}` | ok | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` [unsaid] |
| 12 | `design.genre.save` | `{"value":"MY DORIAN GROOVE"}` | ok (Saved MY DORIAN GROOVE) | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` |
| 13 | `design.genre.make` | `{}` | ok (New MY DORIAN GROOVE song, seed 1: 118 BPM, C DO) | `design.genre.prog.add`, `design.genre.save`, `insert.makeRoom` |
| 14 | `mix.smart` | `{}` | ok (Listening…. SMART MIX: 3 changes) | `insert.makeRoom`, `grid.load`, `chalk.rhythm` [unsaid] |
| 15 | `mix.console` | `{"value":"Guitar wall"}` | ok (Guitar wall: wider, plate, 1.6 s) | `insert.makeRoom`, `grid.load`, `chalk.rhythm` [unsaid] |
| 16 | `mix.limiter` | `{}` | ok | `insert.makeRoom`, `grid.load`, `chalk.rhythm` [unsaid] |
| 17 | `grid.put` | `{"g":-1,"cell":0,"type":"VERBLAB"}` | ok | `grid.put`, `insert.makeRoom`, `chalk.rhythm` [unsaid] |
| 18 | `grid.put` | `{"g":-1,"cell":1,"type":"DELAYLAB"}` | ok | `insert.mix`, `insert.makeRoom`, `chalk.rhythm` |
| 19 | `grid.join` | `{"g":-1,"from":-1,"to":0,"kind":"all","level":100}` | ok | `insert.makeRoom`, `chalk.rhythm`, `design.genre.prog.add` [unsaid] |
| 20 | `grid.join` | `{"g":-1,"from":0,"to":1,"kind":"all","level":100}` | ok | `insert.makeRoom`, `chalk.rhythm`, `design.genre.prog.add` [unsaid] |
| 21 | `insert.mix` | `{"g":-1,"slot":0,"value":22}` | ok | `insert.makeRoom`, `chalk.rhythm`, `design.genre.prog.add` [unsaid] |
| 22 | `insert.mix` | `{"g":-1,"slot":1,"value":16}` | ok | `insert.makeRoom`, `chalk.rhythm`, `design.genre.prog.add` [unsaid] |
| 23 | `mix.gain` | `{"value":2}` | ok | `insert.makeRoom`, `chalk.rhythm`, `design.genre.prog.add` [unsaid] |

### [HELD] `custom-genre-blend-master` — player `designer`

- **Summary**: done — 10 steps, 0 refused, 0 silent, 7 unsaid
- **Hand Friction**: motions=0, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `design.genre.open` | `{"name":"HOUSE"}` | ok | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` |
| 2 | `design.genre.prog.add` | `{"value":"I V VI IV"}` | ok | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` [unsaid] |
| 3 | `design.genre.make` | `{}` | ok (New HOUSE MINE song, seed 1: 125 BPM, A DORIAN, ) | `design.genre.prog.add`, `design.genre.save`, `insert.makeRoom` |
| 4 | `band.sliderPick` | `{}` | ok | `band.sliderHold`, `band.sliderHold`, `insert.makeRoom` [unsaid] |
| 5 | `band.slider` | `{"value":35}` | ok | `band.sliderHold`, `band.sliderCompare`, `band.sliderCommit` [unsaid] |
| 6 | `grid.put` | `{"g":-1,"cell":0,"type":"VERBLAB"}` | ok | `grid.put`, `insert.makeRoom`, `chalk.rhythm` [unsaid] |
| 7 | `grid.put` | `{"g":-1,"cell":1,"type":"DELAYLAB"}` | ok | `insert.mix`, `insert.makeRoom`, `chalk.rhythm` |
| 8 | `grid.join` | `{"g":-1,"from":-1,"to":0,"kind":"all","level":100}` | ok | `insert.makeRoom`, `chalk.rhythm`, `design.genre.prog.add` [unsaid] |
| 9 | `grid.join` | `{"g":-1,"from":0,"to":1,"kind":"all","level":100}` | ok | `insert.makeRoom`, `chalk.rhythm`, `design.genre.prog.add` [unsaid] |
| 10 | `mix.limiter` | `{}` | ok | `insert.makeRoom`, `chalk.rhythm`, `design.genre.prog.add` [unsaid] |

### [HELD] `custom-genre-blend-master` — player `remixer`

- **Summary**: done — 10 steps, 0 refused, 0 silent, 7 unsaid
- **Hand Friction**: motions=0, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `design.genre.open` | `{"name":"HOUSE"}` | ok | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` |
| 2 | `design.genre.prog.add` | `{"value":"I V VI IV"}` | ok | `design.genre.prog.add`, `design.genre.save`, `design.genre.make` [unsaid] |
| 3 | `design.genre.make` | `{}` | ok (New HOUSE MINE song, seed 1: 125 BPM, A DORIAN, ) | `design.genre.prog.add`, `design.genre.save`, `insert.makeRoom` |
| 4 | `band.sliderPick` | `{}` | ok | `band.sliderHold`, `band.sliderHold`, `insert.makeRoom` [unsaid] |
| 5 | `band.slider` | `{"value":35}` | ok | `band.sliderHold`, `band.sliderCompare`, `band.sliderCommit` [unsaid] |
| 6 | `grid.put` | `{"g":-1,"cell":0,"type":"VERBLAB"}` | ok | `grid.put`, `insert.makeRoom`, `chalk.rhythm` [unsaid] |
| 7 | `grid.put` | `{"g":-1,"cell":1,"type":"DELAYLAB"}` | ok | `insert.mix`, `insert.makeRoom`, `chalk.rhythm` |
| 8 | `grid.join` | `{"g":-1,"from":-1,"to":0,"kind":"all","level":100}` | ok | `insert.makeRoom`, `chalk.rhythm`, `design.genre.prog.add` [unsaid] |
| 9 | `grid.join` | `{"g":-1,"from":0,"to":1,"kind":"all","level":100}` | ok | `insert.makeRoom`, `chalk.rhythm`, `design.genre.prog.add` [unsaid] |
| 10 | `mix.limiter` | `{}` | ok | `insert.makeRoom`, `chalk.rhythm`, `design.genre.prog.add` [unsaid] |

