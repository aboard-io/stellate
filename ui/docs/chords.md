# Chords and voices

<!-- guide -->

A chord is several notes that sound together. A progression is the row of chords under a section, and each chord in it has a length in beats. The chord window is where you write a progression, and tracks can follow the chords as they change.

## Purpose

Use the chord window to choose the harmony of a section: which chords play, in what order and for how long. The chords are not a part that you hear. They are instructions, and each track follows them or ignores them.

To write the notes of a chord part yourself, use [the note editor](notes.md) or the cells on this page. To write two or more tunes that sound together, use [counterpoint](counterpoint.md).

## The chord window

![The chord window: 1 the views, 2 the ready-made sets and the progression, 3 the circle of fifths, 4 the key and the mode, 5 the list of chords, 6 changes to all of them, 7 changes to the selected chord](img/chords-window.png)

The line above the list gives the name of the progression, the number of chords, and how many beats of the section they fill. If other scenes use the progression too, the line gives their number. A change here changes them all.

On the circle, the outer ring holds the major chords and the inner ring the minor chords. A neighbour is a fifth away. The shaded chords belong to the key, and each numbered dot is a chord of the progression.

Table: The controls at the top

| Control | Function |
| --- | --- |
| **LOOP** | Plays the progression round and round, without the song. The button becomes **STOP**. |
| **CIRCLE** | Shows the circle of fifths and the list. This view is the default. |
| **TONNETZ** | Shows a map on which each triangle is a chord and each corner is a note. |
| **BOTH** | Shows the circle and the map together. |
| **VOICES** | Shows the notes that each chord uses. |
| **SETS** | Replaces the chords with a well-known progression, such as a 12-bar blues. |
| **PROGRESSION** | Chooses another progression of the song for this section, makes a copy for this section alone, or gives this one to all sections. |
| **OWN COPY** | Makes a copy of the progression for this section alone. It appears when the progression is shared. |

Table: The key and the mode, under the circle

| Control | Function |
| --- | --- |
| The mode button | Shows the key, the mode and its notes. Its list sets the scale of the song. The notes of the patterns stay as they are, and the chords move to the degrees of the new scale. |
| The arrow to the left | Moves the whole song down a fifth, with its notes. The button has the name of the new key. |
| The arrow to the right | Moves the whole song up a fifth, with its notes. |

Table: The controls in the list

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| The number | Drag | none | Puts the chord in another place. |
| Name | Button | none | Selects the chord and plays it. |
| Keyboard | none | none | Shows the notes of the chord. |
| Quality | [the chord qualities](ref/ref-chords.md) | the chord of the scale | Sets the kind of chord, such as **MAJ7** or **SUS4**. |
| **−**, **+** | 1 to 64 beats | 4 beats | Changes the length by a beat, or by 2 beats with Shift. |
| The cross | Button | none | Removes the chord. |
| **CHORD** | Button | none | Adds the chord that most often follows the selected chord. |

Table: The controls of the selected chord

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **DUPLICATE** | Button | none | Puts a copy after the chord. |
| **Lowest note** | **ROOT**, **1ST**, **2ND**, **3RD** | **ROOT** | Sets the inversion: which note of the chord is lowest. **3RD** is there for chords of four notes. |
| **Move** | **SEMITONE** or **FIFTH**, down or up | none | Moves the chord. |
| **Add what often follows** | Up to 5 chords | none | Adds the chord you click after this one. |
| **Add a near chord** | 3 chords | none | Adds a chord that you reach by moving one note. The section on neighbour chords explains the three. |
| **BASS NOTE** | OFF, or 12 notes | OFF | Puts another note under the chord. |
| **LOW ROOT** | ON, OFF | OFF | Adds the root an octave lower. |
| **HOLD A NOTE** | OFF, or 12 notes for 1 to 8 chords | OFF | Holds one low note under several chords: a pedal. |
| **AUTO VOICING** | Button | none | Gives the octaves back to the program. It appears when you have moved a note of the chord. |

**BASS NOTE**, **LOW ROOT** and **HOLD A NOTE** are in the fold named **BASS**.

Table: The commands under CHANGE ALL CHORDS

| Command | Function |
| --- | --- |
| **SEMITONE**, **FIFTH** | Moves every chord down or up by a semitone or a fifth. |
| **C ↔ Am** | Changes every chord to its relative. |
| **C ↔ Cm** | Changes every chord between major and minor on its own root. |
| **REVERSE** | Reverses the order. |
| **ROTATE** | Moves the first chord to the end. |
| **HALF**, **DOUBLE** | Halves or doubles every length. |
| **CLEAR** | Removes every chord. |

## Writing a progression

To open the chord window:

1. Find the **CHORDS** row on the timeline.
2. Click a chord of the section.
   The chord window opens with that chord selected.

To write a progression from nothing:

1. If other sections must keep their chords, click **OWN COPY**.
   The line above the list no longer says that the progression is shared.
2. Open **CHANGE ALL CHORDS** and click **CLEAR**.
   The list says that it has no chords.
3. Click a chord on the circle for each chord that you want, in order.
   Each click adds a chord of 4 beats and plays it.
4. Click **LOOP**.
   The progression plays round and round.

To change one chord:

1. Click the name of the chord in the list.
   The row is outlined, and the chord plays.
2. Choose a quality from the menu beside the keyboard.
3. Click **1ST** under **Lowest note**.
   The third of the chord is now the lowest note.
4. Click **+** in the row to make the chord a beat longer.

You can also drag a numbered dot to another chord on the circle. Drag the small yellow dot round the numbered one to change the length.

## Changing the key

To move the song to another key:

1. Click **CIRCLE**.
2. Drag from the middle of the circle to a chord.
   The key and scale under the circle change, and the notes move to the new key.

Shift-click a chord on the circle for the same result. The key button in the top bar has the same choices as a menu.

## Moving one voice of a chord

The program chooses the octave of each note so that the hand moves as little as possible. The **VOICES** view shows its choice. A green line joins a note that stays, and a dashed blue line joins notes that move.

To choose a note yourself:

1. Click **VOICES**.
2. Drag a note up or down.
   The button at the top of that chord now says **YOURS**.
3. Click **YOURS** to give the choice back to the program.
   The button says **AUTO** again, and the notes go back.

The **HOLD** row at the bottom of this view holds a low note. Click under a chord to hold its root for up to four chords. Click again to remove it.

## How a track follows the chords

A pattern is written over the first chord, which is the home chord. When the chord changes, a track that follows moves its notes. The Studio shows the choice as **DEGREE** and **OFF** in the **OPS** view of a track. [`track.follow`](ref/cmd-track.md#track-follow) sets all four.

Table: The ways a track can follow

| Value | Function |
| --- | --- |
| OFF | Plays the notes as written. Drums start with this value. |
| DEGREE | Moves the notes by steps of the scale, so that they stay in the key. Other tracks start with this value. |
| SEMITONE | Moves every note by the same number of semitones as the root. |
| CHORD TONES | Moves each note to a note of the chord. |

## In SPL

`pitches` counts semitones up from a root. Four semitones and seven make a major chord.

```spl
use "music"
use "theory"
use "songs"
let chord_c = pitches("C4", [0, 4, 7])
say "major  " + chord_c
say "minor  " + pitches("C4", [0, 3, 7])
say "major seventh  " + chord("C4", "MAJ7")
```

Every second note of a scale, three at a time, gives the seven triads of that scale. [`numeral`](ref/lib-theory.md#numeral) names them. Capitals are major, and small letters are minor.

```spl
for d in range(7)
  let tones = triad("C4", "MAJOR", d)
  say numeral("MAJOR", d) + "  " + chord_name(tones) + "  " + tones
end
```

### Playing four chords

This cell plays C, G, A minor and F, each chord from its root. The hand jumps at each bar.

```spl staff
def block(tones, start, length)
  let out = []
  for k in tones
    push(out, {s: start, n: k, l: length, v: 88})
  end
  return out
end
song.init
song.name value="FOUR CHORDS"
song.bpm value=92
setup(2, 0, "KEYS", 70, [10, 20, 40])
let row = [triad("C4", "MAJOR", 0), triad("C4", "MAJOR", 4), triad("C4", "MAJOR", 5), triad("C4", "MAJOR", 3)]
let jumpy = []
for tones in row as bar
  jumpy = jumpy + block(tones, bar * 16, 15)
end
pattern.len value=64
note.add notes=jumpy
```

[`voice_lead`](ref/lib-theory.md#voice-lead) moves each chord to the octaves nearest the chord before it. The next cell plays the same chords led in this way. Listen for the notes that stay still from one bar to the next.

```spl staff
let hand = row[0]
let led = block(hand, 0, 15)
for bar in range(1, 4)
  hand = voice_lead(hand, row[bar])
  led = led + block(hand, bar * 16, 15)
end
track.select t=2
pattern.clear
note.add notes=led
```

### Writing four voices

[`chorale`](ref/lib-writing.md#chorale) takes each chord as four notes, from bass to soprano. It puts the two low voices on one track and the two high voices on another. `@4` holds a chord for four beats.

```spl staff
use "writing"
song.init
song.name value="CHORALE"
song.bpm value=80
song.key value=0
setup(2, 0, "LOW", 72, [0, 0, 45])
setup(3, 0, "HIGH", 72, [0, 0, 45])
fresh(2)
fresh(3)
chorale(2, 3, "c3,g3,e4,c5 g2,g3,d4,b4 a2,a3,c4,c5 e2,g3,b3,b4 f2,a3,c4,a4 c3,g3,c4,g4 d3,f3,c4,a4 g2,g3,b3,d5 c3,g3,e4,e5 f2,a3,f4,d5 g2,g3,e4,c5 g2,g3,d4,b4 c3,g3,e4,c5@4", 4)
```

### Moving to a neighbour chord

Three moves turn a triad into another by changing one note:

- P exchanges major and minor.
- R goes to the relative chord, such as C major to A minor.
- L moves the root of a major chord down a semitone, or the fifth of a minor chord up a semitone.

The first cell gives a field for the moves and a slider for the speed. Change either, and the second cell plays the new row.

```spl
use "widgets"
let moves = field("moves", "Moves, P R or L", 7, "PLRPLRL")
let bars_each = slider("bars_each", "Bars to a chord", 1, 2, 1)
```

```spl staff
song.init
song.name value="NEIGHBOURS"
song.bpm value=100
setup(3, 0, "PAD", 70, [0, 30, 60])
let now = [60, 64, 67]
let size = bars_each.value * 16
let drift = block(now, 0, size)
let names = [chord_name(now)]
let count = min(7, len(moves.value))
for i in range(count)
  let m = moves.value[i]
  let to = m == "P" ? parallel(now) : m == "R" ? relative(now) : m == "L" ? leading_tone(now) : now
  now = voice_lead(now, to)
  push(names, chord_name(now))
  drift = drift + block(now, (i + 1) * size, size)
end
pattern.len value=(count + 1) * size
note.add notes=drift
section.bars k=0 bars=(count + 1) * bars_each.value
say names
```

## Notes

- A progression repeats when it is shorter than its section.
- **HALF** and **DOUBLE** keep the order of the chords and change only their lengths.
- A chord outside the scale is allowed. A track set to DEGREE still moves by steps of the scale.
- The window holds up to 64 chords in a progression.

## Related topics

- [Chord and progression commands](ref/cmd-chord.md): every command for chords, with its arguments.
- [Chord qualities](ref/ref-chords.md): the kinds of chord and their notes.
- [Scales](ref/ref-scales.md): the scales and their steps.
- [The theory library](ref/lib-theory.md): the functions for chords and scales in SPL.
- [Counterpoint](counterpoint.md): how to write tunes that sound together.
- [Tunings](tunings.md): how to change the size of the intervals.
