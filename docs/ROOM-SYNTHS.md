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
