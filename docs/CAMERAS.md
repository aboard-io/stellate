# Cameras in the Room

A camera (`ui/table/things/camera`) stands on the Table as any thing does. It films what it is pointed at, and its film is a clip by the name
`camera:SLOT`: in the song's video, in the Visual Lab, in an export, and on whatever shows a clip. `ui/os/video/footage.js` hands it out.

| Command | What it does |
|---|---|
| `optics.aim {slot, at?, through?}` | points it at a thing; `through`: its lens at the eyepiece of a kaleidoscope |
| `optics.film {slot, i?, at?, len?, layer?}` | puts its film into a scene; where another camera is shown, a cut |
| `optics.sway {slot, key, lfo, amount}` | an LFO of the Table's track moves a dial of any thing |
| `tabletop.set`, `tabletop.gesture` | its dials, and the lanes that move them |

## The seams

- `S88RoomCamera.at(song).snapshot(frame)` (`ui/room/camera.js`): where all stands in picture `frame` of 25 a second, counted from the song's first
  beat. No clock, no chance, no picture. The table in it has its dials where lanes and LFOs have taken them, so a look need not know of either.
- `room.render(snapshot, { eye, to, lens }, { fb, width, height })` (`ui/tape-room.js`): that, seen from anywhere, with that eye's own culling and no
  marks of choosing. It takes the place of the plan's first `view()`. Glass is drawn in it by the same call as in the room's own view.
- `S88RoomFilm.film('camera:3').shot(beat, w, h, playing)` (`ui/room/camera-film.js`): the picture, on a canvas of its own. The Room need not be open.

**A monitor** asks `S88Footage.film(clip).shot(beat)` from its look's `draw`, and does nothing more. Asked while a camera is filming, it is given the
picture before. Come to by a jump or an export, the last eight are made again from nothing, all cameras first and then all exchanged; played on, each is
made from the last. To let `optics` choose what a monitor shows, set its clip to `S88App.optics.filmOf(camera)`.

## What is not in it

- What only the engine knows stands still on film: a hammer on its way down, a marble that rolls, a pendulum, the tape. Wheels turn, being the song's.
- The lamp stands still on film. In the room's own view it goes a little with the eye, so a pool of colour may lie elsewhere there.
- A camera is not in its own film, and so not in a mirror in it.
- Glass that breaks waits for the physics engine: `S88RoomOptics.shards`.

## Glass on film

Each pane's face is worked in one of eight sorts, by its hue, so that it is told from the others without its colour. A wheel of panes that goes by at
more than 2.4 a second has one colour, the mean of them, so that it cannot flash. A belt turns a wheel as often as the wheel it comes from, which is
fast; teeth turn it slowly.

## What it costs

Milliseconds a picture with no graphics card, so only their proportion says anything (`node tools/camera-look.mjs --cost`):

| On the table, beside a drum machine of 7 | 390 px | 1440 px | film, 640 px |
|---|---|---|---|
| nothing (before this: 700, 2073) | 721 | 2068 | |
| three panes | 816 | 3196 | |
| a camera | 771 | 2049 | 671 |
| a camera, a kaleidoscope, three panes | 1221 | 4022 | 1436 |

A film is drawn only when something shows it. A camera that sees itself costs one small picture more while playing, and up to nine for a still or
each picture of an export.
