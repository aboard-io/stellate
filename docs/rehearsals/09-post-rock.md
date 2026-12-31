# Task 09: Adding Effects to a Post-Rock Song (Labs Main Mix + Final Mix -> Reverb -> Delay)

- **Stage (`tools/compose/stages.json`)**: `post-rock`
- **Rehearsal Harness**: [`tools/compose/rehearse-post-rock.mjs`](../../tools/compose/rehearse-post-rock.mjs)
- **Related Docs**: [`ui/docs/mixing.md`](../../ui/docs/mixing.md), [`ui/docs/verblab.md`](../../ui/docs/verblab.md), [`ui/docs/delaylab.md`](../../ui/docs/delaylab.md)

## Task Prompt

> Build a post-rock song and shimmer mix using `VERBLAB` and `DELAYLAB` track inserts with Lab Main Mix (`insert.mix`), change your mind twice (reorder Delay before Reverb + automate drift with `insert.wander`, rebalance Final Mix -> Reverb -> Delay master chain). Held: Post-rock climax swell.

## Round 0 (Before) vs Round 1 (After)

Columns show `steps / refused / silent / unsaid / motions (travel)`.

| Scope | Task | Player | Round 0 (Before) | Round 1 (After) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| MAIN | `post-rock-fx-and-master-chain` | `producer` | 35 / 0 / 2 / 34 / 4 (342px) | 35 / 0 / 0 / 33 / 4 (342px) | done |
| MAIN | `post-rock-fx-and-master-chain` | `guitarist` | 36 / 1 / 2 / 35 / 4 (342px) | 36 / 1 / 0 / 34 / 4 (342px) | done |
| HELD | `post-rock-climax-swell` | `producer` | 33 / 0 / 2 / 32 / 4 (342px) | 33 / 0 / 0 / 31 / 4 (342px) | done |
| HELD | `post-rock-climax-swell` | `guitarist` | 33 / 0 / 2 / 32 / 4 (342px) | 33 / 0 / 0 / 31 / 4 (342px) | done |

**Aggregate across 4 takes**: Steps 137 -> 137, Refused 1 -> 1, Silent 8 -> 0, Unsaid 133 -> 129, Total Motions 16.

## Transcript Findings & Improvements Applied

### Observations, Wishes & Faults
- Round 0 surfaced **2 silent steps per take** (`insert.add` and `grid.put` lacked follow-up `insert.mix` / `grid.join` suggestions) plus **unsaid** gaps during master finishing (`g: -1`).
- Code inspection of `ui/os/app/mix.js` revealed a real state-preservation hazard: `goodOps` inside `mix.smart` could drop or overwrite an existing `s.mix.inserts` / `s.mix.joins` chain (`Final Mix -> Reverb -> Delay`).

### Code & Documentation Fixes
- Fixed `goodOps` in `ui/os/app/mix.js` to preserve existing `s.mix.inserts` and `s.mix.joins` during `mix.smart`.
- Added `.next` on `grid.put` (`grid.join`) and `insert.add` (`insert.mix`), `.needs` on `insert.mix`, and the `Final Mix -> Reverb -> Delay` finishing suggestion in `C.hints('mix', ...)`.
- Documented the `Final Mix -> Reverb -> Delay` master chain on `g=-1` in `ui/docs/mixing.md`.
- Result: `silent` dropped **2 -> 0** across all 4 takes and `unsaid` dropped `34 -> 33`.

## Step-by-Step Round 1 Command Transcript

### [MAIN] `post-rock-fx-and-master-chain` — player `producer`

- **Summary**: done — 35 steps, 0 refused, 0 silent, 33 unsaid
- **Hand Friction**: motions=4, travel=342px, scrolls=0, between=3, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `song.name` | `{"value":"Post-Rock Horizon"}` | ok | `library.use`, `chalk.new`, `drum.fill` |
| 2 | `song.bpm` | `{"value":112}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `song.key` | `{"value":4}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 4 | `song.scale` | `{"value":"MINOR"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 5 | `track.addPreset` | `{"name":"Electric guitar, model","as":"Guitar","kind":"patch"}` | ok (Added Guitar) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 6 | `track.addPreset` | `{"name":"Tine piano, model","as":"Keys","kind":"patch"}` | ok (Added Keys) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 7 | `track.addPreset` | `{"name":"Picked bass, model","as":"Bass","kind":"patch"}` | ok (Added Bass) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 8 | `track.addPreset` | `{"name":"Acoustic kit, sampled","as":"Drums","kind":"kit"}` | ok (Added Drums) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 9 | `track.remove` | `{"t":0}` | ok (Removed DRUMS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 10 | `track.remove` | `{"t":0}` | ok (Removed BASS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 11 | `track.remove` | `{"t":0}` | ok (Removed KEYS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 12 | `track.remove` | `{"t":0}` | ok (Removed PAD) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 13 | `track.remove` | `{"t":0}` | ok (Removed PERC) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 14 | `track.remove` | `{"t":0}` | ok (Removed LEAD) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 15 | `track.remove` | `{"t":0}` | ok (Removed VOICE) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 16 | `track.remove` | `{"t":0}` | ok (Removed TEXTURE) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 17 | `phrase.put` | `{"t":0,"bar":1,"bars":2,"text":"e4@4 b4@4 g5@4 f#5@4 \| e5@8 d5@8"}` | ok | `phrase.fugue`, `phrase.move`, `chalk.change` [unsaid] |
| 18 | `phrase.put` | `{"t":1,"bar":1,"bars":2,"text":"[e4,g4,b4]@16 \| [c4,e4,g4]@16"}` | ok | `phrase.fugue`, `phrase.move`, `chalk.change` [unsaid] |
| 19 | `phrase.put` | `{"t":2,"bar":1,"bars":2,"text":"e2@8 e2@8 \| c2@8 d2@8"}` | ok | `score.write`, `phrase.fugue`, `phrase.move` [unsaid] |
| 20 | `insert.add` | `{"t":0,"type":"VERBLAB"}` | ok | `insert.mix`, `insert.makeRoom`, `mix.smart` [unsaid] |
| 21 | `insert.add` | `{"t":0,"type":"DELAYLAB"}` | ok | `insert.mix`, `insert.makeRoom`, `mix.smart` [unsaid] |
| 22 | `insert.mix` | `{"t":0,"slot":0,"value":48}` | ok | `insert.makeRoom`, `mix.smart`, `grid.load` [unsaid] |
| 23 | `insert.mix` | `{"t":0,"slot":1,"value":42}` | ok | `insert.makeRoom`, `mix.smart`, `grid.load` [unsaid] |
| 24 | `grid.put` | `{"g":-1,"cell":0,"type":"VERBLAB"}` | ok | `grid.put`, `insert.makeRoom`, `mix.smart` [unsaid] |
| 25 | `grid.put` | `{"g":-1,"cell":1,"type":"DELAYLAB"}` | ok | `insert.mix`, `insert.makeRoom`, `mix.smart` |
| 26 | `grid.join` | `{"g":-1,"from":-1,"to":0,"kind":"all","level":100}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 27 | `grid.join` | `{"g":-1,"from":0,"to":1,"kind":"all","level":100}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 28 | `insert.mix` | `{"g":-1,"slot":0,"value":24}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 29 | `insert.mix` | `{"g":-1,"slot":1,"value":18}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 30 | `insert.move` | `{"t":0,"slot":1,"to":0}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 31 | `insert.mix` | `{"t":0,"slot":0,"value":36}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 32 | `insert.mix` | `{"t":0,"slot":1,"value":58}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 33 | `insert.wander` | `{"t":0,"slot":1,"seed":42}` | ok (VERBLAB on Guitar moves: one round a pattern, 32) | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 34 | `insert.mix` | `{"g":-1,"slot":0,"value":20}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 35 | `insert.mix` | `{"g":-1,"slot":1,"value":25}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |

### [MAIN] `post-rock-fx-and-master-chain` — player `guitarist`

- **Summary**: done — 36 steps, 1 refused, 0 silent, 34 unsaid
- **Hand Friction**: motions=4, travel=342px, scrolls=0, between=3, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `insert.mix` | `{"t":0,"slot":0,"value":50}` | REFUSED: No insert in that slot | `insert.add`, `score.begin`, `library.use` |
| 2 | `song.name` | `{"value":"Post-Rock Horizon"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `song.bpm` | `{"value":112}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 4 | `song.key` | `{"value":4}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 5 | `song.scale` | `{"value":"MINOR"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 6 | `track.addPreset` | `{"name":"Electric guitar, model","as":"Guitar","kind":"patch"}` | ok (Added Guitar) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 7 | `track.addPreset` | `{"name":"Tine piano, model","as":"Keys","kind":"patch"}` | ok (Added Keys) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 8 | `track.addPreset` | `{"name":"Picked bass, model","as":"Bass","kind":"patch"}` | ok (Added Bass) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 9 | `track.addPreset` | `{"name":"Acoustic kit, sampled","as":"Drums","kind":"kit"}` | ok (Added Drums) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 10 | `track.remove` | `{"t":0}` | ok (Removed DRUMS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 11 | `track.remove` | `{"t":0}` | ok (Removed BASS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 12 | `track.remove` | `{"t":0}` | ok (Removed KEYS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 13 | `track.remove` | `{"t":0}` | ok (Removed PAD) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 14 | `track.remove` | `{"t":0}` | ok (Removed PERC) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 15 | `track.remove` | `{"t":0}` | ok (Removed LEAD) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 16 | `track.remove` | `{"t":0}` | ok (Removed VOICE) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 17 | `track.remove` | `{"t":0}` | ok (Removed TEXTURE) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 18 | `phrase.put` | `{"t":0,"bar":1,"bars":2,"text":"e4@4 b4@4 g5@4 f#5@4 \| e5@8 d5@8"}` | ok | `phrase.fugue`, `phrase.move`, `chalk.change` [unsaid] |
| 19 | `phrase.put` | `{"t":1,"bar":1,"bars":2,"text":"[e4,g4,b4]@16 \| [c4,e4,g4]@16"}` | ok | `phrase.fugue`, `phrase.move`, `chalk.change` [unsaid] |
| 20 | `phrase.put` | `{"t":2,"bar":1,"bars":2,"text":"e2@8 e2@8 \| c2@8 d2@8"}` | ok | `score.write`, `phrase.fugue`, `phrase.move` [unsaid] |
| 21 | `insert.add` | `{"t":0,"type":"VERBLAB"}` | ok | `insert.mix`, `insert.makeRoom`, `mix.smart` [unsaid] |
| 22 | `insert.add` | `{"t":0,"type":"DELAYLAB"}` | ok | `insert.mix`, `insert.makeRoom`, `mix.smart` [unsaid] |
| 23 | `insert.mix` | `{"t":0,"slot":0,"value":48}` | ok | `insert.makeRoom`, `mix.smart`, `grid.load` [unsaid] |
| 24 | `insert.mix` | `{"t":0,"slot":1,"value":42}` | ok | `insert.makeRoom`, `mix.smart`, `grid.load` [unsaid] |
| 25 | `grid.put` | `{"g":-1,"cell":0,"type":"VERBLAB"}` | ok | `grid.put`, `insert.makeRoom`, `mix.smart` [unsaid] |
| 26 | `grid.put` | `{"g":-1,"cell":1,"type":"DELAYLAB"}` | ok | `insert.mix`, `insert.makeRoom`, `mix.smart` |
| 27 | `grid.join` | `{"g":-1,"from":-1,"to":0,"kind":"all","level":100}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 28 | `grid.join` | `{"g":-1,"from":0,"to":1,"kind":"all","level":100}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 29 | `insert.mix` | `{"g":-1,"slot":0,"value":24}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 30 | `insert.mix` | `{"g":-1,"slot":1,"value":18}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 31 | `insert.move` | `{"t":0,"slot":1,"to":0}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 32 | `insert.mix` | `{"t":0,"slot":0,"value":36}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 33 | `insert.mix` | `{"t":0,"slot":1,"value":58}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 34 | `insert.wander` | `{"t":0,"slot":1,"seed":42}` | ok (VERBLAB on Guitar moves: one round a pattern, 32) | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 35 | `insert.mix` | `{"g":-1,"slot":0,"value":20}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 36 | `insert.mix` | `{"g":-1,"slot":1,"value":25}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |

### [HELD] `post-rock-climax-swell` — player `producer`

- **Summary**: done — 33 steps, 0 refused, 0 silent, 31 unsaid
- **Hand Friction**: motions=4, travel=342px, scrolls=0, between=3, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `song.name` | `{"value":"Post-Rock Horizon"}` | ok | `library.use`, `chalk.new`, `drum.fill` |
| 2 | `song.bpm` | `{"value":112}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `song.key` | `{"value":4}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 4 | `song.scale` | `{"value":"MINOR"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 5 | `track.addPreset` | `{"name":"Electric guitar, model","as":"Guitar","kind":"patch"}` | ok (Added Guitar) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 6 | `track.addPreset` | `{"name":"Tine piano, model","as":"Keys","kind":"patch"}` | ok (Added Keys) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 7 | `track.addPreset` | `{"name":"Picked bass, model","as":"Bass","kind":"patch"}` | ok (Added Bass) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 8 | `track.addPreset` | `{"name":"Acoustic kit, sampled","as":"Drums","kind":"kit"}` | ok (Added Drums) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 9 | `track.remove` | `{"t":0}` | ok (Removed DRUMS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 10 | `track.remove` | `{"t":0}` | ok (Removed BASS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 11 | `track.remove` | `{"t":0}` | ok (Removed KEYS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 12 | `track.remove` | `{"t":0}` | ok (Removed PAD) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 13 | `track.remove` | `{"t":0}` | ok (Removed PERC) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 14 | `track.remove` | `{"t":0}` | ok (Removed LEAD) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 15 | `track.remove` | `{"t":0}` | ok (Removed VOICE) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 16 | `track.remove` | `{"t":0}` | ok (Removed TEXTURE) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 17 | `phrase.put` | `{"t":0,"bar":1,"bars":2,"text":"e4@4 b4@4 g5@4 f#5@4 \| e5@8 d5@8"}` | ok | `phrase.fugue`, `phrase.move`, `chalk.change` [unsaid] |
| 18 | `phrase.put` | `{"t":1,"bar":1,"bars":2,"text":"[e4,g4,b4]@16 \| [c4,e4,g4]@16"}` | ok | `phrase.fugue`, `phrase.move`, `chalk.change` [unsaid] |
| 19 | `phrase.put` | `{"t":2,"bar":1,"bars":2,"text":"e2@8 e2@8 \| c2@8 d2@8"}` | ok | `score.write`, `phrase.fugue`, `phrase.move` [unsaid] |
| 20 | `insert.add` | `{"t":0,"type":"VERBLAB"}` | ok | `insert.mix`, `insert.makeRoom`, `mix.smart` [unsaid] |
| 21 | `insert.add` | `{"t":0,"type":"DELAYLAB"}` | ok | `insert.mix`, `insert.makeRoom`, `mix.smart` [unsaid] |
| 22 | `insert.mix` | `{"t":0,"slot":0,"value":48}` | ok | `insert.makeRoom`, `mix.smart`, `grid.load` [unsaid] |
| 23 | `insert.mix` | `{"t":0,"slot":1,"value":42}` | ok | `insert.makeRoom`, `mix.smart`, `grid.load` [unsaid] |
| 24 | `grid.put` | `{"g":-1,"cell":0,"type":"VERBLAB"}` | ok | `grid.put`, `insert.makeRoom`, `mix.smart` [unsaid] |
| 25 | `grid.put` | `{"g":-1,"cell":1,"type":"DELAYLAB"}` | ok | `insert.mix`, `insert.makeRoom`, `mix.smart` |
| 26 | `grid.join` | `{"g":-1,"from":-1,"to":0,"kind":"all","level":100}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 27 | `grid.join` | `{"g":-1,"from":0,"to":1,"kind":"all","level":100}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 28 | `insert.mix` | `{"g":-1,"slot":0,"value":24}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 29 | `insert.mix` | `{"g":-1,"slot":1,"value":18}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 30 | `section.add` | `{"name":"Climax","at":1,"bars":4,"blank":true}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 31 | `insert.add` | `{"t":0,"type":"FUZZLAB"}` | ok | `insert.mix`, `insert.makeRoom`, `mix.smart` [unsaid] |
| 32 | `insert.mix` | `{"g":-1,"slot":0,"value":34}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 33 | `insert.mix` | `{"g":-1,"slot":1,"value":26}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |

### [HELD] `post-rock-climax-swell` — player `guitarist`

- **Summary**: done — 33 steps, 0 refused, 0 silent, 31 unsaid
- **Hand Friction**: motions=4, travel=342px, scrolls=0, between=3, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `song.name` | `{"value":"Post-Rock Horizon"}` | ok | `library.use`, `chalk.new`, `drum.fill` |
| 2 | `song.bpm` | `{"value":112}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `song.key` | `{"value":4}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 4 | `song.scale` | `{"value":"MINOR"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 5 | `track.addPreset` | `{"name":"Electric guitar, model","as":"Guitar","kind":"patch"}` | ok (Added Guitar) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 6 | `track.addPreset` | `{"name":"Tine piano, model","as":"Keys","kind":"patch"}` | ok (Added Keys) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 7 | `track.addPreset` | `{"name":"Picked bass, model","as":"Bass","kind":"patch"}` | ok (Added Bass) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 8 | `track.addPreset` | `{"name":"Acoustic kit, sampled","as":"Drums","kind":"kit"}` | ok (Added Drums) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 9 | `track.remove` | `{"t":0}` | ok (Removed DRUMS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 10 | `track.remove` | `{"t":0}` | ok (Removed BASS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 11 | `track.remove` | `{"t":0}` | ok (Removed KEYS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 12 | `track.remove` | `{"t":0}` | ok (Removed PAD) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 13 | `track.remove` | `{"t":0}` | ok (Removed PERC) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 14 | `track.remove` | `{"t":0}` | ok (Removed LEAD) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 15 | `track.remove` | `{"t":0}` | ok (Removed VOICE) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 16 | `track.remove` | `{"t":0}` | ok (Removed TEXTURE) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 17 | `phrase.put` | `{"t":0,"bar":1,"bars":2,"text":"e4@4 b4@4 g5@4 f#5@4 \| e5@8 d5@8"}` | ok | `phrase.fugue`, `phrase.move`, `chalk.change` [unsaid] |
| 18 | `phrase.put` | `{"t":1,"bar":1,"bars":2,"text":"[e4,g4,b4]@16 \| [c4,e4,g4]@16"}` | ok | `phrase.fugue`, `phrase.move`, `chalk.change` [unsaid] |
| 19 | `phrase.put` | `{"t":2,"bar":1,"bars":2,"text":"e2@8 e2@8 \| c2@8 d2@8"}` | ok | `score.write`, `phrase.fugue`, `phrase.move` [unsaid] |
| 20 | `insert.add` | `{"t":0,"type":"VERBLAB"}` | ok | `insert.mix`, `insert.makeRoom`, `mix.smart` [unsaid] |
| 21 | `insert.add` | `{"t":0,"type":"DELAYLAB"}` | ok | `insert.mix`, `insert.makeRoom`, `mix.smart` [unsaid] |
| 22 | `insert.mix` | `{"t":0,"slot":0,"value":48}` | ok | `insert.makeRoom`, `mix.smart`, `grid.load` [unsaid] |
| 23 | `insert.mix` | `{"t":0,"slot":1,"value":42}` | ok | `insert.makeRoom`, `mix.smart`, `grid.load` [unsaid] |
| 24 | `grid.put` | `{"g":-1,"cell":0,"type":"VERBLAB"}` | ok | `grid.put`, `insert.makeRoom`, `mix.smart` [unsaid] |
| 25 | `grid.put` | `{"g":-1,"cell":1,"type":"DELAYLAB"}` | ok | `insert.mix`, `insert.makeRoom`, `mix.smart` |
| 26 | `grid.join` | `{"g":-1,"from":-1,"to":0,"kind":"all","level":100}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 27 | `grid.join` | `{"g":-1,"from":0,"to":1,"kind":"all","level":100}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 28 | `insert.mix` | `{"g":-1,"slot":0,"value":24}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 29 | `insert.mix` | `{"g":-1,"slot":1,"value":18}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 30 | `section.add` | `{"name":"Climax","at":1,"bars":4,"blank":true}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 31 | `insert.add` | `{"t":0,"type":"FUZZLAB"}` | ok | `insert.mix`, `insert.makeRoom`, `mix.smart` [unsaid] |
| 32 | `insert.mix` | `{"g":-1,"slot":0,"value":34}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |
| 33 | `insert.mix` | `{"g":-1,"slot":1,"value":26}` | ok | `insert.makeRoom`, `mix.smart`, `chalk.change` [unsaid] |

