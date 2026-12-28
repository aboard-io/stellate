# The room: where a band stands

The Table is one instrument on one track. Here it becomes a room that several tracks play in: a trombone, a piano and a snare, each
played by its own track, each heard by the others. Two questions decide the rest: how a track plays a thing (1), and where the
microphones go (3).

## Three ways

**A. The tracks play into the Table's track.** `playsInto` is there already: a track of notes only, playing another one's instrument.

- Format: nothing new but which thing it means, and that changes with every move of the tracks.
- Engine: `Hands.cpp` makes one set of keys and pedals of all who play in. For two hands on one piano that is right. For a trombone and
  a piano it is wrong, and would have to be taken apart again.
- For a person: no strip. The header says "→ Table", the fader is gone. Three players, one fader.

**B. A place in the room is the track's instrument.** A track's instrument is already `track.host = { id, state }`: a drone, a drum
machine, the Table itself. One more, `stand`, with one number in it: which thing of the room it stands at.

- Format: no new field in a song. `host: { id: 'stand', state: { slot } }`. The engine's track gets one number, `stands`.
- Engine: the Table reads the notes of each such track where it reads its own today, on their sample. What the near microphone hears is
  put where the track's own voices would have been, before its effects. From there it is a track as any.
- For a person: everything they know. Mute, solo, fader, pan, effects, sends, freeze and stems are the track's. Give the track another
  sound and it has left the room; Undo, and it is back.

**C. A room of the song's own.** `song.room`, beside tracks and buses, with its own place in the mixer.

- Format: a new part of the song, with its own commands, undo, saving, merging of two songs, and a strip that is neither track nor bus.
- Engine: a stage between the voices and the tracks; the Table is made twice.
- For a person: clear, and one more thing to learn. The Table and the room would do the same and be two.

**B is taken.** It costs one number, and what is hardest to get right (mute, solo, moving tracks, two hands on one piano) is what tracks do
already. What it does not give: two rooms in one song. There is one Table in a song, and so one room.

## How it goes

**Who plays.** A thing is played by the track that stands at it: one track at one thing. A second hand plays into that track, as on any
piano. By hand, by a roll or by a machine it is played whoever stands there. With no track it only listens, and the room's pair hears it.
Every player has their own keys, three pedals, bend and loudness. The notes of the room's own track go to the chosen thing, as before, if
nobody else stands there.

**Mute and solo.** A muted player stops playing: it is not enough to shut the microphone, for the others hear it too. The instrument still
answers in the pair. Solo a player, and only they play, heard by their own microphone and by the room. Solo the room, and all play, heard by
the pair alone.

**Microphones.** The near one stands 30 cm from its instrument and is turned to it, so it hears a neighbour as softly as distance makes it,
and half of that. It is mono. The pair is the Table's two microphones, and its strip is the Table's track. A thing on a string has no
microphone: its sound goes where the string goes, once.

**DRY · ROOM**, one slider: left, the near ones alone; right, the pair alone; in the middle both, as they are.

**The order.** The Table's track is worked out first of all tracks, so that the near microphones are there when the others begin. Nobody is
a block late, and there is nothing for the delay compensation to know.

**Hearing.** Every ear reads what was in the air a step ago or more, and all publish together, so the order of things does not matter. An
ear is far softer than an instrument, and what comes in is held to a limit: a round of things that hear each other dies away. Under -90 dB
an ear is shut.

**The room itself.** Choose width, depth, height and a finish from curtain, wood, plaster, stone, felt and glass.
The pair hears the direct sound, four walls, the ceiling, the floor and a diffuse tail. The room and each player have their own
rack of mixer inserts. See [the physics review](ROOM-PHYSICS.md) for the signal paths and how edits reach them.

**Who hears.** The microphones, never the camera.

## What it costs

One core of a shared machine, on which the same open piano took anything from 27 to 35 %. So each beat is the fastest of several passes, and
where it was measured before and after the last merges both are given. Whole passes of Everybody ran from 45 to 87 %.

| | on the whole | the dearest beat |
|---|---|---|
| Trio in a room | 28 to 45 % | 36 to 54 % |
| Everybody, six | 44 to 52 % | 49 to 72 % |
| Everybody, the piano without its pedal | 28 % | 35 % |
| Six, and nobody plays | 2 % | |

The strings of the open piano are the dearest thing by far. What sleeps: a thing that is quiet and hears nothing; every ear, three seconds
after the last player; any way through the air under -90 dB. Nothing gets simpler with distance yet: a thing sounds in full or not at all.

## Left to others, and left out

Listening bodies sample pressure through their own models. The piano listens through its lid, the winds at their openings.
Nothing on the Table sings, so a track's words are not used. The cello and the guitar do not bend with their track. A frozen player is not
heard by the others.

## What the song throws, and where it carries the microphones

Two lists in the Room's state, in sixteenths of its own round (`bars`):

- `flings`: `[when, what, x, y, z, vx, vy, vz, turns x, y, z]`, at most 48. What: brick, ball, coin, mallet, axe, 0 to 4. Centimetres and
  centimetres a second. It is thrown as a hand would throw it, and it belongs to the round: a jump into the middle finds the same things
  broken, and the next round begins whole.
  For an instrument, use `100 + slot`. Three nulls for the place mean it leaves its stand.
  With a starting place it waits out of sight there until launch.
  For example, `room.throw what="slot:2" when=8 way=[0,100,300]` throws the actual player.
  The song keeps `flingVersion` for the older motion of the first films.
- `walk`: for each microphone a list of `[when, x, y, z]`, at most 64. It goes from one place to the next in a straight line, setting off and
  arriving gently. A microphone put somewhere by hand stays there, and its list is gone.

A start may have `parts: [8, 8, 6]`: its players' notes are then cut into a scene for each part, for a pattern holds sixteen bars.
"Air, with bricks" has all three (`tools/table-bricks.mjs`, `tests/table/bricks.test.mjs`).

## The arrangement in the room

Arrange, Room and Map in the bar are three views of one song. The track that is chosen, what plays and what is solo carry over.
Address of each: `#song`, `#room/in`, `#map`.

`stand.all` gives every track that has none yet a place, in one step:

- A rack or a drum machine stands as itself, with its knobs, on a stand that puts its panel at the hands; its loudspeaker is on one too. A track with one modelled sound that has a body here stands at that body. Any
  other track stands at a loudspeaker on a stand (kind `speaker`) and keeps its own sound, untouched.
- Like stands with like, in this order: drums, mallets, brass, winds, keys, guitars, strings, voices, machines. Up to six metres of them
  stand in one shallow arc. More stand in staggered rows, the machines in front.
- Each track's near microphone goes to its own channel, with its effects and its fader. The pair hears all of them together, on the Room's
  own channel.
- The room hears a player before the fader. So LEVEL of a loudspeaker is its loudness in the room, set to the fader when it is seated, and
  its near microphone is turned up by as much: the channel stays as loud as it was (`Synth::preamp`).

Measured on the 34 songs that ship, 28 December 2026: the loudness of the whole song changes by 2 dB at most, and it costs 1 to 12 % of a
core more. The Room holds 64 things.

### Which models have a body

About 130 acoustic models are in the engine. By family, with those that have a body in the Room. A track
is played on a body only where body and model are the same instrument: the Room's harp is a wind harp, its chimes are wind chimes, and its
vibraphone has six bars, so those stay out of it.

| Family | Models | Bodies in the Room |
|---|---|---|
| Winds | 26 | clarinet, saxophone |
| Brass | 6 | trombone |
| Guitars, lutes, plucked strings | 35 | guitar |
| Struck, and keys | 18 | clavinet, marimba |
| Bowed strings, reeds, skins, percussion | 52 | cello, kick, snare |
| Hands and gongs | 18 | |
| Piano | 1 | piano |
| Voices | | singer, baritone, choristers, giant, kettle |

The rest are loudspeakers until their bodies are made, a family at a time, from shared parts (docs/INSTRUMENTS.md).
