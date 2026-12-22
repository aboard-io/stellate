# Notes and the note editor

<!-- guide -->

A pattern is a list of notes that a track plays. The note editor is the window in which you draw a pattern, move its notes and set how each one is played.

## Purpose

Use the note editor to write a part by hand, or to correct a part that you recorded or that a script made. It opens on one pattern of one track. A change is heard the next time the pattern comes round.

To write a part by typing, use [REPL commands](repl.md). To change notes while they play and keep the pattern as it is, use [mangles](mangles.md). To see several tracks on staves, use [the score](score.md).

## The note editor window

![The note editor: 1 the pattern's name and length, 2 the tools, 3 the commands, 4 the keys, 5 the grid, 6 the lane buttons, 7 the lane](img/notes-editor.png)

Time runs from left to right in steps. A step is a sixteenth note, so a bar of 4/4 has 16 steps. Pitch runs from low to high. A yellow row is the root of the key, and a blue row is a tone of the chord that plays there. On a drum track, each row is a pad of the kit.

The commands in the second row work on the selected notes. When no note is selected, a command works on every note of the pattern.

Table: The tools

| Tool | Function |
| --- | --- |
| **DRAW** | Adds a note where you click, moves a note that you drag, and changes the length at a note's right edge. |
| **SEL** | Selects the notes inside a box that you drag. |
| **CUT** | Divides a note in two at the step you click. |
| **ERASE** | Removes the note you click. |
| **CHORD** | Adds the three notes of a chord on the key you click, 4 steps long. |
| **SUB** | Draws a SUB, a part of the pattern that has versions. |
| **STAFF** | Shows the pattern on a staff. |

Table: The commands for notes

| Command | Function |
| --- | --- |
| **−1**, **+1** | Moves the notes down or up by a semitone. |
| **−OCT**, **+OCT** | Moves the notes down or up by an octave. |
| **SPLIT** | Divides each note into two notes of half the length. |
| **JOIN** | Joins the selected notes into one. |
| **DUP** | Repeats the selected notes after themselves. With no selection, doubles a pattern of up to 32 steps. |
| **DEL** | Removes the selected notes. |
| **QUANT** | Puts each note exactly on its step, and makes its length a whole number of steps. |
| **HUMAN** | Moves each note off its step by up to 28 hundredths of a step, and its velocity by up to 14. |
| **SNAP** | Holds notes to the grid while you move them. |
| **LEGATO** | Makes each note last until the next one starts. |
| **REV** | Reverses the order of the notes in time. |
| **FOLD** | Hides the rows that are not in the scale and have no notes. |
| **CLEAR** | Removes every note of the pattern. |

> **Note:** **DUP** in the top row is another command. It makes a copy of the whole pattern for this section, so that the other sections keep the original.

## Opening the note editor

To open a pattern in the note editor:

1. Find the track on the timeline, and the section that has the pattern.
2. Double-click the pattern.
   The note editor opens. Its title is the name of the track.

Press Escape to close the window.

## Drawing notes

To draw a note:

1. Click **DRAW**.
2. Click an empty place in the grid.
   A note 2 steps long appears, with a velocity of 100.
3. Drag from an empty place to the right to draw a longer note.
   The note grows as you drag.

To change a note:

1. Drag the middle of the note to another step or another key.
   The note moves by whole steps while **SNAP** is on.
2. Drag the right edge of the note to change its length.
3. Double-click the note to remove it.
   The note disappears. Command-Z (Control-Z on Windows and Linux) brings it back.

## Changing several notes at once

To transpose part of a pattern:

1. Click **SEL**.
2. Drag a box around the notes.
   The selected notes change colour.
3. Click **+OCT**.
   The notes move up by an octave and stay selected.

The arrow keys do the same work. Up and Down move the selection by a semitone, and with Shift by an octave. Left and Right move it by a step.

## Setting how a note is played

The lane at the bottom shows one value for each step that has notes. The buttons above it choose the value.

Table: The lanes of the note editor

| Lane | Range | Default | Function |
| --- | --- | --- | --- |
| **VEL** | 1 to 127 | 100 | Sets the velocity: how hard the note is played. |
| **PROB** | 0 to 100% | 100% | Sets the chance that the note plays each time round. |
| **TIMING** | −50 to +50 hundredths of a step | 0 | Moves the note earlier or later than its step. |
| **RATCHET** | 1 to 8 | 1 | Sets how many times the note is struck inside its length. |

To make a note play about half of the time:

1. Click **PROB**.
   The lane shows the chance of each note.
2. Drag the bar under the note to the middle of the lane.
   The text beside the buttons gives the step and the chance.

## Changing the length of a pattern

A pattern has between 1 and 256 steps. Patterns of different lengths can play together, and each one repeats at its own length.

To set the length:

1. Click the number at the top of the window.
2. Type the number of steps.
3. Press Return.
   The grid changes to the new length.

The buttons **16**, **32** and **64** set a length of 1, 2 or 4 bars of 4/4. **½×** and **2×** halve and double the length.

## Giving part of a pattern several versions

A SUB is a box around part of a pattern. It has versions named A, B and so on, and the versions take turns. Version A is the notes that were there. Use a SUB for an ending that changes every fourth time.

To make a SUB:

1. Select the notes with **SEL**.
2. Click **SUB** in the second row.
   A box appears around the notes, and the controls for its versions appear.

## In SPL

A note is a map. A note needs only `s` and `n`, and the other fields have defaults.

Table: The fields of a note

| Field | Range | Default | Meaning |
| --- | --- | --- | --- |
| `s` | 0 to 255 | 0 | The step it starts on, counted from 0. |
| `n` | 0 to 127 | 60 | The key. 60 is middle C. On a drum track, the pad, 0 to 7. |
| `l` | 0.01 to 256 steps | 1 | The length. |
| `v` | 1 to 127 | 100 | The velocity. |
| `a` | 0 or 1 | 0 | 1 is an accent. |
| `g` | 0 or 1 | 0 | 1 slides into this note from the one before, on a track in **MONO**. |
| `p` | 0 to 100% | 100 | The chance that it plays. |
| `r` | 1 to 8 | 1 | How many times it is struck. |
| `o` | −100 to 100 hundredths of a step | 0 | How early or late it is. |
| `c` | 0 to 5 | 0 | When it plays: 0 always, 1 to 3 one time in 2, 3 or 4, 4 in a fill, 5 not in a fill. |

[`note.add`](ref/cmd-pattern.md#note-add) adds a list of notes to the pattern of the selected track. This cell writes a tune of two bars.

```spl staff
use "songs"
song.init
song.name value="NOTES"
song.bpm value=96
song.key value=7
song.scale value="MAJOR"
setup(2, 0, "KEYS", 70, [0, 0, 22])
preset.load for="patch" name="Felt piano, sampled" t=2
pattern.len value=32
note.add notes=[
  {s: 0, n: 67, l: 4, v: 90},
  {s: 4, n: 71, l: 4, v: 80},
  {s: 8, n: 74, l: 8, v: 100},
  {s: 16, n: 72, l: 4, v: 84},
  {s: 20, n: 69, l: 4, v: 76},
  {s: 24, n: 67, l: 8, v: 88}
]
```

### Writing notes as text

[`phrase.put`](ref/cmd-pattern.md#phrase-put) reads the names of notes. `@` sets a length in steps, `~` is a rest, and square brackets hold a chord. A bar line has no effect, and helps you to read the text.

```spl staff
setup(3, 0, "LEFT HAND", 58, [0, 0, 22])
preset.load for="patch" name="Felt piano, sampled" t=3
phrase.put t=3 bar=1 bars=2 text="g2@4 [d3,g3,b3]@4 [d3,g3,b3]@8 | c3@4 [e3,g3,c4]@4 d3@2 [f#3,a3,c4]@6"
```

### Changing notes by a rule

A script reads the notes as a list, changes the list and writes it back. Run the first cell for the controls, then move them while the second cell plays.

```spl
use "widgets"
use "theory"
let up = slider("up", "Move by scale steps", -7, 7, 0)
let flip = toggle("flip", "Upside down", false)
let back = toggle("back", "Backwards", false)
let lean = slider("lean", "Get louder through the bar", -60, 60, 0)
```

```spl staff
track.select t=2
let was = song.tracks[2].patterns[0].notes
let out = []
for x in was
  let n = x.n
  if flip.value
    n = 142 - n
  end
  n = step_scale(snap(n, "G4", "MAJOR"), "G4", "MAJOR", up.value)
  let s = back.value ? 32 - x.s - x.l : x.s
  push(out, {s: s, n: n, l: x.l, v: clamp(round(x.v + lean.value * (s % 16 / 16 - 0.5)), 1, 127)})
end
pattern.clear
note.add notes=out
let keys_ = sort(map(out, key_of))
say str(len(out)) + " notes, from " + notename(keys_[0]) + " to " + notename(keys_[len(keys_) - 1])
def key_of(x)
  return x.n
end
```

**Upside down** turns each note over around the B in the middle. A step up by three semitones becomes a step down by three. `snap` then moves the note to the nearest note of the key.

### Using the other fields

This bass line has accents, slides, chance and late notes. The first cell draws the steps that have a note.

```spl
let on = steps("on", "Where a note falls", [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0])
let chance = slider("chance", "Chance of the quiet ones", 0, 100, 60)
let late = slider("late", "How late the quiet ones are", 0, 40, 12)
```

```spl
setup(1, 1, "BASS", 74, [0, 0, 0])
preset.load for="patch" name="Fat saw bass" t=1
pattern.len value=16
let line_ = [43, 43, 50, 43, 55, 50, 41, 42]
let k = 0
for hit in on.value as s
  if hit == 1 or hit == true
    let strong = s % 4 == 0
    note.add notes=[{s: s, n: line_[k % len(line_)], l: strong ? 3 : 1, v: strong ? 112 : 84, a: strong ? 1 : 0, g: k % 4 == 3 ? 1 : 0, p: strong ? 100 : chance.value, o: strong ? 0 : late.value, r: s == 14 ? 2 : 1}]
    k = k + 1
  end
end
say str(k) + " notes in the bar"
```

### Making a SUB

`sub`, from [the `songs` library](ref/lib-songs.md), takes a first step, a length, a lowest and a highest key, how many times version A plays, and the other versions.

```spl
track.select t=2
pattern.clear
pattern.len value=32
note.add notes=was
sub(24, 8, 48, 96, 3, [[n(0, 67, 2, 90), n(2, 69, 2, 92), n(4, 71, 2, 96), n(6, 74, 2, 104)]])
say "The last half bar plays as written three times. The fourth time, it goes up to D."
```

## Notes

- A pattern that is used in several sections is one pattern. A change in one section changes the others. Use **DUP** in the top row first to change one section alone.
- A condition and a chance are decided each time the pattern comes round, so two passes can differ.
- A note that starts after the end of the pattern stays in the pattern and does not play. It plays again when you make the pattern longer.

## Related topics

- [Chords and voices](chords.md): how to write chords and lead their voices.
- [Rhythm from numbers](rhythm.md): how to make rhythms with rules.
- [Mangles](mangles.md): how to change notes as they play.
- [Pattern and note commands](ref/cmd-pattern.md): every command for notes, with its arguments.
- [Keyboard shortcuts](ref/ref-keys.md): the keys of the note editor.
