# One physics for everything in the Room

One engine owns every body: its mass, shape, touch, friction, joints, motors and falls, in the browser, in a plug-in and in an export. What
vibrates stays ours. The engine says who touched whom, where, how hard, how fast it slid and when, and that is what our strings, skins, bars and boards get.

## The choice: Box3D 0.1.0

C17, MIT, by the author of Box2D. In `third_party/box3d`, with a few lines changed ([its README](../third_party/box3d/README.md)).

Six scenes, the same for each engine, 500 steps a second, sizes in centimetres and grams (`tools/physics-trial`). Emscripten 7.0.4 and clang 18, one thread, no fused
multiplying. Times are microseconds for one step in WebAssembly in node, native in brackets, on a shared Linux machine: good for comparing, not for promising.

| | Box3D 0.1.0 | Jolt 5.6.0 | Bullet 3.25 | ReactPhysics3D 0.10.2 | Rapier 0.36.1 (Rust) |
| --- | --- | --- | --- | --- | --- |
| Licence | MIT | MIT | zlib | zlib | Apache-2.0 |
| Added to the wasm, kB (zipped) | 382 (161) | 1226 (311) | 357 (148) | 533 (186) | 1574 (645) |
| Memory in these scenes, MB | 0.9 | 5.0, of which 4 a buffer we chose | 4.7 | 5.1 | 1.1 |
| Chain of 52 links, two wheels, crank and beater | 188 (126) | 219 (146) | 246 (192) | 271 (151) | 727 (166) |
| 60 marbles on a drum | 26 (15) | 22 (14) | 113 (112) | 42 (31) | 92 (18) |
| 40 boards, 66 bonds, a hammer | 34 (19) | 60 (43) | 126 (113) | 70 (39) | 270 (77) |
| Every place of every step the same, native and wasm | all six | all six | four of six | all six | all six |
| Steps in which it asked for memory | seldom, as its lists grow | most, of its allocator | some | none: pools | all |
| Memory can be ours | yes | yes | yes | yes | in Rust |
| A touch tells: point, normal, speed, slide | yes | yes | yes | yes | yes |
| and its impulse | yes, solved | only an estimate, before solving | yes, solved | no: it is private | yes, solved |
| A joint tells its load | force and torque | force and torque | force and torque | force and torque | force and torque |
| The lid falls on its prop and lies still | yes | yes | yes at 500 a second; at 1000 it burst its hinges | hinges did not hold | yes |
| The chain stays on its wheels | yes | yes | no | hinges did not hold | no |
| A stick bounces to rest | 11 blows, 0.60 s | rattles until 1.0 s | never still | never still | rattles until 2.9 s |
| 9 kg axe at 12 m/s on 2 mm; marble at 20 m/s | both stopped | both stopped | the marble went through | the marble went through | both stopped |

What decided it:

- **It is right where we can check it.** The lid reaches its prop at 2.34 rad/s, where a rod would come at 2.29. A marble of 5.36 g at 20 m/s that keeps 0.75 of its speed
  gives 0.189 N s: 0.188 on paper. A bar on one weld loads it with 251136 dyn and 2009088 dyn cm, which is its weight and its lever to the last digit. What breaks will hang on that number.
- **The impulse is the solved one.** Sound needs that. Jolt offers a guess made before the step is solved, good for one pair and not for a pile.
- **It is small, quick and the same everywhere**, with no switch to set for that.
- **A unit may be a centimetre.** Its tolerance is 0.005 units: 5 mm in metres, which would swallow a plectrum, and 0.05 mm in centimetres.

What speaks against it, plainly:

- Its author calls it alpha and builds it for 64-bit desktops. There is one release. We hold that release; we do not follow it.
- It counted every impulse twice as it came. We found that because the axe hit harder than it could. There may be more of that kind, so each thing that
  goes over is checked against its momentum.
- No soft bodies. Jolt and Bullet have them. A rope is a row of bodies; felt and rubber are a spring at the touch and not a mesh. If we need cloth, this is the wrong engine.
- No gear or pulley joint. Wheels of the clockwork are led by the song's clock anyway.
- A closed chain of 52 links costs 9 % of a core by itself. So a chain that only hands on a turning is not made of links; it becomes links when it comes off.
- Two hinges in one line share a load as they like (137 N told where the two should have about 220 together). That holds for every engine here. Put a strength on one joint, or on the bonds below, and not on one of a pair.

Two remarks for fairness. ReactPhysics3D takes a joint between light bodies for unsolvable and lets go of it silently; in metres and kilograms it may hold, but not with things this small.
Bullet and Rapier were tuned less than Box3D. Jolt is the one to go to if Box3D disappoints: everything on our side goes through one header, so that is one file.

Only read about, not built: PhysX (BSD, many times this size), MuJoCo (Apache, made for robots), ODE and Newton (older and no smaller), nudge and qu3e (too little: no motors or few shapes).

**None of them makes a sound.** What we found instead are libraries and papers that stand between an engine and a bank of modes, as Phya does with Bullet. So the road is the one we planned:
the engine's touches drive our own models.

## How it is used

- **Pace.** 500 steps a second on the engine's clock, two sub-steps each, whatever the sample rate is. A step is taken before its sound is due, so a touch within it has a time to the
  sample: how far apart the two were, over how fast they closed.
- **Memory.** One block for each Room that has bodies, given out by an allocator of ours. The audio thread asks nobody else. All that moves is in that block, so a jump puts
  back a copy of it, and the round goes on to the same bits.
- **What rests sleeps.** Sleeping bodies cost nothing.
- **A body's place** is told to the page as it is, and the page draws it.
- **A hand** that throws gives the engine a body and how fast it goes (`table/Thrown.h`). A hand that pushes what stands there has to answer within a picture, and before anything sounds: for that the
  page has the same engine in a module of its own (`wasm/hand.cpp`, 0.18 MB gzipped, built by `sh wasm/hand.sh`). Rapier, which did both, is gone, and 1.65 MB with it.

## What it may use

- **On the audio thread** no lock and no memory asked for, whatever happens there. `MAIN=tests/table/safe.cpp sh tests/table/native.sh` plays a room of eight things, with
  a piano that is broken and things thrown, and counts both. With `SAN=thread` in front and `threads` behind, the page looks on while it plays.
- **8.6 MB, and only where something goes about.** `Bodies::make()` takes it off the audio thread, for a thing whose `Kind::goes` says so (`tools/table-things.mjs` finds that out),
  for something thrown, or for something broken. Where nothing goes about, `put()` says -1 and a Room takes some 2 MB. The song's allowance counts it.
- **So much and no more, for the whole table.** 128 bodies including up to 96 loose pieces, 2,048 shapes and 240 records of broken forms and shards, including those that came with the song.
  A round holds 512 flings. In scores with more than 48, once 72 bodies are in use the engine tries to make room for breakage by retiring old coins at rest and spent projectiles on the floor.
  It keeps the latest twelve throws and leaves live throws alone. When a body cannot fit, `put()`, `ball()` and `drops()` return -1. **A thing whose pieces do not fit stays whole.**
  A song with more shards of a thing than there may be begins with that thing whole.
- **Its memory has a last stretch** that only a step may use, so a step always ends. When the rest is full nothing new is put there and nothing breaks; when things have been taken away it goes on.
- **A song from a stranger** may say anything. Places, speeds and dials are kept within what the room can hold, a list has at most 32768 points, and a number that is none is turned away.
- **When it comes to be late**, or has been empty for a while, the engine begins at that moment. It never goes through the time in which there was nothing.
- **The allowance is asked first.** The engine for the bodies is counted by itself: for a table that has none yet, a throw does nothing where there is no room for it, and an insert is not
  made until it fits.
- **What the page throws** is handed over through four places, each written whole and then taken. The lines of air that things hear each other by are made once and never given back while it plays.
- **What the page reads** of what a table will strike (`tabletopHits`) is reckoned in the worker for such things (`ui/compute.js`) and never on the thread that sounds.
- **What the page reads** of breaking and wear is a page the audio thread has written whole (`Page` in `Tabletop.cpp`), and not the living bodies.

## The same from anywhere, and what is not

Everything that moves is written down at places in the round (`Place` in `Tabletop.cpp`: the bodies, the microphones, what lies on the strings, what leans, which throws have been). A jump goes to the
nearest such place and from there step by step to where the song is. In that way:

| | |
| --- | --- |
| Where everything is, what is broken and what flies | equal to the bit: after a jump, a loop, an undo, in an export, and in blocks of any size |
| A throw of the song's (`flings`) | leaves once, at its own sample, whatever step or block that is in. One that is put in or taken out while it plays: as if it had always been so |
| The sound in blocks of 1, 64, 128 and 1000 samples | equal to the bit |
| The sound after a jump | **not equal at first.** What was still ringing from before is not there: strings, skins and boards begin silent. As the old tails die the two come together: four bars on, a brick is 100 dB under itself another one |
| An export | equal to playback from the same start, but for the beginning: an export sounds from its first sample, and a table that is being listened to is silent until it has gone where the song is |

To replay the sound as well would cost as much as playing it: a piano with its strings awake takes a third of a core, so ten seconds of it would be three seconds of silence, or a block that comes far too
late. So nothing is replayed in the audio callback. Who wants the tails has to start the export before them.

A table that is being listened to does from 12 to 60 times as much as the song in each block, less the more there is on it, until it is there: some 30 ms for a jump of two seconds with little on it, and a
sixth of a second with much. An export does all of it at once (`Engine::live`).

## The ground: what to build against

[`table/Bodies.h`](../src/stellate88/table/Bodies.h) is the whole of it; nothing else includes Box3D. [`Marbles.h`](../src/stellate88/table/Marbles.h) is the example: read it beside this.
**A thing writes no fall, no bounce, no blow and no breakage of its own.** If the header lacks what you need, ask for it here.

**1. Say what it is made of**, in `thing.spl`. The tool writes these as forms the engine has.

| Line | Says |
| --- | --- |
| `of oak` | what its solids are made of, if one does not say otherwise |
| `solid box … of iron` | and this one |
| `body stair` | something of it that goes its own way, or that only its own bodies meet |
| `part box X Y LOW W D HIGH of rosewood` | the parts of that body, after it: the four shapes of `solid`, from the body's own middle |
| `solid … moves` | this one is not fixed: the thing leads a body in its place |

**2. Put them there.** `builds(w)` is called after `begin`, for what the thing always has. What it lets go in between, it puts there in `step`.

| | |
| --- | --- |
| `w.bodies->put(w, forms::marbles::LIST[forms::marbles::STAIR], pose, Held::LED)` | a body: `STILL`, `LED` (it goes where it is led, whatever is in its way) or `FREE`. Its number, or -1 where there is no room for more |
| `w.bodies->ball(w, r, grams, Of::GLASS, at, v)` | a ball, reckoned finer than the rest: each of its bounces is right to a tenth of a millisecond |
| `lead(body, pose)` | where a led one is at this step |
| `faces(body)` | everyone meets it, in the place of a solid that `moves` |
| `leaves(body)` | it is out of the thing it came from, whose solids stop it from now on |
| `push`, `sends`, `take` | an impulse at a place; a speed, from now or from a blow on; away with it |
| `of(body)` | where it is, how fast it goes, what it weighs |

Keep the numbers in the thing's `Body`, so that a jump brings them back. Bodies that are on their way when a round ends go on if the thing `carries()`.

**3. Be told.** `met(w, strike)` is called for every blow one of its bodies gives or takes: what the other is, which part, where, how fast, how hard (`push`), how long, and
when, in samples of this step. Return true if the thing itself says how that sounds. If not, both are heard by what they are ([`Rings.h`](../src/stellate88/table/Rings.h)). The other one is
told of the same blow. An instrument's own fixed solids still hear of a ball by `meets` and of the rest by `knocked`.

**4. Aim.** `Bodies::reaches(from, to, secs)` is how fast a thing has to leave to be there on the beat, and `sends(strike, v)` throws it from the moment of a blow, not from the
end of the step. A marble let go like that strikes a bar within 0.01 ms of its time.

**5. Draw what is told.** The status has a row for every body that is free: `[number, slot, form, x, y, z, qx, qy, qz, qw, vx, vy, vz, r]`. A look says `body(P, b)`, and what it draws there stands
where the engine has it. `b.form` is the name from `thing.spl`, empty for a ball. No look reckons a path.

## Materials

One table for the ear, the eye and the hand. What a material weighs, how stiff, how hard and how lossy it is, is in `table/Materials.h`, which `tools/materials.mjs` writes
from `ui/table/materials.json`, with the source of each number. Here, [`table/Matter.h`](../src/stellate88/table/Matter.h) adds a line for each with what moving and breaking need beside that: strength along the
grain and across it, toughness, friction, spring, and how rough it is. `made(Of::ROSEWOOD)` is both. The names are the same everywhere: in `thing.spl`, in a look, in the engine.

Mass, bounce, slide, the length of a blow, the pitch of a chip and what breaks all follow from those two lines. A new material is one line in each.

## Machines that hit

A machine never reckons a blow. It has a head on an arm (`Swing`) or a weight on a rope (`Drop`), both in [`table/Swing.h`](../src/stellate88/table/Swing.h), and says where it aims, how fast, and when it is to land.

- **`Swing`**: a body on a hinge, with a weight at its other end, so that it neither gains nor loses on its way. `comes(w, which, seconds, speed, aim)` is called in every step while a stroke is
  known to come. It finds the angle at which the head would touch, and lets go so that it is there on the beat. Afterwards a spring takes it back, and a stop keeps it from going over the top.
- **`Drop`**: a body on a rope. It is wound up, let go as long before the beat as it takes to fall, and lands with whatever speed that gave it.
- **What it says of itself**: `Bodies::hits(body, head)`: how sharp and how wide it is, and of what. `World::strikes` puts that together with what the contact was and tells the instrument
  (`Thing::struck`, a `Blow`). So an instrument need not know what hit it, and what gets in the way is hit instead.
- **Tiles**: a thing that knows its own surface better than its solids do (`Thing::face`: the grand, whose strings lie open) gets a tile in that surface where a head aims.

In a look, `t.body(i)` is where the engine has the machine's own i-th body.

## Sound

A strike has an impulse and a length, which is Hertz's: stiff, small and fast is short. Each side is then heard by its own modes, from its size and its material, and a
short blow wakes high ones that a long one does not. What lies on something is damped by it. The table is a board of oak with 48 modes. A small ball has no mode one could hear; what one hears is
the air it pushes as it turns round. Sliding and rolling are a row of small blows, one for each bump gone over, by how rough both are. There is no noise in any of it.

One number in it was set by ear and not by a book: `LOUD` in `Rings.h`, how loud a pressure is on the way out. It was set so that marbles on the wood are about as loud as they were.

**The impulse that sounds is the one the engine solved**, and so is the one that breaks (`Strike::push`, and `Blow::push` for an instrument). A body weighs what it weighs whoever
holds it, so a plank that is screwed down does not ring louder than a loose one. A form that is glued of parts rings as one plate, all that is still together of it.

**A blow has one energy.** What two things do not part with again, by the spring of both (`bounce`: the same number for a ball, a board and a machine's head), is all that there is for
breaking either of them, whoever asks first. A thing that breaks another cannot also break itself with the same joules.

One number is put right after the engine: a lone ball that bounces off something fixed gets the place and speed it would have if the blow had come at its own moment and not at the end of
a step. Without that its fourth bounce is 2.5 ms late, with it 0.1. That is only along the way it was thrown back: off a wall it gets no push upwards.

**A knock** moves the table where it lands, as a piece of oak of 15 kg (`Bodies::BOARD`), and what lies loose near it hops as fast as that goes. What hops comes down lighter than what threw it up.

## What it does, measured

`tests/table/bodies.test.mjs`, native and in WebAssembly, both to the same bits:

| | |
| --- | --- |
| A ball dropped from 50 cm | its first four blows are at most 0.12 ms off the formula, at 44.1, 48 and 96 kHz |
| Aimed to land after 250 ms | it lands after 249.998 |
| 60 bricks and balls in a heap | 131 µs a step native, about 200 in WebAssembly, on a shared machine: 7 % and 10 % of a core while all of them move, nothing once they lie still |
| Put back from a picture | goes on to the same bits |
| A brick that lands anyhow, six times | what is told of its blows adds up to what they took from it, within 4.2 % |
| A post knocked off its plate | the pieces weigh what it weighed, and they and the brick have 46 J of the blow's 66 |
| In blocks of 1, 37, 128 and 512 samples | the same to the last bit |
| A piano broken, written down, and undone | whole again |
| Memory asked for while it plays | none |
| A room of six instruments, a gong, eight machines and three wheels, 13 to 14 bodies free | movement takes 0.6 to 3 % of a core in WebAssembly. With six more things thrown in, 3.5 % at the most |

That is movement alone. What a thing thrown into an open grand costs is the strings it wakes: such a room went from 20 % of a core to between 50 and 75 % for some seconds, and over half of that was the piano's strings.

## What breaks

[`table/Bonds.h`](../src/stellate88/table/Bonds.h) reckons it, and [the grand](../ui/table/things/piano/thing.spl) is the example. A form of several parts is one body as long as it holds, which is
cheap and still. Where two parts touch there is a bond, with the area of the touch and the strength the material has there, along the grain or across it. A form hangs from its holds: screws, a plate,
hinges. A blow on one part has to be carried through the bonds to the holds, so that all the parts would move as one; what each bears is worked out from that. A bond gives when it bears more than it
stands, and only while there is energy left in the blow to tear it. What a bond bears by bending is reckoned about the axis it bends about, with its own depth that
way: a board gives sooner flat than on its edge. When a bond gives, the rest is worked out again, up to sixteen times for one blow. What no longer hangs on anything is a body: it falls, rings by its own size and stuff, and hits others. A light blow leaves a bond tired,
and the tenth may do what the first did not.

| In `thing.spl` | Says |
| --- | --- |
| `body lid breaks x` | it can break, and its grain runs along x, y or z |
| `part box … cut N M` | it is cut beforehand into so many boards one way and the other. 24 parts in a body at most |
| `part box … shatter N M` | it is glass: cut into so many shards that fit, the same every time. `part shard` is what that writes |
| `hold X Y LOW NEWTONS [NEWTONMETRES]` | what it hangs from, there, and what that stands. Without the second it is a hinge and bears no moment. One hinge alone holds nothing: it takes two, or one hold with a moment |
| `body leg0 breaks z stands` | the thing stands on it. With it gone the whole thing is a body, and comes down as far as it can |
| `solid … piece leg0` | that solid leaves with the body of that name |

| In the engine | |
| --- | --- |
| `Thing::frail(w)` | how much sooner than its stuff says it breaks. 0 is never. The piano's `WEAR` is that |
| `Bodies::parts(slot, form)` | which parts are still there, a bit each |
| `Bodies::gave(slot, form)` | which bonds have gone, a bit each |
| `drops(w, form, pose, …)` | the thing says that a piece is off (a key, a hammer): it is a body from now on |
| `cracks(…)` | a blow that did not come by a body. Of a body's blows the engine sees to it itself |
| `stood(w, slot)`, `hangs(slot)` | how the thing stands or hangs now |

In a look, `piece(P, b)` draws what came off, and `b.boards` are its parts. A box that opens is drawn board by board (`K.planks` in `ui/table/stand.js`): those that are off are not there, and one sees the
inside of the others in bare wood, with bars, blocks and linings, and the torn edges.

**Loose pieces.** After changing the cuts, fittings or look of the cello, guitar or piano,
run `node tools/table-things.mjs` and then `node tools/table-hulls.mjs` from the repository root.
The second command uses the headless display and a C17 compiler to cook Box3D hulls in
`src/stellate88/table/PieceHulls.inc`. Regenerate them when changing Box3D's hull format too.

The generator samples the drawn vertices, including fittings. Each retained corner stays within
0.26 cm of its source and every vertex must lie within 0.28 cm of the cooked solid.
These two bounds apply to the supporting plane at any angle. A detailed casting can use
several hulls on the same body to fit Box3D's half-edge indices. The bonds keep the mass of
the original stock. Only a detached piece uses the new collision shape.

**It is kept with the song.** `broken` in a thing is a list of pieces: which parts, which bonds have gone, and where each lies if it is loose. A round begins with that and only its own blows change it, so a loop, a
jump and an export agree. `room.scars` keeps what is broken now, `room.mend` makes it new.

**Why the solver is our own.** The method is that of [Blast](https://github.com/NVIDIA-Omniverse/PhysX) (BSD-3): conjugate gradients over the bonds. Its code we read and did not take. It picks its
instructions by the machine it finds, asks for memory as it goes and leans on the machine's own `log` and `exp`, so the browser and a plug-in would not break alike.

Checked in `tests/table/bodies.test.mjs`: a kilonewton at the foot of a 57 cm lever loads its plate with 1000.0 N and 570.0 N m. A marble leaves a shelf of three spruce boards whole and a brick takes it down.

What comes off takes the push of the blow, by its mass and inertia, as far as the energy goes that was not spent on tearing it loose. A piece that lay loose already has it from the engine and gets nothing
more. The thing that lost it weighs that much less.

**Glass** has no grain and does not bend. Where a crack in it has push left over, the rest goes on into the shards beside it, so one blow breaks more than the place it hit. The shards are bodies: they ring
as they land, each as high as its size makes it. Their shapes come from a seed, not from chance.

**A box of thin boards**, a cello's or a guitar's, is stiffer than its boards are: it has bars and braces inside that are not modelled. Its `frail` says so: 0.4 for the cello, 0.1 for the guitar. A blow on
the neck or the bridge is carried to where that is glued to the box. A brick at 12 m/s opens either one, a coin does nothing, and an axe at full force on the shoulder wrecks it.

What it does not do:

- **The cuts are made beforehand.** A board breaks at one of its cuts or not at all, and never into splinters.
- **A cello whose front is gone keeps its bridge** unless the bridge itself was hit. In truth it would fall in.
- **A blow, not a load.** What rests on a board does not break it by its weight, however heavy.
- **Weights on hinges are guesses.** 1500 N for a hinge and 5000 N with 600 N m for a leg's plate are estimates from screws in wood. Nobody has torn one off to see.
- **How strong a cello and a guitar are is a guess**, and so are the holds of their necks. The two numbers above were set so that a brick breaks them and a coin does not.
- The grand, the cello, the guitar and the pane break this way. The mirror, the lens, the prism and the glass wheel do not. Any thing can, with lines in its `thing.spl`.
- A pane is easy to break: a brick at 0.6 m/s does it. A shard that is loose is 1.06 cm thick, whatever the pane's dial says.

## What a blow does to what plays

Every blow is heard twice: as the blow, and in how the thing plays from then on. `tests/table/smash.test.mjs` holds every instrument to it. A steady phrase plays, a brick is thrown at each named part at
3 and 12 m/s, and the test asks for a burst in the instrument's own sound and, after the hard one, for a phrase that is no longer the same a second later. All twelve pass.

| | What a brick does | What stays |
| --- | --- | --- |
| Piano, keys | presses all that it covers, by its weight and speed; key bottoms and tops knock | they stay down, dampers up, until it is taken away. A hard one takes keys off |
| Piano, strings | all that it covers sound, dampers down or not | it buzzes on them and mutes them. Some snap |
| Cello, guitar | all strings crash; the bow is thrown off, bites as it comes back, and the pitch jumps | what leans on them mutes them. A snapped string is gone and the rest go a little sharp. A bridge that is knocked off leaves slack strings and hardly any box |
| Clavinet | its keys sound, its case jolts | tips come off their keys; pins slip, so it is out of tune |
| Snare, bass drum | the skin, or the shell | rods let go, skins tear, a bent hoop holds the skin no more |
| Marimba, vibraphone | every bar it covers | cords give and bars come off; dented tubes answer less; the vibraphone's shaft jams |
| Trombone, saxophone, clarinet | the bell clangs, and the lips lose the note for a moment | dents bend some notes more than others; a crack; and a joint that comes open |

[`table/Under.h`](../src/stellate88/table/Under.h) says what a body covers and what lies there. A marimba's dented tube is heard and not yet drawn.

**A string that snaps** gives back what it held, T²L / 2EA: 3 to 4 J in the bass, 1 J in the middle, 0.14 J at the top. So a bass string is a cannon and a top one a tick. The board springs up, the others of
its key are shaken and those near by go up to three cents sharp. Loose things on the strings are thrown up, a coin far and a brick not at all. Both ends run back to their pins at the speed
that energy gives them, 5 to 30 m/s. [`table/Whip.h`](../src/stellate88/table/Whip.h) moves them as two chains of seven points, with weight, stiffness and the air, and every string and bar of the
plate that they come down on is struck by them. They lie where they fell. The last four are drawn so; older ones as a curl at the pin.

What one string bore is on those beside it some hundredths of a second later, so under an axe they go one after another: about ten bass strings, or some thirty in the treble, within a third of a second.

**A brick lands softer than it did**, 4 to 6 dB on the floor and about as much on a shut lid above 150 Hz. Below that it is unchanged. Its corner crumbles (`crumbs` in `Rings.h`): what it wakes above 220 Hz is a third,
and its click a quarter. `LOUD` was not touched, and balls, coins, mallets and axes are as they were. A lid that splits under it is as loud as before.

What it does not do:

- The short lengths of string beyond the piano's bridge do not ring.
- The cello, guitar and harp have no whipping ends. Their strings snap, crack and curl as before.
- The two ends of a string push nothing. What flies up near them is thrown by the energy, not touched by the wire.

## Six blows to hear

`S88_ENGINE_DIR=build/mine node tests/table/six-blows.mjs DIR` writes six wave files: a brick on a post, an axe on a piano's lid, a grand that falls, sticks on a snare, a boot on a bass drum and a pane that
breaks. With `--air` two stretches of "Air, with bricks" as well, 60 to 78 and 105 to 125 s. With `--blind` they are called 1 to 6 in an order by chance, and `key.txt` says which is which.

## Not gone over yet

The piano that falls is the engine's now: it is let go of so that it is down on the beat, 290 kg of it, and what it lands on, how hard and how it lies then is what the engine says. From 40 cm
and more it is heard within a sample of the beat; from 15 cm 0.3 ms early, which is as near as the engine lets two things come before it stops them. It is drawn as it lies.

The small touches that were made up after every blow are gone: a touch that is heard is one that the engine told of.

The suitcase on the air bed is a body that the bed's pressure pushes up at its four corners. A stick that bounces under a hand hangs on a hinge. The pane's shards and the kaleidoscope's chips are bodies.

These still have sums of their own:

| What | Where | Why |
| --- | --- | --- |
| The coins on a snare's skin | `Snare.h` | The skin moves a thousand times a second and the engine steps five hundred: it cannot follow it |
| The ball while it goes round its bat faster than 22 times a second | `Ball.h` | At that pace a round is a few steps of the engine. Slower, and off its elastic, it is the engine's |
| What rattles in a cello or a guitar that has split | `Rough.h` | The two sides of a crack touch too fast for the engine. The boards that come off are the engine's |
| What rattles on a piano's case after a hard blow, or in a machine's works | `Rough.h` | Slats, screws and flaps are too numerous and small for the body budget. The engine gives the force and timing of the blow. The sound model works out their hops. |
| Which hammer, key or damper comes off, and which string a leg strikes | `PianoLife.h` | A chance, by how hard the blow was. Each would need a joint of its own, 88 of each: too much for the audio thread |
| Where a marble is sent after each bar | `Marbles.h` | On purpose: it keeps the song's beat. From bar to bar it falls as the engine says |

A machine's works (cranks, wheels, winding) follow the song's clock and stay as they are.
