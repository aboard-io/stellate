# Notes and the note editor

<!-- guide -->

A pattern is a list of notes that a track plays. The tab **Clip**, in the editor under the song, is the note editor. There you draw a pattern, move its notes and set how each one is played.

## Purpose

Use the note editor to write a part by hand, or to correct a part that you recorded or that a script made. It shows the pattern of one track in one part of the song. A change is heard the next time the pattern comes round.

To write a part by typing, use [the command line](repl.md). To change notes while they play and keep the pattern as it is, use [mangles](mangles.md). To see several tracks on staves, use [the score](score.md).

## The note editor window

![The note editor: 1 the tools, 2 the grid that notes move by, 3 the length of the pattern, 4 opens the changes for these notes, 5 the keys, 6 a note, 7 the velocity of each note, 8 the settings of the chosen note](img/notes-editor.png)

Time runs from left to right in steps. A step is a sixteenth note, so a bar of 4/4 has 16 steps. Pitch runs from low to high. The rows of the root of the key have a light colour.

To open a pattern:

1. Click the name of the track.
2. Click the name of a part of the song.
3. Click the tab **Clip**.
   The notes of the track in that part appear. When it has none, press **Add notes here**.

A click on a block of notes in the song does all three steps at once.

On a drum track, each row is a pad of the kit, and a cell is lit where there is a hit. [Drawing a beat](rhythm.md#drawing-a-beat) has the steps.

Table: The tools

| Tool | Key | Function |
| --- | --- | --- |
| **Pointer** | 1 | Chooses the notes inside a box that you drag. Drags the chosen notes, and with Alt a copy of them. |
| **Pencil** | 2 | Adds a note where you click. Drag for its length. |
| **Brush** | 3 | Adds a note on each step that you drag over. |
| **Eraser** | 4 | Removes the notes that you drag over. |
| **Scissors** | 5 | Cuts a note in two where you click. |
| **Glue** | 6 | Joins a note to the next one. |
| **Loudness** | 7 | Changes the loudness of a note that you drag up or down. |

A drum track has no scissors and no glue. [Controls](ref/ref-controls.md) lists the other controls of the tab, and [Keyboard shortcuts](ref/ref-keys.md) its keys.

## Drawing notes

To draw a note:

1. Press 2 for the **Pencil**.
2. Press an empty place in the grid, and drag to the right.
   A note appears and grows as you drag.

To change a note:

1. Drag the middle of the note to another step or another key.
   The note moves by the grid that **Snap** shows, and goes to the nearest of the **Lines**.
2. Drag the right end of the note to change its length.
3. Press Delete to remove it.
   **Undo** in the bar brings it back.

## Staying in the key, or on the chords

**Lines** says which rows a note may be on. New notes, painted notes and notes you move all go to the nearest one, and those rows are tinted.

- The song's own key is there from the start, so a quick sketch has no wrong notes in it.
- **Chords** gives only the notes of the chord that is playing. The rows change where the harmony does, so a tune drawn over them fits.
- **Pure ratios**, and scales from around the world, have notes that lie between two keys. The note is written on a key and bent to its place.
- **Every key** lets you put a note anywhere: use it for a passing note.

Notes that are there already stay where they are. To see only the rows you can use, choose **On the lines** under **View**.
It is the same lock that the [Handwriting](studios.md#handwriting) sheet draws on.

## Changing several notes at once

To move part of a pattern up by an octave:

1. Press 1 for the **Pointer**.
2. Drag a box around the notes.
   The chosen notes have a dark outline.
3. Press Shift and the Up arrow.
   The notes move up by an octave and stay chosen.

The other arrow keys move the notes by a semitone or by a step. A click with the right button of the mouse opens a menu that cuts, copies, pastes, splits and joins them.

**More** opens a panel with the larger changes. The tab **Change** makes notes straight, uneven, joined up or backwards, moves them in pitch, and shapes their loudness. It works on the chosen notes, or on all of them when none is chosen.

Table: The panel under More

| Tab | What it does |
| --- | --- |
| **Change** | Changes the notes that you wrote. |
| **Transforms** | Changes what plays, bar by bar, and leaves the notes as they are. See [Mangles](mangles.md#the-transform-lanes). |
| **As it plays** | Adds [rules](mangles.md) that change the notes, and [lanes](automation.md#pattern-lanes) that move a setting. |
| **Subs** | Makes a part of the pattern different each time round. |

**Score** opens the pattern in [the Score room](#room:score/in).

## Setting how a note is played

The lane at the bottom shows the loudness of each note. Drag across it to draw the loudness of many notes.

To make a note play about half of the time:

1. Click the note.
   Its settings appear at the right.
2. Drag **Chance** to the middle.
   The note now plays in about half of the passes.

Table: The settings of a chosen note

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Loudness** | 1 to 127 | 100 | Sets how hard the note is played. This is its velocity. |
| **Chance** | 0 to 100% | 100% | Sets the chance that the note plays each time round. |
| **Repeats** | 1 to 8 | 1 | Sets how many times the note is struck inside its length. |

With several notes chosen, the settings work on all of them.

## Changing the length of a pattern

A pattern has between 1 and 256 steps. Patterns of different lengths can play together, and each one repeats at its own length.

The buttons **1 bar**, **2 bars** and **4 bars** set the length. **Double** makes the pattern twice as long, with the notes again in the second half. The command [`pattern.len`](ref/cmd-pattern.md#pattern-len) sets any number of steps.

## One pattern in several parts

A pattern often plays in several parts of the song, and a change in one part changes the others. The panel at the right says in how many places the notes play.

To change one part alone:

1. Click the name of the part.
2. Press **Make this one different** on the tab **Clip**.
   The part gets a copy of the pattern.
3. Change the notes.
   The other parts stay as they were.

## Making a SUB

A SUB is a box around part of a pattern. It has versions, and they take turns, one each time the pattern comes round. Version **A** is the notes that were there. Use a SUB for an ending that changes every fourth time.

![A SUB: 1 the box on the notes, 2 the corner that sizes it, 3 draws a new box, 4 what makes its notes, 5 the versions](img/notes-sub.png)

To make a SUB:

1. Open the tab **Subs** under **More**.
2. Press **Draw a box**, and drag over the notes.
   A box appears around them, with a name at its corner.
3. Press the plus sign beside **A**.
   The box is empty, and version **B** is chosen.
4. Draw the notes of the second version inside the box.
5. Press **A**, and drag its slider to 3 times.
   The first version plays three times, and then the second once.

Drag the name of the box to move it, and its lower right corner to size it. **Change a few** moves some of its notes by chance. **Make it plain notes** removes the box and keeps the notes that show.

**Its notes** has three choices. **Written** is the one above. **Linked** lets some notes decide which others play. **Cells** grows the notes by a rule.

## Letting notes decide

In a SUB, one note can decide whether another plays.

To join two notes:

1. Press **Linked** beside **Its notes**.
2. Choose two notes in the box with the **Pointer**.
3. Choose what the first one must do, and what the second does then.
4. Press **Join these two**.
   A line joins the notes.

A line is of use when the first note does not always play, so give that note a chance or put it in a group. A note that always played waits for its line once you join it.

A group plays only some of its notes. Choose several notes in the box, set **How many play**, and press **Group these**.

Table: How a group picks

| Choice | Plays |
| --- | --- |
| **At random** | Any of its notes. The chance of a note is its weight. |
| **In turn** | One after another. |
| **Shuffled** | Each one once, in a new order every time. |

## Growing notes in a SUB

A SUB of cells has a picture in its box. A live cell is a note: its row is the key, and its column is the time. Each time the pattern comes round, a rule makes the next picture from the one before, so the part changes on every pass. It starts from the first picture each time the song starts, and an export has the same notes.

To grow notes:

1. Make a SUB, and press **Cells** beside **Its notes**.
   Cells appear in the box.
2. Choose a rule in the menu **Rule**.
   A sentence says what the rule does.
3. Choose a first picture in the menu **Begins as**.
4. Press the play button.
   The cells change each time round.

**Another** gives a first picture by chance. The box **As notes** sets the keys, the length of a cell, how many notes sound at once and how loud they are. **Make it plain notes** writes the picture that shows as ordinary notes.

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

### A SUB in a script

`sub`, from [the `songs` library](ref/lib-songs.md), takes a first step, a length, a lowest and a highest key, how many times version A plays, and the other versions.

```spl
track.select t=2
pattern.clear
pattern.len value=32
note.add notes=was
sub(24, 8, 48, 96, 3, [[n(0, 67, 2, 90), n(2, 69, 2, 92), n(4, 71, 2, 96), n(6, 74, 2, 104)]])
say "The last half bar plays as written three times. The fourth time, it goes up to D."
```

### Links and groups in a script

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

### Growing notes in a script

`sub.life` sets a rule, a first picture and how cells become notes. The rule is a name from the menu or text such as `B36/S23`.

```spl
track.select t=2
pattern.clear
sub.add s=0 len=16 lo=48 hi=72
sub.life k=0 rule="CONWAY" shape="gliders" keys="FIVE" most=3
say "Two gliders cross the bar, a new picture each time round"
```

## Notes

- A condition and a chance are decided each time the pattern comes round, so two passes can differ.
- A note that starts after the end of the pattern stays in the pattern and does not play. It plays again when you make the pattern longer.
- The two hands of a piano part are on two tracks. See [A piano is three tracks](genres.md#a-piano-is-three-tracks).

## Related topics

- [Chords and voices](chords.md): how to write chords and lead their voices.
- [Rhythm from numbers](rhythm.md): how to make rhythms with rules.
- [Mangles](mangles.md): how to change notes as they play.
- [Pattern and note commands](ref/cmd-pattern.md): every command for notes, with its arguments.
- [Keyboard shortcuts](ref/ref-keys.md): the keys of the note editor.
