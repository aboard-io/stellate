# Studios as instruments

A track's instrument can be a rack or a whole studio. Choose it in the sound picker. OPEN shows its own page in a window
over the timeline, and the song plays on. What you change there is an edit of the song: saved with it, undone with it.
Two tracks can hold the same studio, set differently.

| | where |
|---|---|
| What an instrument is, and the song as the engine plays it | `ui/os/core/hosts.js` (`S88Hosts`) |
| What each studio says of itself | `ui/os/core/host-studios.js` |
| A rack's moved knobs, matrix and corners, before it is compiled | `ui/os/core/rack-passes.js` |
| Presets, controllers, lanes, the page in the window | `ui/host-window.js`, `ui/host-window.css` |
| The window itself: docked, floating or full, its tab, Escape and F6 | `ui/kit/window.js` |
| In the engine | `patch.rack[12]`, `rackCube`, destinations RACK 1 to 12 (`Dests.cpp`), `Machine::setLive` |
| Tests | `tests/hosts.test.mjs`, `tests/browser/instruments.mjs` |

Addresses: `#/?over=instrument/2` opens track 2's instrument.

## Two kinds

**A rack is the track's voice.** Its patch is a design in `song.micro`, and the engine runs it LIVE, a copy a voice. Every
track that already played a rack is one of these.

**A studio has several parts.** The song keeps it whole on one track:

    track.host = { id, v, name, notes: KEYS | OWN, cc, state }

`S88Hosts.expand(song)` makes the song the engine is given: the studio's tracks stand in for the one, its programs and
wave sets join the song's lists, its bus becomes a bus. `strip` takes them out of what the engine gives back (a recorded
note). A song with no studio in it goes to the engine as the same object, byte for byte. Export, the film and the DJ page
use the same expanded song, so they sound the same.

`notes: KEYS` plays the studio from this track's notes. `OWN` plays the patterns made in the studio, one to each of this
track's patterns (the Drone Lab: held).

## What an instrument declares

| field | |
|---|---|
| `id`, `title`, `about`, `v` | `v` is the version of its state |
| `face`, `frame` | which page the window shows |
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

Twelve of a rack's knobs can move while it sounds: RACK 1 to 12, which a pattern's lanes, the four LFOs, the mod matrix, a
timeline lane and a controller all reach. In KNOBS, MOVE gives a knob one of the twelve; LANE and MIDI do it for you. Until
then a knob is a number compiled into the program: turning it on the page is still heard at once, but it cannot be
modulated. A studio's twelve are its own list, and each of its knobs also takes a timeline lane and a controller.

A macro is several knobs on one of the twelve.

## Which studios

Instruments now: every rack file; the Drone Lab; STELLATE 85; ACID and PULSE; and, on a page of their own inside the window,
Drum and Bass, Dub Cartridge, Perform Desk, Synth Drop Lab, Bandstand, Life Sequencer, Gravity Arp, Pendulum Clock, Pocket
Canvas, Tonnetz, Harmony Lab, Cubes, Chords, Melody Room.

Those last ones work on a small song of their own. The song plays what was left there: its tracks and patterns, at this
song's tempo. What a studio makes as it runs (the falling balls, the cells) sounds here only once it has written notes.

Not instruments, and why:

| | |
|---|---|
| Ear, Counterpoint, Form, Oscillator / Tape / Splice studies, Genre Ears, Genres, Solar, Life, Visuals | they teach or show. There is no sound of theirs to play |
| Mix, Tape, DJ, Loss | they work on a whole song or a recording, not on notes |
| `tool-*` | effects. They go in a track's inserts |
| Chord Compass | it sends chords to the song's own tracks |
| Granular pages (`grain-*`) | the engine's grain operator already is a sound in the picker |
| MONO 32 and the old Web Audio modules | they made sound in the browser, out of the song's reach. Rebuilt as engine modules in the [Eurorack builder](EURORACK.md) |

## Limits

- The engine plays 16 tracks. A studio of four parts takes four of them. Parts that do not fit are not heard, and the
  window says how many. The limit belongs to the engine; raising it raises this.
- A song has 4 buses. A studio that brings a bus and finds none free plays without its bus effects, and says so.
- A studio of several parts keeps its own mixer: the track's level, pan, mute, solo and sends apply; its EQ and inserts
  apply only where the studio brings no bus.
- The track's LFOs reach a studio through RACK 1 to 12, except the Drone Lab, which has twelve LFOs of its own ([DRONE.md](DRONE.md)). It is one
  part, in the first of the track's inserts; two of the track's own inserts follow it.
- There is no freeze on this branch. Export plays every instrument, since all of them sound in the engine.
- HEAR IT ALONE (Drone Lab) and PLAY (STELLATE 85, and the studios on a page of their own) sound on an engine of their own, over the song.
