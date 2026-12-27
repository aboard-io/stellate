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
| Top | Crunch, Damp | Crunch bends only the middle and the top. Damp is a gentle shelf at 5 kHz: all of it is 13 dB off at 12 kHz |
| Low note | Under, Note, In key, Ring | Woken by a kick, below |
| Glue | Glue, Threshold | 2.5:1 with a soft knee, 27 ms to take hold. It hears the kit before the low note is added, and little under 90 Hz. It makes up 6 dB at most, as slowly as it takes |
| End | Out, Mix | A clip that starts at 0.7 and never passes 0 dB. The dry sound waits as long as the wet one |

## How it tells a kick from a bass

A kick's pitch falls: each half turn of its wave is longer than the one before. A bass note's stay as long, or take turns between
two lengths.

1. It listens from 25 to 150 Hz. When that jumps to 1.5 times what it lately was, it starts to measure.
2. It measures the last eight half turns, for 75 ms at most, and begins again when a hit twice as high comes meanwhile. They must grow one after the other, or fall at once to where they stay.
3. The low band must be at least a quarter of the whole sound, and its turn 22 to 135 Hz. That leaves out snares and most toms.
4. The first sound after silence, with an edge, may pass on less. If it is still as loud 0.12 s later and has not fallen, it was a
   bass, and the note lets go.

The next kick may come 60 ms after the start of the last. In a roll, where the last one still rings, it is known by its pitch: far
higher at once, then falling evenly for five half turns.

## How the note stays with the kick

It starts at the pitch and the phase the kick has just then, as loud as that kick's low end is when it leaves the drive, times Under. Drive bends it as it bends the kit. Ring ends it: at that time
there is none left.

1. **While the kick's low end is there, the note turns with it.** Its pitch and phase are put right each time the kick's low end goes
   through nothing, so on a long kick it is not yet at Note.
2. **When the note is the higher of the two,** the kick steps aside under 150 Hz and the note slides to its own pitch in 22 ms.
   Only what the two sides have in common steps aside, as much at each as the kick stands there: a wide bass stays.
3. **When a drum of several tones comes back half a turn round,** the note steps back in 2 ms, turns, and returns.
4. **When the kick is cut off,** the note goes to its own pitch after 1.6 half turns with nothing.
5. **When what is there does not die away,** as a held bass or a sustained 808, the note leaves it alone.

## Measured

| The detector | Found | Woken wrongly |
| --- | --- | --- |
| Beats on our kits | 204 of 216 kicks, about 26 ms after they start | 3 |
| Pads alone | 98 of 99 kicks | 60 of 1056 others, nearly all a hand drum or world kit's bass drum; 36 of 171 toms |
| 44 basses alone, about 528 notes | | 61, most of them first notes out of silence. 15 let go |
| Kits under a loud bass | 160 of 315 kicks | 15 |
| Six kicks 80, 120 or 160 ms apart | All, and none let go | |
| A kick 20 to 65 ms after a thump that is none | 35 of 36 | |
| Six kicks 80 ms apart, each still ringing at 0.59 | All | |
| Tones of 30 to 130 Hz cut in, 24 phases each | | 154 of 624, let go after 0.12 s if they stay as loud |
| 450 sweeps at 48, 88.2, 96 and 192 kHz | 374 at each rate | |

So on a whole mix it leaves the bass alone and misses about half of the kicks. It belongs on the kit.

| What | Measured |
| --- | --- |
| Off, or Mix 0 | The sound bit for bit |
| Late | 4 samples (3.75) at 44.1 and 48 kHz, 2 (2.13) at 96. The engine makes up for it |
| The low note | 6 cents off at most once it is free, silent before its kick and after Ring |
| The low end with the note, against the kick alone: 2592 pairs of a falling sine and a note | Never less |
| The same, kicks of 30 to 40 Hz | Never less |
| A bass only at the sides, with the note | 0.0 dB less |
| An 808 that stays as loud, Under 150, four notes | Never less |
| The note against the kick as it is heard, Clip at 0, 9, 24 and 36 dB | -2.8, -1.2, -1.2, -1.7 dB |
| The note's third overtone | None without Drive, -15 dB at 9 dB of it |
| The same, 12 of our kits' kicks, two notes at Under 50 | Ten never less. Two drums whose own tones beat: room 4.4 dB less at the worst, standard 2.7, each for a moment |
| The glue, with the note and without | 0.00 dB apart |
| Drive, any kind and amount, six kits | -0.7 to 0 LU on average. One kit: about 1 at 12 dB, up to 4 at 36 dB |
| Crunch, all of it | 0.3 LU on average, one kit up to 0.5 |
| Attack 12 dB up or down | 5.6 and -3.1 LU: punch is not held |
| Sustain 24 dB up or down | 4.3 and -1.6 LU |
| Folded sound: valve, tape, clip | -97, -92, -71 dB |
| 230 random settings at 44.1, 48 and 96 kHz | Never over 0 dB, no bad number |
| The 16 presets on two kits | Within 1.3 LU of the dry kit |
| A hit on the page against the engine's | Within 2.3 dB, 70 places on ten settings (`tests/fixtures/mortar-hits.json`, from `mortar_lab hits`) |
| Settings turned, 60 steps a second (`tools/turns.mjs`) | The steps are 47 dB or more under the sound. Out: 34, as the mix's gain (36) |

| Nanoseconds a stereo sample, one core | MORTAR | FURNACE |
| --- | ---: | ---: |
| Nothing on | 44 to 85 | 57 to 74 |
| As it starts | 82 to 114 | 152 to 188 |
| Everything on | 152 to 216 | 322 to 412, three stages and a loop |

So it is under half of the dearest FURNACE, but about 0.6 of one as it starts: more than was asked. Going up to four times the rate
and back is most of that. It is priced at 400, against 480.

## Not known

A long, falling 808 is a kick by every sign it goes by, so it wakes the note. Put MORTAR on the kit, before such a bass joins.

Nobody has heard it. The presets were set by measurement: level, lows, middle, top and peaks against the dry kit. By that the
closest pair is Tight machine and Dry the room on the room kit; on the club kit they are far apart.
There is no Mac plug-in of it yet.

The engine in `ui/` has to be built again before the page can sound it.
