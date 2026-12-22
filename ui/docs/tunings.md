# Tunings and scales

<!-- guide -->

A tuning sets the exact pitch of each key. A scale chooses which keys belong to the song. The two are separate settings, and you can change either one while a song plays.

## Purpose

Use a tuning to change the size of the intervals. In equal temperament, which is the default, every semitone has the same size and a major third is a little wide. Other tunings give purer thirds, or intervals that a piano does not have.

To choose the keys of a song and its chords, use [chords](chords.md). To bend single notes, use the pitch lanes in [automation](automation.md).

The unit is the cent. A semitone in equal temperament is 100 cents, and an octave is 1200 cents. In just intonation, a pure major third is 386 cents.

## The tuning window

![The tuning window: 1 what the tuning applies to, 2 the ruler, 3 the degrees, 4 the button that plays the scale, 5 the built-in tunings, 6 the fold for Scala files](img/tunings-window.png)

The ruler shows one period of the tuning, which is an octave in most of them. The grey marks are the semitones of equal temperament, and the blue marks are the degrees of the tuning. The number under a degree is its difference from equal temperament in cents.

Table: The controls of the tuning window

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SONG**, or the name of the track | Button | **SONG** | Chooses whether the tuning applies to the song or to the selected track. |
| **PLAY THE SCALE** | Button | none | Plays every degree, from the lowest. |
| The degrees | Button | none | Plays the degree. |
| The built-in tunings | [the list of tunings](ref/ref-tunings.md) | **EQUAL** | Sets the tuning. |
| **THE SONG'S** | Button | ON | Gives a track the tuning of the song. It appears when the window tunes a track. |
| **SCALA FILE** | Fold | closed | Shows the tuning as text, and the three commands for files. |
| **USE THIS TEXT** | Button | none | Uses the text in the field as the tuning. |
| **OPEN A FILE** | Button | none | Opens a Scala file or a keyboard file from your computer. |
| **SAVE AS A FILE** | Button | none | Saves the tuning as a Scala file. |

Table: The built-in tunings

| Group | Tunings | What they are |
| --- | --- | --- |
| **Twelve notes** | **EQUAL**, **JUST**, **PYTHAGOREAN**, **MEANTONE** | Twelve notes to the octave, as in most Western music. |
| **Other numbers of equal steps** | **19 EQUAL**, **24 EQUAL**, **31 EQUAL**, **BOHLEN-PIERCE** | Equal divisions into other numbers of steps. The last one divides an octave and a fifth into 13. |
| **Maqam and dastgah** | **RAST**, **BAYATI**, **SHUR**, **HOMAYUN**, **CHAHARGAH** | Modes of Arab and Persian music, with intervals between a semitone and a tone. |
| **Gamelan** | **SLENDRO**, **PELOG** | The five-note and seven-note tunings of Java and Bali. Real gamelans differ from one another. |

## Choosing a tuning

To change the tuning of the song:

1. Click the key button in the top bar, which shows the key and scale.
2. Choose the second **Tuning**, near the foot of the menu.
   The tuning window opens. The first **Tuning** in the menu is a list of the built-in tunings.
3. Click **JUST**.
   The ruler moves, and the top bar shows the name of the tuning after the scale.
4. Click a degree to hear it.

To give one track a tuning of its own:

1. Select the track on the timeline.
2. Open the tuning window.
3. Click the name of the track, beside **SONG**.
   **THE SONG'S** appears before the built-in tunings.
4. Click a tuning.
   The rest of the song keeps its own tuning.
5. Click **THE SONG'S** when the track must follow the song again.

## Making a tuning from text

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

To use a tuning written as text:

1. Open the tuning window.
2. Click **SCALA FILE**.
   The text of the tuning and three buttons appear.
3. Replace the text in the field with your own.
4. Click **USE THIS TEXT**.
   The ruler shows the new degrees, and the description becomes the name of the tuning.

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
preset.load for="patch" name="Drawbar and pipe organ" t=3
phrase.put t=3 bar=1 bars=4 text="[c3,g3,e4]@16 | [c3,a3,f4]@16 | [b2,g3,d4]@16 | [c3,g3,e4]@16"
song.tuning value=tune.value
say tune.value == 0 ? "Every step is 100 cents." : song.tuning.name + ", cents above the key: " + song.tuning.scale
```

### Hearing two notes beat

Two notes that are almost in a simple ratio make a slow pulse, which is called beating. This cell holds a fifth. In PYTHAGOREAN the fifth is pure, and the pulse stops. In EQUAL it is 2 cents narrow, and the pulse is slow. In MEANTONE it is 5 cents narrow, and the pulse is faster.

```spl
song.init
song.bpm value=60
setup(2, 0, "FIFTH", 80, [0, 0, 0])
preset.load for="patch" name="Square lead" t=2
phrase.put t=2 bar=1 bars=1 text="[c3,g3]@16"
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
pattern.len value=32
note.add notes=tune_notes
setup(1, 1, "DRONE", 46, [0, 0, 0])
pattern.len value=32
note.add notes=[{s: 0, n: 38, l: 32, v: 80}]
say s + ": " + scale(s)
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
phrase.put t=2 bar=1 bars=2 text="c5@2 d5@2 f5@2 d5@2 g5@2 f5@2 d5@2 c5@2 | a4@2 c5@2 d5@2 c5@2 g4@2 a4@2 c5@2 d5@2"
phrase.put t=3 bar=1 bars=2 text="c3@8 g3@8 | f3@8 c3@8"
```

## Notes

- A built-in tuning starts from the key of the song. When the key changes, the tuning moves with it.
- A track with its own tuning keeps it when the tuning of the song changes.
- A song carries its tuning, so a song with a tuning of your own sounds the same in another browser.

## Related topics

- [The list of tunings](ref/ref-tunings.md): every tuning and its cents.
- [Scales](ref/ref-scales.md): every scale and its steps.
- [Chords and voices](chords.md): how to choose the key and the chords.
- [`tuning.import`](ref/cmd-track.md#tuning-import): the command that reads a Scala file.
