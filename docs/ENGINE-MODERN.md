# The engine, measured against a DAW

The sound engine (`src/stellate88`) as it was in December 2026, what was changed, and what is worth doing next. Every number came from the tools named beside it, on one Mac that was also building other things, so read the CPU figures as rough. Nobody has listened to any of this.

A song made before these changes plays as it did. `s88golden` renders 461 older presets and 23 songs to the same samples, bit for bit, and compares the SIMD voices with the scalar ones.

## What it is

- One C++17 engine with no dependencies. It runs as WebAssembly in an AudioWorklet, as a VST3, an AU and a standalone app, and headless in the tests.
- Audio is 32-bit float throughout. Oscillator phases are 64-bit. Blocks are up to the host's size, with control steps inside them.
- Voices run four at a time (NEON, SSE2, wasm SIMD), and match a scalar reference exactly.
- The audio callback allocates nothing and takes no lock.
- Each track has three inserts, a strip EQ and trim, three shared sends, and two groups. Late inserts are compensated.

## Against a current DAW

| | A current DAW | Before | Now |
| --- | --- | --- | --- |
| Mix path | 32 or 64-bit float | Float, residue −128.8 dB | The same |
| Tracks | Hundreds | 8 | 16, and 32 measured |
| Limits | The computer | 256 operator slots, 2 MB, 1536 effect cycles, in every song | None in a new song. Each can be set |
| Saw aliasing under 20 kHz, worst note | −60 to −100 dB | −28.5 dB | −87.8 dB in a new song |
| Saw at 15 kHz | Flat | −4.0 dB | 0.0 dB in a new song |
| FM feedback at full, worst note | Oversampled | +5.8 dB of alias | The same. See the plan |
| An imported sample | Its own rate | 32 kHz, straight lines between samples | Its own rate up to 48 kHz |
| Per-note expression | MPE | Channel bend and pressure | MPE, recorded and played back |
| Cores | Several | One | One. See the plan |

"Residue" is what is left of a sine once the sine is taken away (`s88survey`). Aliasing is energy off the harmonics against the harmonics, C3 to C8 (`s88edge`, `s88measure`).

## What changed

### Sixteen tracks

`numTracks` is 16. The first eight tracks' host parameters keep their ids and their places. Tracks 9 to 16 are appended, which makes 273. The plugin has 16 stereo outputs as well as the mix.

Eight was hard to pass because the number was written into the screens, the parameter list, the plugin's outputs and the fold that packs a longer song into eight. The engine itself did not mind: 32 tracks also built and ran.

| Tracks built | Idle, all tracks | 8 voices on every track | Engine size |
| --- | --- | --- | --- |
| 8 | 0.7% of a core | 10% (64 voices) | 3.3 MB |
| 16 | 1.1% | 24% (128) | 5.4 MB |
| 32 | 2.1% | 42% (256) | 9.5 MB |

Going to 32 is a one-line change in the engine (`-DS88_TRACKS=32`). It adds 240 host parameters and needs screens that can show 32 rows.

### LIMITS

`song.limits` says what a song may use. Each entry is a number, or left out for no limit.

| Limit | Range | What it does |
| --- | --- | --- |
| `tracks` | 1 to 16 | Later tracks are silent and stay in the song |
| `voices` | 1 to 1024 | One note more takes the least audible |
| `operators` | 1 to 65535 | The same, counted in operator slots |
| `slots` | 1 to 4 | Operators in each patch. Those past the number are silent and stay in the song |
| `effects` | 1 to 65535 | Cycles a sample. An insert that does not fit is passed over |
| `rate` | 1000 to 192000 | The mix at this rate |
| `bits` | 1 to 24 | The mix in words this long |
| `memory` | 64 to 1048576 KB | Samples, tables, takes and cubes together |
| `converter` | `CLEAN`, `LADDER`, `8-BIT` | Every track's, unless the track has its own |

There are seven presets, from `FREE` to `3 VOICES`. A song with no `limits` keeps the rules it was made under. A new song has `limits: {}`, which is everything free.

Set them from the console or a script with the `limits.*` commands, or from code with `M.call('limits', 'NAME' or {...})`. The call returns the limits, what the song uses of each, and the presets, which is what a page needs. **There is no page yet.**

### Clean oscillators (rev D)

`song.machine.dsp` is `D` in a new song. The step in a saw, a pulse, SUPERSAW and SUB is then band-limited by a 24-sample windowed sinc in place of a 4-sample spline (`Antialias.h`, `FineStep`). Eight voices of four saws went from 1.85% to 2.3% of a core. Loudness is within 0.1 dB.

Songs marked `B` or `C`, or not marked, are untouched. REV D on the MIX page turns it on for an older song. The demo songs stay on `C`.

### Samples keep their rate

`Bank::addSample` keeps a sound as it came, up to 48 kHz. Above that a windowed sinc brings it to 48, with what folds back 114 dB down. The old path put a 10 kHz tone's image at −20 dB, and folded 18 kHz down to 14 kHz at −3 dB.

A browser's decoder resamples a file to the output rate, so the engine now reads WAV and AIFF itself (`importWav`). A song's own samples come back from its file exactly as they were saved. A second of 48 kHz sound takes half as much memory again as it did at 32.

### MPE

- A zone is set by the controller's own configuration message, or by the `mpe` command: `M.call('mpe', { lower: 15, bend: 48 })`. In the machine it is `midi.mpe` and `midi.mpeBend`.
- Each finger has its own bend, pressure and slide (CC 74). A zone's notes go to the tracks on its master channel, or to the selected track.
- Recording keeps each note's curves with the note, as `x: { b, p, y }`, thinned to the fewest points that hold their shape.
- `SLIDE` and `BEND` are new modulation sources beside `PRESSURE`. They reach every destination, including CUBE X, Y and Z.
- Neural 9's matrix has twelve new destinations, `OP A FROM B` to `OP D FROM C`. A connection written at 0 can be opened by a finger.
- Four presets use it: TOUCH CUBE, TOUCH CHOIR, TOUCH MATRIX and TOUCH COUPLED.

A player or a physical model reads a note's values as one set (`Expr.h`, the modeller's header). `Engine::noteValues` fills it:

| Field | From | Range |
| --- | --- | --- |
| `bend` | The channel's bend and the note's own, added | Semitones |
| `press` | The greatest of channel, key and finger pressure | 0 to 1 |
| `slide` | CC 74, .5 at rest | 0 to 1 |
| `lift` | Release velocity, 0 while the key is down. Recorded as the note's `rv` | 0 to 1 |

The rates of change are the reader's to take (`Expr::feed`).

Known gaps:

- The same pitch held on two member channels shares one expression.
- An arpeggio loses the key's expression, except on the key's own pitch.
- Notes sent out to other gear carry pressure only.
- The Studio page has no MPE switch. A controller that sends the configuration message needs none.

### Names

`PERIOD`, the 16-bit converter at 39 kHz, is now `LADDER`. A song that says `PERIOD` still opens. The story of a 1988 machine is out of the engine's settings, defaults and comments. Names on screen such as MXA-88 and DSP-88 are left for the docs and UX streams.

## The plan, ranked

Nothing old has to be kept (`docs/ux/STREAMS.md`, 22 December 2026). So the first work after the merge with the modeller is to take the old paths out, not to add to them:

- Rev B and C, and the switch between revisions. Every song is on the clean oscillators.
- `machine.expanded`, its memory rules and its card. A song without limits is free.
- The host parameters in two parts. One block for each track, all alike, then the song's.
- The `PERIOD` alias. `LADDER` and `8-BIT` stay as effects.
- The shipped songs converted once, with the glue and tape they rely on written into them, so that new songs can start with neither.

After that:

| | What | Why | Cost | Risk | Old songs change |
| --- | --- | --- | --- | --- | --- |
| 1 | Oversample FM with feedback, and phase distortion, 2 or 4 times in rev D | The worst aliasing left: +5.8 dB for FM feedback at full, −30 dB for the resonant PD shapes | Medium. Up to twice the CPU for those operators | Feedback sounds different when it is oversampled, so presets need levelling and hearing | No, rev D only |
| 2 | A page for LIMITS and one for MPE | Both work and neither can be seen | Small, UX | Low | No |
| 3 | GLUE and TAPE at 0 in a new song | A new song starts with 30 of glue and 20 of tape on the master. A DAW starts with nothing | One line in `M.MIX_DEFAULTS` | New songs get a little quieter and plainer. Needs ears | No |
| 4 | 32 tracks | People expect it | Small in the engine, large on screen | Tracks 17 to 32 must be appended to the host's parameters | No |
| 5 | Stereo samples | An import is mixed to mono | Medium: the sample path, SIMD, memory | Medium | No |
| 6 | Band-limit the triangle's corners and the combined waves | They alias too, more quietly | Small | Low | No, rev D only |
| 7 | More than one core | See below | Large | High | No |

Several cores are not worth it yet. A full 16 tracks of 8 voices took 20 to 24% of one core, and 256 voices took about 40%. In the browser, threads need special server headers. Rendering tracks on a few threads would be the way in, since each track's voices and inserts are independent until the mix. Rendering ahead, as DAWs do for tracks nobody is playing, would come after that.

## Measuring it again

    cmake -S . -B build/engine -DS88_PLUGINS=OFF -DS88_NATIVE=OFF
    cmake --build build/engine -j4
    cd build/engine && ./s88survey && ./s88edge && ./s88measure

The tests are `s88limits`, `s88mpe`, `s88import` and `s88edge`, with `s88golden` for what must not change.
