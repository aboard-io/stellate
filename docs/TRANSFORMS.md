# Transformation Toolkit

A visual language for musical composition in Stellate 88. Every musical transformation is a pure tile arranged on a small grid with branching and joining. Programs are plain data, saved in the song and library, written and read back as SPL, and shared across Notation, Arrange, the Note Editor, Canvas, and the Room.

## 1. Inventory of existing transformations and their single home

Before this toolkit, note transformations lived in six separate places with overlapping implementations. Where two did the same thing, the pure tile in `ui/os/music/transforms.js` is now the single implementation; legacy callers delegate to it or are replaced by the unified toolkit.

| Transformation | Previously lived in | New single home | Disposition |
| --- | --- | --- | --- |
| Chromatic transpose | `phrase.js:transpose`, `phrase-vary.js:transpose`, `notes.js:notes.transpose`, `notes.js:sel.move`, `motif-pitch.spl:op_chroma`, `returns.js:higher/lower` | `tile:transpose` (`mode: 'semitone'`) | Consolidated; `phrase-vary.js` delegates |
| Diatonic step / sequence | `phrase.js:diatonic`, `phrase-vary.js:sequence`, `motif-pitch.spl:op_trans`, `lock.js:bySteps`, `returns.js` | `tile:transpose` (`mode: 'step'`) & `tile:sequence` | Consolidated |
| Pitch inversion (diatonic / chromatic) | `phrase.js:invert`, `phrase-vary.js:invert`, `notes.js:sel.flip`, `motif-pitch.spl:op_invert`, `chance.js:row/round`, `one-line.js` | `tile:invert` & `tile:mirror` | Consolidated; `sel.flip` & `phrase-vary` delegate |
| Octave shift / double | `motif-pitch.spl:op_oct`, `returns.js:octaves`, `one-line.js:octave`, `micro-note.js:OCTAVE`, `note-make.js` | `tile:octave` | Consolidated |
| Fold into pitch range | `motif-time.spl:op_fold`, `ensemble.js:moved` | `tile:fold` | Consolidated |
| Tonal / real fugue answer | `phrase.js:fugue` (inline), `ui/spl/mangles/answer.spl` | `tile:answer` | Extracted as pure tonal/real answer tile |
| Snap to key or chord | `motif-pitch.spl:op_snap`, `lock.js:follow`, `micro-note.js:SCALE`, `theory.spl:snap` | `tile:snap` | Consolidated |
| Interval width / contour scale | `motif-pitch.spl:op_widen`, `notes.js:notes.shape` | `tile:widen` | Consolidated |
| Retrograde / reverse time | `phrase.js:retro`, `phrase-vary.js:retro`, `notes.js:sel.reverse`, `motif-time.spl:op_rev`, `chance.js:row` | `tile:reverse` | Consolidated |
| Augmentation (stretch slower) | `phrase-vary.js:augmentation`, `notes.js:sel.time`, `motif-time.spl:op_stretch`, `chance.js:round` | `tile:augment` | Consolidated |
| Diminution (squeeze faster) | `phrase-vary.js:diminution`, `notes.js:sel.time`, `motif-time.spl:op_stretch` | `tile:diminish` | Consolidated |
| Rotate in time | `motif-time.spl:op_shift`, `notes.js:drum.shift` | `tile:rotate` | Consolidated |
| Shift / delay entry | `notes.spl:shift_notes`, `cube-paths.spl:delay_path`, `birdsong.spl:answered` | `tile:shift` | Consolidated |
| Repeat / tile / echo / cascade | `phrase-vary.js:repeat`, `phrase.js:cascade`, `note-make.js:sel.repeat`, `motif-time.spl:op_echo`, `motif-pitch.spl:op_loop`, `micro-note.js:ECHO` | `tile:repeat` | Consolidated |
| Quantize timing | `notes.js:sel.quantize`, `motif-time.spl:op_quant`, `lock.js:quantise` | `tile:quantize` | Consolidated |
| Swing / metric feel | `rhythm.js:feelNote`, `notes.js:rhythm.feel`, `motif-time.spl:op_swing` | `tile:swing` | Consolidated |
| Stretto entry distance | `phrase.js:fugue` (inline), `motif-pitch.spl:op_canon` | `tile:stretto` | Extracted as pure tile |
| Humanize timing & velocity | `notes.js:sel.humanize`, `motif-time.spl:op_human`, `played.js`, `micro-note.js:HUMANIZE` | `tile:humanize` | Consolidated |
| Gate / legato / staccato | `notes.js:sel.legato`, `motif-time.spl:op_legato/op_stacc`, `phrase-vary.js:shape` | `tile:legato` | Consolidated |
| Euclidean rhythm | `phrase.js:spread`, `rhythm.js:euclid`, `notes.js:drum.euclid`, `euclid.spl`, `micro-note.js:EUCLID` | `tile:euclid` | Consolidated |
| Take a part (head / tail / bar / slice) | `motif-pitch.spl:op_frag`, `motif-time.spl:op_slice`, `notes.js:sel.split`, `micro-note.js:SPLIT` | `tile:slice` | Consolidated |
| Thin / simplify / liquidate | `phrase-vary.js:simplify`, `motif-pitch.spl:op_simplify/op_liquid`, `motif-ops.spl:op_dense`, `returns.js:room`, `company.js:skeleton`, `micro-note.js:THIN` | `tile:thin` | Consolidated |
| Fill / drum fill / roll | `drums.js:drum.fillIn`, `notes.js:drum.fill`, `returns.js:lifts`, `motif-time.spl:op_stutter`, `micro-note.js:ROLL` | `tile:fill` | Consolidated |
| Ornament / embellish / passing / trill | `phrase-vary.js:embellish`, `accompany.js:quicken`, `motif-pitch.spl:op_passing/op_neighbor/op_trill`, `returns.js:passing/divisions`, `played.js:retold` | `tile:ornament` | Consolidated |
| Diatonic sequence (head + steps) | `phrase-vary.js:sequence`, `motif-pitch.spl:op_seqs`, `phrase.js:fugue` | `tile:sequence` | Consolidated |
| Rhythm of one on pitches of another | `motif-scale.spl:motif_keep_rhythm`, `motif-time.spl:op_revp/op_rotp` | `tile:rhythmMap` | Consolidated |
| Arpeggiate / Alberti | `phrase-vary.js:arpeggiate/alberti`, `note-make.js:sel.arp`, `accompany.js:under`, `motif-pitch.spl:op_arp` | `tile:arpeggiate` | Consolidated |
| Dynamics / velocity contour | `phrase.js:ramp`, `phrase-vary.js:shape`, `note-make.js:sel.louder`, `motif-time.spl:op_vel/op_vel_ramp`, `daw-writing.js:loud`, `micro-note.js:VELOCITY` | `tile:dynamics` | Consolidated |
| Codetta / cadence bridge | `phrase-vary.js:ending`, `phrase.js:fugue` | `tile:codetta` | Extracted as pure tile |
| Assign / copy to voice | `harmony.js:split`, `notation.js` (`vc` edits) | `tile:voice` & `tile:copyVoice` | New pure tiles |
| Parallel harmonize | `phrase.js:harmonize`, `phrase-vary.js:harmonize`, `company.js`, `motif-time.spl:op_harm`, `micro-note.js:HARMONY` | `tile:harmonize` | Consolidated |
| Chordal voicing / voice-leading | `theory.js:voiced/voiceLead`, `chord-why.js:smooth`, `note-make.js:sel.chord`, `changes.js`, `micro-note.js:CHORD` | `tile:voicing` | Consolidated |
| Counterpoint against another line | `counterpoint.js:check/mends/paths`, `phrase.js:fugue`, `company.js:counter` | `tile:counterpoint` | Rule-checked generator reusing `S88Counterpoint` & `S88Harmony` |
| Walking bass / pedal | `accompany.js:under('walking')`, `returns.js:bass`, `motif-pitch.spl:op_pedal`, `changes.js:low` | `tile:bass` | Consolidated |
| Every nth time / bar gate | `schema.js:note.c`, `motif-time.spl:op_keepevery/op_dropevery`, `motif-time.spl:op_gate` | `tile:every` & `tile:onBar` | Consolidated |
| Seeded chance filter | `motif-time.spl:op_prob`, `schema.js:note.p`, `chance.js` | `tile:chance` | Consolidated |
| Pitch / length / beat filter | `motif-pitch.spl:op_snap` (`strong beats`), `played.js` | `tile:filter` | Consolidated |
| Voice selector | `notation.js`, `harmony.js` | `tile:byVoice` | New pure tile |
| Cellular automaton (LIFE) | `automata.js`, `sub-life.js`, `lab-life.js` | `tile:life` | Wrapped as pure tile reusing `S88Automata` |
| Split / branch & join / merge | `one-line.js` (`&`), `transform-lanes.spl` | `tile:split` & `tile:join` | Grid flow primitives |
| Repeat N times (loop) | `pattern.double`, `motif-pitch.spl:op_loop` | `tile:loop` | Grid flow primitive |
| Saved program as one tile | (new) | `tile:program` | Compositional abstraction |
| Canvas FX / mod / mood stickies | `sticky.js`, `sticky.spl` | `tile:sticky` | Unified with Canvas sticky rail |

UI variation lists replaced by the shared `S88TransformGrid` component:
- Notation right-click `score-vary-*` variation list (`ui/room-score.js`) -> Transform panel with live engraved preview.
- Note Editor `transforms` side-panel (`ui/daw-writing.js` 19 SPL lanes + 60-button `TILES` list) -> `S88TransformGrid` on chosen notes / pattern.
- Arrange clip menu & lower dock -> Clip menu **Transform** action and lower-dock **Transform** tab.
- Canvas sticky rail -> Transform programs as stickies alongside sticky tiles.
- Room & Machine Builder -> `transformer` Room machine and Machine Builder transform slot.

---

## 2. Language specification

### 2.1 Note stream and context

Every tile is a pure function:

```
tile.run(notes, params, ctx) -> notes
```

- **No DOM, no wall clock, no hidden global mutation.** Any stochastic behavior takes a deterministic integer `ctx.seed` (derived from `program.seed`, cell coordinates `(r, c)`, and iteration index) via a pure Mulberry32 PRNG.
- **Note shape** (standard Stellate note):
  `{ s: number, n: number, l: number, v?: number, o?: number, vc?: number, sp?: number, j?: number, a?: number, g?: number, r?: number, p?: number, track?: number }`
  where `s` is step in 16ths (`4` steps = 1 beat, `16` steps = 1 bar in 4/4), `o` is micro-timing offset in hundredths of a step (`-100..100`), `n` is MIDI note `0..127` (or pad `0..15` on drums), `l` is length in steps, `v` is velocity `1..127`, `vc` is voice `1..4`, `sp` is accidental spelling (`-2..2`, `0` = key default).
- **Context (`ctx`)**:
  `{ key: 0..11, scale: string, chords: Chord[], barSteps: number, beatSteps: number, bars: number, drums: boolean, seed: number, against: Note[], secondary: Note[], library: Record<string, Program>, depth: number }`
  - `against`: notes already produced by earlier rows in the grid (used by `counterpoint` and `voicing` to enforce voice-leading rules across voices).
  - `secondary`: secondary input stream when a tile receives both a horizontal stream and a vertical branch stream (used by `rhythmMap`).

### 2.2 Tile declaration and families

Each tile declares:
- `id`: unique lowercase identifier (e.g. `'invert'`, `'answer'`, `'counterpoint'`).
- `family`: one of `'pitch' | 'time' | 'shape' | 'voices' | 'choice' | 'flow'`.
- `icon`: `'tx:' + id` (24x24 SVG in `tools/icons/svg/tx.<id>.svg`, showing 3-5 notes before and after).
- `color`: family color from the Stellate palette (never used as the only cue; paired with icon shape and family label):
  - `pitch`: `#1D5BFF` (blue)
  - `time`: `#C85A00` (amber-orange, >= 4.5:1 on white)
  - `shape`: `#00758F` (teal, >= 4.5:1 on white)
  - `voices`: `#7B2CBF` (violet, >= 7:1 on white)
  - `choice`: `#157A43` (green, >= 5:1 on white)
  - `flow`: `#3D454D` (slate ink, >= 9:1 on white)
- `params`: ordered array of `{ key, type: 'int'|'num'|'choice'|'bool'|'str', min?, max?, step?, unit?, choices?, def }`.
- `in` / `out`: flow description (`'notes'`, `'voices'`, `'branch'`, `'merge'`).

### 2.3 The grid and execution semantics

A program is a 2D grid of `rows x cols` cells (default up to 8 rows x 16 cols), read left to right:

```json
{
  "id": "fugue-4",
  "name": "Fugue, four voices",
  "rows": 4,
  "cols": 6,
  "seed": 1,
  "live": true,
  "cells": [
    { "r": 0, "c": 0, "tile": "voice", "params": { "voice": 1, "range": "soprano" }, "down": true },
    { "r": 1, "c": 0, "tile": "shift", "params": { "bars": 2 }, "down": true }
  ]
}
```

Cell fields:
- `r`, `c`: 0-based row and column.
- `tile`: tile id (or `''` for a plain wire cell).
- `params`: plain object of parameter overrides (omitted keys take tile defaults).
- `down`: boolean. When `true`, sends a copy of this cell's output (or input, if `tile === 'split'`) straight down into `(r + 1, c)`.
- `up`: boolean. When `true`, sends this cell's output straight up into `(r - 1, c)` and ends row `r` (joining into the row above).
- `bypass`: boolean. Passes input straight through unchanged.
- `mute`: boolean. Outputs an empty stream `[]` (while keeping `down` branches muted if after mute; on `split`, mute silences the right branch).

**Evaluation order (strictly deterministic, acyclic, neighbor-only):**

1. Initialize horizontal stream `h[0] = clone(inputNotes)` and `h[r] = null` for `r > 0`.
2. For each column `c = 0 .. cols - 1`:
   a. **Downward / main pass (`r = 0 .. rows - 1`)**:
      - Compute cell input `inp`: merge `h[r]` and any `downBuf[r]` arriving from `(r - 1, c)`.
      - If `inp === null`, cell is inactive (`out[r] = null`, `trace[r][c] = []`).
      - Else if `cell` has `tile === 'split'`:
        - `downBuf[r + 1]` receives `clone(inp)` (unless cell is bypassed).
        - `out[r]` is `cell.mute ? [] : clone(inp)`.
      - Else if `cell` has a tile and `!cell.bypass`:
        - If `cell.mute`: `out[r] = []`.
        - Else run `tile.run(inp, mergedParams, ctx)` where `ctx.against` contains all notes already produced on earlier rows `0 .. r - 1` (at their latest columns), `ctx.secondary` is `downBuf[r]` when both `h[r]` and `downBuf[r]` are present, and `ctx.seed` is deterministically hashed from `(program.seed, r, c)`.
        - If `cell.down && r + 1 < rows`: `downBuf[r + 1] = merge(downBuf[r + 1], out[r])`.
      - Else (empty wire or bypassed cell):
        - `out[r] = cell?.mute ? [] : inp`.
        - If `cell?.down && r + 1 < rows`: `downBuf[r + 1] = merge(downBuf[r + 1], out[r])`.
      - Record `trace[r][c] = clone(out[r] || [])`.
   b. **Upward join pass (`r = rows - 1` down to `1`)**:
      - If cell `(r, c)` has `up: true` and `out[r] !== null`:
        - Merge `out[r]` into `out[r - 1]` (and update `trace[r - 1][c]`).
        - Set `out[r] = null` (row `r` has rejoined row `r - 1`).
   c. Set `h = out` for column `c + 1`.
3. **Program outputs**:
   - `rows`: final active streams per row `r` (non-null `h[r]`).
   - `notes`: collision-safe union of all active row outputs, sorted by `(s, vc, n)`.
   - `trace`: `rows x cols` matrix of note arrays after each cell (used for tile previews and audition-from-tile).
   - `check`: voice-leading analysis report across voices when multiple voices exist.

**Guarantees (algebraic laws):**
- Determinism: identical `(program, input, ctx)` always yields identical output notes.
- `reverse` followed by `reverse` over the same span returns the original notes.
- `invert` followed by `invert` about the same axis returns the original notes.
- `transpose(+k)` followed by `transpose(-k)` returns the original notes (within MIDI range).
- `split` into two branches rejoined by `up` + `join` produces the exact union of both branches.
- `bypass` on any tile yields the exact input stream.
- `mute` on any tile yields an empty stream.

### 2.4 SPL representation (lossless round-trip)

Every program serializes to readable SPL using `ui/spl/libraries/transforms.spl`:

```spl
# @title Canon at the fifth
# @about Two-voice canon entering one bar later at the fifth
use "transforms"

let program = transform_grid("Canon at the fifth", [
  [
    tile("voice", {voice: 1, range: "soprano"}, {down: true}),
  ],
  [
    tile("shift", {bars: 1}),
    tile("transpose", {mode: "step", amount: -4}),
    tile("voice", {voice: 2, range: "alto"}),
  ],
], {id: "canon", seed: 1})
```

- `S88Transforms.toSpl(program)` emits this form, omitting default parameter values and empty trailing columns.
- `S88Transforms.fromSpl(text)` parses it back into the exact canonical grid data structure (and also accepts raw `{name, rows, cols, cells}` maps).
- Running the script in `S88Spl` evaluates `program` to the same data object.

### 2.5 Live vs. Written mode

- **Live** (`live: true`): stored on a clip/pattern (`pattern.transform`) and/or as a song-level multi-voice link (`song.transformLinks`). When any note in the source region (e.g., the 2-bar fugue subject) is edited, a document rule automatically re-evaluates the program and updates all derived voices/bars in the same undo step.
- **Written** (`live: false` / `transform.writeOut`): removes the live link and keeps all generated notes as ordinary editable notes in one undo step.
- Both states are shown explicitly in the grid header and on clips (`Live` with an active dot vs. `Written`), never by color alone.

### 2.6 Song schema additions

- `song.transforms`: array of saved programs (`id, name, rows, cols, seed, cells`).
- `song.transformLinks`: array of live multi-track/bar transform links (`id, sourceTrack, sourceFrom, sourceTo, targetTracks, program, live, baseNotes?`).
- `pattern.transform`: optional live transform attached to a single pattern (`program, live, sourceNotes`).
- `track.stickies[]`: optional `program` field on Canvas stickies (when a sticky carries a transform program over its `[bar, bar + beats/4)` span).
- Room `transformer` thing and Machine Builder `transform` slot: store `programId` or inline `program`.

### 2.7 Commands in the graph (`transform.*`)

Registered in `ui/os/app/transforms.js`, with argument metadata in `ui/os/app/args.js` and menu home `Track > Pattern > Transform` in `ui/os/core/menu.js`:

- `transform.make`: create a new empty or preset program in `song.transforms`.
- `transform.open`: open a saved program, built-in preset, or SPL source into the active editor/song.
- `transform.save`: save a program to `song.transforms` (and return its SPL).
- `transform.tile.add`: place a tile at `(r, c)`.
- `transform.tile.move`: move a tile from `(r, c)` to `(toR, toC)`.
- `transform.tile.remove`: remove the tile at `(r, c)`.
- `transform.tile.set`: set tile params, `bypass`, `mute`, `down`, or `up`.
- `transform.branch`: toggle or add a downward branch from `(r, c)`.
- `transform.join`: join row `r` upward into row `r - 1` at column `c`.
- `transform.apply`: apply a program to notes/bars/pattern (in `live` or `written` mode, creating voice staves/tracks as needed). One undo step.
- `transform.writeOut`: detach a live link / pattern transform and leave the notes written. One undo step.
- `transform.check`: run counterpoint and harmony checks across a program's output voices.
