# One physics for everything on the Table

One engine owns every body: its mass, shape, touch, friction, joints, motors and falls, in the browser, in a plug-in and in an export. What
vibrates stays ours. The engine says who touched whom, where, how hard, how fast it slid and when, and that is what our strings, skins, bars and boards get.

## The choice: Box3D 0.1.0

C17, MIT, by the author of Box2D. In `third_party/box3d`, with two lines changed ([its README](../third_party/box3d/README.md)).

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
- **Memory.** One block for each Table that has bodies, given out by an allocator of ours. The audio thread asks nobody else. All that moves is in that block, so a jump puts
  back a copy of it, and the round goes on to the same bits.
- **What rests sleeps.** Sleeping bodies cost nothing.
- **A body's place** is told to the page as it is; the page draws it and gives back a hand, which is a spring from a point to a body. Rapier then leaves the page.

## What breaks

Pieces of one thing are one body as long as they hold, which is cheap and still. Between them are bonds, with an area and a strength from the material. When something hits the thing hard, the
load on each bond is worked out from the blow, and those over their strength give. What no longer hangs together becomes bodies of its own.

For the loads we take the stress solver of [Blast](https://github.com/NVIDIA-Omniverse/PhysX) (BSD-3, about 1,800 lines, no other library): it does this one thing, and knows no physics engine.
Real joints (a hinge, a screw, a prop) are the engine's, and break by the load it tells.
