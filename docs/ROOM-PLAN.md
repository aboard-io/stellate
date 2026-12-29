# Room: one place for everything in three dimensions

Use this guide to locate the code for a Room interaction and choose the smallest test that exercises it. The [coverage report](ROOM-PROOF.md) is generated from declarations, native implementations and command checks.

## What it is

Each song has one Room. Tracks play instruments, microphones capture the scene, and cameras supply clips to the video track. The [Table object guide](TABLE-THINGS.md) explains how to define one object without taking a dependency on its neighbors.

## The pieces, and who may touch what

Choose an entry point by the result you want to change.

### 1. Home

Start with `ui/table/page.js` for the Room view, `ui/os/app/tabletop.js` for commands and `ui/os/core/tabletop.js` for normalized state. The tape path and the recorded picture use `ui/tape-table.js` and `ui/videotape.js`. For audio routing, see [The Room](ROOM.md).

### 2. Camera and glass

Use [camera commands](CAMERAS.md) to aim a camera, film an object or drive a dial. The `camera:SLOT` clip connects Room views to the song's video, the Visual Lab and export. Check `ui/room/optics.js` for the effect of glass and `ui/tape-room.js` for rendering.

### 3. Synths

Keep patches on their tracks. The `synth` folder describes the object, `ui/room/synth*.js` draws and operates the panel, and `src/stellate88/table/Synth.h` provides its loudspeaker. See [Synths in the room](ROOM-SYNTHS.md).

### 4. Presets and proof

Put presets in `ui/spl/room/KIND/NAME.spl`. Demonstrate one interaction, make it audible within a bar and explain what to touch first. Use `tests/room/` for checks and `tools/room-proof.mjs` to run the relevant group.

## Settled after a reading of the plan (this goes before what stands above)

1. **Capacity.** The Room holds up to 64 objects. Check the limits in `ui/os/core/tabletop.js` and `src/stellate88/table/Thing.h` together.
2. **Patch ownership.** The track owns the patch, lanes and controllers. The Room owns placement, rotation and speaker level.
3. **Tape.** The tape path uses `song.tapeTable`. A tape head or post has its own ID.
4. **Command names.** Use `room.*` for the scene, `room.tape.*` for the tape path, `room.air.*` for acoustic routing, `optics.*` for filming and `stand.*` for track placement. The sampler uses `tape.*`.
5. **Frames.** Compute scene state at 25 frames per second from the song's first beat. Use the same frame index for live playback, seeking and export.
6. **Feedback.** Monitors use the previous picture during filming. Render all cameras before exchanging their targets. Reconstruct the last eight frames after a seek.
7. **Glass.** Check a reflected view separately from the camera's direct view. Verify that users can distinguish panes without relying on hue.
8. **Phones.** Test the case at a distance and controls up close. Verify that the lamps follow the engine readings.
9. **Proof.** Run inexpensive checks after each command. Exercise undo and playback at the end of a walk and after changes to sound or film. Cover refusals, rings of devices, slot reuse, mute, solo, reversed tape, feedback during a seek and mirror visibility.

## Testing through the graph

Test each **relation** with every kind of object that supports it. With roughly 60 kinds, testing every ordered pair would repeat the same plumbing many times. Test a specific pair when the two objects actually interact.

Read the generated [Room map](ROOM-PROOF.md) by row. A filled circle means a command exercised the relation, an open circle marks a gap and an empty cell means the command should refuse the relation. To change coverage, update the declaration or test and regenerate the map with `node tools/room-proof.mjs map`.

1. **The map.** Read from the commands (`args`, `needs`, `gen`, `when`) and from `thing.spl` (what it takes, gives, bears): kinds, and the relations between
   them: *stands at, plays, strikes, holds, turns, belts, ties, hears, blows on, wets, records, shows, points at, looks through, breaks*. What the map
   says is possible and what the commands allow must be the same. This alone finds missing refusals and dead ends.
2. **Each edge once.** For every relation, every kind that can bear it, with one partner. Partners are chosen so that every pair of *classes* (struck, blown,
   bowed, electric, tape, optical, machine, loose) occurs. Some hundreds of cases, not hundreds of thousands. The case is made by the graph's own `needs`, never set up by hand.
3. **What must hold after any command**, checked after every step:
   - it is undone to the last digit, and redone; saved and read again it is the same; run as a script it is the same;
   - nothing stands in another, floats, or lies outside the walls;
   - no wire leads to what is gone; whoever is taken away leaves no hand, belt, camera or track behind;
   - the sound is finite, under its limit, dies away when all is still, and costs no more than the prices added up;
   - playing to bar 9 and jumping to bar 9 come to the same place, for sound and for film;
   - a refusal changes nothing and says why.
4. **Walks.** Random walks over the graph from a written-down seed, weighted towards what has been walked least, no page loaded. When one fails it is cut
   down to the shortest script that still fails, and the script is kept in `tests/room/found/`. A walk is a few seconds; long ones run in the cloud.
5. **Presets are tests.** Each is loaded, played for eight bars and left: 3 holds throughout, something is heard in the first bar, no two are nearly alike.
6. **The camera is the eye.** Each preset's own camera films three beats of it, without a page where that can be done. Checked are facts: what is in the picture, how large,
   nothing in front of it, not black, not burnt out, moving when it should. No picture is compared pixel by pixel. A contact sheet is made for people to look at.
7. **The hand.** Five gestures (press, drag, throw, turn, pinch) on five sorts of place (floor, foot, body, knob, string), at 390 and 1440 px, in one browser test.
   What they run is then the graph's business.
8. **Rehearsals** of real work: string a loop and play a trombone on to it; film the band through a kaleidoscope and cut to the snare; put two synths in and
   have a machine turn a filter; find what makes the rattle and take it away. The numbers are kept.

For each fault someone finds, add a reproduction script in `found/`. Identify which of the eight checks should have caught it and extend that check.

## In what order

1. Reproduce the issue with `node tools/room-proof.mjs run FILE.spl`.
2. For a single preset, use `node tools/room-proof.mjs presets NAME`. For slot reuse, feedback or refusals, use `node tools/room-proof.mjs more NAME`.
3. If a capability changed, regenerate [the map](ROOM-PROOF.md) and review the affected rows.
