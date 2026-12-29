# Transformation toolkit

<!-- guide -->

The transformation toolkit turns musical edits into small visual programs on a grid. Each tile performs one pure transformation on notes. Arrange tiles left to right for a sequence, branch down to send the same notes along a second voice or path, and join branches back together.

## Purpose

Use the transformation toolkit to build canons, fugues, variations, drum fills, walking bass lines, and rhythmic patterns without rewriting notes by hand. The same grid and the same saved programs work in five places:

- **Notation**: choose bars, open **Transform**, see the engraved preview on staves before accepting, and keep it live or write it out.
- **Arrange**: open **Transform** from a clip menu or the lower panel's **Transform** tab.
- **Note editor**: open **Transforms** beside the piano roll to shape chosen notes or the whole pattern.
- **Canvas**: drop a transform program on the sticky rail above the staff to shape the bars underneath.
- **Room and Machine Builder**: assign a transform program to a machine slot so its notes pass through your grid.

## Reading the grid

Notes enter at row 1, column 1 and flow left to right through neighboring cells. There are no free wires to untangle:

- **Right**: the output of a tile flows into its neighbor to the right.
- **Branch down**: a downward arrow sends a copy of the same notes into the row below.
- **Join up**: an upward arrow merges a lower row back into the row above.
- **Separate rows**: unjoined rows exit as independent voices or tracks, each with its own delay and range.

Every tile shows a small picture of the notes after it in its family's color. Click or press Enter on any tile to hear the music from that point, toggle **Bypass** (`B`) or **Mute** (`M`), and adjust its settings with sliders.

## Tile families

Table: The six tile families

| Family | What its tiles do | Examples |
| --- | --- | --- |
| **Pitch** | Move, reflect, fold, or snap pitches | Transpose, Invert, Mirror, Octave, Fold range, Tonal answer, Snap to key, Widen leaps |
| **Time** | Reverse, stretch, shift, quantize, or repeat in time | Reverse, Augment, Diminish, Rotate, Delay, Repeat, Quantize, Swing, Stretto, Humanize, Legato, Euclid |
| **Shape** | Slice, thin, ornament, sequence, or contour phrases | Slice, Thin, Fill, Ornament, Sequence, Rhythm map, Arpeggiate, Dynamics, Codetta |
| **Voices** | Assign voices, harmonize, voice chords, or write counterpoint | Voice, Copy voice, Harmonize, Voicing, Counterpoint, Bass line |
| **Choice** | Gate notes by bar, count, pitch, voice, chance, or cellular rules | Every nth, On bars, Chance, Filter, By voice, Life |
| **Flow** | Branch, join, loop, call saved programs, or apply sticky moods | Split, Join, Loop, Program, Sticky |

## Live or written

A program can stay **Live** on a clip or score: edit any note of the subject and every derived entry updates together. Choose **Write out** to detach the link and keep all generated notes as ordinary notes. Both applying and writing out undo in a single step.

## Building a four-part fugue in Notation

Write a subject in Notation. Each new voice enters one subject later. The cadence takes two more bars.

1. Press **Transform** in the Notation bar.
2. Choose **Fugue, four voices** from the presets to see the four-stave exposition engraved live.
3. Press **Apply** to commit the live four-part exposition in one undo step.
4. Press **Play** to hear all four voices.

Edit a note in the live subject to update all four voices. Check the result for crossings and parallel fifths or octaves. To extend the fugue with an episode or stretto, add a **Slice** (`head`) plus **Sequence** tile, or a **Stretto** tile, right on the grid.

A pattern can hold 256 steps and 4,096 notes. Shorten the selection if the result does not fit.
A track that follows chords uses the pitches heard in the first section that plays the pattern.
If a pitch cannot sound exactly, the command leaves the pattern alone.

## Programs as SPL

Every grid saves as readable SPL using the [`transforms`](libraries.md) library and loads back into the exact same grid.

```spl
use "transforms"

let program = transform_grid("Canon", [
  [tile("voice", {voice: 1, range: "soprano"}, {down: true})],
  [tile("shift", {bars: 1}), tile("transpose", {mode: "semitone", amount: -7}), tile("voice", {voice: 2, range: "alto"})],
], {id: "canon", rows: 2, cols: 4, seed: 1})
```

All grid actions are also commands in the graph (`transform.make`, `transform.open`, `transform.save`, `transform.tile.add`, `transform.tile.move`, `transform.tile.remove`, `transform.tile.set`, `transform.branch`, `transform.join`, `transform.apply`, `transform.writeOut`, `transform.check`), so scripts can build and run transformations with no page open.
