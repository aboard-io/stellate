# Making changes

<!-- start -->

A change is anything that alters the open song: a control that you move, a note that you draw, a command that you type. This chapter describes the controls that all the pages share, and how to undo, reset and copy.

## Sliders and knobs

A slider is a bar with its name at the left and its value at the right. A knob is a dial with its value under it. Both move from the place where they are, so you can press anywhere on them.

To set a slider:

1. Press on the slider.
2. Drag to the right or up to raise the value, or to the left or down to lower it.
   The value changes as you move, and you hear it at once if the song plays.
3. Hold Shift while you drag for a fine movement.
4. Let go.
   The whole drag counts as one change for Undo.

Table: Moving a slider

| Action | Effect |
| --- | --- |
| Drag 140 pixels | Goes through the whole range. |
| Shift and drag | Moves at a third of the speed. |
| Double-click | Puts back the default. |
| Arrow keys | Move by one step. |
| Shift and an arrow key | Moves by 10 steps. |
| Home, End | Go to the lowest and the highest value. |

The keys work on the slider that has the keyboard. Click it, or reach it with Tab.

The knobs in the sound view of a track take the same actions, with some more.

Table: Moving a knob

| Action | Effect |
| --- | --- |
| Drag up or to the right | Raises the value. 160 pixels go through the whole range. |
| Shift and drag | Moves at a tenth of the speed. |
| Double-click, Delete or Backspace | Puts back the default. |
| Arrow keys, or the wheel | Move by a small amount. |
| Page Up, Page Down | Move by a tenth of the range. |
| Home, End | Go to the lowest and the highest value. |
| A digit | Opens a field for a typed value. |

To type an exact value on a knob:

1. Click the knob.
2. Type the number, such as `50`.
   A field opens over the value.
3. Press Return.
   The knob moves to the number. Escape leaves it as it was.

A slider has no typed value. For the tempo and the level of a track, the console takes an exact number: `bpm 118`, or `vol bass 64`.

## Menus

A button with a small arrow opens a menu. An item with an arrow opens another menu beside it.

To choose from a menu:

1. Click the button.
   The menu opens under it.
2. Hold the pointer over an item with an arrow, or click it.
   The next menu opens beside it.
3. Click an item with no arrow.
   The menu closes and the change is made.

Escape closes a menu and changes nothing. A click outside it does the same.

## Switches and fields

A switch is a button that stays in its colour while it is on, such as **M** and **S** in the head of a track. Click it to change it. A row of buttons for one setting, such as **MONO** and **POLY**, shows the present choice in colour.

A field takes text. Click it, type, and press Return. While a field has the keyboard, keys such as Space and Delete type in it and do not act on the song.

To rename a track:

1. Click the arrow in the head of the track.
2. Choose **Rename**.
   The name becomes a field.
3. Type the new name.
4. Press Return.
   The head shows the new name.

## Selecting

The selected thing has a blue frame, or a blue line beside it. Commands of the console and of the keyboard work on it.

Table: What can be selected

| Thing | How to select it | What you can then do |
| --- | --- | --- |
| Section | Click it in the row **SECTIONS**. | Change its length, copy it or remove it. |
| Track | Click a control in its head. | Use the console on it. |
| Notes | Drag a box with **SELECT** in the note editor. | Move, copy and remove them. Command-A selects them all. |

> **Warning:** On the timeline, Delete and Backspace remove the selected section, with no question. They do so also while a slider has the keyboard. Undo brings the section back.

## Dragging things

Table: What a drag does

| Drag | Effect |
| --- | --- |
| The right edge of a section | Changes its length, a bar at a time. |
| A note | Moves it in time and in pitch. |
| The right edge of a note | Changes its length. |
| A point of a curve | Moves the point. |
| A small wave in the head of a row, onto a slider | Makes the wave move the slider. |
| A saved picture of a song, from the desktop onto the window | Opens the song. |

In the note editor, notes stay on the steps of the grid while **SNAP** is on. [Notes and the note editor](notes.md) describes the moves between the steps.

## Undoing and redoing

Every change to the song can be undone, also a song that you opened over another one. A drag is one change, and so is a script.

To take back a change:

1. Press Command-Z (Control-Z on Windows and Linux), or click the Undo button.
   The last change is gone, and the page shows the song before it.
2. Press it again for the change before that.
3. Press Command-Shift-Z to make a change again.

Redo works until you make a new change. In a text field, Command-Z takes back the typing and not the song.

Table: What Undo does not take back

| Thing | Instead |
| --- | --- |
| Changes from before the page was reloaded | Open the file that you saved. The list of changes starts anew with the page. |
| The view, the zoom and the look | Set them again. |
| The place of the playhead | Click a bar number. |

## Copying

Table: Ways to copy

| To copy | Do this |
| --- | --- |
| Notes | Select them in the note editor, then press Command-C and Command-V. |
| A pattern, for one section only | Choose **PATTERN > Duplicate the pattern** in the note editor. |
| A section, with its patterns | Select it, then click **DUP** in it. |
| A track, with its sound and patterns | Choose **Duplicate** from the menu in the head of the track. |
| The notes of a track, to another track | Type `copy` in the console, go to the other track, then type `paste`. |

A song has [a limit of tracks](limits.md). At the limit, **Duplicate** does nothing.

To copy the notes of one track to another by typing:

1. Click the field of the console.
2. Enter `in bass s 3 ; copy`.
   The console goes to section 3 of the track BASS, and copies its notes.
3. Enter `in / ; in keys s 3 ; paste`.
   The notes appear in the pattern of the track KEYS.

## In SPL

A script makes the same changes by commands, and a whole script is one change for Undo. This cell makes a short bass line, sets its level and its filter, and prints the level. Listen for a dark sound: the filter is at 50 of 127.

```spl
use "songs"
song.init
song.bpm value=118
setup(1, 1, "BASS", 80, [0, 0, 0])
phrase.put t=1 bar=1 bars=1 text="a1@4 a1@4 c2@4 g1@4"
track.level t=1 value=64
patch.value key="cut" value=50
say "The level of track 2 is " + song.tracks[1].level
```

[Commands for tracks](ref/cmd-track.md) and [commands for the sound](ref/cmd-sound.md) list the others.

## Related topics

- [The Studio window](studio-window.md) names the parts of the window.
- [Notes and the note editor](notes.md) describes the tools for notes.
- [The console](repl.md) describes the commands that you type.
- [Keys](ref/ref-keys.md) lists every shortcut.
- [Every control](ref/ref-controls.md) lists the range and default of each control.
