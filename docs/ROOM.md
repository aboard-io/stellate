# The room: where a band stands

Assign a track to each instrument to play several parts in one shared Room. A trombone, piano and snare can have independent performances and mixer strips while their sounds reach the same microphones.

See [How it goes](#how-it-goes) for mixer behavior and [Synths in the room](ROOM-SYNTHS.md) for a rack with its own loudspeaker.

## Three ways

- **Play a shared instrument.** Route a second track of notes to the same instrument with `playsInto`. The engine combines keys and pedals in `Hands.cpp`. Both performances share a mixer strip.
- **Play an object in the Room.** A player created for a Room piece uses a stand host, `{ id: 'stand', state: { slot, body: true } }`. The engine reads the track's notes at their sample positions and returns the near microphone signal before the track's effects. The track retains mute, solo, level, pan, sends, freeze and stem export.
- **Seat a track.** Use `stand.put` for one track or `stand.all` for the band. Each track keeps its patch and sends its sound and notes to the body at `track.stands`. The keys move even when the body's own voices are asleep.

## Singers

Open **Add** and choose **Singers**. The bellows follow the phrase. The collar shows the track color and follows the pitch. Choose **Near** to see the lips move.

When you bring a song into the Room, the leading voice layer chooses the figure. Changing Bass to Tenor shortens and narrows the brass throat at the same seat. See [Singing bodies](SINGING-ROBOTS.md) for timing, damage and saved songs.

## How it goes

**Who plays.** One track plays each seated instrument. Route another track into the first to share it. You can also play by hand, with a roll or with a machine. The Room track plays the selected object if it has no player.

**Mute and solo.** Muting a player stops the performance at its source. Closing the near microphone alone would still let other instruments hear the player. A muted instrument can still resonate into the stereo pair. Solo a player to hear that performance through its near microphone and the pair. Solo the Room to keep all players active and hear only the pair.

**Listen.** Open **Walls & air**. Choose **Direct · Arrange mix** to hear the mix from Arrange. Choose **Mics · Add room sound** to hear the pair and the reflections. The song saves this choice. In SPL, use `room.listen direct=true` or `room.listen direct=false`, respectively.

**Room air** sets how much of the pair you hear. A seated track keeps its close signal on its own strip. For objects the Room plays itself, the slider fades from the close microphone to the pair.

**Processing order.** The engine processes the Table track first. `Band::source` hands a seated performance to the physical model when you prepare the instrument, change a part or throw it. The two sounds fade across while the engine matches their levels. Restore the instrument to hear the patch again. Blows and sympathetic vibrations can still sound between notes.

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
Seated singing tracks pass their sound and phone cues into the singing bodies (see [Singing bodies](SINGING-ROBOTS.md)). The cello and the guitar do not bend with their track. A frozen player is not
heard by the others.

## What the song throws, and where it carries the microphones

Two lists in the Room's state, in sixteenths of its own round (`bars`):

- `flings`: `[when, what, x, y, z, vx, vy, vz, turns x, y, z]`, at most 512 per round (`MOST_FLINGS` in `src/stellate88/table/Thing.h`). What: brick, ball, coin, mallet, axe, shot, 0 to 5. Centimeters and
  centimeters a second. It is thrown as a hand would throw it, and it belongs to the round: a jump into the middle finds the same things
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

The view bar offers Arrange, Notation, Room, Canvas and Map. Switching views keeps the selected track, playback and solo state. Use `#song` for the arrangement, `#room/in` for the Room and `#map` for the Map. See [the surface](SURFACE.md) for navigation.

`stand.all` gives every track that has none yet a place, in one step:

- A rack or a drum machine stands as itself, with its knobs, on a stand that puts its panel at the hands; its loudspeaker is on one too. A track with one modeled sound that has a body here stands at that body. Any
  other track stands at a loudspeaker on a stand (kind `speaker`) and keeps its own sound, untouched.
- Like stands with like, in this order: drums, mallets, brass, winds, keys, guitars, strings, voices, machines. Up to six meters of them
  stand in one shallow arc. More stand in staggered rows, the machines in front.
- The desk uses the song's faders. Unity is at the top (100). A seated instrument starts at 50% LOUD or LEVEL. The pair follows each player's fader and returns on the Room channel.

The Room holds 64 things. Run `S88_ENGINE_DIR=build/engine node tools/room-steady.mjs` to check loudness, peaks and Direct playback across the GM programs and shipped songs.

### Which models have a body

The 237 models across 19 families in `ui/model.js` describe sound sources. The 128 General MIDI programs share 80 unique Room bodies. See [the program map](../ui/table/gm-room.json) for each assignment.

| Family | Models | Example bodies in the Room |
|---|---|---|
| Winds (`WIND`) | 26 | clarinet, saxophone, flute, oboe, bassoon, recorder, pan-pipes, ocarina, shehnai, blown-bottle, whistle |
| Brass (`BRASS`) | 6 | trombone, trumpet, muted-trumpet, horn, tuba, cornett |
| Guitars, lutes, plucked strings (`GUITAR`) | 35 | guitar, nylon-guitar, steel-guitar, electric-guitar, overdriven-guitar, banjo, sitar, koto, shamisen, dulcimer, finger-bass, fretless-bass, upright-bass |
| Struck, and keys (`STRUCK`) | 18 | clav, clavkeys, celesta, glockenspiel, marimba, xylophone, concert-vibraphone, tubular-bells, music-box, kalimba, tine-piano, harpsichord |
| Bowed strings, reeds, skins, percussion (`PHYS`) | 52 | cello, violin, viola, double-bass, fiddle, pedal-harp, accordion, harmonica, bagpipe, kick, snare, melodic-tom, taiko, woodblock, steel-pan |
| Hands and gongs (`HAND`) | 19 | applause-hands, breath-mouth, crash, agogo |
| Piano (`PIANO`) | 1 | piano, upright-piano, electric-grand |
| Synthesis and other families (12 `M.KINDS`: `ADD`, `SPECTRA`, `VECTOR`, `SPLICE`, `SHAPER`, `FORMANT`, `CHAOS`, `FM6`, `FM4`, `BUILT`, `NET`, `WILD`) | 80 | synth, tonewheel-organ, pipe-organ, harmonium, speaker |
| Voices | | singer, baritone, choristers, giant, kettle, automaton, robot |

Additional GM program mappings use `ui/table/gm-room.json` (for example `bird`, `blast-barrel`, `conch`, `crotales`, `fret-hand`, `helicopter`, `orchestra-box`, `telephone`). A track without a matching body plays through a speaker.
