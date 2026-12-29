# Transformation Toolkit

A visual language for musical composition in Stellate 88. Every musical transformation is a pure tile arranged on a small grid with branching and joining. Programs are plain data, saved in the song and library, written and read back as SPL, and shared across Notation, Arrange, the Note Editor, Canvas, and the Room.

## 1. Where the grid runs

The tile catalog lives in `ui/os/music/transform-tiles.js`. The evaluator and presets live in
`ui/os/music/transforms.js`. The song commands in `ui/os/app/transforms.js` translate between
stored keys and sounding pitches. They use the first section that plays a pattern. If chord
follow cannot reproduce a requested pitch exactly, the command refuses the edit.

Arrange and Notes can keep all voices in one pattern. Notation can put the voices on
separate staves. Canvas and Room sequencers apply the grid to a playback copy. A Canvas
sticky selects attacks within its span. A delayed entry may sound beyond that span.

A pattern holds up to 256 steps and 4,096 notes. An edit that exceeds either limit fails
before changing the song. An explicit selection keeps all notes outside it. The default
input includes repeated bars.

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
- `icon`: `'tx:' + id` (24x24 single-weight Labs-family SVG in `tools/icons/svg/tx.<id>.svg`, 1-2 clear geometric shapes).
- `color`: family color from the Labs colorway (paired with distinct icon shape and family group):
  - `pitch`: `#3A63CC` (blue)
  - `time`: `#B95713` (amber-orange)
  - `shape`: `#0F8193` (teal)
  - `voices`: `#784AC2` (violet)
  - `choice`: `#22875A` (green)
  - `flow`: `#59626A` (slate)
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
- Chromatic inversion twice about a fixed axis restores pitches within MIDI range. Diatonic inversion reflects scale degrees.
- Chromatic `transpose(+k)` followed by `transpose(-k)` returns the original notes (within MIDI range).
- `split` into two branches rejoined by `up` + `join` produces the exact union of both branches.
- `bypass` on any tile yields the exact input stream.
- Mute silences the right output. A split can still send its copy down.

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
    tile("transpose", {mode: "semitone", amount: -7}),
    tile("voice", {voice: 2, range: "alto"}),
  ],
], {id: "canon", seed: 1})
```

- `S88Transforms.toSpl(program)` emits this form, omitting default parameter values and empty trailing columns.
- `S88Transforms.fromSpl(text)` parses it back into the exact canonical grid data structure (and also accepts raw `{name, rows, cols, cells}` maps).
- Running the script in `S88Spl` evaluates `program` to the same data object.

### 2.5 Non-destructive attachment

- Applying a program in the UI always attaches it non-destructively (`live: true`), preserving the original source notes (`pattern.transform.sourceNotes` and `origLen`, or `song.transformLinks[].baseNotes`, `origLen`, and `origName`). When any note in the source region is edited, a document rule automatically re-evaluates the program and updates all derived voices/bars in the same undo step.
- **Original / Transformed (`transform.audition`)**: non-mutating playback switch that lets the user hear the original notes vs. the transformed output through `S88.transformPlayed(song)` without touching the song or undo history.
- **Remove (`transform.remove`)**: detaches the program and restores the original notes, length, and track name, removing any created derived tracks in one undo step (asking confirmation first if a derived track was manually edited since apply).
- **Write notes (`transform.writeOut`)**: detaches the program link and leaves the transformed result as ordinary editable notes in one undo step.

### 2.6 Song schema additions

- `song.transforms`: array of saved programs (`id, name, rows, cols, seed, cells`).
- `song.transformLinks`: array of live multi-track/bar transform links (`id, sourceTrack, sourcePattern, sourceFrom, sourceTo, targetTracks, program, live, seed?, baseNotes, origLen?, origName?, outputs`).
- `pattern.transform`: optional live transform attached to a single pattern (`program, live, sourceNotes, origLen?, sourceFrom, sourceTo, seed?, outputs`).
- `track.stickies[]`: optional `program` field on Canvas stickies (when a sticky carries a transform program over its `[bar, bar + beats/4)` span).
- Room and Machine Builder store the grid in `transform`.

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
- `transform.apply`: apply a program to notes/bars/pattern (defaulting to non-destructive `live: true`, creating voice staves/tracks when `separateVoices` is set). One undo step.
- `transform.audition`: switch between hearing the original notes and the transformed output without mutating the song.
- `transform.remove`: detach a program and restore the original notes and tracks in one undo step (with `keepTracks` / `force` options when derived tracks were edited by hand).
- `transform.writeOut`: detach a program and leave the transformed result as ordinary editable notes. One undo step.
- `transform.check`: run counterpoint and harmony checks across a program's output voices.
