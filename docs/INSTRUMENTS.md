# Making instruments

Start with an instrument that already plays. Change one part, then compare its sound, mass and movement against the original. The part list, fitted reference and Room files belong together under `instruments/<id>/`.

- **Change a material or dimension.** Follow the steel marimba example below.
- **Add a family or a new part.** Follow the oboe walkthrough, including the reference measurements and merge instructions.
- **Connect sound generators without building a Room object.** Use [BUILT](INSTRUMENT.md) for a graph of physical parts or [NET](MODELLER-GUIDE.md) for a patch of units.

The part lists here use the instrument compiler’s line format. They share the `.spl` extension with Stellate scripts. Run them with [tools/instrument.mjs](../tools/instrument.mjs).

## Remix a fit

A variation needs one file. For example,
[`instruments/steel-marimba/steel-marimba.spl`](../instruments/steel-marimba/steel-marimba.spl)
contains the whole instrument.

```text
use marimba
set notes of=springSteel
set pipes length=.76
room
```

`use` borrows the parts, joints and frozen reference. `set` edits one id
or all members of a named bank. `remove` takes one out. Reconnect any
dependent parts before assembly. `room` asks the generator for a standard
player, controls and page. A local `room/thing.spl`, `room/page.json` or
optional `room/start.json` takes precedence. Step 4 creates editable Room sources. Step 5 publishes them.

A second `fit` after `use` keeps the parts and changes the preset. For
example, [upright bass](../instruments/upright-bass/upright-bass.spl)
starts with the following lines and then replaces the player.

    use double-bass
    fit guitar upright-bass via=bowedneck

Check which preset the stock comparison names. Without that second line
it would compare against the borrowed sound.

[Plucked cello](../instruments/plucked-cello/plucked-cello.spl) keeps all six
guitar gauges and the pick, changes the board and scale, and exchanges the
headstock for a scroll. [Wood hoop snare](../instruments/wood-hoop-snare/wood-hoop-snare.spl)
changes the head and both rims. Run `S88_ENGINE_DIR=build/next node tests/instruments/remixes.test.mjs`
for the acoustic comparisons after building there.

## Build from a sketch

Run `node tools/instrument.mjs "path/to/my sketch.spl"` for an unregistered
Room assembly. Both relative and absolute paths work. A bag with two
drones can feed the lip player of a brass instrument.

    fit trumpet
    lips player
    bag stock feeds player radius=.075 length=.22
    tube tenor after stock length=.368
    tube bass after stock length=.736
    mouthpiece cup after player
    tube lead after cup
    slide bow after lead
    valve third after bow number=3
    valve second after third number=2
    valve first after second number=1
    tube tail after first
    bell flare after tail

The [open piano](../instruments/open-piano/MEASUREMENTS.md) gives a complete
`fit upright` example. The optional `via=windbow` and `via=bowedneck`
selectors share a builder across instruments with different voices.
On a bank, `scale=geometric` interpolates from `length` to `endLength`
by equal ratios. Other fields still interpolate in equal steps.

## How an instrument stands in the Room

`assembleRoom` fits a [holder](../parts/holder/part.mjs) after the family
has built its playing mechanism. The tool uses the member weights to size
the foot and the instrument's geometry to place the pad. The bow, fingers,
grips and sounding points share the instrument's pose. A hard impact can
release the pad and leave the column and foot together on the floor.

```include
source:room-holder-selection
```

For example, put a violin on a lap support.

```text
use violin
holder lap
room
```

Check the [projected outlines and measurements](HOLDERS.md) when you change the support.

A part or local compiler calls `shop.hold(type, measures)` in metres.
Give it the player's contact (`grip`), its playing height (`height`) and
the point where the pad bears the load (`seat`). Without a grip, height
refers to the seat. The shop already records each solid's outline and
mass. If the call returns true, omit temporary bench supports. A player
with its own endpin, legs or floor frame can omit the call entirely.
See [Holders](HOLDERS.md) for the fields, postures and measurements.

## Add an instrument

Start at the repository root in your own worktree. Use an unused lowercase
hyphenated id. Check both `instruments/` and `ui/table/things/`.
`--room` refuses an occupied Room id. For example, `cello`, `harp` and
`vibraphone` already have their own constructions. The new
[concert vibraphone](../instruments/concert-vibraphone/compiler.mjs)
has a local compiler and uses `fit struck vibraphone low=53`. The
standard brass compiler supplies its own Room interface and lacks the
voices required for automatic page generation. See
[tenor trombone](../instruments/tenor-trombone/compiler.mjs) for a
local compiler that gives an existing preset fitted voices.

The steps below retrace the oboe build. To try the
pipeline with an existing fit, copy the part list first.

    mkdir instruments/study-oboe
    cp instruments/oboe/oboe.spl instruments/study-oboe/study-oboe.spl

Keep `fit woodwind oboe` in the copy. Go to step 4 and use `study-oboe`
in place of `oboe` in the commands. Check the clean fit before changing
a part.

1. Run `node tools/instrument.mjs`. It lists every `instruments/*/*.spl` by
   filename. Look up the source sound in `ui/presets/patches.json` and its
   controls in `src/stellate88/Kinds.cpp`. For a drum also check the
   model kits in `ui/presets/kits.json`. Patches take priority, then the
   first matching model pad in file order. Use `fit drum bongo` or
   `fit drum timbales`. The operator type travels with its wave number. `Oboe, model` has WIND wave 4.
   The compiler reads that wave from the preset. Spaces in the preset name
   become hyphens. Hands have no track preset.
2. Create `instruments/oboe/oboe.spl`. Start with the nearest family example.
   Use clarinet for a reed, flute for a jet, violin for a bow, steel-guitar
   for a pick, melodic-tom for a skin, marimba for bars, celesta for keys
   or tapper for a hand. Start an oboe like this, then add the ports.

       fit woodwind oboe
       frame stand width=0.14 depth=0.14 height=0.02
       tube bore after stand of=grenadilla length=.595 bore=.0042 outlet=.016 wall=.0055 flare=.037 bell=.095
       reed cane after bore blades=2 staple=.047 seat=.027 length=.025 width=0.007 wall=0.0015
       hole l1 after bore at=0.205 diameter=0.0045

   The fit supplies fixed reference measures in metres. Edit the part to
   change the sound. Each row gives type, unique id, joints and fields.
   Defaults come from `parts/<type>/part.spl`. A family can supply its own
   `parts/<family>/<type>/part.spl`. Use `ui/table/materials.json` names.
   Connect parts with `after`, `feeds` or `from nut over bridge to tail`.
   Leave a mallet free. `bank bar notes after stand count=37 endLength=0.21`
   grades lengths. A bank `after notes` pairs by index from zero.
3. For a new wind, drum, string, guitar, struck or keys fit, run this once
   with the stock dimensions. A hand uses its parts directly. Brass keeps
   its existing model references.

       mkdir -p build
       node tools/instrument.mjs --reference oboe > build/oboe-reference.json
       cp build/oboe-reference.json instruments/oboe/fit.json

   The folder's `fit.json` takes precedence over the preset's folder.
   A variation can omit it to inherit the preset's fit. Keep that file
   fixed as you edit the parts. A new small drum gets unity at its own
   radius. Halving the radius later raises it an octave. An in-memory
   `parseParts` sketch with no file freezes its initial measures.

   For winds, edit `low` to the lowest sounding MIDI key (58). Give `grips` one integer
   per chromatic note, at least twelve. Each is a bit mask of closed keys.
   `masks` gives the bits that operate each port, holes first then pads in
   depth-first graph order. A bell branch may precede the main stack.
   Inspect the compiled holes before assigning bits. Repeat bits for linked pads. For example 63 closes six
   keys with masks 1, 2, 4, 8, 16, 32. Adding 64 closes the first octave
   key as well. Out-of-range notes fold by octaves. The remaining values
   freeze the reference including the vent sum. A variation can copy the
   finished SPL, keep `fit woodwind oboe` and reuse that file unchanged.
4. Run `node tools/instrument.mjs oboe`. Check the weight. Then run
   `node tools/instrument.mjs --room oboe` once. It creates a new
   `instruments/oboe/room/` with the player, controls and page. Edit the
   description there. The table generator publishes these files under
   `ui/table/things/`. Existing Room folders keep working.

   For custom construction put `compiler.mjs` beside the SPL. Its exports
   take precedence for this folder only. See `instruments/open-piano/`
   for a complete example. Keep changes to the layout in your own
   compiler. Import `parts/<type>/part.mjs` directly. For a new kind of part
   add a new directory with `part.spl` for defaults and `part.mjs` for its
   shape, solid or group bounds, mass and sound map. There is no registry
   to update. Use `fit <family> <preset>` and export
   `compile(parts, fit, graph, shop)` and `reference(graph, parts, fit)`.
   Import shared parts and helpers. Return `fitted(fit.type, fit.model, ...)` like
   the other compilers. Use x along, y up, z towards you. The shop converts
   metres to centimetres. A box or bounds closes preceding meshes into a
   solid. The first stays on the frame and up to 24 others break away.
   Give moving shapes a channel, a move or pivot in cm, and roll, turn
   or tip in radians about x, y or z. Return travel in `frame(note, force)`.
   The Room scales channels with a short attack pulse. A bow strokes
   once per attack. Sustained hand position needs a separate input.

   * `plank` closes **all** pending meshes with just its own box.
     For a group use `bounds` with points covering the entire travel.
     Compare each resting mesh with its member's solid, then check the
     ends of the stroke. Finite points and visible motion alone can
     hide an undersized solid. Keep `y - h/2 >= 0` for a level box.
   * A lathe defaults to x and a rod to y. For a blue moving part,
     pass `'blue'` to `add`, `rod` or `lathe`. `block` and `shaft` omit
     colour. Weigh a mesh drawn by the lower-level helpers explicitly.
   * `degreeAt(0)` is C. For a manual starting on A (21) or F (53),
     space key i by `degreeAt(low + i) - degreeAt(low)`. A fractional
     degree marks an accidental when the first key is natural.
   * Give each fitted voice a unique `part` for wear. Even one pan
     needs a name per note field, such as `'bowl' + i`. Reusing a name
     overwrites the earlier wear channel.
5. Generate, build and test. Use your own family directory for both
   objects and output. A preinstalled read-only compiler cache may need
   a writable copy under that directory. Set `EM_CACHE` to the absolute
   path of that copy if necessary. Generate the Room files before building
   so the engine and tests agree on the list of things.

       export S88_ENGINE_DIR=build/next JOBS=5
       node tools/table-things.mjs
       node tools/l10n-build.mjs
       node tools/spl_catalog.mjs
       node tools/later.mjs
       sh wasm/build.sh
       node tools/table-things.mjs --check oboe
       node tests/instruments.test.mjs oboe

   Check for the named result `oboe plays, moves and breaks at the Room clock`.
   The runner only registers this test for a native `fitted` entry.
   Missing registration can leave the other tests green. In a worktree
   with linked `node_modules`, the sandbox needs access to the target
   for Fluent during localization and for TypeScript during typecheck.

   Put measured sizes, estimates and links in the instrument’s `MEASUREMENTS.md`.
   A deliberate variation can export `stock(parts)` from its local test
   to restore the borrowed measurements for the clean comparison.
   The test renders both poses, checks the solids and compares the fitted
   patch to the original sample for sample at 17 and 128. It plays the
   Room version at different block sizes and checks the broken joint.
   The test engine runs in the harness. The shipping page still uses
   the engine under `ui/`.
   Put extra tests in `instruments/oboe/test.mjs` or
   `tests/instruments/woodwind.test.mjs`. The runner finds both. Try a
   different wood and a wider outlet in memory, as in the oboe test.
   Check the actual samples and mass.
   To try the track patch or pose from a module in the root use

       import { assemble, readParts, performance } from './tools/instrument.mjs';
       const spec = assemble(readParts('oboe'));
       const { patch, channels } = performance(spec, 64, 1, { bore: .3 });

   Send `patch` to a track and `channels` as `more` to the drawing. A hand
   returns a stroke and null patch. In the Room play keys, throw a heavy
   object, save the damage, then mend it. The hand needs a target. Put
   melodic-tom 31 cm to the right of tapper.
   The broken-joint comparison injects wear. Also test a real impact
   as in [the oboe test](../instruments/oboe/test.mjs). With `table` and
   `start` from `tests/table/harness.mjs`, drop slot zero from 300 cm.

       const song = table([['oboe',400]], [], { bars:8, flings:[[0,100,0,0,300,0,0,0]] });
       const engine = await start(song);
       engine.render(2.5);
       console.log(engine.status().tabletop.bodies, engine.call('tabletopWorn',0,0,0));

6. Keep only your own sources for the merge. Regenerate from the merged
   folders and rebuild as in step 5. This replaces the generated looks, Parts headers, Forms,
   Dials, Kinds, things.js, Fluent messages and catalog. Never merge their
   rows by hand. Leave the shipping engine alone.

The oboe walkthrough took 1 minute 38 seconds on 28 December 2026,
from checking the wave to passing the sound, mesh and fall tests. It
used the review's draft dimensions and an incremental `build/all` build.
Allow time for a full engine build in a new worktree.

## The rule

> Paul, 28 December 2026: "We should have one simple pipeline for making an instrument and their 3d models should live with their audio models and physical materials models." And: "work backwards from the idea that we eventually want to make our own instruments not just destroy and smash them. Smashing is a way to learn. But for example it would be interesting to make a bagpipe trumpet. Or an open string 20 foot tall piano. So we want these things to be consistent and remixable as materials and objects and to connect to the sound modeling at a very deep level, not per instrument but per resonator and material."

Paul, the same morning: "The sound modeling is good so don't redo that. Map to it."

**The sound models stay as they are.** Parts and materials are a layer over them. A part says what it is, how big, and of what. A map says which numbers of the good model that is.

    trumpet.spl   tube of brass, 1.48 m, bell 124 mm across
       |  map
    the sound     HORNS[0].len, BELL_R[0]: already there, in metres
    the picture   the same tube, the same brass
    the weight    the same tube, the same brass
    a dent        the picture and the weight change, and the model is told: narrower here

An instrument as it is now maps to exactly the numbers the model has now, so it sounds bit for bit the same. Only when somebody makes the tube longer or the string of gut do the numbers move, from there.

## What the parts change

A ratio below means current divided by fitted. Wave speed means
√(along / density) from the material table. Each voice has a lowest
key, part id, motion channel, pitch ratio and optional control ratios.
`performance` selects the highest eligible voice, falling back to the
first. It adds 1200 log₂(pitch ratio) cents and multiplies the original
knobs, bounded at 127 for positions and 100 otherwise. At unity it
leaves the entire preset alone. Use one call per note for a changed
instrument. The Room header stores those same controls by voice.

These maps use the models' existing controls. The exponents set the
sensitivity of a control. For example changing a plate affects the
amount of body sound. Its individual fitted resonances stay put.
Finishes, rings, stands and linkages affect drawing, collision or mass.

`Fitted<P>` runs six preallocated voices per layer. Layered presets carry
each active model, level and tuning. BUILT graphs and NET racks are
provisioned before audio starts. The Room mixes the model outputs and
uses its own acoustics. Track inserts and master processing stay on the track. `Actuator<P>` delivers a blow. Both report MIDI note, travel
and joint damage in slots 0, 1 and 2. The drawing expands the first
two through the compiler's frame table. Saved wear uses separate
triples. `fray, index, percent` reduces that voice's gain or stroke,
indexed from zero in voice order. `joint, 0, 3` breaks the instrument
and 4 crushes it. Mend clears both. Offline wear uses a fraction
keyed by speaking part id. Brass has its own slots below.

### Brass

| Part | Trumpet player |
| --- | --- |
| Tube, bell, slide, valves | Path and added lengths, rim radius and inverse bore loss |
| Mouthpiece and lips | Throat × inverse cup × √(inverse depth), lip width |
| Material and wall | Wave speed and thickness set impact ring, stiffness affects dents |
| Bag | Volume, pressure and drone lengths |
| Wear | Joint in slot 5, up to three position and depth pairs from slot 6 |

### Woodwinds

| Part | WIND |
| --- | --- |
| Bore | Inverse length sets pitch. Inlet × outlet × vent ratio, to the 1/8 power, scales BREATH |
| Holes and pads | Vent is Σ(diameter² / distance from mouth). Masks select moving keys |
| Wall and material | √(loss / thickness) scales NOISE |
| Reed | Wave speed × blade thickness / length² scales REED. Blade count and staple set the drawing |
| Jet | Travel length scales JET. √(width) scales LIP for either player |
| Wear | Bore controls gain and player travel |

### Bowed strings

| Part | PHYS |
| --- | --- |
| String | Inverse span × gauge / diameter × √(stock density / density) sets pitch |
| Plates | Each contributes √(wave speed × thickness / area) to BODY (`dens`) |
| Bridge | The anchor after `over` sets the span. Axial stiffness relative to the fit, to the 1/8 power, scales BODY. `seat=1` extends the foot down to the crown |
| Bow | Hair hardness to the 1/5 power scales bow pressure |
| Wear | One voice per string, ascending from the lowest open note |

### Guitars

| Part | GUITAR |
| --- | --- |
| Strings | Same span, gauge and density rule as a bowed string |
| Plates | Same plate and bridge rules, applied to BODY (`snap`). Omit the rib and back for a solid body |
| Pick | Fourth root of hardness scales PICK. Fraction of span from bridge scales PLUCK |
| Wear | One voice per course |

### Drums and percussion

| Part | Preset operator |
| --- | --- |
| Skin | √(tension / (density × thickness)) / radius sets pitch |
| Cymbal | Wave speed × thickness / radius² sets pitch |
| Shell | Loss × height / wall gives relative damping. A cymbal uses its own loss |
| Hoop | Relative material loss times relative cross section to the 1/4 power scales boundary loss. Metal fittings stay metal on a wooden hoop |
| Stick | Hardness to the 1/5 power × damping to the −1/10 power scales STRIKE. √damping drives DAMP where supported |
| Wear | Head or disc controls the stroke and output |

The built kit graphs ship with no position binding. At unity the track
keeps the original graph. Editing hardness binds X to `strike`, with 64 at
the fitted value. Ring loss reduces `unison`, the kit player's ring input.
The Room's HARD dial multiplies that fitted stroke at the next attack.
The snare examples use a 14-inch shell with estimated hardware.

### Mapping controls

Multipliers operate on existing top-level operator controls. A zero
stays zero. Missing controls are rejected even at unity. For example,
PHYS waves 10–12 omit `dens` despite the engine default of 50. The
corresponding bowed fits map stiffness to bow position. Check the
actual operator before choosing a binding. For sustained winds and
organs without a decay control, use the available timbre or drive
inputs. WIND noise and reed hardness do not set envelope release.
The mapper cannot scale a nested envelope.

Check the label of `damp`. On STRUCK, DECAY increases ring time, so
lower material loss raises the value. On HAND and PHYS percussion,
DAMP shortens the ring, so higher loss raises the value.

### Mallets

| Part | STRUCK |
| --- | --- |
| Bar | Wave speed × thickness / length² sets pitch. Lower material loss extends decay |
| Resonator | Clear radius / length scales TUBE on STRUCK models with that input. This controls the contribution of the pipe. The model retains its fitted tube frequency ratio. Inverse material loss to the 0.12 power scales DECAY |
| Mallet | Hardness to the 0.15 power scales MALLET |
| Wear | Each bar and its paired tube use the bar's voice |

### Keys

| Part | STRUCK |
| --- | --- |
| Bar and box | Same rules as mallets with steel and maple references. Frame `clearance` defaults to 15.2 cm |
| Hammer | Felt hardness to the 0.15 power scales MALLET |
| Wear | One voice for each key, hammer, bar and box |

### Hands

| Part | Room blow |
| --- | --- |
| Stick | Density × volume in grams. Soft tips deliver rubber contact, hard tips wood |
| Actuator | Height, reach and travel locate contact. Speed × force × SPEED sets impact velocity |
| Wear | The tip's voice reduces speed. A broken joint stops the stroke |

## Materials

The base table is `ui/table/materials.json`. The SPL names a material.
For new stock, put `materials.json` in the instrument or new part directory.
Supply `materials` and any new `sources` in the base format. Use a unique
lower camel case name with letters only. Omit `number`. Include a `contact`
array in the order used by `Matter.h` (Poisson ratio, strength, split,
toughness, sliding friction, restitution, roughness and grain). Generation
appends entries in folder order, validates sources and writes the C++,
shader and material documentation together.

All brass is the same brass. Another alloy is another entry. A finish (lacquer, tarnish) changes the look and hardly the sound. Wood may have a grade, light or dense, from the same table. Change an entry and everything made of it is checked again.

## Parts

| | Parts | Say of them |
| --- | --- | --- |
| **Ring** | string, bar, plate, shell, skin, tube, bell, air in a box | length, width, thickness, tension, taper, material |
| **Play** | bow, hammer, pluck, reed, lips, jet, folds | hair, felt, mass, gap, stiffness |
| **Feed** | bag, bellows, lungs, motor, spring, falling weight | volume, pressure, power |
| **Change** | finger, valve, tone hole, slide, damper, mute | where, how much |
| **Carry** | bridge, post, rim, case, leg, frame | sizes, material, strength |

Each part supplies drawing, collision bounds and the material response.
The family compiler places parts and connects their controls. A bridge is
an `anchor` in SPL, a membrane is a `skin` and a resonator tube is a
`resonator`. A key, hammer and wire or bar can contribute corners to one
breakable member. The hammer selects its orientation at the hinge.
The tube module handles both hollow profiles and swept paths. The same motion is used on a standing
instrument and on a piece that has broken away.

## Joints

Force one way, movement back, in the same sample. A joint makes no energy, whatever is joined to whatever. So anything may be joined to anything, and what comes out is what would. It may be a bad instrument. It will not explode.

## Two variations

`bagpipe-trumpet` feeds the original trumpet and two stopped pipes from
one bag. The Room tests measure the pressure change and both drones.
`open-piano` borrows Grand piano and uses 61 exposed steel strings.
Each is 6.096 m long against a common 2 m reference. At fixed tension
and gauge A4 moves from 440 to about 144 Hz. The test checks that
frequency in both the track and Room samples.

The track regression hashes in `tests/instruments/baseline.test.mjs`
come from the engine before round four. To check what the Room passes
to a non-bowed model with the native maths archive built, run

    c++ -std=c++17 -Ithird_party/box3d/include tests/fitted-controls.cpp \
      build/native/libs88_musl_math.a -o build/fitted-controls
    build/fitted-controls

## The existing bowed cello

The plucked variation borrows the dimensions of this Room body. The
original bowed player still has its own construction.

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
