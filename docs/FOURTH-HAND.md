# The Fourth Hand

A clockwork that plays. A weight pulls a train of gears; an escapement lets it go one tooth each sixteenth, and so keeps it in the
song's time. What the gears carry makes the music: discs of pins pluck steel combs, cams throw hammers at a drum, a bell or a
block, a snail slides the combs to another chord. You build the train on a plate: take a gear from the tray, set it against
another, and it turns. It opens at `#lab:fourth-hand/in`, as a track's instrument, or whole in a rack.

**A tooth is a sixteenth.** The wheel on the escapement has 16 teeth and goes round once a bar. A gear of 12 set against it comes
round every 12 sixteenths: three against four, made by cutting teeth. So the ratio is the teeth, and nothing else sets it.

| Part | Where |
|---|---|
| The movement: weight, escapement, gears, cross, adder, comb, hammers | `src/stellate88/fourth/Train.h`; what turns what, `Works.h` |
| The sound: tongues, board, drum, bell, block | `src/stellate88/fourth/Steel.h` |
| The instrument: reads the state, plays, reports | `src/stellate88/FourthHand.*` |
| The state, where things mesh, what can be done to it | `ui/os/core/lab-fourth.js`, `ui/os/core/fourth-plate.js` |
| Commands, `fourth.*` | `ui/os/app/lab-fourth.js` |
| Its sound while it is on no track | `ui/os/core/fourth-player.js` |
| The page, its pictures, its styles | `ui/fourth-hand.js`, `ui/fourth-hand-art.js`, `ui/fourth-hand-teeth.js`, `ui/fourth-hand.css` |

## The parts

The plate is 112 by 112 mm. Every gear is of module 1, an involute of 20 degrees: a gear of N teeth has a pitch circle of N/2 mm
radius, tops 1 mm above it and roots 1.25 below. The teeth are 0.05 mm thinner than half their pitch, which is the backlash. Their
outline is the one a hob cuts, undercut and all, so in the picture two meshed gears clear each other by 0.02 mm at every angle
(`tests/fourth-teeth.test.mjs`).

| On the tray | What it does | Its numbers |
|---|---|---|
| Gear | passes the turn on, the other way round | 8 to 64 teeth. Set on another's arbor, the two turn as one |
| Pins | a disc of pins over a comb of 25 tongues | 48 pins of 0.04 to 0.4 mm; disc of 16.4 mm radius. A new disc has four, a chord |
| Cam | lifts a hammer slowly and lets it fall | 1 to 8 steps; a drum, a bell or a block |
| Cross | stands still, then steps | 3 to 8 slots; for each turn of its driver, one slot |
| Snail | a stair the combs lean on: they slide to other notes | 2 to 8 stairs, each up to 12 tongues either way |
| Adder | turns by half of one train and half of another | a differential: an input with nothing on it stands still |

At most 16 parts and 20 arbors, 4 discs of pins, 4 cams, 2 crosses, 2 adders and 1 snail.

**Setting a gear down.** A gear is kept as the one that drives it and the direction it lies in, so its distance is always right: the
sum of the two radii. A gear let go within 6 mm of a rim goes to it; within 5 mm of an arbor it goes on top, one layer up. If its
teeth would meet another gear's there, it goes round its driver to the nearest place that is clear. A gear between two that already
turn together would lock the train, so it takes one of them and says why. Gears of different layers pass over each other.

## The movement

Solved in the clock's own time, where a sixteenth is 0.2 s, in steps of 0.5 ms, and laid on the song's. So it does the same at any
tempo. Lengths are millimetres. A force of 1 bends one tongue by 1 mm. Mass is in the unit that makes these right with seconds.

| | Law | Numbers |
|---|---|---|
| Arbor | each is a body of its own: angle, speed, inertia | a gear weighs `0.00004 (0.3 + r/8)` at its rim, what it carries more; bearings rub at 0.24 |
| Mesh | teeth push along the pitch line only while they touch: `F = 40 d + 0.01 v`, never pulling; none across the 0.05 mm of play; 1.5 % lost | where two light arbors meet, both are lowered to what a step of 0.5 ms can hold |
| Weight | pulls the first wheel with one force and no more | 1.6 at its rim, 0.2 to 4 (the page calls it kg) |
| Escapement | says how much of the weight gets through: what the empty train takes, and `3 e + D v'` of the first wheel behind the song; at most the weight. It holds back with up to 2.5 | the flywheel sets its swing, 30 to 6 rad/s, damped 0.9; `D` no more than stops the first arbor in a step |
| Fly | air, by the square of the speed | the train alone runs at most 4 times the song |
| Pins | climb 0.35, bend the tongue, and drop it: what the disc loses, the tongue has | comb as before: 2 tongues stiff, 14 swings a second |
| Cam | the hammer's weight and spring on the stair's slope | rises 8 mm for 1 mm of step; what is lifted is the blow |
| Cross | the slot's own geometry, `atan(sin(pi/S) sin a / (1 - sin(pi/S) cos a))`, pushed back on the driver by its slope | |
| Adder | `out = (a + b) / 2`, and each input carries half | |
| Finger | a spring from the finger to the rim, up to 4 | stronger than the weight, and than the escapement |

**Stall.** The weight's force is all there is. A load that asks more stops the train where it stands, and every tooth between the
weight and the load is pressed: the page reddens that path. The escapement goes on letting teeth go. When the load is lifted the train runs
after them, as fast as the fly allows, and is in time again. After a whole bar, and what the weight itself bends, it has lost a bar: its wheel is round once, and the
beat is right. Gearing the load down asks less of the weight, as it would.

**In time.** Where a wheel should be is worked out from the song's place and the teeth, never added up. The movement is only how
far from there it is, and the escapement always draws that to nothing. So there is no drift.

**The same each time.** Steps lie on the song's own grid, 400 to a sixteenth, whatever the block. After a seek the movement starts
10 sixteenths before from an even turn, by when the flywheel has forgotten it. A finger is live and is not kept.

## Memory and time

One store for each Fourth Hand that a song has, made off the audio thread, fixed in size: 33,728 bytes, and 5,552 for what the song
says of it. Nothing is made
for a song without one. 400 steps a sixteenth and 20 meshes are 64,000 mesh steps a second at 120, 16 steps in a block of 5 ms. In the browser's
engine what is on the plate takes 0.65 % of a core, and the block in which the song jumps 0.2 ms.

## What the page draws

The engine reports each arbor's angle, 16 times a sixteenth, with the comb, the hammers, the load on each mesh and what let go. The
page draws those, about 55 ms late, as it is heard. It works out no movement. Standing still, and while a part is in the hand, it draws
where the wheels would be on an even turn, by the same teeth.

Blue can be moved, and nothing else is that blue: the cap on each arbor, pins, the steps of a cam, the stairs of a snail, the weight, the
flywheel, the balance's stud. Brass is touched to brake it or push it round, and the sound follows.

In a rack it is the same page with the tray at the side: a finger goes to the engine by the module's name (`Unit::hear`).

## The programs

| Program | What it shows |
|---|---|
| `lullaby` | Opens first. Two discs over a chord cam that a cross steps once a bar, and a bell |
| `tune`, `beat`, `three` | The three that the first Fourth Hand had, their pins and sound kept, now turned by gears |
| `apart` | A figure and its answer, one on an adder: the answer comes sooner each time, and round again |
| `five` | Discs of 10 and 16 teeth: five against eight |
| `empty` | The movement alone |

## Proofs

| What | Where |
|---|---|
| Ratios and directions exact, no drift over minutes, stall and catching up, no energy from nothing, steep trains, any block size, two runs the same to the last bit | `tests/s88fourth.cpp` |
| Teeth clear of each other at every angle, and where the plate sets them | `tests/fourth-teeth.test.mjs` |
| Loudness, the page's angles against the engine's, the finger, a gear put in as it plays | `tests/fourth-hand.test.mjs` |
| The same in a rack, two in one rack, the finger by name | `tests/rack-fourth-whole.test.mjs` |
| Each command, one step back each | `tests/commands/fourth.js` |
| The page and the rack at a desk and on a phone | `tests/browser/fourth-hand.mjs`, `tests/browser/rack-fourth-whole.mjs` |
