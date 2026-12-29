# Cameras in the Room

Add a camera in the Room, aim it at an object and use `optics.film` to place the shot in a scene. The resulting clip, `camera:SLOT`, works in the song's video track, Visual Lab, exports and any other clip player.

The object definition lives in `ui/table/things/camera`. The clip provider is `ui/os/video/footage.js`.

| Command | What it does |
|---|---|
| `optics.aim {slot, at?, through?}` | points it at a thing; `through`: its lens at the eyepiece of a kaleidoscope |
| `optics.film {slot, i?, at?, len?, layer?}` | puts its film into a scene; where another camera is shown, a cut |
| `optics.sway {slot, key, lfo, amount}` | an LFO of the Table's track moves a dial of any thing |
| `room.set`, `room.gesture` | its dials, and the lanes that move them |

## The seams

1. **Locate the scene.** `S88RoomCamera.at(song).snapshot(frame)` in `ui/room/camera.js` computes positions at 25 frames per second from the song's first beat. It applies automation and LFOs to dial values independently of the display clock.
2. **Render a viewpoint.** `room.render(snapshot, { eye, to, lens }, { fb, width, height })` in `ui/tape-room.js` uses the camera's visibility rules. It hides selection marks and draws glass through the same path as the main Room view.
3. **Read a clip.** `S88RoomFilm.film('camera:3').shot(beat, w, h, playing)` in `ui/room/camera-film.js` returns a picture on a dedicated canvas even when the Room is closed.

A monitor requests `S88Footage.film(clip).shot(beat)` from its drawing code. Set its clip to `S88App.optics.filmOf(camera)` to follow the optics selection. When a camera films the monitor, the monitor shows the previous frame. This one-frame delay allows feedback. After a seek or during export, the system rebuilds the last eight frames, rendering every camera before exchanging the targets.

## What is not in it

- What only the engine knows stands still on film: a hammer on its way down, a marble that rolls, a pendulum, the tape. Wheels turn, being the song's.
- The lamp stands still on film. In the room's own view it goes a little with the eye, so a pool of colour may lie elsewhere there.
- A camera is not in its own film, and so not in a mirror in it.
- Glass that breaks waits for the physics engine: `S88RoomOptics.shards`.

## Glass on film

Each pane has one of eight surface patterns keyed to its hue, so you can tell panes apart without relying on color. Above 2.4 panes per second the renderer shows the average color to prevent flashing. A belt keeps the source wheel's speed. Use gear teeth to slow it down.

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
