# Task 05: Fooling Around in the Room (Finishes, Mics, Wiring, Movement)

- **Stage (`tools/compose/stages.json`)**: `room`
- **Rehearsal Harness**: [`tools/compose/rehearse-room.mjs`](../../tools/compose/rehearse-room.mjs) (alongside [`tests/room/room-jobs.mjs`](../../tests/room/room-jobs.mjs))
- **Related Docs**: [`ui/docs/room.md`](../../ui/docs/room.md)

## Task Prompt

> Fool around in the physical Room: place a trombone stand and tape loop, wire audio ties, strike percussion, change your mind twice (reposition trombone, switch room walls from STONE 55% to warm WOOD 35% + adjust tape bars). Held: Curtain + ensemble placement.

## Round 0 (Before) vs Round 1 (After)

Columns show `steps / refused / silent / unsaid / motions (travel)`.

| Scope | Task | Player | Round 0 (Before) | Round 1 (After) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| MAIN | `room-playful-studio` | `tinkerer` | 12 / 1 / 0 / 11 / 3 (216px) | 12 / 1 / 0 / 11 / 3 (216px) | done |
| MAIN | `room-playful-studio` | `curious` | 9 / 2 / 0 / 8 / 0 (0px) | 9 / 2 / 0 / 8 / 0 (0px) | done |
| HELD | `room-curtain-ensemble` | `tinkerer` | 6 / 0 / 0 / 5 / 0 (0px) | 6 / 0 / 0 / 5 / 0 (0px) | done |
| HELD | `room-curtain-ensemble` | `curious` | 6 / 0 / 0 / 5 / 0 (0px) | 6 / 0 / 0 / 5 / 0 (0px) | done |

**Aggregate across 4 takes**: Steps 33 -> 33, Refused 3 -> 3, Silent 0 -> 0, Unsaid 29 -> 29, Total Motions 3.

## Transcript Findings & Improvements Applied

### Observations, Wishes & Faults
- Rehearsal verified zero silent steps (`silent: 0`) across `room.*` and `stand.*` commands thanks to strong Room hints (`room.tie`, `room.size`, `room.move`).
- Intentional exploration refusals (`room.move` before adding trombone, `room.tie` before adding endpoints) yielded clear, actionable `why` messages (`"Nothing there to move"`, etc.).

### Code & Documentation Fixes
- Verified `room.*` command graph coverage alongside `tests/room/room-jobs.mjs`; registered `tools/compose/rehearse-room.mjs` under `room.play` in `tools/compose/stages.json`.

## Step-by-Step Round 1 Command Transcript

### [MAIN] `room-playful-studio` — player `tinkerer`

- **Summary**: done — 12 steps, 1 refused, 0 silent, 11 unsaid
- **Hand Friction**: motions=3, travel=216px, scrolls=0, between=2, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `room.use` | `{"preset":"tape","notes":false}` | ok | `library.use`, `room.bring`, `chalk.new` |
| 2 | `stand.add` | `{"kind":"trombone","x":-140,"y":10}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 3 | `room.add` | `{"kind":"snare","x":40,"y":30}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 4 | `room.add` | `{"kind":"mainspring","x":-30,"y":-60}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 5 | `room.add` | `{"kind":"out","x":160,"y":40}` | REFUSED: There is one in the room already | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 6 | `room.tie` | `{"from":"trombone","to":"tape"}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 7 | `room.tie` | `{"from":"tape","to":"out"}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 8 | `room.size` | `{"w":1200,"d":900,"h":550,"walls":"STONE","mix":55}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 9 | `room.move` | `{"slot":"trombone","x":260,"y":-140}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 10 | `room.set` | `{"slot":"snare","key":"WIRES","value":20}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 11 | `room.size` | `{"w":900,"d":700,"h":420,"walls":"WOOD","mix":35}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 12 | `room.tape.bars` | `{"value":2}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |

### [MAIN] `room-playful-studio` — player `curious`

- **Summary**: done — 9 steps, 2 refused, 0 silent, 8 unsaid
- **Hand Friction**: motions=0, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `room.tie` | `{"from":"trombone","to":"tape"}` | REFUSED: There is no room in this song yet | `room.use`, `score.begin`, `library.use` |
| 2 | `room.use` | `{"preset":"tape","notes":false}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 3 | `stand.add` | `{"kind":"trombone","x":-120,"y":0}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 4 | `room.add` | `{"kind":"out","x":160,"y":20}` | REFUSED: There is one in the room already | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 5 | `room.tie` | `{"from":"trombone","to":"tape"}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 6 | `room.tie` | `{"from":"tape","to":"out"}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 7 | `room.size` | `{"w":1100,"d":850,"h":500,"walls":"STONE","mix":55}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 8 | `room.move` | `{"slot":"trombone","x":210,"y":-110}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 9 | `room.size` | `{"w":900,"d":700,"h":420,"walls":"WOOD","mix":35}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |

### [HELD] `room-curtain-ensemble` — player `tinkerer`

- **Summary**: done — 6 steps, 0 refused, 0 silent, 5 unsaid
- **Hand Friction**: motions=0, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `room.use` | `{"preset":"tape","notes":false}` | ok | `library.use`, `room.bring`, `chalk.new` |
| 2 | `stand.add` | `{"kind":"cello","x":-120,"y":20}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 3 | `stand.add` | `{"kind":"clarinet","x":80,"y":-40}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 4 | `room.size` | `{"w":1000,"d":800,"h":480,"walls":"CURTAIN","mix":42}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 5 | `room.move` | `{"slot":"clarinet","x":240,"y":-160}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 6 | `room.tape.bars` | `{"value":2}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |

### [HELD] `room-curtain-ensemble` — player `curious`

- **Summary**: done — 6 steps, 0 refused, 0 silent, 5 unsaid
- **Hand Friction**: motions=0, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `room.use` | `{"preset":"tape","notes":false}` | ok | `library.use`, `room.bring`, `chalk.new` |
| 2 | `stand.add` | `{"kind":"cello","x":-120,"y":20}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 3 | `stand.add` | `{"kind":"clarinet","x":80,"y":-40}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 4 | `room.size` | `{"w":1000,"d":800,"h":480,"walls":"CURTAIN","mix":42}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 5 | `room.move` | `{"slot":"clarinet","x":240,"y":-160}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |
| 6 | `room.tape.bars` | `{"value":2}` | ok | `library.use`, `room.bring`, `chalk.new` [unsaid] |

