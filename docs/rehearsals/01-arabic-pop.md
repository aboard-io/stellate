# Task 01: Arabic Pop Song (D Hijaz -> D Bayati)

- **Stage (`tools/compose/stages.json`)**: `layali`
- **Rehearsal Harness**: [`tools/compose/rehearse-arabic-pop.mjs`](../../tools/compose/rehearse-arabic-pop.mjs) (alongside [`tools/compose/layali.cjs`](../../tools/compose/layali.cjs), [`tools/compose/layali-bayati.cjs`](../../tools/compose/layali-bayati.cjs), [`tools/compose/layali-strings.cjs`](../../tools/compose/layali-strings.cjs), [`tools/compose/bayati-solo.cjs`](../../tools/compose/bayati-solo.cjs), [`tools/compose/bayati-courtyard.cjs`](../../tools/compose/bayati-courtyard.cjs))
- **Related Docs**: [`ui/docs/theory.md`](../../ui/docs/theory.md), [`ui/docs/mixing.md`](../../ui/docs/mixing.md), [`docs/STELLATE88.md`](../../docs/STELLATE88.md)

## Task Prompt

> Compose an Arabic pop song moving from D Hijaz to D Bayati with world drums (Darbuka), sub bass, Oud, Qanun, and Ney across Verse/Chorus/Bridge sections, changing your mind twice on section balance and oud/ney melodies + DROPIFY transition. Held: Courtyard Strings.

## Round 0 (Before) vs Round 1 (After)

Columns show `steps / refused / silent / unsaid / motions (travel)`.

| Scope | Task | Player | Round 0 (Before) | Round 1 (After) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| MAIN | `arabic-pop-hijaz-to-bayati` | `producer` | 36 / 0 / 2 / 35 / 3 (300px) | 36 / 0 / 0 / 35 / 3 (300px) | done |
| MAIN | `arabic-pop-hijaz-to-bayati` | `arranger` | 22 / 1 / 2 / 21 / 0 (0px) | 22 / 1 / 0 / 21 / 0 (0px) | done |
| HELD | `arabic-pop-strings-courtyard` | `producer` | 15 / 0 / 2 / 14 / 0 (0px) | 15 / 0 / 0 / 14 / 0 (0px) | done |
| HELD | `arabic-pop-strings-courtyard` | `arranger` | 15 / 0 / 2 / 14 / 0 (0px) | 15 / 0 / 0 / 14 / 0 (0px) | done |

**Aggregate across 4 takes**: Steps 88 -> 88, Refused 1 -> 1, Silent 8 -> 0, Unsaid 84 -> 84, Total Motions 3.

## Transcript Findings & Improvements Applied

### Observations, Wishes & Faults
- Round 0 showed 2 silent steps per take (`silent: 2 -> 0` in Round 1) when entering section/mix tweaks without follow-up mix hints.
- Arranger intentionally tested `insert.makeRoom` on track 0 before creating the kick/bass pair, getting a clear refusal and recovering once the ensemble was built.
- Hand friction (`3 motions`, `300 px travel`, `2 between` on `producer`) comes cleanly from switching among the 3 surface buttons (`layali.hijaz`, `layali.bayati`, `layali.duck`).

### Code & Documentation Fixes
- Added `C.hints('mix', ...)` track-send and master-chain next steps (`ui/os/app/mix.js`), eliminating the 2 silent steps across all 4 takes (`silent: 2 -> 0`).

## Step-by-Step Round 1 Command Transcript

### [MAIN] `arabic-pop-hijaz-to-bayati` — player `producer`

- **Summary**: done — 36 steps, 0 refused, 0 silent, 35 unsaid
- **Hand Friction**: motions=3, travel=300px, scrolls=0, between=2, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `song.name` | `{"value":"Layali Rehearsal"}` | ok | `library.use`, `chalk.new`, `drum.fill` |
| 2 | `song.bpm` | `{"value":126}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `scale.write` | `{"text":"D Hijaz"}` | ok (The song is in D phrygian dominant. Its chords a) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 4 | `track.addPreset` | `{"name":"World kit, model","as":"Darbuka","kind":"kit"}` | ok (Added Darbuka) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 5 | `track.addPreset` | `{"name":"Boom sub bass","as":"Sub","kind":"patch"}` | ok (Added Sub) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 6 | `track.addPreset` | `{"name":"Oud, model","as":"Oud","kind":"patch"}` | ok (Added Oud) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 7 | `track.addPreset` | `{"name":"Qanun, model","as":"Qanun","kind":"patch"}` | ok (Added Qanun) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 8 | `track.addPreset` | `{"name":"Ney, model","as":"Ney","kind":"patch"}` | ok (Added Ney) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 9 | `track.remove` | `{"t":0}` | ok (Removed DRUMS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 10 | `track.remove` | `{"t":0}` | ok (Removed BASS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 11 | `track.remove` | `{"t":0}` | ok (Removed KEYS) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 12 | `track.remove` | `{"t":0}` | ok (Removed PAD) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 13 | `track.remove` | `{"t":0}` | ok (Removed PERC) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 14 | `track.remove` | `{"t":0}` | ok (Removed LEAD) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 15 | `track.remove` | `{"t":0}` | ok (Removed VOICE) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 16 | `track.remove` | `{"t":0}` | ok (Removed TEXTURE) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 17 | `section.add` | `{"name":"Balcony","at":0,"bars":4,"blank":true}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 18 | `section.add` | `{"name":"Call","at":1,"bars":4,"blank":true}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 19 | `section.add` | `{"name":"Closer","at":2,"bars":4,"blank":true}` | ok | `score.write`, `library.use`, `chalk.new` [unsaid] |
| 20 | `section.add` | `{"name":"Drop","at":3,"bars":4,"blank":true}` | ok | `score.write`, `library.use`, `chalk.new` [unsaid] |
| 21 | `bus.add` | `{"name":"Courtyard","type":"VERBLAB"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 22 | `bus.add` | `{"name":"After dark","type":"DELAYLAB"}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 23 | `track.pan` | `{"t":2,"value":-12}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 24 | `track.pan` | `{"t":3,"value":22}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 25 | `track.send` | `{"t":2,"k":0,"value":14}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 26 | `track.send` | `{"t":4,"k":0,"value":20}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 27 | `track.send` | `{"t":4,"k":1,"value":8}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 28 | `insert.makeRoom` | `{"t":1,"key":0,"keyPad":0}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 29 | `cell.newNotes` | `{"k":0,"t":0,"len":64,"open":false,"notes":[{"s":0,"n":0,"l":1,"v":116},{"s":4,"n":1,"l...` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 30 | `cell.newNotes` | `{"k":3,"t":1,"len":64,"open":false,"notes":[{"s":0,"n":38,"l":6,"v":112},{"s":8,"n":38,...` | ok | `chalk.change`, `chalk.set`, `notation.vary` [unsaid] |
| 31 | `cell.newNotes` | `{"k":0,"t":2,"len":64,"open":false,"notes":[{"s":0,"n":62,"l":3,"v":112},{"s":4,"n":66,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 32 | `cell.newNotes` | `{"k":3,"t":3,"len":64,"open":false,"notes":[{"s":0,"n":74,"l":2,"v":102},{"s":4,"n":75,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 33 | `scale.write` | `{"text":"D Bayati"}` | ok (The song is in D minor. Its chords and notes wen) | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 34 | `cell.newNotes` | `{"k":0,"t":2,"len":64,"open":false,"notes":[{"s":0,"n":62,"l":3,"v":110},{"s":3,"n":64,...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 35 | `cell.newNotes` | `{"k":3,"t":4,"len":64,"open":false,"notes":[{"s":0,"n":69,"l":4,"v":98},{"s":4,"n":67,"...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |
| 36 | `section.transition` | `{"k":2,"mode":"DROPIFY"}` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |

### [MAIN] `arabic-pop-hijaz-to-bayati` — player `arranger`

- **Summary**: done — 22 steps, 1 refused, 0 silent, 21 unsaid
- **Hand Friction**: motions=0, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `insert.makeRoom` | `{"t":0}` | REFUSED: No drum track has a kick. Say which track to make room for: key=0 | `score.begin`, `library.use`, `chalk.new` |
| 2 | `song.bpm` | `{"value":126}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `scale.write` | `{"text":"D Hijaz"}` | ok (The song is in D phrygian dominant. Its chords a) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 4 | `track.addPreset` | `{"name":"World kit, model","as":"Darbuka","kind":"kit"}` | ok (Added Darbuka) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 5 | `track.addPreset` | `{"name":"Boom sub bass","as":"Sub","kind":"patch"}` | ok (Added Sub) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 6 | `track.addPreset` | `{"name":"Oud, model","as":"Oud","kind":"patch"}` | ok (Added Oud) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 7 | `track.addPreset` | `{"name":"Qanun, model","as":"Qanun","kind":"patch"}` | ok (Added Qanun) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 8 | `track.addPreset` | `{"name":"Ney, model","as":"Ney","kind":"patch"}` | ok (Added Ney) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 9 | `section.add` | `{"name":"Balcony","at":0,"bars":4,"blank":true}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 10 | `section.add` | `{"name":"Call","at":1,"bars":4,"blank":true}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 11 | `section.add` | `{"name":"Closer","at":2,"bars":4,"blank":true}` | ok | `score.write`, `library.use`, `chalk.new` [unsaid] |
| 12 | `section.add` | `{"name":"Drop","at":3,"bars":4,"blank":true}` | ok | `score.write`, `library.use`, `chalk.new` [unsaid] |
| 13 | `bus.add` | `{"name":"Courtyard","type":"VERBLAB"}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 14 | `bus.add` | `{"name":"After dark","type":"DELAYLAB"}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 15 | `insert.makeRoom` | `{"t":9,"key":8,"keyPad":0}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 16 | `cell.newNotes` | `{"k":0,"t":8,"len":64,"open":false,"notes":[{"s":0,"n":0,"l":1,"v":110},{"s":4,"n":0,"l...` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 17 | `cell.newNotes` | `{"k":3,"t":9,"len":64,"open":false,"notes":[{"s":0,"n":38,"l":6,"v":110},{"s":8,"n":38,...` | ok | `chalk.change`, `chalk.set`, `notation.vary` [unsaid] |
| 18 | `cell.newNotes` | `{"k":0,"t":10,"len":64,"open":false,"notes":[{"s":0,"n":62,"l":3,"v":100},{"s":4,"n":66...` | ok | `mix.smart`, `track.send`, `grid.load` [unsaid] |
| 19 | `cell.newNotes` | `{"k":3,"t":11,"len":64,"open":false,"notes":[{"s":0,"n":74,"l":3,"v":98},{"s":4,"n":75,...` | ok | `mix.smart`, `track.send`, `grid.load` [unsaid] |
| 20 | `scale.write` | `{"text":"D Bayati"}` | ok (The song is in D minor. Its chords and notes wen) | `mix.smart`, `track.send`, `grid.load` [unsaid] |
| 21 | `cell.newNotes` | `{"k":0,"t":10,"len":64,"open":false,"notes":[{"s":0,"n":62,"l":2,"v":102},{"s":4,"n":64...` | ok | `mix.smart`, `track.send`, `grid.load` [unsaid] |
| 22 | `section.transition` | `{"k":2,"mode":"DROPIFY"}` | ok | `mix.smart`, `track.send`, `grid.load` [unsaid] |

### [HELD] `arabic-pop-strings-courtyard` — player `producer`

- **Summary**: done — 15 steps, 0 refused, 0 silent, 14 unsaid
- **Hand Friction**: motions=0, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `song.bpm` | `{"value":124}` | ok | `library.use`, `chalk.new`, `drum.fill` |
| 2 | `scale.write` | `{"text":"D Bayati"}` | ok (The song is in D minor. Its chords and notes wen) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `track.addPreset` | `{"name":"World kit, model","as":"Darbuka","kind":"kit"}` | ok (Added Darbuka) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 4 | `track.addPreset` | `{"name":"Oud, model","as":"Oud","kind":"patch"}` | ok (Added Oud) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 5 | `track.addPreset` | `{"name":"Violin section, model","as":"Violins","kind":"patch"}` | ok (Added Violins) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 6 | `track.addPreset` | `{"name":"Mezzo-soprano, sung","as":"Ya leil","kind":"patch"}` | ok (Added Ya leil) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 7 | `bus.add` | `{"name":"Courtyard","type":"VERBLAB"}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 8 | `section.add` | `{"name":"Intro","at":0,"bars":4,"blank":true}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 9 | `section.add` | `{"name":"Lift","at":1,"bars":4,"blank":true}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 10 | `section.transition` | `{"k":1,"mode":"TAKEOFF"}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 11 | `track.send` | `{"t":10,"k":0,"value":26}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 12 | `track.send` | `{"t":11,"k":0,"value":20}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 13 | `cell.newNotes` | `{"k":0,"t":9,"len":64,"open":false,"notes":[{"s":0,"n":62,"l":4,"v":105},{"s":4,"n":64,...` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 14 | `cell.newNotes` | `{"k":1,"t":10,"len":64,"open":false,"notes":[{"s":0,"n":74,"l":8,"v":96},{"s":8,"n":72,...` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 15 | `cell.newNotes` | `{"k":1,"t":11,"len":64,"open":false,"notes":[{"s":0,"n":69,"l":4,"v":92,"w":"ya"},{"s":...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |

### [HELD] `arabic-pop-strings-courtyard` — player `arranger`

- **Summary**: done — 15 steps, 0 refused, 0 silent, 14 unsaid
- **Hand Friction**: motions=0, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `song.bpm` | `{"value":124}` | ok | `library.use`, `chalk.new`, `drum.fill` |
| 2 | `scale.write` | `{"text":"D Bayati"}` | ok (The song is in D minor. Its chords and notes wen) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `track.addPreset` | `{"name":"World kit, model","as":"Darbuka","kind":"kit"}` | ok (Added Darbuka) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 4 | `track.addPreset` | `{"name":"Oud, model","as":"Oud","kind":"patch"}` | ok (Added Oud) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 5 | `track.addPreset` | `{"name":"Violin section, model","as":"Violins","kind":"patch"}` | ok (Added Violins) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 6 | `track.addPreset` | `{"name":"Mezzo-soprano, sung","as":"Ya leil","kind":"patch"}` | ok (Added Ya leil) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 7 | `bus.add` | `{"name":"Courtyard","type":"VERBLAB"}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 8 | `section.add` | `{"name":"Intro","at":0,"bars":4,"blank":true}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 9 | `section.add` | `{"name":"Lift","at":1,"bars":4,"blank":true}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 10 | `section.transition` | `{"k":1,"mode":"TAKEOFF"}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 11 | `track.send` | `{"t":10,"k":0,"value":26}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 12 | `track.send` | `{"t":11,"k":0,"value":20}` | ok | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 13 | `cell.newNotes` | `{"k":0,"t":9,"len":64,"open":false,"notes":[{"s":0,"n":62,"l":4,"v":105},{"s":4,"n":64,...` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 14 | `cell.newNotes` | `{"k":1,"t":10,"len":64,"open":false,"notes":[{"s":0,"n":74,"l":8,"v":96},{"s":8,"n":72,...` | ok | `chalk.new`, `notation.note.put` [unsaid] |
| 15 | `cell.newNotes` | `{"k":1,"t":11,"len":64,"open":false,"notes":[{"s":0,"n":69,"l":4,"v":92,"w":"ya"},{"s":...` | ok | `mix.smart`, `grid.load`, `chalk.change` [unsaid] |

