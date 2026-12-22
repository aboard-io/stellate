# STELLATE on a phone

<!-- guide -->

STELLATE runs in the browser of a phone, with the same Studio, the same songs and the same sound engine as on a computer. The window is narrower, so some controls move into a menu and you scroll more.

## Purpose

Use a phone to play a song, to change its mix or its sounds, and to write short parts. A larger screen is better for long work on notes, because more steps fit on it.

For what a browser needs, see [Setting up](setting-up.md). For sound with no network, install STELLATE as this chapter describes.

## The window on a phone

![The Studio on a phone: 1 the menu MORE, 2 the console, 3 the heads of the rows, 4 the timeline](img/phone-window.png)

The top bar takes two lines. The controls that do not fit are in the menu **MORE**.

Table: The menu MORE

| Item | Function |
| --- | --- |
| **Overview of the song** | Shows [the whole song on one screen](studio-window.md). |
| **Staff in the tracks** | Shows the patterns on staves. |
| **Score** | Opens [the score](score.md). |
| **Library** | Opens [the library](library.md). |
| **Keyboard** | Shows a piano keyboard at the foot of the window. |
| **Look** | Opens the colours and the spacing of the page. |
| **Processor load** | Shows what the sound engine uses. |
| **Manual** | Opens this manual. |
| **Help with a control** | Shows help for the control that you tap next. |

About two bars of the song fit beside the heads of the rows. Turn the phone on its side to see more. The page follows it.

## Moving about with a finger

Table: Touch, and what it does

| Touch | Effect |
| --- | --- |
| Tap | Does what a click does. |
| Double tap | Does what a double-click does. A slider goes to its default. |
| Drag on a slider or a knob | Changes its value. |
| Drag on the timeline | Scrolls the page. |

To reach a part of the song that is out of sight:

1. Drag up on the timeline to see the lower tracks and the mix.
2. Drag to the left to see later bars.
   The heads of the tracks shrink to small labels, such as T1.
3. Tap a label to see the head again.

## Turning the sound on with a phone

To hear a song:

1. Raise the volume of the phone.
2. Tap **PLAY**.
   The song plays. The first tap also starts the sound engine.
3. If an iPhone stays silent, turn its silent switch to ring.

The sound stops while another app is in front. It comes back when you return to STELLATE. If it does not, tap the page once.

## Writing a pattern on a phone

The note editor fills the screen. Its commands take several lines at the top.

To write a drum pattern:

1. Tap a pattern in the row of a drum track.
   The drum editor opens.
2. Tap a step in the row of a drum.
   A hit appears.
3. Tap the last button of the row of tools, which has the settings of the view.
4. Drag **ACROSS** to the right.
   Fewer steps are in view, and each is easier to hit.
5. Tap the last button again, and tap the green arrow to hear the pattern.
6. Tap the cross to close the editor.

The three dots beside a drum open a menu. **Fill every step** and **Spread evenly** in it write a whole row at once. For a melody, typing can be quicker than drawing: enter `= c4 e g c5` in the console.

## Installing STELLATE on the Home Screen

An installed copy has an icon, uses the whole screen, and can work with no network.

To install it on an iPhone or an iPad:

1. Open [3.stellate.app](https://3.stellate.app/) in Safari.
2. Tap the Share button.
3. Choose "Add to Home Screen".
4. Tap the button that adds the icon.
   The icon appears on the Home Screen.
5. Open STELLATE from the icon while the phone is on the network.
   It keeps its files for later use.

To install it on an Android phone:

1. Open [3.stellate.app](https://3.stellate.app/) in Chrome.
2. Open the menu of Chrome.
3. Choose the command that installs the app.
   The icon appears on the Home Screen.

> **Warning:** The songs of the icon on an iPhone are kept with the icon. Deleting the icon deletes them. Save a song as a file before you delete it.

## Moving a song between a phone and a computer

To bring a song from a computer to a phone:

1. On the computer, choose **SONG > Save > As a file (.json)**.
2. Send the file to the phone, for example by a cloud folder.
3. On the phone, tap **SONG**.
4. Choose **Open > A file (.json)**.
   The browser asks for a file.
5. Choose the file of the song.
   The song opens in place of the one that was open.

The file also has the recordings of the song. The same steps in the other direction bring a song back. A saved picture of a song works in the same way, with **A saved picture**. An app that makes a picture smaller can damage the song in it, so send the original.

## In SPL

A script does the same work on a phone as on a computer, and it can be shorter to type than to draw. This cell writes a beat and a bass by commands of the console, one line at a time. Listen for one bar that repeats.

```repl new
bpm 110
drums kick x...x...x...x... snare ....x.......x... hat ..x...x...x...x.
```

## Notes

- Close other pages and apps when the sound breaks up. [Troubleshooting](troubleshooting.md#sound-that-breaks-up) gives more remedies.
- A keyboard that is connected to the phone works with [the same keys](ref/ref-keys.md) as on a computer.
- The manual shows **CONTENTS** in place of its tree on a phone. Tap it to choose a chapter.

## Related topics

- [Setting up](setting-up.md) says what the browser keeps and how to work with no network.
- [Files](files.md) describes each way to save and open a song.
- [Notes and the note editor](notes.md) describes the tools of the editor.
- [Playing live](live.md) describes the looper and the decks.
