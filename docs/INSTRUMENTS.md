# Making instruments

Paul, 28 December 2026: "We should have one simple pipeline for making an instrument and their 3d models should live with their audio models and physical materials models." And: "work backwards from the idea that we eventually want to make our own instruments not just destroy and smash them. Smashing is a way to learn. But for example it would be interesting to make a bagpipe trumpet. Or an open string 20 foot tall piano. So we want these things to be consistent and remixable as materials and objects and to connect to the sound modeling at a very deep level, not per instrument but per resonator and material."

This is the plan. Nothing has moved yet.

## The rule

**A material and a part make sound. An instrument is only a list of parts, their sizes, and how they are joined.** If the trumpet needs code that only the trumpet has, a part is missing.

    material   brass: density, stiffness, loss, strength, colour, roughness
       |
    part       a tube of brass, 1.4 m, 11.7 mm across, 0.5 mm thick
       |          it rings, it is drawn, it weighs, it dents: all from that one line
    joint      lips held to a mouthpiece, a bridge glued to a front
       |
    instrument a trumpet

## Materials

One table, `ui/table/materials.json`, 44 entries today. An instrument names a material and never describes it. All brass is the same brass. Another alloy is another entry. A finish (lacquer, tarnish) changes the look and hardly the sound. Wood may have a grade, light or dense, from the same table. Change an entry and everything made of it is checked again.

## Parts

| | Parts | Say of them |
| --- | --- | --- |
| **Ring** | string, bar, plate, shell, skin, tube, bell, air in a box | length, width, thickness, tension, taper, material |
| **Play** | bow, hammer, pluck, reed, lips, jet, folds | hair, felt, mass, gap, stiffness |
| **Feed** | bag, bellows, lungs, motor, spring, falling weight | volume, pressure, power |
| **Change** | finger, valve, tone hole, slide, damper, mute | where, how much |
| **Carry** | bridge, post, rim, case, leg, frame | sizes, material, strength |

Every part is five things in one folder: what it says, how it sounds, how it is drawn, what it weighs and meets, how it is hurt.

    parts/string/   part.spl  sound.h  look.js  hurt.h  test.mjs
    parts/tube/     ...
    instruments/cello/      cello.spl  fitted.json  page.json  rooms/  test.mjs
    instruments/trumpet/    trumpet.spl ...

A tube's length and taper give its notes, its walls their ring when hit, its picture, its weight, and how far a brick dents it. A dent changes the taper, so the note changes with no further code. That is why smashing is a good teacher: a part that breaks rightly is a part that is described rightly.

## Joints

Force one way, movement back, in the same sample. A joint makes no energy, whatever is joined to whatever. So anything may be joined to anything, and what comes out is what would. It may be a bad instrument. It will not explode.

## What there is

The modeller ([MODELLER-GUIDE.md](MODELLER-GUIDE.md)) has this shape already: units that ring, units that play, joints of three kinds, books kept on energy. What it lacks:

- Its body takes a material as a slider from skin to metal, not one from the table. Its strings take a weight, not a gauge and a metal.
- Its parts have no picture, no mass and no breaking.
- The good cello, piano and trumpet are not made of its parts. They are closed models, fitted by hand.
- The Room does not play its patches as things that stand there.

## Two instruments that nobody has

They are the test. When both can be written as a page of parts, with no code of their own, the plan has worked.

**A bagpipe trumpet.** A bag under an arm, brass lips instead of a reed, a trumpet's tube and bell, valves, and two reed drones from the same bag. The bag gives way as a high note asks for more, so the drones sag. Squeeze late and they all start in the wrong order.

**A piano twenty feet tall.** Six metres of open string, no dampers. At a grand's tension and gauge the longest would sound some three times lower than on a two-metre string, below hearing, so its strings are thinner, tighter, or played by their upper partials. Long strings are truer than short ones. The frame must hold them, hammers must be thrown six metres up or stand on a ladder, and a brick from the top has time to think.

## Where a cello is now

| What | Where |
| --- | --- |
| Its sound on a track | `src/stellate88/Bowed.cpp`, `BowedModels.h`, `WoodTables.h` |
| Its sound in the Room | `src/stellate88/table/Cello.h` |
| Fitted numbers | `tools/fit/fitted/BOWED.json`, `tools/pluck/fitted/cello.json`, `tools/model_lab/fit_cello.py` |
| Shape, weight, breaking | `ui/table/things/cello/thing.spl` |
| How it looks | `ui/table/things/cello/look.js` |
| Its page and first room | `ui/table/things/cello/page.json`, `start.json` |
| Tests | `tests/table/cello.test.mjs`, `tests/cello-contact.cpp` |
| Its page in the Synth Book | `ui/synthbook/{records,shapes,heard}` |

Two sounds, three fitters, and its size written down more than once. A change to the wood changes the picture and the breaking, not the note.

## One command

    node tools/instrument.mjs new violin --like cello
    node tools/instrument.mjs violin            every step that is out of date
    node tools/instrument.mjs violin --from fit
    node tools/instrument.mjs                   the list: what each one has and lacks

| Step | Does | Passes when |
| --- | --- | --- |
| **say** | reads `violin.spl`, puts its parts together | every size and material is known, every joint holds |
| **fit** | measures real notes, fits what is left open | within 3 dB on brightness, flicker and grain; in tune to 3 cents |
| **build** | engine | same with any block size, after a jump, on repeat |
| **look** | pictures, desk and phone | nothing floats, crosses or is cut off |
| **break** | throws a coin, a ball, a brick, a piano | the sound changes, pieces lie still in two seconds, it can be mended |
| **cost** | plays it, and five of it | under its share of a core |
| **hear** | blind, twice, order mixed, against the last one | not worse in either |
| **review** | the two models that did not make it | no real fault left |
| **keep** | list, library, page | |

A step runs again only when something it reads has changed. It stops at the first that fails and says why. A person listens last.

## Order

1. The two pieces of work now on the piano and the cello land first, so that nothing moves under them.
2. **Materials in the sound.** The modeller's string, bar, plate, tube and body take real sizes and a name from the table. Checked against known notes: a brass bar of this size sounds that.
3. **Parts whole.** String and tube first: sound, picture, weight, hurt, in one folder each. The two test instruments are tried here, rough, to see what is missing.
4. **The Room plays an instrument made of parts,** and one can join and part them by hand.
5. The cello is made again of parts. It replaces the old one only when it is not worse, blind. Then violin, viola, double bass: the same page with other numbers.
6. Tubes: trumpet, horn, tuba, trombone. Bars, skins, the piano last.
7. A closed model goes when its successor wins. Until then it stays and plays.

The deep parts cost more to run than a closed model. A track may use a cheaper drawing of the same instrument, made from the same page, when it cannot hear the difference.

Machines, films and rooms stay where they are. This is for instruments and singers.
