# Round 2: the ground, the piano's machines, the roll, the throwing and the ruin

What was found ([ROUND-2.md](ROUND-2.md)) and what became of it. "Seen" is in the pictures, "tested" has a test that looks for it. Nobody who built this can hear:
the sound was measured, and has still to be listened to.

Pictures: [desk](piano-machines-desk.jpg), [near](piano-machines-near.jpg), [phone](piano-machines-phone.jpg). The near one was held still at the moment the axe lands.
To listen: `S88_ENGINE_DIR=build/mine node tools/listen/piano-machines.mjs`. `dry-piano` is the piano alone; `vindictive-chain` is the chain.

## R1

| | | |
| --- | --- | --- |
| 3 | the brick is a blue rubber, and wood to the engine | mended: clay, three holes, a blue band, and hard as stone. Seen |
| 5 | gears, and nothing between them and the work | mended: `works.js`. Each roller lies on its snail all the way up. Tested |
| 7 | whole tools are blue | mended for these six: blue is the grip, the tee, the ring, the loop, the lever and the knobs. Seen |
| 1, 2, 4, 6 | other instruments | not these files. `near` is written for the piano and its five machines; the camera that goes there is `table-strings-2`'s. Its sums were tried on all six at 1440 and 390, beside a piano. The mallets' and the anvil's show what drives them, not where they land: that is as far away as they are set to reach |

## R3

| | | |
| --- | --- | --- |
| a blow loses the height of what it met | mended | `World::meet`, `Met`, `Thing::face`: the surface, the place, the normal, the lid and the lean. The old call works. Tested |
| mallets | mended | a height for each, heads as wide as what they are of, pins, shoes and rods. Tested |
| axe | mended | a closed wedge of 11 cm, its edge on the surface, the carriage there before it falls. The edge is tested |
| tuner | mended | real pins, one after another, each string its own; it turns by what it says, then the string is plucked. Tested |
| anvil | mended | the rope goes all the way, it hangs clear of its jib, and it lands as fast as it was wound high. Seen; the jib and the landing are tested |
| boot | mended | full size, its toe stops at what it meets, and it reaches no farther than it is drawn. The toe is tested |
| paper roll | mended | 28.6 cm of paper, spools that turn by how thick they are. Seen |
| an anvil cannot break a leg | mended | part of a heavy blow from above goes to the nearest leg. Tested |
| *found while mending* | mended | the axe's haft, the mallets' arms and the tuner's beam went through the piano's rim. Tested |

## R4

| | | |
| --- | --- | --- |
| 1 | saved ruin comes back otherwise | mended: which strings, and each one's own tuning. Tested |
| 2 | wear is dropped for lack of room | mended: room for all of it, legs and board first. Tested |
| 3 | a snapped string's whistle cancels itself | mended: the piece that whips is told at once, and is left alone until it lies. No test, and nobody has heard it |
| 10 | overlapping blows lose their softness | mended in `Press.h` |
| 11 | blows ignore their sample | mended for the piano. The snare, marimba and clavinet are `table-struck-2`'s |
| 14 | one throw disturbs another | mended: each has its own time, and `reset` lets go of the keys. Tested |
| 15 | an axe cuts with its back | mended: only its edge, and only as it closes. Tested |
| the roll | a key past the end | something upstream does stop it (the song's own check of a hole); the engine now checks as well. Tested |
| the roll | a long note is looked for again and again | mended: `Paper` goes on from where it was. Tested |
| *found while mending* | mended | a worn piano grew slower the longer it was played, up to nearly two cores with almost nothing to hear: values too small to matter were kept. Now 7 to 33 % of one |
| 4 to 9, 12, 13 | other instruments | not these files |

## R5

| | |
| --- | --- |
| a cancelled drag of the paper leaves its speed behind; two fingers fight over it | mended: one finger has it, and lets go of it whatever ends the touch. The drag itself is tested in the browser, the second finger and the cancel are not |

## The second reviewer

| | | |
| --- | --- | --- |
| 1 | a key past the end of the paper | was mended in the first commit |
| 2 | an axe goes back before its rail begins | mended. Tested. The tuner's could not: it counts from nothing |
| 3 | too many spots in a clarinet or trombone | not so: `Deeds::MOST` is 12, and so is `MOST_LAID` (`Deeds.h`, `Thing.h`). The one spot more, the marbles', asks first |
| 4 | a loop adds up the ruin, and a jump does not | mended: a round begins as the song says, as [TABLE.md](../TABLE.md) has it, and so do the machines' slips. Tested |
| 5 | a jump does work that nobody hears | mended: the strings, the lid's and the arms' heights are caught up once. 1.26 s to 0.73 s for bar 60 of the waltz. Most of what is left is the Table's own dials (`aim`) |
| 5 | a long pedal hole makes the roll slow | was mended in the first commit |
| 6 | a second soft blow | was mended: four may press at once. Only a fifth folds up the oldest |
| 7 | a blow goes through the lid | was mended: the lid is hit and sounds. It cannot break |
| 8 | the waltz's mallets miss their notes | mended: they and the axe have changed places, and all that have pins find theirs. One that finds none no longer says its note. Tested |
| 9 | broken strings are ribbons | was mended |
| 10, 11 | blue tools, no clockwork | was mended |
| 12 | the tuner's beam; pins not seen | mended: over the desk; pins are drawn as soon as the strings are. It finds pins whether they are drawn or not |
| 13 | the paper stops after a cancel; the anvil falls at -1 | was mended |
| 13 | across on the boot turns its toe | mended: how far it reaches |
| 13 | on a phone the camera's buttons lie over the paper | left: they are `page.js`'s |
| the tray | takes the pointer itself | mended: a throw goes through `ui/kit/hold.js`, so Escape or a second finger puts it back. Tested. The piano's keys (many fingers), its strip (only the view) and the second finger's own control in `page.js` stay as they are, and are counted in `tools/pointer-places.json` |
| wild enough? | tanks that crack, pieces that fly off | not done. An instrument that wants to break answers `Thing::struck` (TABLE-THINGS.md, "A blow"), and can use `w.pour`, `w.letGo` and `w.knockAt` |

## What was heard

| | what is done | measured |
| --- | --- | --- |
| 1. everything has a pitch | `Rough.h`: three to eleven uneven touches into short, crowded modes from 158 Hz up. Loose parts hop until they lie. The iron plate clanks for a quarter of a second, and no longer rings for one | a blow on the case: no line stands more than 26 dB out of the rest, and over half of it lies between 160 and 1000 Hz. Between two hops there is nothing, so it is no hiss. Tested |
| 2. nothing answers | the paper slips and catches up; the machines sag and catch up; a loose one loses a tooth | tested, all three |
| 3. blows are alike | no two contacts are the same; `LOOSE` changes how hard as well as when | tested for the contact |
| 4. a high tone hangs on | the top strings, which have no dampers, are no longer set going by a fall or a loose end | after a fall, 0.25 to 1 s: a line of 64 dB at 2759 Hz before, none over 1500 Hz now. Tested |
| 5. a machine stops dead | each runs on, slower and slower, for half a second to a second and a half | tested |

## R6

*The vindictive piano* is under Start from. `tests/table/vindictive.test.mjs` holds the order: four bars whole, chops that set off nothing, then string, boot, anvil, tuner.

## Left

- **How it sounds.** Every number above is a measurement. Whether it is a good disaster is for ears.
- **A quarter of a core.** The vindictive piano stays under it but for some bars after the leg goes (33 %, on this shared machine). The waltz does not, and did not before: its pedal is down nearly all the time.
- A second, impatient blow close after the first is not there. The spacing is uneven only where `LOOSE` is.
- What already lies on a piano when its leg goes stays at the height where it lay.
- `Pins.h` still looks for each pin's neighbours as it goes by (48 at the most).

## Lines in files that others share

`World.h` (`Met`, `meet`, `pins`, `floor`), `Thing.h` (`face`, `pins`, `Blow::key` and `string`), `Tabletop.cpp` (the floor's own contact), `Press.h`, `PreparedRuin.*`, `ui/room-parts.js` (loads `works.js`), `tests/table/drawn.mjs`.
Every old call works as it did.
