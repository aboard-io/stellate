# Chords and voices

<!-- guide -->

A chord is several notes that sound together. A progression is the row of chords under a section, and each chord in it has a length in beats. The chord window is where you write a progression, and tracks can follow the chords as they change.

## Purpose

Use the chord window to choose the harmony of a section: which chords play, in what order and for how long. The chords are not a part that you hear. They are instructions, and each track follows them or ignores them.

To write the notes of a chord part yourself, use [the note editor](notes.md) or the cells on this page. To write two or more tunes that sound together, use [counterpoint](counterpoint.md).

## The chord window

![The chord window: 1 the title, 2 the views, 3 the key and scale, 4 the circle of fifths, 5 the list of chords, 6 changes to one chord, 7 changes to all of them](img/chords-window.png)

The title gives the section, the key and the number of sections that share the progression. **SHARED** and a number mean that so many sections use it, and a change here changes them all.

On the circle, the outer ring holds the major chords and the inner ring the minor chords. A neighbour is a fifth away. The shaded chords belong to the key, and each numbered dot is a chord of the progression.

Table: The buttons at the top

| Control | Function |
| --- | --- |
| **SEQUENCE** | Shows the circle of fifths and the list. This view is the default. |
| **TONNETZ** | Shows a map on which each triangle is a chord and each corner is a note. |
| **BOTH** | Shows the circle and the map together. |
| **VOICES** | Shows the notes that each chord uses. |
| **LOOP** | Plays the progression round and round, without the song. The button becomes **STOP**. |
| **PROG** | Chooses another progression of the song for this section, or gives this one to all sections. |
| **UNIQUE** | Makes a copy of the progression for this section alone. |
| **SETS** | Replaces the chords with a well-known progression, such as a 12-bar blues. |
| **−5TH**, **+5TH** | Moves the whole song down or up a fifth, with its notes. |
| **MAJOR** to **BLUES** | Sets the scale of the song. The notes of the patterns stay as they are. |

Table: The controls of one chord

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| Name | Button | none | Selects the chord and plays it. |
| Quality | [the chord qualities](ref/ref-chords.md) | the chord of the scale | Sets the kind of chord, such as **MAJ7** or **SUS4**. |
| **ROOT** | **ROOT**, **1ST**, **2ND**, **3RD** | **ROOT** | Sets the inversion: which note of the chord is lowest. |
| **BASS** | OFF, or 12 notes | OFF | Puts another note under the chord. |
| **+B** | ON, OFF | OFF | Adds the root an octave lower. |
| **PED** | OFF, or 12 notes for 1 to 8 chords | OFF | Holds one low note under several chords. |
| **−**, **+** | 1 to 64 beats | 4 beats | Changes the length by a beat, or by 2 beats with Shift. |
| **DUP** | Button | none | Adds a copy after the chord. |

Table: The commands under the list

| Command | Function |
| --- | --- |
| **−1**, **+1** | Moves the chord by a semitone. In the **ALL** row, moves every chord. |
| **−5**, **+5** | Moves the chord, or every chord, by a fifth. |
| **P**, **L**, **R** | Adds the chord that you reach by moving one note. The section on neighbour chords explains the three. |
| **NEXT** | Offers five chords that often follow this one. Click one to add it. |
| **REL**, **PAR** | Changes every chord to its relative, or between major and minor. |
| **REV**, **ROT** | Reverses the order, or moves the first chord to the end. |
| **½×**, **2×** | Halves or doubles every length. |
| **ADD** | Adds a suggested chord after the selected chord. |
| **CLEAR** | Removes every chord. |

## Writing a progression

To open the chord window:

1. Find the **CHORDS** row on the timeline.
2. Click a chord of the section.
   The chord window opens with that chord selected.

To write a progression from nothing:

1. Click **UNIQUE** if other sections must keep their chords.
   The title no longer says **SHARED**.
2. Click **CLEAR**.
   The list says that it has no chords.
3. Click a chord on the circle for each chord that you want, in order.
   Each click adds a chord of 4 beats and plays it.
4. Click **LOOP**.
   The progression plays round and round.

To change one chord:

1. Click the name of the chord in the list.
   The row is outlined, and the chord plays.
2. Choose a quality from the menu beside the name.
3. Click **ROOT** to go to the first inversion.
4. Click **+** to make the chord a beat longer.

You can also drag a numbered dot to another chord on the circle. Drag the small yellow dot round the numbered one to change the length.

## Changing the key

To move the song to another key:

1. Click **SEQUENCE**.
2. Drag from the middle of the circle to a chord.
   The key and scale in the title change, and the notes move to the new key.

Shift-click a chord on the circle for the same result. The key button in the top bar has the same choices as a menu.

## Moving one voice of a chord

The program chooses the octave of each note so that the hand moves as little as possible. The **VOICES** view shows its choice. A green line joins a note that stays, and a dashed blue line joins notes that move.

To choose a note yourself:

1. Click **VOICES**.
2. Drag a note up or down.
   The row of that chord now says **MINE**.
3. Click **AUTO** to give the choice back to the program.

The **PEDAL** row at the bottom of this view holds a low note. Click under a chord to hold its root for up to four chords.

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
- **½×** and **2×** keep the order of the chords and change only their lengths.
- A chord outside the scale is allowed. A track set to DEGREE still moves by steps of the scale.
- The window holds up to 64 chords in a progression.

## Related topics

- [Chord and progression commands](ref/cmd-chord.md): every command for chords, with its arguments.
- [Chord qualities](ref/ref-chords.md): the kinds of chord and their notes.
- [Scales](ref/ref-scales.md): the scales and their steps.
- [The theory library](ref/lib-theory.md): the functions for chords and scales in SPL.
- [Counterpoint](counterpoint.md): how to write tunes that sound together.
- [Tunings](tunings.md): how to change the size of the intervals.
