# Making instruments

Paul, 28 December 2026: "We should have one simple pipeline for making an instrument and their 3d models should live with their audio models and physical materials models." And: "work backwards from the idea that we eventually want to make our own instruments not just destroy and smash them. Smashing is a way to learn. But for example it would be interesting to make a bagpipe trumpet. Or an open string 20 foot tall piano. So we want these things to be consistent and remixable as materials and objects and to connect to the sound modeling at a very deep level, not per instrument but per resonator and material."

## Add an instrument

Start off the shelf. Copy `instruments/clarinet/clarinet.spl` for an
oboe, or `instruments/violin/violin.spl` for a viola. Name the new
folder and file alike. Keep the Room originals in place.

1. Find the operator and wave in `src/stellate88/Kinds.cpp` and the
   matching `<name>, model` patch. Add the wave to `models` in
   `tools/instruments/woodwind.mjs` (oboe, WIND 4) or `string.mjs`
   (viola, PHYS 10). Begin the file with `fit woodwind oboe` or
   `fit string viola` and add `length=` in metres. Use the fitted
   bore length or vibrating span. Brass also accepts `fit trumpet`.
2. Each line is a type, a unique id, joints, then `field=value`.
   Defaults live in `parts/<type>/part.spl`. Use material names from
   `ui/table/materials.json`. Declare other words in the family's
   `enums`. Positions can be signed. Give a string its original
   stock and gauge as well as its present material and diameter.
3. Join with `after` or `feeds`. Use `from peg over bridge to tail`
   for a string. Leave a bow or mallet free. Missing ends and cycles
   fail the build. For a row, follow the marimba example.
   `bank bar notes after stand count=37 endLength=0.21` graduates
   length. A second bank `after notes` pairs by index, starting at 0.
4. Adapt the family geometry and fingering. An oboe needs a cone,
   paired blades and its own keys. Scale both plates for a viola.
   Work in metres, x along, y up, z towards you. The shop converts
   to centimetres. A box closes the preceding meshes into one solid.
   The first stays put. Group the rest into at most 24 pieces.
5. Give moving shapes a channel and a translation or pivot and roll.
   Return those channels from the family's frame. Keep pitch ratios
   at one for the original sizes. Pass damage by speaking part id,
   from 0 to 1. Keep live Room wear slots clear of motion slots.
6. Try a note from a module at the repository root.

       import { readParts, assemble, performance } from './tools/instrument.mjs';
       const a = assemble(readParts('viola'));
       const { patch, channels } = performance(a, 60);

   Use the patch on a track and channels as `more` for the drawing.
   Add a row to `tests/instruments.test.mjs`. Compare clean samples
   at both block sizes. Change one measure and check sound and mass.
   Inspect both poses from three sides. Check the ends of travel.

       export S88_ENGINE_DIR=build/all JOBS=4
       sh wasm/build.sh
       node tests/instruments.test.mjs
       node tools/table-things.mjs --check
       npm run typecheck

Registration is separate. A Room thing needs its own player,
controls and saved wear. Run `standard()` when it joins the shelf.

## The rule

Paul, the same morning: "The sound modeling is good so don't redo that. Map to it."

**The sound models stay as they are.** Parts and materials are a layer over them. A part says what it is, how big, and of what. A map says which numbers of the good model that is.

    trumpet.spl   tube of brass, 1.48 m, bell 124 mm across
       |  map
    the sound     HORNS[0].len, BELL_R[0]: already there, in metres
    the picture   the same tube, the same brass
    the weight    the same tube, the same brass
    a dent        the picture and the weight change, and the model is told: narrower here

An instrument as it is now maps to exactly the numbers the model has now, so it sounds bit for bit the same. Only when somebody makes the tube longer or the string of gut do the numbers move, from there.

| Sound model | Says already | The map adds |
| --- | --- | --- |
| Brass | length, bell, bore losses, breath | which piece of tube is which, metal, thickness |
| Bowed | string and hand, a fitted body | size and wood as a change from the fitted ones |
| Struck, plucked | keys, strings, hammers | length, gauge, metal as a change from the fitted ones |
| Reeds | bore and holes | the same tube, drawn |

**A change is a ratio.** A fitted body has 181 resonances from a real cello. Twice the size moves them all down an octave. Denser wood moves them by the root of stiffness over density. The fit keeps what makes it a cello.

A new instrument joins good models at their ends: the trumpet's lips and tube on a bag, the grand's strings and hammers at three times the length.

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

## What is missing

- The good models are closed: lips, tube and bell are one thing inside the brass model. To put a bag on it, its breath must be an input that something else can feed. It nearly is.
- No model reads the materials table, except some of the Room's things.
- Sizes are written once for the sound and again for the picture.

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

## Proposed commands

    node tools/instrument.mjs new violin --like cello
    node tools/instrument.mjs violin            every step that is out of date
    node tools/instrument.mjs violin --from map
    node tools/instrument.mjs                   the list: what each one has and lacks

| Step | Does | Passes when |
| --- | --- | --- |
| **say** | reads `violin.spl`, puts its parts together | every size and material is known, every joint holds |
| **map** | ties sizes and materials to the sound model's numbers | the instrument as it is sounds exactly as before |
| **build** | engine | same with any block size, after a jump, on repeat |
| **look** | pictures, desk and phone | nothing floats, crosses or is cut off |
| **break** | throws a coin, a ball, a brick, a piano | the sound changes, pieces lie still in two seconds, it can be mended |
| **cost** | plays it, and five of it | under its share of a core |
| **hear** | blind, twice, order mixed, against the last one | not worse in either |
| **review** | the two models that did not make it | no real fault left |
| **keep** | list, library, page | |

A step runs again only when something it reads has changed. It stops at the first that fails and says why. A person listens last.

## Order

1. **The map, for one instrument: the trumpet.** Its model has its length and its bell in metres, and it has no picture yet, so it gets one from the same numbers. It must sound exactly as before.
2. The other brass, by the same map: other lengths, the same brass.
3. The Room's cello, piano, guitar and trombone get their one description. Nothing in their sound moves.
4. Violin, viola, double bass: the cello's parts at their own sizes, each with the sound it has on a track.
5. Then change one thing at a time and listen: a longer tube, gut for steel, a bell of glass.
6. The bagpipe trumpet and the tall piano, from the brass model and the grand.

Machines, films and rooms stay where they are. This is for instruments and singers.
