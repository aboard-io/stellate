# Synths in the room

Every rack and every drum machine of the app can stand in the room as itself: its case, its panel, its knobs, its keys, and a loudspeaker with a
place. There is one thing, `synth`, for all of them. Nothing about it is made for one synth by hand, so a synth that is new in the racks is in the room the same day.

![Taproot in the room](room/synth-taproot.webp)

## In the song

- The track keeps its rack. `track.stands` is the slot of the synth it stands at; the thing has `box`, the size of its case in cm, and `horn`, where its loudspeaker is: `[x, y, turn]` from its middle.
- `stand.put { t, kind: 'synth' }` puts a track's instrument in the room. `stand.by`, `stand.leave` and `stand.speaker { slot, x, y, turn }` do the rest. Each is one step of undo.
- `box` is worked out from the rack's own data (`caseOf`, ui/os/app/stand.js), so a song made by a script without a page says the same.
- A knob in the room is the rack's own knob: `track.knobs`, as on its page.

## The sound

The track's voices are made before the room, as they always were (`Process.cpp`). `src/stellate88/table/Synth.h` is only the loudspeaker: it plays the track's
strip into the room from its place, and the microphones and the other instruments hear it. It is not delayed. It costs about half of one per cent of a core more than the same rack on an ordinary track (`tests/table/synth.test.mjs`).

## The picture

1. `ui/room/synth-panel.js` draws the rack's page once, where nobody sees it, and **measures** it: each knob, slider, switch, button, key, jack, lamp and cord, with its colour, its model and what it sets.
2. It **photographs** the page twice, from the same HTML and CSS: small with everything on it, and large and bare.
3. `ui/room/synth.js` builds the case from `box`, lays a picture on the panel, and puts **bodies** on it: the ten knobs (the same profiles as `tools/blender/parts.py`), caps, levers, jacks, lamps, keys, cords.

| | What is drawn |
| --- | --- |
| Far | The case, the small picture, the keys, the loudspeaker |
| Near (the three largest on the screen) | The large bare picture, and a body for every part. All knobs of one shape are one draw call |

One panel is done at a time and a frame is let through between the steps. Two tracks with the same rack share a picture. The keys of an instrument with a keyboard lie before
its panel, which slopes; without one it is a desk's wedge; a cabinet stands up.

A material of its own, `PRINT` (100), is the picture on a solid thing: `room.picture(canvas)` in `ui/tape-room.js`.

## Every one of them

![Six racks in the room](room/synths-all.webp)

`node tests/browser/run.mjs room-synths` goes through every rack of `ui/spl/racks.json` and every drum machine (490 in all, about 40 s), measures each, and says what cannot be shown and why. All 490 stand in the room.
51 of them stand there **flat**, a picture with no solid knob, since their own page is a drawing: the sextant's 32, the pages of the Synth Book, the drone lab, the fourth hand, the west distributor and the STELLATE 85.
The case is an estimate from the rack's data and agrees with its page to 15 %; what a cabinet does not fill is closed with a plain plate.

## Alive

![Taproot as it plays](room/synths-alive.webp)

`ui/room/synth-live.js` keeps one synth alive, the nearest. Its own page runs where nobody sees it, with its own displays and lamps. A display that has drawn is copied onto its glass; a lamp in the
room is as bright as the lamp there. So the room knows of no display by name, and a new one is alive as soon as its page is. The others show their pictures, their knobs and their keys.

`ui/room/synth-hand.js` is the hand. A knob, a slider or a lever is `track.knob`, one step of undo to a gesture; two taps put it back to where it began. A key sounds while it is held, and is down whoever plays it.
Everything else (a button, a step, a program, a drawing) is a press at the same place of the live page. `node tests/browser/run.mjs room-synth-hand` tries each of them.

## A rod turns a knob

![A cam's rod turns the cutoff](room/synths-rod.webp)

Where the rod of a cam (`table/cam`) ends at a synth it turns one of its knobs: the cutoff, if the rack has one, or the one that is chosen at the thing (`stand.knob { slot, key }`). Without one it moves how loud the loudspeaker is.
A belt, a crank or a spring drives the cam, as it does any wheel; a synth has no wheel of its own for a belt.

`ui/os/core/hosts.js` writes the rack's patch at 25 places along the knob's way and tells the engine only what differs (`turn`). The engine goes between them before each block (`Engine::turnKnobs`, `graph::Use::turn`), so it is any knob of any rack.
The song is not changed. The rod is heard one block later than it moves. A knob that makes another patch of the rack, and not only other numbers, is not turned, and a drum machine has no knob for a rod: there it moves the loudness.
The first time takes 40 ms for a synth in one piece and 0.5 to 0.7 s for a full cabinet; after that 10 to 100 ms at each change of the rack. `tests/table/synth-rod.test.mjs`.

## It hears the room

A synth with an input for a sound of its own (EXT IN or IN: Walnut, Snapper, Basement, Cricket, Tandem, Brigade, Spindrift) can hear the room in it: `stand.hear { slot, on }`, or "Let it hear the room" where it is chosen.
What goes in is the room's track, that is what the microphones hear, one block late. The song keeps one word at the thing (`hears`); the cord is put in as the patch is written for the engine (`eared` in `ui/os/core/hosts.js`), as a TRACK IN would have it, and is not drawn.
An input knob that is shut is opened half, in the same step. Its own loudspeaker is in the room too, so it can howl: `tests/table/synth-ear.test.mjs` plays one with every level up for 8 seconds, and the sound stays bounded.
A rack that has a cord in that input, or a TRACK IN, keeps what it has. Two instruments in one rack: neither hears.

## What it costs to draw

One frame in ms, at one pixel to a pixel. There is no graphics card in the machine this was measured on: the processor draws. So only the proportions say something.

| | No synth | One | Six | Twenty | One of them near |
| --- | --- | --- | --- | --- | --- |
| 390 px | 140 | 128 | 109 | 114 | 274 to 340 |
| 1440 px | 494 | 548 | 408 | 419 | 996 to 1384 |

The page's own work is 0.8 to 1.8 ms of each frame, with any number. A near one costs twice to three times a far one, since it fills the picture; a piano as near took 2059. A large picture that nobody has looked at for eight seconds is dropped.

## What is not there

- A drawing that is not a canvas (an SVG on a page) stands still in the room.
- The pins of a matrix and the cords of a cabinet are changed on the rack's own page, not in the room.
