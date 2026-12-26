# Chords and voices

<!-- guide -->

A chord is several notes that sound together. A progression is the row of chords under a part of the song, and each chord in it has a length in beats. Tracks can follow the chords as they change.

## Purpose

Use a progression to choose the harmony of a part of the song: which chords play, in what order and for how long. The chords are not a part that you hear. They are instructions, and each track follows them or ignores them.

To write the notes of a chord part yourself, use [the note editor](notes.md) or the cells on this page. To write two or more tunes that sound together, use [counterpoint](counterpoint.md).

## The row of chords

The song shows its chords in a row under the names of the parts. When there is room, each chord is a block as long as it sounds. When there is not, the row has only names. Press the magnifying glass with a plus to make the bars wider.

Table: What you can do with a chord in the row

| Action | With a hand | With the keyboard |
| --- | --- | --- |
| Hear it, and open the editor at it | Press it. | Enter |
| Make it longer or shorter | Drag its right edge. | Shift and the left or right arrow |
| Move it | Drag it along. | Alt and the left or right arrow |
| Copy it | Hold Alt, and drag it along. | Ctrl and D, or Command and D on a Mac |
| Turn it to its next [inversion](#inversions) | Drag it up or down. | The up and down arrows |
| Add a chord after it | Press the right button, then **Add a chord after it**. | + |
| Remove it | Press the cross on it. | Delete |

The right button opens a menu with all of these. On a phone, hold a finger on the chord. The arrows alone go from chord to chord.

Each of these is one step for **Undo**. A part keeps at least one chord.

## The editor Chords

![The chord editor: 1 the part, 2 the key, 3 the scale, 4 plays the chords round, 5 turns the chords so that the bass moves little, 6 shows the notes, 7 ready progressions, 8 the chords, 9 adds a chord, 10 the chosen chord, 11 what a press on a chord does, 12 a chord that could come next, 13 the chords that fit](img/chords-window.png)

A press on a chord in the row opens the editor under the song. For more room, choose **Fill the window** in the menu with three dots. The [Chords room](#room:harmony/in) is the same editor.

The chords of the part stand along the top. You can do the same things with them there as in the row over the song. Below them is the chosen chord, and beside it the chords that could follow. Two pictures of all the other chords come after those.

Table: The controls of the editor

| Control | Function |
| --- | --- |
| **Hear them round** | Plays the chords round and round, without the song. |
| **Smooth voices** | Turns the chords so that the bass moves as little as it can, and says which ones it turned. The first chord stays as it is, and so does a chord with a bass note of its own. |
| **Notes** | Shows every note of each chord as a line, and where it goes in the next chord. |
| **Known progressions** | Puts a well-known progression in place of the chords, such as a 12-bar blues. |
| **Different chords for** and the name of the part | Gives the part its own copy of the chords. It is there while other parts use them too. |
| **Length** | Sets how long the chord lasts, in beats. |
| **Lowest note** | Sets the inversion: which note of the chord is lowest. |
| **Kind** | Sets the kind of chord, such as **Major 7** or **Sus 4**. [The chord qualities](ref/ref-chords.md) says what each one is. |
| **Another note below** | Puts a note under the chord that need not be one of its own. |
| **Held under the rest** | Holds one low note under this chord and those after it: a pedal. |
| **Root below** | Adds the root an octave lower. |

On a phone, the key, the scale, **Smooth voices**, **Notes** and **Known progressions** are in the menu with three dots.

If the chords are longer than the part, the editor says how many beats are not heard, and a red line shows where the part ends. If they are shorter, they go round again.

## Why a chord could come next

**What could come next** offers up to seven chords. They are not all of one sort: each has a word for its effect.

- **Home** comes to rest.
- **Move on** goes to another place in the key.
- **Tension** makes you wait for a chord that is not there yet.
- **Surprise** brings in notes from outside the key.
- **Colour** keeps most of what sounds now, and changes the light on it.

Under the name of the chord is the reason for the move. After C, the chord Am7 has "Keep the sound of C": all the notes of C are still there, and A joins them. The small line at the foot says which notes stay, which ones move and how far, and what the bass does.

A name with a stroke, such as G7/B, is offered with another note lowest, because the bass then leads better to the chord after it. The card says how.

Press the triangle to hear the move without a change to the song. Press the card to add the chord. **Change** and the name of the chord makes the card replace the chosen chord. **Only hear it** makes every press harmless.

## Writing a progression

To write a progression for one part:

1. Press a chord of that part in the row.
2. Press **Different chords for** that part, if it is there.
   The other parts now keep their chords.
3. Press a card under **What could come next**.
   The chord appears after the chosen one, and is chosen itself.
4. Do the same again for each chord you want.
5. Press **Hear them round**.
   The chords play round and round.

You can also press any chord under **Chords that fit**, on the circle or on the lattice.

On the circle, the outer ring has the major chords and the ring inside it the minor chords. A neighbour is a fifth away. On the lattice, each corner is a note and each triangle is a chord of three of them. Two triangles that share a side share two notes.

## Inversions

The lowest note of a chord is most often its root. A chord with another of its notes lowest is an inversion. The notes are the same, but the bass goes another way. C, E and G with E lowest is the first inversion of C, and its name is C/E.

To turn a chord:

1. Press the chord in the editor.
2. Press the small arrow up or down on it, or drag the chord up or down.
   It goes to the next inversion, in the order of the lowest note. It never skips one.

The chord then says what it is, and what the bass does: "1st inversion, bass steps up to F".

**Lowest note** has all the inversions of the chord, from the lowest up. One has the words **leads best**. Its lowest note makes the smoothest way from the chord before to the chord after. The text under the buttons says why, and says it of the one you chose too.

The tracks that follow the chords play the lowest note:

- A bass plays it where it had the root. Its other notes stay.
- A track that plays whole chords goes to the nearest notes of the chord. If no bass follows the chords, it plays the lowest note itself.
- A tune keeps its notes.

It is the same for **Another note below** and **Held under the rest**. A chord with its root lowest plays as before.

A track set to **As written** does not change. If there is one in the part, the editor names it under the buttons, with **Make every sound follow** beside it.

## Changing the key

To move the song to another key, choose the key in the menu beside the part. The chords and the notes of the whole song move to the new key.

The menu after it changes the scale. The chords and the notes then go to the same steps of the new scale.

## Moving one voice of a chord

The program chooses the octave of each note so that the hand moves as little as possible. The lines under the chords show its choice.

To choose a note yourself:

1. Press **Notes**, if the lines are not there.
2. Press the chord at the top.
   Its lines have the names of the notes.
3. Drag a line up or down.
   The other notes stay where they are.
4. Press **Place the notes for me** to give the choice back to the program.

## How a track follows the chords

A pattern is written over the first chord, which is the home chord. When the chord changes, a track that follows moves its notes. **How each sound follows**, the last box of the editor, has a menu for each track.

Table: The ways a track can follow

| Choice | Function |
| --- | --- |
| **As written** | Plays the notes as written. Drums always do. |
| **In the scale** | Moves the notes by steps of the scale, so that they stay in the key. |
| **By semitones** | Moves every note by the same number of semitones as the root. |
| **Chord notes** | Moves each note to a note of the chord. |

**Make every sound follow**, in the same box, sets all the tracks at once. The song plays as before, if each pattern can be written over the home chord. A pattern that repeats over different chords moves with them. In a script, [`track.follow`](ref/cmd-track.md#track-follow) sets one.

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
- The commands for chords do more than the editor: they reverse a progression, halve its lengths or move it by a fifth.

## Related topics

- [Chord and progression commands](ref/cmd-chord.md): every command for chords, with its arguments.
- [Chord qualities](ref/ref-chords.md): the kinds of chord and their notes.
- [Scales](ref/ref-scales.md): the scales and their steps.
- [The theory library](ref/lib-theory.md): the functions for chords and scales in SPL.
- [Counterpoint](counterpoint.md): how to write tunes that sound together.
- [Tunings](tunings.md): how to change the size of the intervals.
