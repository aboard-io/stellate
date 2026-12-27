# Mixer commands

<!-- reference -->

The mixer joins the tracks into one sound. These commands set the master strip that the whole song goes through. The level, pan and sends of one track, and the buses, are [track commands](cmd-track.md).

The `mix` commands set the master strip. The settings that are only for listening, such as `mix.mono`, are not part of the song.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`mix.ab`](#mix-ab) | Changes between two mixes of the same song, A and B, so that you can compare them. |
| [`mix.abForget`](#mix-abforget) | Keeps the mix that you hear and forgets the other one. |
| [`mix.aging`](#mix-aging) | Plays a track through old gear, with inserts put in its empty places. |
| [`mix.bits`](#mix-bits) | Sets the number of bits in the output. |
| [`mix.bus`](#mix-bus) | Turns the bus compressor on or off. |
| [`mix.busAtk`](#mix-busatk) | Sets how soon the bus compressor presses. |
| [`mix.busHp`](#mix-bushp) | Sets a frequency that the bus compressor takes no notice of anything below, so a loud bass does not press the rest down. |
| [`mix.busMake`](#mix-busmake) | Sets the level added after the bus compressor. |
| [`mix.busMix`](#mix-busmix) | Sets how much of the compressed sound you hear. |
| [`mix.busRatio`](#mix-busratio) | Sets how hard the bus compressor presses. |
| [`mix.busRel`](#mix-busrel) | Sets how soon the bus compressor lets go. |
| [`mix.busThr`](#mix-busthr) | Sets the level the bus compressor starts to press at. |
| [`mix.ceiling`](#mix-ceiling) | Sets the highest level that the limiter lets through. |
| [`mix.comp`](#mix-comp) | Turns gain match for the glue compressor on or off. |
| [`mix.console`](#mix-console) | Mixes the song the way a kind of record is mixed: the level, place, tone and effects of each track, and the microphones. |
| [`mix.consoleAmount`](#mix-consoleamount) | Sets how far the song goes to its console: 0 as it was, 100 all the way. |
| [`mix.consoleOff`](#mix-consoleoff) | Takes the console off. |
| [`mix.dither`](#mix-dither) | Turns dither on or off. |
| [`mix.eq`](#mix-eq) | Sets one band of the EQ on the master strip. |
| [`mix.eqOn`](#mix-eqon) | Turns the EQ on the master strip on or off. |
| [`mix.era`](#mix-era) | Finishes the song the way records of a time were finished: its width, glue, tape, EQ and loudness. |
| [`mix.flat`](#mix-flat) | Puts every track back to a level of 80, in the centre, with no sends. |
| [`mix.forget`](#mix-forget) | Forgets everything learnt from your mixes. |
| [`mix.gain`](#mix-gain) | Sets the gain of the whole mix on the master strip. |
| [`mix.glue`](#mix-glue) | Sets how hard the compressor on the master strip works. |
| [`mix.learn`](#mix-learn) | Remembers what you changed after the console, for the next song. |
| [`mix.limiter`](#mix-limiter) | Turns the limiter on the master strip on or off. |
| [`mix.listen`](#mix-listen) | Lets you hear the song as it would sound somewhere else, such as on a phone or in a car. |
| [`mix.mono`](#mix-mono) | Plays the mix in mono, to check how it sounds on one speaker, or goes back to stereo. |
| [`mix.monoBass`](#mix-monobass) | Turns mono bass on or off. |
| [`mix.monoHz`](#mix-monohz) | Sets the frequency below which the mix is mono. |
| [`mix.path`](#mix-path) | Moves the selected track across the stage in each pass of its pattern. |
| [`mix.pdc`](#mix-pdc) | Turns delay compensation on or off. |
| [`mix.reset`](#mix-reset) | Puts every setting of the master back as it came: the EQ flat and the level 85. |
| [`mix.smart`](#mix-smart) | Sets the level, EQ and dynamics of every track from its notes and its job in the song. |
| [`mix.smartUndo`](#mix-smartundo) | Puts back the mix from before `mix.smart`. |
| [`mix.summing`](#mix-summing) | Turns the console summing on or off: the tracks are added together as an old desk adds them, with a little colour. |
| [`mix.summingDrive`](#mix-summingdrive) | Sets how hard the tracks drive the desk they are added together in. |
| [`mix.tape`](#mix-tape) | Sets how much tape saturation the master strip adds. |
| [`mix.voiceRoom`](#mix-voiceroom) | Makes room for a sung lead. |
| [`mix.wander`](#mix-wander) | Moves the selected track across the stage by a random path, once in each pass of its pattern. |
| [`mix.width`](#mix-width) | Sets how wide the whole mix is. |

## mix.ab

```text
mix.ab mix=WHOLE
```

Changes between two mixes of the same song, A and B, so that you can compare them. The first use copies the mix, so A and B start the same.

Table: Arguments of mix.ab

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mix` | whole number | Yes |  |  | The mix to hear: 0 is A and 1 is B. |

> **Note:** The mix that you leave is kept as you left it.

```spl alone
mix.ab mix=0
mix.ab mix=1
track.level track=1 value=100
mix.ab mix=0
```

```result
song.tracks[1].level: was 100, now 80
```

See also: [`mix.abForget`](cmd-mix.md#mix-abforget), [`mix.smart`](cmd-mix.md#mix-smart).

## mix.abForget

```text
mix.abForget
```

Keeps the mix that you hear and forgets the other one.

Needs: two mixes, from `mix.ab`.

```spl alone
mix.ab mix=0
mix.ab mix=1
mix.abForget
```

The song does not change.

See also: [`mix.ab`](cmd-mix.md#mix-ab).

## mix.aging

```text
mix.aging id=TEXT [track=WHOLE]
```

Plays a track through old gear, with inserts put in its empty places. Without a track, the first bus becomes a room or a tape echo.

Table: Arguments of mix.aging

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes | tape, film, disc, digital, machines, motion, room |  | The kind of gear: `"tape"`, `"film"`, `"disc"`, `"digital"`, `"machines"`, `"motion"` or `"room"`. With no track, `"room"` makes a room, and any other makes a tape echo. |
| `track` | whole number | No |  |  | The track. Without it, the first bus is changed. |

Needs: a track with a free insert, when `t` is given. Changes: the inserts of the track, or the first bus.

Errors: `mix.aging REFUSED` when `id` is not one of the seven, the track does not exist, or its inserts are all taken.

```spl alone
mix.aging id="tape" track=2
say song.tracks[2].inserts[0].type
```

```result
DRIVE
```

See also: [`insert.add`](cmd-insert.md#insert-add).

## mix.bits

```text
mix.bits value=NUMBER
```

Sets the number of bits in the output. Fewer bits give a rougher sound.

Table: Arguments of mix.bits

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 4 to 16 bits | 16 | The number of bits. 16 is clean. |

```spl alone
mix.bits value=12
```

```result
song.mix.bits: was 16, now 12
```

See also: [`mix.dither`](cmd-mix.md#mix-dither).

## mix.bus

```text
mix.bus
```

Turns the bus compressor on or off. It presses the whole mix together, the left and the right by the same amount, so nothing moves from its place.

```spl alone
mix.bus
mix.busThr value=-18
```

```result
song.mix.busThr: added -18
```

See also: [`mix.busThr`](cmd-mix.md#mix-busthr), [`mix.glue`](cmd-mix.md#mix-glue), [`mix.limiter`](cmd-mix.md#mix-limiter).

## mix.busAtk

```text
mix.busAtk value=NUMBER
```

Sets how soon the bus compressor presses. A slow attack lets the start of each hit through.

Table: Arguments of mix.busAtk

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0.1 to 30 | 10 | The time in milliseconds, from 0.1 to 30. |

```spl alone
mix.bus
mix.busAtk value=30
```

```result
song.mix.busAtk: added 30
```

See also: [`mix.bus`](cmd-mix.md#mix-bus).

## mix.busHp

```text
mix.busHp value=NUMBER
```

Sets a frequency that the bus compressor takes no notice of anything below, so a loud bass does not press the rest down.

Table: Arguments of mix.busHp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 300 | 60 | The frequency in hertz, up to 300. 0 is off. |

```spl alone
mix.bus
mix.busHp value=90
```

```result
song.mix.busHp: added 90
```

See also: [`mix.bus`](cmd-mix.md#mix-bus).

## mix.busMake

```text
mix.busMake value=NUMBER
```

Sets the level added after the bus compressor.

Table: Arguments of mix.busMake

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 15 | 0 | The level in decibels, from 0 to 15. |

```spl alone
mix.bus
mix.busMake value=3
```

```result
song.mix.busMake: added 3
```

See also: [`mix.bus`](cmd-mix.md#mix-bus).

## mix.busMix

```text
mix.busMix value=NUMBER
```

Sets how much of the compressed sound you hear. Below 100, some of the mix goes round the compressor.

Table: Arguments of mix.busMix

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 100 | The amount in percent. |

```spl alone
mix.bus
mix.busMix value=60
```

```result
song.mix.busMix: added 60
```

See also: [`mix.bus`](cmd-mix.md#mix-bus).

## mix.busRatio

```text
mix.busRatio value=NUMBER
```

Sets how hard the bus compressor presses. At 4, a sound 4 dB over the threshold comes out 1 dB over it.

Table: Arguments of mix.busRatio

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 1.5 to 10 | 4 | The ratio, from 1.5 to 10. |

```spl alone
mix.bus
mix.busRatio value=2
```

```result
song.mix.busRatio: added 2
```

See also: [`mix.bus`](cmd-mix.md#mix-bus).

## mix.busRel

```text
mix.busRel value=NUMBER
```

Sets how soon the bus compressor lets go.

Table: Arguments of mix.busRel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1200 | 0 | The time in milliseconds, up to 1200. 0 is automatic: it lets go of a short hit soon and of a long loud part slowly. |

```spl alone
mix.bus
mix.busRel value=100
```

```result
song.mix.busRel: added 100
```

See also: [`mix.bus`](cmd-mix.md#mix-bus).

## mix.busThr

```text
mix.busThr value=NUMBER
```

Sets the level the bus compressor starts to press at.

Table: Arguments of mix.busThr

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -40 to 0 | -12 | The level in decibels, from -40 to 0. |

```spl alone
mix.bus
mix.busThr value=-18
```

```result
song.mix.busThr: added -18
```

See also: [`mix.bus`](cmd-mix.md#mix-bus).

## mix.ceiling

```text
mix.ceiling value=NUMBER
```

Sets the highest level that the limiter lets through.

Table: Arguments of mix.ceiling

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -12 to 0 dB | -1 | The level. 0 is the loudest that the output can be. |

```spl alone
mix.ceiling value=-2
```

```result
song.mix.ceiling: was -1, now -2
```

See also: [`mix.limiter`](cmd-mix.md#mix-limiter), [`mix.gain`](cmd-mix.md#mix-gain).

## mix.comp

```text
mix.comp
```

Turns gain match for the glue compressor on or off. With it, the mix stays about as loud when the compressor works harder. It is on in a new song.

```spl alone
mix.comp
say song.mix.comp
```

```result
0
```

See also: [`mix.glue`](cmd-mix.md#mix-glue), [`mix.gain`](cmd-mix.md#mix-gain).

## mix.console

```text
mix.console value=TEXT
```

Mixes the song the way a kind of record is mixed: the level, place, tone and effects of each track, and the microphones. The mix comes from what is under the console, so it can be taken off again.

Table: Arguments of mix.console

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The name of the console, such as `"Dry layers"`, `"Close jazz"`, `"Dub desk"` or `"Concert hall"`. |

Changes: the levels, places, effects and microphones of the tracks, and the field `console` of the song.

Errors: `mix.console REFUSED` when no console has that name.

```spl alone
mix.console value="Dry layers"
say song.console
```

```result
{name: "Dry layers", amount: 100}
```

See also: [`mix.consoleAmount`](cmd-mix.md#mix-consoleamount), [`mix.consoleOff`](cmd-mix.md#mix-consoleoff), [`mix.era`](cmd-mix.md#mix-era).

## mix.consoleAmount

```text
mix.consoleAmount value=NUMBER
```

Sets how far the song goes to its console: 0 as it was, 100 all the way.

Table: Arguments of mix.consoleAmount

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 1 to 100 |  | How far, in percent. A value under 1 is 1. |

Needs: a console that is chosen. Changes: the song, as the console mixes it, and the field `console` of the song.

Errors: `mix.consoleAmount REFUSED` when no console is chosen.

```spl alone
mix.console value="Dry layers"
mix.consoleAmount value=50
say song.console
```

```result
{name: "Dry layers", amount: 50}
```

See also: [`mix.console`](cmd-mix.md#mix-console), [`mix.consoleOff`](cmd-mix.md#mix-consoleoff).

## mix.consoleOff

```text
mix.consoleOff
```

Takes the console off. What you changed since stays, and so do the microphones and the master you chose.

Needs: a console that is chosen. Changes: the song, as it was under the console.

Errors: `mix.consoleOff REFUSED` when the song has no console.

```spl alone
mix.console value="Dry layers"
mix.consoleOff
say song.console
```

```result
none
```

See also: [`mix.console`](cmd-mix.md#mix-console).

## mix.dither

```text
mix.dither
```

Turns dither on or off. Dither is a very quiet noise that hides the roughness of a low number of bits. It is on in a new song.

```spl alone
mix.dither
say song.mix.dither
```

```result
0
```

See also: [`mix.bits`](cmd-mix.md#mix-bits).

## mix.eq

```text
mix.eq band=TEXT value=NUMBER
```

Sets one band of the EQ on the master strip.

Table: Arguments of mix.eq

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `band` | string | Yes |  |  | The band: `"low"`, `"mid"`, `"mid2"` and `"high"` set how loud each part of the sound is. `"lowF"`, `"midF"`, `"mid2F"` and `"highF"` set their frequencies, and `"midQ"` and `"mid2Q"` how narrow the middle ones are. `"cut"` takes out the lowest sounds and `"top"` the highest. |
| `value` | number | Yes |  |  | The value, from 0 to 127. For a band's loudness, 64 makes no change. For `"cut"` and `"top"`, 0 is off. |

```spl alone
mix.eqOn
mix.eq band="high" value=72
mix.eq band="cut" value=20
```

```result
song.mix.eq.cut: added 20
```

See also: [`mix.eqOn`](cmd-mix.md#mix-eqon), [`track.eq`](cmd-track.md#track-eq).

## mix.eqOn

```text
mix.eqOn
```

Turns the EQ on the master strip on or off.

```spl alone
mix.eqOn
```

```result
song.mix.eq: added a map
```

See also: [`mix.eq`](cmd-mix.md#mix-eq), [`track.eqOn`](cmd-track.md#track-eqon).

## mix.era

```text
mix.era value=TEXT
```

Finishes the song the way records of a time were finished: its width, glue, tape, EQ and loudness.

Table: Arguments of mix.era

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The name of the master: `"Shellac, 1930s"`, `"Single, 1965"`, `"LP, 1975"`, `"CD, 1985"`, `"CD, 2007"`, `"Streaming"` or `"Cassette"`. `"OFF"` leaves it to the console. |

Changes: the master strip.

Errors: `mix.era REFUSED` when no master has that name.

```spl alone
mix.era value="CD, 1985"
```

```result
song.mix.monoHz: was 120, now 80
song.mix.width: was 100, now 110
song.mix.glue: was 0, now 10
song.mix.eq: added a map
and 2 more changes
```

See also: [`mix.console`](cmd-mix.md#mix-console), [`mix.reset`](cmd-mix.md#mix-reset).

## mix.flat

```text
mix.flat
```

Puts every track back to a level of 80, in the centre, with no sends.

```spl alone
track.level track=1 value=100
track.pan track=2 value=-30
mix.flat
```

```result
song.tracks[0].sends length: was 3, now 0
song.tracks[1].level: was 100, now 80
song.tracks[1].sends length: was 3, now 0
song.tracks[2].pan: was -30, now 0
and 6 more changes
```

See also: [`mix.smart`](cmd-mix.md#mix-smart), [`track.level`](cmd-track.md#track-level).

## mix.forget

```text
mix.forget
```

Forgets everything learnt from your mixes.

Needs: something learnt by `mix.learn`. Changes: what the machine keeps of your mixes, not the song.

Errors: `mix.forget REFUSED` when nothing has been learnt.

This command has no example here. What is learnt is kept in the storage of the machine, and a script on its own has none to forget.

See also: [`mix.learn`](cmd-mix.md#mix-learn).

## mix.gain

```text
mix.gain value=NUMBER
```

Sets the gain of the whole mix on the master strip.

Table: Arguments of mix.gain

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | -24 to 24 dB | 0 | The gain. 0 makes no change. |

```spl alone
mix.gain value=3
```

```result
song.mix.gain: was 0, now 3
```

See also: [`mix.ceiling`](cmd-mix.md#mix-ceiling), [`mix.limiter`](cmd-mix.md#mix-limiter).

## mix.glue

```text
mix.glue value=NUMBER
```

Sets how hard the compressor on the master strip works. It evens out the loud and quiet parts of the whole mix.

Table: Arguments of mix.glue

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 | The amount in percent. |

```spl alone
mix.glue value=45
```

```result
song.mix.glue: was 0, now 45
```

See also: [`mix.comp`](cmd-mix.md#mix-comp), [`mix.limiter`](cmd-mix.md#mix-limiter), [Mixing](../mixing.md).

## mix.learn

```text
mix.learn
```

Remembers what you changed after the console, for the next song. It stays on this machine.

Needs: a console that is chosen, and levels changed after it. Changes: what the machine keeps of your mixes, not the song.

Errors: `mix.learn REFUSED` until a console is chosen and some levels are changed.

This command has no example here. What is learnt is kept in the storage of the machine, and a script on its own has none.

See also: [`mix.forget`](cmd-mix.md#mix-forget), [`mix.console`](cmd-mix.md#mix-console).

## mix.limiter

```text
mix.limiter
```

Turns the limiter on the master strip on or off. The limiter stops peaks above the level that `mix.ceiling` sets. It is on in a new song.

```spl alone
mix.limiter
```

```result
song.mix.limiter: was 1, now 0
```

See also: [`mix.ceiling`](cmd-mix.md#mix-ceiling), [`mix.glue`](cmd-mix.md#mix-glue).

## mix.listen

```text
mix.listen value=TEXT
```

Lets you hear the song as it would sound somewhere else, such as on a phone or in a car. What you export is not changed.

Table: Arguments of mix.listen

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The name of the place: `"Phone"`, `"AM radio"`, `"Small speaker"`, `"Car"` or `"Club"`. `"OFF"` is your own speakers. |

Changes: what is heard, not the song.

Errors: `mix.listen REFUSED` when nothing to listen on has that name.

```spl alone
mix.listen value="Phone"
```

The song does not change.

See also: [`mix.mono`](cmd-mix.md#mix-mono), [`mix.era`](cmd-mix.md#mix-era).

## mix.mono

```text
mix.mono
```

Plays the mix in mono, to check how it sounds on one speaker, or goes back to stereo.

Changes: what you hear, not the song.

```spl alone
mix.mono
```

The song does not change.

See also: [`mix.monoBass`](cmd-mix.md#mix-monobass).

## mix.monoBass

```text
mix.monoBass
```

Turns mono bass on or off. With it, sounds below the frequency that `mix.monoHz` sets are the same in both speakers. It is on in a new song.

```spl alone
mix.monoBass
```

```result
song.mix.monoBass: was 1, now 0
```

See also: [`mix.monoHz`](cmd-mix.md#mix-monohz), [`mix.mono`](cmd-mix.md#mix-mono).

## mix.monoHz

```text
mix.monoHz value=NUMBER
```

Sets the frequency below which the mix is mono.

Table: Arguments of mix.monoHz

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 40 to 300 Hz | 120 | The frequency. It has an effect while mono bass is on. |

```spl alone
mix.monoHz value=100
```

```result
song.mix.monoHz: was 120, now 100
```

See also: [`mix.monoBass`](cmd-mix.md#mix-monobass).

## mix.path

```text
mix.path places=LIST
```

Moves the selected track across the stage in each pass of its pattern. The movement is 3 lanes, for pan, level and the first send.

Table: Arguments of mix.path

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `places` | list | Yes |  |  | A list of at least 2 places, `{x, y, z, t}`. The `x` goes from left to right, `y` is how near the track is, which sets its level, and `z` is the first send. Each is from 0 to 127. The `t` is the time in milliseconds. |

Errors: The pattern has 32 lanes, which is the most it holds.

```spl alone
track.select track=5
mix.path places=[{x: 10, y: 60, z: 20, t: 0}, {x: 64, y: 100, z: 60, t: 1000}, {x: 117, y: 60, z: 20, t: 2000}]
```

```result
song.tracks[5].patterns[0].lanes length: was 0, now 3
```

See also: [`mix.wander`](cmd-mix.md#mix-wander), [`place.path`](cmd-arrange.md#place-path).

## mix.pdc

```text
mix.pdc
```

Turns delay compensation on or off. With it, the other tracks wait for a track with a slow insert, so they all stay in time.

Changes: what you hear, not the song.

```spl alone
mix.pdc
```

The song does not change.

See also: [`insert.add`](cmd-insert.md#insert-add).

## mix.reset

```text
mix.reset
```

Puts every setting of the master back as it came: the EQ flat and the level 85.

Changes: the master strip.

```spl alone
mix.width value=150
mix.reset
say song.mix.width
```

```result
100
```

See also: [`mix.flat`](cmd-mix.md#mix-flat).

## mix.smart

```text
mix.smart [eq=TRUE] [inserts=TRUE]
```

Sets the level, EQ and dynamics of every track from its notes and its job in the song.

Table: Arguments of mix.smart

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `eq` | true or false | No |  |  | `true` sets only the EQ of each track from what it plays, and leaves the levels and the inserts. |
| `inserts` | true or false | No |  |  | `false` leaves the inserts as they are. Without it, SMART MIX may choose them. |

> **Note:** `mix.smartUndo` puts the old mix back.

```spl alone
mix.smart
```

```result
song.tracks[0].level: was 80, now 42
song.tracks[1].level: was 80, now 57
song.mix.gain: was 0, now 3.5
```

See also: [`mix.smartUndo`](cmd-mix.md#mix-smartundo), [`mix.ab`](cmd-mix.md#mix-ab), [Mixing](../mixing.md).

## mix.smartUndo

```text
mix.smartUndo
```

Puts back the mix from before `mix.smart`.

Needs: the window that `mix.smart` opens.

```spl alone
mix.smart
mix.smartUndo
```

```result
song.tracks[0].level: was 42, now 80
song.tracks[1].level: was 57, now 80
song.mix.gain: was 3.5, now 0
```

See also: [`mix.smart`](cmd-mix.md#mix-smart).

## mix.summing

```text
mix.summing
```

Turns the console summing on or off: the tracks are added together as an old desk adds them, with a little colour.

Changes: the field `mix.consoleOn`; used again, it turns it back.

```spl alone
mix.summing
say song.mix.consoleOn
```

```result
0
```

See also: [`mix.summingDrive`](cmd-mix.md#mix-summingdrive).

## mix.summingDrive

```text
mix.summingDrive value=NUMBER
```

Sets how hard the tracks drive the desk they are added together in.

Table: Arguments of mix.summingDrive

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 | The drive, in percent. |

Changes: the field `mix.consoleDrive`.

```spl alone
mix.summingDrive value=60
say song.mix.consoleDrive
```

```result
60
```

See also: [`mix.summing`](cmd-mix.md#mix-summing).

## mix.tape

```text
mix.tape value=NUMBER
```

Sets how much tape saturation the master strip adds.

Table: Arguments of mix.tape

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 | The amount in percent. |

```spl alone
mix.tape value=35
```

```result
song.mix.tape: was 0, now 35
```

See also: [`mix.glue`](cmd-mix.md#mix-glue), [`mix.gain`](cmd-mix.md#mix-gain).

## mix.voiceRoom

```text
mix.voiceRoom
```

Makes room for a sung lead. While the voice sings, each part with chords or a tune goes down 4 dB at 2.5 kHz and 3 dB at 800 Hz. The voice itself comes up a little. When the voice rests, nothing changes.

Needs: a track that sings words.

> **Note:** A song that Compose writes with a sung lead has this already.

```spl alone
track.select track=6
note.add notes=[[0, "C4", 8]] words="stay"
op.kind operator=0 type="VOICE"
mix.voiceRoom
```

```result
song.tracks[2].inserts length: was 0, now 1
song.tracks[3].inserts length: was 0, now 1
song.tracks[5].inserts length: was 0, now 1
song.tracks[6].level: was 80, now 95
and 2 more changes
```

See also: [`mix.smart`](cmd-mix.md#mix-smart), [`voice.phrasing`](cmd-voice.md#voice-phrasing), [Mixing](../mixing.md).

## mix.wander

```text
mix.wander [seed=WHOLE]
```

Moves the selected track across the stage by a random path, once in each pass of its pattern.

Table: Arguments of mix.wander

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `seed` | whole number | No |  |  | A number that chooses the path. The same seed gives the same path, and without it each call gives a new one. |

Errors: The pattern has 32 lanes, which is the most it holds.

```spl alone
track.select track=5
mix.wander seed=4
```

```result
song.tracks[5].patterns[0].lanes length: was 0, now 3
```

See also: [`mix.path`](cmd-mix.md#mix-path), [`place.orbit`](cmd-arrange.md#place-orbit).

## mix.width

```text
mix.width value=NUMBER
```

Sets how wide the whole mix is.

Table: Arguments of mix.width

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 200 | 100 | The width, in percent. 0 is mono, 100 is as the mix came, and 200 is twice as wide. |

Changes: the field `mix.width`.

```spl alone
mix.width value=120
say song.mix.width
```

```result
120
```

See also: [`mix.mono`](cmd-mix.md#mix-mono), [`mix.monoBass`](cmd-mix.md#mix-monobass).

## Related topics

- [Mixing](../mixing.md)
- [The effects rack](../effects-rack.md)
