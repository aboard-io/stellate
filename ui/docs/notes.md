# Notes and the note editor

<!-- guide -->

A pattern is a list of notes that a track plays. The note editor is the window in which you draw a pattern, move its notes and set how each one is played.

## Purpose

Use the note editor to write a part by hand, or to correct a part that you recorded or that a script made. It opens on one pattern of one track. A change is heard the next time the pattern comes round.

To write a part by typing, use [REPL commands](repl.md). To change notes while they play and keep the pattern as it is, use [mangles](mangles.md). To see several tracks on staves, use [the score](score.md).

## The note editor window

![The note editor: 1 the name of the track and the pattern, 2 the length, 3 the view and the pattern menu, 4 the tools, 5 the keys, 6 the grid, 7 a SUB, 8 the controls of the SUB, 9 the lane buttons, 10 the lane](img/notes-editor.png)

Time runs from left to right in steps. A step is a sixteenth note, so a bar of 4/4 has 16 steps. Pitch runs from low to high. A yellow row is the root of the key, and a blue row with a dot is a tone of the chord that plays there. A grey row is outside the scale. The dark bar along the bottom of a note shows its velocity.

On a drum track, each row is a pad of the kit. [Drum kits and pads](drum-kits.md) covers the menu of a row.

Table: The controls at the top

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **PLAY** | ON, OFF | OFF | Plays or stops the song. |
| **STEPS** | 1 to 256 steps | one bar | Sets the length of the pattern. The menu beside it has lengths in bars, half as long and twice as long. |
| **SNAP** | ON, OFF | ON | Holds notes to the steps while you move them. |
| **STAFF** | ON, OFF | OFF | Shows the pattern on a staff. |
| **VIEW** | Menu | none | Opens the four controls for the size of the grid. |
| **ACROSS** | 14 to 240 pixels | fitted | Sets the width of a step. |
| **DOWN** | 14 to 52 pixels, or 24 to 88 on a drum track | 24, or 52 on a drum track | Sets the height of a row. |
| **FIT** | Button | none | Fits the whole pattern in the window. |
| **SCALE ROWS ONLY** | ON, OFF | OFF | Hides the rows that are outside the scale and have no notes. |
| **PATTERN** | Menu | none | Holds the commands for the whole pattern. |

Table: The tools

| Tool | Key | Function |
| --- | --- | --- |
| **DRAW** | D | Adds a note where you click, moves a note that you drag, and changes the length at a note's right edge. |
| **SELECT** | S | Selects the notes inside a box that you drag. |
| **CUT** | none | Divides a note in two at the step you click. |
| **ERASE** | none | Removes the note you click. |
| **CHORD** | none | Adds three notes of the scale, a third apart, on the key you click. They are 4 steps long. |
| **VELOCITY** | V | Changes the velocity of a note that you drag up or down. The tool has the name of the lane in view, and sets that value. |
| **SUB** | B | Draws a SUB, a part of the pattern that has variants. |

A drum track has no **CHORD** tool.

### The controls of a selection

When notes are selected, their controls appear to the right of the tools. They name the note, or the number of notes. Four arrows move the selection a step earlier or later, and down or up a semitone. Two sliders set the value of the lane in view and the length, from 1 step to the length of the pattern. The selected notes keep their differences. Two icons duplicate and delete the selection.

**MORE** holds the other commands for the selection, and **PATTERN** holds the commands for every note.

Table: The commands in the two menus

| Command | Menu | Function |
| --- | --- | --- |
| **Up an octave**, **Down an octave** | Both | Moves the notes by an octave. |
| **Quantize: onto the steps** | Both | Puts each note exactly on its step, and makes its length a whole number of steps. |
| **Humanize: a little uneven** | Both | Moves each note off its step by up to 28 hundredths of a step, and its velocity by up to 14. |
| **Reverse** | Both | Reverses the order of the notes in time. |
| **Legato: each note to the next** | Both | Makes each note last until the next one starts. |
| **Split each in half** | **MORE** | Divides each note into two notes of half the length. |
| **Join into one** | **MORE** | Joins the selected notes into one. |
| **Make a Sub round them** | **MORE** | Puts a SUB around the selected notes. |
| **Select nothing** | **MORE** | Clears the selection. |
| **Duplicate the pattern** | **PATTERN** | Makes a copy of the pattern for this section, so that the other sections keep the original. |
| **Select every note** | **PATTERN** | Selects all the notes. |
| **Make a Sub** | **PATTERN** | Puts a SUB around one bar. |
| **Clear the pattern** | **PATTERN** | Removes every note. |

On a drum track, the menus leave out the octaves and legato.

## Opening the note editor

To open a pattern in the note editor:

1. Find the track on the timeline, and the section that has the pattern.
2. Click the pattern.
   The note editor opens. Its title is the name of the track and the name of the pattern.

Press Escape to close the window. If notes are selected, the first press clears the selection.

## Drawing notes

To draw a note:

1. Click **DRAW**.
2. Click an empty place in the grid.
   A note 2 steps long appears, with a velocity of 100. On a drum track it is 1 step long.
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

1. Click **SELECT**.
2. Drag a box around the notes.
   The selected notes have a yellow outline, and their controls appear beside the tools.
3. Choose **MORE > Up an octave**.
   The notes move up by an octave and stay selected.

The arrow keys do the same work. Up and Down move the selection by a semitone, and with Shift by an octave. Left and Right move it by a step. With no selection, they move every note.

Command-A selects every note. Command-C and Command-V copy and paste, and Command-D duplicates. Use Control on Windows and Linux.

## Setting how a note is played

The lane at the bottom shows one value for each note. The buttons above it choose the value. Notes that start together stand side by side in the lane.

Table: The lanes of the note editor

| Lane | Range | Default | Function |
| --- | --- | --- | --- |
| **VELOCITY** | 1 to 127 | 100 | Sets how hard the note is played. |
| **PROBABILITY** | 0 to 100% | 100% | Sets the chance that the note plays each time round. |
| **TIMING** | −50 to +50 hundredths of a step | 0 | Moves the note earlier or later than its step. |
| **RATCHET** | 1 to 8 | 1 | Sets how many times the note is struck inside its length. |

To make a note play about half of the time:

1. Click **PROBABILITY**.
   The lane shows the chance of each note.
2. Drag the bar under the note to the middle of the lane.
   The text beside the buttons gives the step and the chance.

To set the velocity of one note of a chord:

1. Click **VELOCITY** above the lane.
2. Click the **VELOCITY** tool, or press V.
3. Drag the note up or down in the grid.
   The dark bar on the note changes, and the note plays when you let go. Other selected notes change with it and keep their differences.

With any other tool, hold Command (Control on Windows and Linux) and drag the note.

## Drawing notes with the keyboard

To write a note without a pointer:

1. Press Tab until the grid has the focus.
   A cursor stands on one step of one row.
2. Press the arrow keys to move the cursor.
   Page Up and Page Down move it by an octave. Home and End move it to the first and the last step.
3. Press Return.
   A note appears. Return on a note removes it.
4. Press Shift-Right or Shift-Left to change the length.
5. Press + or − to change the value of the lane in view.

Option (Alt on Windows and Linux) with an arrow key moves the note under the cursor.

## Changing the length of a pattern

A pattern has between 1 and 256 steps. Patterns of different lengths can play together, and each one repeats at its own length.

To set the length:

1. Click the number beside **STEPS**.
2. Type the number of steps.
3. Press Return.
   The grid changes to the new length.

The **−** and **+** buttons change the length by a step. The menu beside them sets a length of 1, 2, 4 or 8 bars, and halves or doubles the length.

## Giving part of a pattern several variants

A SUB is a box around part of a pattern. It has variants, and the variants take turns, one each time the pattern comes round. Variant **V1** is the notes that were there. Use a SUB for an ending that changes every fourth time.

To make a SUB:

1. Select the notes with **SELECT**.
2. Choose **MORE > Make a Sub round them**.
   A box appears around the notes, and the controls of the SUB appear under the grid.
3. Click **VARIANT**.
   The box is empty, and **V2** is selected.
4. Draw the notes of the second variant inside the box.
5. Click **V1**.
   The first notes come back.
6. Click **+** beside **V1** until it says how many times the variant plays.
   The text beside the variants gives the length of the whole cycle.

You can also draw the box with the **SUB** tool.

A SUB has a type. **NOTES** is the one above. **LINKS** lets some notes decide which others play: see [Letting notes decide](#letting-notes-decide). **LIFE** grows its notes by a rule. You can change the type at any time, and the variants stay.

Table: The controls of a SUB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **NOTES**, **LINKS**, **LIFE** | One of three | **NOTES** | Sets what makes the notes in the box. |
| **V1**, **V2** and so on | Buttons | **V1** | Shows a variant. The number after × is how many times it plays. |
| **VARIANT** | Button | none | Adds an empty variant. |
| **CROP** | ON, OFF | ON | Keeps the notes in place when you resize the box. |
| **TILE** | ON, OFF | OFF | Repeats the notes to fill the box when you resize it. |
| **STRETCH** | ON, OFF | OFF | Spreads the notes or closes them up with the box. |
| **STARTS AT** | 1 to the length of the pattern | where you drew it | Sets the first step of the box. |
| **LENGTH** | 1 step to the length of the pattern | as you drew it | Sets the length of the box. |
| **HALF**, **DOUBLE** | Buttons | none | Halves or doubles the box. |
| **MUTATE** | Button | none | Changes some of the notes in the box by chance. |
| **DUPLICATE VARIANT** | Button | none | Copies the variant to a new one. |
| **DELETE VARIANT** | Button | none | Removes the variant. |
| **REMOVE SUB** | Button | none | Removes the box and keeps the notes that show. |

The controls from **STARTS AT** to **REMOVE SUB** are in the **MORE** menu of the SUB.

## Growing notes in a SUB

A LIFE SUB has cells in its box. A live cell is a note: its row is the key, and its column is the time. Each time the pattern comes round, a rule makes the next picture from the one before, so the part changes on every pass. It starts from the first picture each time the song starts, and an export has the same notes.

To grow notes:

1. Make a SUB, and click **LIFE** under the grid.
   Notes that were in the box are the first picture. An empty box gets two gliders.
2. Click a cell, or drag over several, to make cells or to take them away.
3. Open the menu with the name of the rule, and click a moving picture.
4. Click **PLAY**.
   The cells in the grid change each time round, and the number beside **PICTURE** goes up.

With the keyboard, move with the arrow keys and press Space for a cell. To see the pictures to come while nothing plays, click the arrows beside **PICTURE**. If you press the grid while a later picture shows, the first picture comes back for you to draw on.

Table: The controls of a LIFE SUB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| The rule | 56 rules, and your own | **CONWAY** | Sets how the cells grow. **YOURS** sets the neighbours that make a cell and keep one, or takes a rule as text. |
| **START** | Pictures | **TWO GLIDERS** | Sets the first picture. **RANDOM** gives another one at each click. |
| **GROWS** | Settings | **START AGAIN** | Sets what happens when the picture dies or settles, what is at the edges, and how many times round a picture lasts. |
| **NOTES** | Settings | **FIVE NOTES** | Sets the keys, the length of a cell, the most notes at once and the velocity. |
| **KEEP NOTES** | Button | none | Writes the picture that shows as ordinary notes and removes the box. |

After you open [LifeLab](generative.md#lifelab), **FROM LIFELAB** in the **MORE** menu puts its cells and its rule into the box.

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
| `g` | 0 or 1 | 0 | 1 slides into this note from the one before, in a sound whose glide mode is SLIDE. |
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

This bass line has accents, slides, chance and late notes. The first cell draws the steps that have a note. In the second cell, `glideMode` is 2, so that only the notes marked `g` slide.

```spl
let on = steps("on", "Where a note falls", [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0])
let chance = slider("chance", "Chance of the quiet ones", 0, 100, 60)
let late = slider("late", "How late the quiet ones are", 0, 40, 12)
```

```spl
setup(1, 1, "BASS", 74, [0, 0, 0])
preset.load for="patch" name="Fat saw bass" t=1
patch.value key="glideMode" value=2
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

### Letting notes decide

In a SUB, one note can decide whether another plays. Open the note editor, choose the SUB and press **LINKS** under the grid. Later, **LINES** opens the lines again.

To draw a line:

1. Choose what the line does.
   **PLAY** makes the second note play when the first does. **STOP** keeps it silent. **PLAY IF NOT** and **STOP IF NOT** act when the first note does not play.
2. Drag from the first note to the second.
   The same line drawn again takes it away.

A line is of use when the first note does not always play, so give that note a chance or put it in a group. A note that always played waits for its line once you draw a **PLAY** line to it.

With **GROUP**, click some notes in order. Each time round, the group plays one of them, or as many as you set.

Table: How a group picks

| Choice | Plays |
| --- | --- |
| **RANDOM** | Any of its notes. The chance of a note is its weight |
| **IN TURN** | One after another, in the order you clicked them |
| **SHUFFLE** | Each one once, in a new order every time |

The next cell writes a bar where four notes take turns, and the last of them brings a high note with it.

```spl
track.select t=2
pattern.clear
note.add notes=[n(0, 57, 2, 104), n(4, 60, 2, 96), n(8, 64, 2, 96), n(12, 67, 2, 100), n(14, 76, 2, 90)]
sub.add s=0 len=16 lo=48 hi=84
sub.group k=0 notes=[[0, 57], [4, 60], [8, 64], [12, 67]] how="IN TURN" n=2
sub.line k=0 from=[12, 67] to=[14, 76] when="PLAYS" then="PLAY"
say "Two notes each time round, and the high one with the last"
```

### Growing notes

`sub.life` sets a rule, a first picture and how cells become notes. The rule is a name from the menu or text such as `B36/S23`.

```spl
track.select t=2
pattern.clear
sub.add s=0 len=16 lo=48 hi=72
sub.life k=0 rule="CONWAY" shape="gliders" keys="FIVE" most=3
say "Two gliders cross the bar, a new picture each time round"
```

## Notes

- A pattern that is used in several sections is one pattern. A change in one section changes the others. Choose **PATTERN > Duplicate the pattern** first to change one section alone.
- A condition and a chance are decided each time the pattern comes round, so two passes can differ.
- A note that starts after the end of the pattern stays in the pattern and does not play. It plays again when you make the pattern longer.

## Related topics

- [Chords and voices](chords.md): how to write chords and lead their voices.
- [Rhythm from numbers](rhythm.md): how to make rhythms with rules.
- [Mangles](mangles.md): how to change notes as they play.
- [Pattern and note commands](ref/cmd-pattern.md): every command for notes, with its arguments.
- [Keyboard shortcuts](ref/ref-keys.md): the keys of the note editor.
