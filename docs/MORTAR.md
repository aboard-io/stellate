# MORTAR

One effect for a whole kit or a drum bus: drive, punch, crunch, a low note under the kick, and glue. An insert like any other:
Devices, Effects, Dynamics.

![The face on a desk](pictures/mortar-desk.jpg)

| Where | What |
| --- | --- |
| `src/stellate88/Mortar.h`, `Mortar.cpp` | The sound: 13 settings, their order for good |
| `ui/spl/effects/dynamics/mortar.spl` | The settings' names, units and words, and 16 presets |
| `ui/kit/fx-mortar.js` | The picture, and the parts beside it |
| `ui/model.js` | Where each setting starts, and the price |
| `tests/mortar.cpp` (`s88mortar`) | The sound's test |
| `tests/mortar.test.mjs`, `tests/commands/mortar.js`, `tests/browser/mortar.mjs` | The picture against the engine, the commands, the page |
| `tools/mortar_lab.cpp` | What the numbers below were measured with |
| `tools/listen/mortar.mjs` | Dry and every preset on two kits, as WAV, with their levels |

## The sound's way

| Part | Settings | How |
| --- | --- | --- |
| Drive | Kind, Drive | Valve, Tape or Clip, at four times the rate, averaged between samples (`Shaper.h`). What comes out is as loud as usual drums went in |
| Punch | Attack, Sustain | Followers compared in dB, so no threshold: a quiet hit is shaped as a loud one |
| Top | Crunch, Damp | Crunch bends only the middle and the top. Damp is a gentle shelf at 5 kHz |
| Low note | Under, Note, In key, Ring | Woken by a kick, below |
| Glue | Glue, Hold | 2.5:1 with a soft knee. It does not hear under 90 Hz, so the low note does not pump it |
| End | Out, Mix | A clip that starts at 0.7 and never passes 0 dB. The dry sound waits as long as the wet one |

## How it tells a kick from a bass

A kick's pitch falls: each half turn of its wave is longer than the one before. A bass note's stay as long, or take turns between
two lengths.

1. It listens from 25 to 150 Hz. When that jumps to 1.5 times what it lately was, it starts to measure.
2. It measures up to eight half turns, for 75 ms at most. They must grow one after the other, or fall at once to where they stay.
3. The low band must be at least a quarter of the whole sound, and its turn 22 to 135 Hz. That leaves out snares and most toms.
4. The first sound after silence, with an edge, may pass on less. If it is still as loud 0.12 s later and has not fallen, it was a
   bass, and the note lets go.

The note starts at the pitch and the phase the kick has just then, and slides to its own in 22 ms. It is as loud as that kick's low
end, times Under. Ring ends it: at that time there is none left.

## Measured

| The detector | Found | Woken wrongly |
| --- | --- | --- |
| Beats on our kits | 202 of 216 kicks, about 26 ms after they start | 3 |
| Pads alone | 95 of 99 kicks | 43 of 1056 others, nearly all a hand drum or world kit's bass drum; 29 of 171 toms |
| 44 basses alone, about 528 notes | | 63. 32 are first notes out of silence, and 20 of those let go |
| Kits under a loud bass | 162 of 315 kicks | 11 |

So on a whole mix it leaves the bass alone and misses about half of the kicks. It belongs on the kit.

| What | Measured |
| --- | --- |
| Off, or Mix 0 | The sound bit for bit |
| Late | 4 samples (3.75) at 44.1 and 48 kHz, 2 (2.13) at 96. The engine makes up for it |
| The low note | 0 cents off, in phase with the kick, silent before it and after Ring |
| Drive, any kind and amount, six kits | -0.4 to 0.1 LU on average. One kit: about 1 at 12 dB, up to 3 at 36 dB |
| Crunch, all of it | -0.1 LU on average, one kit -1.4 to 0.9 |
| Attack 12 dB up or down | 5.0 and -2.6 LU: punch is not held |
| Sustain 24 dB up or down | 4.3 and -2.0 LU |
| Folded sound: valve, tape, clip | -97, -92, -71 dB |
| 230 random settings at 44.1, 48 and 96 kHz | Never over 0 dB, no bad number |
| The 16 presets on two kits | Within 1.2 LU of the dry kit |
| A hit on the page against the engine's | Within 2.3 dB, 70 places on ten settings (`tests/fixtures/mortar-hits.json`, from `mortar_lab hits`) |
| Settings turned, 60 steps a second (`tools/turns.mjs`) | The steps are 47 dB or more under the sound. Out: 34, as the mix's gain (36) |

| Nanoseconds a stereo sample, one core | MORTAR | FURNACE |
| --- | ---: | ---: |
| Nothing on | 60 to 66 | 61 to 69 |
| As it starts | 95 to 105 | 152 to 198 |
| Everything on | 162 to 178 | 250 to 430, three stages and a loop |

So it is under half of the dearest FURNACE, but about 0.6 of one as it starts: more than was asked. Going up to four times the rate
and back is most of that. It is priced at 400, against 480.

## Not known

Nobody has heard it. The presets were set by measurement, and four pairs are close by that measure: Dry the room and Tight machine,
Dusty break and Rumble under techno (on the club kit), Weight for house and Nobody notices, Tame the hats and Boom bap.
There is no Mac plug-in of it yet.

The engine in `ui/` has to be built again before the page can sound it.
