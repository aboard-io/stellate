# Notation

<!-- guide -->

[Notation](#room:score/in) shows the song on staves. A note you change here changes in Arrange, Canvas, and the Room. Undo works across views.

## Purpose

Read one part, compare players, write a melody, or exchange a score with another musician. Each line of music is a system. Scroll down to read on. During playback the page follows the system that is playing.

## Write on the staff

Choose **Notation** in the view bar. Pick a player or press **All** for the full score. A keyboard part can show both hands. Drums have a percussion staff with crosses for cymbals and hi-hats.

To write a quarter note:

1. Choose **Note** and a length. For a quarter note, choose **1/4**.
   The next note takes the selected length.
2. Press the staff where the note starts. Drag higher or lower to change pitch.
3. Choose **Select** and press a note to hear it. **Markings** adds a dynamic, fingering, or a word under the note.
4. Choose **Rest** to write a rest in a gap. **Erase** removes a note or a written rest.

Open **More** on a narrow screen to reach the other controls.

Table: Notation controls

| Control | What it does |
| --- | --- |
| **Note options** | Choose a dot, tie, triplet, or accidental. |
| **Chords** | Show chord names above the music. |
| **Fingering** | Show printed numbers in black and suggestions in gray. The thumb is 1. |
| **−**, **+** | Change how many bars fit on a line. You can also pinch. |
| **Score setup** | Set the meter, key, tempo, or clef. Choose a song section or insert a bar. |
| **Repeats** | Set a repeat, an ending, or a jump. |

To vary a phrase, select the notes and right-click the music. Choose a variation. Undo removes the variation in one step.

### Keyboard

Focus the page and press Enter to select a note. On an empty page Enter writes the first note. Tab and Shift+Tab move between notes. The up and down arrows move by a scale step. Hold Shift to move by an octave or Alt to move by a half step. The left and right arrows move the note in time. Delete erases it.

## Writing a part as text

Choose **File**, then **MusicXML** to see the song as text. Paste a complete score or edit the text. **As it was** discards your text changes. **Apply MusicXML** imports the score as a new song.

## Saving a score

Choose **File** and **Score as SVG** to save a drawing of the selected parts. Open the drawing in a browser to print it.

To keep editing the song in a notation program, choose **Song as MusicXML (.musicxml)** or **Song as Compressed MusicXML (.mxl)**. The compressed file ends in `.mxl`. The same menu imports [MusicXML and MIDI files](files.md).

## In SPL

A cell on a page of this manual can show its notes on a staff. This one writes a tune of four bars with [`phrase.put`](ref/cmd-pattern.md#phrase-put). Notice the rest in the last bar.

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

The page shows the patterns before [mangles](mangles.md) change how they play. Recordings have no staff. MusicXML uses the written pitch of a transposing part.

## Related topics

- [Notation commands](ref/cmd-notation.md) edit a printed part from SPL. `notation.note.put` also accepts optional markings (`tie`, `slur`, `art`, `orn`, `dy`, `wedge`, `w`) and multi-voice rests (`rest=true vc=2`) directly in one call.

- [Notes and the note editor](notes.md)
- [Taking scores apart](scores.md)
- [The command line](repl.md)
- [Pattern and note commands](ref/cmd-pattern.md)
