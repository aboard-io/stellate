# Effects and the mix

Follow a note through the MXA-88 mixing desk. After the voices play, each track passes through inserts and a channel strip. Buses combine signals before the master section. The DSP-88 effects processor runs the effects. [Engine::mix](../../src/stellate88/Process.cpp) handles the mix.

- **Share an effect.** Put it on a [bus](#buses), then adjust each track’s send.
- **Trace a level change.** Follow the [signal path](#the-signal-path) in processing order.
- **Check timing.** Read [delay compensation](#69-delay-compensation) before adjusting a late track.
- **Program a new insert.** Follow [Write an effect](../../ui/docs/effects.md).

## 3. The effects processor: the shared effects

Put a shared [insert](#37-the-inserts) on a bus and set MIX to 100. A track, drum pad or another bus can send to it.

For example, `bus.add type="VERBLAB"` creates a shared room. Pass the bus number to `insert.param` to set its controls. Raise a track’s send to hear more of that track in the room. Raise the bus fader to hear more of the whole return.

The [insert reference](../../ui/docs/ref/ref-inserts.md) lists the controls
in order. The model supplies the defaults for each lab.

### 3.1 The chain, WIDTH and the effects processor's revisions

**The chain.** To send an echo into a hall, route one bus into another. The engine resolves the signal path independently of mixer order.

```include
cpp-stellate88-model#s88songorderbuses
```

```spl
use "songs"
song.init
bus.add type="DELAYLAB"
bus.add type="VERBLAB"
setup(2, 0, "KEYS", 66, [40, 12])
bus.sendPre bus=0 send=1
bus.send bus=0 send=1 value=35
```

Delaylab feeds Verblab, and its own fader does not change how much.

The first four settings of a bus's first effect are modulation destinations: FX A P1 to FX A P4 for the first bus, FX B for the second, and so on. When several tracks move the same one, their moves add up.

**WIDTH.** `track.width` runs from 0 to 200, 100 by default. Under 100 it shrinks the difference between left and right, to mono at 0. Over 100 it raises that difference above 150 Hz, up to twice. The mono sum stays the same at every setting. The command is `track.width` and the destination is TRACK WIDTH.

Tests: `tests/s88fxchain.cpp`, and `MIX: the effects chain` in `tests/commands/tests.js`.

## 14. The strip's EQ

### 14.1 The strip EQ

Every track, group and pad strip has an EQ, and so does the master. It has a low shelf, two bells, a high shelf, a low cut and a high cut. Every field is stored from 0 to 127.

| field | what it is | range | default |
|---|---|---|---|
| `on` | the EQ on or off | 0 or 1 | 1 |
| `low`, `mid`, `high` | gain | -15 to +15 dB, 64 is 0 dB | 64 |
| `lowF` | the low shelf's corner | 20 to 500 Hz | 64, 100 Hz |
| `midF` | the bell's centre | 200 Hz to 8 kHz | 55, 1 kHz |
| `midQ` | the bell's Q | 0.3 to 6 | 51, 1 |
| `highF` | the high shelf's corner | 1.5 to 16 kHz | 90, 8 kHz |
| `cut` | LOW CUT, 12 dB an octave | 0 off, else 20 to 500 Hz | 0 |
| `mid2` | the second bell's gain | as `mid` | 64 |
| `mid2F`, `mid2Q` | its centre and Q | as `midF` and `midQ` | 93, 3 kHz; 51, 1 |
| `top` | HIGH CUT, 12 dB an octave | 0 off, else 20 kHz down to 2 kHz | 0 |

A flat EQ is bypassed, so it leaves the samples untouched. EQ LOW, EQ MID, EQ MID FREQ and EQ HIGH can be automated. The cuts and the second bell have no lane. A band at rest does not run.

The commands are `track.eq`, `track.eqCut` and `track.eqOn`, with `group.eq`, `pad.eq` and `mix.eq` for the others. Code: `src/stellate88/Eq.h`, `Eq.cpp`. Test: `tests/s88eq.cpp`.

### 14.4 RIVER plays a cube

The demo song [River](../../ui/spl/songs/river.spl) uses a wavetable cube. Its GLASS PAD has a TABLE operator on ANALOG CUBE, with a path that moves the point on all three axes. Another part has a lane on TABLE Y. [Cubes](../CUBE.md) explains the cube itself.

## 17. SMART MIX

SMART MIX sets each track's fader, EQ and dynamics. The notes and the role say where a part belongs; listening says how loud it is. An engine of its own, which nobody hears, plays the song twice, a minute at most. Running it is one undo step. [SMART-MIX.md](../SMART-MIX.md) says why, and what it measures.

**The role.** `track.role` is AUTO, DRUMS, BASS, LEAD, VOICE, PAD, KEYS or OTHER. AUTO works it out from the track's mode, its name and its notes (`inferRole` in `Mix.cpp`). Each role has a place against the drums:

| role | dB |
|---|---|
| DRUMS | 0 |
| VOICE | +4.5 |
| LEAD | +2, or -2 beside a singer |
| BASS | -1 |
| a guitar that is not the lead | -1 |
| a choir beside a singer | -1.5 |
| KEYS | -3 |
| PAD | -4 |
| OTHER | -5 |

With fewer than six parts, KEYS, PAD and OTHER come up 0.5 dB for each part missing, 1.5 dB at most. A genre's profile can move these places.

**The level, by ear.** Each strip is metered while it plays, and its fader moved by what it is off. A fader comes after the inserts, so one move is enough.

**The level, by the notes.** For a song just made by BUILD, or where it cannot listen. Every factory sound is levelled to -20 LUFS, so a part's loudness can be worked out by rule:

| what | effect |
|---|---|
| the fader, its LEVEL lanes and its group's fader | as set |
| velocity | the mean, against 100 |
| notes at once | +3 dB each time they double; for a kit, hits a beat, from 2 |
| register | -2 dB for each octave the middle note is under C2 |
| inserts | the gain each one adds |

By the notes, a part within 1.5 dB of its place is left alone; past 2 dB it is brought to 1 dB from it, and between the two the move grows from nothing. By ear it goes to its place. The highest fader is set to 90, and the others under it. In a song with a console only what is over 2 dB off moves; where a part has no room to come up, all the others go down by as much, and the master's trim makes it up. LEVEL lanes move with their fader. Last, it sets the master's GAIN trim to aim for -14 LUFS.

**Running it.** The command `mix.smart` sets levels, EQ and dynamics, and gives a reason for each change. `mix.smartUndo` takes it all back. In Studio, the FINAL MIX row has two actions: A-EQ sets the EQ alone, and **Balance the mix** sets levels and EQ. Neither touches the inserts.

**What is lost.** Between the two listens, a part that little is heard of is let through: a bell in what covers it, or in itself, 4 dB at most, then up to 3 dB over its place. The report gives each part `clearBefore`, `clear` and `raise`.

SMART MIX does not set groups or pad strips.

Code: `src/stellate88/SmartMix.cpp`, `SmartListen.cpp`. Tests: `tools/smart_lab.cpp`, `tests/s88smartmix.cpp`, `tests/s88mixdesk.cpp`, and `SMART MIX` in `tests/commands/tests.js`.

### 17.3 SMART MIX's EQ and dynamics

**The EQ.** No band moves more than 6 dB. A band already doing the job is left. A band set the other way, or somewhere else, is kept and the report says so. A strip whose EQ is off is left alone.

| rule | what it does |
|---|---|
| the low end | the kick and the lowest bass own it; with neither, the part that goes lowest |
| under 60 Hz | the bass wins if it goes under 55 Hz, else the kick; the other gets -3 dB |
| LOW CUT | every other part is cut half an octave under its lowest note, at 300 Hz at most |
| under 125 Hz | a part playing there with the owners gets a low shelf at 150 Hz, down 1.5 to 5 dB by role |
| crowding | keys, pads and others are dipped up to 3 dB at the second harmonic of a lead or voice they overlap |
| presence | a lift on the lead at 2.5 kHz and the voice at 3 kHz |
| air | a high shelf up for drums, leads and voices, down for pads |
| build-up | where three or more parts share 125 to 500 Hz, the two busiest are dipped 2 dB |

**The dynamics.** SMART MIX sets Limitlab's Compress and Punch controls
from the part and its role. It can also add Limitlab when the part needs
compression. See `src/stellate88/SmartEq.cpp`.

## 17. Dynamics

Choose Compress in Limitlab for threshold, ratio, attack and release.
Choose Punch to shape the attack and sustain. For a signal from another
track, see [the key](#the-key).

## 20. The converter

Each track is one chip, and the converter is the last thing the chip does before its sound reaches the strip. `song.machine.dac` sets it for the song. `track.dac` is SONG by default, or the track's own choice.

| value | what it is |
|---|---|
| CLEAN | no converter; the default |
| LADDER | the sound engine's 16-bit converter |
| 8-BIT | the older ISD-86's 8-bit converter |

```spl
use "songs"
song.init
setup(2, 0, "KEYS", 66, [0, 0, 12])
track.select track=2
machine.dac value="LADDER"
track.dac value="8-BIT"
```

A voice's BITS (8 to 16), RATE (FULL, 32K, 22K, 11K) and LAW (LINEAR or COMPAND) belong to its patch. They apply whichever converter the track has.

### 20.1 The circuit

| stage | LADDER | 8-BIT |
|---|---|---|
| clock | 39.0625 kHz | 32 kHz |
| word | 16 bits | 8 bits |
| reconstruction filter | two poles at 17.5 kHz, one at 22 kHz | two poles at 11 kHz, one at 13 kHz |
| noise floor | -96 dBFS | -66 dBFS |
| clock whine | 9.77 kHz at -110 dBFS | 8 kHz at -80 dBFS |

There is no filter before the converter, so anything over half the clock folds back down. Each bit of the ladder has its own small error, fixed for each chip, and the largest is at the zero crossing. A small lift makes up for the highs lost in holding each sample.

The output amplifier is straight up to 1.0, then bends softly to a limit at 2.0. When a track has been silent for a while, its converter goes silent too.

Code: `src/stellate88/Converter.h`, `Converter.cpp`. Test: `tests/s88dac.cpp`.

### 20.2 SMART MIX and the converter

SMART MIX takes no account of the converter. The level of a sound is the same to it in CLEAN, LADDER and 8-BIT.

### 20.3 Ducking the bass

To make room for the kick, use the kick track as the key input of a COMPRESSOR on the bass. Each kick then lowers the bass level. See [the mixer signal path](#35-the-mixer-strips-buses-and-sends).

## 35. The mixer: strips, buses and sends

### The signal path

A track's sound goes through its strip in this order:

| step | what | fields |
|---|---|---|
| 1 | the voices and the converter ([section 20](#20-the-converter)); the KEY is taken here | |
| 2 | on a DRUMS track, the pad strips, summed back into the track | `kit[k].strip` |
| 3 | polarity | `phase` |
| 4 | the inserts, in series, as many as there are | `inserts` |
| 5 | the strip EQ ([14.1](#141-the-strip-eq)) | `eq` |
| 6 | delay compensation ([section 69](#69-delay-compensation)) | |
| 7 | trim: the patch's own gain, -40 to +40 dB, and loudness compensation | `patch.gain`, `mix.comp` |
| 8 | a TRANSITION, when it is on this track alone | |
| 9 | PLACE ([section 67](#67-place-a-track-in-the-space-around-you)) | `place` |
| 10 | WIDTH ([3.1](#31-the-chain-width-and-the-effects-processors-revisions)) | `width` |
| 11 | level, pan, mute and the sends | `level`, `pan`, `mute`, `sends`, `sendPre` |
| 12 | out, to the master or a bus | `out` |

Level is 0 to 100, 80 by default. Pan is -100 to 100. Each send is 0 to 100. Loudness compensation (`mix.comp`, on by default) keeps a sound level as its drive and resonance move. The trim stage also measures the track in five bands, split at 120 Hz, 500 Hz, 2 kHz and 6 kHz.

A send is taken after the fader. With `sendPre` set, it is taken before the fader and pan. Mute silences both kinds. When any track or bus is soloed, the rest are muted. A soloed bus keeps what plays into it and what is sent to it, and a soloed track keeps the buses that it goes through and is sent to.

### Inserts

A track, a bus, a pad strip and the master each hold as many inserts as the engine has memory for. So does a Loss Studio loop, whose inserts run on each copy ([scenes and loss](../SCENES-AND-LOSS.md)).

| field | range | what it is |
|---|---|---|
| `type` | the list in [section 37](#37-the-inserts) | which insert |
| `p` | 0 to 100, or a place in a list | its controls in order, including the parts and routes of a lab |
| `mix` | 0 to 100 | dry to wet |
| `on` | 0 or 1 | 0 bypasses it |
| `gain` | -40 to +40 dB | a library preset's trim |
| `key`, `keyPad`, `keyHp` | below | the KEY |
| `steps` | 16 bits | TRANCE GATE's steps |
| `prog` | a design in the song | USER's program |
| `ir` | a sample's name | Verblab's impulse response |

Settings glide across a block, and a change of type fades in from dry. An insert that needs memory plays dry until the memory is ready. A song with a single `insert` field loads it as the first insert.

The inserts of the buses and of the tracks share the effects processor's budget, described in [section 22.8](song.md#228-the-effects-budget). An insert that does not fit is bypassed.

The commands are `insert.add`, `insert.remove`, `insert.copy`, `insert.move`, `insert.bypass`, `insert.type`, `insert.param` and `insert.mix`. They take `t` for a track, `g` for a bus (-1 the master), `t` and `pad` for a pad, or `loss` for a loop. Copying and moving work on tracks alone. Slots count from 0.

```spl
use "songs"
song.init
setup(2, 0, "KEYS", 66, [0, 0, 12])
insert.add track=2 type="LIMITLAB"
insert.param track=2 slot=0 setting=0 value=45
insert.mix track=2 slot=0 value=60
insert.add track=2 type="DELAYLAB"
```

### The KEY

LIMITLAB or NOISE GATE listens to itself, to another track, or to one pad of a kit. The key is the other track's voices before its inserts, EQ and fader, so a muted track still keys. `keyHp` cuts the lows from the key alone: 0 is off, 1 to 127 run from 20 to 500 Hz.

A VOCODER and a USER insert use the same field for their second input. They take a whole track, never a pad, and have no `keyHp`. The commands are `insert.key`, whose value is a place in the list of choices, and `insert.keyHp`. A key follows its track when tracks move.

### Buses

A song has up to sixteen buses, in `song.buses` (`numBuses`, `M.MAX_BUSES`), and a new one has none. A track plays into one with `out`: 0 is the master, 1 to 16 a bus. It gives it a part of its sound with `sends`.

| field | range | default |
|---|---|---|
| `name` | 24 characters | BUS 1 to BUS 16, or its effect's |
| `color` | RED, ORANGE, YELLOW, GREEN, TEAL, SKY, PURPLE or PINK | by its place |
| `level` | 0 to 100 | 80 |
| `pan` | -100 to 100 | 0 |
| `out` | 0, or another bus | 0 |
| `sends`, `sendPre` | as a track | 0 |
| `inserts`, `eq` | as a track | none |
| `mute`, `solo` | 0 or 1 | 0 |
| `vca` | 0 to 200 | 100 |
| `fbLoop` | 0 to 100 | 0 |

A bus runs its inserts, then its EQ, then its fader. It may play into any other bus and send to it, as long as the sound never comes back to where it was: the commands refuse what would close a circle, and the engine cuts one that a file has. `fbLoop` drives the signal an instrument hears when it takes a bus as its input. `vca` turns the tracks whose `vca` names the bus, wherever they play.

A bus costs memory only when the song has it: its blocks of sound are made when the song is loaded or the bus is added, off the audio thread, and its effects cost what they cost on a track.

```spl
use "songs"
song.init
drums(0, "DRUMS", "Club kit", 74, [])
setup(1, 0, "BASS", 70, [])
bus.add name="Low end"
track.out track=1 value=1
insert.add bus=0 type="LIMITLAB"
insert.key bus=0 slot=0 value=1
insert.keyHp bus=0 slot=0 value=20
```

The bass goes through a bus whose LIMITLAB ducks when the drums play. Removing a bus sends its tracks to the master and closes what was sent to it, `bus.move` puts it in another place, and all that names a bus (outputs, sends, automation, MIDI controllers, the tape Table) follows.

The commands start with `bus.`: `add`, `remove`, `move`, `rename`, `color`, `level`, `pan`, `mute`, `solo`, `out`, `send`, `sendPre`, `eq`, `eqOn`, `vca`, `fbLoop`, `studio` and `drums`.

**Older songs.** To version 4 a song had up to four groups (`song.groups`) and three to eight send effects (`song.fx`, `fxOrder`, each with a RETURN and a FEED into the next). Both become buses when such a song is opened: the groups first, then each send effect that is on, whose FEED is a pre-fader send to the next. `ui/os/doc/sends-to-buses.js` does it for the page and `src/stellate88/Song5.cpp` for the engine; `tests/buses.test.mjs` holds them to the same answer.

A rack on a track has up to four more outputs, AUX OUT, and `auxOut` on the track says where each goes: 0 the rack's main output, 1 to 16 a bus. An output that goes to a bus has the track's high-pass, converter, preset gain, mute and solo, and none of its inserts, EQ, fader, pan or sends. `track.auxOut track=1 output=0 value=1` sends the first output of track 1 to the first bus, and a value one past the last bus makes a bus. A bus's solo keeps what goes into it. [The cabinets](../RACKS.md#other-outputs) has the rest.

### Pad strips

Each pad of a kit can have a strip: `level` 0 to 127 with 100 as unity, `pan`, `sends`, `sendPre`, one `insert` and an `eq`. A pad whose strip is untouched plays straight into the kit. The strip is saved with the kit. A pad cannot hold a CHOPPER, and the other inserts that need the long memory pass dry there. The commands start with `pad.`; `pad.reset` clears a strip.

### The master

The buses and tracks meet in the master, which runs in this order:

| step | field | range | default |
|---|---|---|---|
| console colour, at every sum | `consoleDrive`, `consoleOn` | 0 to 100, on or off | 0, on |
| the click, the looper's loops and the loss loops join | | | |
| the master fader | `song.master` | 0 to 100, a gain of 1.3 at 100 | 85 |
| a TRANSITION on the whole mix | | | |
| GAIN trim | `gain` | -40 to +40 dB | 0 |
| the master EQ | `eq` | as 14.1 | flat |
| mono bass, below a corner | `monoBass`, `monoHz` | on or off, 40 to 300 Hz | on, 120 Hz |
| width | `width` | 0 (one channel) to 200 % | 100 |
| the bus compressor, both sides pressed alike | `bus`, `busThr`, `busRatio`, `busAtk`, `busRel`, `busMake`, `busMix`, `busHp` | on or off, -40 to 0 dB, 1.5 to 10, 0.1 to 30 ms, 0 (AUTO) or 50 to 1200 ms, 0 to 15 dB, 0 to 100 %, 0 (off) or 20 to 300 Hz | off, -12, 4, 10, AUTO, 0, 100, 60 |
| glue, a three-band compressor | `glue` | 0 to 100, 4 dB at most | 0 |
| the limiter | `limiter`, `ceiling` | on or off, -12 to 0 dBTP | on, -1 |
| tape saturation | `tape` | 0 to 100 | 0 |
| the output word | `bits`, `dither` | 4 to 16 bits, on or off | 16, on |
| the LED filter ([section 68](#68-chip-12-led-12-and-the-led-filter)) | `song.machine.led` | on or off | off |

Fields without a prefix are in `song.mix`. A [console](../CONSOLES.md) sets all of this for a kind of record. The glue's bands split at 200 Hz and 2.5 kHz. The limiter catches peaks between samples: it looks 1 ms ahead and releases over 100 ms. The meters show momentary, short-term and integrated loudness, true peak, the limiter's reduction and the correlation between left and right.

If a block ever holds a value that is not a number, the engine silences that block, clears the state behind it and carries on.

### On the screens

The Mixer has a strip for each track, then the buses, then the master, each with its output, effects, sends, pan, mute, solo, level and meter. These are commands: `mix.mono` folds the output to mono without changing the song. `mix.ab` keeps two mixes and swaps them; a mix is every strip, bus, effect and master setting, without the notes or sounds. `mix.flat` puts every level at 80, centred, with no sends.

Code: `src/stellate88/Process.cpp`, `Mix.cpp`, `Master.cpp`, `ConsoleColor.h`; `ui/os/app/mix.js`, `ui/os/app/desk.js`; `ui/daw-mixing.js`, `ui/daw-parts.js`. Tests: `tests/s88mix.cpp`, `tests/s88mixdesk.cpp`, `tests/console-color.test.mjs`, `tests/insert-levels.test.mjs`, and the MIX tests in `tests/commands/tests.js`.

## 37. The inserts

| Lab | What to try |
| --- | --- |
| FUZZLAB | Drive the upper band and leave the bass clean. |
| FILTERLAB | Put two filters in series or split the signal. |
| LIMITLAB | Compress a part or shape its attack. |
| FREQLAB | Cut a band only while the singer is heard. |
| DELAYLAB | Place taps and choose which one feeds back. |
| VERBLAB | Choose the space and set how fast its tail fades. |
| MODLAB | Spread the sound or move it in time with the beat. |

See [Effect labs](../EFFECT-LABS.md) for the parts in each lab.
The [insert reference](../../ui/docs/ref/ref-inserts.md) also covers
Sawmill, Camshaft, Granular, Weather, Advance Notice and USER designs.

| Insert | Settings | What it does |
| --- | --- | --- |
| TRANCE GATE | RATE 1/16, DEPTH 100, SMOOTH 20, SWING 0 | rate 1/16, 1/8, 1/32; 16 steps on or off |
| CHOPPER | SLICE 1/16, CHANCE 40, REVERSE 25, PITCH DOWN 15 | slice 1/32, 1/16, 1/8, 1/4 |
| NOISE GATE | THRESHOLD 50, RANGE 100, ATTACK 30, RELEASE 45 | threshold -80 to 0 dB, range 0 to 80 dB, attack 0.05 to 50 ms, release 5 to 2000 ms; keyable |
| HARMONIZER | INTERVAL +7 5TH, MODE SHIFT, DETUNE 0, SPREAD 30 | -12 to +12 semitones; SHIFT, HARMONY, DETUNE; detune to 30 cents |
| VOCODER | RELEASE 30, SIBILANCE 40, UNVOICED 40, FORMANT 50 | 16 bands, 120 Hz to 7.2 kHz; release 8 to 250 ms; formant an octave either way; needs a KEY |
| RESONATOR, mix 40 | MODE KEY, NOTE C, FEEDBACK 70, DAMPING 40 | KEY, NOTE, CHORD; feedback 50 to 99% |
| SPONSOR DUCK | EVERY 4 BARS, DEPTH 60, LENGTH 1/2, FADE 30 | dips the track up to 30 dB every 1, 2, 4 or 8 bars, while the song plays |
| LAUGH TRACK | ON 4 BARS, CROWD 50, CHANCE 60, LEVEL 50 | a crowd of 1 to 16 laughs on every bar, every 4 bars or at drops |
| AUTO-TALENT | KEY C, SCALE MAJOR, RETUNE 5, AMOUNT 100 | follows the track's newest played note and pulls it to its own scale |
| PITCH FIX | KEY SONG, SCALE SONG, FOLLOW OFF, SPEED 20, AMOUNT 85, EASE 30, FORMANT 50, SINGING NOW OFF | listens to one voice and tunes it to the song or another track's notes, 55 ms late. SINGING NOW is for singing through it, 6, 10 or 14 ms late for a high, middle or low voice |

### 37.1 LAUGH TRACK

Choose EVERY BAR or 4 BARS to cue the audience on a downbeat during playback. Choose DROPS to cue it when the sound comes back after more than 750 ms of quiet. To hear every cue, set CHANCE to 100. Lower it to skip some cues. CROWD changes the number of voices and LEVEL sets their volume.

The effect uses the song seed to make the same choices on each run. See [the renderer](../../src/stellate88/Doomed.cpp) and [its tests](../../tests/s88doomed.cpp).

## 67. PLACE: a track in the space around you

PLACE puts a track somewhere around the listener. It sums the track to one source, then renders it for headphones or speakers. It sits in the strip after the trim and before WIDTH.

| `track.place` field | range | default | |
|---|---|---|---|
| `render` | OFF, PHONES, SPEAKERS | OFF | |
| `az` | -180 to 180 degrees | 0 | 0 ahead, 90 right |
| `el` | -90 to 90 degrees | 0 | 90 overhead |
| `dist` | 0.5 to 50 m | 2 | |
| `doppler` | 0 or 1 | 0 | distance delays the sound, so a moving track bends in pitch |
| `air` | 0 or 1 | 1 | a far track is duller, from 4 m on |

PHONES gives each ear its own arrival time and shadow, for a head of 8.75 cm radius, and a notch that rises with height. SPEAKERS pans between the speakers up to 30 degrees. Past that it adds a late, inverted copy on the far side, which moves the sound outside the pair. Two metres is the track's own level; it falls with distance, and rises 6 dB at most at 1 m and nearer.

```spl
use "songs"
song.init
setup(2, 0, "KEYS", 66, [0, 0, 12])
track.select track=2
place.render value="PHONES"
place.value key="az" value=-60
place.value key="dist" value=4
```

TRACK AZIMUTH, TRACK ELEVATION and TRACK DISTANCE are destinations for lanes and modulation. `place.orbit` writes lanes that take the track round the head, `place.path` turns a gesture into lanes, and `place.still` removes them. `place.reset` clears the place.

Code: `src/stellate88/Spatial.h`, `Spatial.cpp`, and `ui/os/app/vintage.js` for the commands. Test: `tests/s88voicefx.cpp`.

## 68. CHIP 12, LED 12 and the LED filter

CHIP 12 and LED 12 are filter types, for a voice or Filterlab ([section 50](voices.md#50-the-filter-library)).

| filter | what it does |
|---|---|
| CHIP 12 | a home computer sound chip's filter. The cutoff moves in 11-bit steps of 5.86 Hz from 30 Hz, the resonance in 16 steps, and SHAPE chooses the mode |
| LED 12 | a fixed low-pass at 3.3 kHz, with a gentler one at 4.4 kHz after it |

The LED filter is the same low-pass on the whole output: two poles at 3.3 kHz, last in the master. `song.machine.led` turns it on; the command is `machine.led`.

Code: `src/stellate88/FilterLib.cpp`, `Led.h`. Tests: `tests/s88filters.cpp`, `tests/s88voicefx.cpp`.

## 69. Delay compensation

An insert may take several samples to produce its output. Plugin delay compensation (PDC) holds the other paths back by the appropriate amount so all tracks stay aligned.

The engine enables PDC by default. Use `mix.pdc` to switch it off when you want to hear the raw delay on each track. This setting belongs to the engine and stays out of the song file.

### 69.1 What reports latency

| insert | its latency |
|---|---|
| PITCH FIX | the delay for its voice range and live setting |
| ADVANCE NOTICE | the lead time of its shadows |
| labs | the delay reported by the selected processing path |
| USER | the length of its spectral frame, if it has one, and any delay the program declares |
| every other insert | 0 |

The delay in an echo, a Modlab doubler or a HARMONIZER is part of the sound, so it is not compensated.

For a USER insert, set `late` to a delay in milliseconds or `{k, lo, hi}` for a knob-controlled range. Turning the knob updates the compensation. When automation moves it, the engine plans from the knob’s set position.

[insertLatency](../../src/stellate88/Insert.cpp) includes any spectral frame delay. [MicroProg.h](../../src/stellate88/MicroProg.h) defines how to calculate the declared portion.

```include
cpp-stellate88-microprog#s88mclatesamples
```

### 69.2 The paths

| path | what it waits for |
|---|---|
| a pad of a kit | the kit's latest pad |
| a track in a bus | the bus's latest track |
| an AUX OUT of a rack, into a bus | the bus's latest track |
| a track or bus to the master | the latest path of all |
| the sends of a bus's tracks | the bus's own inserts |
| a KEY | the inserts before the one that hears it |
| the looper's loops | the output |

A path is delayed before its fader, so its sends wait with it. The longest delay is 16383 samples, 341 ms at 48 kHz. A change of delay crossfades over 256 samples. A song with no late insert has no delay lines at all.

The plugin reports the total, with the limiter's look-ahead, to its host.

Code: `src/stellate88/Pdc.h`, and `Engine::pdcPlan` in `Process.cpp`.

### 69.3 Ramped knobs

Built-in inserts glide their settings across each block. A USER program takes a moving knob in steps, by default at the end of each 64 samples. In SPL, `automation 32` or `automation 16` makes the steps finer and raises the program's cost. `automation step` takes the value at once, at the start of a block.

### 69.4 Latency on the screen

The engine reports each strip's latency and the total in its status.

### 69.5 The rest of the machine

These also wait for the sound, by the output's delay:

| what | how |
|---|---|
| the click and a count-in | played that much later |
| MIDI out | every event sent that much later |
| an AUDIO take | placed that much earlier in the song |
| the looper | records against what you heard |
| the meters | read back from a short history |
| the song position and playheads | show what is heard, `M.heardSteps()` |
| the video | runs behind by the same amount, `M.lateSteps` |

Tests: `tests/s88pdc.cpp`, and the `mix: PDC` tests in `tests/commands/tests.js`.

## 71. The effects library

### 71.1 GRANULAR

GRANULAR records the track into 4 seconds of memory and plays it back as short grains. Its MIX is 50 by default.

| setting | default | range |
|---|---|---|
| POSITION | 30 | how far back the grains start, 0 to 3 s |
| SIZE | 55 | 10 to 600 ms |
| DENSITY | 65 | 1 to 200 grains a second |
| PITCH | 50 | 24 semitones either way |
| SPREAD | 30 | how far the grains scatter |
| FEEDBACK | 0 | to 95% |
| FREEZE | OFF | ON stops recording, so the grains play what is held |

Up to 28 grains sound at once. A song that stores four settings gets the defaults for the rest.

Code: `src/stellate88/GrainFx.cpp`. Test: `tests/s88particles.cpp`.

### 71.2 Guitar amplifiers

Start with **Electric guitar, model** to hear the pickup directly. Try these two chains to hear how the inserts shape the same patch.

| Chain | Signal path |
| --- | --- |
| Small combo chain | Edge amp into Short spring for a clean sound with reverb |
| Big cabinet chain | Crunch amp for an overdriven sound through four 12-inch speakers |

The [SPL presets](../../ui/spl/presets/chains/chains.spl) include a phrase for each chain. For a direct comparison, keep the notes and tempo fixed and switch only the inserts.
