# Transformation toolkit

<!-- guide -->

The transformation toolkit turns musical edits into small visual programs on a grid. Each tile performs one pure transformation on notes. Arrange tiles left to right for a sequence, branch down to send the same notes along a second voice or path, and join branches back together.

## Purpose

Use the transformation toolkit to build canons, fugues, variations, drum fills, walking bass lines, and rhythmic patterns without rewriting notes by hand. The same grid and the same saved programs work in five places:

- **Notation**: choose bars, open **Transform**, see the engraved preview on staves before accepting, and keep your original subject intact.
- **Clip** (note editor): open **Transforms** beside the piano roll (or above it on a phone) to shape chosen notes or the whole note or drum clip. Choosing **Transform** from a clip menu, search, or a `#transforms` link opens **Clip** with **Transforms** open on that clip. Audio clips do not have notes to transform.
- **Canvas**: drop a transform program on the sticky rail above the staff to shape the bars underneath.
- **Room** and **Machine Builder**: assign a transform program to a machine slot so its notes pass through your grid.

## Reading the grid

Notes enter at row 1, column 1 and flow left to right through neighboring cells. There are no free wires to untangle:

- **Right**: the output of a tile flows into its neighbor to the right.
- **Branch down**: a downward arrow sends a copy of the same notes into the row below.
- **Join up**: an upward arrow merges a lower row back into the row above.
- Leave rows unjoined to give each voice or track its own delay and range.

Every tile shows a clean drawn icon in its family's color and a short readable name. Click or press Enter on any tile to hear the music from that point, toggle **Bypass** (`B`) or **Mute** (`M`), and adjust its settings right below with sliders.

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

## Non-destructive by default

Transforming always keeps your original notes while the program is attached. Edit any note of the subject and every derived entry updates together:

- **Original** and **Transformed**: switch what you hear without changing the song or adding an undo step.
- **Remove**: take the program off and restore your original notes and any tracks it created, in one undo step. If you edited a created track by hand since applying, Stellate asks before removing it.
- **Write notes**: make the transformed result ordinary editable notes and drop the program link, in one undo step.

## Building a four-part fugue in Notation

Write a subject in Notation. Each new voice enters one subject later. The cadence takes two more bars.

To build a four-part fugue:

1. Press **Transform** in the Notation bar.
2. Choose **Fugue, four voices** under **Programs**.
   The preview shows the exposition on four staves.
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

All grid actions are also commands in the graph (`transform.make`, `transform.open`, `transform.save`, `transform.tile.add`, `transform.tile.move`, `transform.tile.remove`, `transform.tile.set`, `transform.branch`, `transform.join`, `transform.apply`, `transform.audition`, `transform.remove`, `transform.writeOut`, `transform.check`), so scripts can build and run transformations with no page open.

## Related topics

- [Notation](score.md)
- [Editing notes](notes.md)
- [Counterpoint](counterpoint.md) explains voice leading and fugue rules.
- [Mangles](mangles.md) changes notes as a pattern plays.
