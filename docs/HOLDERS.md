# Holders in the Room

![Projected outlines of the nine seated tracks](holders.png)

The orange instruments are in the front row. The blue instruments are in the
back row. At 23° down and 8.5 m from the center, all nine projected shapes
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

Use meters, with x along the instrument, y up and z toward the player.
The contact record in [the workshop](../tools/instruments/core.mjs)
has the following optional fields.

* `grip` is the player's reference point and `height` is its target
  above the floor. Without a grip, the height sets the support point.
* `seat` locates the support. It defaults to the underside of the
  first solid. Supply `candidates` for several possible contact
  points. The holder favors a low point close to the center of mass.
* `width` sets pad depth and `span` sets tray width. `footprint` is
  the radius to the three legs of a shell. A `radius` at the seat
  locates a rear button. An `offset` puts its post behind the instrument.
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
| `strap`, `peg` | Rear strap button or underside of the return bend |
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
| accordion | Cradle | 79.9 | 16.08 | 4.12 |
| agogo | Full tray | 83.6 | 2.90 | 1.90 |
| alto-sax | Rear strap mount | 115.1 | 4.37 | 2.16 |
| bagpipe-trumpet | Padded rest | 178.0 | 3.51 | 2.17 |
| banjo | Lap pad | 76.3 | 5.16 | 2.32 |
| baritone-sax | Return bend peg | 94.7 | 6.84 | 1.77 |
| bass-clarinet | Return bend peg | 93.3 | 4.77 | 1.75 |
| bass-viol | Side pads | 92.9 | 4.07 | 2.02 |
| bassoon | Boot support | 105.6 | 6.54 | 3.26 |
| bongo | Tripod | 48.8 | 5.83 | — |
| bowed-cello | Endpin | 70.1 | 2.81 | — |
| celesta | Own frame | 48.7 | 73.36 | — |
| clarinet | Rear thumb rest | 117.3 | 2.58 | 1.85 |
| clav | Own stand | 38.5 | 33.20 | — |
| closed-hat | Felt post | 108.5 | 2.92 | 1.58 |
| concert-vibraphone | Own frame | 49.1 | 52.77 | — |
| conga | Basket | 44.2 | 13.27 | — |
| contrabassoon | Return bend peg | 101.4 | 10.65 | 1.76 |
| cornett | Padded rest | 134.9 | 3.11 | 2.95 |
| cowbell | Clamped post | 17.1 | 2.16 | — |
| crash | Felt post | 108.5 | 3.35 | 1.61 |
| crotales | Twin-post stand | 50.0 | 16.20 | — |
| dhol | Cradle | 30.8 | 11.91 | — |
| double-bass | Upright endpin | 100.9 | 10.61 | — |
| dulcimer | Full tray | 79.4 | 14.33 | 8.43 |
| electric-guitar | Lap pad | 77.1 | 7.13 | 3.47 |
| english-horn | Rear thumb rest | 109.3 | 2.80 | 1.82 |
| erhu | Knee pad | 96.5 | 2.28 | 1.48 |
| fiddle | Lower bout yoke | 144.1 | 3.84 | 3.37 |
| finger-bass | Lap pad | 78.7 | 9.60 | 5.08 |
| floor-tom | Three legs | 52.9 | 4.48 | 0.35 |
| flugelhorn | Padded rest | 141.3 | 3.24 | 2.08 |
| flute | Bore fork | 145.9 | 4.06 | 3.62 |
| glockenspiel | Full tray | 91.8 | 21.41 | 8.79 |
| gong-ageng | Hanging frame | 73.1 | 54.15 | — |
| harmonium | Full tray | 67.9 | 14.36 | 4.68 |
| harpsichord | Own legs | 42.1 | 40.61 | — |
| horn | Padded rest | 127.5 | 4.13 | 1.96 |
| jazz-kick | Own feet | 22.0 | 5.30 | — |
| jazz-ride | Felt post | 108.5 | 4.38 | 1.67 |
| jazz-snare | Three legs | 66.2 | 2.88 | 0.67 |
| kalimba | Full tray | 84.4 | 2.18 | 1.82 |
| kendang | Cradle | 23.3 | 7.15 | — |
| koto | Wooden feet | 9.2 | 7.20 | — |
| mandolin | Lap pad | 76.4 | 3.69 | 2.71 |
| marimba | Own frame | 47.1 | 27.82 | — |
| melodic-tom | Three legs | 61.8 | 2.81 | 0.56 |
| mridangam | Cradle | 19.2 | 8.81 | — |
| music-box | Full tray | 87.0 | 3.05 | 1.80 |
| nylon-guitar | Lap pad | 75.2 | 7.17 | 5.53 |
| oboe | Rear thumb rest | 118.3 | 2.47 | 1.84 |
| open-hat | Felt post | 108.5 | 2.92 | 1.58 |
| open-piano | Own frame | 350.8 | 354.86 | — |
| oud | Lap pad | 75.3 | 5.81 | 5.04 |
| overdriven-guitar | Lap pad | 76.0 | 7.17 | 1.57 |
| paired-disc | Felt post | 108.5 | 2.94 | 1.58 |
| pan-pipes | Cradle | 134.7 | 2.34 | 2.07 |
| pedal-harp | Harp base | 94.5 | 39.29 | — |
| piccolo | Bore fork | 145.7 | 2.42 | 2.25 |
| pipe-organ | Full tray | 104.9 | 23.86 | 4.43 |
| plucked-cello | Lap pad | 74.1 | 10.56 | 6.46 |
| recorder | Rear thumb rest | 132.3 | 1.98 | 1.89 |
| reed-piano | Own legs | 42.1 | 28.65 | — |
| room-kick | Own feet | 24.5 | 6.47 | — |
| room-snare | Three legs | 65.0 | 3.01 | 0.64 |
| sarangi | Knee pad | 86.2 | 3.63 | 1.56 |
| saron | Trough | 16.4 | 12.73 | — |
| shakuhachi | Rear thumb rest | 122.4 | 2.18 | 1.84 |
| sitar | Knee pad | 63.1 | 8.48 | 6.14 |
| soprano-sax | Rear strap mount | 110.4 | 3.02 | 1.83 |
| steel-guitar | Lap pad | 75.3 | 9.66 | 7.96 |
| steel-marimba | Own frame | 47.1 | 80.53 | — |
| steel-pan | Tilted tripod | 48.0 | 8.98 | — |
| surdo | Three feet | 46.5 | 6.69 | — |
| tabla | Rings and mat | 20.4 | 6.57 | — |
| taiko | Cross frame | 46.4 | 21.93 | — |
| tambourine | Rim clamp | 14.9 | 1.27 | — |
| tapper | Actuator base | 39.7 | 1.77 | — |
| tenor-sax | Rear strap mount | 108.1 | 5.68 | 2.46 |
| tenor-trombone | Padded rest | 163.8 | 4.09 | 2.52 |
| timbales | Tripod | 55.1 | 12.01 | — |
| tine-piano | Own legs | 44.4 | 53.89 | — |
| tonewheel-organ | Cabinet | 48.7 | 160.78 | — |
| trumpet | Padded rest | 142.2 | 3.20 | 2.14 |
| tuba | Padded rest | 136.5 | 9.91 | 1.66 |
| tubular-bells | Chime rack | 90.5 | 81.87 | — |
| twelve-string | Lap pad | 75.6 | 10.05 | 7.50 |
| ukulele | Lap pad | 76.8 | 5.11 | 4.50 |
| upright-bass | Upright endpin | 100.9 | 10.46 | — |
| upright-piano | Cabinet | 60.5 | 231.63 | — |
| viola | Lower bout yoke | 145.0 | 4.61 | 3.98 |
| violin | Lower bout yoke | 141.4 | 4.65 | 4.14 |
| wood-hoop-snare | Three legs | 66.2 | 2.93 | 0.67 |
| woodblock | Full tray | 87.8 | 2.49 | 1.72 |
| xylophone | Own frame | 48.8 | 29.06 | — |

### Plucked strings and drums

The rim, gourd, bridge bank or neck determines the support. The banjo bears
on its tension hoop. Necked guitars, basses, mandolin, ukulele and oud rest
on the low edge of the rotated body. The sitar rests on the lower gourd.
The dulcimer has a full tray. The koto keeps its four low feet, and the
upright bass keeps its endpin. The bow and pick remain separate from the rest.

A drum with its own tripod, basket, cradle, clamp, legs or floor mat retains
that structure. The bongo and timbales use tripod feet, the conga uses a
basket, and the tabla sits in rings on a mat. The dhol, kendang and
mridangam lie across cradles. The taiko and surdo keep their frames.
The tambourine and cowbell attach at the rim or bracket. Toms and snares
without legs get three uprights outside the hoop, with inward bearing pads.

## Reproducing the checks

Run `S88_ENGINE_DIR=build/next node tests/instruments/clearance.test.mjs`
for the ground polygon, mass comparisons, support contact and sampled
triangle checks. The balance calculation uses each member's mass at its
collision center. This checks static balance. It does not predict tipping
under a lateral load. The dimensions above use the full-detail rest pose.

Run `S88_ENGINE_DIR=build/next node tests/instruments/holder.test.mjs`
after building. It checks release under a brick and compares 94 stereo
outputs against earlier recordings. The cable runs straight to the output,
bypassing Room propagation. Notes 60 and 64 play for a 0.48 second recording
at 48 kHz. The test hashes the left and right Float32 buffers in order.
For 22 newer fits the test also checks the compiled voice and patch data.
The tapper needs a target and has a separate contact test in
`tests/instruments/hand.test.mjs`.
