# Displays

A synth's picture is light on display hardware: abstract, true to what sounds, in a housing that is a render. The kit is
`ui/kit/display.js` (`S88Display`) with `display.css`; the housings, the glass and the panels' surfaces come from
`tools/blender/display.py`. CHANDELIER, SNAPPER, TAPROOT and MAYFLY have one. Pictures: `docs/synths/displays/`.

## The five kinds

| Kind | What it is like | What it is given | Good for |
| --- | --- | --- | --- |
| `raster` | A green tube written in lines: lines seen, a slow decay, a slight curve, block letters | `line`, `cut`, `point`, `word` | Spectra and waves as ribbons one behind another; read-outs |
| `vector` | An amber beam on black glass: bright where it is slow and at corners, with an afterglow | `line`, `word` | Figures: phases, orbits, one thing against another |
| `leds` | A field of round dies, red and green (both make amber), in 9 levels. Dark dies are seen | a level for each die and colour | Fields, interference, rows of steps |
| `grid` | Blue-green and orange phosphor behind a fine mesh, dots and fixed shapes | a level for each dot and each shape | Drums, meters, names that light |
| `bulbs` | Small filament lamps, quick to warm and slower to cool | a level for each lamp | Steps, gates, what is on |

The kit knows nothing of a synth. Tubes keep what was drawn and let it fade; the others show the levels they were last given.

## How a panel uses one

In a scene (`ui/kit/scene.js`) `light` is `{ html, tick }`: the canvas, the reflection and the housing go under the drawing, and the drawing is
only the handles.

```js
const D = S88Display, at = [20, 52, 824, 278];
html: D.screen(at, ' data-tube') + D.shine(at) + D.house('tube', at)      // canvas, room in the glass, housing
const lit = D.view(canvas, 'raster', { w: 824, h: 278, dot: 1.7 });       // for cells: cols, rows, segments
lit.tick(key, moving, (pen, secs) => { pen.line([x, y, x, y], level); });  // each frame of the page's
```

- `key` is all that the picture depends on besides time. While it is the same, nothing moves and nothing fades, nothing is drawn.
- `view` draws at most 30 times a second, twice a second for a person who wants less motion, and not at all out of sight. A panel that is
  not seen gives its context back after 1.5 seconds.
- Without WebGL 2 the same calls are drawn on a plain canvas, without the glow.
- A drum machine (`ui/kit/drum-bench.js`) says `picture.light = { kind, house, o, put }`.
- Handles are `D.ring(way, r)` in a drawing and `D.hand(g, x, y, way)` on a canvas: blue light on the glass, the only blue there. They
  stand still or move only by hand; what the sound does is shown by the light.
- `made: true` in a panel's definition gives it the rendered edges and keys. Its surfaces are `paint`, `wrinkle`, `moulded`, `satin` and
  `walnut` (`ui/kit/parts.js`).

## What the light means

- **CHANDELIER, vector.** Each voice draws a figure of its three oscillators, pushed along three directions after its own ladder: it is sharp
  when the filter is open and round when it is shut, as bright as the voice is loud, and it turns as the three beat.
- **SNAPPER, raster.** The nearest ribbon is what the two filters let through now, with the note's own partials standing in it; each ribbon behind it is
  a moment earlier.
- **TAPROOT, LEDs and bulbs.** Each oscillator and each of its divided tones is a source of rings, wider by as much as it is divided, red for the
  first and green for the second; the small field shows which beats each divider lets through, and a bulb burns over the step that is heard.
- **MAYFLY, phosphor grid.** A drum is rings, as wide as it is long and as close as it is high, and a front runs out when it is struck; over them run the
  six square waves of the metal, each with its own period.

CHANDELIER's figures and TAPROOT's rings are worked out from the settings, the notes and the loudness the engine reports, not from the
sound itself: a figure turns at the beat's rate but never faster than four turns in five seconds, and the rings run far slower than sound. SNAPPER's edges
are the unit's own.

## Surfaces and housings

```sh
SPP=160 zsh tools/blender/display.sh build/blender            # all of them, and packs them into ui/kit/parts
SPP=160 zsh tools/blender/display.sh build/blender cap walnut # some
```

Each housing is one square picture cut in nine, so a desk and a phone share it. The edges of plates and the relief of keys are white
and black with alpha and lie over any colour. All have one light, over the left shoulder.

## What it costs

Milliseconds of the page's own thread in each second, with the rack open and notes sounding, on one Mac. The phone is that Mac's processor made four times slower.
A second is 1000. The graphics processor's own time is not measured.

| | Desk, now | Desk, the old picture | Phone, now | Phone, the old picture |
| --- | --- | --- | --- | --- |
| CHANDELIER, 4 voices | 43 | 26 | 106 | 22 |
| SNAPPER | 45 | 35 | 96 | 60 |
| TAPROOT, three displays | 47 | 69 | 105 | 140 |
| MAYFLY, a beat playing | 104 | 108 | 107 | 114 |

A display draws 23 to 25 frames a second while it moves, and none at rest. The pictures are 158 KB in all, each loaded when a panel first
needs it; `display.js` is 35 KB, 13 KB packed.

## The other sixteen

| Synth | Kind | What it would show |
| --- | --- | --- |
| TURNSTILE | `vector` | Four beams at the pitch of their keys, bent through one opening as wide as the filter is |
| PROMENADE | `vector` | One wave and its late copies, each as far behind as it is late, crossing as the chorus sweeps |
| VESPERS | `grid` | Ten columns, a band each: the outline is how far it is let out, the light how loud it is |
| BASEMENT | `raster` | The wave of each source on its own line, the sub's an octave longer, and their sum under them |
| CRICKET | `leds` | Five rows that count, each half as fast as the one over it; the battery dims the whole field |
| TANDEM | `vector` | One oscillator against the other: a figure that stands still when they are in sync; the filter's edge as a line across it |
| TRIPHAMMER | `bulbs`, `leds` | Eight lamps for the eight steps, and a field that is struck and dies away as the sound does |
| BELLWETHER | `vector` | The phase itself: two arrows end to end, and the path their end draws |
| ROUNDELAY | `vector` | Three closed waves, and between them beams that shake with what one voice does to the next |
| BRIGADE | `leds` | A row for each moment and a die for each bucket: the last period handed along |
| SPINDRIFT | `grid` | Two combs of partials facing each other, each tooth as long as it is loud |
| SEXTANT | `raster` | Its operators as rows of plotted waves, and the matrix between them in block letters |
| SIDEBOARD | `bulbs` | Twenty lamps, one for each rhythm, as bright as each is mixed in, with the handle among them |
| JACQUARD | `leds` | The card itself, a die for each hole, and the light of the step passing under it |
| LOOKING GLASS | `raster` | The drum's spectrum and its reflection on either side of half the clock |
| CASCADE | `vector` | Eight falling curves of pitch over time, drawn again at each stroke |
