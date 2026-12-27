# Effects and the mix

This page covers what happens to a track after its voices: the inserts, the strip, the buses and the master. The engine's mix is `Engine::mix` in `src/stellate88/Process.cpp`. The chip that runs the effects is called the effects processor, and the desk with its master section is the MXA-88.

To write an effect of your own, open [Write an effect](../../ui/docs/effects.md).

## 3. The effects processor: the shared effects

An effect that several tracks share is an insert on a [bus](#buses), with its MIX at 100. Every track, drum pad and bus has a send level to each bus.

| field | range | default | what it does |
|---|---|---|---|
| `type` | the list below | OFF | which effect |
| `p` | four values, 0 to 100 | 50 | the effect's settings |
| `gain` | -40 to 40 dB | 0 | more or less of what it adds |
| `sync` | -1 (as the effect does by itself), 0 or 1 | 1 for the echoes, else 0 | take the time or rate from the tempo |
| `div` | a place in the list | 1/8 for the echoes, 1/4 for the others | the synced time |

The echoes sync to 1/16, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2 or 1 BAR. ENSEMBLE, FLANGER and PHASER sync their rate to 4 BARS, 2 BARS, 1 BAR, 1/2, 1/4, 1/8, 1/16 or 1/32. The other types have no sync.

| type | P1 | P2 | P3 | P4 | range |
|---|---|---|---|---|---|
| HALL | SIZE | PRE-DELAY | DAMPING | WIDTH | decay 0.54 to 3.2 s, pre-delay 0 to 200 ms |
| PLATE | DECAY | DAMPING | PRE-DELAY | WIDTH | decay 0.32 to 2.1 s, pre-delay 0 to 100 ms |
| ROOM | SIZE | DAMPING | EARLY | WIDTH | decay 0.08 to 0.59 s |
| GATED | GATE TIME | DENSITY | DAMPING | WIDTH | gate 0.12 to 0.62 s |
| SHIMMER | SIZE | SHIMMER | DAMPING | WIDTH | decay as HALL, pre-delay fixed at 20 ms |
| REVERSE | TIME | DENSITY | DAMPING | WIDTH | 0.15 to 1 s |
| ECHO | TIME | FEEDBACK | TONE | WOW | 60 to 960 ms free, feedback to 85%, tone 1.5 to 15.5 kHz |
| PING-PONG | TIME | FEEDBACK | TONE | SPREAD | as ECHO |
| TAPE ECHO | TIME | FEEDBACK | TONE | WOW | feedback to 95%, tone 1.2 to 8.2 kHz |
| ENSEMBLE | RATE | DEPTH | WIDTH | TONE | tone 2 to 18 kHz; rate by revision ([3.1](#31-the-chain-width-and-the-effects-processors-revisions)) |
| FLANGER | RATE | DEPTH | FEEDBACK | MANUAL | rate 0.05 to 3.05 Hz, depth 0.5 to 3.5 ms, manual 1 to 7 ms, feedback to 90% |
| PHASER | RATE | DEPTH | FEEDBACK | STAGES | rate 0.05 to 4.05 Hz, 2 to 10 stages, feedback to 70% |
| CRUSHER | BITS | RATE | DRIVE | TONE | 12 to 2 bits, each sample held up to 25 samples, drive 1 to 11 times, tone 1.2 to 17.2 kHz |
| DRIVE | GAIN | TONE | BITE | LEVEL | gain 1 to 11 times, tone 1.5 to 16.5 kHz, level to 1.4 |
| SPRING, HARMONIZER, ROTARY, SPACE, RESONATOR | | | | | the insert's settings ([section 37](#37-the-inserts)) |

The reverbs share one design: a pre-delay, four diffusers a side, then eight modulated delay lines mixed through a matrix. Each line has its own decay for the lows and the highs. WIDTH runs from half width to full; REVERSE's runs from 40%.

A slot goes to sleep when its input and output have stayed under -140 dBFS for half a second, plus the time an echo or REVERSE can hold a sound before it is heard. An echo of a whole bar is therefore never lost. Its memory is cleared, so an old tail never comes back.

A bus made from a preset of `ui/presets/fx.json` holds the effect, and has the preset's level. Whole chains, with a sound, inserts and sends, are in `ui/presets/chains.json`. `bus.add type="HALL"` makes a bus with an effect; the `insert.` commands with `g` set it, `insert.sync` and `insert.div` among them.

Code: `Fx.cpp`, `Reverb.cpp` and `FxPack.cpp` in `src/stellate88`; the names and settings are `M.FX_TYPES` and `M.FX_PARAMS` in `ui/model.js`. Tests: `tests/s88fxchain.cpp`, `tests/s88fxcost.mjs`, `tests/s88fxpack.cpp`.

### 3.1 The chain, WIDTH and the effects processor's revisions

**The chain.** A bus sends into another as a track does, so an echo can go into a hall. The buses run in the order that this asks for, each after all that plays into it or sends to it (`Song::orderBuses`), whatever their places in the song.

```spl
use "songs"
song.init
bus.add type="PING-PONG"
bus.add type="HALL"
setup(2, 0, "KEYS", 66, [40, 12])
bus.sendPre g=0 k=1
bus.send g=0 k=1 value=35
```

The PING-PONG goes into the HALL, and its own fader does not change how much.

The first four settings of a bus's first effect are modulation destinations: FX A P1 to FX A P4 for the first bus, FX B for the second, and so on. When several tracks move the same one, their moves add up.

**WIDTH.** `track.width` runs from 0 to 200, 100 by default. Under 100 it shrinks the difference between left and right, to mono at 0. Over 100 it raises that difference above 150 Hz, up to twice. The mono sum stays the same at every setting. The command is `track.width` and the destination is TRACK WIDTH.

SHIMMER has a pitch shifter for each side and a soft, dark tail. ENSEMBLE has four lines a side with two rates, 0.25 to 3 Hz and 5 to 8.5 Hz.

Tests: `tests/s88fxchain.cpp`, and `MIX: the effects chain` in `tests/commands/tests.js`.

## 14. The strip's EQ and the PERFORM view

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

### 14.3 The PERFORM commands

`perform.smooth` sets how quickly a control reaches its new value. The Studio’s FINAL MIX row has the automation buttons.

Code: `ui/os/app/arrange.js`, `ui/os/app/perform.js`. Tests are in `tests/commands/tests.js`.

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

**The dynamics.** A COMPRESSOR already on a track gets its threshold, ratio, attack and release from the part's level, role and note spacing. With its MIX under 70 it is set as parallel compression. A TRANSIENT gets its attack, sustain and speed from the role, the genre and the tempo. A bass, voice or lead whose velocities spread more than 45 gets a COMPRESSOR if it has none and a slot is free. No other insert is added or changed.

Code: `src/stellate88/SmartEq.cpp`. Test: `tests/s88smarteq.cpp`.

## 17. Dynamics: the compressor and transient inserts

Both are ordinary inserts. Their settings are 0 to 100.

| insert | setting | default | range |
|---|---|---|---|
| COMPRESSOR | THRESHOLD | 60 | -60 to 0 dB |
| | RATIO | 20 | 1:1 to 20:1 |
| | ATTACK | 50 | 0.1 to 100 ms |
| | RELEASE | 50 | 10 to 1000 ms |
| TRANSIENT | ATTACK | 70 | 50 is no change, under softens, over sharpens |
| | SUSTAIN | 50 | the same, for the tail |
| | SPEED | 50 | half to twice as fast |
| | OUTPUT | 50 | -12 to +12 dB |

The COMPRESSOR has a 6 dB soft knee and turns both channels down together. It makes up its gain for a signal at -12.6 dBFS, except when it is keyed by another track or a pad, where it only ducks. MIX under 100 blends the dry signal back in.

TRANSIENT compares fast and slow followers, so it needs no threshold. It moves the level 18 dB at most.

The strip shows how far the track's dynamics are turning it down. The KEY is in [section 35](#35-the-mixer-strips-buses-and-sends). Code: `dyn` in `src/stellate88/Insert.h`, `Insert.cpp`. Test: `tests/s88dynamics.cpp`.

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
track.select t=2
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

### 20.3 ROOM

Retired. Older songs may carry `mix.arbiter` and `track.arbiter`; the loader ignores them. To make a bass duck under a kick, key a COMPRESSOR ([section 35](#35-the-mixer-strips-buses-and-sends)).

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
| 7 | trim: the patch's own gain, -24 to +24 dB, and loudness compensation | `patch.gain`, `mix.comp` |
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
| `p` | 0 to 100, or a place in a list | its settings: four for most, seven for GRANULAR, sixteen for USER |
| `mix` | 0 to 100 | dry to wet |
| `mode` | by type | FILTER, MULTIMODE, CONVOLVER, FIR ECHO and BBD have modes; the DAW page adds BBD from its Echo list as ECHO |
| `on` | 0 or 1 | 0 bypasses it |
| `gain` | -24 to +24 dB | a library preset's trim |
| `key`, `keyPad`, `keyHp` | below | the KEY |
| `steps` | 16 bits | TRANCE GATE's steps |
| `prog` | a design in the song | USER's program |
| `ir` | a sample's name | CONVOLVER's own response |
| `fir` | eight values, -128 to 127 | FIR ECHO's OWN taps |

Settings glide across a block, and a change of type fades in from dry. An insert that needs memory plays dry until the memory is ready. A song with a single `insert` field loads it as the first insert.

The inserts of the buses and of the tracks share the effects processor's budget, described in [section 22.8](song.md#228-the-effects-budget). An insert that does not fit is bypassed.

The commands are `insert.add`, `insert.remove`, `insert.copy`, `insert.move`, `insert.bypass`, `insert.type`, `insert.mode`, `insert.param` and `insert.mix`. They take `t` for a track, `g` for a bus (-1 the master), `t` and `pad` for a pad, or `loss` for a loop. Copying and moving work on tracks alone. Slots count from 0.

```spl
use "songs"
song.init
setup(2, 0, "KEYS", 66, [0, 0, 12])
insert.add t=2 type="COMPRESSOR"
insert.param t=2 slot=0 k=0 value=45
insert.mix t=2 slot=0 value=60
insert.add t=2 type="ECHO"
```

### The KEY

A COMPRESSOR or a NOISE GATE listens to itself, to another track, or to one pad of a kit. The key is the other track's voices before its inserts, EQ and fader, so a muted track still keys. `keyHp` cuts the lows from the key alone: 0 is off, 1 to 127 run from 20 to 500 Hz.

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
track.out t=1 value=1
insert.add g=0 type="COMPRESSOR"
insert.key g=0 slot=0 value=1
insert.keyHp g=0 slot=0 value=20
```

The bass goes through a bus whose COMPRESSOR ducks when the drums play. Removing a bus sends its tracks to the master and closes what was sent to it, `bus.move` puts it in another place, and all that names a bus (outputs, sends, automation, MIDI controllers, the tape Table) follows.

The commands start with `bus.`: `add`, `remove`, `move`, `rename`, `color`, `level`, `pan`, `mute`, `solo`, `out`, `send`, `sendPre`, `eq`, `eqOn`, `vca`, `fbLoop`, `studio` and `drums`.

**Older songs.** To version 4 a song had up to four groups (`song.groups`) and three to eight send effects (`song.fx`, `fxOrder`, each with a RETURN and a FEED into the next). Both become buses when such a song is opened: the groups first, then each send effect that is on, whose FEED is a pre-fader send to the next. `ui/os/doc/sends-to-buses.js` does it for the page and `src/stellate88/Song5.cpp` for the engine; `tests/buses.test.mjs` holds them to the same answer.

A rack on a track has up to four more outputs, AUX OUT, and `auxOut` on the track says where each goes: 0 the rack's main output, 1 to 16 a bus. An output that goes to a bus has the track's high-pass, converter, preset gain, mute and solo, and none of its inserts, EQ, fader, pan or sends. `track.auxOut t=1 k=0 value=1` sends the first output of track 1 to the first bus, and a value one past the last bus makes a bus. A bus's solo keeps what goes into it. [The cabinets](../RACKS.md#other-outputs) has the rest.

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
| GAIN trim | `gain` | -24 to +24 dB | 0 |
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

The tables give each setting with its default. A setting runs 0 to 100 unless the last column says otherwise. MIX is 100 by default unless the name gives another figure. The list in code is `M.INSERT_TYPES` in `ui/model.js`; presets are in `ui/presets/inserts.json`. COMPRESSOR and TRANSIENT are in [section 17](#17-dynamics-the-compressor-and-transient-inserts), BBD in 66, and the library in 71.

### Gates, filters and drive

| insert | settings | ranges |
|---|---|---|
| TRANCE GATE | RATE 1/16, DEPTH 100, SMOOTH 20, SWING 0 | rate 1/16, 1/8, 1/32; 16 steps on or off |
| CHOPPER | SLICE 1/16, CHANCE 40, REVERSE 25, PITCH DOWN 15 | slice 1/32, 1/16, 1/8, 1/4 |
| FILTER | CUTOFF 55, RESONANCE 50, SWEEP 40, RATE 1 BAR | modes LOW, BAND, HIGH; 40 Hz to 15.5 kHz; sweep to 4 octaves; rate 4 BARS to 1/32 |
| MULTIMODE | CUTOFF 60, RESONANCE 30, SHAPE 50, DRIVE 0 | any filter of [section 50](voices.md#50-the-filter-library) as its mode; 20 Hz to 20 kHz; drive to 8 times |
| DRIVE | DRIVE 40, TONE 60, BITE 20, LEVEL 60 | drive 1 to 25 times, tone 0.8 to 16.8 kHz |
| CRUSHER | BITS 50, RATE 30, DRIVE 20, TONE 70 | each sample held 1 to 32 samples, drive 1 to 7 times, tone 1 to 18 kHz |
| FUZZ | SUSTAIN 70, TONE 50, MIDS 30, LEVEL 60 | two clipping stages, each 2 to 60 times |
| AUTOPAN | RATE 1/4, DEPTH 70, SHAPE 0, PHASE 0 | rate 4 BARS to 1/32; shape from sine to square |
| DOUBLER | TIME 40, DEPTH 50, SPREAD 80, TONE 60 | second take 10 to 45 ms late, up to about 15 cents out |
| NOISE GATE | THRESHOLD 50, RANGE 100, ATTACK 30, RELEASE 45 | threshold -80 to 0 dB, range 0 to 80 dB, attack 0.05 to 50 ms, release 5 to 2000 ms; keyable |

### The effects pack

| insert | settings | ranges |
|---|---|---|
| HARMONIZER | INTERVAL +7 5TH, MODE SHIFT, DETUNE 0, SPREAD 30 | -12 to +12 semitones; SHIFT, HARMONY, DETUNE; detune to 30 cents |
| VOCODER | RELEASE 30, SIBILANCE 40, UNVOICED 40, FORMANT 50 | 16 bands, 120 Hz to 7.2 kHz; release 8 to 250 ms; formant an octave either way; needs a KEY |
| SPRING, mix 35 | TANKS 2, LENGTH 50, DRIP 60, BOING 30 | 1 to 3 tanks, 25 to 70 ms long |
| ROTARY | SPEED SLOW, DRIVE 20, SPREAD 60, BALANCE 50 | BRAKE, SLOW, FAST; the horn turns at 0.83 or 6.75 Hz |
| WAH | MODE ENV UP, POSITION 20, RANGE 70, Q 50 | PEDAL, ENV UP, ENV DOWN; 250 Hz to 3 kHz |
| TREMOLO | MODE TREMOLO, RATE 45, DEPTH 50, SYNC FREE | TREMOLO, HARMONIC, VIBRATO; 0.5 to 12 Hz, or 4 BARS to 1/32 |
| EXCITER | FREQ 40, DRIVE 40, AMOUNT 40, COLOUR 30 | from 1 to 10 kHz up; drive 3 to 30 times |
| FORMANT | VOWEL 50, RESONANCE 50, SIZE 50, MOVE 0 | EE, EH, AH, AW, OO; size half an octave either way |
| DE-ESSER | FREQ 40, THRESHOLD 45, RANGE 50, LISTEN OFF | 4 to 10 kHz, -50 to 0 dB, up to 24 dB down |
| RING MOD | MODE FIXED, FREQ 40, DRIFT 0, SHAPE 0 | FIXED, NOTE, KEY; 30 Hz to 3 kHz, or 24 semitones either way |
| SPACE | MODE 2, WIDTH 100, TONE 60 | modes 1 to 4; tone 3 to 12 kHz; the mono sum is untouched |
| TAPE | DRIVE 40, WOW 20, HISS 0, STOP PLAY | hiss -78 to -42 dB; STOP slows the tape over a beat |
| RESONATOR, mix 40 | MODE KEY, NOTE C, FEEDBACK 70, DAMPING 40 | KEY, NOTE, CHORD; feedback 50 to 99% |
| LO-FI | MODE PHONE, DRIVE 30, NOISE 10, TONE 50 | PHONE 300 to 3400 Hz, RADIO 220 to 4800, MEGAPHONE 480 to 3000 |
| VINYL | [section 39](#39-vinyl) | |

A song that names DIMENSION gets SPACE.

### The shared effects as inserts

Twelve of the types of [section 3](#3-the-effects-processor-the-shared-effects) as they start on a track. On a bus their MIX is 100. An echo's TIME is a synced division, 1/4 by default, until `insert.sync` lets it go free.

| insert | mix | settings |
|---|---|---|
| HALL | 30 | 60, 20, 50, 80 |
| PLATE | 30 | 50, 40, 20, 80 |
| ROOM | 30 | 40, 50, 40, 70 |
| GATED | 30 | 40, 60, 40, 80 |
| SHIMMER | 30 | 70, 50, 40, 90 |
| REVERSE | 30 | 40, 60, 40, 80 |
| ECHO | 30 | 1/4, 35, 60, 10 |
| PING-PONG | 30 | 1/4, 35, 60, 80 |
| TAPE ECHO | 30 | 1/4, 40, 40, 40 |
| ENSEMBLE | 50 | 30, 50, 80, 60 |
| FLANGER | 50 | 30, 50, 40, 50 |
| PHASER | 50 | 30, 50, 40, 50 |

### Programs, rooms and taps

| insert | settings | ranges | more |
|---|---|---|---|
| USER | P1 to P16, 50 each | the program's own | [section 49](microcode.md#49-the-effects-processors-microcode) |
| CONVOLVER, mix 30 | PRE-DELAY 0, DECAY 100, LOW CUT 0, HIGH CUT 100 | HOLLOW ROOM, SHEET, COIL, BOX 1X12, BOX 4X12, or a sample up to 8 s; pre-delay to 250 ms; cuts 20 Hz to 1 kHz and 1 to 20 kHz | [section 49.6](microcode.md#496-spectra-and-convolution) |
| FIR ECHO | DELAY 96 MS, FEEDBACK 50, LEVEL 60, INVERT OFF | CLEAR, DARK, WARM, THIN, HOLLOW, OWN; 16 to 240 ms in steps of 16 | [section 62](voices.md#62-the-vintage-sample-path) |

Many of these effects also exist as SPL programs you can open and change, in `ui/spl/effects`. [Tremolo](../../ui/spl/effects/modulation/tremolo.spl) is a short one to read. Each insert's settings as a cube are in `M.FX_CUBE` ([Cubes](../CUBE.md)), and its picture is described in [effect pictures](../PICTURES.md).

Code: `src/stellate88/Insert.cpp`, `FxPack.cpp`. Tests: `tests/s88fxpack.cpp`, `tests/insert-levels.test.mjs`, and `MIX: the effects pack` in `tests/commands/tests.js`.

### 37.1 The novelty effects

| insert | settings | what it does |
|---|---|---|
| PING-PONG II, mix 50 | BALL BOUNCE, TIME 1/8 DOT, DECAY 60, SPREAD 80 | echoes that behave like a ball. BOUNCE closes up, each gap 0.8 of the last; CLICK and TABLE TENNIS are the others |
| MAIL ECHO, mix 50 | TIME 1/8, FEEDBACK 60, LOST 80, TONE 60 | six repeats in time that come back in the wrong order |
| WIDER | WIDTH 70, TIME 40, MONO OFF, TONE 30 | spreads a sound by 1 to 30 ms; MONO lets you hear what is left in mono |
| SPONSOR DUCK | EVERY 4 BARS, DEPTH 60, LENGTH 1/2, FADE 30 | dips the track up to 30 dB every 1, 2, 4 or 8 bars, while the song plays |
| LAUGH TRACK | ON 4 BARS, CROWD 50, CHANCE 60, LEVEL 50 | a crowd of 1 to 16 laughs on every bar, every 4 bars or at drops |
| VHS | TRACKING 40, TICKS 30, DROPOUTS 20, TONE 40 | a worn video tape's sound; ticks 29.97 times a second, tone 5 to 14 kHz |
| AUTO-TALENT | KEY C, SCALE MAJOR, RETUNE 5, AMOUNT 100 | follows the track's newest played note and pulls it to its own scale |
| PITCH FIX | KEY SONG, SCALE SONG, FOLLOW OFF, SPEED 20, AMOUNT 85, EASE 30, FORMANT 50, SINGING NOW OFF | listens to one voice and tunes it to the song or another track's notes, 55 ms late. SINGING NOW is for singing through it, 6, 10 or 14 ms late for a high, middle or low voice |
| SHOEBOX, mix 60 | SIZE 60, SWELL 30, RISE 60, DAMPING 40 | a small room that swells over 0.2 to 3 s and rises up to 12 dB |

The demo songs [Channel 88](../../ui/spl/songs/channel-88.spl) and [Karaoke mall](../../ui/spl/songs/karaoke-mall.spl) use them. Code: `src/stellate88/Doomed.cpp`. Test: `tests/s88doomed.cpp`.

## 39. VINYL

VINYL is an insert that plays the track from a record.

| setting | default | what it does |
|---|---|---|
| SPEED | 33 | 33, 45 or 78 |
| WEAR | 30 | dulls the top and raises the hiss, ticks, pops and rumble |
| WARP | 20 | a slow pitch wobble, up to 0.8% |
| STOP | PLAY | STOP slows the record to a halt over two beats; PLAY spins it back up in 0.4 s |

At 33 and 45 the top falls from 20 to 7 kHz with wear, and the bass under 150 Hz is mono. At 78 the record is mono, runs from 90 Hz to 6 kHz and has 10 dB more surface noise. Hiss runs from -74 to -52 dB. Past half wear, a scratch comes round once a turn. The wobble follows the turntable: 0.56, 0.75 or 1.3 Hz.

Code: `PackInsert::vinyl` in `src/stellate88/FxPack.cpp`. The SPL version is [vinyl.spl](../../ui/spl/effects/vinyl.spl). Test: `tests/s88fxpack.cpp`.

## 66. BBD

BBD is an insert that models a bucket-brigade delay chip. Its MIX is 50 by default.

| mode | stages | delay | rate at 50 |
|---|---|---|---|
| CHORUS I | 256 | 1.5 to 8 ms | 0.5 Hz |
| CHORUS II | 256 | 1.5 to 8 ms | 0.83 Hz |
| I+II | 256 | 1.5 to 8 ms | 8 Hz |
| ECHO | 4096 | 30 to 700 ms | 0.6 Hz |
| FLANGE | 1024 | 0.3 to 10 ms | 0.25 Hz |

| setting | default | range |
|---|---|---|
| TIME | 50 | the mode's delay |
| DEPTH | 50 | how far the delay sways |
| RATE | 50 | the mode's rate, 8 times slower to 8 times faster |
| REGEN | 30 | feedback, to 40% in the choruses, 95% in ECHO, 90% in FLANGE |

As in the chip, a longer delay means a slower clock, so the sound gets darker as TIME goes up. A compressor before the delay and an expander after it hold the hiss down. A chorus is two chips, one a side, swept against each other. Both are added, so it is wide in stereo and still a chorus in mono.

Code: `src/stellate88/Bbd.h`, `Bbd.cpp`. Test: `tests/s88voicefx.cpp`.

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
track.select t=2
place.render value="PHONES"
place.value key="az" value=-60
place.value key="dist" value=4
```

TRACK AZIMUTH, TRACK ELEVATION and TRACK DISTANCE are destinations for lanes and modulation. `place.orbit` writes lanes that take the track round the head, `place.path` turns a gesture into lanes, and `place.still` removes them. `place.reset` clears the place.

Code: `src/stellate88/Spatial.h`, `Spatial.cpp`, and `ui/os/app/vintage.js` for the commands. Test: `tests/s88voicefx.cpp`.

## 68. CHIP 12, LED 12 and the LED filter

CHIP 12 and LED 12 are filter types, for a voice or a MULTIMODE insert ([section 50](voices.md#50-the-filter-library)).

| filter | what it does |
|---|---|
| CHIP 12 | a home computer sound chip's filter. The cutoff moves in 11-bit steps of 5.86 Hz from 30 Hz, the resonance in 16 steps, and SHAPE chooses the mode |
| LED 12 | a fixed low-pass at 3.3 kHz, with a gentler one at 4.4 kHz after it |

The LED filter is the same low-pass on the whole output: two poles at 3.3 kHz, last in the master. `song.machine.led` turns it on; the command is `machine.led`.

Code: `src/stellate88/FilterLib.cpp`, `Led.h`. Tests: `tests/s88filters.cpp`, `tests/s88voicefx.cpp`.

## 69. Delay compensation

Some inserts give their output a little late. The engine delays everything else to match, so tracks stay together. This is PDC, plugin delay compensation.

PDC belongs to the engine, not the song. `mix.pdc` turns it off and on, and it is on by default. With it off, each track is as late as its own inserts.

### 69.1 What reports latency

| insert | its latency |
|---|---|
| LIMITER | its LOOK, 0.5 to 5 ms, and 15 samples |
| DRIVE, EXCITER, MULTIMODE with a DRIVE | 4 samples (2 over 50 kHz): the filters of its oversampling |
| FUZZ | 7 samples (4 over 50 kHz): two of them |
| USER | the length of its spectral frame, if it has one, and any delay the program declares |
| every other insert | 0 |

The delay in an echo, a DOUBLER or a HARMONIZER is part of the sound, so it is not compensated.

A program declares a delay with `late`: a number of milliseconds, or `{k, lo, hi}` for a delay that follows a knob. Either must stay within 0 to 50 ms. `samples` adds 0 to 256 samples. Turning such a knob moves the compensation with it; automation does not, and plans from where the knob is set.

Code: `insertLatency` in `src/stellate88/Insert.cpp`, `lateSamples` in `MicroProg.h`.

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

These are more inserts, with the same fields as those in [section 37](#37-the-inserts).

| insert | settings | ranges |
|---|---|---|
| HALL 16, mix 30 | SIZE 70, TIME 50, LOW 45, HIGH 55 | a 16-line reverb; 0.3 to 30 s, with the lows a quarter to 4 times as long |
| TANK, mix 30 | DECAY 55, DAMPING 40, SIZE 50, PRE-DELAY 10 | a plate-style reverb; pre-delay to 150 ms |
| CLOUD, mix 35 | TIME 1/4, FEEDBACK 50, DIFFUSE 60, MOD 30 | a synced echo that blurs into a reverb; 2 s at most |
| MULTIBAND | THRESHOLD 60, RATIO 40, SPEED 50, SPLIT 50 | three-band compressor; -50 to 0 dB, 1:1 to 20:1, lower split 60 to 480 Hz, upper split 14 times that |
| LIMITER | INPUT 25, CEILING 96, RELEASE 40, LOOK 50 | up to 24 dB in, ceiling -24 to 0 dB, release 10 to 1000 ms, look-ahead 0.5 to 5 ms |
| FREQ SHIFT | SHIFT 60, FEEDBACK 0, SPREAD 0, CARRIER HZ | up to 2047 Hz either way, 50 is none; CARRIER can follow the note |
| DIODE CLIP | DRIVE 50, TONE 60, ASYM 0, LEVEL 67 | drive to 36 dB, tone 0.8 to 12 kHz, level -12 to +6 dB |
| GRANULAR | 71.1 | |
| AMP | 71.2 | |

Four filter types belong to the library too: BUTTER, RIPPLE, ELLIPTIC and SCREAM 12. They are described with the others in [section 50](voices.md#50-the-filter-library).

Three drives are SPL programs: [Magnetic tape](../../ui/spl/effects/drive/magnetic-tape.spl), [Thick bass](../../ui/spl/effects/drive/thick-bass.spl) and [One cell](../../ui/spl/effects/drive/one-cell.spl). Two are patches of nodes: [Isolator](../../ui/spl/effects/filter/patch-isolator.spl) and [FDN 4](../../ui/spl/effects/space/patch-fdn-4.spl).

Code: `src/stellate88/FxLib.h`, `FxLib.cpp`. Tests: `tests/s88fxlib.cpp`, `tests/s88filters.cpp`, `tests/dsp-patches.test.mjs`.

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

### 71.2 AMP

A guitar amplifier and its cabinet, for the modelled ELECTRIC and BASS ([guitar](../GUITAR.md)), which sound as if plugged straight in. It is worked out from the circuit. No recording of an amplifier was used. What goes in is made mono.

| Setting | What it does |
|---|---|
| GAIN | the volume between the two preamp valves, -44 to 0 dB. A valve driven hard shifts its own bias, so it answers your playing |
| BASS, MIDDLE, TREBLE | a passive tone network: the three pull on each other, and with all at noon the middle is scooped |
| MASTER | the level into the power stage, -20 to +12 dB. Its supply sags by up to a third under load (20 ms down, 90 ms back) |
| CABINET | OFF, 1X12 (open back, resonance 88 Hz), 4X12 (closed, 104 Hz), 1X15 (52 Hz) |

A makeup gain keeps a strummed guitar near the level it came in at. The presets are AMP CLEAN, AMP EDGE, AMP CRUNCH, AMP LEAD and AMP BASS. The code is `src/stellate88/AmpFx.cpp`, and `tools/pluck/amplook.py` measures it.
