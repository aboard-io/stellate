# MORTAR (retired)

This design record describes the former insert. Use [Limitlab](EFFECT-LABS.md) in new songs.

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
| Punch | Attack, Sustain | Followers compared in dB, so no threshold: a quiet hit is shaped as a loud one. They stand on the most of the last 32 ms, a whole wave of the lowest drum, smoothed on its way down, so the gain does not move with the waves. A stroke that stands over all of that time is measured by itself |
| Top | Crunch, Damp | Crunch bends only the middle and the top. Damp is a gentle shelf at 5 kHz, and its number is what it takes at 10 kHz |
| Low note | Under, Note, In key, Ring | A resonance that the kick strikes, below |
| Glue | Glue, Threshold | 2.5:1 with a soft knee, 27 ms to take hold. It hears the kit before the low note is added, and little under 90 Hz. It makes up 6 dB at most, as slowly as it takes, and the two come and go together |
| Output | Out, Mix | A clip that starts at 0.7 and never passes 0 dB. The dry sound waits as long as the wet one |

## The low note

It is a two-pole band-pass at Note that rings for as long as Ring says (60 dB down by then). What strikes it is the middle of the
kit as it stands after Drive, Punch and Top, in the same sample. Nothing decides that there is a kick, no oscillator is started, and
nothing is taken from the drum.

**Why it takes nothing.** A band-pass has a real part that is never below nothing, at any frequency, so what it adds to a steady
sound is never against it. It is worked out with trapezoids, which keep that so at any rate, and there is no filter and no delay
before it. A drum is not steady: its pitch moves, and the note rings on at its own. So there are two more rules, both smooth:

1. The note's pitch leans to where the drum turns, by -30 to +40 Hz, the more the louder the drum is beside it. While a long kick
   sounds, the note is not yet at Note: F1 beside a kick of 55 Hz that takes 0.7 s to die is 4 semitones over F1 as long as both are
   heard. After a short kick it is there at once.
2. Where the two would still be lower together than the drum alone, the note steps back, in 2 ms. A note held back for long is let
   go in 25 ms, so that it does not come again when the drum stops.

Both ask only while what sounds is low (all under 130 Hz, nothing over 170), so a snare or a hat does not pull at a note that rings.

**What goes in.** A weight from 0 to 1, of five things multiplied. For each there is a slope and no edge:

| | Nothing at | All at |
| --- | --- | --- |
| Onset: a quick follower of the low end over a slow one. It falls away in 0.1 s. A pitch that goes up counts with it, by a quarter at most: in a roll the drum before still sounds | 1.4 | 1.7 |
| Its pitch falls: what it lately was, over what it is | 1.1 | 1.25 |
| It is low: its pitch now | 130 Hz | 95 Hz |
| How much of the whole sound is under 500 Hz | 0.55 | 0.8 |
| It still sounds: the quick follower over the slow one. So a short kick does not hold the note, and Ring begins | 0.6 | 0.9 |

**How loud.** Under 100% is as high as the drum's own low end when it comes out of the drive. While the note is fed it is held by
the drum, not by Ring, so it is as high with a short ring as with a long one. Drive then bends it as it bends the kit.

## A kick or a bass

A tone that stays is left alone, but for its first moment: after a silence any low onset looks like a pitch that falls, and strikes
the note once. So does a plucked or synthesised bass note whose top dies away first. A snare is not low enough.

| Alone, with Under 100% | The note within 6 dB of the drum's or the bass's own low end |
| --- | --- |
| 99 kicks of our kits | 97% |
| 102 snares | None |
| 171 toms | 26% |
| 719 other pads | 4%, mostly hand drums and bass drums of world kits |
| 44 basses, 880 notes | 52% |

Rounds before this one had a detector that woke for 12% of the bass notes, but took up to 4.4 dB from a kick, missed strokes and
heard otherwise at other rates. The round before this one had 40%, and lost the note in a roll. This one is right about kicks and more easily fooled by a bass. **So it belongs on the kit or the
drum bus, not on a whole mix.**

## Measured

| What | Measured |
| --- | --- |
| Off, or Mix 0 | The sound bit for bit |
| Late | 4 samples (3.75) at 44.1 and 48 kHz, 2 (2.13) at 96. The engine makes up for it |
| The low note once the kick is over | 0 cents off; 60 dB down at Ring; silent before its kick |
| As high as the kick, Ring 0.1 to 4 s | -3.0 to -3.2 dB |
| The low end with the note against the kick alone, in any 20 ms: 1080 kicks and notes on a grid | -0.3 dB at the least |
| The same, 3600 kicks, notes and rings at random, a quarter of them never dying away | -1.7 dB at the least; 9 of them under -1 |
| The same, the kicks of 12 of our kits, three settings | -0.5 dB at the least |
| Ring 1 s, 0.2 s after a kick that dies in 30, 60 or 100 ms | 16, 15, 13 dB down; by itself 12. At 4 s: 9 to 11, by itself 3 |
| A snare or a hat on the tail of the note | 1.3 to 1.7 dB more of it after, never less |
| Six strokes 80, 110, 150 or 220 ms apart, each ringing into the next | Each is in the note, the least 3.7 dB under the first |
| A note held back by its drum, once the drum is cut off | Does not come again: -60 dB (-33 before) |
| Two kicks at the two sides, 65 ms apart, over a bass at the sides | No step, and the sides stay as they are |
| The note at 44.1, 48, 88.2, 96, 192 kHz | Within 0.15 dB |
| A quiet stroke after a pause, blocks of 1, 64, 128, 256 | Within 1% of each other. A very quiet kick, 46 dB under: the same |
| The note against the kick as it is heard, Clip at 0, 10, 27 and 40 dB | Within 3 dB |
| The note's third overtone | None without Drive, -14 dB at 10 dB of it |
| Damp 3, 6, 10 dB, at 10 kHz | 3.0, 6.0, 10.0 dB |
| Sustain -25 dB, at the most | 25.0 dB |
| Punch's gain under the waves of a drum, 35 to 120 Hz, even, uneven or falling | Turns back by 0.03 dB at the most (6.4 before) |
| A stroke 20 dB down, 150 ms after a loud one, at Sustain -25 dB | 3 to 4 dB less; by itself none. 80 ms after it: 7 |
| Glue on and off over a loud tone, and off for 50 ms | 0.01 dB over the louder of the two, 0.01 under |
| The glue, with the note and without | 0.00 dB apart |
| Drive, any kind and amount, six kits | -0.8 to 0 LU on average. One kit: up to 2 at 12 dB, up to 5 at 40 dB |
| Crunch, all of it | 0.1 LU on average, one kit up to 0.8 |
| Attack 12.5 dB up or down | 5.4 and -2.9 LU: punch is not held |
| Sustain 25 dB up or down | 4.1 and -1.8 LU |
| Folded sound: valve, tape, clip | -97, -92, -71 dB |
| 230 random settings at 44.1, 48 and 96 kHz | Never over 0 dB, no bad number |
| The 16 presets on two kits | Within 1.4 LU of the dry kit |
| A hit on the page against the engine's | Within 2.3 dB, 70 places on ten settings (`tests/fixtures/mortar-hits.json`, from `mortar_lab hits`) |
| Settings turned, 60 steps a second (`tools/turns.mjs`) | The steps add nothing to what a smooth turn does. Drive: 45 dB under the sound, Out 33 |

| Nanoseconds a stereo sample, one core | MORTAR | FURNACE |
| --- | ---: | ---: |
| Nothing on | 54 to 65 | 57 to 74 |
| As it starts | 100 to 105 | 152 to 188 |
| Everything on | 213 to 248 | 322 to 412, three stages and a loop |

So it is about 0.6 of FURNACE, as it starts and with everything on: more than the half that was asked. Going up to four times the
rate and back is most of that, and the low note is about 50. It is priced at 400, against 480.

## Not known

A long, falling 808 is a kick by every sign it goes by, so it strikes the note, and so do half of the bass notes that were
tried. Put MORTAR on the kit, before a bass joins.

It was heard blind in round three of the effects ([README](round-3/README.md)): dry 7.5 and 8.5, the presets 7 to 9, but for Rumble under
techno (6.5) and Blown speaker (4, as it is meant). Rumble has since a longer ring (0.8 s), Tape for Clip, less drive and lighter glue, set
by measurement: that has not been heard. Crunch at 80% still lifts the top of quiet sounds by 3 dB: that is its character.

On the page: the upper picture has marks at 0, -12 and -24 dB against the loudest of what came in, the lower at 100% of the kick, and Glue
says in dB what it takes. In key, Note says both notes, the one asked for and the one that sounds: G1 → D1.
There is no Mac plug-in of it yet.

The engine in `ui/` has to be built again before the page can sound it.
