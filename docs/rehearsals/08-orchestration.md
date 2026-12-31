# Task 08: Orchestrating (4 Families, Register Spacing, Depth & Balance)

- **Stage (`tools/compose/stages.json`)**: `orchestration`
- **Rehearsal Harness**: [`tools/compose/rehearse-orchestration.mjs`](../../tools/compose/rehearse-orchestration.mjs)
- **Related Docs**: [`ui/docs/mixing.md`](../../ui/docs/mixing.md), [`ui/docs/effects-rack.md`](../../ui/docs/effects-rack.md)

## Task Prompt

> Orchestrate a 4-family ensemble (Violin, Cello, Flute, Clarinet, French horn, Harp) with register spacing, stereo stage panning, and a Concert Hall `VERBLAB` bus, then change your mind twice (lift Flute an octave, rebalance brass level and hall send depth). Held: Tutti climax section.

## Round 0 (Before) vs Round 1 (After)

Columns show `steps / refused / silent / unsaid / motions (travel)`.

| Scope | Task | Player | Round 0 (Before) | Round 1 (After) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| MAIN | `orchestral-four-family-arrangement` | `orchestrator` | 41 / 0 / 19 / 40 / 1 (0px) | 41 / 0 / 0 / 40 / 1 (0px) | done |
| MAIN | `orchestral-four-family-arrangement` | `arranger` | 42 / 1 / 19 / 41 / 1 (0px) | 42 / 1 / 0 / 41 / 1 (0px) | done |
| HELD | `orchestral-tutti-climax` | `orchestrator` | 41 / 0 / 19 / 40 / 1 (0px) | 41 / 0 / 0 / 40 / 1 (0px) | done |
| HELD | `orchestral-tutti-climax` | `arranger` | 41 / 0 / 19 / 40 / 1 (0px) | 41 / 0 / 0 / 40 / 1 (0px) | done |

**Aggregate across 4 takes**: Steps 165 -> 165, Refused 1 -> 1, Silent 76 -> 0, Unsaid 161 -> 161, Total Motions 4.

## Transcript Findings & Improvements Applied

### Observations, Wishes & Faults
- Round 0 exposed **19 silent steps per take** (`46%` of steps!) across `phrase.put`, `track.pan`, `track.level`, `track.send`, and `bus.add` during multi-track arrangement.
- Arranger intentionally attempted `track.send` before creating the Concert Hall bus and recovered immediately after `bus.add`.

### Code & Documentation Fixes
- Added `.next` hints on `phrase.put` (`ui/os/app/console-compose.js`) and `track.send` / master-chain hints in `C.hints('mix', ...)` (`ui/os/app/mix.js`).
- Result: `silent` dropped **19 -> 0** across all 4 takes (`19..19 -> 0`).

## Step-by-Step Round 1 Command Transcript

### [MAIN] `orchestral-four-family-arrangement` — player `orchestrator`

- **Summary**: done — 41 steps, 0 refused, 0 silent, 40 unsaid
- **Hand Friction**: motions=1, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `song.name` | `{"value":"Orchestral Study"}` | ok | `library.use`, `chalk.new`, `drum.fill` |
| 2 | `song.bpm` | `{"value":84}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `song.key` | `{"value":0}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 4 | `song.scale` | `{"value":"MAJOR"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 5 | `track.addPreset` | `{"name":"Flute, model","as":"Flute","kind":"patch"}` | ok (Added Flute) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 6 | `track.addPreset` | `{"name":"Clarinet, model","as":"Clarinet","kind":"patch"}` | ok (Added Clarinet) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 7 | `track.addPreset` | `{"name":"French horn, model","as":"Horn","kind":"patch"}` | ok (Added Horn) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 8 | `track.addPreset` | `{"name":"Harp, model","as":"Harp","kind":"patch"}` | ok (Added Harp) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 9 | `track.addPreset` | `{"name":"Violin section, model","as":"Violins","kind":"patch"}` | ok (Added Violins) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 10 | `track.addPreset` | `{"name":"Cello, model","as":"Cellos","kind":"patch"}` | ok (Added Cellos) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 11 | `track.remove` | `{"t":0}` | ok (Removed DRUMS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 12 | `track.remove` | `{"t":0}` | ok (Removed BASS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 13 | `track.remove` | `{"t":0}` | ok (Removed KEYS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 14 | `track.remove` | `{"t":0}` | ok (Removed PAD) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 15 | `track.remove` | `{"t":0}` | ok (Removed PERC) | `chalk.new`, `notation.note.put` [unsaid] |
| 16 | `track.remove` | `{"t":0}` | ok (Removed LEAD) | `chalk.new`, `notation.note.put` [unsaid] |
| 17 | `track.remove` | `{"t":0}` | ok (Removed VOICE) | `chalk.new`, `notation.note.put` [unsaid] |
| 18 | `track.remove` | `{"t":0}` | ok (Removed TEXTURE) | `chalk.new`, `notation.note.put` [unsaid] |
| 19 | `bus.add` | `{"name":"Concert Hall","type":"VERBLAB"}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 20 | `track.pan` | `{"t":0,"value":-18}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 21 | `track.pan` | `{"t":1,"value":18}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 22 | `track.pan` | `{"t":2,"value":28}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 23 | `track.pan` | `{"t":3,"value":-34}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 24 | `track.pan` | `{"t":4,"value":-26}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 25 | `track.pan` | `{"t":5,"value":24}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 26 | `track.send` | `{"t":0,"k":0,"value":28}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 27 | `track.send` | `{"t":1,"k":0,"value":28}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 28 | `track.send` | `{"t":2,"k":0,"value":42}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 29 | `track.send` | `{"t":3,"k":0,"value":30}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 30 | `track.send` | `{"t":4,"k":0,"value":22}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 31 | `track.send` | `{"t":5,"k":0,"value":18}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 32 | `phrase.put` | `{"t":0,"bar":1,"bars":2,"text":"g4@4 a4@4 b4@4 c5@4 \| d5@8 c5@8"}` | ok | `phrase.fugue`, `phrase.move`, `chalk.change` [unsaid] |
| 33 | `phrase.put` | `{"t":1,"bar":1,"bars":2,"text":"e4@8 g4@8 \| f4@8 e4@8"}` | ok | `phrase.fugue`, `phrase.move`, `chalk.change` [unsaid] |
| 34 | `phrase.put` | `{"t":2,"bar":1,"bars":2,"text":"c4@16 \| g3@16"}` | ok | `score.write`, `phrase.fugue`, `phrase.move` [unsaid] |
| 35 | `phrase.put` | `{"t":3,"bar":1,"bars":2,"text":"c4@4 e4@4 g4@4 c5@4 \| g3@4 b3@4 d4@4 g4@4"}` | ok | `score.write`, `phrase.fugue`, `phrase.move` [unsaid] |
| 36 | `phrase.put` | `{"t":4,"bar":1,"bars":2,"text":"e4@8 d4@8 \| b3@8 c4@8"}` | ok | `score.write`, `phrase.fugue`, `phrase.move` [unsaid] |
| 37 | `phrase.put` | `{"t":5,"bar":1,"bars":2,"text":"c3@16 \| g2@16"}` | ok | `score.write`, `phrase.fugue`, `phrase.move` [unsaid] |
| 38 | `phrase.move` | `{"t":0,"bar":1,"bars":2,"how":"oct","by":1}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 39 | `track.level` | `{"t":2,"value":64}` | ok | `grid.load`, `chalk.change`, `chalk.set` [unsaid] |
| 40 | `track.send` | `{"t":2,"k":0,"value":48}` | ok | `grid.load`, `chalk.change`, `chalk.set` [unsaid] |
| 41 | `track.level` | `{"t":4,"value":84}` | ok | `grid.load`, `chalk.change`, `chalk.set` [unsaid] |

### [MAIN] `orchestral-four-family-arrangement` — player `arranger`

- **Summary**: done — 42 steps, 1 refused, 0 silent, 41 unsaid
- **Hand Friction**: motions=1, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `track.send` | `{"t":0,"k":0,"value":25}` | REFUSED: No such bus | `bus.add`, `score.begin`, `library.use` |
| 2 | `song.name` | `{"value":"Orchestral Study"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `song.bpm` | `{"value":84}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 4 | `song.key` | `{"value":0}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 5 | `song.scale` | `{"value":"MAJOR"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 6 | `track.addPreset` | `{"name":"Flute, model","as":"Flute","kind":"patch"}` | ok (Added Flute) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 7 | `track.addPreset` | `{"name":"Clarinet, model","as":"Clarinet","kind":"patch"}` | ok (Added Clarinet) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 8 | `track.addPreset` | `{"name":"French horn, model","as":"Horn","kind":"patch"}` | ok (Added Horn) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 9 | `track.addPreset` | `{"name":"Harp, model","as":"Harp","kind":"patch"}` | ok (Added Harp) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 10 | `track.addPreset` | `{"name":"Violin section, model","as":"Violins","kind":"patch"}` | ok (Added Violins) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 11 | `track.addPreset` | `{"name":"Cello, model","as":"Cellos","kind":"patch"}` | ok (Added Cellos) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 12 | `track.remove` | `{"t":0}` | ok (Removed DRUMS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 13 | `track.remove` | `{"t":0}` | ok (Removed BASS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 14 | `track.remove` | `{"t":0}` | ok (Removed KEYS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 15 | `track.remove` | `{"t":0}` | ok (Removed PAD) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 16 | `track.remove` | `{"t":0}` | ok (Removed PERC) | `chalk.new`, `notation.note.put` [unsaid] |
| 17 | `track.remove` | `{"t":0}` | ok (Removed LEAD) | `chalk.new`, `notation.note.put` [unsaid] |
| 18 | `track.remove` | `{"t":0}` | ok (Removed VOICE) | `chalk.new`, `notation.note.put` [unsaid] |
| 19 | `track.remove` | `{"t":0}` | ok (Removed TEXTURE) | `chalk.new`, `notation.note.put` [unsaid] |
| 20 | `bus.add` | `{"name":"Concert Hall","type":"VERBLAB"}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 21 | `track.pan` | `{"t":0,"value":-18}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 22 | `track.pan` | `{"t":1,"value":18}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 23 | `track.pan` | `{"t":2,"value":28}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 24 | `track.pan` | `{"t":3,"value":-34}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 25 | `track.pan` | `{"t":4,"value":-26}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 26 | `track.pan` | `{"t":5,"value":24}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 27 | `track.send` | `{"t":0,"k":0,"value":28}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 28 | `track.send` | `{"t":1,"k":0,"value":28}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 29 | `track.send` | `{"t":2,"k":0,"value":42}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 30 | `track.send` | `{"t":3,"k":0,"value":30}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 31 | `track.send` | `{"t":4,"k":0,"value":22}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 32 | `track.send` | `{"t":5,"k":0,"value":18}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 33 | `phrase.put` | `{"t":0,"bar":1,"bars":2,"text":"g4@4 a4@4 b4@4 c5@4 \| d5@8 c5@8"}` | ok | `phrase.fugue`, `phrase.move`, `chalk.change` [unsaid] |
| 34 | `phrase.put` | `{"t":1,"bar":1,"bars":2,"text":"e4@8 g4@8 \| f4@8 e4@8"}` | ok | `phrase.fugue`, `phrase.move`, `chalk.change` [unsaid] |
| 35 | `phrase.put` | `{"t":2,"bar":1,"bars":2,"text":"c4@16 \| g3@16"}` | ok | `score.write`, `phrase.fugue`, `phrase.move` [unsaid] |
| 36 | `phrase.put` | `{"t":3,"bar":1,"bars":2,"text":"c4@4 e4@4 g4@4 c5@4 \| g3@4 b3@4 d4@4 g4@4"}` | ok | `score.write`, `phrase.fugue`, `phrase.move` [unsaid] |
| 37 | `phrase.put` | `{"t":4,"bar":1,"bars":2,"text":"e4@8 d4@8 \| b3@8 c4@8"}` | ok | `score.write`, `phrase.fugue`, `phrase.move` [unsaid] |
| 38 | `phrase.put` | `{"t":5,"bar":1,"bars":2,"text":"c3@16 \| g2@16"}` | ok | `score.write`, `phrase.fugue`, `phrase.move` [unsaid] |
| 39 | `phrase.move` | `{"t":0,"bar":1,"bars":2,"how":"oct","by":1}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 40 | `track.level` | `{"t":2,"value":64}` | ok | `grid.load`, `chalk.change`, `chalk.set` [unsaid] |
| 41 | `track.send` | `{"t":2,"k":0,"value":48}` | ok | `grid.load`, `chalk.change`, `chalk.set` [unsaid] |
| 42 | `track.level` | `{"t":4,"value":84}` | ok | `grid.load`, `chalk.change`, `chalk.set` [unsaid] |

### [HELD] `orchestral-tutti-climax` — player `orchestrator`

- **Summary**: done — 41 steps, 0 refused, 0 silent, 40 unsaid
- **Hand Friction**: motions=1, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `song.name` | `{"value":"Orchestral Study"}` | ok | `library.use`, `chalk.new`, `drum.fill` |
| 2 | `song.bpm` | `{"value":84}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `song.key` | `{"value":0}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 4 | `song.scale` | `{"value":"MAJOR"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 5 | `track.addPreset` | `{"name":"Flute, model","as":"Flute","kind":"patch"}` | ok (Added Flute) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 6 | `track.addPreset` | `{"name":"Clarinet, model","as":"Clarinet","kind":"patch"}` | ok (Added Clarinet) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 7 | `track.addPreset` | `{"name":"French horn, model","as":"Horn","kind":"patch"}` | ok (Added Horn) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 8 | `track.addPreset` | `{"name":"Harp, model","as":"Harp","kind":"patch"}` | ok (Added Harp) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 9 | `track.addPreset` | `{"name":"Violin section, model","as":"Violins","kind":"patch"}` | ok (Added Violins) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 10 | `track.addPreset` | `{"name":"Cello, model","as":"Cellos","kind":"patch"}` | ok (Added Cellos) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 11 | `track.remove` | `{"t":0}` | ok (Removed DRUMS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 12 | `track.remove` | `{"t":0}` | ok (Removed BASS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 13 | `track.remove` | `{"t":0}` | ok (Removed KEYS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 14 | `track.remove` | `{"t":0}` | ok (Removed PAD) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 15 | `track.remove` | `{"t":0}` | ok (Removed PERC) | `chalk.new`, `notation.note.put` [unsaid] |
| 16 | `track.remove` | `{"t":0}` | ok (Removed LEAD) | `chalk.new`, `notation.note.put` [unsaid] |
| 17 | `track.remove` | `{"t":0}` | ok (Removed VOICE) | `chalk.new`, `notation.note.put` [unsaid] |
| 18 | `track.remove` | `{"t":0}` | ok (Removed TEXTURE) | `chalk.new`, `notation.note.put` [unsaid] |
| 19 | `bus.add` | `{"name":"Concert Hall","type":"VERBLAB"}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 20 | `track.pan` | `{"t":0,"value":-18}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 21 | `track.pan` | `{"t":1,"value":18}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 22 | `track.pan` | `{"t":2,"value":28}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 23 | `track.pan` | `{"t":3,"value":-34}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 24 | `track.pan` | `{"t":4,"value":-26}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 25 | `track.pan` | `{"t":5,"value":24}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 26 | `track.send` | `{"t":0,"k":0,"value":28}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 27 | `track.send` | `{"t":1,"k":0,"value":28}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 28 | `track.send` | `{"t":2,"k":0,"value":42}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 29 | `track.send` | `{"t":3,"k":0,"value":30}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 30 | `track.send` | `{"t":4,"k":0,"value":22}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 31 | `track.send` | `{"t":5,"k":0,"value":18}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 32 | `phrase.put` | `{"t":0,"bar":1,"bars":2,"text":"g4@4 a4@4 b4@4 c5@4 \| d5@8 c5@8"}` | ok | `phrase.fugue`, `phrase.move`, `chalk.change` [unsaid] |
| 33 | `phrase.put` | `{"t":1,"bar":1,"bars":2,"text":"e4@8 g4@8 \| f4@8 e4@8"}` | ok | `phrase.fugue`, `phrase.move`, `chalk.change` [unsaid] |
| 34 | `phrase.put` | `{"t":2,"bar":1,"bars":2,"text":"c4@16 \| g3@16"}` | ok | `score.write`, `phrase.fugue`, `phrase.move` [unsaid] |
| 35 | `phrase.put` | `{"t":3,"bar":1,"bars":2,"text":"c4@4 e4@4 g4@4 c5@4 \| g3@4 b3@4 d4@4 g4@4"}` | ok | `score.write`, `phrase.fugue`, `phrase.move` [unsaid] |
| 36 | `phrase.put` | `{"t":4,"bar":1,"bars":2,"text":"e4@8 d4@8 \| b3@8 c4@8"}` | ok | `score.write`, `phrase.fugue`, `phrase.move` [unsaid] |
| 37 | `phrase.put` | `{"t":5,"bar":1,"bars":2,"text":"c3@16 \| g2@16"}` | ok | `score.write`, `phrase.fugue`, `phrase.move` [unsaid] |
| 38 | `section.add` | `{"name":"Tutti","at":1,"bars":2,"blank":true}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 39 | `cell.newNotes` | `{"k":1,"t":0,"len":32,"open":false,"notes":[{"s":0,"n":79,"l":8,"v":100},{"s":16,"n":84...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 40 | `cell.newNotes` | `{"k":1,"t":2,"len":32,"open":false,"notes":[{"s":0,"n":55,"l":16,"v":108},{"s":16,"n":6...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 41 | `cell.newNotes` | `{"k":1,"t":4,"len":32,"open":false,"notes":[{"s":0,"n":67,"l":16,"v":104},{"s":16,"n":7...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |

### [HELD] `orchestral-tutti-climax` — player `arranger`

- **Summary**: done — 41 steps, 0 refused, 0 silent, 40 unsaid
- **Hand Friction**: motions=1, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `song.name` | `{"value":"Orchestral Study"}` | ok | `library.use`, `chalk.new`, `drum.fill` |
| 2 | `song.bpm` | `{"value":84}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `song.key` | `{"value":0}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 4 | `song.scale` | `{"value":"MAJOR"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 5 | `track.addPreset` | `{"name":"Flute, model","as":"Flute","kind":"patch"}` | ok (Added Flute) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 6 | `track.addPreset` | `{"name":"Clarinet, model","as":"Clarinet","kind":"patch"}` | ok (Added Clarinet) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 7 | `track.addPreset` | `{"name":"French horn, model","as":"Horn","kind":"patch"}` | ok (Added Horn) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 8 | `track.addPreset` | `{"name":"Harp, model","as":"Harp","kind":"patch"}` | ok (Added Harp) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 9 | `track.addPreset` | `{"name":"Violin section, model","as":"Violins","kind":"patch"}` | ok (Added Violins) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 10 | `track.addPreset` | `{"name":"Cello, model","as":"Cellos","kind":"patch"}` | ok (Added Cellos) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 11 | `track.remove` | `{"t":0}` | ok (Removed DRUMS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 12 | `track.remove` | `{"t":0}` | ok (Removed BASS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 13 | `track.remove` | `{"t":0}` | ok (Removed KEYS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 14 | `track.remove` | `{"t":0}` | ok (Removed PAD) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 15 | `track.remove` | `{"t":0}` | ok (Removed PERC) | `chalk.new`, `notation.note.put` [unsaid] |
| 16 | `track.remove` | `{"t":0}` | ok (Removed LEAD) | `chalk.new`, `notation.note.put` [unsaid] |
| 17 | `track.remove` | `{"t":0}` | ok (Removed VOICE) | `chalk.new`, `notation.note.put` [unsaid] |
| 18 | `track.remove` | `{"t":0}` | ok (Removed TEXTURE) | `chalk.new`, `notation.note.put` [unsaid] |
| 19 | `bus.add` | `{"name":"Concert Hall","type":"VERBLAB"}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 20 | `track.pan` | `{"t":0,"value":-18}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 21 | `track.pan` | `{"t":1,"value":18}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 22 | `track.pan` | `{"t":2,"value":28}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 23 | `track.pan` | `{"t":3,"value":-34}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 24 | `track.pan` | `{"t":4,"value":-26}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 25 | `track.pan` | `{"t":5,"value":24}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 26 | `track.send` | `{"t":0,"k":0,"value":28}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 27 | `track.send` | `{"t":1,"k":0,"value":28}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 28 | `track.send` | `{"t":2,"k":0,"value":42}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 29 | `track.send` | `{"t":3,"k":0,"value":30}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 30 | `track.send` | `{"t":4,"k":0,"value":22}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 31 | `track.send` | `{"t":5,"k":0,"value":18}` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 32 | `phrase.put` | `{"t":0,"bar":1,"bars":2,"text":"g4@4 a4@4 b4@4 c5@4 \| d5@8 c5@8"}` | ok | `phrase.fugue`, `phrase.move`, `chalk.change` [unsaid] |
| 33 | `phrase.put` | `{"t":1,"bar":1,"bars":2,"text":"e4@8 g4@8 \| f4@8 e4@8"}` | ok | `phrase.fugue`, `phrase.move`, `chalk.change` [unsaid] |
| 34 | `phrase.put` | `{"t":2,"bar":1,"bars":2,"text":"c4@16 \| g3@16"}` | ok | `score.write`, `phrase.fugue`, `phrase.move` [unsaid] |
| 35 | `phrase.put` | `{"t":3,"bar":1,"bars":2,"text":"c4@4 e4@4 g4@4 c5@4 \| g3@4 b3@4 d4@4 g4@4"}` | ok | `score.write`, `phrase.fugue`, `phrase.move` [unsaid] |
| 36 | `phrase.put` | `{"t":4,"bar":1,"bars":2,"text":"e4@8 d4@8 \| b3@8 c4@8"}` | ok | `score.write`, `phrase.fugue`, `phrase.move` [unsaid] |
| 37 | `phrase.put` | `{"t":5,"bar":1,"bars":2,"text":"c3@16 \| g2@16"}` | ok | `score.write`, `phrase.fugue`, `phrase.move` [unsaid] |
| 38 | `section.add` | `{"name":"Tutti","at":1,"bars":2,"blank":true}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 39 | `cell.newNotes` | `{"k":1,"t":0,"len":32,"open":false,"notes":[{"s":0,"n":79,"l":8,"v":100},{"s":16,"n":84...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 40 | `cell.newNotes` | `{"k":1,"t":2,"len":32,"open":false,"notes":[{"s":0,"n":55,"l":16,"v":108},{"s":16,"n":6...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 41 | `cell.newNotes` | `{"k":1,"t":4,"len":32,"open":false,"notes":[{"s":0,"n":67,"l":16,"v":104},{"s":16,"n":7...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |

