# Creative Task Rehearsals (`/rehearsal`)

Headless command-graph rehearsals covering **all 9 required creative tasks + 2 bonus tasks (11 total)** executed through [`ui/lib/command-graph/rehearse.js`](../../ui/lib/command-graph/rehearse.js), `tests/headless.js`, and live `window.S88C` (`createHelp`, `createHand`).

Each rehearsal tests:
- **Two scripted players per task** (a primary creative player performing revisions / "change your mind twice", plus an explorer/novice player hitting realistic wrong turns and recovering via `why`/`next` help).
- **A held-back verification job (`[HELD]`)** testing generalization beyond the main prompt.
- **Round 0 (Before) -> Round 1 (After)** measurements using the exact command scripts before and after transcript-driven UX, command-graph, and documentation fixes.

## Run Commands

Run any registered creative stage via `tools/rehearse.mjs`:

```sh
node tools/rehearse.mjs layali              # Task 01 (includes rehearse-arabic-pop.mjs)
node tools/rehearse.mjs counterpoint        # Task 02
node tools/rehearse.mjs minimal-fugue       # Task 03
node tools/rehearse.mjs notation-song       # Task 04
node tools/rehearse.mjs room                # Task 05 (includes rehearse-room.mjs)
node tools/rehearse.mjs tiny-app            # Task 06
node tools/rehearse.mjs one-line            # Task 07
node tools/rehearse.mjs orchestration       # Task 08
node tools/rehearse.mjs post-rock           # Task 09
node tools/rehearse.mjs maqam-canvas        # Bonus A (Task 10)
node tools/rehearse.mjs custom-genre-master # Bonus B (Task 11)
```

## 11-Task Before vs After Summary

Metrics aggregate all 4 takes per task (`2 tasks × 2 players`: main + held). Format: `steps / refused / silent / unsaid`.

| # | Creative Task | Stage ID | Round 0 (Before) | Round 1 (After) | Motions | Held Jobs |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 01 | [Arabic Pop Song (D Hijaz -> D Bayati)](01-arabic-pop.md) | `layali` | 88 / 1 / 8 / 84 | 88 / 1 / 0 / 84 | 3 | PASS (2/2) |
| 02 | [Learning Counterpoint (2-Voice Species & Revision)](02-counterpoint.md) | `counterpoint` | 388 / 6 / 54 / 384 | 388 / 6 / 0 / 381 | 3 | PASS (2/2) |
| 03 | [Minimal-Note Fugue (Sparse Subject & Stretto)](03-minimal-fugue.md) | `minimal-fugue` | 77 / 2 / 26 / 73 | 77 / 2 / 0 / 73 | 2 | PASS (2/2) |
| 04 | [Writing a Song in Notation (Multi-Voice, Rests, Ties, Endings)](04-notation-song.md) | `notation-song` | 40 / 7 / 0 / 36 | 40 / 1 / 0 / 36 | 2 | PASS (2/2) |
| 05 | [Fooling Around in the Room (Finishes, Mics, Wiring, Movement)](05-room.md) | `room` | 33 / 3 / 0 / 29 | 33 / 3 / 0 / 29 | 3 | PASS (2/2) |
| 06 | [Making a Tiny Music App (App Builder & SPLKit Round-Trip)](06-tiny-app.md) | `tiny-app` | 30 / 1 / 0 / 26 | 30 / 1 / 0 / 26 | 5 | PASS (2/2) |
| 07 | [Writing Several One-Line Songs (~240-300 Char Post-Length Pieces)](07-one-line.md) | `one-line` | 15 / 1 / 0 / 11 | 15 / 1 / 0 / 11 | 2 | PASS (2/2) |
| 08 | [Orchestrating (4 Families, Register Spacing, Depth & Balance)](08-orchestration.md) | `orchestration` | 165 / 1 / 76 / 161 | 165 / 1 / 0 / 161 | 4 | PASS (2/2) |
| 09 | [Adding Effects to a Post-Rock Song (Labs Main Mix + Final Mix -> Reverb -> Delay)](09-post-rock.md) | `post-rock` | 137 / 1 / 8 / 133 | 137 / 1 / 0 / 129 | 16 | PASS (2/2) |
| 10 | [Bonus A: Maqam & Canvas Improvisation (Microtonal + Chalk/Dots)](10-maqam-canvas.md) | `maqam-canvas` | 39 / 1 / 26 / 35 | 39 / 1 / 0 / 29 | 12 | PASS (2/2) |
| 11 | [Bonus B: Custom Genre Remix & Mastering (Genre Editor + Final Mix Chain)](11-custom-genre-master.md) | `custom-genre-master` | 65 / 2 / 0 / 61 | 65 / 0 / 0 / 45 | 8 | PASS (2/2) |

## App Structure, Command Graph & Doc Improvements Driven by Transcripts

1. **Notation single-step markings (`ui/os/app/notation.js`, `ui/docs/score.md`)** *(Task 04)*
   - Round 0 held job `notation-repeat-ending` hit **3 refusals** because `notation.note.put` rejected `dy`, `slur`, and `art` directly.
   - Added `tie`, `slur`, `art`, `orn`, `dy`, `wedge`, and `w` directly to `notation.note.put`, plus `.next`, `.needs` on `notation.note.edit`, and `C.hints('notation', ...)`. Held-job refusals dropped **3 -> 0**.
2. **Genre Editor mode names & workflow hints (`ui/os/app/design-genre.js`, `ui/docs/genres.md`)** *(Task 11)*
   - Round 0 hit **refused: 1** on `design.genre.pick` rejecting string mode names (`"DOR"`).
   - Widened `design.genre.pick` `args.value` to `'int|str'` with case-insensitive lookup, clear `whyNot` guidance, and `C.hints('design', ...)`. Refusals dropped **1 -> 0** and `unsaid` dropped **-32%**.
3. **Counterpoint Course guidance (`ui/os/app/course.js`, `ui/docs/counterpoint.md`)** *(Task 02)*
   - Round 0 had **12–14 silent steps per take** across species checks and mends.
   - Added `C.hints('course', ...)` recommending `course.check`, `course.mend`, `course.next`, `course.cantus`, `course.hear`, and documented `|` barlines in `ui/docs/counterpoint.md`. Silent steps dropped to **0**.
4. **Canvas Chalk / Maqam guidance (`ui/os/app/chalk.js`, `docs/HANDWRITING.md`)** *(Task 10)*
   - Round 0 had **71–77% silent steps** (`10/13..14`) across chalk drawing, straightening, slicing, and mode switching.
   - Added `.next` on `chalk.new` / `chalk.draw`, `C.hints('chalk', ...)`, and documented `chalk.*` commands in `docs/HANDWRITING.md`. Silent steps dropped **10 -> 0**.
5. **Mix & Post-Rock Effects / Master Chain (`ui/os/app/mix.js`, `ui/docs/mixing.md`)** *(Tasks 01, 08, 09, 11)*
   - Fixed `goodOps` so `mix.smart` preserves existing `s.mix.inserts` and `s.mix.joins` (`Final Mix -> Reverb -> Delay`).
   - Added `.next` on `grid.put` and `insert.add`, `.needs` on `insert.mix`, and `track.send` / master-chain hints in `C.hints('mix', ...)`, dropping silent steps to **0** across Orchestration (`19 -> 0`), Post-Rock (`2 -> 0`), and Arabic Pop (`2 -> 0`).
6. **Minimal Fugue & Phrase Composition (`ui/os/app/console-compose.js`)** *(Tasks 02, 03, 08)*
   - Added `.next` on `phrase.put` (`phrase.fugue`, `phrase.move`) and `.needs` + `.next` (`transport.play`) on `phrase.fugue`, dropping Minimal Fugue silent steps **5..8 -> 0**.
7. **One-Line & Tiny App Builder (`ui/os/app/one-line.js`, `ui/os/app/sdk-builder.js`, `docs/SPL-APP-BUILDER.md`)** *(Tasks 06, 07)*
   - Added `.next` on `song.line`, `.needs` (`['sdk.builder', {}]`) on `sdk.builder.*` child commands, `C.hints('studios', ...)`, and constructor quick-reference in `docs/SPL-APP-BUILDER.md`.
