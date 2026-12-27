# The score

<!-- guide -->

The score is the song written on staves, with a staff for each track. The program engraves it from the patterns, so it always shows the notes that you wrote. You can also write a part as text in ABC notation, which is a format that many music programs read.

## Purpose

Use the score to read a part, to compare the parts of a song, to print music for a player, or to exchange music as text. It is one long line that moves across the page as the song plays, so a long piece opens as fast as a short one.

To move single notes with the mouse, use [the note editor](notes.md). To work on well-known scores with scripts, use [Taking scores apart](scores.md).

## The Score room

![The Score room: 1 the tracks, 2 the part, 3 the meter, 4 the chords and the fingering, 5 the size, 6 shows the text, 7 saves the score, 8 the bar that plays](img/score-window.png)

To read a song on staves:

1. Open the [Score room](#room:score/in), or press **Score** in the tab **Clip** under **More**.
   The room shows the chosen track on a staff, and both hands of a piano.
2. Click the names of other tracks at the top.
   Each one adds its staff, and a second click takes it away.
3. Choose a part in the menu, or move the line with a finger or the wheel.
4. Press the play button.
   The line moves. The bar that plays has a light colour behind it, and the notes that sound are blue.

Press a bar between its notes to play from there. Press a note to hear it and choose it: the up and down arrows then change its pitch.

Table: The controls of the Score room

| Control | Function |
| --- | --- |
| The names of the tracks | Show or hide the staff of a track. |
| The part | Goes to that part of the song. |
| **Metre** | Sets how many beats a bar has, and how long a beat is. [Rhythm](rhythm.md#setting-the-meter-and-swing) has the steps. |
| **Chords** | Shows the names of the song’s chords over the notes. |
| **Fingering** | Shows which finger plays a key, from 1 for the thumb to 5. |
| **−**, **+** | Make the staves smaller or larger. A pinch does the same, and so does the wheel of the mouse with Ctrl or Command. |
| **Fit notes** | Makes the patterns of the part as long as a bar. It appears when some are not. |
| **Text** | Shows a track as text in ABC notation. |
| **Save** | Saves the score as a drawing, or the song as MusicXML. |

The program chooses the clef from the pitches of the track. Louder and softer notes have marks from *pp* to *ff*, and accented notes have a sign. Sung words stand under their notes. A drum track has a staff of its own: crosses for cymbals and hats, and round heads for the drums.

The fingers are black where the edition prints them. Where it prints none, the program suggests some for a keyboard, and those are grey. It writes them only where the hand moves. Try them, and change what does not suit your hand.

A piano that is one track has two staves, one for each hand.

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

> **Warning:** The new notes replace the pattern in every part that uses it. To keep the pattern in the other parts, press **Make unique** on the tab **Clip** first.

## Saving a score

To save a score as a drawing:

1. Click the names of the tracks that the drawing must show.
2. Press **Save**, then **Score as SVG**.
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
phrase.put track=2 bar=1 bars=4 text="g4@4 a4@4 b4@4 d5@4 | c5@6 b4@2 a4@8 | b4@4 g4@4 a4@4 f#4@4 | g4@12 ~@4"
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
- The staff writes the notes of the patterns. It does not show what [mangles](mangles.md) make of them.

## Related topics

- [Notes and the note editor](notes.md): how to change notes one by one.
- [Taking scores apart](scores.md): how to read and change scores with scripts.
- [The command line](repl.md): how to type notes and ABC.
- [Pattern and note commands](ref/cmd-pattern.md): every command for patterns.
