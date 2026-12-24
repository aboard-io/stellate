# Mixer commands

<!-- reference -->

The mixer joins the tracks into one sound. These commands set the three shared effects, the order they run in, and the master strip that the whole song goes through. The level, pan and sends of one track are track commands.

A song has three shared effects, A, B and C. A track sends some of its sound to each one with `track.send`, and the effect returns to the mix. The argument `k` is the effect: 0 is A, 1 is B and 2 is C. A new song has an ECHO in A, an ENSEMBLE in B and a HALL in C.

The effects are OFF, HALL, PLATE, ROOM, GATED, ECHO, PING-PONG, ENSEMBLE, FLANGER, PHASER, CRUSHER, DRIVE, TAPE ECHO, SHIMMER, REVERSE, SPRING, HARMONIZER, ROTARY, SPACE and RESONATOR. [The list of send effects](ref-effects.md) shows what each one does and its settings.

The `mix` commands set the master strip. The settings that are only for listening, such as `mix.mono`, are not part of the song.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`fx.boost`](#fx-boost) | More of this effect than its return gives, up to 24 dB: for a room louder than the part in it. |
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
| [`mix.console`](#mix-console) | Mix the song the way a kind of record is mixed. |
| [`mix.consoleAmount`](#mix-consoleamount) | How far the song goes to its console: 0 as it was, 100 all the way. |
| [`mix.consoleOff`](#mix-consoleoff) | Take the console off. What you changed since stays, and so do the microphones and the master you chose. |
| [`mix.dither`](#mix-dither) | Turns dither on or off. |
| [`mix.eq`](#mix-eq) | Sets one band of the EQ on the master strip. |
| [`mix.eqOn`](#mix-eqon) | Turns the EQ on the master strip on or off. |
| [`mix.era`](#mix-era) | Finish the song the way records of a time were finished. OFF leaves it to the console. |
| [`mix.flat`](#mix-flat) | Puts every track back to a level of 80, in the centre, with no sends. |
| [`mix.forget`](#mix-forget) | Forget everything learnt from your mixes. |
| [`mix.gain`](#mix-gain) | Sets the gain of the whole mix on the master strip. |
| [`mix.glue`](#mix-glue) | Sets how hard the compressor on the master strip works. |
| [`mix.learn`](#mix-learn) | Remember what you changed after the console, for the next song. It stays on this machine. |
| [`mix.limiter`](#mix-limiter) | Turns the limiter on the master strip on or off. |
| [`mix.listen`](#mix-listen) | Hear the song as it would sound somewhere else. OFF is your own speakers. What you export is not changed. |
| [`mix.mono`](#mix-mono) | Plays the mix in mono, to check how it sounds on one speaker, or goes back to stereo. |
| [`mix.monoBass`](#mix-monobass) | Turns mono bass on or off. |
| [`mix.monoHz`](#mix-monohz) | Sets the frequency below which the mix is mono. |
| [`mix.path`](#mix-path) | Moves the selected track across the stage in each pass of its pattern. |
| [`mix.pdc`](#mix-pdc) | Turns delay compensation on or off. |
| [`mix.smart`](#mix-smart) | Sets the level, EQ and dynamics of every track from its notes and its job in the song. |
| [`mix.smartClose`](#mix-smartclose) | Closes the window that `mix.smart` opens, and keeps the new mix. |
| [`mix.smartUndo`](#mix-smartundo) | Puts back the mix from before `mix.smart`. |
| [`mix.tape`](#mix-tape) | Sets how much tape saturation the master strip adds. |
| [`mix.wander`](#mix-wander) | Moves the selected track across the stage by a random path, once in each pass of its pattern. |
| [`mix.width`](#mix-width) | How wide the whole mix is: 0 is mono, 100 as it came. |

## fx.boost

```text
fx.boost k=WHOLE value=NUMBER
```

More of this effect than its return gives, up to 24 dB: for a room louder than the part in it.

Table: Arguments of fx.boost

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The shared effect: 0 is A, 1 is B and 2 is C. |
| `value` | number | Yes | 0 to 24 |  |  |

See also: [`fx.div`](cmd-mix.md#fx-div), [`fx.feed`](cmd-mix.md#fx-feed).

## fx.div

```text
fx.div k=WHOLE value=NUMBER
```

Sets the note length for the time or the rate of a synced effect.

Table: Arguments of fx.div

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The shared effect: 0 is A, 1 is B and 2 is C. |
| `value` | number | Yes | a name in the list |  | The note length by name. An echo takes 1/16, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2 and 1 BAR. The other effects take 4 BARS, 2 BARS, 1 BAR, 1/2, 1/4, 1/8, 1/16 and 1/32. |

Needs: an effect with sync on. Turn it on with `fx.sync`.

```spl alone
fx.type k=0 value="ECHO"
fx.div k=0 value="1/4"
```

```result
song.fx[0].div: was 3, now 5
```

See also: [`fx.sync`](cmd-mix.md#fx-sync), [`fx.param`](cmd-mix.md#fx-param).

## fx.feed

```text
fx.feed k=WHOLE value=NUMBER
```

Sends some of a shared effect on into the next one, so an echo can go into a reverb.

Table: Arguments of fx.feed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The shared effect: 0 is A, 1 is B and 2 is C. |
| `value` | number | Yes | 0 to 100 |  | The amount in percent. |

Needs: another effect after this one. `fx.order` sets the order.

```spl alone
fx.feed k=0 value=40
```

```result
song.fx[0].feed: added 40
```

See also: [`fx.order`](cmd-mix.md#fx-order), [`fx.reverbLast`](cmd-mix.md#fx-reverblast).

## fx.init

```text
fx.init k=WHOLE
```

Takes a shared effect out of its place, which leaves it OFF.

Table: Arguments of fx.init

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The shared effect: 0 is A, 1 is B and 2 is C. |

```spl alone
fx.init k=1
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
fx.param j=WHOLE k=WHOLE value=NUMBER
```

Sets one setting of a shared effect.

Table: Arguments of fx.param

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  | The setting, counted from 0. There are 4, and SPACE has 3. |
| `k` | whole number | Yes |  |  | The shared effect: 0 is A, 1 is B and 2 is C. |
| `value` | number | Yes | 0 to 100 |  | The value, from 0 to 100. |

> **Note:** For HALL and SHIMMER, the first setting is the size. HALL then has PRE-DELAY, DAMPING and WIDTH.

> **Note:** For ECHO and TAPE ECHO, the settings are TIME, FEEDBACK, TONE and WOW. For PING-PONG, the last one is SPREAD.

> **Note:** For PLATE, the settings are DECAY, DAMPING, PRE-DELAY and WIDTH. The list of send effects has the names for every effect.

```spl alone
fx.type k=0 value="ECHO"
fx.param k=0 j=1 value=65
```

```result
song.fx[0].p[1]: was 40, now 65
```

See also: [`fx.type`](cmd-mix.md#fx-type), [`fx.div`](cmd-mix.md#fx-div), [The effect block](../effects.md).

## fx.ret

```text
fx.ret k=WHOLE value=NUMBER
```

Sets how loud a shared effect is in the mix.

Table: Arguments of fx.ret

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The shared effect: 0 is A, 1 is B and 2 is C. |
| `value` | number | Yes | 0 to 100 |  | The level in percent. |

```spl alone
fx.ret k=2 value=50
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
fx.sync k=WHOLE
```

Turns tempo sync on or off for a shared effect. With it, the time or the rate of the effect is a note length, which `fx.div` sets. The ECHO in a new song has it on.

Table: Arguments of fx.sync

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The shared effect: 0 is A, 1 is B and 2 is C. |

Needs: an ECHO, PING-PONG, TAPE ECHO, ENSEMBLE, FLANGER or PHASER.

```spl alone
fx.sync k=0
say song.fx[0].sync
```

```result
0
```

See also: [`fx.div`](cmd-mix.md#fx-div), [`song.bpm`](cmd-song.md#song-bpm).

## fx.type

```text
fx.type k=WHOLE value=WHOLE
```

Chooses a shared effect. The return level, FEED and most settings keep their numbers, which can mean something else in the new effect. Set them again with `fx.param`.

Table: Arguments of fx.type

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The shared effect: 0 is A, 1 is B and 2 is C. |
| `value` | whole number | Yes |  |  | The effect, by name or by its place in the list, counted from 0. |

```spl alone
track.send t=2 k=2 value=40
fx.type k=2 value="PLATE"
```

```result
song.fx[2].type: was "HALL", now "PLATE"
```

See also: [`fx.param`](cmd-mix.md#fx-param), [`fx.ret`](cmd-mix.md#fx-ret), [`track.send`](cmd-track.md#track-send), [The effect block](../effects.md).

## mix.ab

```text
mix.ab v=WHOLE
```

Changes between two mixes of the same song, A and B, so that you can compare them. The first use copies the mix, so A and B start the same.

Table: Arguments of mix.ab

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  | The mix to hear: 0 is A and 1 is B. |

> **Note:** The mix that you leave is kept as you left it.

```spl alone
mix.ab v=0
mix.ab v=1
track.level t=1 value=100
mix.ab v=0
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
mix.ab v=0
mix.ab v=1
mix.abForget
```

The song does not change.

See also: [`mix.ab`](cmd-mix.md#mix-ab).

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

Mix the song the way a kind of record is mixed.

Table: Arguments of mix.console

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`mix.ceiling`](cmd-mix.md#mix-ceiling), [`mix.comp`](cmd-mix.md#mix-comp), [`mix.consoleAmount`](cmd-mix.md#mix-consoleamount), [`mix.consoleOff`](cmd-mix.md#mix-consoleoff).

## mix.consoleAmount

```text
mix.consoleAmount value=NUMBER
```

How far the song goes to its console: 0 as it was, 100 all the way.

Table: Arguments of mix.consoleAmount

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  |  |

See also: [`mix.comp`](cmd-mix.md#mix-comp), [`mix.console`](cmd-mix.md#mix-console), [`mix.consoleOff`](cmd-mix.md#mix-consoleoff), [`mix.dither`](cmd-mix.md#mix-dither).

## mix.consoleOff

```text
mix.consoleOff
```

Take the console off. What you changed since stays, and so do the microphones and the master you chose.

See also: [`mix.console`](cmd-mix.md#mix-console), [`mix.consoleAmount`](cmd-mix.md#mix-consoleamount), [`mix.dither`](cmd-mix.md#mix-dither), [`mix.eq`](cmd-mix.md#mix-eq).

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

Finish the song the way records of a time were finished. OFF leaves it to the console.

Table: Arguments of mix.era

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`mix.eq`](cmd-mix.md#mix-eq), [`mix.eqOn`](cmd-mix.md#mix-eqon), [`mix.flat`](cmd-mix.md#mix-flat), [`mix.forget`](cmd-mix.md#mix-forget).

## mix.flat

```text
mix.flat
```

Puts every track back to a level of 80, in the centre, with no sends.

```spl alone
track.level t=1 value=100
track.pan t=2 value=-30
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

Forget everything learnt from your mixes.

See also: [`mix.era`](cmd-mix.md#mix-era), [`mix.flat`](cmd-mix.md#mix-flat), [`mix.gain`](cmd-mix.md#mix-gain), [`mix.glue`](cmd-mix.md#mix-glue).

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
song.mix.glue: was 30, now 45
```

See also: [`mix.comp`](cmd-mix.md#mix-comp), [`mix.limiter`](cmd-mix.md#mix-limiter), [Mixing](../mixing.md).

## mix.learn

```text
mix.learn
```

Remember what you changed after the console, for the next song. It stays on this machine.

See also: [`mix.gain`](cmd-mix.md#mix-gain), [`mix.glue`](cmd-mix.md#mix-glue), [`mix.limiter`](cmd-mix.md#mix-limiter), [`mix.listen`](cmd-mix.md#mix-listen).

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

Hear the song as it would sound somewhere else. OFF is your own speakers. What you export is not changed.

Table: Arguments of mix.listen

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`mix.learn`](cmd-mix.md#mix-learn), [`mix.limiter`](cmd-mix.md#mix-limiter), [`mix.mono`](cmd-mix.md#mix-mono), [`mix.monoBass`](cmd-mix.md#mix-monobass).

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
track.select t=5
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

## mix.smart

```text
mix.smart
```

Sets the level, EQ and dynamics of every track from its notes and its job in the song.

> **Note:** A window shows what changed. `mix.smartUndo` puts the old mix back, and `mix.smartClose` keeps the new one.

```spl alone
mix.smart
```

```result
song.tracks[0].level: was 80, now 42
song.tracks[1].level: was 80, now 57
song.mix.gain: was 0, now 3.5
```

See also: [`mix.smartUndo`](cmd-mix.md#mix-smartundo), [`mix.smartClose`](cmd-mix.md#mix-smartclose), [`mix.ab`](cmd-mix.md#mix-ab), [Mixing](../mixing.md).

## mix.smartClose

```text
mix.smartClose
```

Closes the window that `mix.smart` opens, and keeps the new mix.

Needs: the window that `mix.smart` opens.

```spl alone
mix.smart
mix.smartClose
```

The song does not change.

See also: [`mix.smart`](cmd-mix.md#mix-smart), [`mix.smartUndo`](cmd-mix.md#mix-smartundo).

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

See also: [`mix.smart`](cmd-mix.md#mix-smart), [`mix.smartClose`](cmd-mix.md#mix-smartclose).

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
song.mix.tape: was 20, now 35
```

See also: [`mix.glue`](cmd-mix.md#mix-glue), [`mix.gain`](cmd-mix.md#mix-gain).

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
track.select t=5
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

How wide the whole mix is: 0 is mono, 100 as it came.

Table: Arguments of mix.width

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 200 | 100 |  |

See also: [`mix.tape`](cmd-mix.md#mix-tape), [`mix.wander`](cmd-mix.md#mix-wander).

## Related topics

- [Mixing](../mixing.md)
- [The effect block](../effects.md)
- [The effects rack](../effects-rack.md)
