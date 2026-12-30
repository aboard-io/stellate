# The DAW page

Choose **Arrange** to lay out the song, edit notes and mix tracks in `ui/index.html`. For other views see [The surface](SURFACE.md). [Shells](SHELLS.md) explains how the layout changes on smaller screens.

## What is where

Work from the top of the window down.

1. **Bar.** Open the browser, choose a song action, control playback or undo an edit. The display shows position, time, tempo, time signature and key. Use the view selector to switch between Arrange, Room, Canvas and Map.
2. **Tracks.** Drag the ruler to set a loop. Drag a clip to move it, hold Option to copy it or drag an edge to trim it. Double-click a clip to edit notes or a track header to open the instrument. Right-click for the same menu as the three dots. Use the magnifiers to adjust bar width or **Fit** to show the whole song.
3. **Editor.** Open a track's notes, instrument, effects or movement. The mixer includes channel strips, the Console and [Stage](BANDSTAND.md). Use the song menu for Chords and Video. Find the keyboard and recorder with the track controls. Add Looplab in the FX grid to loop a track. The editor can fill the window.

To try another arrangement, open **Remix** in Studios. Press a part, or a sound from another part, to launch it on the next bar. **Record a remix** saves the performance as the arrangement. One Undo restores the previous arrangement.

## The rows

Open **Lanes** at the top left of the tracks to choose rows above the song. A lane with content appears automatically. The Map uses the same names and order.

| Row | What it does |
| --- | --- |
| Chords | The chords of each part. Press one to hear it and open Chords at it; drag it along to move it, up or down to turn it, and the line between two to move that change alone (with Alt, what comes after goes along); pressed twice it is split (`ui/chord-flow.js`, shared with the editor). At every zoom each is a block at its true place and length. The blocks are one picture (`chordRow`, `ui/daw-rows.js`), over the lines of the tracks; those of 14 px and more in sight are elements too, for the keyboard and a screen reader. |
| Transitions | What plays over the last bars of a part into the next: 23 kinds, their length and amount. |
| Feel | Energy, complexity, tension, groove, space, warmth: a line for each, which rewrites the parts to follow it. |
| Tempo | The tempo's points. |
| Video | The video's scenes, each with a length. Press one to change it under the song. |

The curve in a track's head, or the key A, shows its automation under it: lines and waves, with **Add automation** for more. The
curve has the track's colour when something moves. The whole song's level is in Lanes. The curve
at the top left hides every line, and shows them again.

The arrow in a drum track's head opens the kit: a row for each drum that plays, with its level, M, S and its own automation; the mixer
shows a strip for each beside the kit's own. The kit's head and strip stay the whole kit's.

Press a line to add a point, drag the point, press it twice to remove it.
The lines play in Arrange and in export. Remix leaves them out, because a part there can start at any time.

## How it opens up

- Every tab under the song is **modules** on one grid: equal columns that end at the right edge, one height for all tabs. A
  module shows its main controls. **More** in its corner opens it sideways to every setting it has, in named parts. **Less** shuts it.
- What is drawn (a curve, an instrument, the pads, the chords) takes the room that is left. When there is more than fits, the
  panel scrolls along, and its edge fades. On a phone the modules go down the page.
- **Sound** goes in the order the sound is made: the sound, its layers, playing, filter, shape, colour, level.
- **A modelled instrument** is drawn where it is played, with its microphones, and its layer shows its model's settings. Drag what plays it, or L and R.
- **Mix** has a channel for each sound: level, place, and lit buttons for EQ, gate, compressor, mute and solo. A lit button is in
  the sound. More on a channel shows its EQ, gate and compressor. More on the whole song shows its EQ, its compressor, glue, desk drive and tape. Five amber
  lights under EQ, Gate and Comp show how much is held down now: 1, 3, 6, 10 and 15 dB.
- Settings of a note show when a note is chosen. An effect with many settings shows five, then the rest.
- Notes and chords that play in several places say so, with a button that makes this one different.

## For whoever changes it

- Notes are written with the tools on the number keys: 1 Pointer, 2 Pencil, 3 Brush, 4 Eraser, 5 Scissors, 6 Glue, 7 Loudness.
  Command held swaps Pointer and Pencil. Alt with a drag copies. Drums have no Scissors or Glue: with the Pencil a press adds a
  hit or takes it out, and a drag along the row does more. A row's menu fills, shifts or clears it.
- `ui/daw-notes.js` is the note editor, on this page and on the surface. It changes nothing itself: every press runs a command
  (`ui/os/app/notes.js`), so a script does the same by name. The rest of the page still sends its edits as ops.
- `ui/daw.js` draws the page from the song after each edit. Every edit is ops through `S88Doc`, so it can be undone. A drag
  gives all its edits one merge id, which makes it one step.
- What is launched in Remix goes straight to the engine. It is not an edit and makes no step of undo.
- The controls are `ui/kit/plain.js` and `ui/kit/plain.css`, in the design system. They know nothing about the song.
- `ui/kit/synth-icons.js` has an icon for each kind of synth, and one for each family of physical model. The library's are made
  from it: `node tools/icons/synths.mjs && node tools/make_icon_svgs.mjs`.
- **The editor's grid** is `ui/daw-grid.js`. A tab's function returns a list of modules, and `lay` puts them in the panel. It
  gives a module whole columns and a control whole cells: a knob one, a fader one the full height, a slider or a list two. A tab
  sets no widths of its own. To add a module, return one more; its fields are listed above `lay`. 
- `ui/daw-settings.js` makes a control for any setting in the song's schema. More uses it, and so does the surface.
- `ui/daw-parts.js` has the instrument and the channel. The pictures are `ui/kit/model-pictures.js`.
- `ui/daw-rows.js` has the rows. A row is `{id, h, head, row}`. `ui/song-automation.js` reads a lane, for the page
  and export. A lane moves the engine's setting as it plays, with no step of undo, and stopping puts back what was set by hand.
- The video's files load when its row or tab is first opened. Its scenes and actions are `ui/kit/video.js`.
  It is kept in this browser, one song's at a time, beside the song.
- The test is `node tests/browser/run.mjs daw`.

## Controls

```include
source:plain-control-style
```

- **Size.** Make the main control large. Use smaller controls for settings that rarely change.
- **Shape.** Use a ridged knob for pitch and steps, a marked knob for fine adjustments and a standard knob for continuous values. Use vertical faders for envelopes, tone and level, horizontal sliders for pan and sends, bars for partials and pads for positions.
- **Wave cube.** `S88Controls.cube` shows each wave's position. Drag within the sheet for X and Y. Drag beyond its edge or on the rail for Z. During playback the point tracks the engine's position.
- **Feedback.** Show the value and a picture of what the setting changes.

For a browser app built around [CommandKit](../kits/command-kit/SKILL.md), you can derive controls from a schema.

```include
source:controls-command-binding
```
