# Cameras and glass on the Table

Piece 2 of docs/ROOM-PLAN.md. Eight things, `ui/table/things/`: camera, pane, panewheel, mirror, prism, lens, kaleidoscope, screen.

| Where | What |
| --- | --- |
| `ui/room/optics.js` | The reckoning, which node can test: where a camera is at a beat, what glass lets through, a prism, a kaleidoscope's folds, a pane in pieces |
| `ui/room/optics-gl.js` | The drawing. Made when there is first something of glass, or a film |
| `ui/room/optics-film.js` | The films, for the page that has no Table open |
| `ui/os/app/optics.js` | The commands |
| `view()` in `ui/tape-room.js` | The room from anywhere: `view({ eye, to, lens, size, fb })`, places as `[x, y, how high]` in centimetres |

## A film

A camera's film is a clip called `camera:SLOT`. The video track, the Visual Lab, a clip's slot and an export have it like any other. No picture of it is kept:
it is drawn when it is asked for, from the song and the beat alone. So it is the same played, jumped to and exported. A kaleidoscope is a film by itself, or stands
before a lens when a camera is pointed at it.

What only the engine knows stands still in a film: a marble, a pendulum, a stick on its way down. Wheels, belts, lanes and LFOs move.
A camera's own foot and arm are not in its film. A mirror shows them.

A camera that sees its own film on a screen sees it one picture late, eight deep at most. A still or an export makes all eight, each a thirtieth of a second
after the last. While the song plays the last picture is there already, so there it may differ a little in the depths.

## Commands

    do optics.aim slot="Film camera" at="Snare drum"           # it keeps the drum in its picture
    do optics.film slot="Film camera" i=0 at=4             # from beat 4 of the first scene: a cut, if another camera is on
    do optics.show slot="Television" film="Film camera"
    do optics.sway slot="Film camera" key="HIGH" lfo=1 amount=20

Where a thing stands, its dials and its lanes are `tabletop.move`, `tabletop.set` and `tabletop.gesture`. A sway is kept in `song.optics.sways`: `[slot, dial, LFO, how far]`.

## Light

Glass only takes from light. Two panes multiply, and a thicker one takes more. The lamp's light falls through in colour, on the floor and on the things. Each of the eight
glasses has a face of its own (seeds, reeds, ripples), so they are told apart without colour. A wheel's colours run into one before 2.4 panes a second go by.

## Pictures

    node tools/optics-look.mjs TABLE.json          # a picture of a table, or of a camera's film
    node tools/optics-look.mjs --cost TABLE.json   # how long a picture takes
