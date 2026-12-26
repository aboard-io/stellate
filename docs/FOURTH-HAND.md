# The Fourth Hand

A going watch that plays. Its escapement lets a shaft go one tooth each sixteenth. The shaft winds a spring, the spring turns two
pin wheels, and their pins lift steel tongues on one comb, and a hammer over a drum. It opens at `#lab:fourth-hand/in`, or as a
track's instrument.

**The comb gives.** Its 25 tongues share one sprung mounting. A high pin bends its tongue far, sounds loud, and lifts the whole
comb. A low pin at the same moment then bends its own tongue less, or passes under it and is silent. So one note of a pattern
decides whether another is heard. Clamp the comb and the lost notes come back.

| Part | Where |
|---|---|
| The movement: shaft, spring, wheels, comb, hammer | `src/stellate88/fourth/Train.h` |
| The sound: tongues, board, skin | `src/stellate88/fourth/Steel.h` |
| The instrument: reads the state, plays, reports | `src/stellate88/FourthHand.*` |
| The state and what can be done to it | `ui/os/core/lab-fourth.js` |
| Commands, `fourth.*` | `ui/os/app/lab-fourth.js` |
| Its sound while it is on no track | `ui/os/core/fourth-player.js` |
| The page, its pictures, its styles | `ui/fourth-hand.js`, `ui/fourth-hand-art.js`, `ui/fourth-hand.css` |

## The numbers

The movement is worked out in the watch's own time, where a release is 0.2 s, in steps of 0.5 ms. Then it is laid on the song's.
So it is the same at any tempo. Lengths are millimetres. Forces are in bends of a tongue: 1 lifts one tongue 1 mm.

| Part | Value | Range |
|---|---|---|
| Rim that passes in a release | 4 mm on every wheel, so a wheel of 15 is smaller than one of 16 | fixed |
| Teeth, one a sixteenth | 32 and 16, 16 and 16 in the starts | 5 to 32 |
| Pins | 48 a wheel, each 0.04 to 0.4 mm high; its face climbs 0.35 | |
| Clearance under the tongues | 0.04 mm | 0 to 0.3 |
| Comb's mounting | as stiff as 2 tongues | 0.5 to 20 |
| Comb's mass | swings 14 times a second at 2, damped 0.35 | fixed |
| Heard at all | a bend over 0.004 mm | fixed |
| Drive with its flywheel | follows the shaft at 30 (light) to 6 (heavy) radians a second, damped 0.9 | 0 to 100 |
| What pins cost the drive | 4 releases for each mm of bend at the rim, times the slope; at most 0.34 of a tooth | fixed |
| Beat error | every second release late by its share of half a swing | 0 to 190 degrees |
| Hammer | rises 8 mm for 1 mm of pin, falls at 1,000 mm/s2 plus its spring's 40,000 | spring 0 to 150 % |
| Hammer's bounce | 0.18 of its speed, once it is fast enough | fixed |

A tongue is a clamped steel bar: modes at 1, 6.27, 17.55 and 34.39, and two twists. The long ones carry lead at the tip, which
spreads the modes. A small bend slides off a round edge and is duller; a large one snaps. A pin that touches a ringing tongue
stops it. All tongues and the drum drive one board of 12 modes, which gives a little back: at most half of what would keep the
tongues ringing for ever, however many are tuned alike. The drum has 8 modes of a skin, whose
pitch falls after a hard blow.

## What was proved

| Claim | Measured |
|---|---|
| A clamp brings back lost notes | 12 of 68 miss in four bars of A tune, 12 of 64 in Three against four; clamped, none |
| It changes loudness too | the loud pin bends its tongue 1.48 times as far when the comb is clamped |
| The sprung drive changes timing | five pins and the hammer hold a wheel back 5.8 ms at 120; a pin between releases sounds up to 69 ms from where the direct drive puts it |
| The flywheel smooths | 90 degrees of beat error is 27 ms late on a light one (61 % swing), 2 ms early on a heavy one |
| The hammer's spring is heard | without it the blow is 4.8 times slower, 82 ms later and 19.8 dB softer; the whole of A beat is 5 dB softer |
| The drum is in the board | drum struck alone, the board carries it 18.5 dB down |
| The three starts are one loudness | -22.0, -22.8 and -22.0 LUFS |
| It is made in time | natively, with 96 pins and the heaviest flywheel, a block of 128 takes 0.04 ms and one that lands at bar 1000 takes 1.1 ms, of 2.7 |
| The same at any block size | -115 dB apart |
| The same from any place | 0.2 s after a seek it is 48 dB under the sound, which is what was still ringing |

`tests/s88fourth.cpp` has the movement, `tests/fourth-hand.test.mjs` the sound (`WAV=1` writes the takes to `build/watch/`),
`tests/commands/fourth.js` the commands and `tests/browser/fourth-hand.mjs` the hand.

The movement is solved four releases at a time. A piece starts some releases earlier from a steady turn, long enough for the
flywheel to forget. So any place in a song can be worked out without what came before, and export is what was heard. After
a seek the pieces that may still be ringing are solved in one pass. Volume, felt, tuning and the skin are not in the
movement, so turning them solves nothing again. The crank is taken and let go to the sample, and nothing from before that is
heard. The hammer's bounces are reported as a rattle, apart from its blow.

## Not modelled, or not as a watch is

- The comb is a rigid bar that goes up and down. It does not tilt, so it matters which pins are together and not where they are.
- Neighbouring tongues do not touch. One felt serves them all.
- The pull of the pins is limited to a third of a tooth. A true spring would let a full chord stall a light wheel for a whole one.
- The steady lateness of a sprung drive is taken off, so a lone pin is on time. What the pins cost is not.
- The balance is drawn, and its beat error is real, but it is not solved as an oscillator. The escapement makes no tick.
- It keeps the song's tempo. There is no mainspring that runs down, and nothing to wind.
- In the picture, heights and the comb's movement are drawn many times larger than life, and the wheels are one size.

## The page

The section shows both wheels, the comb, the hammer and the drive. Below it, or beside it on a wide screen, is the rim of the wheel in hand, opened out flat: time
across, a row for each tongue. A pin that missed is an open, broken ring. A filled one is filled as far as it bent its tongue.

The engine reports where the wheels, comb and hammer were, 25 times a release. The page draws that, about 55 ms late, so the pin is
seen to let go as it is heard. How a pin lies on its tongue is worked out from those places by the engine's own rule.

What is blue can be moved. A pin goes round and in or out on the wheel, or along and across on the strip; its long handle is its
height. The wheels turn on their arbors. **Put in** adds a pin, and so does Enter on the strip. The rest is dragged where it is drawn. For a person who asks for less motion the machine
stands still, and the strip still follows. **Plain view** has everything as dials, numbers and a list of pins.

## In a rack

It stands in a rack whole ([RACKS](RACKS.md), A lab is a unit with a state), each with pins of its own. `tests/rack-fourth-whole.test.mjs`
holds it against the one that is a track's instrument, over a stop, a jump and a rest. Its face is this page's two pictures
(`S88FourthHand.make()`, one for each).

## What the Drone Lab should take

Not done here. In order of worth:

1. **An LFO tied to a wheel by a ratio.** Now an LFO has a rate or a division, and four wheels of pegs have their own clock. Let an
   LFO's rate be `wheel 2 x 3/4`, turned by the same count. Then 5 against 7 comes round exactly and stays in step after a seek.
   It needs a third choice beside `rate` and `div` in `lfos`, and the phase worked out from the place and never added up.
2. **Pegs that are followed.** A peg now opens its voice as high as it stands. Give it a face with a slope and a follower with
   mass: a high, steep peg throws the follower and it lands late, a low one is traced. One setting, the follower's weight.
3. **One damper bar for all voices.** Each voice's `shut` is its own. Hang the four dampers on one sprung bar, as the tongues are
   here. A voice opened wide lifts the others a little, or closes them if the bar is hung the other way. It is this comb with four
   tongues, its movement slow. `comb` in Train.h can be used as it stands, but Drone Lab time is not song time, so it has to be
   solved as it goes, and a seek starts it from rest.

Take the first alone if only one is taken: it changes what can be written, and the other two change how it feels.
