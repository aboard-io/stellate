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

## Measurements

The middle is halfway between the highest and lowest points of the resting
instrument mesh, including the playing mechanism and excluding its added
holder. A mouthpiece or drumhead can be well above that midpoint. The total
includes the holder. Self-standing means the original construction needs no
additional support. The marimba from the nine-track example is included for
comparison. The tapper is a freestanding player.

| Instrument | Holder | Middle (cm) | Total (kg) | Holder (kg) | Self-standing |
|---|---|---:|---:|---:|---|
| bagpipe-trumpet | Brass yoke | 178.0 | 4.27 | 2.22 | No |
| bassoon | Diagonal clamp | 107.1 | 3.22 | 1.51 | No |
| celesta | None | 47.0 | 23.50 | — | Yes |
| closed-hat | Cymbal post | 108.5 | 2.94 | 1.60 | No |
| cornett | Brass yoke | 139.8 | 2.33 | 2.18 | No |
| crash | Cymbal post | 108.5 | 3.37 | 1.63 | No |
| floor-tom | Three legs | 52.9 | 4.48 | 0.35 | No |
| flugelhorn | Brass yoke | 141.3 | 4.01 | 2.14 | No |
| flute | Level clamp | 145.9 | 2.55 | 2.27 | No |
| horn | Brass yoke | 127.5 | 3.65 | 1.92 | No |
| jazz-kick | None | 22.0 | 5.30 | — | Yes |
| jazz-ride | Cymbal post | 108.5 | 4.40 | 1.70 | No |
| jazz-snare | Three legs | 66.2 | 2.88 | 0.67 | No |
| marimba | None | 49.5 | 26.00 | — | Yes |
| melodic-tom | Three legs | 61.8 | 2.81 | 0.56 | No |
| oboe | Angled clamp | 118.1 | 1.99 | 1.64 | No |
| open-hat | Cymbal post | 108.5 | 2.94 | 1.60 | No |
| open-piano | None | 342.8 | 48.20 | — | Yes |
| overdriven-guitar | Lap cradle | 76.0 | 7.10 | 1.50 | No |
| paired-disc | Cymbal post | 108.5 | 2.96 | 1.60 | No |
| plucked-cello | Lap cradle | 74.1 | 6.04 | 1.94 | No |
| room-kick | None | 24.5 | 6.47 | — | Yes |
| room-snare | Three legs | 65.0 | 3.01 | 0.64 | No |
| steel-guitar | Lap cradle | 75.3 | 3.67 | 1.97 | No |
| steel-marimba | None | 47.1 | 91.09 | — | Yes |
| tapper | None | 39.7 | 1.77 | — | Yes |
| trumpet | Brass yoke | 142.7 | 3.96 | 2.20 | No |
| tuba | Brass yoke | 136.5 | 10.88 | 1.66 | No |
| violin | Shoulder yoke | 141.4 | 3.01 | 2.38 | No |
| wood-hoop-snare | Three legs | 66.2 | 2.93 | 0.67 | No |

## Reproducing the checks

Run `S88_ENGINE_DIR=build/next node tests/instruments/holder.test.mjs` after
building. It checks ground contact, weight over the foot, and release under a
brick aimed at each mounted kind. It also compares 28 stereo outputs with
hashes captured before adding supports. The test routes the instrument by
cable to the output, plays notes 60 and 64, and hashes the left and right
Float32 buffers in order for 0.48 seconds at 48 kHz. This isolates the voice
from the change in Room propagation. The tapper needs a target and has its
own contact test in `tests/instruments/hand.test.mjs`.
