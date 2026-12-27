# The Fourth Hand

A clockwork that plays. A weight pulls a train of gears; an escapement lets it go one tooth each sixteenth, and so keeps it in the
song's time. What the gears carry makes the music: a disc of pins plucks a steel comb, cams throw hammers at drums, cymbals and
bells, a cam lifts a bellows that holds a chord, a rod draws a control to and fro. You build the train on a bench: take a gear from
the palette, set it against another, and it turns. What each part plays can be any instrument of the song instead of its own. It opens at `#lab:fourth-hand/in`, as a track's instrument, or whole in a rack.

**A tooth is a sixteenth.** The wheel on the escapement has 16 teeth and goes round once a bar. A gear of 12 set against it comes
round every 12 sixteenths: three against four, made by cutting teeth. So the ratio is the teeth, and nothing else sets it.

| Part | Where |
|---|---|
| The movement: weight, escapement, teeth, chain, ways, comb, hammers, bellows, rod | `src/stellate88/fourth/Train.h`; what turns what, `Works.h` |
| The sound: tongues, board, reeds, and what is struck | `src/stellate88/fourth/Steel.h` |
| The instrument: reads the state, plays, reports | `src/stellate88/FourthHand.*` |
| The state, where things mesh, what can be done to it | `ui/os/core/lab-fourth.js`, `ui/os/core/fourth-plate.js` |
| Commands, `fourth.*` | `ui/os/app/lab-fourth.js` |
| The machines to start from, as scripts | `ui/spl/rooms/fourth.spl`, written into the page by `tools/content.mjs` |
| Its sound while it is on no track | `ui/os/core/fourth-player.js` |
| The page: the bench, the camera, the hands | `ui/fourth-hand.js`, `ui/fourth-hand.css` |
| The card of the part in hand, the settings, the plain view | `ui/fourth-hand-card.js` |
| Its pictures: teeth, metal, what is struck, the rest | `ui/fourth-hand-teeth.js`, `-metal.js`, `-struck.js`, `-art.js` |
| A row of steps, which the loop studios' drums have too | `ui/kit/step-row.js` |

## The parts

The plate is 256 by 128 mm. Every gear is of module 1, an involute of 20 degrees: a gear of N teeth has a pitch circle of N/2 mm
radius, tops 1 mm above it and roots 1.25 below. The teeth are 0.05 mm thinner than half their pitch, which is the backlash. Their
outline is the one a hob cuts, undercut and all, so in the picture two meshed gears clear each other by 0.02 mm at every angle
(`tests/fourth-teeth.test.mjs`).

| In the palette | What it does | Its numbers |
|---|---|---|
| Gear | passes the turn on, the other way round | 8 to 64 teeth. Set on another's arbor, the two turn as one |
| Music box | a disc of pins under a comb of 49 tongues. One on a plate | 128 pins of 0.04 to 0.4 mm; a disc of 27 mm radius, up to 64 steps to a turn |
| Hammer | a cam lifts it slowly and lets it fall | 16 blows in up to 64 steps; kick, snare, tom, hats, crash, ride, cowbell, block, bell, tambourine |
| Step wheel | stands still, then steps | 3 to 8 slots; for each turn of its driver, one slot |
| Adder | turns by half of one train and half of another | a differential: an input with nothing on it stands still |
| Chain | carries a turn across the bench, the same way round | two sprockets, the far one where you put it |
| Oval gears | come round with their driver, and lean on the way | how far, and from where in the turn |
| Clutch | takes hold for some turns, and stands for the rest | 1 of 2 to 1 of 16, or more of them |
| Rod | a pin off the middle draws it to and fro | -1 to 1, once a turn. A source of modulation like the LFOs, on its own track |
| Bellows | a cam lifts the board; the air holds a chord until it is down | up to 4 notes, 16 lifts in up to 64 steps |

At most 32 parts and 40 arbors: 1 box, 8 hammers, 2 bellows, 1 rod, 6 chains, and 4 each of the others.

The step wheel, the ovals and the clutch are one thing to the engine: a wheel whose place is a function of its driver's. The slope of
that function is what it loads the driver with.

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
| Pins | climb 0.21, bend the tongue, and drop it: what the disc loses, the tongue has | the comb on its mounting: 2 tongues stiff, 14 swings a second |
| Cam | the hammer's weight and spring on the stair's slope | rises 8 mm for 1 mm of step; what is lifted is the blow |
| Cross | the slot's own geometry, `atan(sin(pi/S) sin a / (1 - sin(pi/S) cos a))`, pushed back on the driver by its slope | |
| Adder | `out = (a + b) / 2`, and each input carries half | |
| Ovals, clutch | as the cross: the slope of its way pushes back on the driver | a clutch that lets go takes no force |
| Clutch, taking hold | a spring shuts its faces over 0.06 of a turn; they pass on no more than the grip; a heart piece draws the wheel true, and holds till the load is past the grip | heavy trains are late to start, and it is heard to rub |
| Bellows | the board's weight, on its cam's slope | 6; lifted and let down in 0.06 of a turn |
| Rod | rubs in its guide | 0.06 |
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

One store for each Fourth Hand that a song has, made off the audio thread, fixed in size: 53,352 bytes, and 8,888 for what the song
says of it. Nothing is made for a song without one. The fullest machine, 32 parts all at work, takes 142 µs for 128 samples in the
native build here: about 5 % of a core. A jump to bar 1000 takes 1.8 ms, once. That is what set the limits.

## Another instrument

A box, a hammer and the bellows each have a `voice`: none, and it sounds its own steel, skins and reeds; or a track, and the note is
pressed there as a key is, on its sample. The movement goes before the voices of its block (`Engine::fourthAhead`), so nothing is a
block late, and nothing of it is timed in the page. The lab by itself has an engine of its own, with copies of those tracks in it.
On the bench a tag at the part has that
track's instrument, by its picture and name. When tracks are moved, `voice` goes with them; when the track is gone, the part has its own sound again.

## Notes, scale and chord

A pin is a note of a pattern: its step, key, length, and how hard, which is how high it stands. On a track the pins are the track's
first pattern, so the song's own note editor writes them. When they are not those the machine came with, the box has a badge, and
from there they can be put back. Hammers and bellows keep their own steps, a row of them in the card.

`lock` is the workstation's: off, scale or chord. The engine asks for the key, the scale and the chord when the pin lets go, and that
decides the tongue. Notes for another track are locked alike.

## What the page draws

The engine reports each arbor's angle, 16 times a sixteenth, with the comb, the hammers, the load on each mesh and what let go. The
page draws those, about 55 ms late, as it is heard. It works out no movement. Standing still, and while a part is in the hand, it draws
where the wheels would be on an even turn, by the same teeth.

Blue can be moved, and nothing else is that blue: the cap on each arbor, the side a hammer or a chain points to, the weight, the
flywheel, the balance's stud. Brass is touched to brake it or push it round, and the sound follows. A cymbal sways and a skin gives
as hard as the engine says it was struck.

The bench fills the room. A pinch, or ⌘ and the wheel, zooms it; a hand on bare plate moves it. A phone begins near. The part in hand
is in a card in the corner where it covers the least, on a phone at the foot. A part let go off the plate is taken away.

In a rack it is the same page, whole, under its palette: a finger goes to the engine by the module's name (`Unit::hear`). There a part
has only its own sound, and the box's notes are in the plain view.

## The programs

| Program | What it shows |
|---|---|
| `lullaby` | Opens first. A box that follows the chord, a bell, a bellows under it |
| `tune`, `beat`, `three` | A figure; a kit of hammers; three against four |
| `apart` | A box on an adder slips along the bar, against a drum that stays in it |
| `five` | Wheels of 10 and 16 teeth: five against eight |
| `swing` | Ovals lean on the beat |
| `fourth` | A clutch lets a fill in each fourth bar |
| `harp` | A step wheel rolls a chord at each half bar |
| `breath` | Two bellows breathe chords, and a rod is there to be joined to a control |
| `empty` | The movement alone |

## Proofs

| What | Where |
|---|---|
| Ratios and directions exact, no drift over minutes, stall and catching up, no energy from nothing, steep trains, any block size, two runs the same to the last bit | `tests/s88fourth.cpp` |
| Teeth clear of each other at every angle, and where the plate sets them | `tests/fourth-teeth.test.mjs` |
| Loudness, the page's angles against the engine's, the finger, a gear put in as it plays | `tests/fourth-hand.test.mjs` |
| The same in a rack, two in one rack, the finger by name | `tests/rack-fourth-whole.test.mjs` |
| Each command, one step back each | `tests/commands/fourth.js` |
| On a track: the rod joined to a control, a part given a new instrument | `tests/browser/fourth-hand-track.mjs` |
| The page and the rack at a desk and on a phone; the lab alone heard through a track of the song | `tests/browser/fourth-hand.mjs`, `tests/browser/rack-fourth-whole.mjs` |
