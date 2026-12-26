# The score

<!-- guide -->

The score is the song written on staves, with a staff for each track. The program engraves it from the patterns, so it always shows the notes that you wrote. You can also write a part as text in ABC notation, which is a format that many music programs read.

## Purpose

Use the score to read a part, to compare the parts of a song, to print music for a player, or to exchange music as text. It shows one part of the song, or all of it.

To move single notes with the mouse, use [the note editor](notes.md). To work on well-known scores with scripts, use [Taking scores apart](scores.md).

## The Score room

![The Score room: 1 the tracks, 2 one part or the whole song, 3 the part, 4 the meter, 5 shows the text, 6 saves a drawing, 7 the staff, 8 the text of the track, 9 writes the text into the song](img/score-window.png)

To read a song on staves:

1. Open the [Score room](#room:score/in), or press **Score** in the tab **Notes** under **More**.
   The room shows the chosen track on a staff.
2. Click the names of other tracks at the top.
   Each one adds its staff, and a second click takes it away.
3. Choose a part in the menu, or press **Whole song**.
4. Press the play button.
   The notes that sound have another colour.

Table: The controls of the Score room

| Control | Function |
| --- | --- |
| The names of the tracks | Show or hide the staff of a track. |
| **One part**, **Whole song** | Choose how much of the song shows. |
| **Metre** | Sets how many beats a bar has, and how long a beat is. [Rhythm](rhythm.md#setting-the-meter-and-swing) has the steps. |
| **−**, **+** | Make the staves smaller or larger. A pinch does the same, and so does the wheel of the mouse with Ctrl or Command. |
| **Fit notes** | Makes the patterns of the part as long as a bar. It appears when some are not. |
| **Text** | Shows a track as text in ABC notation. |
| **Save** | Saves the score as a drawing. |

The program chooses the clef from the pitches of the track. Louder and softer notes have marks from *pp* to *ff*, and accented notes have a sign. Sung words stand under their notes. A drum track has a staff of its own: crosses for cymbals and hats, and round heads for the drums.

## Writing a part as text

ABC notation writes each note as a letter. The lines at the top describe the piece, and the notes follow.

Table: The parts of ABC that the program reads

| Text | Meaning |
| --- | --- |
| `C D E` | Notes from middle C upward. |
| `c d e` | The same notes an octave higher. |
| `C,` and `c'` | A comma lowers a note by an octave, and an apostrophe raises it. |
| `^C`, `_E`, `=F` | A sharp, a flat and a natural. Each lasts until the next bar line. |
| `C2`, `C/2` | Twice the unit length, and half of it. |
| `z` | A rest of one unit. |
| `[CEG]` | A chord. |
| `C-C` | A tie, which joins two notes. |
| `!f!`, `!mp!` | Loudness from this note on. |
| `!>!` | An accent on the next note. |
| `L:1/16` | The unit length. A sixteenth note is one step. |
| `K:D` | The key signature. `K:Dm` is a minor key. |
| `w: li-sten` | The words, one for each note. |

To write a part in ABC:

1. Choose the part of the song in the menu.
2. Click the names at the top until only the track that you want shows.
3. Press **Text**.
   The text of the track appears at the right.
4. Change the text, or paste a tune in its place.
5. Press **Write it in**.
   The staff shows the new notes.

**As it was** puts back the text of the notes that are there. **Undo** in the bar brings the old notes back. The pattern gets a length of whole bars.

> **Warning:** The new notes replace the pattern in every part that uses it. To keep the pattern in the other parts, press **Make this one different** on the tab **Notes** first.

## Saving a score

To save a score as a drawing:

1. Click the names of the tracks that the drawing must show.
2. Press **Whole song** if it must hold every part.
3. Press **Save**.
   The browser downloads an SVG file, with the title and the tempo.

An SVG file keeps its sharp lines at any size. Open it in a browser to print it. For a file that a notation program can edit, save [MusicXML or MIDI](files.md).

## In SPL

A cell on a page of this manual can show its notes on a staff. This one writes a tune of four bars with [`phrase.put`](ref/cmd-pattern.md#phrase-put), and its words. Notice the rest in the last bar.

```spl staff
use "songs"
song.init
song.name value="A TUNE TO READ"
song.bpm value=100
song.key value=7
song.scale value="MAJOR"
setup(2, 0, "TUNE", 74, [0, 0, 24])
phrase.put t=2 bar=1 bars=4 text="g4@4 a4@4 b4@4 d5@4 | c5@6 b4@2 a4@8 | b4@4 g4@4 a4@4 f#4@4 | g4@12 ~@4"
```

[`notes.abc`](ref/cmd-pattern.md#notes-abc) copies the pattern of the selected track as ABC, and [`notes.svg`](ref/cmd-pattern.md#notes-svg) saves it as a drawing. The command `abc` on [the command line](repl.md) prints the text, or writes notes from it.

```repl new
in 3
abc CDEF GABc | c4 G4 E4 C4
abc
```

## Notes

- A key signature here is major or minor. A song in DORIAN on D is written with the two sharps of D major, and the notes that differ have naturals.
- A track has rests in a part where it has no notes.
- A song has one key signature. After [`song.modulate`](ref/cmd-song.md#song-modulate) the whole score has the new one.
- The text belongs to one pattern of one track: the pattern of the chosen part.
- The staff writes the notes of the pattern. It does not show what [mangles](mangles.md) make of them.

## Related topics

- [Notes and the note editor](notes.md): how to change notes one by one.
- [Taking scores apart](scores.md): how to read and change scores with scripts.
- [The command line](repl.md): how to type notes and ABC.
- [Pattern and note commands](ref/cmd-pattern.md): every command for patterns.
