# The cello, the guitar and the ground: round three

What was found ([table-a.md](../round-3/table-a.md), [table-b.md](../round-3/table-b.md)) and what became of it. *Mended* was looked up in the code
first. *Not so* has the line that shows it. *Left* says why, and whose it is. The round before: [ROUND-2-strings.md](ROUND-2-strings.md).

Pictures: cello [desk](cello-desk.jpg), [near](cello-near.jpg), [phone](cello-phone.jpg); guitar [desk](guitar-desk.jpg), [near](guitar-near.jpg),
[phone](guitar-phone.jpg). To listen: `node tools/listen/strings.mjs`. **Nobody has listened to any of it.** What is said of the sound was measured.

## New: they hear

Any thing may hear what sounds near it, tied or not: `World::heard`, five lines in [TABLE-THINGS.md](../TABLE-THINGS.md). The microphones go on hearing
only the untied ones. The cello and the guitar answer with every string that nothing damps, at its partials, and with the body, broad and short
(`Strung.h`). A finger, the bow, a palm, the mute, a cloth and the capo stop them. A string that answers is seen to move.

| One note at the string's pitch, how loud it goes on after | open | a finger on it | damped | let down |
|---|---|---|---|---|
| cello, its A string | -43.8 dB | -74.4 | mute -81.2 | -69.6 |
| guitar, its A string | -42.5 dB | -77.6 | palm -87.7, cloth -86.9 | |

From 240 cm off they get about 11 dB less than from 60. Six of them in a ring, at their loudest, die away. `tests/table/hearing.test.mjs`.

## The ground

| Finding | | Where |
|---|---|---|
| Only one instrument on a Table tells its picture its small numbers | mended | `also` in `Tabletop.cpp`'s status |
| An edit reads the whole roll again, and makes the note that begins then too loud | mended | `PianoRoll.h` |
| Two blows on one bar in one step: the first comes too early | mended in `Played.h`. The clavinet has its own copy: struck | `Played.h` |
| A jump takes over the keys too late, and uses up what was thrown | mended, no test of its own | `Tabletop.cpp` |
| Phone: the things to throw lie over the near view, and "Way out" over them | mended | `ui/table/page.js`, `tests/browser/near.mjs` |
| (found on the way) two names of what is out of sight lie on each other | mended | `targets` in `page.js` |
| `Pins.h` does 48 x 48 at every step | not so: the inner loop runs only for a pin that can fall in this step | `Pins.h`, `pass` |
| A seek does all its steps in one callback | **left**, measured below | `Tabletop.cpp` |

A cold seek to the end of a start, in one callback: ruin 761 ms, drone-clock 305, vindictive 200, airbed 47, trombone-water 43, marimba-clay 43, cello-saw 17,
piano-prepared 5. After one pass the kept places make it short. To spread it over callbacks would make an export wrong, since the Table is not told that it
is one. That has to come first.

## The cello

| Finding | | Where |
|---|---|---|
| High up, the bow is drawn beyond the finger | mended: a share of the string that is left, as the sound always had it | `place`, `meets` |
| The finger is 1.9 cm below the bend | mended | `tests/table/strings-look.test.mjs` |
| The bow is turned by 90 degrees | mended: the stick is over the hair and leans to the fingerboard | `LEANT` |
| The bridge is squat, the corners are fins | mended: full height, two feet, a heart and two kidneys; softer corners | `UP`, `slab`, `wide` |
| A blue frog that does nothing; the saw's guide is not there and can be dragged | mended | `clasp`, `grips` |
| Whole pegs, mute and pencil are blue | mended: the part that is taken hold of | `thumb`, `tab`, `band` |
| Plucked again, a string starts from nothing | mended: it goes on from where it was, 2 ms | `anew` in `Cello.h` |
| A plucked string does not know of the pencil | mended | `plucks` |
| A blow in silence is not counted (guitar too) | mended | `knocked` |
| The clock is 16 times too slow (guitar too) | mended | `clock` |
| "Three teeth" | mended: two | `page.json` |
| High notes are about 10 cents flat | **not so**: notes 69 to 84 are within 4 cents, most within 1, with vibrato at 0 and at 35, before and after | measured by phase |
| Silent after a jump into a held note | the code would do it, but the transport lets go of all keys at a jump, so it could not be brought about from the page. Mended all the same, no test | `starts` |

## The guitar

| Finding | | Where |
|---|---|---|
| Six fingers melt into four | mended: thinner, and nearer their own strings | `REST`, test as above |
| It is heard before the finger lets go | mended: the picture is at the slip when it is heard | `q.go`, test as above |
| At high frets the fingers pluck beyond the string | mended in the picture. The sound never went past its middle | `standsAt` |
| The buttons float beside the head | mended: behind it, each on its worm | `peg`, `worm` |
| Rails end in the air | mended: held at both ends and in the middle, one for each finger, so no two carriages meet | `railAt`, `runs` |
| Take out a screw and the others change strings | mended: each keeps its place, and the next takes the free one | `nth`, `tests/table/guitar.test.mjs` |
| Whole capo, screws and cloth are blue | mended | `lever`, `head`, `tag` |

## Joined with `next`

`next` had gained cellos and guitars that break, a bow from the other side and a hand on rods. All of that is kept. Two mends of one fault were made
one: the finger beside its place, and the lines along the cello's edge. A string that has snapped answers nothing (no test of its own).

## Left, and whose

- **Struck:** the snare, the marimba and the clavinet read `q.at` where a blow met them at `q.met.at`; the clavinet's own copy of the two blows in a step.
- **Winds:** the hammer goes on after Stop; held notes in a silent jump; a third quick note cuts off the first.
- **Piano:** throws taken for a blow on the case; a throw that loses its time; a fast slide over the keys misses some (`piano-hand.js`).

## Doubts

- How loud an answer should be was set by measured level. An ear may want more or less.
- A guitar string that is held at a fret answers at the fretted note. That is how it was read, not something found in a book.
- The mute stops the cello's strings, not the answer of its body.
- A microphone does not know which way a bell points. Only a thing that listens does.
- That nothing is spent where nobody listens is to be seen in the code. It was not measured.
