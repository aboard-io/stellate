# Mixer commands

<!-- reference -->

The mixer joins the tracks into one sound. These commands set the three shared effects, the order they run in, and the master strip that the whole song goes through. The level, pan and sends of one track are track commands.

A song has three shared effects, A, B and C. A track sends some of its sound to each one with `track.send`, and the effect returns to the mix. The argument `k` is the effect: 0 is A, 1 is B and 2 is C. A new song has an ECHO in A, an ENSEMBLE in B and a HALL in C.

The effects are OFF, HALL, PLATE, ROOM, GATED, ECHO, PING-PONG, ENSEMBLE, FLANGER, PHASER, CRUSHER, DRIVE, TAPE ECHO, SHIMMER, REVERSE, SPRING, HARMONIZER, ROTARY, SPACE and RESONATOR. [The list of send effects](ref-effects.md) shows what each one does and its settings.

The `mix` commands set the master strip. The settings that are only for listening, such as `mix.mono`, are not part of the song.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`fx.add`](#fx-add) | Adds one more shared effect, at the end of the order. |
| [`fx.boost`](#fx-boost) | Adds more of a send effect to the mix than its return gives, up to 24 dB. |
| [`fx.div`](#fx-div) | Sets the note length for the time or the rate of a synced effect. |
| [`fx.feed`](#fx-feed) | Sends some of a shared effect on into the next one, so an echo can go into a reverb. |
| [`fx.init`](#fx-init) | Takes a shared effect out of its place, which leaves it OFF. |
| [`fx.order`](#fx-order) | Moves a shared effect to another place in the order. |
| [`fx.param`](#fx-param) | Sets one setting of a shared effect. |
| [`fx.ret`](#fx-ret) | Sets how loud a shared effect is in the mix. |
| [`fx.reverbLast`](#fx-reverblast) | Moves the reverbs to the end of the order. |
| [`fx.sync`](#fx-sync) | Turns tempo sync on or off for a shared effect. |
| [`fx.type`](#fx-type) | Chooses a shared effect. |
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

## fx.add

```text
fx.add [value=WHOLE|TEXT]
```

Adds one more shared effect, at the end of the order. Every track and group gets a send to it.

Table: Arguments of fx.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number or string | No |  |  | The effect, by its name such as `"HALL"` or by its number in the list of effects. It starts with its own usual settings. Without it, the new place is empty. |

Needs: fewer than eight shared effects in the song.

```spl alone
fx.add
fx.type effect=3 value="HALL"
track.send track=1 send=3 value=40
```

```result
song.tracks[1].sends[3]: was 0, now 40
```

See also: [`fx.order`](cmd-mix.md#fx-order), [`fx.feed`](cmd-mix.md#fx-feed).

## fx.boost

```text
fx.boost effect=WHOLE value=NUMBER
```

Adds more of a send effect to the mix than its return gives, up to 24 dB. Use it for a room that has to be louder than the part in it.

Table: Arguments of fx.boost

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `effect` | whole number | Yes |  |  | The shared effect: 0 is A, 1 is B and 2 is C. |
| `value` | number | Yes | 0 to 24 |  | The boost in dB. 0 is none. |

Changes: the field `boost` of the effect.

```spl alone
fx.boost effect=2 value=6
say song.fx[2].boost
```

```result
6
```

See also: [`fx.ret`](cmd-mix.md#fx-ret), [`fx.type`](cmd-mix.md#fx-type).

## fx.div

```text
fx.div effect=WHOLE value=NUMBER
```

Sets the note length for the time or the rate of a synced effect.

Table: Arguments of fx.div

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `effect` | whole number | Yes |  |  | The shared effect: 0 is A, 1 is B and 2 is C. |
| `value` | number | Yes | a name in the list |  | The note length by name. An echo takes 1/16, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2 and 1 BAR. The other effects take 4 BARS, 2 BARS, 1 BAR, 1/2, 1/4, 1/8, 1/16 and 1/32. |

Needs: an effect with sync on. Turn it on with `fx.sync`.

```spl alone
fx.type effect=0 value="ECHO"
fx.div effect=0 value="1/4"
```

```result
song.fx[0].div: was 3, now 5
```

See also: [`fx.sync`](cmd-mix.md#fx-sync), [`fx.param`](cmd-mix.md#fx-param).

## fx.feed

```text
fx.feed effect=WHOLE value=NUMBER
```

Sends some of a shared effect on into the next one, so an echo can go into a reverb.

Table: Arguments of fx.feed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `effect` | whole number | Yes |  |  | The shared effect: 0 is A, 1 is B and 2 is C. |
| `value` | number | Yes | 0 to 100 |  | The amount in percent. |

Needs: another effect after this one. `fx.order` sets the order.

```spl alone
fx.feed effect=0 value=40
```

```result
song.fx[0].feed: added 40
```

See also: [`fx.order`](cmd-mix.md#fx-order), [`fx.reverbLast`](cmd-mix.md#fx-reverblast).

## fx.init

```text
fx.init effect=WHOLE
```

Takes a shared effect out of its place, which leaves it OFF.

Table: Arguments of fx.init

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `effect` | whole number | Yes |  |  | The shared effect: 0 is A, 1 is B and 2 is C. |

```spl alone
fx.init effect=1
```

```result
song.fx[1].type: was "ENSEMBLE", now "OFF"
song.fx[1].p[0]: was 30, now 50
song.fx[1].p[2]: was 80, now 50
song.fx[1].p[3]: was 60, now 50
and 1 more changes
```

See also: [`fx.type`](cmd-mix.md#fx-type).

## fx.order

```text
fx.order from=WHOLE to=WHOLE
```

Moves a shared effect to another place in the order. The order decides which effect feeds which.

Table: Arguments of fx.order

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | whole number | Yes |  |  | The place of the effect now: 0 is first and 2 is last. |
| `to` | whole number | Yes |  |  | The new place: 0 is first and 2 is last. |

```spl alone
fx.order from=2 to=0
```

```result
song.fxOrder: added [2,0,1]
song.fxPin: added 1
```

See also: [`fx.feed`](cmd-mix.md#fx-feed), [`fx.reverbLast`](cmd-mix.md#fx-reverblast).

## fx.param

```text
fx.param setting=WHOLE effect=WHOLE value=NUMBER
```

Sets one setting of a shared effect.

Table: Arguments of fx.param

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `setting` | whole number | Yes |  |  | The setting, counted from 0. There are 4, and SPACE has 3. |
| `effect` | whole number | Yes |  |  | The shared effect: 0 is A, 1 is B and 2 is C. |
| `value` | number | Yes | 0 to 100 |  | The value, from 0 to 100. |

> **Note:** For HALL and SHIMMER, the first setting is the size. HALL then has PRE-DELAY, DAMPING and WIDTH.

> **Note:** For ECHO and TAPE ECHO, the settings are TIME, FEEDBACK, TONE and WOW. For PING-PONG, the last one is SPREAD.

> **Note:** For PLATE, the settings are DECAY, DAMPING, PRE-DELAY and WIDTH. The list of send effects has the names for every effect.

```spl alone
fx.type effect=0 value="ECHO"
fx.param effect=0 setting=1 value=65
```

```result
song.fx[0].p[1]: was 40, now 65
```

See also: [`fx.type`](cmd-mix.md#fx-type), [`fx.div`](cmd-mix.md#fx-div), [The effect block](../effects.md).

## fx.ret

```text
fx.ret effect=WHOLE value=NUMBER
```

Sets how loud a shared effect is in the mix.

Table: Arguments of fx.ret

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `effect` | whole number | Yes |  |  | The shared effect: 0 is A, 1 is B and 2 is C. |
| `value` | number | Yes | 0 to 100 |  | The level in percent. |

```spl alone
fx.ret effect=2 value=50
```

```result
song.fx[2].ret: was 70, now 50
```

See also: [`track.send`](cmd-track.md#track-send), [`fx.param`](cmd-mix.md#fx-param).

## fx.reverbLast

```text
fx.reverbLast
```

Moves the reverbs to the end of the order. The other effects stay in the order they have.

```spl alone
fx.order from=2 to=0
fx.reverbLast
```

```result
song.fxOrder[0]: was 2, now 0
song.fxOrder[1]: was 0, now 1
song.fxOrder[2]: was 1, now 2
```

See also: [`fx.order`](cmd-mix.md#fx-order), [`fx.feed`](cmd-mix.md#fx-feed).

## fx.sync

```text
fx.sync effect=WHOLE
```

Turns tempo sync on or off for a shared effect. With it, the time or the rate of the effect is a note length, which `fx.div` sets. The ECHO in a new song has it on.

Table: Arguments of fx.sync

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `effect` | whole number | Yes |  |  | The shared effect: 0 is A, 1 is B and 2 is C. |

Needs: an ECHO, PING-PONG, TAPE ECHO, ENSEMBLE, FLANGER or PHASER.

```spl alone
fx.sync effect=0
say song.fx[0].sync
```

```result
0
```

See also: [`fx.div`](cmd-mix.md#fx-div), [`song.bpm`](cmd-song.md#song-bpm).

## fx.type

```text
fx.type effect=WHOLE value=WHOLE|TEXT
```

Chooses a shared effect. The return level, FEED and most settings keep their numbers, which can mean something else in the new effect. Set them again with `fx.param`.

Table: Arguments of fx.type

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `effect` | whole number | Yes |  |  | The shared effect: 0 is A, 1 is B and 2 is C. |
| `value` | whole number or string | Yes |  |  | The effect, by name or by its place in the list, counted from 0. |

```spl alone
track.send track=2 send=2 value=40
fx.type effect=2 value="PLATE"
```

```result
song.fx[2].type: was "HALL", now "PLATE"
```

See also: [`fx.param`](cmd-mix.md#fx-param), [`fx.ret`](cmd-mix.md#fx-ret), [`track.send`](cmd-track.md#track-send), [The effect block](../effects.md).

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

Plays a track through old gear, with inserts put in its empty places. Without a track, the first send effect becomes a room or a tape echo.

Table: Arguments of mix.aging

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes | tape, film, disc, digital, machines, motion, room |  | The kind of gear: `"tape"`, `"film"`, `"disc"`, `"digital"`, `"machines"`, `"motion"` or `"room"`. With no track, `"room"` makes a room, and any other makes a tape echo. |
| `track` | whole number | No |  |  | The track. Without it, the first send effect is changed. |

Needs: a track with a free insert, when `t` is given. Changes: the inserts of the track, or the first send effect.

Errors: `mix.aging REFUSED` when `id` is not one of the seven, the track does not exist, or its inserts are all taken.

```spl alone
mix.aging id="tape" track=2
say song.tracks[2].inserts[0].type
```

```result
DRIVE
```

See also: [`insert.add`](cmd-insert.md#insert-add), [`fx.type`](cmd-mix.md#fx-type).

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
song.tracks[1].level: was 100, now 80
song.tracks[2].pan: was -30, now 0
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

Moves the selected track across the stage in each pass of its pattern. The movement is 3 lanes, for pan, level and send A.

Table: Arguments of mix.path

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `places` | list | Yes |  |  | A list of at least 2 places, `{x, y, z, t}`. The `x` goes from left to right, `y` is how near the track is, which sets its level, and `z` is send A. Each is from 0 to 127. The `t` is the time in milliseconds. |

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
- [The effect block](../effects.md)
- [The effects rack](../effects-rack.md)
