# Notes and the note editor

<!-- guide -->

A pattern is a list of notes that a track plays. The tab **Clip**, in the editor under the song, is the note editor. There you draw a pattern, move its notes and set how each one is played.

With **Follow** on, each row shows the key you hear. When the chords change between repeats, the bar numbers and opening chord appear beside the clip name. The arrows skip repeats with the same chords and wrap around at either end. Playback keeps your view in place. Drag sideways to keep the pitch, or copy and paste on the same track to let the phrase follow the new chords. Drawing and moving use the nearest playable key. Scripts use written keys unless given `heardAt`, the start of the repeat in sixteenths from the start of the song.

## Purpose

Use the note editor to write a part by hand, or to correct a part that you recorded or that a script made. It shows the pattern of one track in one part of the song. A change is heard the next time the pattern comes round.

To write a part by typing, use [the command line](repl.md). To change notes while they play and keep the pattern as it is, use [mangles](mangles.md). To see several tracks on staves, use [the score](score.md).

## The note editor window

![The note editor: 1 the tools, 2 the buttons that write what you play, 3 the grid that notes move by, 4 the length of the pattern, 5 the menus that change notes, 6 the keys, 7 a note, 8 the velocity of each note, 9 the settings of the chosen note](img/notes-editor.png)

Time runs from left to right in steps. A step is a sixteenth note, so a bar of 4/4 has 16 steps. Pitch runs from low to high. The lighter rows have the root of the key.

To open a pattern:

1. Click the name of the track.
2. Click the name of a part of the song.
3. Click the tab **Clip**.
   The notes of the track in that part appear. When it has none, press **Add notes here**.

A click on a block of notes in the song does all three steps at once.

On a drum track, each row is a pad of the kit, and a cell is lit where there is a hit. [Drawing a beat](rhythm.md#drawing-a-beat) has the steps.

The buttons above the grid stand in groups. The first group has the tools, the second writes what you play, and the third sets the grid, the length and the size. The menus **Time**, **Pitch** and **Velocity** change notes that are there. **Transforms**, **Rules** and **SUB** change what plays each time round. [Controls](ref/ref-controls.md) lists every control of the tab, and [Keyboard shortcuts](ref/ref-keys.md) its keys.

## The tools

The tool decides what happens on the empty grid. On a note, **Select**, **Pencil** and **Brush** all do the same: you can choose it, move it, change its length and delete it.

Table: On a note, with Select, Pencil or Brush

| What you do | With a mouse | With a finger |
| --- | --- | --- |
| Choose it | Click it. | Tap it. |
| Move it | Drag it. | Tap it, then drag it. Or hold it, then drag. |
| Make it longer or shorter | Drag its right end. | Tap it, then drag its right end. |
| Delete it | Double-click it, or choose it and press Delete. | Double-tap it, or tap it and press the bin beside it. |
| Open its menu | Right-click it. | Hold it and let go, or press the dots beside the bin. |
| Choose more than one | Click the others with Shift. | Drag a box with **Select**. |
| Copy it | Drag it with Alt. | Choose **Copy** or **Duplicate** in its menu. |
| Change only its time, or only its pitch | With **Select**, drag it with Shift. | |
| Move it off the grid | Drag it with Command, or with Control on a PC. | Set **Snap** to **Off**. |

When several notes are chosen, all of them move or change length together.

Table: On the empty grid

| Tool | Key | A press | A drag |
| --- | --- | --- | --- |
| **Select** | 1 | Lets go of the chosen notes. A double press adds a note. | Chooses the notes inside the box you draw. |
| **Pencil** | 2 | Adds one note. | Adds one note of the length you drag. |
| **Brush** | 3 | Adds a note one step of the grid long. | Adds a note at each grid line, on the same row. Hold Shift to change pitch as you drag. |
| **Line** | 8 | Adds one note. | Adds a run that goes up and down with the line you draw. |
| **Eraser** | 4 | Nothing. | Removes every note it touches. |

With the **Line**, a drag that begins over notes gives them a new tune. They keep their rhythm and their lengths, and take their pitches from the line you draw. If several notes are chosen, only those change. The **Pencil** does the same while you hold Shift.

A press with the **Eraser** on a note removes it. The **Eraser** never moves a note. A drag on the empty grid with Command, or with Control on a PC, draws a box whichever tool you hold.

Table: The other tools

| Tool | Key | Function |
| --- | --- | --- |
| **Scissors** | 5 | Cuts a note in two where you click. |
| **Glue** | 6 | Joins a note to the next one. |
| **Velocity** | 7 | Makes a note louder or softer as you drag up or down. |

Drums work the same way. A hit has no length, so a drum track has no **Scissors** and no **Glue**, and the **Pencil** writes one hit. With the **Pencil** or the **Brush**, a press on a hit takes it out again. With **Select**, a press chooses the hit and a double press deletes it.

On a phone, one finger on the empty grid moves the page of notes. To drag out a long note or a box, hold your finger still for a moment first. The **Brush** and the **Eraser** start at once. Two fingers scroll and zoom, and never write.

## One note at a time on each key

Notes on the same key never lie over each other. When you put a note on top of another, the earlier one stops where the new one starts. When both start together, the new one takes its place. This is so for notes that you draw, move, paste or play, and for notes that a command makes.

Two hits with different chances or groups may share a step, because only one of them may play. An older song can have such notes. They stay as they are until you change them.

## The menu of a note

Right-click a note, or hold it with a finger. The menu works on every chosen note. Point at a choice to see its notes in the grid and to hear them. They are written only when you press.

Table: What the menu makes

| Choice | What it makes |
| --- | --- |
| **Repeat** | The same note again and again, as often as you choose, until the end of the note, the bar or the part. It can keep level, rise or fall. |
| **Arpeggio** | The notes of a chord one after another. With one note chosen, it uses the chord that the song has there. |
| **Chord** | A chord on the note, from the scale of the song. |
| **Roll** | Several quick strikes inside the length of the note. |
| **Strum** | The notes of a chord a little apart, as a hand plays strings. |
| **Octave** | A second note above or below, or the same note moved. |
| **Velocity** | Louder or softer notes. |
| **Chance** | A note that plays only some of the time. |
| **Split in two**, **Join** | Two notes from one, or one from several. |
| **Slide to the next** | A pitch that glides into the next note. |
| **Humanise** | Small differences in time and loudness. |

The same menu on the empty grid pastes there, or writes a note, a chord or an arpeggio of the chord that the song has there.

## Writing one step at a time

With **Step** you enter notes from a keyboard at your own pace. It works with the song stopped, and while the part plays round and round.

To write a line step by step:

1. Press **Step** above the grid.
   A red line shows where the next note goes. The keys appear, with the letters of the computer's keyboard on them.
2. Choose the length of a step, from **1/4** to **1/32**.
3. Play a note on a MIDI keyboard, on the letters, or on the screen.
   The note is written, and the red line moves on when you let go.
4. Hold several keys together to write a chord.
5. Press **Step** again when you are done.

Table: The keys in Step

| Key | Button | Function |
| --- | --- | --- |
| Space | **Rest** | Leaves a step empty. |
| Enter | **Tie** | Holds the last note through one more step. |
| Backspace | **Back** | Takes back the last step. |
| Left, Right | | Move the red line. A press on the ruler puts it anywhere. |
| Escape | | Turns **Step** off. |

At the end of the pattern, **Step** says that the part is full. Turn on **Extend** to add a bar and go on.

On a drum track the letters are the drums, and each one writes in its own row.

## Recording as you play

To record from the computer's keyboard:

1. Press **Record** above the grid.
   The keys appear with their letters. A bar is counted, and then the part goes round.
2. Play the letters. A is C, W is the black key beside it, and S is D.
3. Press **Record** again to stop.

A MIDI keyboard records in the same way. With a MIDI keyboard on, **Record** leaves the letters off. Press **Keys** to turn them on.

Table: The settings beside the keys

| Control | Key | Function |
| --- | --- | --- |
| The arrows beside **C4** | Z, X | Move the letters down or up by an octave. |
| **Velocity** | C, V | Sets how loud the letters play. |
| **Click** | | Plays the beat. |
| **Quantise** | | Sets how far each note moves to the grid. At 0 the notes stay as you played them. |
| **Count in** | | Counts one bar or two before it records. |

While the letters are on, they only play notes and do not work as shortcuts. **Keys** is lit as long as they are on.

## Staying in the key, or on the chords

**Lines** says which rows a note may be on. New notes, painted notes and notes you move all go to the nearest one, and those rows are tinted.

- The song's own key is there from the start, so a quick sketch has no wrong notes in it.
- **Chords** gives only the notes of the chord that is playing. The rows change where the harmony does, so a tune drawn over them fits.
- **Pure ratios**, and scales from around the world, have notes that lie between two keys. The note is written on a key and bent to its place.
- **Chromatic** lets you put a note anywhere: use it for a passing note.

Notes that are there already stay where they are. To see only the rows you can use, choose **On the lines** under **View**.
It is the same lock that the [Handwriting](studios.md#handwriting) sheet draws on.

## Changing several notes at once

To move part of a pattern up by an octave:

1. Press 1 for **Select**.
2. Drag a box around the notes.
   The chosen notes have a dark outline.
3. Press Shift and the Up arrow.
   The notes move up by an octave and stay chosen.

The other arrow keys move the notes by a semitone or by a step.

The menus above the grid have the larger changes. They work on the chosen notes, or on all of them when none is chosen.

Table: The menus and panels above the grid

| Button | What it does |
| --- | --- |
| **Time** | Quantises or humanises notes, joins them up, reverses them, or doubles or halves their speed. |
| **Pitch** | Moves notes by a semitone or an octave, and turns them upside down. It also sets whether the **Pencil** writes one note or a chord. |
| **Velocity** | Makes notes louder or softer, or shapes a swell or a fade. |
| **Transforms** | Changes what plays, bar by bar. **Take off** brings back the notes that you wrote. See [Mangles](mangles.md#the-transform-lanes). |
| **Rules** | Adds [rules](mangles.md) that change the notes as they play, and [lanes](automation.md#pattern-lanes) that move a setting. |
| **SUB** | Makes a part of the pattern different each time round. |
| **View** | Chooses which rows show. It also opens the pattern as sheet music, in [the Score room](#room:score/in). |

## Setting how a note is played

The lane at the bottom shows the velocity of each note. Drag across it to set the velocity of many notes.

To make a note play about half of the time:

1. Click the note.
   Its settings appear at the right.
2. Drag **Chance** to the middle.
   The note now plays in about half of the passes.

Table: The settings of a chosen note

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Velocity** | 1 to 127 | 100 | Sets how hard the note is played. |
| **Chance** | 0 to 100% | 100% | Sets the chance that the note plays each time round. |
| **Repeats** | 1 to 8 | 1 | Sets how many times the note is struck inside its length. |

With several notes chosen, the settings work on all of them.

## Changing the length of a pattern

A pattern has between 1 and 256 steps. Patterns of different lengths can play together, and each one repeats at its own length.

The button beside **Snap** shows the length. Press it to choose **1 bar**, **2 bars** or **4 bars**. **Double length** in the same menu repeats the notes in the second half. The command [`pattern.length`](ref/cmd-pattern.md#pattern-length) sets any number of steps.

## One pattern in several parts

A pattern often plays in several parts of the song, and a change in one part changes the others. The panel at the right says in how many places the notes play.

To change one part alone:

1. Click the name of the part.
2. Press **Make unique** on the tab **Clip**. On a phone it is in the menu of the length.
   The part gets a copy of the pattern.
3. Change the notes.
   The other parts stay as they were.

## Making a SUB

A SUB is a box around part of a pattern. It has versions, and they take turns, one each time the pattern comes round. Version **A** is the notes that were there. Use a SUB for an ending that changes every fourth time.

![A SUB: 1 the box on the notes, 2 the corner that sizes it, 3 draws a new box, 4 what makes its notes, 5 the versions](img/notes-sub.png)

To make a SUB:

1. Press **SUB** above the grid.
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
2. Choose two notes in the box with **Select**.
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
preset.load for="patch" name="Felt piano, sampled" track=2
pattern.length value=32
note.add notes=[
  [0, "G4", 4, 90],
  [4, "B4", 4, 80],
  [8, "D5", 8],
  [16, "C5", 4, 84],
  [20, "A4", 4, 76],
  [24, "G4", 8, 88]
]
```

### Writing notes as text

[`phrase.put`](ref/cmd-pattern.md#phrase-put) reads the names of notes. `@` sets a length in steps, `~` is a rest, and square brackets hold a chord. A bar line has no effect, and helps you to read the text.

```spl staff
setup(3, 0, "LEFT HAND", 58, [0, 0, 22])
preset.load for="patch" name="Felt piano, sampled" track=3
phrase.put track=3 bar=1 bars=2 text="g2@4 [d3,g3,b3]@4 [d3,g3,b3]@8 | c3@4 [e3,g3,c4]@4 d3@2 [f#3,a3,c4]@6"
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
track.select track=2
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
say f"{len(out)} notes, from {notename(keys_[0])} to {notename(keys_[-1])}"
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
preset.load for="patch" name="Fat saw bass" track=1
patch.value key="glideMode" value=2
pattern.length value=16
let line_ = [43, 43, 50, 43, 55, 50, 41, 42]
let k = 0
for hit in on.value as s
  if hit == 1 or hit == true
    let strong = s % 4 == 0
    note.add notes=[[s, line_[k % len(line_)], strong ? 3 : 1, strong ? 112 : 84, {a: strong ? 1 : 0, g: k % 4 == 3 ? 1 : 0, p: strong ? 100 : chance.value, o: strong ? 0 : late.value, r: s == 14 ? 2 : 1}]]
    k = k + 1
  end
end
say f"{k} notes in the bar"
```

### A SUB in a script

`sub`, from [the `songs` library](ref/lib-songs.md), takes a first step, a length, a lowest and a highest key, how many times version A plays, and the other versions.

```spl
track.select track=2
pattern.clear
pattern.length value=32
note.add notes=was
sub(24, 8, 48, 96, 3, [[n(0, 67, 2, 90), n(2, 69, 2, 92), n(4, 71, 2, 96), n(6, 74, 2, 104)]])
say "The last half bar plays as written three times. The fourth time, it goes up to D."
```

### Links and groups in a script

The next cell writes a bar where four notes take turns, and the last of them brings a high note with it.

```spl
track.select track=2
pattern.clear
note.add notes=[n(0, 57, 2, 104), n(4, 60, 2, 96), n(8, 64, 2, 96), n(12, 67, 2, 100), n(14, 76, 2, 90)]
sub.add step=0 length=16 low=48 high=84
sub.group sub=0 notes=[[0, 57], [4, 60], [8, 64], [12, 67]] how="IN TURN" count=2
sub.line sub=0 from=[12, 67] to=[14, 76] when="PLAYS" then="PLAY"
say "Two notes each time round, and the high one with the last"
```

### Growing notes in a script

`sub.life` sets a rule, a first picture and how cells become notes. The rule is a name from the menu or text such as `B36/S23`.

```spl
track.select track=2
pattern.clear
sub.add step=0 length=16 low=48 high=72
sub.life sub=0 rule="CONWAY" shape="gliders" keys="FIVE" most=3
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
