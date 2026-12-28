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

`S88SynthLook.make(rack, patch)` (`ui/room/synth-look*.js`) makes the whole body from the rack's own data: case, plates, lettering, knobs, sliders, switches, jacks, cords, lamps, screens and keys.
It is solid from the first frame, and no page is photographed for it. `ui/room/synth.js` stands it in the room: it fits it to `box`, says what each knob is set to, which keys are down and how bright each lamp is, and sets the loudspeaker beside it.

- It is life-size: Taproot is 119 cm wide, 74 deep and 38 high. `caseOf` in `ui/os/app/stand.js` keeps the size of each instrument in one piece in a table, so that a script without a page gives the same. `tests/table/synth-size.test.mjs` compares it with the bodies of all racks, and writes it again with `--write`.
- How much is drawn goes by how far each synth is itself, and only the one in front has everything. Knobs of one shape are one draw call.
- What a page has and its data has not (the caps and buttons that a drawing puts on its panel) becomes a small body where the page has it, once the synth is near (`moreOf`).

## Every one of them

![Six racks in the room](room/synths-all.webp)

`node tests/browser/run.mjs room-synths` goes through every rack of `ui/spl/racks.json` and every drum machine (490 in all, about 45 s) and compares each body with its own page. All 490 stand in the room, and no knob of a page is without a body.
In an instrument in one piece every knob is within 6 px of where its page has it. In 36 racks of modules some are further off: eight cabinets, eleven of the hundred, seven with a matrix, ten of the west. There a display or a small button may be a little beside its place; the knobs themselves are right, since the hand asks the body.

## Alive

![Turnstile with three keys down](room/synths-alive.webp)

`ui/room/synth-live.js` keeps one synth alive, the nearest. Its own page runs where nobody sees it, with its own displays and lamps. A display that has drawn is copied onto its glass; a lamp in the
room is as bright as the lamp there. So the room knows of no display by name, and a new one is alive as soon as its page is. The others keep the last picture of their displays, or what their body draws there, and have their knobs and their keys. Where the page is on the body is worked out from the knobs that both have.

`ui/room/synth-hand.js` is the hand. A knob, a slider or a lever is `track.knob`, one step of undo to a gesture; two taps put it back to where it began. A key sounds while it is held, and is down whoever plays it.
Everything else (a button, a step, a program, a drawing) is a press at the same place of the live page. `node tests/browser/run.mjs room-synth-hand` tries each of them.

Its page stops 1.5 seconds after the synth is no longer in front, or the picture is hidden. Who has no hand in the picture opens the instrument's own page with "Open its panel", and moves the loudspeaker by numbers in the list.

## A rod turns a knob

![A cam's rod turns the cutoff](room/synths-rod.webp)

Where the rod of a cam (`table/cam`) ends at a synth it turns one of its knobs: the cutoff, if the rack has one, or the one that is chosen at the thing (`stand.knob { slot, key }`). Without one it moves how loud the loudspeaker is.
A belt, a crank or a spring drives the cam, as it does any wheel; a synth has no wheel of its own for a belt.

`ui/os/core/hosts.js` writes the rack's patch at 25 places along the knob's way and tells the engine only what differs (`turn`). The engine goes between them before each block (`Engine::turnKnobs`, `graph::Use::turn`), so it is any knob of any rack.
The song is not changed. When the song stops the cam lies where it is, so the rod stays out and the knob with it; from the start again both begin as in a fresh engine. The rod is heard one block later than it moves. A knob that makes another patch of the rack, and not only other numbers, is not turned, and a drum machine has no knob for a rod: there it moves the loudness.
The first time takes 40 ms for a synth in one piece and 0.5 to 0.7 s for a full cabinet; after that 10 to 100 ms at each change of the rack. `tests/table/synth-rod.test.mjs`.

## It hears the room

A synth with an input for a sound of its own (EXT IN or IN: Walnut, Snapper, Basement, Cricket, Tandem, Brigade, Spindrift) can hear the room in it: `stand.hear { slot, on }`, or "Let it hear the room" where it is chosen.
What goes in is the room's track, that is what the microphones hear, one block late. The song keeps one word at the thing (`hears`); the cord is put in as the patch is written for the engine (`eared` in `ui/os/core/hosts.js`), as a TRACK IN would have it, and is not drawn.
An input knob that is shut is opened half, in the same step. Its own loudspeaker is in the room too, so it can howl: `tests/table/synth-ear.test.mjs` plays one with every level up for 8 seconds, and the sound stays bounded.
A rack that has a cord in that input, or a TRACK IN, keeps what it has. Two instruments in one rack: neither hears.

## What it costs to draw

One frame in ms, at one pixel to a pixel. There is no graphics card in the machine this was measured on: the processor draws. So only the proportions say something.

| | No synth | One | Six | Twenty |
| --- | --- | --- | --- | --- |
| 390 px, all in view | 155 | 164 | 147 | 252 |
| 390 px, one of them near | | 589 | 728 | 711 |
| 1440 px, all in view | 547 | 605 | 479 | 800 |
| 1440 px, one of them near | | 1567 | 1759 | 2184 |

The page's own work is 2 to 4 ms of a frame with six, and 7 to 8 with twenty. (A table that stood here before said that twenty cost no more than one. It was wrong: the script that measured had put only one or two of them in the room.)

## What is not there

- On a phone the whole synth is in the picture, and its legends can be read only after coming closer.
- Orrery's envelopes, LFOs and ramps lie on leaves that are turned on its page. Its body has the first leaf of them; the others are on its own page.
- A drawing that is not a canvas (an SVG on a page) stands still in the room.
- The pins of a matrix and the cords of a cabinet are changed on the rack's own page, not in the room.
