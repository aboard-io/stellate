# Cameras in the Room

Add a camera in the Room, aim it at an object and use `optics.film` to place the shot in a scene. The resulting clip, `camera:SLOT`, works in the song's video track, Visual Lab, exports and any other clip player.

The object definition lives in `ui/table/things/camera`. The clip provider is `ui/os/video/footage.js`.

| Command | What it does |
|---|---|
| `optics.aim {slot, at?, through?}` | points it at a thing; `through`: its lens at the eyepiece of a kaleidoscope |
| `optics.film {slot, i?, at?, len?, layer?}` | puts its film into a scene; where another camera is shown, a cut |
| `optics.sway {slot, key, lfo, amount}` | an LFO of the Table's track moves a dial of any thing |
| `room.set`, `room.gesture` | its dials, and the lanes that move them |

## Set up a crane

In the Room open **Film**, add a camera and select it. The monitor on its bracket turns to the viewer. Selection enlarges the picture and adds frame lines and a centre cross. For another display, add a monitor, select the camera and press the monitor's name under **Adjust → Screen**. The display takes the same clip as a video track. The command is `videosynth.source slot=8 key="clip" value="camera:7"` for monitor 8 and camera 7.

For a close look at **Once round**, run `room.use track=0 preset="crane-once"`, then `room.look slot=7 at="near"`. The second command selects the camera. You can also use **Look** beside the camera in **Film**. With playback stopped, the Room frames the current head, lens and finder. Press Play to see the whole reach from one fixed viewpoint. Stop to inspect the head again.

Move the blue controls on the machine or use Adjust. The two sections share the reach set by Arm and Extension. The shoulder raises the first section. The elbow swings the second around its own vertical axle. The fork hangs below the outer arm, open underneath. The fixed jib positions the shoulder ahead of the post. When the arm folds, the jib slides out enough to keep the head clear. Height sets the level position before the shoulder lifts it. The two sliding stacks of steel discs run at two fifths of their respective horizontal reaches. The outer stage carries the head and the inner stage carries that balanced assembly.

| Dial addresses | Use |
|---|---|
| `HEAD` | Scale the fork, camera and monitor from 1× to 4×. The arm leaves clearance for the larger head. |
| `HIGH JIB BOOM EXTEND` | Set the column and telescopes in cm. Extension covers long journeys. |
| `ROUND SHOULDER ELBOW` | Turn the foot, raise the arm, fold the arm. |
| `AIM THROUGH PATH LAZY` | Choose a subject or free aim, dock at an eyepiece, follow travel, soften changes in aim. |
| `PAN TILT ROLL` | Offset the line of sight and turn the image about it. Centre Pan and Tilt to keep the subject centred. |
| `LENS FOCUS OPEN LIGHT` | Set the focal length from 14 to 200 mm, focus distance relative to the subject, aperture and exposure. |
| `GEARED` | Divide all six drive ratios by this number of turns. |

Each of the six angles has three more addresses. Substitute its name for `ELBOW` below.

- `ELBOWFROM` picks the input shaft. Zero uses the camera's own ring gear, driven by meshing teeth or a belt. Another wheel takes its signed turns from its own train. The dial number is the wheel's slot plus one.
- `ELBOWRATE` runs from −10 to 10. Zero holds the hand setting. A negative ratio reverses the drive.
- `ELBOWARC` sets the swing either side of the hand setting in degrees. Zero allows continuous rotation. Shoulder and tilt have physical stops and use their full crank travel at zero.

SPL writes dial positions from 0 to 100. For a shaft use `100 × (slot + 1) / 64`. For a ratio use `50 + 5 × ratio`. This turns the base twice while the elbow goes round three times, points the camera at the drive and rocks the picture a little.

```spl
room.use track=0 preset="crane-rose"
room.set slot=7 key="ROUNDRATE" value=60
room.set slot=7 key="ELBOWRATE" value=65
optics.aim slot=7 at=0
room.gesture slot=7 key="ROLL" list=[0,50,1,51,2,52,3,51,4,50]
optics.sway slot=7 key="FOCUS" lfo=1 amount=6
```

Pan and tilt stop before any part of the stand enters the widest 16:9 picture, even at full roll. If a target is beyond a stop, turn the stand towards it or move the foot back and increase **Fixed jib**. The stops apply to hand settings, target tracking and driven axles. On an open grand, aim follows the strings just behind the hammer line.

For free aim use `optics.aim slot=7`. To look along the path use `room.set slot=7 key="PATH" value=100`. The tangent comes from neighbouring film times. At rest it falls back to the selected subject or the forward direction. An explicit aim command clears Follow the path.

The other starts are `crane-once`, `crane-fall`, `crane-piano`, `crane-against` and `crane-pendulum`. The piano uses camera 2. The pair uses 7 and 8. All others use 7.

## The seams

1. **Locate the scene.** `S88RoomCamera.at(song).snapshot(frame)` in `ui/room/camera.js` computes positions at 25 frames per second from the song's first beat. It applies automation and LFOs to dial values independently of the display clock.
2. **Render a viewpoint.** `room.render(snapshot, { eye, to, lens, up }, { fb, width, height })` in `ui/tape-room.js` uses the camera's visibility rules. It hides selection marks and draws glass through the same path as the main Room view.
3. **Read a clip.** `S88RoomFilm.film('camera:3').shot(beat, w, h, playing)` in `ui/room/camera-film.js` returns a picture on a dedicated canvas even when the Room is closed.

The Room samples the same pose at the audible song frame. The look converts the world joints to local parts. A separate up vector preserves roll even looking straight down. The optical centre is the wrist pivot. Every orientation of the head fits inside a 7 cm radius at 1×. The clearance scales with Head size. The arm decks stay below this volume, including when fully folded. Service cables hang on standoffs beside the beams.

The solver retracts both sections together at room boundaries. It tests the two rail segments and the wrist against circles enclosing nearby things and raises the column as needed. These tests use placed dimensions. Moving parts, other sweeping arms and thrown objects can still cross the path. The kaleidoscope uses a fixed optical dock. The flywheel samples recorded pulls, inertia, beat lock and braking at 100 Hz. A live pull has to be recorded to replay its coast on film.

The camera omits its own housing and crane from the shot. Its small monitor stays visible. Selection marks stay out of the film. A hammer in flight, a loose marble and other engine-only motion stand still on film. The lamp is fixed on film and follows the eye a little in the Room.

## Glass on film

Each pane has one of eight surface patterns keyed to its hue, so you can tell panes apart without relying on color. Above 2.4 panes per second the renderer shows the average color to prevent flashing. A belt keeps the source wheel's speed. Use gear teeth to slow it down.

## Monitor cost and feedback

The optics pass clips screens before asking `S88RoomFilm.preview(slot)` for a picture. Visible finders share a 384 × 216 render per camera and song frame. The flat screen needs no reflection pass. A hidden document makes no live requests. A larger live picture already in the cache can supply the small one.

A camera filming a monitor reads the previous field. Cross-connected cameras all read the old map before the new pictures are published. Playback skips missed frames. A still or export rebuilds up to eight prior fields for repeatable feedback after a seek.

Run `node tests/room/mount.test.mjs --camera` to project the six starts on desktop and phone and check selection, the live finder and the fixed view during playback. Run `node tests/table/camera.test.mjs` for clearance, transmission, timing and preview checks. `node tests/camera.test.mjs` covers the original shots and automation.
