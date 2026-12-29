# Making changes

<!-- start -->

A change is anything that alters the open song: a setting that you drag, a note that you draw, a command that you type. This chapter describes the controls that all the screens share, and how to choose, copy and undo.

## Knobs and sliders

Almost everything that you set in STELLATE is one kind of control: a bar with its name on the left and its value on the right. The bar fills as the value rises. A setting with two sides, such as pan, fills from its middle.

The color says what kind of setting it is. Level is green, tone is orange, time is purple, pitch is blue, space is teal and dirt is red.

Real knobs are only on drawn instruments: the [racks](racks.md), the [studios](studios.md) and the [classic synthesizers](synth-book.md). Those chapters say how to turn them.

To change a setting:

1. Press anywhere on the control.
2. Drag to the right to raise the value, or to the left to lower it.
   The value changes as you move. You hear it at once if the song plays.
3. Hold Shift while you drag for a fine movement.
4. Let go.
   The whole drag counts as one change for Undo.

Some controls stand upright, such as the volumes in the mixer. Drag those up and down.

To type a value:

1. Press the number on the control.
   The number becomes a field.
2. Type the new value.
3. Press Return.
   The control goes to that value.

A pan also reads words: type `25 left` or `25 right`. Escape leaves the old value.

Type it as the control shows it: `-12 dB` on a **Volume**, `6k` or `440` on a frequency, `250 ms` on a time. A number by itself has the unit that is showing. A name works too, such as `Silent`.

Table: What works on every control

| Action | Effect |
| --- | --- |
| Drag along its whole length | Goes through the whole range. |
| Shift and drag | Moves at a fifth of the speed. |
| Double-click | Puts back the usual value. |
| Click with the right button, or hold a finger on it | Opens a menu: **Type a value**, **Put it back**, what it is **Moved by** (an LFO, an envelope, how hard you play, a line drawn over the song), and **Follow a controller**. |
| Arrow keys | Move by one step. |
| Page Up, Page Down | Move by ten steps. |
| Home, End | Go to the lowest and the highest value. |
| Type a number | Starts a new value. |

A small diamond on the lower edge marks the usual value while the control is somewhere else. It shows how far you have gone, and where a double-click takes you. **Follow a controller** ties the setting to [a knob on a MIDI controller](midi.md#turning-a-knob-from-a-controller).

The keys work on the control that has the ring round it. Click the control, or reach it with Tab.

A square with a point in it sets two values at once. Drag the point, or move it with the arrow keys.

## Envelopes, filters and equalizers

Some settings make more sense together. An envelope, a filter and an equalizer are each drawn as a line with points on it, and the line is the shape that you hear. Where there is little room the drawing is as low as one control, and it still works.

To change a shape:

1. Drag a point to the side or up and down.
   On **Filter**, to the side is **Cutoff** and up and down is **Resonance**.
2. Double-click a point to put its settings back.
3. Press the name of the shape, such as **Envelope**.
   Its settings appear as controls of their own, with their numbers.
4. Press the name again to put them away.

A filter and an envelope say their kind beside their name. Press it for the others: see [Filters](filters.md) and [Envelopes](envelopes.md).

Use the points to find a sound by ear, and the settings when you want an exact number. With the arrow keys, Shift moves a point five times as far.

## More and Less

A box in an editor holds the few controls that matter most. **More** in its corner opens the rest beside them, and **Less** closes them again. What you set under **More** still works when the box is closed.

The instrument in the instrument tab has **All settings** instead. It shows the instrument with a few settings first, and a press on **All settings** shows [every box of the sound](sound.md#the-tab-sound).

## Menus

A button with a small arrow opens a menu, or a list to choose from. A name that ends in three dots, such as **Rename…**, asks for something more.

To use a menu:

1. Click the button.
   The menu opens beside it.
2. Click an item.
   The menu closes and the change is made.

Escape closes a menu and changes nothing. A click outside it does the same.

To open the track menu, click the three dots on the track head. On a phone, hold the head. A click with the right button of the mouse on the head opens the same menu. A block of notes has a menu too, under the right button.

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
| Several blocks | Hold Shift and click each. Press Ctrl-A, or Command-A on a Mac, for all of them. | Drag, copy, duplicate or remove them together. |
| Notes | Drag a box round them with the pointer tool. | Move, copy and remove them. |
| A thing in the Library | Rest the pointer on it, or click it. | A pointer that rests on it plays it. A click loads it. |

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
| The place of the play line | Click **Back to start**. |

## Copying

Table: Ways to copy

| To copy | Do this |
| --- | --- |
| Notes | Select them in the **Clip** tab, then press Command-C and Command-V. |
| A part that stays the same | Choose **Duplicate linked** in the menu of the part. |
| A part that you want to change | Choose **Duplicate** in the menu of the part. |
| A track, with its sound and notes | Choose **Duplicate** in the menu of the track. |
| A song | Choose **Save as…** in the menu of the song. |

After **Duplicate**, the two parts still share their notes until you change one. In the **Clip** tab, **Make unique** gives the chosen part notes of its own.

## In SPL

A script makes the same changes by commands, and a whole script is one change for Undo. This cell makes a short bass line, sets its level and its filter, and prints the level. Listen for a dark sound: the filter is at 50 of 127.

```spl
use "songs"
song.init
song.bpm value=118
setup(1, 1, "BASS", 80, [0, 0, 0])
phrase.put track=1 bar=1 bars=1 text="a1@4 a1@4 c2@4 g1@4"
track.level track=1 value=64
patch.value key="cut" value=50
say f"The level of track 2 is {song.tracks[1].level}"
```

[Commands for tracks](ref/cmd-track.md) and [commands for the sound](ref/cmd-sound.md) list the others.

## Related topics

- [The window](studio-window.md) names the parts of the window.
- [Notes and the note editor](notes.md) describes the tools for notes.
- [The command line](repl.md) describes the commands that you type.
- [Keys](ref/ref-keys.md) lists every shortcut.
- [Every control](ref/ref-controls.md) lists the range of each control.
