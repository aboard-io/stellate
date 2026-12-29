# Holders in the Room

![Projected outlines of the nine seated tracks](holders.png)

The orange instruments are in the front row. The blue instruments are in the
back row. At 23° down and 8.5 m from the centre, all nine projected shapes
retained 100.0% of their area to one decimal place. The check uses the Room
seat planner and the triangles drawn at medium detail. It cannot show the
effect of the lamps on the finish, shadows, or visibility from other angles.

Rebuild the drawing with `S88_ENGINE_DIR=build/next node tools/holder-proof.mjs`.
The tool writes `build/holders.svg` and prints each visible fraction. To update
the image here, run `rsvg-convert -o docs/holders.png build/holders.svg`.

## Declaring how an instrument is held

The part or compiler asks the workshop for a support. Room uses the
same shape and mass data that the compiler supplies for collisions.
The stock fit and the player stay in local coordinates. For example,
the harmonium rests on a tray with the keys 75 cm above the floor.

```js
shop.hold('stand', {
  grip: [0, p.manual.y, 0], height: .75,
  width: .21, span: .42
});
```

Use metres, with x along the instrument, y up and z toward the player.
The contact record in [the workshop](../tools/instruments/core.mjs)
has the following optional fields.

* `grip` is the player's reference point and `height` is its target
  above the floor. Without a grip, the height sets the support point.
* `seat` locates the support. It defaults to the underside of the
  first solid. Supply `candidates` for several possible contact
  points. The holder favours a low point close to the centre of mass.
* `width` sets pad depth and `span` sets tray width. `footprint` is
  the radius to the three legs of a shell. A `radius` at the seat
  specifies a collar. An `offset` puts its post behind the instrument.
* `outline` is a series of [x, half-width] pairs for a tapered
  soundboard. Otherwise the solids give the profile. Call `weigh`
  before closing each member so the mass is attributed to that member.
* `roll` takes 0 or 90 degrees about x. `tip` is the subsequent angle
  about z in degrees. The holder rotates the grips, air path, outlets,
  meshes and solids together. `strike` offsets a brick's target
  vertically from the seat.

`shop.hold` returns true when Room will add the support. Skip a bench
or jig in that case. The completed instrument and the support each
have their own breakable group. For a construction with its own base,
omit the call. Keep its feet at floor level.

After `use` or `fit`, SPL can select a different support. For example,
`holder peg` puts the load on the return bow of the baritone sax.
`holder none` keeps the bench construction and `holder auto` restores
the part's choice. Choose a type that fits the provided contact.

| SPL choice | Contact |
|---|---|
| `strap`, `peg` | Upper stack or underside of the return bend |
| `reed`, `flute`, `across`, `brass` | Sloping bore, level bore, diagonal bassoon or mouth-height brass |
| `shoulder`, `lap` | Horizontal soundboard or rotated soundboard on a cradle |
| `knee`, `knees`, `cradle` | Single-knee rest, upright viol or padded support with an explicit pose |
| `legs`, `cymbal`, `stand` | Three shell legs, central spindle or tray |

## Measurements

The middle is halfway between the top and bottom of the resting
instrument mesh, including its player and excluding an added support.
The total includes everything. A dash means the support is integral.
The values describe Room objects. The Room ids `clarinet` and `marimba`
still use their original machines. The separate clarinet fit gets an
angled clamp when assembled for Room. The tapper is a player.

| Instrument | Support | Middle (cm) | Total (kg) | Added support (kg) |
|---|---|---:|---:|---:|
| accordion | Lap cradle | 79.2 | 14.16 | 2.19 |
| agogo | Padded stand | 84.8 | 2.96 | 1.66 |
| alto-sax | Strap-height stand | 115.1 | 4.17 | 2.17 |
| bagpipe-trumpet | Mouth-height yoke | 178.0 | 4.27 | 2.22 |
| baritone-sax | Floor peg | 94.7 | 4.98 | 0.64 |
| bass-clarinet | Floor peg | 93.3 | 3.05 | 0.66 |
| bass-viol | Between knees | 89.9 | 3.56 | 1.48 |
| bassoon | Diagonal clamp | 106.4 | 3.21 | 1.51 |
| bowed-cello | Endpin | 70.1 | 2.60 | — |
| celesta | Own frame | 47.0 | 23.50 | — |
| clarinet | Bell in jar | 44.2 | 9.00 | — |
| clav | Own stand | 38.5 | 33.20 | — |
| closed-hat | Cymbal post | 108.5 | 2.94 | 1.60 |
| concert-vibraphone | Own frame | 49.1 | 52.80 | — |
| contrabassoon | Floor peg | 101.4 | 5.70 | 0.70 |
| cornett | Mouth-height yoke | 139.8 | 2.33 | 2.18 |
| crash | Cymbal post | 108.5 | 3.37 | 1.63 |
| crotales | Twin-post stand | 50.0 | 18.65 | — |
| double-bass | Upright endpin | 100.9 | 10.43 | — |
| english-horn | Angled clamp | 109.3 | 2.37 | 1.57 |
| erhu | Knee rest | 96.5 | 2.29 | 1.49 |
| fiddle | Shoulder yoke | 140.6 | 2.70 | 2.22 |
| floor-tom | Three legs | 52.9 | 4.48 | 0.35 |
| flugelhorn | Mouth-height yoke | 141.3 | 4.01 | 2.14 |
| flute | Level clamp | 145.9 | 2.55 | 2.27 |
| glockenspiel | Padded stand | 91.8 | 17.35 | 4.49 |
| gong-ageng | Hanging frame | 73.1 | 54.15 | — |
| harmonium | Padded stand | 67.9 | 12.39 | 2.73 |
| harpsichord | Own legs | 42.1 | 40.61 | — |
| horn | Mouth-height yoke | 127.5 | 3.65 | 1.92 |
| jazz-kick | Own feet | 22.0 | 5.30 | — |
| jazz-ride | Cymbal post | 108.5 | 4.40 | 1.70 |
| jazz-snare | Three legs | 66.2 | 2.88 | 0.67 |
| kalimba | Padded stand | 84.4 | 2.05 | 1.69 |
| marimba | Own frame | 49.5 | 26.00 | — |
| melodic-tom | Three legs | 61.8 | 2.81 | 0.56 |
| music-box | Padded stand | 87.0 | 2.98 | 1.73 |
| oboe | Angled clamp | 118.3 | 2.00 | 1.64 |
| open-hat | Cymbal post | 108.5 | 2.94 | 1.60 |
| open-piano | Own frame | 342.8 | 48.20 | — |
| overdriven-guitar | Lap cradle | 76.0 | 7.10 | 1.50 |
| paired-disc | Cymbal post | 108.5 | 2.96 | 1.60 |
| pan-pipes | Padded cradle | 134.7 | 2.34 | 2.07 |
| pedal-harp | Harp base | 94.5 | 39.28 | — |
| piccolo | Level clamp | 145.7 | 2.42 | 2.24 |
| pipe-organ | Padded stand | 104.9 | 22.09 | 2.65 |
| plucked-cello | Lap cradle | 74.1 | 6.04 | 1.94 |
| recorder | Angled clamp | 132.3 | 1.94 | 1.85 |
| reed-piano | Own legs | 42.1 | 28.67 | — |
| room-kick | Own feet | 24.5 | 6.47 | — |
| room-snare | Three legs | 65.0 | 3.01 | 0.64 |
| sarangi | Knee rest | 86.2 | 3.65 | 1.59 |
| saron | Trough | 16.6 | 12.33 | — |
| shakuhachi | Angled clamp | 122.4 | 1.97 | 1.72 |
| soprano-sax | Strap-height stand | 110.4 | 2.91 | 1.83 |
| steel-guitar | Lap cradle | 75.3 | 3.67 | 1.97 |
| steel-marimba | Own frame | 47.1 | 91.09 | — |
| steel-pan | Tilted tripod | 48.0 | 8.98 | — |
| tapper | Actuator base | 39.7 | 1.77 | — |
| tenor-sax | Strap-height stand | 108.1 | 5.21 | 2.44 |
| tenor-trombone | Mouth-height yoke | 163.8 | 3.77 | 2.43 |
| tine-piano | Own legs | 44.4 | 54.60 | — |
| tonewheel-organ | Cabinet | 48.7 | 160.78 | — |
| trumpet | Mouth-height yoke | 142.7 | 3.96 | 2.20 |
| tuba | Mouth-height yoke | 136.5 | 10.88 | 1.66 |
| tubular-bells | Chime rack | 90.5 | 83.80 | — |
| upright-bass | Upright endpin | 100.9 | 10.29 | — |
| upright-piano | Cabinet | 60.5 | 234.13 | — |
| viola | Shoulder yoke | 141.4 | 2.91 | 2.27 |
| violin | Shoulder yoke | 141.4 | 3.01 | 2.38 |
| wood-hoop-snare | Three legs | 66.2 | 2.93 | 0.67 |
| woodblock | Padded stand | 88.9 | 2.78 | 1.71 |
| xylophone | Own frame | 48.8 | 28.44 | — |

Run `S88_ENGINE_DIR=build/next node tests/instruments/postures.test.mjs`
to check the playing positions, wrist, fans and allocation on use.
## Reproducing the checks

Run `S88_ENGINE_DIR=build/next node tests/instruments/postures.test.mjs`
to check the playing positions, wrist, fans and allocation on use.
Run `S88_ENGINE_DIR=build/next node tests/instruments/holder.test.mjs` after
building. It checks ground contact, weight over the foot, and release under a
brick aimed at each mounted kind. It also compares 28 stereo outputs with
hashes captured before adding supports. The test routes the instrument by
cable to the output, plays notes 60 and 64, and hashes the left and right
Float32 buffers in order for 0.48 seconds at 48 kHz. This isolates the voice
from the change in Room propagation. The tapper needs a target and has its
own contact test in `tests/instruments/hand.test.mjs`.
