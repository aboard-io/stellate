# Studios as instruments

Use **Change the sound** on a track to choose a rack or studio. Select **Open it** to edit the instrument while the song plays. Each track keeps its own settings, even if two tracks use the same studio. Saving the song or undoing an edit includes those settings.

| | where |
|---|---|
| What an instrument is, and the song as the engine plays it | `ui/os/core/hosts.js` (`S88Hosts`) |
| What each studio says of itself | `ui/os/core/host-studios.js` |
| A rack's moved knobs, matrix and corners, before it is compiled | `ui/os/core/rack-passes.js` |
| A rack's own face, its controllers and lines of movement | `ui/room-face.js` |
| A studio's own page, on a track | `ui/track-studio.js`, `ui/room.html` |
| In the engine | `patch.rack[12]`, `rackCube`, destinations RACK 1 to 12 (`Dests.cpp`), `Machine::setLive` |
| Tests | `tests/hosts.test.mjs`, `tests/browser/instruments.mjs` |

## Two kinds

**Rack.** The track plays a patch stored as a design in `song.micro`. The engine runs a LIVE instance for each voice.

**Studio.** A studio can have several parts. The song stores the entire instrument on one track.

    track.host = { id, v, name, notes: KEYS | OWN, cc, state }

`S88Hosts.expand(song)` replaces a studio track with its component tracks for playback. It adds programs, wave sets and buses to the corresponding song lists. When an event such as a recorded note comes back from the engine, `strip` removes the expansion. If the song has no studio, the original object passes through unchanged.

Export, film playback and the DJ page all use the expanded song. Check this step first if you hear different instruments on two playback paths.

`notes: KEYS` plays the studio from this track's notes. `OWN` plays the patterns made in the studio, one to each of this
track's patterns (the Drone Lab: held).

## What an instrument declares

| field | |
|---|---|
| `id`, `title`, `about`, `v` | `v` is the version of its state |
| `face`, `frame` | which page the room shows |
| `in` | `{ notes, audio }` |
| `parts` | how many of the engine's tracks it takes (0: the track's own voice) |
| `latency` | in samples. 0 for all of these |
| `fresh()`, `presets()` | a new state, and named ones |
| `params(state)` | `{ key, name, unit, min, max, def, rate, value }`, the fields docs/MODELLER.md gives an input |
| `set(state, key, value)` | |
| `slots` | what RACK 1 to 12 move in it: `{ name, dst }` |
| `build(state, ctx)` | its tracks, a key's note in each, its bus, programs and wave sets |

A small face is not drawn yet: on the timeline an instrument is its name and OPEN.

## Moving its knobs

Assign up to twelve live controls per rack. In **Knobs**, choose **Move** to assign a knob to RACK 1–12. **Lane** and **MIDI** assign a destination automatically. A pattern lane, one of four LFOs, the modulation matrix, a timeline lane or a controller can drive these destinations.

Unassigned knobs are constants in the compiled program. Turning them still changes the sound immediately. Assign a destination to modulate them. A studio supplies its own twelve controls, each available to a timeline lane or controller.

A macro is several knobs on one of the twelve.

## Which studios

Instruments now: every rack file; the Drone Lab; STELLATE 85; ACID and PULSE; and, on a page of their own,
Drum and Bass, Dub Cartridge, Perform Desk, Synth Drop Lab, Tonnetz, Harmony Lab, Chords, Melody Room.

Those last ones work on a small song of their own. The song plays what was left there: its tracks and patterns, at this
song's tempo. What a studio makes as it runs (the falling balls, the cells) sounds here only once it has written notes.

Not instruments, and why:

| | |
|---|---|
| Ear, Counterpoint, Form, the Tape, Splice and Grain studies, Genre Ears, Genres, Life, Visuals | they teach or show. There is no sound of theirs to play |
| Mix, Tape, DJ, Loss | they work on a whole song or a recording, not on notes |
| `tool-*` | effects. They go in a track's inserts |
| Chord Compass | it sends chords to the song's own tracks |
| Granular pages (`grain-*`) | the engine's grain operator already is a sound in the picker |
| MONO 32 and the old Web Audio modules | they made sound in the browser, out of the song's reach. Rebuilt as engine modules in the [Eurorack builder](EURORACK.md) |

## Limits

- The engine plays 32 tracks. A studio of four parts takes four of them. Parts that do not fit are not heard, and the
  room says how many. The limit belongs to the engine; raising it raises this.
- A song has 4 buses. A studio that brings a bus and finds none free plays without its bus effects, and says so.
- A studio of several parts keeps its own mixer: the track's level, pan, mute, solo and sends apply; its EQ and inserts
  apply only where the studio brings no bus.
- The track's LFOs reach a studio through RACK 1 to 12, except the Drone Lab, which has twelve LFOs of its own ([DRONE.md](DRONE.md)). It is one
  part, in the first of the track's inserts; two of the track's own inserts follow it.
- There is no freeze on this branch. Export plays every instrument, since all of them sound in the engine.
- HEAR IT ALONE (Drone Lab) and PLAY (STELLATE 85, and the studios on a page of their own) sound on an engine of their own, over the song.
