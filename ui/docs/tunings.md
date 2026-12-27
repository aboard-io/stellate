# Tunings and scales

<!-- guide -->

A tuning sets the exact pitch of each key. A scale chooses which keys belong to the song. The two are separate settings, and you can change either one while a song plays.

## Purpose

Use a tuning to change the size of the intervals. In equal temperament, which is the default, every semitone has the same size and a major third is a little wide. Other tunings give purer thirds, or intervals that a piano does not have.

To choose the keys of a song and its chords, use [chords](chords.md). To bend single notes, use a pitch lane, described in [automation](automation.md#pattern-lanes).

The unit is the cent. A semitone in equal temperament is 100 cents, and an octave is 1200 cents. In just intonation, a pure major third is 386 cents.

## The Tuning room

![The Tuning room: 1 the whole song or one sound, 2 the track, 3 the ready tunings, 4 plays every step, 5 a step, 6 where the step is on a piano, 7 the size of the step in cents, 8 the ratio, 9 the tuning as a line to type, 10 opens and saves files, 11 the pitch the song is tuned from](img/tunings-window.png)

The circle shows one period of the tuning, which is an octave in most of them. The marks outside are the twelve equal steps of a piano. The coloured block beside a step shows how far it is from the mark.

A click on a step plays it. The number in the middle is the distance from the first step. The list at the right has every step in cents, and as a ratio where a small one is near.

The tunings are in groups: keyboards and pure ratios, maqam and dastgah, gamelan and others from around the world, and new ones, some without an octave. A slider makes equal steps, from 5 to 72 in an octave.

## Choosing a tuning

To change the tuning of the song:

1. Open the [Tuning room](#room:tuning/in), or choose **Tuning** in the menu with three dots in **Chords**.
2. Click **Just**.
   The steps move away from the marks of the piano.
3. Click a step to hear it.
4. Press **Play the steps** to hear them all.

To give one track a tuning of its own:

1. Press **One sound** at the top of the room.
2. Choose the track in the menu beside it.
3. Click a tuning.
   The rest of the song keeps its own tuning.

**Same as the song** makes the track follow the song again.

## Making a tuning of your own

To make a tuning by hand:

1. Click a ready tuning that is close to the one you want.
2. Drag a step round the circle.
   Its number in the list changes.
3. Type a number of cents in the list for an exact size.

## Typing a tuning

Type a tuning on one line in the Tuning room, or in the menu of the key at the top of the page. The words under the line say what it makes before you press **Tune**.

Table: What the line can hold

| Type | What you get |
| --- | --- |
| `19 equal` | The octave in 19 even steps. Any number works. |
| `13 of 3/1` | An octave and a fifth in 13 even steps. |
| `9/8 5/4 4/3 3/2 5/3 15/8` | Pure ratios. The octave closes the list if you leave it out. |
| `0 204 386 498 702 884 1088` | The same, in cents. |
| `harmonics 8-16` | Eight notes from the overtones of one string. |
| `fifths 696.6 x12` | Twelve notes from a chain of narrow fifths. |
| `meantone` | A tuning from the list, by name. |
| `A=415` or `C 256` | The pitch that the song is tuned from. It can follow any line above. |

A value with a slash is a ratio, and a number is a size in cents. If a word does not make sense, the line says which one.

## Tuning from another pitch

Most instruments tune A to 440 hertz. **Reference pitch** moves the whole song, so that you can play with an old recording, an organ or a choir. Drag it, press a common pitch such as **A 415** for baroque music, or type `C 256`. The pitch is beside the key at the top of the page.

## Tunings with more or fewer keys

In twelve equal steps, an octave is twelve keys. In 31 equal it is 31 keys, and each key is the next step. Chords, scales, arpeggios, the note grid and the keys on the screen follow the tuning. A C major chord is still C, E and G, and a note moved by an octave goes 31 keys.

The keys between the old ones have names of their own. In 31 equal, the steps from C to D are C, C½#, C#, Db, D½b and D. C# and Db are two different notes, and ½# is a half sharp. In a tuning with no fifth to name its notes by, an arrow shows a note a little above or below the nearest one.

To bring a song from twelve keys to such a tuning:

1. Choose the tuning.
   The tune comes out squeezed, because its notes are still on the old keys.
2. Press **Move the notes to the nearest pitches**.
   It is the same tune again, in the new tuning.

**Back to twelve keys** moves the notes the other way.

A chord can stand on a note between. In **Chords**, type `C½#m7`, or choose the root from the menu.

A song has 128 keys. In 31 equal that is a little over four octaves, and in 53 equal it is two and a half.

## What a tuning does not change

Drums keep the pitch of each pad, and recorded audio stays as it was played. A track that plays another instrument over MIDI sends key numbers, so set the same tuning there. Sounds of noise, such as wind or claps, have no pitch to tune. The room names the tracks that a tuning does not reach.

A singer slides and wavers by a few cents, as a person does, in every tuning.

## Opening a Scala file

Scala is a text format for tunings. The first line that is not a comment is a description. The next line is the number of notes, and then each note has a line. A value with a full stop is in cents, and other values are ratios. The last note is the period, usually `2/1`.

This text makes a tuning of five notes:

```text
five notes
5
9/8
5/4
3/2
5/3
2/1
```

To use a tuning from a file:

1. Open the Tuning room.
2. Press **Open a Scala file**.
3. Choose a file with the ending `.scl`.
   The circle shows its steps, and its description becomes the name of the tuning.

**Save as Scala** saves the tuning that shows, for another program.

A Scala file can be up to 64 KiB. A keyboard file, with the ending `.kbm`, says which key plays which degree.

## In SPL

[`song.tuning`](ref/cmd-song.md#song-tuning) takes the number of a tuning, and [`track.tuning`](ref/cmd-track.md#track-tuning) sets it for one track. [The list of tunings](ref/ref-tunings.md) has the numbers.

The first cell makes a menu of tunings. The second plays four held chords in the one that you choose. Listen to the highest note of the first chord, which is the major third.

```spl
use "widgets"
let tunings = ["EQUAL", "JUST", "PYTHAGOREAN", "MEANTONE", "19 EQUAL", "24 EQUAL", "RAST", "BAYATI", "SHUR", "HOMAYUN", "CHAHARGAH", "SLENDRO", "PELOG"]
let tune = choice("tune", "Tuning", tunings, 1)
```

```spl
use "songs"
song.init
song.name value="TUNED CHORDS"
song.bpm value=66
song.key value=0
setup(3, 0, "ORGAN", 70, [0, 0, 20])
preset.load for="patch" name="Drawbar and pipe organ" track=3
phrase.put track=3 bar=1 bars=4 text="[c3,g3,e4]@16 | [c3,a3,f4]@16 | [b2,g3,d4]@16 | [c3,g3,e4]@16"
song.tuning value=tune.value
say tune.value == 0 ? "Every step is 100 cents." : f"{song.tuning.name}, cents above the key: {song.tuning.scale}"
```

### Hearing two notes beat

Two notes that are almost in a simple ratio make a slow pulse, which is called beating. This cell holds a fifth. In PYTHAGOREAN the fifth is pure, and the pulse stops. In EQUAL it is 2 cents narrow, and the pulse is slow. In MEANTONE it is 5 cents narrow, and the pulse is faster.

```spl
song.init
song.bpm value=60
setup(2, 0, "FIFTH", 80, [0, 0, 0])
preset.load for="patch" name="Square lead" track=2
phrase.put track=2 bar=1 bars=1 text="[c3,g3]@16"
song.tuning value=tune.value
```

### One tune in every scale

A scale is a list of steps above the key. This cell writes a tune in degrees of the scale, so the same tune fits every scale. The first cell makes the menu.

```spl
use "theory"
let known = scale_names()
let which = choice("which", "Scale", known, 1)
```

```spl staff
song.init
song.name value="ONE TUNE, EVERY SCALE"
song.bpm value=104
let s = known[which.value]
setup(2, 0, "TUNE", 74, [25, 0, 30])
let shape = [0, 2, 4, 7, 6, 4, 5, 2, 3, 1, 4, 2, 1, -1, 0, 0]
let tune_notes = []
for d in shape as i
  push(tune_notes, {s: i * 2, n: degree("D4", s, d), l: 2, v: i % 4 == 0 ? 104 : 84})
end
pattern.length value=32
note.add notes=tune_notes
setup(1, 1, "DRONE", 46, [0, 0, 0])
pattern.length value=32
note.add notes=[{s: 0, n: 38, l: 32, v: 80}]
say f"{s}: {scale(s)}"
```

### A tune in five steps

SLENDRO divides the octave into five steps of nearly the same size. Each key plays the nearest of the five, so two keys can give the same note. Set the first number to 0 to hear the same keys in equal temperament.

```spl
let five = 11
song.init
song.name value="FIVE STEPS"
song.bpm value=84
song.tuning value=five
setup(2, 0, "BARS", 72, [15, 0, 40])
setup(3, 0, "LOW BARS", 70, [0, 0, 40])
phrase.put track=2 bar=1 bars=2 text="c5@2 d5@2 f5@2 d5@2 g5@2 f5@2 d5@2 c5@2 | a4@2 c5@2 d5@2 c5@2 g4@2 a4@2 c5@2 d5@2"
phrase.put track=3 bar=1 bars=2 text="c3@8 g3@8 | f3@8 c3@8"
```

## Notes

- **Starts on** says which note is the first step. **The key** moves with the song. Choose a note to hold the tuning there, as a harpsichord tuned from C stays so in every key.
- A track with its own tuning keeps it when the tuning of the song changes.
- A song carries its tuning, so a song with a tuning of your own sounds the same in another browser.

## Related topics

- [The list of tunings](ref/ref-tunings.md): every tuning and its cents.
- [Scales](ref/ref-scales.md): every scale and its steps.
- [Chords and voices](chords.md): how to choose the key and the chords.
- [`tuning.import`](ref/cmd-track.md#tuning-import): the command that reads a Scala file.
