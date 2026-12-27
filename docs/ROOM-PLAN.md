# Room: one place for everything in three dimensions

The owner's words, 27 December 2026: "I'd like to consolidate all of our 3d including tape loop and even video tape loop into a single
space called Room. Not a studio--a top level node with tons and tons of presets. Work out a room testing strategy through its graph. Add a
video camera node that points to things in the room and films them and add kaleidoscopes and colored glass. Add in all of our synths as
actual synths with the rendered knobs."

## What it is

**Room** stands at the top of the library beside Songs, Racks and Pictures, and is not a studio. One room to a song. In it stand the
instruments, the machines, the tape, the televisions, the cameras, the glass and the synths, and they all act on each other. What was The
Table, the Tape Table and the Videotape Lab is this one room; those three pages go, with their names and addresses. No aliases: the app has no users.

- **The sound** is as [ROOM.md](ROOM.md) says: a track stands at a thing and plays it, microphones hear, things hear each other.
- **A thing** is one folder ([TABLE-THINGS.md](TABLE-THINGS.md)). Tape machines, cameras, glass and synths are things as the fan is. A thing
  knows the room and no other thing.
- **Everything is a command**, written `room.*`. (`room.*` of the lessons moves to `lesson.*`; `tabletop.*` and `tape.*` become `room.*`.)
  A drag, a key, a script and a test do the same.
- **Drawn once**, by `ui/tape-room.js`, which already draws both tables. One drawing context for the whole app.
- The Yard is flat and stays where it is. The Fourth Hand too, for now.

## The pieces, and who may touch what

Four builders work at the same time. The seams below are fixed, so that nobody waits.

### 1. Home (branch `claude/room-home`)
The top level node, its page and address `#room`, `#room/PRESET`. Tape Table and Videotape joined in. Owns `ui/table/page.js`, `ui/tape-table.js`,
`ui/videotape.js`, the library's tree, `ui/os/app/tabletop.js`, `ui/os/core/tabletop.js`. The names change last, in one commit of its own.
- The tape is strung between things: its posts, heads, logs, rollers and magnets are things. The machine may keep its half of the engine.
- **A television** is a thing: it shows a picture of the song, a camera, or one of the tape's heads. Videotape is then: a camera, a record
  head, a loop of tape, a play head, a television. Damage to the tape is damage to both sound and picture, at the same place on the tape.
- A shelf to add from, in kinds: Instruments, Synths, Machines, Tape, Film and glass, Rooms. Few words.

### 2. Camera and glass (branch `claude/room-camera`)
- **Camera**, a thing on a tripod or a rail. It *points at a thing* (a wire, as a string is: `room.aim camera thing`) and keeps it in the picture
  while it moves. Lens (wide to long), height, distance, orbit, how lazily it follows, focus. All can be moved by LFOs and lanes. Its rail
  can be driven by a wheel or a belt, as any arbor.
- **Its film is a picture of the song**: `camera:SLOT` can be used wherever a picture can (the video track, Visual Lab, a television, the export).
  Several cameras; a cut between them is a clip on the video track. The film of a beat depends on the song and the beat alone, so an export and a
  jump show what playing shows.
- A camera that looks at a television that shows the camera: feedback, one frame late, held to a limit, no more than eight deep. Wanted, not an accident.
- **Kaleidoscope**, a tube with two, three or four mirrors that stands before a lens or by itself: mirrors, turn, slip, bits of glass inside
  that tumble. Real reflections of what is behind it, not a filter on the screen, when one looks through it.
- **Coloured glass**: panes, a wheel of panes, a prism, a mirror, a lens. Light through a pane falls on the floor in its colour. Two panes multiply.
  A wheel is a gear and goes with the others. Struck or thrown at, glass sounds and breaks, by the physics engine.
- Glass is never the only bearer of a meaning. No flashing above three times a second, unless a person asks for it.
Owns new folders in `ui/table/things/`, `ui/room/optics*.js`, one hook in `ui/tape-room.js` (`view({ eye, to, lens, size }) -> picture`), one source kind in the video engine.

### 3. Synths (branch `claude/room-synths`)
- **Every rack and every synth stands in the room as itself**: case, panel, knobs, switches, jacks, cables, lamps, display, keys. One thing, `synth`,
  with which one it is. It is built from the panel's own data (`ui/kit/rack-*.js`, `ui/spl/racks`), never drawn by hand one at a time. A new synth
  is in the room the day it is in the racks.
- **Knobs are bodies** with the rendered look (`tools/blender`): lit, turned by a finger, ratcheted where they click. Turning one is the rack's own command.
  Machines may turn them: a rod, a belt, a cam.
- **It is a real instrument**: a track stands at it, its own patch sounds, out of a loudspeaker with a place and a direction. Others hear it: a snare rattles.
- Its sound may go into the tape, and what the room hears may go into its input, if it has one.
- Near: the panel in full. Far: a picture of the panel on the case. Sixty synths in the room must not cost sixty panels: draw what is near, instance the
  knobs, sleep what is silent. Never blurred while it moves.
- No maker's name on anything.
Owns `ui/table/things/synth/`, `ui/room/synth*.js`, `src/stellate88/table/Synth.h`.

### 4. Presets and proof (branch `claude/room-proof`)
- **Presets are scripts**, `ui/spl/room/KIND/NAME.spl`, made of commands and nothing else. A hundred to begin with, in folders: First steps, Bands,
  Clockwork, Tape loops, Film and glass, Synth rooms, Quiet rooms, Disasters, How it works. Each is about one idea that can be said in a sentence, sounds within a
  bar, has a camera that shows it best, and says what to touch first. Not a hundred shuffles of the same ten.
- **Two films wait for this**: Switchyard and Lunar Relay as rooms (`ui/spl/room/film-and-glass/`), with tape decks, a camera and a television. As songs they are done
  (`ui/spl/films/`, `docs/video-studies/WORKSHOP.md`), so sound and scenes can be checked against something. They are not built. They need:
  - **Three tape machines at once**, each with its own loop, speed (a half to double), direction, level and moment to start. `song.tapeTable` is one tape: either it becomes several, or a small deck is a thing that plays
    a recording of the song, which is enough here. In time with the song: Switchyard's third deck comes in three sixteenths late in cue 3.
  - **A recording put on a deck by a command**, printed from a track by the script (`track.bounceInPlace`), and changed at each cue: five cues of four bars, fifteen loops in all. A deck must be told "at bar 9, this loop, backwards, at this speed", as clips on a track are now.
  - **Memory**: eight loops are about 17 MB in 32 bits, half in 16. The engine does not grow for recordings today.
  - **An echo** between the decks and the room: the gap between a record head and a play head, 186 ms and 465 ms, fed back.
  - **A television** that shows a scene of the song's film, by its name or number, also one that stands after the end of the song (the strips do). It holds each frame: 8 and 6.4 a second.
  - **A camera** that goes from one deck to the next at the cues and ends on the television, its moves in bars, as clips on the video track or lanes. Its picture is the film that is exported, title and end card over it.
  - **Two strips in glass**: the contact print of two pictures is two panes in one light, so coloured glass can do it for real. If it cannot, the television shows the finished print.
  - **Damage in one place**: the faults on the beat should come from what stands at the tape (a hammer, a magnet), heard and seen together. That is the reason to have these two in the Room at all.
- **The testing strategy**, below. Owns `tests/room/`, `tools/room-proof.mjs`, `ui/spl/room/`.

## Settled after a reading of the plan (this goes before what stands above)

1. **How many.** Today's 24 things (`ui/os/core/tabletop.js`, `src/stellate88/table/Thing.h`, the 32-bit masks of hearing and sleep in `Tabletop.cpp`) become **64**,
   the masks 64 bits wide. *Synths* does this first of all, in a commit of its own, and pushes it. A thing too many is refused with a reason, never dropped at loading.
2. **Whose patch.** A synth's patch stays where it is, on its track, with its rack, its addresses, lanes and commands. The thing `synth` holds only what
   belongs to a body: place, turn, the loudspeaker's level. The track says at which thing it stands, as a player does, but it keeps its own instrument: a track may now
   *stand and sound*. Its own strip hears the synth direct; the room hears the loudspeaker. So nothing about patches is new, and a synth without a track is a silent one.
3. **The tape** is one path, `song.tapeTable`, with one solver of the path. Every part of it (post, head, log, magnet) gets an id that never shifts, can be chosen,
   moved, aimed at by a camera and driven by a machine as a thing can, and does not count towards the 64.
4. **Names.** `room.tape.*` for what is `tapeTable.*` today, `lesson.*` for lessons, `studio.*` for the other rooms' `room.*`. The sampler's `tape.*` stays.
5. **Film has 25 pictures a second**, counted from the song's first beat. Movement is worked out apart from drawing: `snapshot(frame)` gives where everything is,
   without the screen's clock and without chance, and `render(snapshot, eye, target)` draws it from any eye, with that eye's own culling, complete, without the marks of choosing.
   Playing, jumping and exporting ask for the same frames. *Camera* makes both; they stand in place of `view()`. They work with the page closed.
6. **Feedback**: a television shows frame n - 1. All cameras draw to new targets, then all are exchanged at once. After a jump the last eight are drawn again. Asking twice for a frame gives the same
   picture. What is on videotape is the frame that was being filmed when that bit of tape went by the record head: worked out from the song, not kept as pictures, with the wear laid over it.
7. **Glass**: what is seen in a mirror is the scene drawn again from behind it, cut at the mirror's edge, two bounces at most. Coloured light on the floor is worked out from the panes, not from the picture.
8. **Synths on a phone.** One solid for the case. Knobs are found by arithmetic, not by the physics engine, and become bodies only while something touches them. One mesh to a cap, instanced;
   lettering in an atlas; near and far in batches of their own. Lamps follow the engine's readings and are not worked out twice.
9. **Proof.** After every command only the cheap things are checked. Going back and playing again are checked at the end of a walk and wherever sound or film was touched. Added to what is tried: what must be refused;
   rings of three and more devices; a slot used again after its thing was taken away; mute and solo; the tape backwards; a jump in the middle of feedback; what stands before a mirror; ten minutes on a phone.

## Testing through the graph

There are some sixty kinds of thing. Every pair in every order cannot be tried, and need not be: a thing knows the room and no other thing. So test the
**relations**, once with every kind that can have them, and pairs only where two things truly meet.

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

Every fault found by a person gets a script in `found/`, and the question which of these eight should have found it.

## In what order

1, 2, 3 and 4 begin at once: 2, 3 and 4 work on the Table as it is. 4's map and walks run on today's Table first, and its faults go to whoever owns them.
Then 1 is joined, then 2 and 3, then the names. The physics engine (`claude/physics-engine`) is joined before any of them; nobody else touches
`ui/table/throw.js` or `ui/table/hands.js`.
