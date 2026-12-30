# STELLATE on a phone

<!-- guide -->

STELLATE runs in the browser of a phone, with the same songs and the same sound engine as on a computer. It has the same places too, but it shows one at a time, over the whole screen.

## Purpose

Use a phone to play a song, to change its mix or its sounds, and to write short parts. A larger screen is better for long work on notes, because more steps fit on it.

For what a browser needs, see [Setting up](setting-up.md). For sound with no network, install STELLATE as this chapter describes.

## The window on a phone

![STELLATE on a phone: 1 the menu of the song, 2 plays the song, 3 the position, 4 the song or the map, 5 the tabs, 6 the lanes, 7 the parts of the song, 8 a track](img/phone-window.png)

The bar takes one line and stays at the top. Under it are seven tabs. They are **Tracks**, **Clip**, **Sound**, **Mods**, **FX**, **Mix** and **Browser**. Each fills the screen. A studio or a room opens over them, with a cross at its top right.

![The devices of a track on a phone: 1 the tab, 2 the instrument, 3 adds an effect](img/phone-editor.png)

Table: What is different on a phone

| On a computer | On a phone |
| --- | --- |
| The browser stands at the left. | The tab **Browser** has the whole screen. |
| The dock under the tracks includes **Clip**, an instrument tab, **Mods**, **FX** and **Mix**. | Each is a tab of its own, and its boxes go down the page. |
| The head of a track has its level, its pan and a dot for recording. | The head has the name, **M** and **S**. The levels are in **Mix**. |
| The display shows the tempo, the time signature and the key. | They are in the menu at the left of the bar, with **Undo** and the metronome. |

## Moving about with a finger

Table: Touch, and what it does

| Touch | Effect |
| --- | --- |
| Tap | Does what a click does. |
| Drag up or down | Moves the page. |
| Two fingers, apart or together | On the map, go nearer or further. In the song, in Movement and in the rooms Recording and Video, make the bars wider or narrower. In the note editor and in the Score room, make the notes larger or smaller. |
| Drag along a setting | Changes it. |
| Tap the number of a setting | Lets you type a value. |

To work on a track:

1. Tap the track name to open **Sound**. Hold the name instead to open the track menu.
2. Swipe up to see more of the instrument. Tap **FX** for effects.
3. Tap **Tracks**.
   The song is back.

To write notes:

1. Tap a clip twice.
   Its notes fill the screen.
2. Tap **Pencil**.
3. Tap to add a note. For a long note, hold still for a moment before dragging right.

To go to the chords or to **Video**:

1. Tap the button at the top left of the bar.
2. Tap **Chords** or **Video**.
   It fills the screen.
3. Tap the cross to go back.

## Turning the sound on with a phone

To hear a song:

1. Raise the volume of the phone.
2. Tap **Play**.
   The song plays. The first tap also starts the sound engine.
3. If an iPhone stays silent, turn its silent switch to ring.

The sound stops while another app is in front. It comes back when you return to STELLATE. If it does not, tap the page once.

## Installing STELLATE on the Home Screen

An installed copy has an icon, uses the whole screen, and can work with no network.

To install it on an iPhone or an iPad:

1. Open [stellate.app/daw](https://stellate.app/daw/) in Safari.
2. Tap the Share button.
3. In Safari, choose “Add to Home Screen”.
4. Tap the button that adds the icon.
   The icon appears on the Home Screen.
5. Open STELLATE from the icon while the phone is on the network.
   It keeps its files for later use.

To install it on an Android phone:

1. Open [stellate.app/daw](https://stellate.app/daw/) in Chrome.
2. Open the menu of Chrome.
3. Choose the command that installs the app.
   The icon appears on the Home Screen.

> **Warning:** The songs of the icon on an iPhone are kept with the icon. Deleting the icon deletes them. Save a song as a disk before you delete it.

## Moving a song between a phone and a computer

To bring a song from a computer to a phone:

1. On the computer, choose **Save as disk** in the menu of the song.
2. Send the picture to the phone, for example by a cloud folder.
3. On the phone, tap the song menu button at the left.
4. Choose **Open file…**.
   The browser asks for a file.
5. Choose the picture.
   The song opens in place of the one that was open.

The disk also has the recordings of the song. The same steps in the other direction bring a song back. An app that makes a picture smaller can damage the song in it, so send the original.

## In SPL

A script does the same work on a phone as on a computer, and it can be shorter to type than to draw. This cell writes a beat and a bass by commands of the command line, one line at a time. Listen for one bar that repeats.

```repl new
bpm 110
drums kick x...x...x...x... snare ....x.......x... hat ..x...x...x...x.
```

## Notes

- Close other pages and apps when the sound breaks up. [Troubleshooting](troubleshooting.md#sound-that-breaks-up) gives more remedies.
- A keyboard that is connected to the phone works with [the same keys](ref/ref-keys.md) as on a computer.

## Related topics

- [Setting up](setting-up.md) says what the browser keeps and how to work with no network.
- [Files](files.md) describes each way to keep and open a song.
- [Notes and the note editor](notes.md) describes the tools for notes.
- [The window](studio-window.md) describes the places of the window.
