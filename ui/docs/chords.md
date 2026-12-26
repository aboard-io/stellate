# Chords and voices

<!-- guide -->

A chord is several notes that sound together. A progression is the row of chords under a part of the song, and each chord in it has a length in beats. Tracks can follow the chords as they change.

## Purpose

Use a progression to choose the harmony of a part of the song: which chords play, in what order and for how long. The chords are not a part that you hear. They are instructions, and each track follows them or ignores them.

To write the notes of a chord part yourself, use [the note editor](notes.md) or the cells on this page. To write two or more tunes that sound together, use [counterpoint](counterpoint.md).

## The editor Chords

The song shows its chords under the names of the parts. A click on one opens the editor **Chords**, which has the chords of the chosen part, one card for each. **Chords** is also in the menu that the name of the song opens.

A click on a card plays the chord. **Next** has chords that often follow the last one, and a click adds one. **Where they play** says how many parts use these chords, and which tracks move with them.

**All the chords** opens the Chords room, which has everything else.

## The Chords room

![The Chords room: 1 the part, 2 the key, 3 the scale, 4 plays the chords round, 5 ready progressions, 6 a chord, 7 its length, 8 the notes of each chord, 9 what a click on a chord does, 10 the circle of fifths, 11 the lattice, 12 the chords that fit, 13 the chosen chord](img/chords-window.png)

The chords of the part stand in a row at the top, with their notes as lines under them. Below are three pictures of all the other chords. The blue ones belong to the progression, and the pale yellow ones to the key.

On the circle, the outer ring has the major chords and the ring inside it the minor chords. A neighbour is a fifth away. On the lattice, each corner is a note and each triangle is a chord of three of them. Two triangles that share a side share two notes.

Table: The controls of the Chords room

| Control | Function |
| --- | --- |
| **Hear them round** | Plays the chords round and round, without the song. |
| **Known progressions** | Puts a well-known progression in place of the chords, such as a 12-bar blues. |
| **Different chords for** and the name of the part | Gives the part its own copy of the chords. It is there while other parts use them too. |
| **Hears it**, **Changes** the chord, **Adds it after** | Chooses what a click on a chord in the three pictures does. |
| **Kind** | Sets the kind of chord, such as **Major 7** or **Sus 4**. [The chord qualities](ref/ref-chords.md) says what each one is. |
| **Lowest note** | Sets the inversion: which note of the chord is lowest. |
| **Bass** | Puts another note under the chord. |
| **Held under the rest** | Holds one low note under this chord and those after it: a pedal. |
| **Root below** | Adds the root an octave lower. |
| **Repeat it** | Puts a copy after the chord. |

The line under the name of the chosen chord says which of its notes are outside the key, and how far the notes move to the next chord.

## Writing a progression

To write a progression for one part:

1. Open the [Chords room](#room:harmony/in).
2. Choose the part in the first menu.
3. Press **Different chords for** that part, if it is there.
   The other parts now keep their chords.
4. Press **Adds it after**.
5. Click a chord on the circle, or one under **Chords that fit**.
   It appears after the chosen chord, and is chosen itself.
6. Press **Hear them round**.
   The chords play round and round.

To change one chord:

1. Click the chord in the row at the top.
   Its notes and its kind appear at the right.
2. Choose another kind, such as **Minor 7**.
3. Choose **1st** under **Lowest note**.
   The third of the chord is now the lowest note.
4. Drag the right edge of the chord to make it longer.

Drag the chord itself to put it in another place. **Remove** takes it out.

## Changing the key

To move the song to another key:

1. Open the Chords room.
2. Choose the key in the menu beside the part.
   The chords and the notes of the whole song move to the new key.

The menu after it changes the scale. The chords and the notes then go to the same steps of the new scale.

## Moving one voice of a chord

The program chooses the octave of each note so that the hand moves as little as possible. The lines under the chords show its choice.

To choose a note yourself:

1. Click the chord in the row at the top.
   Its lines have the names of the notes.
2. Drag a line up or down.
   The other notes stay where they are.
3. Press **Smooth voices** to give the choice back to the program.

## How a track follows the chords

A pattern is written over the first chord, which is the home chord. When the chord changes, a track that follows moves its notes. **How each sound follows**, the last box of the Chords room, has a menu for each track.

Table: The ways a track can follow

| Choice | Function |
| --- | --- |
| **As written** | Plays the notes as written. Drums always do. |
| **In the scale** | Moves the notes by steps of the scale, so that they stay in the key. |
| **By semitones** | Moves every note by the same number of semitones as the root. |
| **Chord notes** | Moves each note to a note of the chord. |

**Make every sound follow**, in **Chords**, sets all the tracks at once. In a script, [`track.follow`](ref/cmd-track.md#track-follow) sets one.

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

- A progression repeats when it is shorter than its part of the song.
- A chord outside the scale is allowed. A track set to **In the scale** still moves by steps of the scale.
- A progression has up to 64 chords.
- The commands for chords do more than the room: they reverse a progression, halve its lengths or move it by a fifth.

## Related topics

- [Chord and progression commands](ref/cmd-chord.md): every command for chords, with its arguments.
- [Chord qualities](ref/ref-chords.md): the kinds of chord and their notes.
- [Scales](ref/ref-scales.md): the scales and their steps.
- [The theory library](ref/lib-theory.md): the functions for chords and scales in SPL.
- [Counterpoint](counterpoint.md): how to write tunes that sound together.
- [Tunings](tunings.md): how to change the size of the intervals.
