# Using STELLATE by keyboard

<!-- guide -->

This chapter describes how to use STELLATE with a keyboard alone or with a screen reader. It says which parts work in that way, which parts need a pointer, and what to use in their place.

## Purpose

The bar, the browser, the tracks, the editors, the command line and this manual can be used without a pointer. By typing commands, you can write notes and drums, build the parts of a song, set levels and play.

STELLATE has not been tested with people who use a screen reader. The descriptions here come from tests with a keyboard.

## What works

Table: Use by keyboard and by screen reader

| Part | By keyboard | For a screen reader |
| --- | --- | --- |
| Buttons of the bar and of the heads of tracks | Tab, then Return | Each has a name. |
| Settings | Tab, then the arrow keys, or a number and Return | Each says its name and value. |
| Menus | Return opens a menu, the arrow keys move in it, and Return chooses | The items have names. |
| List of places | The arrow keys, then Return | A tree of names, with the place that is open. |
| The song | Tab goes to the parts, the heads and the blocks | Each block says its track, its part and its pattern. |
| Library | All parts | The things are lines of a list. |
| Map | [The arrow keys, Return and Escape](#moving-with-the-keys-on-the-map) | The map says the name of the box that you reach. |
| The tab **Clip** | [Its own keys](ref/ref-keys.md) for notes that are there | The grid says which track and part it shows. |
| Command line | All commands | The answers are text over the field. |
| Export room | All parts | Fields and buttons with names. |
| The studios of the Library | [Their own keys](ref/ref-keys.md) | Many are drawn as one picture, with nothing to read. |

The focused control has a ring around it. The pages follow the setting of the system for less motion.

To add a note to the grid you need a pointer. The command line writes notes without one.

## Moving with the keys

Table: Keys that work everywhere

| Key | Function |
| --- | --- |
| Tab, Shift-Tab | Go to the next or the previous control. |
| Return | Presses the button. |
| Space | Starts and stops the song. |
| Arrow keys | Move a setting by one step. |
| Page Up, Page Down | Move a setting by ten steps. |
| Home, End | Move a setting to its lowest or highest value. |
| / | Opens the Library. |
| Escape | Closes what is on top: a menu, the Library or a room. With none of them open, it closes the editor under the song. |
| Escape, then Tab or Shift-Tab | Leaves an editor of code, where Tab indents or completes. |
| Command-Z, Command-Shift-Z | Take back a change, and make it again. |
| Command-S, Command-Shift-S | Save the song, or save it under another name. |

Use Control if your keyboard lacks Command.

## Moving through the places

F6 goes from one part of the window to the next: the bar, the browser, the tracks and the pane under them. Shift-F6 goes back.

Table: Keys that open a place

| Key | Function |
| --- | --- |
| B | Shows and hides the browser. |
| X | Opens and closes the mixer. |
| Shift-X | Gives the mixer the whole height. |
| A | Shows what moves the chosen track along the song. |

To open the devices of a track by keyboard:

1. Press Tab until the ring is on the name of the track, and press Return.
2. Press F6 until the ring is on the tabs under the tracks.
3. Press the right arrow until you reach the instrument tab.
   The instrument of the track appears. Press the right arrow once more for **FX**.

## Moving with the keys on the map

Table: Keys on the map

| Key | Function |
| --- | --- |
| 0 | Shows all of it. |
| +, - | Go nearer and further. |
| Arrow keys | Go from one box to the next. |
| Return | Goes to the box, or opens it if it holds no others. |
| Escape | Goes one step out. |

The Library is the shorter way to a thing that you can name.

To go to a thing by its name:

1. Press /.
2. Type the name.
3. Press the down arrow until the thing has the dark line.
   A sound plays when you reach it.
4. Press Return.
   This does the first thing that you can do with it: a sound goes on the chosen track, and a studio opens.

## Starting a song without a pointer

The cells of this manual make a song by keyboard. The cell below makes a beat of one bar, in an empty song.

```repl new
bpm 110
drums kick x...x...x...x... snare ....x.......x...
```

To make this the open song:

1. Press Tab until you reach **Hear** under the cell.
2. Press Return.
   The beat plays, and the button becomes **Stop**.
3. Press Tab until you reach **Use as the song**.
4. Press Return.
   The new song takes the place of the one before. Command-Z brings that one back.

## Writing a song by typing

The [Script room](#room:script/in) has a line for commands under the script. Each command answers in words over the line.

To write notes for a track and to hear them:

1. Go to the address that ends in `#room:script/in`.
   The Script room opens.
2. Press Tab until you reach the line for commands.
3. Type `track bass` and press Return.
   The answer has the number and the name of the track.
4. Type `= c2 c2 g2 c2` and press Return.
   The answer says how many notes were written.
5. Type `play` and press Return.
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

In this field, Tab completes the word that you type. When the field is empty, Tab goes on to the next control.

## Reading the manual by keyboard

To find and to read a chapter:

1. Press /.
2. Type the subject.
3. Press the down arrow until you reach the chapter.
4. Press Return.
   The chapter opens over the song.

The tables of the manual are real tables, so a screen reader can read them by row and by column. Headings give the structure of each page.

## Making a song with no page

SPL can make a whole song from a text file, with no browser. This needs a copy of the source of STELLATE and Node.

To make a song file in a terminal:

1. Write a script, such as `mine.spl`, in a text editor.
2. Go to the folder of the source.
3. Run `node tools/spl.js mine.spl mine.json`.
   The terminal prints what the script says, or the line of an error. The song is in `mine.json`.

[SPL](spl.md) teaches the language.

## In SPL

A script can say what is in a song, as a check without looking. This cell makes two tracks and then prints the sections, and the number of notes of each track. It prints four lines and plays one bar.

```spl
use "songs"
song.init
song.bpm value=110
drums(0, "DRUMS", "Club kit", 74, [0, 0, 10])
beat("FLOOR", {K: "x...x...x...x...", C: "....x.......x..."}, 100, 70, 118, 0)
setup(1, 1, "BASS", 80, [0, 0, 0])
phrase.put track=1 bar=1 bars=1 text="c2@4 c2@4 g2@4 c2@4"
say f"Tempo {song.bpm}"
say f"{len(song.sections)} section"
for i in 0..2
  let track = song.tracks[i]
  say f"{track.name}: {len(track.patterns[0].notes)} notes"
end
```

## Notes

- A screen reader can take Space, Return and the arrow keys for itself. Use its command that passes the next key to the page.
- The zoom of the browser makes the whole window larger. At 200% and 400% the window takes the shape that it has on [a phone](phone.md), so nothing is lost at the side.

## Related topics

- [The command line](repl.md) teaches the typed commands.
- [REPL commands](ref/ref-repl.md) lists every one with an example.
- [Keys](ref/ref-keys.md) lists the keyboard shortcuts of every page.
- [SPL](spl.md) is the language that makes songs from text.
