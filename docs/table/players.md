# The kick drum, and the machines that play

## The kick drum (`src/stellate88/table/Kick.h`)

A shell 51 × 36 cm that lies on two spurs. One looks in through a clear skin on the player's side. In it is a pillow that can be pulled out at the front.
It stands on `struck::Skin`: the two kick drums the kit already has (docs/STRUCK.md), as its two skins. The pillow, the hole, the beater left
in the skin, water, a slit and a torn place each change how long the modes ring and how high they lie.

What one stroke has in it, dB of the whole over 0.3 s (one key, velocity 100, no room):

| | 20-60 | 60-120 | 120-250 | 250-500 | 500-1000 | 1-2k | 2-4k | 4-9k | 20 dB down | 40 dB down |
|---|---|---|---|---|---|---|---|---|---|---|
| usual | -12 | -1 | -10 | -20 | -20 | -39 | -37 | -40 | 0.09 s | 0.15 s |
| soft | -12 | -1 | -10 | -21 | -26 | -46 | -46 | -49 | 0.09 s | 0.15 s |
| hard | -12 | -1 | -10 | -20 | -19 | -37 | -35 | -37 | 0.09 s | 0.15 s |
| no pillow | -13 | -1 | -10 | -21 | -18 | -35 | -33 | -36 | 0.1 s | 0.18 s |
| whole open | -17 | -1 | -11 | -23 | -22 | -41 | -39 | -42 | 0.32 s | 0.96 s |
| no front | -10 | -1 | -8 | -17 | -17 | -38 | -36 | -39 | 0.08 s | 0.14 s |
| wood | -12 | -1 | -11 | -19 | -15 | -26 | -25 | -27 | 0.09 s | 0.15 s |
| rim | -11 | -1 | -14 | -27 | -27 | -38 | -35 | -38 | 0.09 s | 0.15 s |
| water | -6 | -2 | -11 | -14 | -27 | -36 | -34 | -37 | 0.07 s | 0.1 s |
| slit | -6 | -3 | -7 | -14 | -21 | -20 | -20 | -20 | 0.06 s | 0.1 s |

What is left when everything under 150 Hz is taken away is 6 to 17 dB under the whole, which a test holds: a small loudspeaker has a drum too.
Eight equal strokes differ by a quarter of a dB to 3 dB in each of four bands.

To listen: `S88_ENGINE_DIR=build/mine node tools/listen/table.mjs kick` (eight strokes, one swell, two bars, two left in the skin; then the start).
