# The song

What a song is made of, field by field, and the parts that play it: mangles, performance moves, scenes, modulation, SUBs, pads, the music driver, tunings, and the machine's budget of voices and memory.

## 1. The song

A song is a tree of plain data. It holds tracks, patterns, sounds, chords, scenes and an order of sections. There are three readers of it:

| Part | Where | What it does |
| --- | --- | --- |
| Schema | `ui/os/doc/schema.js` | names every field with its type, range and default; refuses an edit out of range |
| Model | `ui/model.js` | makes new songs, tracks, patches and operators with their defaults; holds the shared tables |
| Engine | `src/stellate88/Model.cpp`, `Song3.cpp`, `Chords.cpp` | `songFromJson` reads the object into its own structures and brings each number into range |

The engine receives the song as an object. A person writes it as an SPL script. `ui/os/doc/song-spl.js` goes both ways: `write(song)` makes the script and `build(data)` makes the whole song again. Only what differs from the defaults is written. The songs the machine comes with are kept this way, in `ui/spl/songs` and `ui/spl/scores`.

### Writing a song in SPL

There are two styles. The first builds a song with commands. `song.init` makes an empty song of eight tracks, `phrase.put` writes notes as text, and the library `songs` gives `setup`, `drums`, `beat` and `part`. [A first song](../../ui/docs/first-song.md) walks through it.

```spl
use "songs"
song.init
song.name value="ONE BAR"
song.bpm value=112
song.key value=9
setup(1, 1, "BASS", 80, [0, 0, 0])
preset.load for="patch" name="Fat saw bass" t=1
phrase.put t=1 bar=1 bars=1 text="a1@2 ~@2 a1@2 c2@2 ~@2 a1@2 g1@4"
```

In a phrase `@2` is a length in steps, `~` a rest, `[a3,c4,e4]` a chord and `|` a bar line. A note with no `@` lasts four steps.

The second puts a whole song in one command, `song.put`. A saved song ends in it.

```spl
song.put value={
  name: "TWO BARS UP", bpm: 100, key: 9, scale: "MINOR",
  tempo: [{bar: 0, bpm: 100, to: "LINE"}, {bar: 4, bpm: 120}],
  swell: 10,
  tracks: [
    {name: "BASS", mode: "MONO", patterns: [
      {name: "A", len: 16, notes: [[0, "A1", 2], [4, "A1", 2, 90], [8, "C2", 4], [14, "G1", 2, 110, {g: 1}]],
       lanes: [{dst: "CUTOFF", vals: [40, -1, -1, -1, 90, -1, -1, -1, 60, -1, -1, -1, 110, -1, -1, -1], shape: "GLIDE", intensity: 60}]}
    ]}
  ],
  scenes: [{id: "a", name: "LOOP", pats: [0]}],
  sections: [{scene: "a", bars: 8}]
}
```

A note row is `[step, pitch, length, velocity, {more}]`. The length is 1 and the velocity 100 when left off. A pitch is a name or a number, where C4 is 60. On a drum track it is a pad: `KICK`, `SNARE`, `CLAP`, `HAT`, `OPEN HAT`, `TOM`, `RIM`, `BELL`, or its number from 0. A track's `mode` is written `POLY`, `MONO`, `DRUMS` or `AUDIO`. A script that is not a song is refused with the place and the reason.

### Versions

The song version is 4, in `v`. `S.migrate` in the schema and `migrateSong` in the engine both read older songs and give version 4.

| Read from | What the loader folds in |
| --- | --- |
| no version | taken as version 2; version 1 is not read |
| 2 | clips become scenes and sections; the track's mangles are copied to each of its patterns; a pattern's one lane, a track's one insert and the song's one chord line become the first of a list |
| 3 | a MANGLE operator's chain moves to the operator on its left, and its socket is OFF |
| more than 32 tracks | folded into 32 ([22.1](#221-eight-tracks)) |
| older names | read under the current ones: sound types, effects, destinations, sample and preset names |

The fixtures are `tests/fixtures/v2`, `tests/fixtures/v3`, `tests/fixtures/fold` and `tests/fixtures/names.json`. `tests/commands/kernel.js` checks the JavaScript side and `tests/s88arrange.cpp` the engine's.

`S.validate` checks a whole song: types and ranges, and that every reference exists, lanes have their steps, SUBs fit and do not overlap, and a drum track has a kit. `S.checkOp` checks one edit.

### Song fields

| Field | Type | Range | Default | Meaning |
| --- | --- | --- | --- | --- |
| `v` | int | 1 to 4 | 4 | the version |
| `name` | text | 24 characters | UNTITLED | |
| `bpm` | number | 20 to 300 | 120 | the tempo |
| `tempo`, `swell` | points, number | | none, 0 | the tempo curve, below |
| `swing` | number | 50 to 75 | 50 | how late the off steps fall; 50 is straight |
| `swingDiv` | int | 8 or 16 | 16 | swing the eighths or the sixteenths |
| `key` | int | 0 to 11 | 0 | C is 0 |
| `scale` | name | below | MINOR | |
| `meter` | object | `num` 1 to 32, `den` 1, 2, 4, 8, 16 | 4/4 | how the Studio rules its grid and staff; the engine's bar is always 16 sixteenths |
| `tuning` | object | [section 40](#40-tunings) | equal | |
| `master` | number | 0 to 100 | 85 | the main level |
| `tracks` | list | 1 to 8 | | |
| `scenes`, `sections`, `curScene` | lists, int | 1 to 64, 0 to 512, 0 to 63 | | [section 11](#11-scenes-and-sections) |
| `progs` | list | 1 to 64 | one | the chord sequences, below |
| `fx`, `fxOrder`, `fxPin` | lists, 0 or 1 | 3 slots | | the send effects, below |
| `perform` | object | `smooth`, `stutter`, `stutterLen` 0 to 4 | STEP, 0, 2 | [section 5](#5-perform) |
| `seed` | int | 0 to 1e9 | 1 | the dice of chances and mangles |
| `tables` | list | 64 | | drawn wavetables: `name`, up to 64 `frames`, `dims` |
| `cubes`, `sampleLoops` | list, map | 16 cubes | | recorded cubes and the loop points of samples; see [the cube](../CUBE.md) |
| `paths` | list | 32 | | drawn modulation paths |
| `micro` | list | 64 | | designs: effects, mangles, oscillators |
| `pron` | map | | | how the singers say a word |
| `machine` | object | | | the cards and the converter, below |
| `mix` | object | | | the master strip, below |
| `groups` | list | 4 | | group buses, below |
| `zones`, `loops` | lists | 8, 4 | | key zones ([section 59](singing-and-samples.md#59-key-zones)), the looper ([section 61](recording.md#61-the-looper)) |
| `remix` | object | | | the transition played by hand, below |
| `lossDry`, `loss` | number, list | 0 to 100, 4 | 100, none | the desk's codec loss sends |
| `automation` | list | 64 | | curves the length of the arrangement, below |
| `video` | object | [section 43](video.md#43-the-video-chip) | | |
| `band` | any | | null | what the composer made the song from |
| `fold` | list | | | what the track fold did ([22.1](#221-eight-tracks)) |

The scales are MAJOR, MINOR, DORIAN, PHRYGIAN, LYDIAN, MIXOLYDIAN, HARMONIC MIN, PENTA MAJOR, PENTA MINOR, BLUES, HIJAZ, SHUR, HOMAYUN, CHAHARGAH, PELOG and CHROMATIC. The engine reads a song with no scale at all as MAJOR.

`machine`:

| Field | Values | Default | Meaning |
| --- | --- | --- | --- |
| `gm`, `archive` | 0, 1 | 0 | the ROM cards that are in |
| `dac` | LADDER, CLEAN, 8-BIT | CLEAN | the converter |
| `led` | 0, 1 | 0 | the LED filter |

`mix`: `consoleOn` 1 and `consoleDrive` 0 to 100 (0); `gain` -24 to 24 dB (0); `monoBass` 1 under `monoHz` 40 to 300 (120); `comp` 1 with `glue` 0 to 100 (0); `tape` 0 to 100 (0); `limiter` 1 with `ceiling` -12 to 0 dB (-1); `bits` 4 to 16 (16) with `dither` 1; and an `eq`.

`fx`, one slot of three:

| Field | Range | Default | Meaning |
| --- | --- | --- | --- |
| `type` | OFF, HALL, PLATE, ROOM, GATED, ECHO, PING-PONG, ENSEMBLE, FLANGER, PHASER, CRUSHER, DRIVE, TAPE ECHO, SHIMMER, REVERSE, SPRING, HARMONIZER, ROTARY, SPACE, RESONATOR | OFF | |
| `p` | four, 0 to 100 | 50 | the type's own four controls |
| `ret` | 0 to 100 | 70 | how much comes back |
| `sync`, `div` | 0 or 1; 0 to 8 for echoes, 0 to 7 for the rest | 0 | lock the time or rate to the tempo |
| `feed` | 0 to 100 | 0 | how much goes on into the next slot |

Echo times are 1/16, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2 and 1 BAR. The other rates run from 4 BARS to 1/32. `fxOrder` is the order the three slots run in.

`groups`, one bus: `name`, `level` 0 to 100 (80), `pan`, `out` 0 to 4, `sends`, `sendPre`, `mute`, `solo`, up to three `inserts`, an `eq`, and `fbLoop` 0 to 100. [Section 35](mix.md#35-the-mixer-strips-groups-and-sends) has the desk.

`remix`: `mode`, `length` 1/4 BAR to 8 BARS (1 BAR), `quant` NOW, 1/16, BEAT, BAR or END (END), `mix` (100), `target` -1 or a track, `seed`, `slice`, `curve` LIN or EXP (EXP), `hold`, `amount` (50) and `edit`.

`automation`, one lane: `target` (a track, a parameter and its range), `mode` override or offset, `on`, and up to 256 `points` of `bar`, `val` 0 to 1 and `curve` linear, exp, log, smooth or step. The screen runs these as the song plays (`ui/os/app/automation.js`). The engine does not read them.

### Track

A song has one to 32 tracks (`S88_TRACKS` in `src/stellate88/Tracks.h`, `M.MAX_TRACKS` in `ui/model.js`). The page and the engine show the same ones.

| Field | Range | Default | Meaning |
| --- | --- | --- | --- |
| `name`, `color` | 24 characters; RED ORANGE YELLOW GREEN TEAL SKY PURPLE PINK | none, RED | |
| `mode` | 0 POLY, 1 MONO, 3 DRUMS, 4 AUDIO | 0 | |
| `patch` | a patch | | the track's sound |
| `kit` | 8 to 16 patches | 8 | a drum track's pads |
| `sounds` | up to 15 | | more sounds a section can choose ([22.1](#221-eight-tracks)) |
| `phase` | 0 or 1 | 0 | turn the track's polarity over |
| `level`, `pan`, `width` | 0 to 100; -100 to 100; 0 to 200 | 80, 0, 100 | |
| `sends`, `sendPre` | three, 0 to 100; three 0 or 1 | 0 | to the effect slots, after or before the fader |
| `mute`, `solo` | 0 or 1 | 0 | |
| `padMute`, `padSolo` | 0 to 65535 | 0 | a bit a pad ([section 23](#23-pad-mute-and-solo)) |
| `patterns`, `cur` | 1 to 64; a number | one, 0 | the patterns, and the one in hand |
| `div` | 0 to 4: 1/8, 1/16, 1/32, 1/8 T, 1/16 T | 1 | how long a step is |
| `groove`, `human` | -100 to 100; 0 to 100 | 0 | push or drag; loosen the timing |
| `clock` | RESET, FREE | RESET | start again with each section, or run on |
| `follow` | OFF, DEGREE, SEMITONE, CHORD TONES | DEGREE | how the notes follow the chords; always OFF on drums |
| `inserts` | up to 3 | | below |
| `decay` | 0 to 100 | 50 | one control over the envelopes' decays |
| `eq` | | flat | below |
| `out` | 0 to 4 | 0 | the main mix, or a group |
| `auxOut` | 4 numbers, 0 to 4 | 0 | where each AUX OUT of its rack goes: the rack's main output, or a group |
| `dac` | SONG, LADDER, CLEAN, 8-BIT | SONG | |
| `tuning` | [section 40](#40-tunings) | the song's | |
| `para`, `paraTrig` | OFF, PARA, DIVIDE; ANY, FIRST | OFF | many oscillators into one filter; POLY only ([section 65](voices.md#65-paraphonic-many-oscillators-one-filter)) |
| `place` | `render`, `az`, `el`, `dist` .5 to 50, `doppler`, `air` | OFF | a place in space ([section 67](mix.md#67-place-a-track-in-the-space-around-you)) |
| `role` | AUTO, DRUMS, BASS, LEAD, VOICE, PAD, KEYS, OTHER | AUTO | what SMART MIX takes it for |
| `snap` | 0 or 1 | 1 | keep written notes in the scale |
| `playsInto` | -1 or a track | -1 | its notes play another track's instrument: a piano's two hands (src/stellate88/Hands.cpp says what is shared) |
| `lang`, `wordsFrom` | EN, LA, JA; -1 or a track | EN, -1 | the singer's language; sing another track's words |
| `midiCh`, `midiPort` | 0 to 16, 0 to 4 | its number, 0 | what comes in; 0 is any |
| `midiOutCh`, `midiLocal` | 1 to 16; 0 or 1 | 1, 1 | what goes out, and whether it sounds here too |
| `vecOn`, `vecX`, `vecY`, `vecOrbit` | 0 or 1; 0 to 100; 0 to 3 | 0, 50, 50, 0 | the vector stick over the operators |
| `vid` | 0 to 4 | 0 | the video channel it drives ([section 43](video.md#43-the-video-chip)) |
| `clips` | up to 256 | | an AUDIO track's clips: `media`, `at`, `from`, `len`, `loops`, fades, `gain`, `lock`, `bpm` ([section 44](recording.md#44-the-audio-track-and-the-recorder)) |

An insert is `type`, `p` (up to 16 controls, 0 to 100), `mix` 0 to 100 (100), `on`, `mode`, and where the type uses them `steps` (a 16 step gate), `key` and `keyPad` (the track and pad that key it), `keyHp`, `prog` (a design from `song.micro`) and `fir`. An `eq` is `on`, `low`, `mid`, `high` and their frequencies `lowF`, `midF`, `highF`, `midQ`, `cut`, a second bell (`mid2`, `mid2F`, `mid2Q`) and a high cut `top`, each 0 to 127. A gain of 64 is flat, 0 is -15 dB and 127 is +15 dB.

### Pattern and note

| Pattern field | Range | Default | Meaning |
| --- | --- | --- | --- |
| `name` | 16 characters | A | |
| `len` | 1 to 256 steps | 16 | |
| `padSteps` | one a pad, 0 to 256 | 0 | a pad's own length on a drum track; 0 is the pattern's |
| `notes` | up to 4096 | | |
| `mangles` | 8 are played | | [section 4](#4-mangles) |
| `lanes` | up to 32 | | below |
| `subs` | up to 8 | | [section 19](#19-subs) |
| `spans`, `srcs`, `made` | | | the clips in a pattern that was written for one section ([below](#clips)) |

A pad with its own length keeps its own count from the start of the section, so a 3 step hat runs against a 16 step kick.

| Note field | Range | Default | Meaning |
| --- | --- | --- | --- |
| `s` | 0 to 255 | needed | the step |
| `n` | 0 to 127 | needed | the key; on drums the pad, from 0 |
| `l` | .01 to 256 | 1 | length in steps |
| `v` | 1 to 127 | 100 | velocity |
| `p` | 0 to 100 | 100 | the chance it plays, in percent |
| `c` | 0 to 5: ALWAYS, 1 IN 2, 1 IN 3, 1 IN 4, FILL, NOT FILL | 0 | when it plays |
| `r` | 1 to 8 | 1 | how many times it repeats inside its length, each a little softer |
| `o` | -50 to 50 | 0 | early or late, in percent of a step |
| `g`, `a` | 0 or 1 | 0 | slide in from the last note; accent |
| `w`, `ph` | text | | the syllable sung (`hal-` goes on, `-` holds), and its sounds in ARPAbet |
| `cl` | -1 to 400 ms | | how long the consonant before the note lasts |
| `rv` | 0 to 127 | 64 | release velocity |

### Lanes

A lane is a row of values beside the notes, one a step, that moves one thing. A pattern holds 32.

| Field | Range | Default | Meaning |
| --- | --- | --- | --- |
| `dst` | a name | needed | what it moves |
| `vals` | 0 to 127, or -1 | needed | a value a step; -1 holds the last |
| `on` | 0 or 1 | 1 | |
| `play` | LOOP, ONCE, PINGPONG | LOOP | ONCE stays on its last value; PINGPONG goes back and forth |
| `steps` | 0 to 256 | 0 | its own length; 0 is the pattern's |
| `shape`, `intensity` | below | STEP, 50 | |

`dst` is any destination of [section 15](#15-everything-modulatable), `VELOCITY`, `MANGLE <i> <control>` for a mangle's control, or a playing gesture. The gestures are WIND BREATH, EMBOUCHURE, WIND TONGUE, SLIDE, WIND GROWL, FLUTTER, BRASS MUTE, VIBRATO, SUSTAIN PEDAL, SOSTENUTO, SOFT PEDAL, BOW PRESSURE, BOW SPEED, CONTACT POINT, CONTACT DAMPING, REED BANK, REED GAP, HAND STRIKE, HEAD PRESSURE, HAND ROLL, SHAKE ENERGY, HAMMER STRIKE, STRING PLUCK, CONTACT HARDNESS and PICKUP POSITION. A value of 64 or more on SUSTAIN PEDAL holds the notes.

The commands are `lane.add`, `lane.set`, `lane.line`, `lane.play`, `lane.length`, `lane.shape`, `lane.intensity`, `lane.randomize` and the rest of `node tools/spl.js --commands lane.`.

### Lane shapes

`shape` says how a lane gets from one step's value to the next. `intensity` says how much.

| Shape | What it does |
| --- | --- |
| STEP | jumps at the step |
| GLIDE | holds, then slides to the next value over the last INTENSITY percent of the step |
| CURVE | runs through the values: straight lines at 0, a smooth curve at 100 |
| RISE | starts the step INTENSITY percent low and climbs to its value |
| FALL | starts at the value and falls away by INTENSITY percent, quickly at first |

A shaped lane is worked out every 16 samples. VELOCITY, a mangle's control and PAD MUTE are read at the step and take no shape. The code is `laneShaped` in `src/stellate88/Song3.cpp` and `Engine::shapeLanes` in `Sequencer.cpp`. The test is `tests/s88laneshape.cpp`.

### Patch

A patch is a sound: up to four operators, an algorithm that wires them, a filter, envelopes, LFOs and routes.

| Field | Range | Default | Meaning |
| --- | --- | --- | --- |
| `algo` | 0 to 11 | 11 | below |
| `filter`, `fshape` | 0 to 40; 0 to 127 | 1 (LOW 12), 64 | the type ([section 50](voices.md#50-the-filter-library)) and its extra control |
| `filter2`, `cut2`, `res2`, `fenv2`, `fshape2`, `push` | 0 to 40; 0 to 127; 0 to 127; -127 to 127; 0 to 127; -24 to 24 dB | 0 (OFF), 127, 0, 0, 64, 0 | the second filter, after the drive, and the gain into the drive ([section 50](voices.md#50-the-filter-library)) |
| `cut`, `res`, `drive`, `grit` | 0 to 127 | 110, 10, 0, 0 | |
| `keytrack` | 0 to 100 | 30 | how much the cutoff follows the key |
| `fenv`, `menv` | -127 to 127; an envelope | 0 | how much MOD ENV opens the filter |
| `glide`, `glideMode` | 0 to 5000 ms; ALWAYS, LEGATO, SLIDE | 0, ALWAYS | |
| `accent` | 0 to 100 | 50 | what an accented note adds |
| `panMode`, `width` | CENTRE, ALTERNATE, RANDOM, BY KEY; 0 to 100 | CENTRE, 30 | |
| `bits`, `rate`, `law`, `crush` | 8 to 16; FULL, 32K, 22K, 11K; LINEAR, COMPAND; 0 to 100 | 16, FULL, LINEAR, 0 | the voice's own converter |
| `age` | 0 to 127 | 0 | the wear of the machine |
| `slop` | 0 to 100 | 15 | how far the voices drift apart |
| `level`, `gain` | 0 to 127; -24 to 24 dB | 90, 0 | |
| `lfo` | up to 4 | | |
| `mod` | up to 32 | | the routes ([section 15](#15-everything-modulatable)) |
| `paths` | up to 4 | | drawn paths that move three things at once |
| `drv` | | none | the music driver ([section 24](#24-the-music-driver)) |
| `chip` | | none | chip voices and macros ([section 63](voices.md#63-chip-macros-chip-voices-and-the-buzzer)) |
| `speech` | `rate`, `size` 10 to 400, `vib`, `glide` | 100, 100, 30, 35 | |

Fields for the body, the board, the player and the microphones belong to the modelled instruments; see [the model kit](../MODEL_KIT.md).

The algorithms, where `A>B` means A modulates B:

| | Name | Wiring |
| --- | --- | --- |
| 0 | STACK | A>B>C>D, D heard |
| 1 | TWO INTO TWO | A and B into C, C>D |
| 2 | TWO PAIRS | A>B and C>D |
| 3 | THREE AND ONE | A>B>C, and D |
| 4 | ONE TO THREE | A into B, C and D |
| 5 | PAIR AND TWO | A>B, C, D |
| 6 | Y | A>B and C, both into D |
| 7 | RING | B rings A, D rings C |
| 8 | FEEDBACK LOOP | A>B>C>D, D back into A |
| 9 | THREE TO ONE | A, B and C into D |
| 10 | CHAIN AND CARRIER | A>B>C heard, D heard |
| 11 | LAYER | all four heard |

An envelope is `a`, `d`, `r` 0 to 60000 ms (2, 400, 300) and `s` 0 to 100 (80). It can be drawn as up to 16 points instead ([section 64](voices.md#64-mseg-an-envelope-drawn-as-points)). MOD ENV starts at 5, 300, 0 and 300.

An LFO is `shape` (SINE, TRIANGLE, SAW UP, SAW DOWN, SQUARE, PULSE, SAMPLE&HOLD, SMOOTH RANDOM, STEPS, BOUNCE, EXPO RISE, DRAWN, GLIDE S&H, CUBE), `rate` -64 to 127 (50), `div` 0 to 20 to lock it to the tempo, `phase` 0 to 360, `delay` up to 10000 ms, `retrig` (1), `uni`, `depth` (100) and `glide`.

### Operator

| Field | Range | Default | Meaning |
| --- | --- | --- | --- |
| `type` | OFF, OSC, FM, TABLE, PD, PLUCK, SAMPLE, VOICE, DRUM, PHYS, ADD, SPECTRA, VECTOR, SPLICE, SHAPER, FORMANT, CHAOS, FM6, FM4, PIANO, WIND, BRASS, BUILT, GUITAR | OFF | [section 57](voices.md#57-the-kinds-of-synthesis-past-drum) has the later kinds |
| `wave` | 0 to 38 | 0 | the wave, shape or model of the type |
| `pos`, `posY`, `posZ` | 0 to 127 | by type | the type's three main controls, or the place in a table |
| `table`, `sample` | names | | |
| `ratio` | 0 to 19 | 3 | an index: .25 .5 .75 1 1.5 2 2.5 3 3.5 4 5 6 7 8 9 10 11 12 14 16 |
| `coarse`, `fine` | -48 to 48; -100 to 100 cents | 0 | |
| `fixed`, `hz` | 0 or 1; 0 to 30000 | 0, 440 | a pitch that does not follow the key |
| `level`, `vel` | 0 to 127; 0 to 100 | 100, 50 | |
| `fb` | 0 to 127 | 0 | feedback |
| `unison`, `detune`, `chorus` | 1 to 8; 0 to 100; 0 to 8 | 1, 12, 0 | |
| `pw`, `bend`, `pan`, `sub` | 0 to 100; -100 to 100; -100 to 100; 0 to 100 | 50, 0, 0, 0 | |
| `sync`, `ring` | 0 to 4 | 0 | the operator it is synced to or rung by |
| `env` | an envelope | | |
| `morph` | up to 16 stages, each 0 to 60000 ms | off | moves through a table: ONCE, LOOP, BACK AND FORTH, or by an envelope |
| `slice`, `start`, `rev`, `root`, `slices` | | | how a SAMPLE is cut and played |
| `rrMode` | ONE SAMPLE, ROUND ROBIN, RANDOM, VARY | ROUND ROBIN | which take of a sample plays |
| `interp`, `codec`, `xfade` | 0 to 3; 0 to 4; 0 to 1000 | 2, 0, 0 | [section 62](voices.md#62-the-vintage-sample-path) |
| `mangles` | 0 to 2 | | the operator's own mangles ([section 30](voices.md#30-mangle-tabs-an-operator-with-its-own-notes)) |
| `out` | 0 to 4 | 0 | |

The singer's fields are in [section 21](singing-and-samples.md#21-the-singing-voice). The table drive (`drive`, `path`, `wrapX`, `originX` and theirs) is in [the cube](../CUBE.md).

### Drum pad

A pad is a patch in the track's `kit`. A kit holds 8 to 16 pads. A note is the pad's number from 0, and it wraps at the kit's length: in a kit of 16, note 16 is the first pad again. A key counts from C1, so key 36 is the first pad of any kit. The rule is `Track::padOf` and `Track::padOfKey` in `src/stellate88/Model.h`, and `M.padOf` and `M.padOfKey` in `ui/model.js`. The test is `tests/s88kit16.cpp`. A pad adds these fields.

| Field | Range | Default | Meaning |
| --- | --- | --- | --- |
| `note` | 0 to 127 | 60 | the key its sound plays at |
| `choke` | 0 to 16 | 0 | pads of one number cut each other off |
| `strip` | `level` 0 to 127 (100 is unity), `pan`, `sends`, `sendPre`, `insert`, `eq` | | the pad's own strip on the desk |

### Chord sequences

`song.progs` holds up to 64 sequences. A scene names the one it plays. A sequence is an `id`, a `name`, up to 256 `chords` and an optional `home` chord. An empty song starts with i VI III VII, two bars each.

| Chord field | Range | Meaning |
| --- | --- | --- |
| `deg` or `root` | a numeral, or a note | the root, from the key or as itself |
| `q` | below | the quality |
| `inv` | 0 to 5 | the inversion |
| `beats` | .25 to 256 (4) | how long |
| `bass`, `addBass` | a note; 0 or 1 | a slash bass; the root doubled below |
| `tr` | -12 to 12 | semitones up or down |
| `voicing` | up to 6 numbers | the shape as played, in semitones from the root at C4 |
| `pedal` | `note`, `span` | a held bass under this chord and those after it |

Numerals count the scale's degrees when it has seven notes, and the major scale's otherwise.

| Quality | Tones | Quality | Tones |
| --- | --- | --- | --- |
| MAJ | 0 4 7 | SUS4 | 0 5 7 |
| MIN | 0 3 7 | 6 | 0 4 7 9 |
| 7 | 0 4 7 10 | M6 | 0 3 7 9 |
| MAJ7 | 0 4 7 11 | 9 | 0 4 7 10 14 |
| M7 | 0 3 7 10 | ADD9 | 0 4 7 14 |
| DIM | 0 3 6 | MIN9 | 0 3 7 10 14 |
| M7B5 | 0 3 6 10 | 11 | 0 4 7 10 14 17 |
| AUG | 0 4 8 | 13 | 0 4 7 10 14 21 |
| SUS2 | 0 2 7 | 5 | 0 7 |

A track's `follow` moves its notes from the home chord, or the first chord where there is none, to the chord that sounds. DEGREE moves them inside the scale. SEMITONE moves the shape as it is. CHORD TONES sends each to the nearest tone of the chord. `spellChord` picks the keys of a chord so that they move as little as they can from the last.

A chord whose lowest note is not its root (`inv`, `bass`, its own `voicing`, or a `pedal` that reaches it; `addBass` puts the root back) is heard in what follows it. `playTurned` in `Mangles.cpp` works it out after the notes have moved, for the notes struck together:

- A track with the BASS role (`inferRole` in `Mix.cpp`) plays the lowest note where it would play the root, or where the pattern has the home chord's root. Its other notes stay.
- Three notes or more at once go to the nearest tones of the chord. A note a whole tone from the chord's tones is a colour, and stays. When no BASS follows in the scene, the lowest of them is the chord's lowest note.
- When no BASS follows, the lowest of the tracks that do also plays it for the root when it plays one or two notes at once. A singer is never that track, and a lead only when there is no other.
- A FOLLOW or THEME mangle counts as following. A PROGRESSION plays the lowest note by itself.

Muting changes no notes. A chord with its root lowest is not touched, so nothing else changes. `adoptFollow(song, 1)` makes a track follow when only some of its patterns can be rewritten, and its `moved` counts the others.

The commands are `chord.add`, `chord.deg`, `chord.q`, `chord.beats`, `chord.suggest` and the rest of `chord.`, and `scene.prog` and `scene.newProg`. [Chords](../../ui/docs/chords.md) is the lesson. The code is `src/stellate88/Chords.cpp`, `Harmony.cpp` and `ui/os/app/chords.js`. The Studio shows the chords as a row over the arrangement, and the machine has a CHORDS page.

### The tempo curve

`song.tempo` is up to 256 points. `bar` is where, counted from 0, and is read to the nearest sixteenth. `bpm` is 20 to 300. `to` is the road to the next point.

| `to` | The tempo between two points |
| --- | --- |
| HOLD | stays, then jumps at the next point |
| LINE | goes straight there |
| LATE | moves little at first and most at the end |
| EARLY | moves most at first |

The song's own `bpm` plays before the first point. The last point's holds to the end. A point with no `to` is an older song's and steps. If any point stands inside a bar, all of them are kept to the sixteenth.

`swell`, -50 to 50, leans the time inside every bar. A sixteenth at place x of the bar lasts `1 - swell/100 * sin(2πx)` of its usual length. The bar as a whole takes as long as before.

A score's players wait together at the ends of phrases ([the score player](../SCORE-PLAYER.md)). Those waits are in the curve too.

The time of a place is the sum of the lengths before it, so every note, note end and clock tick falls on the same sample whatever the host's block size, and each pass of the song is the same. The curve belongs to the arrangement. A looped scene plays at the song's `bpm` and keeps the swell. A tempo from the host or from a MIDI clock wins over both. A song longer than 16384 bars keeps the steady clock.

A locked audio clip stretches with the curve and keeps its pitch. A free clip starts where the curve puts its bar and then plays at its own speed. A take recorded under a curve is kept free.

In the Studio the curve is the TEMPO row over the arrangement. A click adds a point, a drag moves it, a click on it changes its road and a double click removes it. SWELL and CLEAR are beside it. In the REPL, bars count from 1:

```text
tempo 5 96 line
tempo swell 12
tempo off
```

The code is `src/stellate88/Tempo.h` and `Tempo.cpp`, and `M.tempoMap` in `ui/model.js`. The tests are `tests/s88tempo.cpp` and `tests/tempomap.test.mjs`.

## 4. Mangles

A mangle writes notes or changes them. A pattern has a chain of them, played left to right. A generator adds notes. A rewriter works on what comes to it. An operator can have a chain of its own ([section 30](voices.md#30-mangle-tabs-an-operator-with-its-own-notes)).

A mangle is `type`, `on`, its controls in `p`, and for some a `text`, `lanes` or `prog`. The defaults are in brackets.

| Mangle | Kind | Tracks | What it does | Controls |
| --- | --- | --- | --- | --- |
| EUCLID | generator | all | spreads hits evenly over a cycle of steps | `steps` 1 to 32 (16); `hits` 0 to 32 (5); `rot` 0 to 31 (0); `note` 0 to 127 (36); `vel` 1 to 127 (100); `accent` 0 to 16 (0); `len` 1 to 16 (1) |
| GROOVE | generator | DRUMS | plays a genre's drum lanes; each control is the pad a lane plays | `text` the genre (HOUSE); `K` kick (0); `S` snare (1); `C` clap (4); `H` hat (2); `O` open hat (3); `T` tom (5); `R` ride (6); `B` bell (7); each 0 to 7 |
| ARP | generator | POLY, MONO | plays the held notes one at a time | `mode` UP, DOWN, UP-DOWN, RANDOM, ORDER, CHORD (UP); `rate` 1/8, 1/16, 1/32, 1/8 T, 1/16 T (1/16); `oct` 1 to 4 (1); `gate` 5 to 100 (60); `latch` OFF, ON (OFF) |
| PROGRESSION | generator | POLY, MONO | plays the chords, or the roots on MONO; `text` is SONG for the song's own, or chords of your own | `text`; `bars` 1 to 8 (2); `style` BLOCK, STAB, OFFBEAT, STRUM, PAD, ARP (BLOCK); `low` 24 to 84 (48); `spread` 0 to 2 (0); `vel` 1 to 127 (90) |
| ACID | generator | MONO | an acid line in the song's scale | `seed` 1 to 999 (1); `steps` 1 to 32 (16); `density` 0 to 100 (65); `slide` 0 to 100 (25); `accent` 0 to 100 (25); `range` 1 to 3 (1); `lock` OFF, ON (ON); `note` 24 to 72 (36) |
| THEME | generator | all | plays a tune written as scale steps: `.` rest, `-` hold, `1` to `9` steps, `a` to `i` steps below; on drums `Kx..X.` | `text`; `note` 24 to 96 (60); `follow` DEGREE, SEMITONE, NONE (DEGREE); `vel` 1 to 127 (100); `len` 10 to 100 (90) |
| FOLLOW | rewriter | POLY, MONO | moves the notes with the chords | `how` DEGREE, SEMITONE (DEGREE) |
| SCALE | rewriter | POLY, MONO | moves notes outside the scale to the nearest, or drops them | `how` SNAP, DROP (SNAP) |
| CHORD | rewriter | POLY | makes each note a chord | `kind` TRIAD, SEVENTH, SUS, OPEN, OCTAVE, POWER, SIXTH, NINTH (TRIAD); `inversion` 0 to 3 (0); `spread` 0 to 2 (0) |
| HARMONY | rewriter | POLY | adds a second voice in the scale | `interval` -OCT, -6TH, -5TH, -4TH, -3RD, +3RD, +4TH, +5TH, +6TH, +OCT (+3RD); `chance` 0 to 100 (100) |
| STRUM | rewriter | POLY | spreads a chord's notes, in ms | `time` 0 to 120 (25); `dir` DOWN, UP, ALTERNATE (DOWN) |
| OCTAVE | rewriter | POLY, MONO | moves notes by octaves at random; `range` 0 is up or down one | `chance` 0 to 100 (50); `range` -2 to 2 (1) |
| SLIDE | rewriter | MONO | adds slides and accents | `slide` 0 to 100 (30); `accent` 0 to 100 (25) |
| VELOCITY | rewriter | all | shapes how hard notes play | `curve` -100 to 100 (0); `every` 0 to 16 (4); `amount` 0 to 60 (20); `random` 0 to 100 (0) |
| HUMANIZE | rewriter | all | loosens the timing, in ms, and the velocity, in percent | `time` 0 to 40 (8); `vel` 0 to 50 (10) |
| THIN | rewriter | all | drops notes at random; `keep` spares the ones on the beat | `chance` 0 to 100 (30); `keep` OFF, ON (ON) |
| ROLL | rewriter | all | turns notes into rolls | `chance` 0 to 100 (25); `count` 2 to 8 (3); `decay` 0 to 100 (30) |
| ECHO | rewriter | all | repeats notes, softer each time | `time` 1/16, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2, 1 BAR (1/8 DOT); `repeats` 1 to 8 (2); `decay` 0 to 100 (40); `pitch` -12 to 12 (0) |
| DEVELOP | rewriter | all | changes the bar the way a player develops a phrase, in bar `on` of every `every` bars | `word` below (AGAIN); `every` 1 to 16 (4); `on` 1 to 16 (4) |
| JOIN | rewriter | all | ties repeated or near notes into longer ones | `gap` 0 to 8 (1); `pitch` SAME, NEAR, ANY (SAME); `vel` FIRST, LOUDEST (FIRST) |
| SPLIT | rewriter | all | divides each note into repeats | `how` COUNT, GRID (COUNT); `count` 2 to 8 (2); `shape` FLAT, FALLING, RISING, ACCENT FIRST (FLAT); `gate` 10 to 100 (80) |
| USER | rewriter | all | a mangle of your own (`prog`) | `k1` 0 to 127 (64); `k2` 0 to 127 (64); `k3` 0 to 127 (64); `k4` 0 to 127 (64) |

DEVELOP's words are AGAIN, UP, SLOW, HEAD, FLIPPED, BACKWARDS, OCTAVES, BUSIER, SPARSER, HALF, PEDAL, WALKS, EIGHTHS, GROWS, LANDS, CARRIES, ANSWER, SHORTER, LATER, LONGER, DOUBLED, PICKUP, NO PICK, PADS, RINGS, CHUGS, PICKS, HATS, RIDE, FILL, STOPS and OUT.

How they play:

- The chain runs one bar at a time. The dice come from the song's `seed`, the track, the bar and the note, so a bar is the same every time it is played.
- A mangle that does not fit the track's mode is passed over.
- A lane on a mangle's control is read where the bar starts, 0 to 127 over the control's range.
- A bar holds at most 384 notes of a track.
- Notes played by hand go through the rewriters that work on one note. ARP collects held keys and plays them on its clock. The other generators, DEVELOP, JOIN and SPLIT let them pass.
- `renderPattern` runs the same code without playing, for the faint notes on the grid.

```spl
use "songs"
song.init
setup(1, 0, "KEYS", 70, [0, 0, 20])
phrase.put t=1 bar=1 bars=1 text="[a3,c4,e4]@16"
track.select t=1
mangle.add type="ARP"
mangle.param i=0 k="oct" value=2
```

The commands are `mangle.add`, `mangle.param`, `mangle.bypass`, `mangle.left`, `mangle.right`, `mangle.remove` and `mangle.saveSet`. A mangle of your own is written in SPL ([section 55](microcode.md#55-mangles-written-in-spl)) or built with the `design.*` commands ([section 49](microcode.md#49-the-effects-processors-microcode)), and plays as USER.

The code is `src/stellate88/Mangles.cpp`, whose table is `M.MANGLES` on the screen. The tests are `tests/mangle.test.mjs`, `tests/commands/mangles.js` and, for an operator's chain, `tests/s88opmangle.cpp`.

## 5. Perform

A performance move turns a control while the song plays, in time with it. The move ends on the beat or takes a set time to get there.

| Smoothing | How it moves |
| --- | --- |
| JUMP | at once |
| STEP | on the next sixteenth |
| 1/4, 1/2, 1 BAR, 2 BARS, 4 BARS, 8 BARS | glides over that long |

The song's default is `perform.smooth`. The voices follow a move every 16 samples and the strips every sample, so a slow filter fade has no steps in it.

The commands in `ui/os/app/perform.js` include `perform.stop` to stop moves and `perform.clearLane` and `perform.clearTrack` to remove recorded moves.

### Host parameters

The plugin shows 522 parameters to its host (`numParams` in `src/stellate88/Model.h`). Their order is fixed: the first 273 cover tracks 1–16, song/returns A–C, 4 groups and master EQ, and the remaining 249 append tracks 17–32, returns D–H and 4 group VCAs so existing automation stays aligned.

| Parameters | For | Range (default) |
| --- | --- | --- |
| level, pan, cutoff, res, drive, env, decay, age, send A, B, C | each of 32 tracks (1–16 first, 17–32 appended) | level 0 to 100 (80); pan -100 to 100; cutoff 0 to 127 (110); res (10), drive, age 0 to 127; env -127 to 127; decay 0 to 100 (50); sends 0 to 100 |
| master, return A–H | the song (A–C first, D–H appended) | 0 to 100 |
| stutter, stutter length | the song | on or off; 1/4, 1/8, 1/16, 1/32, SHRINK (1/16) |
| transition mode, length, mix | the song | the transitions by name; 1/4 BAR to 8 BARS (1 BAR); 0 to 100 (100) |
| EQ low, mid, mid frequency, high | each of 32 tracks | 0 to 127 |
| level, pan, send A, B, C, VCA | each of 4 groups (VCA appended, 0 to 200) | as a track's |
| EQ low, mid, mid frequency, high | the main mix | 0 to 127 |

Each track's mute is a target for a move too, but not a host parameter. The names and ranges are in `paramInfo` in `src/stellate88/Model.cpp`, and `M.PARAMS` on the screen. `src/stellate88/Perform.cpp` runs the moves.

## 11. Scenes and sections

A scene says which pattern each track plays, or that it rests. A section puts a scene in the song for some bars. One scene can be used by many sections, and changing it changes them all.

| Scene field | Range | Meaning |
| --- | --- | --- |
| `id`, `name` | 16 characters | |
| `pats` | -1 to 63 a track | the pattern; -1 rests |
| `padMute` | 0 to 65535 a track | pads left out ([section 23](#23-pad-mute-and-solo)) |
| `prog` | a sequence's id | its chords; the first sequence when left out |
| `color` | | |
| `made` | an id, or `rest` | the scene it is a copy of, made when a clip was put in one section; `rest`, a section after the end of the song |

| Section field | Range | Default | Meaning |
| --- | --- | --- | --- |
| `scene` | an id | needed | |
| `bars` | 1 to 256 | 4 | |
| `repeat` | 1 to 64 | 1 | |
| `pc` | -1 to 15 a track | -1 | the sound the track changes to ([22.1](#221-eight-tracks)) |
| `transition` | | none | what happens at its end: `mode`, `beat`, `beats` and up to 16 `steps`, or an SPL `source` |
| `on` | 1 to 256 | none | it was cut from the section before it, which had so many bars |
| `grown` | 0, 1 | 0 | it was put after the end of the song, for a clip |

A song has 1 to 64 scenes and up to 512 sections. A song of one scene loops it.

The engine is in one of two modes. In the song it plays the sections in order. In a loop it stays on one scene. Launching a scene or moving to a section while it plays waits for the next bar.

| Commands | For |
| --- | --- |
| `transport.play`, `transport.loop`, `transport.stop`, `transport.rec`, `transport.fill` | playing the song, looping the scene, recording, holding the FILL notes on |
| `scene.launch`, `scene.rename`, `scene.delete`, `scene.prog` | scenes |
| `section.add`, `section.append`, `section.copy`, `section.ghost`, `section.unlink`, `section.move`, `section.bars`, `section.scene`, `section.remove` | the order; `ghost` repeats a section with the same scene, `copy` with a scene of its own |
| `section.transition`, `section.txLen`, `section.autoTx` | transitions |
| `cell.set`, `cell.newNotes`, `cell.copyNotes`, `cell.pad` | one track in one section |
| `cell.move`, `cell.trim`, `cell.split`, `cell.repeat`, `cell.clear`, `cell.copy`, `cell.paste` | a clip of a track where it is on the bars, from 0: `at` is a bar it plays in. ([below](#clips)) |

The Studio's arrangement shows the sections along the top with a row a track under them. The code is `src/stellate88/Song3.cpp`, `Commands.cpp` and `ui/os/app/arrange.js`. The engine test is `tests/s88arrange.cpp`.

### Clips

A clip is a stretch of the song over music that goes round for ever, before it and after it. An edit moves the stretch, or the music under it, and changes nothing else: every other clip sounds as it did, and a clip trimmed in and pulled out again is the clip it was. A note that sounds across an end that was moved stops there. A note across a split goes on. Clips that touch stay two.

A clip that is a section from end to end is the pattern itself. Any other is written into a pattern of that section alone, as long as the section, with every note that is heard and where it is heard. The variants of its SUBs, the notes that play every second, third or fourth time, the notes that come up by chance and those that LINKS choose are the ones that were heard there. A clip that stays where it is keeps its chances when an end is moved or it is cut. One that is put somewhere else, or pasted, is thrown for again there, as its pattern would be.

A note changed by hand in such a pattern is changed in the music of the clip: in the variant it belongs to, with its condition. The variants that are not heard in the clip, and its pads that are mute, stay as they are. A note that is heard more than once and was changed on one of the times is changed on that one only. A lane that was taken away is gone.

| Field of a pattern | Meaning |
| --- | --- |
| `spans` | the clips in it: `s` and `len`, where each is; `name`; `loop`, how long its music is; `at`, the step of the music it starts on; `on` and `more`, it goes on from the section before, or into the next |
| `spans` `stop`, `nat`, `rest` | an end that was moved: where its notes are cut, where it ended before and where they were cut then |
| `spans` `of`, `id` | whose the clip is: the pattern it was cut from has this `id`. When the clip is whole again it is that pattern, and never another that only sounds the same. A pattern has an `id` only while a clip says so |
| `spans` `die` | where its chances fall: the seed, the track, the pattern, and the step of the song where the music began |
| `spans` `mute` | the pads that are mute in this clip and not in its section: a step of the music, then a bit for each pad |
| `spans` `src`, `srcs` | where the notes in the pattern do not tell all of the music, its place in `srcs`, which has it whole. `hand` in it has the steps that were changed on one time round only |
| `made`, `spare` | a clip put it here; it is empty, and only keeps the place of one that was taken away, for the chances of the patterns after it go by their place |

A pad that is mute in a clip is mute wherever the clip goes, and a pad that is heard in it is heard. The section takes a copy of its scene for that, if it must.

A clip or a recording put past the end makes the song longer: a section where all rests up to it, and one for it. They go when it does. A section longer than 256 steps of a track is cut in two or more where one of its clips is edited, at a bar where its chords start again, and not inside its transition. It is one section again when nothing needs the cut and nothing was set on the later ones since. If there is no such bar within 256 steps the edit is refused, and says so. The patterns, scenes and sections an edit made are taken away by the edit that leaves them without use; `cell.clear` keeps the pattern.

Two things cannot be kept where clips of different patterns share a section. It has one chain of mangles, the longest clip's. A lane at -1 holds the value of the clip before it.

`ui/os/doc/cell-music.js` has the music of a clip, and `ui/os/doc/cells.js` writes it into the song. `tests/cells-fuzz.test.mjs` edits clips and notes at random and compares every note with a plain list of clips, whose notes `tests/clip-notes.mjs` works out by itself.

### Scene names

The machine can name scenes by what is in them. It counts the tracks that play and how many notes they play in the space, and takes the first rule that fits.

| Name | When |
| --- | --- |
| LOOP | the song has one scene |
| VERSE | the scenes have no notes anywhere |
| INTRO | it is first and has less than the next |
| OUTRO | it is last and is sparse, or has less than the one before |
| FILL | it lasts one bar and is not first |
| CHORUS, DROP or PEAK | it is dense; the word comes from the song's form |
| BUILD | it rises from the one before to the one after |
| BREAKDOWN | the drums play elsewhere but not here |
| BREAK | it is sparse |
| VERSE | anything else |

A name in use gets a number, as VERSE 2. The rules are in `src/stellate88/Song3.cpp` and `ui/os/doc/names.js`, and must agree.

### Patterns carry their mangles

A mangle chain belongs to the pattern, not to the track. A scene that plays another pattern plays its chain. When patterns change inside a bar, the bar keeps the chain it began with.

## 15. Everything modulatable

One list names every value a modulator can move. A route in a patch and a lane in a pattern use the same names.

### 15.1 The destinations

| Group | Destinations |
| --- | --- |
| OP A to OP D | PITCH, FINE, RATIO, HZ, COARSE, LEVEL, FB, DETUNE, PAN, PW, BEND, SUB, DENSITY, TABLE X, Y, Z, ORIGIN X, Y, Z, SAMPLE START, VELOCITY, VOWEL, CONSONANTS, BREATH, DAMP, SNAP, PITCH MOD, ENV A, D, S, R |
| VOICE | PITCH, BEND, DETUNE, FM AMOUNT, TABLE X, Y, Z, PULSE WIDTH, SAMPLE START, VOWEL, VOICE PAN, VOICE VOLUME, VEC X, VEC Y, GLIDE, WIDTH, ACCENT, SLOP |
| FILTER | CUTOFF, RESONANCE, DRIVE, ENV, KEYTRACK, GRIT, FILTER SHAPE, FILTER 2 CUTOFF, RESONANCE, ENV, SHAPE, PUSH |
| AMP, ENVELOPES | PATCH LEVEL; AMP ENV and MOD ENV A, D, S, R |
| LFOS | LFO 1 to 4: RATE, SHAPE, AMOUNT, DELAY, GLIDE |
| DAC | AGE, BITS, RATE, CRUSH |
| SPEECH, SINGER, CHOIR | the voices' controls ([section 21](singing-and-samples.md#21-the-singing-voice)) |
| DRIVER | DRIVER SPEED, VIB DEPTH, VIB SPEED, VIB DELAY, PORTAMENTO ([section 24](#24-the-music-driver)) |
| TRACK/MIX | LEVEL, PAN, SEND A, B, C, EQ LOW, MID, MID FREQ, HIGH, FEED A, B, C, TRACK WIDTH, AZIMUTH, ELEVATION, DISTANCE |
| INSERTS | INSERT 1 to 3: P1 to P16, MIX, KEY HP |
| PADS | PAD 1 to 16: MUTE, LEVEL, PAN, SEND A, B, C, and the pad's DRUM operators moved from their own values: TUNE (semitones), TONE, SNAP, DECAY (100 is eight times as long, -100 an eighth); lanes only |
| EFFECTS | FX A, B, C: P1 to P4 |
| VIDEO | VID 1 to 4: FADER, ZOOM, X, Y, ROT X, Y, Z, SPEED ([section 43](video.md#43-the-video-chip)) |

The list is `src/stellate88/Dests.cpp`, and `M.DESTS` on the screen, with each one's range and curve.

### 15.2 Routes

A patch has up to 32 routes. A route is a source `src`, a destination `dst`, an amount `amt` of -100 to 100, and `via`, a second source that scales it.

The sources are MOD ENV, LFO 1 to 4, GLOBAL LFO, VELOCITY, KEY, MOD WHEEL, RANDOM, AMP ENV, LANE, SINGER, RELEASE VEL, PRESSURE, and PATH 1 to 4 X, Y and Z.

A voice's destinations are worked out for each voice every 16 samples. A track's are worked out once a block.

### 15.3 On the screen and in a pattern

The commands `mod.add`, `mod.src`, `mod.dst`, `mod.amt`, `mod.via` and `mod.remove` edit the routes, and `mod.modulate` starts one from a control. `lane.automate` gives a control a lane. The code is `ui/os/app/mod.js`. The test is `tests/s88dests.cpp`.

## 19. SUBs

A SUB is a box on a pattern's grid, some steps long and some keys tall. Its type says what makes the notes in it.

| `type` | What plays |
| --- | --- |
| NOTES | up to 16 variants, in turn, so an eight bar line can live in a one bar pattern. It is the type when none is given |
| LINKS | the same, and lines and groups let some notes decide which others play ([19.1](#191-lines-and-groups)) |
| LIFE | cells that live by a rule, a new picture each time round ([19.2](#192-life)) |

The list of types is `ui/os/doc/sub-types.js`. The schema, the edits, the commands, the REPL and the note editor all read it, and its header says how to add one. A SUB that becomes another type and then goes back has everything it had.

| Field | Range | Meaning |
| --- | --- | --- |
| `s`, `len` | 0 to 255, 1 to 256 | where it starts and how many steps |
| `lo`, `hi` | 0 to 127 | its keys; the pads on a drum track |
| `sel` | 0 to 15 | the variant shown on the grid |
| `type` | NOTES, LINKS, LIFE | what makes its notes |
| `vars` | 1 to 16 | each a `rep` of 1 to 16 and its `notes`, placed from the box's corner |
| `life` | | the settings of LIFE. They stay while the SUB is of another type |
| `panel` | | an SPL panel kept with the box |

A pattern has up to eight, and they may not overlap. The shown variant's notes are the pattern's own notes. The others are kept in the SUB.

Each pass of the pattern picks one variant. A variant with `rep` 3 plays three passes before the next. The pick comes from the pass alone, so it is the same every time.

The notes then go on in this order: chance, condition, ratchet, the velocity lane, the mangles, FOLLOW, and the human timing. A SUB comes first, so a mangle hears the variant as if it were written there. FOLLOW is passed over when the chain already has FOLLOW, PROGRESSION or THEME.

### 19.1 Lines and groups

In a variant of a LINKS SUB, notes can decide which other notes play. Drawing a line in a NOTES SUB makes it LINKS. This is after the chance sequencers of the kind of Stochas, written from what they do.

A note may have these fields. They count only inside a SUB.

| Field | Range | Meaning |
| --- | --- | --- |
| `id` | 1 to 1024 | a name for lines to start from |
| `lines` | up to 48 | the lines that end on this note: `from` an id, `when` it PLAYS or RESTS, `then` PLAY or STOP |
| `group` | 1 to 8 | the group it is in |
| `place` | 1 to 255 | its place in the group's order |

A variant has `groups`, one for each number: `how` it picks and `n`, how many notes a pass.

| `how` | Picks |
| --- | --- |
| RANDOM | any `n` of them. A note's chance is its weight, and 0 is never picked |
| IN TURN | the next `n` by place, going on where the variant's last pass stopped |
| SHUFFLE | the next `n` of an order drawn anew each time all have played |

Each pass is decided by these rules:

1. A note whose condition is not met rests.
2. The groups pick.
3. A note plays by its group's pick. A note in no group plays by its chance.
4. A line that says PLAY plays its note even so. A line that says STOP wins over every PLAY.

The notes are decided in time order. On one step, a note is decided after the notes its lines come from. A line from a later note, or one that goes round in a circle, reads the variant's pass before. To find that pass the engine starts from silence, 16 of the variant's passes back at most. A line from an id that is not there does nothing.

The dice come from the song's seed and the step the pass starts on. The same song plays the same notes live, in the song and in an export.

`E.setLine` sets the chance of a note to 0 when its first PLAY line is drawn, if it always played and is in no group. Such a note waits for its line. Taking the last PLAY line away sets it back to 100. Dissolving a SUB takes its lines and groups away.

| Commands | For |
| --- | --- |
| `sub.line`, `sub.unline` | a line between two notes, each given as [step, key] |
| `sub.group`, `sub.ungroup` | a group's notes in their order, how it picks and how many |

The engine reads them in `rulesFor` (`Model.cpp`) and decides them in `rulePass` (`Mangles.cpp`). The editor is `ui/daw-writing.js`. The tests are `tests/s88subrules.cpp`, `tests/sub-lines.test.mjs` and `tests/browser/sub-lines.mjs`.

### 19.2 LIFE

A LIFE SUB has a cellular automaton in its box. Its rows are the keys of the box that are in the song's scale, and its columns are the steps. On a drum track the rows are the pads. A live cell is a note. The automaton makes its next picture each time the pattern comes round.

`life` has these fields. Only `rule` is needed.

| Field | Range | Default | Meaning |
| --- | --- | --- | --- |
| `rule` | text | B3/S23 | the rule, in the forms below |
| `cells` | a list | | the first picture, each cell its column + 256 times its row + 65536 times its state. State 0 is the usual one, and row 0 is the lowest key |
| `seed`, `fill` | 0 to 999999, 0 to 100 | 1, 30 | without `cells`, the dice and how full the first picture is, in percent |
| `wrap` | 0 or 1 | 1 | the edges meet |
| `end` | AGAIN, NEW, HOLD | AGAIN | when the picture dies or settles: from the first picture, from another random one, or stay |
| `every` | 1 to 16 | 1 | the times round a picture lasts |
| `step` | 1 to 16 | 1 | the steps a column takes |
| `keys` | SCALE, FIVE, ALL | SCALE | the scale, five of its notes, or every key |
| `most` | 1 to 16 | 4 | notes at once. Of more, those spread widest play |
| `join` | 0 or 1 | 1 | cells side by side are one long note |
| `v`, `flat` | 1 to 127, 0 or 1 | 100, 0 | the velocity, and whether older cells are as loud as new ones |
| `fresh` | 0 or 1 | 0 | only cells that were just born sound |

| Rule | What it is |
| --- | --- |
| `B3/S23` | born with 3 neighbours of 8, stays with 2 or 3. `B2/S/C3` has 3 states: a cell that dies fades first |
| `LTL 2 S6-9 B4-5` | the same with neighbours up to 2 cells away, and ranges |
| `W30`, `W150R`, `T777` | one line of cells that grows along the steps: an elementary rule, one with two steps of memory, one of three states |
| `CYC 6 1`, `CYC 5 1 N` | a wheel of states. N counts the four cells beside it only |
| `FLOW 24` | levels that rise to 255 and spill |
| `WIRE` | Wireworld: state 3 is wire, 1 a pulse, 2 its tail |
| `ANT RL 1`, `TUR 131131121010` | ants that turn by the colour under them |
| `BLOCK` and 16 digits | blocks of two by two cells, changed by a table |
| `SAND`, `FIRE 6 4` | a sandpile, a forest fire |

A named list of 56 is `RULES` in `ui/os/music/automata.js`.

The picture comes from how many times the pattern has played since the start of the song, counted through the sections before. So a section goes on where the last one stopped, a play from the middle has the picture it would have, and an export has the same notes as a play. A track with a FREE clock counts from its section.

A settled picture is one that stays the same, or goes round in a short circle, for 12 pictures.

The engine has the same automata in `src/stellate88/Life.cpp`. `tools/life_fixture.mjs` writes runs of every rule to `tests/fixtures/life.json`, and `tests/automata.test.mjs` and `tests/s88life.cpp` hold both to them, picture by picture and note by note. The settings are `ui/os/doc/sub-life.js`, the editor `ui/kit/life.js`, and LifeLab `ui/life-lab.js`. The other tests are `tests/sub-types.test.mjs` and `tests/browser/sub-life.mjs`.

### 19.3 Commands

| Commands | For |
| --- | --- |
| `sub.add`, `sub.resize`, `sub.move`, `sub.dissolve` | the box; dissolving leaves the shown notes, or picture `g` of a LIFE SUB |
| `sub.type`, `sub.life` | its type, and the settings of LIFE |
| `sub.addVar`, `sub.dupVar`, `sub.delVar`, `sub.moveVar`, `sub.rep` | its variants |
| `sub.pick`, `sub.show` | which box and which variant is in hand |

Making a box smaller never removes the pattern's notes. It drops the notes of the other variants that fall outside.

The Studio's note editor has a SUB tool to draw one and a dock for its variants. The code is `src/stellate88/Mangles.cpp` (`buildBar`), `Song3.cpp` and `ui/os/doc/edits.js`. The test is `tests/s88subseq.cpp`.

## 22. The budget

The machine has a fixed number of voices, a fixed memory and a fixed amount of effects. A song that asks for more still plays: the quietest voices give way, and the last inserts are passed over.

### 22.1 Eight tracks

A song has at most 32 tracks (`S88_TRACKS` in `src/stellate88/Tracks.h`; older 8-track builds folded above eight). One with more is folded when it is read. Each extra track goes, in this order:

| How | What happens |
| --- | --- |
| PADS | a drum track's pads join another kit |
| SOUND | its patterns join a track that is silent when it plays, and its patch becomes one of that track's sounds |
| DROPPED | nothing fits; the track with the fewest bars goes |

`song.fold` lists what was done as `name`, `how`, `into` and `sound`. A folded track holds up to 64 patterns and 15 extra sounds.

That is also how one track plays several sounds. `track.sounds` holds the extras. A section's `pc` picks one for a track: -1 changes nothing, 0 is the track's own, 1 up are the extras. Playing from the middle of a song finds the sound that would be on by then. The commands are `sound.add`, `sound.edit`, `sound.remove` and `section.pc`.

The code is `src/stellate88/Fold.cpp` and `ui/os/doc/fold.js`. `tests/commands/kernel.js` checks that both give the same song.

### 22.2 The voice pool

A song is free: the pool holds 65535 slots. `song.limits.operators` sets fewer.

A note takes slots from the pool for each of its operators:

| Slots | Operator |
| --- | --- |
| 1 | OSC, FM, PD, a computed TABLE that stands still |
| 2 | PLUCK, SAMPLE, SHAPER, CHAOS, OSC's ADDITIVE, a computed TABLE that moves |
| 3 | TABLE, SPLICE, FM4, WIND, BRASS, OSC's SUPERSAW |
| 4 | PHYS, VECTOR, FM6, GUITAR |
| 6 | VOICE for each singer, DRUM, ADD, FORMANT, PIANO |
| 8 or more | BUILT, by the instrument's own estimate |
| 12 | SPECTRA |

Unison multiplies an operator's slots, except for VOICE, PLUCK, DRUM and the noises. Chorus counts as at least two. An operator with sync or ring takes one more. So does a voice with a music driver. A chip voice, and the filter and converter ([22.10](#2210-what-a-voice-costs)), add their own.

When a note needs slots that are not there, a voice fades out over 4 ms. Released voices go before held ones, then the quietest, then the oldest. It can be on any track. A note bigger than the whole pool still plays, alone. The track counts what it lost. The code is `Engine::makeRoom` in `src/stellate88/Engine.cpp`.

### 22.3 ROM and RAM

| Store | Size |
| --- | --- |
| ROM | 16 MB |
| RAM | 512 MB, or `song.limits.memory` |

The sample library and the factory tables are in ROM. A song's own samples, drawn tables and cubes are in RAM. A sample takes two bytes a frame at 32 kHz. A frame of a drawn table takes 256 bytes. The list is `memStoreOf` in the engine.

### 22.4 The band knows the budget

The composer adds up what a song takes and thins it until it fits: `B.budget` and `B.fitBudget` in `ui/stellate.js`.

### 22.5 Where it is shown

The Studio's processor meter shows the pool, and sets a limit of 256, 512 or 2048. `memory.*` has commands for the rest ([45.3](#453-the-commands)).

### 22.6 The demo songs

The songs that come with it have eight tracks or fewer, and RIVER has a ninth of recordings. `tests/commands/kernel.js` checks it.

### 22.7 Tests

`tests/s88budget.cpp` covers the pool, the prices and the memory. `tests/fixtures/fold` holds the songs for the fold.

### 22.8 The effects' budget

`song.limits.effects` sets the cycles a sample the effects may take; without it they are free. The shared sends (up to eight) are paid first, then the groups' inserts, then the tracks' inserts in order. An insert that does not fit is passed over and marked.

| Send | Cycles | Send | Cycles |
| --- | --- | --- | --- |
| HALL, PLATE | 196 | CRUSHER | 88 |
| ROOM | 248 | DRIVE | 208 |
| GATED | 208 | TAPE ECHO | 128 |
| ECHO | 92 | SHIMMER | 348 |
| PING-PONG | 120 | REVERSE | 312 |
| ENSEMBLE | 192 | SPRING | 416 |
| FLANGER | 76 | HARMONIZER, RESONATOR | 100 |
| PHASER | 164 | ROTARY | 236 |
| | | SPACE | 56 |

As an insert the same program costs the same. Some others:

| Insert | Cycles |
| --- | --- |
| TRANCE GATE | 20 |
| FILTER | 24 |
| NOISE GATE | 44 |
| DE-ESSER | 52 |
| CHOPPER | 56 |
| FORMANT, LO-FI | 60 |
| WAH | 64 |
| COMPRESSOR | 68 |
| AUTOPAN | 72 |
| CRUSHER | 84 |
| RING MOD | 96 |
| DOUBLER | 100 |
| TRANSIENT | 104 |
| VHS | 132 |
| TAPE | 156 |
| TREMOLO | 184 |
| VINYL | 188 |
| MULTIBAND | 192 |
| LIMITER | 236 |
| DRIVE | 244 |
| EXCITER | 252 |
| VOCODER | 300 |
| FUZZ | 368 |
| AMP | 568 |
| DIODE CLIP | 748 |
| MULTIMODE | 24 times the slots of its filter type, and 272 with its DRIVE up |
| CONVOLVER | 172 up to 21 ms, more for a longer impulse |
| USER | its program's own |

The full tables are `FX_COST` and `INS_COST` in `src/stellate88/Model.cpp`, and `dspLoad` does the sum.

### 22.9 The CPU meter

The engine times itself: each track's voices and inserts, the strips, the groups, the sends and the main mix. Once a second of audio it publishes the milliseconds of work, the longest block, the blocks that were late, and the slots in use. The `cpu` call reads it. The Studio's processor meter shows it. The code is `src/stellate88/Prof.h` and `Prof.cpp`.

### 22.10 What a voice costs

A voice pays for its filter as well as its operators. LOW, BAND, HIGH and NOTCH take one slot. ACID takes six. The other types' prices are in the filter library ([section 50](voices.md#50-the-filter-library)). Filter drive, fewer than 16 bits, a lowered rate, crush and age take one slot each.

## 23. Pad mute and solo

A drum pad can be silenced without its notes being removed. There are four ways, and a pad is silent if any of them says so.

| Where | What it is |
| --- | --- |
| `track.padMute` | muted by hand |
| `track.padSolo` | only these pads play |
| `scene.padMute` | muted in this scene |
| a lane on PAD 1 to 16 MUTE | muted on the steps where the value is 64 or more |

A muted pad chokes nothing. A pad that is ringing when it is muted is cut. SMART MIX leaves muted pads out. From a keyboard, note 36 is pad 1, and the row repeats after the kit's last pad: at 44 in a kit of 8, at 52 in one of 16.

The commands are `pad.mute`, `pad.solo` and, for one section, `cell.pad`. The Studio mutes pads on the track's sound and in the note editor. The test is `tests/s88padmute.cpp`.

## 24. The music driver

The driver steps a patch through short tables many times a second, the way a game console's sound code does. It gives fast arpeggios, waves that change as a note starts, and drums made of one voice. It is `drv` in the patch.

| Field | Range | Default | Meaning |
| --- | --- | --- | --- |
| `rate` | 50 HZ, 60 HZ, 2X (100), 4X (200), SYNC | 50 HZ | ticks a second; SYNC follows the tempo |
| `sync` | 1 to 48 | 6 | ticks a sixteenth, with SYNC |
| `speed` | 10 to 1000 | 100 | percent |
| `vib` | `depth` 0 to 1200 cents, `speed` 1 to 255 ticks, `delay` 0 to 1000 ticks | 0, 8, 0 | vibrato |
| `porta` | 0 to 2400 | 0 | glide, in cents a tick |
| `hr` | 0 to 8 | 0 | hard restart: silence, in ticks, before a note |
| `chord` | 0 to 16 | 0 | plays a held chord on one voice, a note every so many ticks |
| `digi` | 0 or 1 | 0 | plays a sample at 16 levels, 7812.5 a second |
| `arp`, `wave`, `pulse`, `filter` | tables | | below |

Each table is up to 32 `rows` and `ops`, a bit for each operator it works on. A row has `t`, how many ticks it lasts, `v`, its value, and `c`: a value, LOOP back to row `v`, or END.

| Table | A row's value |
| --- | --- |
| ARP | semitones, or with `m` 1 a key |
| WAVE | a wave, and the flags SYNC 1, RING 2, TEST 4, MUTE 8 in `f` |
| PULSE | the pulse width 0 to 4095, or with `m` 1 what to add each tick |
| FILTER | the cutoff 0 to 127, or with `m` 1 what to add; `r` is the resonance |

Notes struck within 30 ms of each other join one chord, up to eight. Hard restart is for written notes, and not for one that slides. A patch with its filter OFF and a FILTER table gets a LOW 12. Lanes and routes can move DRIVER SPEED, VIB DEPTH, VIB SPEED, VIB DELAY and PORTAMENTO.

The commands are `drv.add`, `drv.preset`, `drv.value`, `drv.row.add`, `drv.row.value`, `drv.clear` and `drv.remove`. The code is in `src/stellate88/Synth.cpp` and `Engine.cpp`. The test is `tests/s88driver.cpp`. [Section 63](voices.md#63-chip-macros-chip-voices-and-the-buzzer) has the chip voices that build on it.

## 40. Tunings

A tuning says how high each key sounds. It is the song's, or a track's own over it. Drum tracks are never retuned. [Tunings and scales](../../ui/docs/tunings.md) is the lesson.

| Field | Range | Default | Meaning |
| --- | --- | --- | --- |
| `name` | 24 characters | EQUAL | |
| `scale` | up to 256 | | cents of each step above the root; the last is where it repeats |
| `map`, `size` | up to 256 | | which step each key plays; -1 is no step |
| `octave` | 0 to 256 | 0 | the steps from one repeat of the map to the next; 0 is the whole scale |
| `first`, `last` | 0 to 127 | 0, 127 | keys outside stay equal |
| `root`, `keyed` | 0 to 127; 0 or 1 | 60, 0 | the key of step 0; `keyed` puts it on the song's key |
| `ref`, `hz` | -1 to 127; 0 to 20000 | -1, 0 | a key held at a set pitch |

A key with no step sounds the last mapped key below it.

Both screens have EQUAL, JUST, PYTHAGOREAN, MEANTONE, 19 EQUAL, 24 EQUAL, RAST, BAYATI, SHUR, HOMAYUN, CHAHARGAH, SLENDRO and PELOG. The Studio adds 31 EQUAL and BOHLEN-PIERCE.

```spl
use "songs"
song.init
setup(3, 0, "ORGAN", 70, [0, 0, 20])
phrase.put t=3 bar=1 bars=1 text="[c3,g3,e4]@16"
song.tuning value=1
```

`track.tuning` does the same for a track. `tuning.import` opens a Scala `.scl` scale, then its `.kbm` keyboard map, each under 64 KiB. In a host, the plugin follows an MTS-ESP tuning from another plugin where the song has none of its own.

The code is `src/stellate88/Scala.cpp`, `Engine::keyPitch` in `Process.cpp`, and `D.TUNINGS` in `ui/os/core/defs.js`. The tests are `tests/s88tunings.cpp`, `tests/tuning-reference.cpp` and `tests/tuning-reference.mjs`.

## 45. MEMORY

### 45.1 The stores

A sample can be as long as there is room for, up to ten minutes. What does not fit a limit is marked and plays nothing.

### 45.2 The `budget` call

`budget` answers what the song takes. It is `Studio::budgetJson` in `src/stellate88/Studio.cpp`.

| Field | What it holds |
| --- | --- |
| `pool`, `slots`, `costs` | the pool, the slots in use, the price of each operator |
| `rom`, `ram` and `romUsed`, `ramUsed` | sizes and what is taken, in bytes |
| `kinds`, `items` | the bytes by kind, and each sample, table, clip and cube with its store |
| `unloaded` | media the song names that is not there |
| `cards` | the ROM cards that are in |

### 45.3 The commands

| Commands | For |
| --- | --- |
| `machine.gm`, `machine.archive` | the other ROM cards |
| `machine.dac`, `machine.led` | the converter, the LED filter |

The code is `ui/os/app/budget.js`. The tests are `tests/s88budget.cpp` and `tests/s88cards.cpp`.
