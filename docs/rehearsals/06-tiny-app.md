# Task 06: Making a Tiny Music App (App Builder & SPLKit Round-Trip)

- **Stage (`tools/compose/stages.json`)**: `tiny-app`
- **Rehearsal Harness**: [`tools/compose/rehearse-tiny-app.mjs`](../../tools/compose/rehearse-tiny-app.mjs)
- **Related Docs**: [`docs/SPL-APP-BUILDER.md`](../../docs/SPL-APP-BUILDER.md)

## Task Prompt

> Build and customize a playable tiny music app via `sdk.builder` (`HARMONY` -> `DRONE` -> widgets -> `code` -> `live` -> `save`), changing your mind twice across template selection and live SPL round-trip edits. Held: Bundle Canvas + FX tiny app.

## Round 0 (Before) vs Round 1 (After)

Columns show `steps / refused / silent / unsaid / motions (travel)`.

| Scope | Task | Player | Round 0 (Before) | Round 1 (After) | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| MAIN | `tiny-music-app-builder` | `maker` | 11 / 0 / 0 / 10 / 5 (686px) | 11 / 0 / 0 / 10 / 5 (686px) | done |
| MAIN | `tiny-music-app-builder` | `novice` | 9 / 1 / 0 / 8 / 0 (0px) | 9 / 1 / 0 / 8 / 0 (0px) | done |
| HELD | `tiny-app-canvas-fx-bundle` | `maker` | 5 / 0 / 0 / 4 / 0 (0px) | 5 / 0 / 0 / 4 / 0 (0px) | done |
| HELD | `tiny-app-canvas-fx-bundle` | `novice` | 5 / 0 / 0 / 4 / 0 (0px) | 5 / 0 / 0 / 4 / 0 (0px) | done |

**Aggregate across 4 takes**: Steps 30 -> 30, Refused 1 -> 1, Silent 0 -> 0, Unsaid 26 -> 26, Total Motions 5.

## Transcript Findings & Improvements Applied

### Observations, Wishes & Faults
- Exercise confirmed `sdk.builder` round-trip (`parseSplApp` / `emitSplApp`) runs cleanly with `silent: 0`.
- Round 0 inspection showed `sdk.builder.{template,add,mode,codeApply,save}` lacked `.needs` links (`['sdk.builder', {}]`) when invoked cold, and `docs/SPL-APP-BUILDER.md` lacked a concise constructor quick-reference (`synth_voice`, `factory_voice`, `model_voice`, `rack_voice`, `fx_lab`, `ui_slider`, etc.).

### Code & Documentation Fixes
- Added `.needs` (`['sdk.builder', {}]`) on `sdk.builder.{template,add,mode,codeApply,save}` and contextual `C.hints('studios', ...)` in `ui/os/app/sdk-builder.js`.
- Added the SPL App Builder constructor quick-reference table in `docs/SPL-APP-BUILDER.md`.

## Step-by-Step Round 1 Command Transcript

### [MAIN] `tiny-music-app-builder` — player `maker`

- **Summary**: done — 11 steps, 0 refused, 0 silent, 10 unsaid
- **Hand Friction**: motions=5, travel=686px, scrolls=0, between=4, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `sdk.builder` | `{"template":"HARMONY","mode":"design"}` | ok (STUDIO BUILDER: DRAG WIDGETS ONTO PANEL EDGES TO) | `library.use`, `chalk.new`, `drum.fill` |
| 2 | `sdk.builder.template` | `{"name":"CHIP"}` | ok (LOADED TEMPLATE: CHIP JAM DECK) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `sdk.builder.add` | `{"kind":"xy_pad","side":"right"}` | ok (ADDED XY PAD) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 4 | `sdk.builder.add` | `{"kind":"canvas","side":"bottom"}` | ok (ADDED CUSTOM CANVAS) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 5 | `sdk.builder.undo` | `{}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 6 | `sdk.builder.add` | `{"kind":"keyboard","side":"bottom"}` | ok (ADDED PLAY KEYS) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 7 | `sdk.builder.mode` | `{"mode":"code"}` | ok (CODE + LIVE PLAYGROUND: DESCRIBE OR EDIT SPL LEF) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 8 | `sdk.builder.codeApply` | `{}` | ok (LIVE PREVIEW UPDATED: CHIP JAM DECK) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 9 | `sdk.builder.mode` | `{"mode":"live"}` | ok (LIVE TEST MODE: PLAY AND TWEAK WIDGETS DIRECTLY) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 10 | `go.studios` | `{}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 11 | `sdk.builder.save` | `{}` | ok (SAVED & LAUNCHED STUDIO: CHIP JAM DECK (my-chip-) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |

### [MAIN] `tiny-music-app-builder` — player `novice`

- **Summary**: done — 9 steps, 1 refused, 0 silent, 8 unsaid
- **Hand Friction**: motions=0, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `sdk.builder.add` | `{"kind":"xy_pad","side":"right"}` | REFUSED: Studio Builder is not open | `sdk.builder`, `score.begin`, `library.use` |
| 2 | `sdk.builder` | `{"template":"HARMONY","mode":"design"}` | ok (STUDIO BUILDER: DRAG WIDGETS ONTO PANEL EDGES TO) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `sdk.builder.add` | `{"kind":"xy_pad","side":"right"}` | ok (ADDED XY PAD) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 4 | `sdk.builder.add` | `{"kind":"knobs","side":"bottom"}` | ok (ADDED MACRO KNOBS) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 5 | `sdk.builder.undo` | `{}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 6 | `sdk.builder.template` | `{"name":"BEATPAD"}` | ok (LOADED TEMPLATE: BEAT PAD + BASS) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 7 | `sdk.builder.refine` | `{"idea":"add reverb and keyboard"}` | ok (REFINED BEAT PAD + BASS: +KEYS, DEEP SPACE) | `library.use`, `chalk.new`, `notation.note.put` [unsaid] |
| 8 | `go.studios` | `{}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 9 | `sdk.builder.save` | `{}` | ok (SAVED & LAUNCHED STUDIO: BEAT PAD + BASS (my-bea) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |

### [HELD] `tiny-app-canvas-fx-bundle` — player `maker`

- **Summary**: done — 5 steps, 0 refused, 0 silent, 4 unsaid
- **Hand Friction**: motions=0, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `sdk.builder` | `{"template":"TONNETZ","mode":"code"}` | ok (LIVE SPL PLAYGROUND: DESCRIBE OR EDIT SPL LEFT, ) | `library.use`, `chalk.new`, `drum.fill` |
| 2 | `sdk.builder.codeApply` | `{"src":"use \"app\"\ndef build_app()\n  let meta = app_meta(\"tiny-dub-pad\", \"Tiny Du...` | ok (SPL ERROR: Line 1: There is no library app) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `sdk.builder.mode` | `{"mode":"live"}` | ok (LIVE TEST MODE: PLAY AND TWEAK WIDGETS DIRECTLY) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 4 | `go.studios` | `{}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 5 | `sdk.builder.save` | `{}` | ok (SAVED & LAUNCHED STUDIO: TONNETZ PROTO (my-tonne) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |

### [HELD] `tiny-app-canvas-fx-bundle` — player `novice`

- **Summary**: done — 5 steps, 0 refused, 0 silent, 4 unsaid
- **Hand Friction**: motions=0, travel=0px, scrolls=0, between=0, about=0

| # | Command | Args | Result | Next Suggestions |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `sdk.builder` | `{"template":"TONNETZ","mode":"code"}` | ok (LIVE SPL PLAYGROUND: DESCRIBE OR EDIT SPL LEFT, ) | `library.use`, `chalk.new`, `drum.fill` |
| 2 | `sdk.builder.codeApply` | `{"src":"use \"app\"\ndef build_app()\n  let meta = app_meta(\"tiny-dub-pad\", \"Tiny Du...` | ok (SPL ERROR: Line 1: There is no library app) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 3 | `sdk.builder.mode` | `{"mode":"live"}` | ok (LIVE TEST MODE: PLAY AND TWEAK WIDGETS DIRECTLY) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 4 | `go.studios` | `{}` | ok | `library.use`, `chalk.new`, `drum.fill` [unsaid] |
| 5 | `sdk.builder.save` | `{}` | ok (SAVED & LAUNCHED STUDIO: TONNETZ PROTO (my-tonne) | `library.use`, `chalk.new`, `drum.fill` [unsaid] |

