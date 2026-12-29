# Handwriting Canvas

Open **Canvas** to draw on the song. The horizontal ruler shows bars. Choose an instrument in the tray or use **+ Chalk** to add one or pick a track from the song. The active chalk gets the pitch lines or drum rows. Other drawings show through underneath.

## Drawing and playback

| Tool | Pitched chalk | Drums |
| --- | --- | --- |
| Line | Draw higher for a higher pitch. A thicker stroke plays louder. Tap for one note. | Tap to toggle a hit. Drag along a row to paint hits, or start on a hit to erase. Draw a taller tick for a louder hit. |
| Dots | Tap for a short note or drag to repeat along the grid. | Works like Line. |
| Shade | Hold a chord and vary its volume with pressure. | Draw a soft roll. |
| Scribble | Turn back and forth for a tremolo, trill or run. | Draw a roll. |
| Eraser | Cut a slice or remove a whole mark. Choose a size and one or all chalks. | Erase individual hits or a roll. |
| Select | Click or draw around marks to move, copy, straighten, invert, reverse or remove them. | Select hits or rolls the same way. |

A pen’s eraser works on both the chalkboard and an open Piece of Paper. Use **Clear** to remove the selection, visible bars, one pad, one chalk or all chalk marks in one undo step.

The lock controls pitch and timing. Changing the tempo changes playback speed while keeping the bends and roll hits in the same places in the score. Pressure swells play back with the song. On a track that follows chords, editing a chord can change the keys the grid needs to play the drawing.

While Canvas is open, playback and export use the drawing even in a background tab. An unused starter instrument stays out of the export. Editing a drawn note in Arrange marks the drawing as unsaved. Marks beyond the end of the song do not count. **Save to grid** writes the notes into the track’s clips alongside ordinary notes. Use it before leaving Canvas to hear those changes in Arrange. **Duplicate chalk** copies the track, including its sound, grid music, lock, drawing and sticky notes. Moving or copying sections carries the drawings and notes in those bars. Shortening a section cuts off the part outside the retained bars.

## Working with the ruler

- Choose a bar to move the playhead. **Fit** frames the song. Zoom out farther to reveal **+ 4 bars** beyond its end. You can also change section lengths in Arrange.
- Open a chord to hear it and choose a mood, degree, quality or length. Drag the right edge to resize it. The keyboard icon opens **Progressions**.
- Choose a transition at a section boundary to set its sound and length. The arrow in the left margin opens the first transition in view. **Vapor** is in the **Breath & space** group.
- Tap a drum pad name to hear it. Right-click the name to fill beats or eighths, or clear the pad.

## Effects and movement

Tap **+** or an empty bar in the strip below the chords for an effect or movement on the active chalk. Drag the body to move it or the right edge to resize it. Open a note to adjust its amount, replace it, copy it or peel it off. Overlapping notes on different settings share a picker. Notes on the same setting can meet at an edge.

Effect and movement notes use temporary automation and inserts for playback and export. The original curves, ranges and inserts stay in the song. A short fade inside each edge returns to the underlying sound. A note can be 1 to 128 beats long with an amount from 0% to 100%. Frozen, audio, hosted and redirected tracks keep their notes without compiling them into active effect lanes.

## Pieces of Paper

Tap a card with any tool to open it. Drag its title to move it or use its duplicate icon to copy the writing and settings. Undoing a duplicate returns you to the open original. Close the sheet to return to the chalkboard. Canceling a gesture discards the interrupted mark or erase.

Choose pencil on paper, chalk on slate or marker on glass. Pressure and speed shape the sound of contact. A steep angle makes rhythmic dots. The song clock plays the writing in a loop, and a miniature playhead follows it on the card. The writing makes a physical sound and stays separate from melodic chalk notes.

## Keyboard

Tab to the board, ruler buttons, notes, Paper cards or drum pads. Enter or Space activates a focused button. Delete or Backspace removes a focused effect or movement note. Arrow keys on Amount adjust the value while the menu stays open. Escape closes the menu.

The tool, Eraser size and zoom shortcuts work across Canvas except in text fields, sliders and menus. An open Paper has its own controls.

With the board focused, arrows move by pitch line or pad and along the grid. The board announces the pitch or pad, bar and beat. Tap Space for a dot. Press Enter to start a line, move with the arrows and press Enter again to finish it. Arrows nudge selected marks.

| Action | Keys |
| --- | --- |
| Choose a tool in tray order | 1–6 |
| Eraser or Select | E or V |
| Smaller or larger Eraser | `[` or `]` |
| Zoom out, zoom in or fit | `-`, `=` or `0` |
| Pan | Space and drag, middle-button drag or two fingers |
| Cut, copy, paste or duplicate | Command or Ctrl with X, C, V or D |
| Select all, undo or redo | Command or Ctrl with A, Z or Shift+Z |
| Delete selected marks or cancel a selection | Delete or Backspace, or Escape to cancel |

## Implementation and tests

Each track stores its `stickies` in insertion order. A note records the recipe `id`, the starting `bar` (counting from zero, on a beat boundary), its length in `beats` and its `amount`. Commands use `t` for the track and `i` for the note index.

| Area | Files |
| --- | --- |
| Reading marks and writing grid notes | `ui/os/doc/chalk.js`, `ui/os/doc/lock.js`, `ui/os/app/chalk.js` |
| Section edits and automation | `ui/os/doc/score-follow.js`, `ui/os/app/sticky.js`, `ui/song-automation.js` |
| Paper sound and commands | `ui/spl/sketches/handwriting.spl`, `ui/os/app/handwriting.js` |
| Recipes and words | `ui/spl/libraries/sticky.spl`, `ui/handwriting-sticky.js`, `ui/locales/en/studio.ftl` |
| Drawing, controls and Paper editor | `ui/handwriting-sheet.js`, `ui/handwriting-art.js`, `ui/handwriting.js`, `ui/handwriting.css` |
| Regression tests | `tests/canvas.test.mjs`, `tests/canvas-sheet.test.mjs`, `tests/canvas-bend.test.mjs`, `tests/sticky.test.mjs` |
| Interaction and layout | `tests/browser/chalk.mjs`, `tests/browser/handwriting.mjs` |

After editing the recipe library, run `node tools/spl_sticky.mjs` to rebuild `ui/sticky-data.js`. After editing Fluent messages, run `node tools/l10n-build.mjs`.
