# The second round: trombone and clarinet

What became of each finding of [ROUND-2.md](ROUND-2.md). `T` is `src/stellate88/table/Trombone.h`, `C` is `Clarinet.h`, `B` is `Blown.h`;
`t` and `c` are `ui/table/things/{trombone,clarinet}/look.js`. Nobody has listened to the new sound yet: what is said of it here is measured.

## How they look

| finding | | where |
|---|---|---|
| R1.1 The clarinet is a black pipe without keywork | mended: 17 keys on their rods, six rings, thumb hole, register key, trill and little-finger keys | c, `RODS`, `ROCKS`, `HOLES` |
| R1.2 Close to, the clarinet loses what makes its sound | mended: `near` shows the mouth and the left hand. The lowest keys are below the picture | `clarinet/page.json` |
| R1.6 The trombone cannot be read through the tank | mended: a pale board behind it, the glass without colour, the water's colour on the board, a bright line at its surface | t, `board`, `behind`, `line` |
| R1.7 A mute that is not there has a touch target | mended: a blue socket ring on the bell's rim is what a hand takes. Without a bell there is none | t, `grips` |
| Eight pads instead of the real keys | mended. Nine rubber fingers work them | c, `FINGERS` |
| The pads face the wrong way | mended: each looks along its own hole, on a lever from its rod | c |
| The mouthpiece cannot be blown | mended: beak, flat lay, window, a reed that is thin at its tip, rubber lips round it | c, `beak`, `reed` |
| Fingering and water disagree | mended: one table says what is pressed and which hole is the outlet. The places of the holes are worked out from pitch; no measured table of a clarinet was found | C, `GRIP` |
| The slide's arm holds air | mended: at the brace, with a clamp and a screw | t |
| The hammer meets the bell with its edge | mended: at the stroke the head is in the brass by 2 mm, at rest 12.5 cm from it (measured on the drawn points) | t, `LEAN`, `ASIDE`, `BACK` |
| The hammer strikes on when the bell is off | mended: it is drawn back and waits | T `hammer()`, t `swing` |
| Tank and jar are solid boxes | mended: thin walls, a bottom, an open top | both `thing.spl` |

Found on the way: while the song stands still the engine rests, and water or slide that a hand had just moved stayed where it was on the
picture. Both looks now go where the hand put them (`live`). The clarinet's reed had places that were not numbers at its tip.

## How they are worked

| finding | | where |
|---|---|---|
| R4.4 Bubbles without breath; choked without a bell | mended: what goes out and what pushes is the breath there is now. No bell, no water in the way | T `push()`, B `Mouth` |
| R4.5 A jump into the song loses the held note | mended: note, breath, fingers and openings are in `Body`, which is kept and copied back. A key held over the jump is not pressed again, as with every other instrument here | B, T, C |
| R4.13 The slide moved by hand does not rattle the marble | mended: the old place is taken first | T |
| R6.1 The drowning trombone | built: dial WHEEL. One rod lifts the water as the other draws the slide in. The hammer is on the offbeat, the bellows hold the note, and breath that gathers behind the water bursts out and kicks the valve open | T `eccentric()`, t |

## How they sound

| heard | | measured |
|---|---|---|
| Trombone: soft notes are nearly swallowed | mended | between velocity 20 and 127 there were 34 dB, now 16 |
| Under water with the hammer "an unstable model" | mended as far as measuring shows: the brass was driven into the limiter and is 3 dB lower. Under water the pitch still jumps, which it is meant to | the loudest places of its start are still near the limiter |
| Clarinet: hard and soft reed alike | mended: strength changes the opening, the bite, the reed's own pitch and its damping | 7 to 11 dB more overtones with a soft reed on low notes, 4 to 11 on high ones |
| Square starts and stops, notes that change like an organ's | mended: tongue, breath and slur are three things; a long note is never quite still, nor twice the same | every note from 48 to 89 within 0.15 of a semitone |
| | A drowned low note was choked to nothing after two seconds; it now gurgles on | 6 dB louder in bar 8 of its start |

## The second reviewer

| point | | |
|---|---|---|
| 1, 2 Fingers in a row through the air; 8 pads; a closed cone for a mouthpiece | true of the first round, mended above | |
| 3, 7 The bellows have no lid and nothing holds their top | true, mended: a wooden lid that slides on a pin from the post | c and t, `guide` |
| 4, 5 The slide's arm between the tubes; the hammer 0.9 cm short | true of the first round, mended above | |
| 6 Without water the slide still stands in it | true of the picture, not of the sound, and left: WATER = 0 is water 10 cm under the bell. The slide is a closed tube, so what stands round it is not heard | T `water()` |
| 8 `step()` reads what a silent catch-up does not keep, and what `play()` wrote | true of the first round, mended: it reads only `Body`, the dials and the clock | T, C `step()` |
| 9 Up to 12 spots without looking at `Deeds::MOST` | not true: what lies on a thing is 12 at the most (`MOST_LAID`) and `Deeds::MOST` is 12. What is added after that is checked | `Thing.h:25`, `Deeds.h:11` |
| A blow does nothing to these two | true, mended. A hard one dents the brass or cracks the wood, then a joint lets go. A pane or a jar that is hit holds water only up to its hole. The next round begins whole, and so does the hand that puts it together | `harm()` in T and C, `hurt` in t and c |

## The starts

Both are sixteen bars: four dry, whole and slurred; then the water rises. The trombone gets the hammer in the ninth bar and the wheel in the
thirteenth. The clarinet drowns from below while its high notes go on, is hummed into, and comes up dry again. Each takes about 3.5 % of one core here.

`node tools/listen/table.mjs trombone` writes `trombone-dry.wav` beside its start in pieces of 19 seconds.

## Left

- What a blow broke is not kept in the song (`wears`), as a piano's is: it is whole again in the next round.
- An axe from straight over the trombone meets the horn and not the glass. The boot breaks the tank from the side.
- `near` waits for `claude/table-strings-2`, which has the camera. It was tried in a merged copy with that branch's own test, at 1440 and 390.
- `ui/table/things.js` is written by a tool and conflicts in that merge: make it again (`node tools/table-things.mjs`).
