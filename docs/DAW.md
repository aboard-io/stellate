# The DAW page

This is the song as an ordinary DAW: its rows, the bar over them and the editor under them. It is the **Song** view of the page
that opens (`ui/index.html`, [SURFACE.md](SURFACE.md)). [SHELLS.md](SHELLS.md) says where each part stands.

## What is where

There are three levels, told apart by height.

1. **The bar** has the browser's button, the song's name (open, keep, rename, export; Chords and Video), the transport, one display (position, time, tempo, signature, key), undo, and Song or Map. It is one row and never changes.
2. **The song** is the only large thing on the page.
   - **The tracks** have whole heads down the side and the song's parts across, under a ruler of bars. Drag the ruler for a loop. A clip
     is dragged, copied with Option and trimmed at its edges; twice pressed it opens in Clip, and a head in Devices. The right
     button opens the menu that the three dots open. The magnifying glasses make the bars wider and narrower, and Fit shows the whole song.
   - **Remix**, a room in Studios, has the same parts as buttons. Press a part, or one sound from another part, and it
     starts on the next bar. Record a remix keeps what you played as the arrangement. One undo brings the old one back.
3. **The editor** under it has three tabs, always the same: **Clip** (the notes), **Devices** (the instrument, the effects and
   the channel, left to right, with + between) and **Mixer** (tall strips; its menu has the Console, and Stage beside them is [who stands where](BANDSTAND.md)). It keeps its height and can fill
   the window. The browser is at the left (B). Chords and Video are in the song's menu. The keyboard, recorder and looper are in Devices. Studios also has the [Tape Table](TAPE-TABLE.md).

## The rows

**Lanes**, at the top left of the tracks, chooses what runs along the song over the sounds. A lane with something in it shows by itself. The Map uses the same names and order.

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

`S88Controls.control(o)` (`ui/kit/controls.js`) chooses how a setting looks from its key and name:

- **Colour** says what it does: green loudness, orange tone, blue pitch, violet time, teal space, red grit, amber modulation, pink voice.
- **Size** says how much it matters: large for what you reach for first, small for what is set once.
- **Shape** fits the job: a solid knob, a ridged one for pitch and steps, a pale one with marks for the finer settings, a standing
  fader for envelopes, tone and level, a lying slider for left and right and for sends, bars for partials, a pad for a place in a cube.
- **A wave cube is a cube** (`S88Controls.cube`): the waves of its set stand where they are in it. Drag the point over the sheet for X
  and Y, past the sheet's edge or on the rail for Z. While it plays, the point goes where the engine reads.
- **The face** has a picture of what it does and its value.

The table `LOOKS` has the rules, first match wins. `o.shape`, `o.size`, `o.hue` and `o.icon` say otherwise.
