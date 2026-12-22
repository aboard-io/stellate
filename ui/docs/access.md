# Using STELLATE by keyboard

<!-- guide -->

This chapter describes how to use STELLATE with a keyboard alone or with a screen reader. It says which parts work in that way, which parts need a pointer, and what to use in their place.

## Purpose

The console, the timeline, the note editor and this manual can be used without a pointer. By typing, you can write notes and drums, build the sections of a song, set levels and play. The menus are the part that needs a pointer, and the console does most of their work.

The Studio has not been tested with people who use a screen reader. The descriptions below come from tests with a keyboard.

## What works

Table: Use by keyboard and by screen reader

| Part | By keyboard | For a screen reader |
| --- | --- | --- |
| Buttons of the top bar and the row heads | Tab, then Return | Each has a name. |
| Sliders and knobs | Tab, then the arrow keys | Each says its name and value. |
| Menus of the top bar | Return opens the menu, but no key moves into it | The items have names. |
| Console | All commands | The answers are text under the field. They are not announced. |
| Manual and its cells | All parts | Headings, links, tables, fields and buttons. |
| Chord buttons in the row **CHORDS** | Tab, then Return | Each says its chord and its length. |
| Bars, sections and patterns | [Tab, then the arrow keys](#moving-on-the-timeline) | Each says its name, and what is in it. |
| Note editor | [Tab, then the arrow keys](#writing-notes-with-the-arrow-keys) | Says the pitch, the step and the note under the cursor. |
| Library | Tab to the list, the arrow keys, then Return | The kinds are buttons, and the entries are lines of a list. |
| Audio clips | Tab to the clips, then [the keys of the page](recording.md#keys) | The clips are drawn. The settings are fields with names. |
| Export | All parts | Fields and buttons with names. |
| The studios of the library | [Their own keys](ref/ref-keys.md) | Drawn as one picture, with nothing to read. |

The frame of the control that has the keyboard is visible. The pages follow the setting of the system for less motion.

## Moving through the Studio

Table: Keys in the Studio

| Key | Function |
| --- | --- |
| Tab, Shift-Tab | Moves to the next or the previous control. |
| Return | Presses the button. |
| Space | Starts and stops the song, also while a button has the keyboard. |
| Arrow keys | Move a slider by one step, and with Shift by 10. |
| Home, End | Move a slider to its lowest or highest value. |
| Backquote | Goes to the field of the console. |
| Escape | Closes a menu, a window or a page. |
| Command-Z, Command-Shift-Z | Takes back a change, and makes it again. |
| F1 | Shows help for the control that has the keyboard, when the pointer is over none. |

On Windows and Linux, use Control in place of Command.

> **Warning:** Delete and Backspace remove the selected section, also while a button or a slider has the keyboard. Command-Z brings it back.

## Moving on the timeline

Tab stops once in each of three rows: the bars, the sections and the patterns. The arrow keys move inside the row.

Table: Keys on the timeline

| Where | Key | Function |
| --- | --- | --- |
| Bars | Left, Right | Moves the playback position by a bar, and by 4 bars with Shift. |
| Bars | Home, End | Goes to the first or the last bar. |
| Bars | Return | Repeats the bar. |
| Sections | Left, Right | Goes to the section before or after. |
| Sections | Return | Repeats the section. |
| Sections | +, − | Makes the section a bar longer or shorter. |
| Patterns | Left, Right | Goes to the section before or after. |
| Patterns | Up, Down | Goes to the track above or below. |
| Patterns | Return | Opens the note editor. |

## Writing notes with the arrow keys

To write a note:

1. Press Return on a pattern of the timeline.
   The note editor opens.
2. Press Tab until you reach the grid.
   A cursor appears on one step of one row.
3. Move the cursor with the arrow keys.
4. Press Return.
   A note appears at the cursor. Return on a note removes it.
5. Hold Shift and press Right to make the note longer.
6. Press Escape to go back to the timeline.

Table: Keys in the grid of the note editor

| Key | Function |
| --- | --- |
| Left, Right | Moves the cursor by a step. |
| Up, Down | Moves the cursor by a row. |
| Home, End | Goes to the first or the last step. |
| Page Up, Page Down | Moves the cursor by 12 rows. |
| Return | Adds a note, or removes the one that is there. |
| Shift-Left, Shift-Right | Changes the length of the note. |
| +, − | Changes the velocity, or the value that the lane shows. |
| Alt with an arrow | Moves the note. |

## Starting a song without a pointer

The cells of this manual open a song on the timeline by keyboard. The cell below makes a beat of one bar, in an empty song.

```repl new
bpm 110
drums kick x...x...x...x... snare ....x.......x...
```

To take this song to the timeline:

1. Press Tab until you reach the **▶ RUN** button of the cell above.
2. Press Return.
   The beat plays, and the button becomes **■ STOP**.
3. Press Tab until you reach **OPEN IN THE TIMELINE**.
4. Press Return.
   The Studio opens with the new song in place of the one before. Command-Z brings that one back.

## Writing a song by typing

Each command of the console answers in words under its field.

To write a part and to hear it:

1. Press the backquote key.
   The field of the console has the keyboard.
2. Type `track bass`.
3. Press Return.
   The console answers with the number and the name of the track.
4. Type `= c2 c2 g2 c2`.
5. Press Return.
   The answer says how many notes were written.
6. Type `play`.
7. Press Return.
   The song plays. The command `stop` ends it.

Table: Commands that take the place of a pointer

| To do this | Type |
| --- | --- |
| Hear where you are | `where` |
| List the tracks, or the sections | `ls`, `section` |
| Go to a track, or to a section | `in bass`, `in s 2` |
| Read the notes as text | `show` |
| Write drums | `drums kick x...x... hat ..x...x.` |
| Choose a sound by name | `preset` and the name |
| Set a level, or a place from left to right | `vol 60`, `pan -20` |
| Add, copy or remove a section | `section add 4`, `section copy`, `section remove` |
| Set the length of a section | `bars 8` |
| Set the tempo and the key | `bpm 96`, `key A MINOR` |
| Take back a change | `undo` |

> **Note:** `show` also puts the notes in the field, ready to change. Select the text and delete it before you type another command.

## Leaving the console

In the field of the console, Tab completes the word that you type, and Shift-Tab steps through the choices. Neither leaves the field. Escape does not leave it either.

To go from the console to another control:

1. Press Command-L (Control-L on Windows and Linux).
   The address bar of the browser has the keyboard.
2. Press Tab until you reach the page.
   The first control of the top bar has the keyboard.
3. Press Tab to go on to the control that you want.

Many tasks need no other control, because the console also plays, stops and undoes.

## Reading the manual by keyboard

To find and to read a chapter:

1. Go to an address that ends in `#/docs`.
   The contents of the manual open.
2. Press / to reach the search field.
3. Type the subject.
4. Press the down arrow to choose a result.
5. Press Return.
   The page opens at the section.

The tables of the reference are real tables, so a screen reader can read them by row and by column. In a cell, Command-Return runs the text. Headings give the structure of each page.

## Making a song with no page

SPL can make a whole song from a text file, with no browser. This needs a copy of the source of STELLATE and Node.

To make a song file in a terminal:

1. Write a script, such as `mine.spl`, in a text editor.
2. Go to the folder of the source.
3. Run `node tools/spl.js mine.spl mine.json`.
   The terminal prints what the script says, or the line of an error. The song is in `mine.json`.

[SPL](spl.md) teaches the language.

## In SPL

A script can say what is in a song, as a check without the timeline. This cell makes two tracks and then prints the sections, and the number of notes of each track. It prints four lines and plays one bar.

```spl
use "songs"
song.init
song.bpm value=110
drums(0, "DRUMS", "Club kit", 74, [0, 0, 10])
beat("FLOOR", {K: "x...x...x...x...", C: "....x.......x..."}, 100, 70, 118, 0)
setup(1, 1, "BASS", 80, [0, 0, 0])
phrase.put t=1 bar=1 bars=1 text="c2@4 c2@4 g2@4 c2@4"
say "Tempo " + song.bpm
say len(song.sections) + " section"
for i in range(2)
  let track = song.tracks[i]
  say track.name + ": " + len(track.patterns[0].notes) + " notes"
end
```

## Notes

- A screen reader can take Space, Return and the arrow keys for itself. Use its command that passes the next key to the page.
- The colours of the page can be changed. **OBSIDIAN** is the darkest theme and **PAPER** the lightest. [The Studio window](studio-window.md#changing-the-look) describes the panel.
- The zoom of the browser makes the whole Studio larger.

## Related topics

- [The console](repl.md) teaches the typed commands.
- [REPL commands](ref/ref-repl.md) lists every one with an example.
- [Keys](ref/ref-keys.md) lists the keyboard shortcuts of every page.
- [SPL](spl.md) is the language that makes songs from text.
