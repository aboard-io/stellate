# The room: where a band stands

Assign a track to each instrument to play several parts in one shared Room. A trombone, piano and snare can have independent performances and mixer strips while their sounds reach the same microphones.

See [How it goes](#how-it-goes) for mixer behavior and [Synths in the room](ROOM-SYNTHS.md) for a rack with its own loudspeaker.

## Three ways

- **Play a shared instrument.** Route a second track of notes to the same instrument with `playsInto`. The engine combines keys and pedals in `Hands.cpp`. Both performances share a mixer strip.
- **Play an object in the Room.** Use a stand host, `{ id: 'stand', state: { slot } }`. The engine reads the track's notes at their sample positions and returns the near microphone signal before the track's effects. The track retains mute, solo, level, pan, sends, freeze and stem export.
- **Place a rack or drum machine.** Keep its patch on the track and use `track.stands` to associate it with a loudspeaker in the Room. The strip plays the direct signal. The room receives the loudspeaker signal.

## Singers

On the Singers shelf, choose Soprano, Mezzo-soprano, Alto, Tenor, Baritone, Bass or Choir. The figure holds an open score and follows the words on its track. Choose **Near** to see the lips. Drag the jaw down to bring the voice up. Tap the chest to hear it ring, or drag across it to set the resonance. With reduced motion, only the mouth and jaw articulate.

When you bring a song into the Room, the leading voice layer chooses the figure. Changing Bass to Tenor changes the carving at the same seat. See [Singing bodies](SINGING-ROBOTS.md) for timing, damage and saved songs.

## How it goes

**Who plays.** A thing is played by the track that stands at it: one track at one thing. A second hand plays into that track, as on any
piano. By hand, by a roll or by a machine it is played whoever stands there. With no track it only listens, and the room's pair hears it.
Every player has their own keys, three pedals, bend and loudness. The notes of the room's own track go to the chosen thing, as before, if
nobody else stands there.

**Mute and solo.** Muting a player stops the performance at its source. Closing the near microphone alone would still let other instruments hear the player. A muted instrument can still resonate into the stereo pair. Solo a player to hear that performance through its near microphone and the pair. Solo the Room to keep all players active and hear only the pair.

**Microphones.** The near one stands 30 cm from its instrument and is turned to it, so it hears a neighbour as softly as distance makes it,
and half of that. It is mono. The pair is the Table's two microphones, and its strip is the Table's track. A thing on a string has no
microphone: its sound goes where the string goes, once.

**DRY · ROOM** controls the balance. At the left you hear only near microphones. At the right you hear only the stereo pair. The midpoint keeps both at their original levels.

**Processing order.** The engine processes the Table track first. Each player's near microphone is ready in the same block, so routing through the Room needs no extra delay compensation.

**Hearing.** Every instrument reads pressure from at least one simulation step earlier. All instruments publish together, so changing their order leaves the result unchanged. Low gain and limited input let feedback between instruments die away. Paths below −90 dB switch off.

**The room itself.** Choose width, depth, height and a finish from curtain, wood, plaster, stone, felt and glass.
The pair hears the direct sound, four walls, the ceiling, the floor and a diffuse tail. The room and each player have their own
rack of mixer inserts. See [the physics review](ROOM-PHYSICS.md) for the signal paths and how edits reach them.

**Who hears.** Moving a microphone changes the recording. Moving a camera changes the view.

For a numerical comparison of two seats in an SDK app, use RoomKit.

```include
source:room-seat-measurements
```

## What it costs

These CPU measurements used one core of a shared machine. The same open piano used 27–35% across runs, and full passes of Everybody varied from 45% to 87%. The table takes the fastest of several passes for each beat and includes both results where measurements straddled a merge.

| | on the whole | the dearest beat |
|---|---|---|
| Trio in a room | 28 to 45 % | 36 to 54 % |
| Everybody, six | 44 to 52 % | 49 to 72 % |
| Everybody, the piano without its pedal | 28 % | 35 % |
| Six, and nobody plays | 2 % | |

The open piano strings cost the most CPU time. A quiet object sleeps when it hears nothing. All listeners sleep three seconds after the last player stops. Air paths below −90 dB switch off. Distance affects level, but an active model always runs at full detail.

## Left to others, and left out

Listening bodies sample pressure through their own models. The piano listens through its lid, the winds at their openings.
Nothing on the Table sings, so a track's words are not used. The cello and the guitar do not bend with their track. A frozen player is not
heard by the others.

## What the song throws, and where it carries the microphones

Two lists in the Room's state, in sixteenths of its own round (`bars`):

- `flings`: `[when, what, x, y, z, vx, vy, vz, turns x, y, z]`, at most 512 per round (`MOST_FLINGS` in `src/stellate88/table/Thing.h`). What: brick, ball, coin, mallet, axe, 0 to 4. Centimetres and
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

The top bar offers Arrange, Room, Canvas and Map. Switching views keeps the selected track, playback and solo state. Use `#song` for the arrangement, `#room/in` for the Room and `#map` for the Map. See [the surface](SURFACE.md) for navigation.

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
