# Displays

Choose a display that shows a property the player can hear. The table below lists the drawing primitives each display accepts and the signals it suits. The display API is `S88Display` in `ui/kit/display.js`, styled by `display.css`. Four additional kinds live in `display-boards.js`. `tools/blender/display.py` renders the housings, glass and panel surfaces.

Examples in `docs/synths/displays/` cover CHANDELIER, SNAPPER, TAPROOT, MAYFLY, BASEMENT, CRICKET, TANDEM, TRIPHAMMER, TURNSTILE, PROMENADE, VESPERS, BELLWETHER, ROUNDELAY, BRIGADE, SPINDRIFT, SEXTANT, SIDEBOARD, JACQUARD, LOOKING GLASS, CASCADE, TELLTALE, FEVER and MILK CRATE, plus the FROGS, TIDE, PURL and PROOF sequencers.

## The seventeen kinds

| Kind | What it is like | What it is given | Good for |
| --- | --- | --- | --- |
| `raster` | A green tube written in lines: lines seen, a slow decay, a slight curve, block letters | `line`, `cut`, `point`, `word` | Spectra and waves as ribbons one behind another; read-outs |
| `vector` | An amber beam on black glass: bright where it is slow and at corners, with an afterglow | `line`, `word` | Figures: phases, orbits, one thing against another |
| `leds` | A field of round dies, red and green (both make amber), in 9 levels. Dark dies are seen | a level for each die and colour | Fields, interference, rows of steps |
| `grid` | Blue-green and orange phosphor behind a fine mesh, dots and fixed shapes | a level for each dot and each shape | Drums, meters, names that light |
| `bulbs` | Small filament lamps, quick to warm and slower to cool | a level for each lamp | Steps, gates, what is on |
| `flips` | A black board of painted discs that a magnet turns over, each in its own time, a tenth of a second or so. It gives no light of its own | which discs show their paint; a paint for each row | Spectra and steps that jump: what changed is seen to change |
| `sheet` | A sheet that glows evenly behind dark liquid crystal: square cells, a little shade on the sheet, slow to clear | a raster's pen, and `pen.glow`, how bright the sheet is | Waves in time beside words and numbers |
| `neon` | Glass tubes of gas that glow from the foot up, on a black board | for each tube how far up, and how bright | A few levels, large |
| `pipes` | Rods of clear acrylic on black, with light let in at one end | `pen.rod(x, y, x, y, wide, level, colour)`; both ends the same is the end of a fibre | Directions, lengths, things laid end to end |
| `mask` | A colour tube: three guns behind a mask of holes, so each dot is a red, a green and a blue one, which part a little at the corners | a vector's pen, and `pen.ink`, the colour of what is drawn next | Closed waves and lines in a few colours |
| `plasma` | Gas between crossed wires, orange, in square cells. A cell glows or it does not: a half light is a pattern of cells | a raster's pen, and `pen.area`, what is lit under a line | Plots, bars, outlines, block letters |
| `haze` | Laser beams in smoke, seen only where there is smoke, out of small nozzles | `pen.beam(x, y, x, y, level, colour)`; `pen.air`, the smoke; `pen.mote`, dust | Partials, levels as lengths |
| `plates` | Sheets of clear acrylic on edge in a rail, lit from the foot, each cut at a height | `pen.plate(x, foot, wide, tall, up, level, colour)` | Stages in a row, a period handed along |
| `panes` | Pieces of cast coloured glass in a black frame, a lamp behind each. Unlit, their colours are still seen | their middles and colours; a level for each lamp | How much of each of many, a map |
| `card` | Dark pressed card with holes cut in it, and a strip of light that moves along behind | how far each hole is open; which column the light is under | A pattern of steps |
| `bars` | Columns of lit segments on a polished black floor, which shows them again | `pen.bar(x, wide, tall, level, colour)`; `pen.mark`, a flat piece of light; `pen.pane`, a sheet of half-silvered glass | Spectra, and their reflections |
| `wires` | Resistance wire between china beads on slate, from grey through red to white as it is hotter | `pen.wire([x, y, …], [heat, …], wide)`; `pen.bead(x, y, size)` | A thing that falls or dies away, with where it has come to |

Register a display with `D.add(kind, made, flat)`. A tube retains the last drawing and lets it fade. Set its color with `tint` and `hot`. BASEMENT uses white and TANDEM uses yellow-green. Other displays hold their most recent levels.

## How a panel uses one

In `ui/kit/scene.js`, provide `light` as `{ html, tick }`. Place the canvas, reflection and housing below the drawing so the top layer needs only the interactive handles.

```js
const D = S88Display, at = [20, 52, 824, 278];
html: D.screen(at, ' data-tube') + D.shine(at) + D.house('tube', at)      // canvas, room in the glass, housing
const lit = D.view(canvas, 'raster', { w: 824, h: 278, dot: 1.7 });       // for cells: cols, rows, segments
lit.tick(key, moving, (pen, secs) => { pen.line([x, y, x, y], level); });  // each frame of the page's
```

- `key` is all that the picture depends on besides time. While it is the same, nothing moves and nothing fades, nothing is drawn.
- When the sound stops it is drawn once more as it is then, and on until the glow has gone.
- `view` draws at most 30 times a second, about 20 on a phone unless a hand is moving it, twice a second for a person who wants less motion, and
  not at all out of sight. A panel that is not seen gives its context back after 1.5 seconds.
- `pen.keep(name, key, draw)` draws what stands still once, and copies it until `key` is another, with what it cuts away: scales, words, a voice at rest.
- Without WebGL 2, or where a shader cannot be made, the same calls are drawn on a plain canvas, without the glow.
- A face that is one picture (`ui/kit/classics/pictured.js`) says `glass: { kind, wide, small }`, and its `draw` gets the display's pen. Its handles are then rings too.
- A drum machine (`ui/kit/drum-bench.js`) says `picture.light = { kind, house, o, put, over }`, or `light` alone when its card is the display.
- Handles are `D.ring(way, r)` and `D.tab(text)` in a drawing, and `D.hand(g, x, y, way, lit)` on a canvas. One rule: blue on the glass is
  what a hand can move, and nothing else there is blue. At rest it is a thin open ring; it is full light under the finger, the pointer or the
  keyboard's focus. It never lies on what it explains: it has a dark place of its own, beside it or under it. Its target is 44 px on a phone,
  all of it on the glass, and apart from the next at every setting. It stands at the setting; what the sound does is shown by the light.
- How large such a place is, how far it stays from the edge and from the next, and which handle a finger is on is asked of one file,
  `ui/kit/reach.js`, by drawings and canvases alike. `node tests/browser/displays.mjs` measures it with everything at its least, at its most and in ten
  draws, and tries each display with a pull, with silence, with less motion, with no WebGL and with a shader that fails.
- One hand plays while the other turns: a finger on a key takes nothing back, and is no pinch with another (`ui/kit/hold.js`).
- A slider on the panel's metal is a cap like the panel's others, not blue.
- On a phone the glass is no more than about 45% of the height above the keys, so that the first controls are in view.
- `made: true` in a panel's definition gives it the rendered edges and keys. Its surfaces are `paint`, `wrinkle`, `moulded`, `satin`, `walnut` and
  `hammered` (`ui/kit/parts.js`). `D.slot`, `D.slide` and `D.cap` are a fader and a key on it, in a drawing.

## What the light means

- **CHANDELIER, vector.** Each voice draws a figure of its three oscillators, pushed along three directions after its own ladder: it is sharp
  when the filter is open and round when it is shut, as bright as the voice is loud, and it turns as the three beat. SYNC holds the second to the
  first, SLOW makes the third a push, and with KEYS off the third keeps its own pitch. Press a voice, and the four lines under them are its own: how
  far each oscillator is out, and its filter.
- **SNAPPER, raster.** The nearest ribbon is what the two filters let through now; each ribbon behind it is a moment earlier. While a note sounds, what stands in
  it are the partials the two oscillators play, by their waves, octaves and levels, with the noise and the ring. The handles and the read-outs are the
  settings. A green mark on the scale is where the envelope and the LFO have each filter at the moment. The partials go
  with the pitch wheel, the LFO and envelope 1, which is worked out from when the key went down.
- **TAPROOT, LEDs and bulbs.** Each oscillator is a source of rings, red for the first and green for the second, amber where they cross, and closer
  the higher it is, by its tuning and its row of steps, not by the key: the dies are too few to show that. A tone divided by N makes every Nth ring brighter, by its level. The small field shows which beats each divider lets through, and a bulb burns
  over the step that is heard.
- **TELLTALE, flips.** The blue tabs are the tune as it is written, and the discs are what is heard: a stroke at each note's height, thicker for an
  accent, whole as far as the next where it is tied, in parts where it is said again. The red line over them is how far this telling has come. Along the foot a disc turns
  for every telling.
- **FEVER, wires.** One wire a voice, from low sound at the left to high at the right. Where the voice has more sound the wire is hotter and stands further out: it is what the
  engine measured, 24 bands a voice. The tabs are the two cutoffs, and a thread from each goes to where it is now. The coil is TEMPERATURE.
- **MILK CRATE, plasma.** At the top the recording in hand, in dots where it is left out. Under it the ten seconds, each recording as long as it is, and dark where there is room.
- **MAYFLY, phosphor grid.** A drum is rings, as wide as it is long and as close as it is high, and a front runs out when it is struck. Over them run the
  six square waves of the metal voice that is heard, a hat or the cymbal, each with its own period.
- **BASEMENT, raster, white.** A line each for the noise, the saw, the pulse and the sub, over the same four turns, as high as its level: the sub turns twice in them, or
  once. The fifth line is what comes out: the four added up and put through four stages where the filter is now, with the moments before behind it.
- **CRICKET, LEDs.** Two counters, red and green. Each row is half as fast as the one over it, and the one an oscillator listens to is bright. Under them is its
  wave: the four rows over its own added up are a saw of sixteen steps. A second counter out of tune drifts past the first. A flat battery dims it all.
- **TANDEM, vector.** The first oscillator moves the beam across and the second up and down, through the filter as it is now. In a whole ratio, or in SYNC, the figure
  stands still; out of tune it turns at the beat. Beside it is what the filter lets through, bright as it is now and faint as it is set.
- **TRIPHAMMER, LEDs and bulbs.** Each step is a mark as high as its pitch and as bright as its force. The one that is struck throws out a front as it dies away, and the green
  over it is how far the pitch envelope still bends it. A bulb burns over the step
  that has come round, though it is left out; the faders are the force.

- **TURNSTILE, flip discs.** Across the board goes frequency, a column to a semitone at a desk. Each oscillator has a band and a paint of its own: its partials, by its wave, its octave and the key
  it has now, as high as they come out, 7 dB to a disc. The white line under them is the one filter as the engine says it is, 6 dB to a disc, so all four are cut at one edge, which moves with the
  envelope. A new key turns over only the bands that got it. At rest it is what the settings make of middle C. Noise is not shown.
- **PROMENADE, a glowing sheet.** Across goes time, in milliseconds. The first line is the voice's wave; each line under it is a copy of it, which begins as late as the engine says it is late now. The
  numbers are that delay, and how many cents sharp or flat the copy is heard while it changes. Beside them is where each stands from left to right.
- **VESPERS, tubes of gas.** Ten bands, low on the left. How far up a tube glows is how far that band is open, as the engine says; how bright, how loud it all is. Where nothing goes through the bands
  they glow less.
- **BELLWETHER, acrylic rods.** Two rods end to end are what pushes the wave's phase now, the warm one the digital operator and the red one the analogue one, as the engine says. How far their end is from the middle is
  how bright the note is, and the small lights are the way that end goes. The ring is one period of the wave that sounds, a blade as long as it is high there. The row under it is the mix of the two kinds of FM.
- **ROUNDELAY, a colour tube.** Red, gold and green are the three voices. Each is its own wave bent round into a ring, three times, one inside the other, as large as it is loud. The line from one to the next
  is pulled out of straight by what the one does to the other. The four handles along it are how much it bends, folds, rings and gates. The ring in the middle is how far the round is turned up.
- **BRIGADE, edge-lit plates.** The teal row is the note's last period as it stands in the delay line, handed along slowly enough to see. The coral row is the second line's. The numbers are the stages and
  the clock. The lights under the coral row are how many periods late it is.
- **SPINDRIFT, laser beams in smoke.** A beam for each partial the combs can ring, stiffness included, low at the foot: green from the left is the first comb, red from the right the second. A beam reaches as far as its partial
  is loud, in decibels, and is yellow where the two meet. The smoke is the breath.
- **SEXTANT, three panes of gas.** An operator is as large as its level, and its rim is its wave. What is heard stands on the line and has a whole rim; what only bends has a dotted one. The filling is how loud it is now. The bars are the
  partials, solid on the key's harmonics and two thin lines between them. The curve is the envelope, with a line where the note has come to.
- **SIDEBOARD, cast glass.** Twenty pieces, one a rhythm. A piece is as bright as its rhythm is in the mix, and beats on that rhythm's own hits. For a beat that is none of them, each piece shows how much of it the two have alike.
  The blue ring is the puck; the circle in the corner is where it lies when it is on none.
- **JACQUARD, a card before a lamp.** A hole is a hit, a wider one is an accent, and a hole partly covered is a hit that is not certain. The light passes behind with the steps, so what it shines through is what sounds.
- **LOOKING GLASS, columns on a black floor.** The white ones are what the recording has, the blue-green ones its reflections past half the clock. Dim behind them is the loudest of all its drums there, so that a low drum is seen to be low. The sheet of glass stands at half the clock. Under the dashed line there is only the noise of the
  steps. It flares when the drum in hand is struck.
- **CASCADE, hot wire.** From left to right is time and up is pitch: the upper bead is where a drum starts, the lower one where it comes to rest, and the length is DECAY. The coil round it is SNAP, wound closer as TONE goes up. The heat runs
- **FEVER, hot wire.** Twelve wires, one to a voice, and nothing about time: from left to right is pitch, 20 Hz to 20 kHz. Where the voice has sound its wire is hotter and stands further out, by what the engine measured in 24 bands. TEMPERATURE warms them all at rest. The two blue tabs are the filters; the coil at the side is TEMPERATURE; the sixteen short wires at the foot are the steps of the arpeggio, as high as they are hard and as long as they last.
  down the wire as the drum does, and the wire cools behind it. The beads' two handles are those of the drum in hand.
- **FROGS, a field of LEDs.** The ring round each fills from one call to its next, in amber, and is full when it is about to call. A call goes out over the field in green, as far and as bright as the others hear it.
  The faint lines are who hears whom. Red is where it has been quietened, and its edge draws in as they begin again.
- **TIDE, a phosphor grid.** The bright line is the water's edge at each place along the shore, the level line where the water stands without a wave, and the dots how far the next wave will run. A rock grows orange as
  the water comes to it, and throws out sparks when it is struck. One that is struck no more in these bars is blue-green. Under the notes on the strip is the height of the tide.
- **PURL, acrylic rods.** A stitch gets its note from the row over it, down a rod: straight, the same note; with a bar across, turned over; from two, both; crossed, they change places; from the side, the note
  before lasts; a point, a new note. The rod that sounds is white, those that have been carry light, and the next is brighter than the rest to come. The colours are the yarns.
- **PROOF, raster.** A line of notes a bar. The one that sounds has a lit ground; the next is brighter than the others, and a light runs down to it from the line that it follows from.

CHANDELIER's and TANDEM's figures, TURNSTILE's partials, PROMENADE's wave, BASEMENT's lines, CRICKET's rows and TAPROOT's rings are worked out from the settings, the notes and the loudness the engine reports, not from the
sound itself: a figure turns at the beat's rate but never faster than six turns in five seconds, and the rings run far slower than sound. SNAPPER's edges
are the unit's own.

## Surfaces and housings

```sh
SPP=160 zsh tools/blender/display.sh build/blender            # all of them, and packs them into ui/kit/parts
SPP=160 zsh tools/blender/display.sh build/blender cap walnut # some
```

Each housing is one square picture cut in nine, so a desk and a phone share it. The edges of plates and the relief of keys are white
and black with alpha and lie over any colour. All have one light, over the left shoulder.

## What it costs

Milliseconds of the page's own thread in each second, with the rack open and notes sounding, on one Mac in ordinary use. The phone is that Mac's
processor made four times slower. A second is 1000. "Before" is the first version of the same four, measured in turn with this one. The page
spends about 30 of these without any display (MAYFLY, with the song running: 100 at a desk and 75 on a phone). The graphics processor's own time is not
measured, and the same reading differs by a tenth or two from one run to the next.

| | Desk, before | Desk, now | Phone, before | Phone, now |
| --- | --- | --- | --- | --- |
| CHANDELIER, 4 voices | 48 | 36 | 105 | 65 |
| SNAPPER | 51 | 45 | 105 | 59 |
| TAPROOT, three displays | 52 | 55 | 116 | 73 |
| MAYFLY, a beat playing | 103 | 107 | 109 | 96 |

Measured later in the same way, at a desk and on a phone: TURNSTILE 45 and 62, PROMENADE 41 and 79, VESPERS 41 and 89, BELLWETHER 38 and 64, ROUNDELAY 45 and 54,
BRIGADE 37 and 32, SPINDRIFT 73 and 39, SEXTANT 45 and 50. SEXTANT has three displays. On a phone, while it sounds, it draws them in turn and only
those in view: the operators 11 times a second, the envelope 6 or 7, the partials 4. Drawn all at once they took 122. With a beat playing: SIDEBOARD 114 and 54, JACQUARD 132 and 77, LOOKING GLASS 89 and 58, CASCADE 98 and 72; the same pages with
their displays taken away took 93 and 39, 100 and 81, 94 and 42, and 74 and 39.

A display draws 23 to 25 frames a second while it moves, 17 to 20 on a phone, and none at rest. The pictures are 214 KB in all, each loaded when a panel first
needs it; `display.js` and `display-boards.js` are 91 KB, 29 KB packed.

The four sequencers with their strip of notes, a desk and a phone four times slower, playing: FROGS 97 and 69 ms a second, TIDE 102 and 48, PURL 91 and 33, PROOF 98 and 47; at rest nothing is drawn. JACQUARD's card on a phone shows six drums and
the accents, the row of drums that is in hand; the drums' own keys show what is on the others.
