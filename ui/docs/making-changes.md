# Making changes

<!-- start -->

A change is anything that alters the open song: a knob that you turn, a note that you draw, a command that you type. This chapter describes the controls that all the screens share, and how to choose, copy and undo.

## Knobs and sliders

A knob has its value in the middle and its name under it. A slider has a handle that shows the value. Both move from where they are, so you can press anywhere on them.

To turn a knob:

1. Press on the knob.
2. Drag up or to the right to raise the value, or down or to the left to lower it.
   The value changes as you move. You hear it at once if the song plays.
3. Hold Shift while you drag for a fine movement.
4. Let go.
   The whole drag counts as one change for Undo.

Table: Turning a knob

| Action | Effect |
| --- | --- |
| Drag 180 pixels | Goes through the whole range. |
| Shift and drag | Moves at a fifth of the speed. |
| Double-click | Puts back the usual value, on a knob that has one. |
| Arrow keys | Move by one step. |
| Page Up, Page Down | Move by ten steps. |
| Home, End | Go to the lowest and the highest value. |

The keys work on the knob that has the ring round it. Click the knob, or reach it with Tab.

A square with a point in it sets two values at once. Drag the point, or move it with the arrow keys.

## More and Less

A box in an editor holds the few controls that matter most. **More** in its corner opens the rest beside them, and **Less** closes them again. What you set under **More** still works when the box is closed.

## Menus

A button with a small arrow opens a menu, or a list to choose from. A name that ends in three dots, such as **Rename…**, asks for something more.

To use a menu:

1. Click the button.
   The menu opens beside it.
2. Click an item.
   The menu closes and the change is made.

Escape closes a menu and changes nothing. A click outside it does the same.

The three dots on the head of a track open the menu of that track. A click with the right button of the mouse on the head opens the same menu. A block of notes has a menu too, under the right button.

## Fields

A field takes text. While you type in it, keys such as Space and Delete work on the text and not on the song.

To rename a track:

1. Click the three dots on the head of the track.
2. Choose **Rename…**.
   A field with the name appears.
3. Type the new name.
4. Press Return.
   The head shows the new name.

## Choosing what to change

The editor under the song and the keyboard work on what you chose last.

Table: What can be chosen

| Thing | How to choose it | What you can then do |
| --- | --- | --- |
| Track | Click its name. | Change its notes, sound, effects and movement in the editor. |
| Part | Click its name over the tracks. | See its notes and chords. The ⋯ after its name is its menu. |
| A track in one part | Click its block of notes. | Change those notes. |
| Several blocks | Hold Shift and click each. Press Ctrl A, or Command A on a Mac, for all of them. | Drag, copy, duplicate or remove them together. |
| Notes | Drag a box round them with the pointer tool. | Move, copy and remove them. |
| A thing in the Library | Click it. | Hear it or use it: its buttons are beside its name, under the list. |

> **Note:** Delete and Backspace remove the selected notes in the **Clip** tab. They do not remove a part or a track.

## Dragging

Table: What a drag does

| Drag | Effect |
| --- | --- |
| The edge between the song and the editor | Gives more room to one or the other. |
| The right edge of a part | Changes its length, a bar at a time. |
| A note | Moves it in time and in pitch. |
| The right edge of a note | Changes its length. |
| A point on a line | Moves the point. |
| A file from the desktop onto the window | [Opens it or puts it in the song](files.md#dropping-a-file-on-the-window). |

## Undoing and redoing

Every change to the song can be undone, also a song that you opened in place of another. A drag is one change, and so is a script.

To take back a change:

1. Press Command-Z (Control-Z on Windows and Linux), or click **Undo** in the bar.
   The change is gone, and a message says which one it was.
2. Press it again for the change before that.
3. Press Command-Shift-Z to make a change again.

Redo works until you make a new change. In a field, Command-Z takes back the typing and not the song.

Table: What Undo does not take back

| Thing | Instead |
| --- | --- |
| Changes from before the page was loaded again | Open a copy that you kept. The list of changes starts anew with the page. |
| The place where you are | Click **Song** in the bar, or the cross of what is open. |
| The place of the play line | Click **Back to the start**. |

## Copying

Table: Ways to copy

| To copy | Do this |
| --- | --- |
| Notes | Select them in the **Clip** tab, then press Command-C and Command-V. |
| A part that stays the same | Choose **Repeat it** in the menu of the part. |
| A part that you want to change | Choose **Copy to vary** in the menu of the part. |
| A track, with its sound and notes | Choose **Duplicate** in the menu of the track. |
| A song | Choose **Keep a copy** in the menu of the song. |

After **Copy to vary**, the two parts still share their notes until you change one. In the **Clip** tab, **Make this one different** gives the chosen part notes of its own.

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

- [The window](studio-window.md) names the parts of the window.
- [Notes and the note editor](notes.md) describes the tools for notes.
- [The command line](repl.md) describes the commands that you type.
- [Keys](ref/ref-keys.md) lists every shortcut.
- [Every control](ref/ref-controls.md) lists the range of each control.
