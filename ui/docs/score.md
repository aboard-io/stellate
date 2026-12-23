# The score

<!-- guide -->

The score is the music written on staves, with a staff for each track. The program engraves it from the patterns, so it always shows the notes that play. You can also write a part as text in ABC notation, which is a format that many music programs read.

## Purpose

Use the score to read a part, to compare the parts of a song, to print music for a player, or to exchange music as text. It shows the whole song in one line of music, as wide as the notes need.

To move single notes with the mouse, use [the note editor](notes.md). To work on well-known scores with scripts, use [Taking scores apart](scores.md).

## The score window

![The score window: 1 the way back to the timeline, 2 the parts, 3 the view and the clefs, 4 the ABC and SVG buttons, 5 the staff, 6 the part as ABC text](img/score-window.png)

Table: The controls of the score window

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **PARTS** | Button | the selected track | Selects the part to show. |
| **M**, **S** | ON, OFF | OFF | Mutes the part, or plays it alone. |
| **SINGLE PART** | **SINGLE PART**, **FULL SCORE** | **SINGLE PART** | Changes between one part and all the parts of the song. |
| **AUTO** | Button | ON | Chooses the clef from the pitches of the part. |
| **TREBLE**, **BASS** | Button | OFF | Sets the clef of a single part. |
| **ABC** | ON, OFF | OFF | Shows the part as text below the staff. |
| **SVG** | Button | none | Saves the score as a drawing, in the file `stellate-score.svg`. |
| **APPLY ABC** | Button | none | Replaces the notes of the part with the text. |
| **COPY ABC** | Button | none | Copies the text to the clipboard. |

The names, the clefs, the key signature and the meter stay at the left while the music scrolls under them. During playback the music follows the song, and the notes that sound have another color. Louder and softer notes have dynamic marks from *pp* to *ff*, and accented notes have a sign. Sung words stand under their notes. A drum track has a staff of its own: crosses for cymbals and hats, and round heads for the drums.

## Reading a song on staves

To open the score:

1. Click the section on the timeline.
2. Click **SCORE** in the top bar.
   The score window opens at the section, with the selected track on a staff.
3. Click **SINGLE PART**.
   All the parts of the song appear, and the button becomes **FULL SCORE**.
4. Scroll sideways to read on.
5. Click **TIMELINE** to go back.

Click the staff to hear twelve notes from that place.

## Showing staves on the timeline

To see the patterns of the timeline as music:

1. Click **STAFF** in the top bar.
   Each pattern becomes a staff, and the bars become as wide as the fullest bar needs. The clef and the key signature stay beside the track.
2. Click **STAFF** again to return to blocks.

The note editor has a **STAFF** button too. It shows the one pattern that is open.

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

1. Select the part in the list.
2. Click **ABC**.
   The text of the part appears below the staff.
3. Change the text, or replace it with your own.
4. Click **APPLY ABC**.
   The staff shows the new notes.

The pattern gets a length of whole bars of 16 steps. Command-Z (Control-Z on Windows and Linux) brings the old notes back.

> **Warning:** The new notes replace the pattern in every section that uses it. To keep the pattern in the other sections, open it in the note editor and choose **PATTERN > Duplicate the pattern** first.

## Saving a score

To save a score as a drawing:

1. Click **SINGLE PART** if the drawing must hold every part.
2. Click **SVG**.
   The browser downloads the file. It holds the whole song on lines of the width of a page, with the title and the tempo.

An SVG file keeps its sharp lines at any size. Open it in a browser to print it.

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
- A part has rests in a section where it has no pattern. **FULL SCORE** leaves out a part with no notes.
- A song has one key signature. After [`song.modulate`](ref/cmd-song.md#song-modulate) the whole score has the new one.
- The text in the ABC field belongs to one pattern of one part: the pattern of the selected section. With **FULL SCORE** it is the whole song. Click **ABC** off and on again after you change between one part and all parts.
- The staff writes the notes of the pattern. It does not show what [mangles](mangles.md) make of them.

## Related topics

- [Notes and the note editor](notes.md): how to change notes one by one.
- [Taking scores apart](scores.md): how to read and change scores with scripts.
- [The command line](repl.md): how to type notes and ABC on the timeline.
- [Pattern and note commands](ref/cmd-pattern.md): every command for patterns.
