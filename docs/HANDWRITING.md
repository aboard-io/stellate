# Handwriting Canvas

The **Handwriting Canvas** is Stellate 88's third top-level interface, alongside **Arrange** and **Room** (`Arrange | Room | Canvas | Map`). It unifies chalk tracks, drum grids, and tactile duplicable **Pieces of Paper** ("skritch with pencil" physical sound engine) on a single zoomable, pannable musical canvas.

## What is on the Canvas

- **Chalk tracks**: A stack of transparent ruled layers over one song, sharing the song's bars, key, scale, and chord changes. Pitch lines (or kit rows) rule the active chalk while other chalks show through beneath it.
- **Drum grids**: Click an empty cell to place a hit or click an existing hit to toggle it off. Drag horizontally to paint a stream of hits or sweep-erase along the same row. Narrow vertical ticks set velocity. Click or right-click a pad name in the left margin to audition, fill every beat/eighth, or clear the pad. Alternating beat shading, step grid lines, and a hover ghost cell make rhythm entry immediate.
- **Pieces of Paper**: The tactile physical writing surface (`ui/spl/sketches/handwriting.spl` — pencil on paper, chalk on slate, or marker on glass) now lives directly on the Canvas instead of behind a separate tab. Each Piece of Paper appears on the canvas as a miniature card with ghost repeats and a live playhead. Click to open it as a tactile sheet overlay, drag its title bar to place it on the canvas (`hand.place`), or press its duplicate icon (`hand.duplicate`) to clone its writing and settings.
- **Generalized SPL Sticky Notes** (`ui/spl/libraries/sticky.spl` → `tools/spl_sticky.mjs` → `ui/sticky-data.js` → `ui/handwriting-sticky.js`): One declarative SPL library defines the extensible sticky-note lane registry (`chord`, `transition`, `effect`, `mod`), palettes, emotional mood transform rules, curated **Classical / Dance / Jazz** progressions, transition families (all 25 DSP-88 modes), and the **Effect** and **Movement** recipes. Pinned cleanly below the bar ruler, **Chord sticky notes** show each chord's name, Roman numeral, and emotional/functional mood (*Happy*, *Sad*, *Dreamy*, *Complex*, *Open*, *Pull*, *Twist*, *Dark*). Click a chord note to audition it, transform its mood, pick a degree/quality/length, drag its right edge to resize beats, follow **What comes next** suggestions (`S88ChordWhy.offers`), or load a progression (`prog.chords`). **Transition sticky notes** pin at every section boundary with masking tape grouped by feel (**Build & drop**, **Cut & glitch**, **Breath & space**, **Time & warp**), powered directly by `section.transition` / `section.txLength` / `section.autoTx`. Edit the recipes in `ui/spl/libraries/sticky.spl` and run `node tools/spl_sticky.mjs`.

## Effects and movement

Tap the + or a bar below the chords. The note belongs to the chalk in your hand. Drag it by the body to move it or by the right edge to change its length. Tap it to choose a different recipe, adjust the amount, copy, cut, duplicate or peel it off. Tap an empty bar to paste there. The same keyboard shortcuts work as for marks.

A track keeps `stickies` in insertion order. Each has a recipe `id`, a zero-based `bar` on a beat boundary, a length of 1 to 128 `beats` and an `amount` from 0 to 100. The commands take `t` for the track and `i` for the index of an existing note. Notes on different settings can stack. Tap the stack to pick one. Two notes that move the same setting can meet at an edge.

For playback and export, `ui/os/app/sticky.js` combines the intervals with the current automation and appends temporary inserts as needed. The song keeps the original points, curves and inserts, including edits made while the notes are on. The LFO card and rail use the same shapes. Sampling those shapes on the song clock keeps the movement in time across new attacks and leaves the instrument’s LFO slots free. A short fade inside each edge keeps the insert mix dry outside the note.

## Tools, Eraser, and Clearing

| Tool | On a pitched track | On drums |
| --- | --- | --- |
| Line | A tune. Its rise is pitch, its thickness loudness. A tap is a dot | A tick is a hit, a longer tick a louder one. Drag along a row to paint or toggle |
| Dots | Taps are short notes. Drag for a row of hits in time with the grid | The same as a line |
| Shade | A held chord, swelling with pressure | A soft roll |
| Scribble | Each turn of the hand is a note: a tremolo, trill, or run | Each turn is a stroke: a roll |
| Rubber | Slice or Whole-stroke erasing, Small / Med / Large size, This chalk or All chalks | Reliable row dot, hit, and roll erasing |
| Select | Click or lasso marks to Cut, Copy, Paste, Straighten, Duplicate, Invert, Reverse, or Remove | Same, plus right-click context menu |

- **Hardware stylus eraser**: Flipping a pen (`button === 5` or `buttons & 32`) automatically switches to erasing on both the Canvas and an open Piece of Paper.
- **Clear menu**: Clear the selection, visible bars, a drum pad, the active chalk, or the entire canvas — each as one undo step.
- **Clipboard & shortcuts**: Cut (`Cmd/Ctrl+X`), Copy (`Cmd/Ctrl+C`), Paste (`Cmd/Ctrl+V`), Duplicate (`Cmd/Ctrl+D`), Select All (`Cmd/Ctrl+A`), Undo/Redo (`Cmd/Ctrl+Z`/`Y`), tools (`1`–`6`, `E`, `V`), zoom (`-`, `=`, `0`), bars (`[`, `]`), Delete/Backspace, and Escape.
- **Zoom and pan**: Zoom out well past the end of the song to see the whole composition as an island, or click **Fit** to frame everything. Pan freely with middle-mouse drag or `Space`+drag (tapping `Space` still places a dot in keyboard mode). Use **+ 4 bars** on the canvas desk to extend the song.

## How a Piece of Paper sounds

The physical sound engine runs `ui/spl/sketches/handwriting.spl` in the audio engine with no extra C++.

- **Stored strokes**: A stroke is a list of points (across, down, pressure, ms). Four curves are computed for the engine (`on`, `speed`, `place`, `beat-offset`) and played by the song's own beat clock.
- **Contact, scrape, squeal, board**: Steep angle hops into rhythmic dots (optionally locked to 1/8, 1/8 triplets, 1/16, 1/16 triplets, or 1/32). Pressure shapes scrape darkness and weight. Friction feeds stick-slip squeal (capped safely). Slate, paper, and glass provide three resonant bodies.
- **Live audition**: While drawing on a Piece of Paper overlay inside the Canvas, the Canvas composes the Paper's preview into its single `'chalk'` audition hold so both chalk tracks and fresh papers sound live without fighting over the audition slot.

## Key Files

| File | Role |
| --- | --- |
| `ui/os/doc/lock.js` | Lock lines, pitch/time pull, key + bend encoding |
| `ui/os/doc/chalk.js` | Pure chalk model: strokes, `rub` (slice/whole/drum/band), `clearRange`, `clearPad`, `drumHitAt`, clips |
| `ui/os/app/chalk.js` | Commands: `chalk.new`, `draw`, `rub`, `remove`, `change`, `paste`, `straighten`, `set`, `save` |
| `ui/os/app/sticky.js` | `sticky.put`, `move`, `size`, `change`, `amount`, `remove` and the playback copy |
| `ui/os/app/handwriting.js` | Piece of Paper commands: `hand.use`, `write`, `set`, `wipe`, `rub`, `duplicate`, `place`, `notes`, `lane` |
| `ui/handwriting-sheet.js` | Unified Canvas view, zoom/pan, clipboard, eraser options, drum grid, paper cards |
| `ui/handwriting.js` | Floating tactile Piece of Paper editor (`S88HandPaper`, aliased as `S88HandBoard`) |
| `ui/handwriting-art.js` | Chalk/pencil stroke rendering and `paperCard` canvas miniature |
| `ui/handwriting-room.js` | Room entry mounting the unified Canvas directly |
| `ui/daw-bar.js`, `ui/surface.js`, `ui/surface.css` | Top-level `Arrange | Room | Canvas | Map` integration and fullscreen `canvas-inside` layout |
| `ui/lock-pick.js` | Lock picker shared by Canvas and note editor |
| `tests/commands/chalk.js`, `tests/commands/handwriting.js` | Pure command and model tests |
| `tests/browser/chalk.mjs`, `tests/browser/handwriting.mjs`, `tests/browser/room-rows.mjs` | Browser interaction and responsive layout tests |

## Weak / Left Out

- Handwriting recognition and turning freehand paper strokes directly into melodic tunes are intentionally out of scope.
- A real pen and a real phone have not yet been tested physically.
- Swells are heard on playback rather than mid-stroke.
