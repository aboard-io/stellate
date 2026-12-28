# One instrument, one folder, one command

Paul, 28 December 2026: "We should have one simple pipeline for making an instrument and their 3d models should live with their audio models and physical materials models."

This is the plan for that. Nothing has moved yet.

## Where a cello is today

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

## Where it will be

    instruments/
      materials.json          every wood, metal, skin, gut: density, stiffness, loss, strength, colour, roughness
      families/bowed/         what a family shares: the bow, the string, the bridge, the player's arm, the way a box breaks
      cello/
        cello.spl             what it is. The one place for its numbers
        sound.h               only what is its own: most instruments need none
        look.js               drawn from cello.spl's sizes and materials
        fitted.json           what was measured: values, what they were measured on, the licence
        page.json             few words, range, a phrase to try
        rooms/                rooms to begin with
        test.mjs              its phrase, its breaks

The recordings stay on the machine that measures, never here.

## `cello.spl` says it once

Strings (length, gauge, tension, material), body (plates, sides, thickness, wood), what holds what, what breaks and which way the grain runs, where it is played, its range, its dials. From that come:

- **the note**: string and body models take lengths, masses, stiffness and loss from the same numbers
- **the picture**: the same sizes and materials
- **the physics**: weight, collisions, strength, pieces
- **the damage**: a broken part leaves all three at once

Fitting may bend a number that cannot be measured, such as a varnish's loss. It is then in `fitted.json` with its reason, and never in two places.

A track and the Room play the same instrument. On a track it stands alone in still air.

## One command

    node tools/instrument.mjs new violin --like cello
    node tools/instrument.mjs violin            every step that is out of date
    node tools/instrument.mjs violin --from fit
    node tools/instrument.mjs                   the list: what each one has and lacks

| Step | Does | Passes when |
| --- | --- | --- |
| **say** | reads `violin.spl`, writes what engine and page need | sizes, weight and materials agree with each other |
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
2. `tools/instrument.mjs` with the list, and **say** over today's folders.
3. The cello moves whole and gets one sound. It must sound the same or better, blind.
4. The violin is made by the command alone. Whatever needed a hand is a fault of the pipeline: mend it there.
5. Double bass, viola, trumpet, upright piano. Then the rest of the Room's instruments move, a family at a time.
6. The old folders and fitters go when the last one has left.

Machines, films and rooms stay where they are. This is for instruments and singers.
