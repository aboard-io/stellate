# The Room console and its Lab wing

Choose a track or bus on the console's scribble strip. Its effects appear
on the far right of the desk. The left half of this wing is the patch
field. The right half holds one Lab at a time. Switching channels leaves
the frame and the seats around it in place.

## Patch a Lab

1. Press **Patch**, then a plus sign. Choose a Lab. Its controls come
   under your hand.
2. Return to **Patch** to add another Lab. Drag a tile to a free cutout
   to move it or onto another tile to swap them.
3. Press the small key between neighbors. At a shared corner, choose
   the pair first. Choose a join or reverse its direction. An arrow
   shows which way the signal goes. Light follows the arrow during playback.
4. Press a tile to work on that Lab. Swipe sideways on the glass or
   use the scribble strip to move through the Labs and back to Patch.
5. Hold or right-click a blank part of the wing for the menu. From here
   you can frame the field or module, choose Main or Room, or remove
   the displayed Lab.

The patch field shows Arrange's grid turned vertically, five cutouts down
each of three columns. It uses the song's cell numbers and joins through
`S88.gridOf`, `grid.put`, `grid.move` and `grid.join`. The join choices
are all, lows, highs, loud, quiet, what the Lab removed, listens and
disconnected. Arrange also has the join level, split and modulation editors.

## Play and edit

**Page** cycles through Main, each Part, two pairs of LFOs and four
presets. The lit segment below the trace marks the page. Its name is on
the scribble strip. Drag vertically to turn a knob. Double-tap to reset.
**On** bypasses or restores the insert. **Mix** sets its wet amount.
The fader and meter belong to the selected channel. Each edit is one
undo step. Choosing a page or viewing another module leaves the song alone.

The glass uses paths from the Lab face. The moving lights respond to
the settings and signal level. They are indicators, not measurements
of the frequency spectrum. The display uses a reusable stroke buffer,
updates at most 20 times per second and skips the plot when off camera.
Automation and live Lab positions move the controls during playback.

## Room bus

Choose **Add a Room Lab** in the wing menu to create the Room bus with
its first effect. The equivalent command is

```js
S88C.exec('room.add', {kind:'desk', lab:'DELAYLAB'})
```

The Room microphones and seated players feed this bus. A send that would
double the same path is cleared. Players seated later join the same path.
The tabletop's former output follows Room. A routing loop or an exhausted
track, bus or effect budget stops the edit. Choose the Room bus like any
other bus to patch more Labs. Removing a Lab leaves the bus in place.

## Construction

The Main strip sits between two banks of strips. Each strip is 4 cm wide,
with 13 cm of fader travel. The 90 cm deep desk starts at 192 cm wide
including the fixed 72 cm wing. It grows by eight strips at a time to
48, then changes banks. The field and the Lab each span nine pitches.
The camera frames either face straight on for phone use.

- `ui/room/desk.js` lays out the strips, reads the mixer and follows selection.
- `ui/room/machine.js` builds the patch field and Lab controls from the song.
- `ui/room/synth-look-console.js` draws the shared frame, caps and lettering.
- `ui/room/synth-hand.js` handles gestures and runs mixer commands.
- `tests/room/desk.test.mjs` covers placement, joins, hand gestures, pages,
  playback, the lock frame and draw batches. `tests/room/labroom.test.mjs`
  covers Room routing, refusals, undo, save and stereo rendering.

### What stays on the mixer page

- Each drum opens a nested strip for `pad.level`, `pad.pan`, `pad.mute`,
  `pad.solo`, `pad.send`, `pad.out` and inserts. MIDI To routes notes before audio.
- Bus management, send layout and channel menus stay on the mixer.
  The desk offers each legal send and a Pre switch. The wing also
  offers `insert.remove` for the displayed Lab.
- Open channel, Devices, Bench, Stage, Console, Show inserts, Show sends,
  phone strip navigation and Back switch views. Balance for me and
  `mix.abForget` replace a mix or its reference and stay in the menu.
- The Lab editor holds the modulation matrix, clocks, step and tuning
  editors, advanced settings and full preset list.
