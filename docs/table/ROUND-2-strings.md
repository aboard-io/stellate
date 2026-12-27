# The cello, the guitar and the near view: round two

Row `claude/table-strings-2` of [ROUND-2.md](ROUND-2.md). Pictures: cello [desk](cello-desk.jpg), [near](cello-near.jpg), [phone](cello-phone.jpg);
guitar [desk](guitar-desk.jpg), [near](guitar-near.jpg), [phone](guitar-phone.jpg).

To listen: `node tools/listen/strings.mjs` writes four takes of 14 seconds, each instrument dry and whole, and then its start from
the bar where things begin to happen. **Nobody has listened to them yet.** What is said of the sound below was measured.

## What a person can do

- Open the cello or the guitar: the view goes to where the string is played. A press outside, or the title, goes one step back.
- Tap a string to pluck it, or drag across the strings to strum them. This works on both.
- Hold the cello's blue guide, on the bow beside the strings, and move it nearer the bridge or the fingerboard.
- Turn pegs that stand close together: the view closes in on them first.

## Each finding

| Finding | | Where |
|---|---|---|
| R1 #2 the near view loses the part that sounds | mended | `ui/table/stand.js`, `page.js`; `near` in each `page.json` |
| R1 #4 the bow misses the strings, the picks move away | mended for these two | `meets` in `cello/look.js`; `SLIP`, `REST` in `guitar/look.js` |
| Cello: no corners, blank bridge, painted f-holes, equal strings that stop at the nut | mended | `wide`, `MARKS`, `slab`, `holeAt`, `THICK`, `pegAt` |
| Cello: hair misses the string | mended: hair, wood and teeth each by their own radius | `meets`, `bowAt` |
| Cello: the elbow changes the length of its rods | mended: two rods of 38 cm | `elbow`, `ROD` |
| Cello: the teeth seen and heard disagree | mended: two to the centimetre in both, from how far the blade went | `PITCH` in `look.js` and `Cello.h` |
| Guitar: heavy strings, paddle head | mended: six gauges, slotted head with rollers, tie block and saddle | `THICK`, `head`, `tied` |
| Guitar: the machine runs off its rails | mended | the rails in `guitar/look.js` |
| Guitar: the fingers withdraw as they cross | mended: through the string, which goes with them and slips off | `SLIP` |
| Guitar: the sound hole is a black cover | mended: cut, with a dark inside | `HOLE`, `INSIDE` |
| Guitar: a screw loads every string | mended: half its mass on each of its two neighbours | `GAPS` in `Guitar.h` |
| R3 (its last paragraph) a blow's place is taken from near the floor | mended for these two: from the height where it met them | `struck` in `Guitar.h`, `Cello.h` |
| R5 crowded pegs | mended: the view closes in, then the hand chooses | `ui/table/grip-hand.js` |
| R5 the clavinet asks the piano for positions | mended | `ui/table/piano-hand.js` |
| R5 guitar strings cannot be plucked | mended, and the cello's | `wires` in each look; `hand` in each engine |

## The second reader's points

Read from an earlier state of the branch, so several were already mended. Each was looked up in the code first.

| Point | | |
|---|---|---|
| 1 cello strings end at the nut | already mended | `pegAt` |
| 2 pegs alternate sides | already mended: C and G on one side, D and A on the other | `pegAt` |
| 3 four equal strings | already mended | `THICK` |
| 4 the bow comes from the wrong side | true, mended: from the player's right, frog, arm, post and guide | `SHOULDER`, `frog` |
| 5 the red hand floats, one finger moves | true, mended: it hangs from the post by two rods, comes from the player's left, and the finger that goes with the note comes down. The old one also landed 1.9 cm beside its place | `POST`, `k.f` |
| 6 purfling, tailgut, corners, spike | purfling and tailgut added, corners were there. The spike stays at 10 cm: a real one slides in and out, and this cello is held at the neck | `purfling`, `gut` |
| 7 outer guitar strings through the lower posts | already mended: each has its own roller, the outer ones nearest the nut | `row`, `rollAt` |
| 8 a plank for a head | already mended | `head` |
| 9 the capo at "Off" clamps the head | true, mended: it lies on the stand's foot | `OFF` |
| 10 no stems; legs in the soundboard | the stems were there. The legs were in the wood, and now stand on it on felt | `feet` |
| 11 the wobble uses `t.secs` | not true now: how far a string or the top moves is what the engine says sounds, and it is still in silence | `sings`, `hum` |
| 12 100 Hz for every string | true, and now each has its own, but nothing in `Guitar.cpp` reads it, so it was never heard | `done` in `Guitar.h` |
| 12 one screw on all six strings | already mended | `GAPS` |
| 12 a mass behind the finger acts | not true: `Guitar.cpp` skips it (`x >= .995`), and `Walls::set` in `Deeds.h` does for the cello | |
| 13 the guitar's false way in | true, mended: the line is gone. A cord tied to it in a saved song has nowhere to go now, and never made a sound | `guitar/thing.spl` |
| Ruin: an axe does nothing | true, mended for both | `Broken.h` |

**What breaks.** An axe on the head makes the pegs slip and takes a string. On the body it splits the box: the cello loses its low notes there, and the guitar's
air comes out sooner. The tuning machine now finds the pegs: tightened four semitones over its note, a string snaps. A snapped string's notes go to the next
string that has them. It is all whole again when the song begins again. `tests/table/broken.test.mjs`.

## The sound

**Cello.** Speed, force and place wander and swell through a long note. The bow slows to turn, and starts again with a little more force. Vibrato
sets in late, and its rate and depth drift. The tone goes through 343 fitted modes of a cello's body, and the open strings nobody holds ring along (`Wood.h`).
**Guitar.** Each stroke has its own place, angle, and share of nail and flesh. A finger that shifts is heard a little.

| Measured on the cello | Before | After |
|---|---|---|
| How far each of the first partials moves in a held note, 36 to 57 | about 0.5 to 2 dB | mostly 1.5 to 4 dB |
| How far the tone gives way when the bow turns | not measured | 8 to 10 dB |
| From the start of a note to 10 dB under its top, notes 69 and 81 | not measured | 25 and 20 ms |
| Pitch of a held high note, 69 to 84 | drifts from −12 to +12 cents | mostly 8 to 12 cents flat, within 12 |

Cost of a whole start, measured alone on this machine: cello 8 to 10 % of a core, guitar 3 %.
Six songs of the library that use neither sound the same as before, sample for sample (`tools/engine-same.mjs`).

## The real things

| | Here | A real one |
|---|---|---|
| Cello body, length | 75 cm | [74](https://www.thomannmusic.com/gewa_ideale_vc2_cello_4_4.htm) to [76 cm](https://www.thomann.de/be/gewa_maestro_6_cello_4_4.htm); [an old one, 75](https://emuseum.nmmusd.org/objects/12462/violoncello) |
| Cello string, nut to bridge | 69 cm | 69 to 69.5 cm (the same makers' lists); the old one 71.2 |
| Cello strings C, G, D, A | 1.65, 1.2, 0.9, 0.7 mm | [1.71, 1.17, 0.98, 0.75 mm](https://www.long-mcquade.com/267811/Band---Orchestral/Orchestral-Cases---Accessories/Jargar/Classic-4-4-Cello-String-Set---Medium-Tension.htm) |
| Guitar string, nut to saddle | 65 cm | [65 cm](https://usa.yamaha.com/musical-instruments/guitars-basses-amps/products/classical-nylon-guitars/c-cx/specs.html) |
| Guitar strings, low E to high E | 1.09, 0.89, 0.74, 1.02, 0.82, 0.71 mm | [.043, .035, .029, .0403, .0322, .028 inch](https://reverb.com/item/32869110-d-addario-classical-guitar-strings-pro-arte-normal-tension), which is the same |

These figures come from search summaries of those pages; the pages themselves were not opened. No source was found for the bow's length or the sound hole's width.

## Left

- Nobody has heard it. Whether the cello still sounds like an oscillator, and whether its high notes still sound awkward, needs a listener.
- High notes on the cello stay about 10 cents flat.
- When the first of several screws is taken out of the guitar, the others move over by one gap: the gap goes by their order.
- A peg that slipped or was turned by a machine is heard, but not seen to turn.
- There is no way to mend a broken string by hand while the song plays.
- How loud the splitting and snapping are was set by measured level, not by ear.
- `tests/browser/piano.mjs` does not pass on the machine this was made on. Its first check (900 ms after a touch) finds the view still moving there;
  with a wait for it to stand still, it goes on and stops at the pedal check (line 37). `origin/next` without this work stops at the same line.
