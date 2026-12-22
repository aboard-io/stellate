# Chip and driver commands

<!-- reference -->

These commands make a sound work as a sound chip does. A chip gives the sound chip voices and macros, and a driver gives it tables. Both change the sound many times a second, a tick at a time.

The commands act on the selected sound: the sound of the selected track, or the selected pad when the track is in DRUMS. Use `track.select` first.

A tick is the clock of the chip, 50 or 60 times a second unless you change it. A macro, set with the `chip` commands, is a list with one value for each tick, up to 64. A table, set with the `drv` commands, is a list of up to 32 rows, and each row lasts one tick or more.

Macros, ticks, tables and rows are counted from 0. `chip.add` and `drv.add` give a sound its chip and its driver. `chip.op`, `chip.start` and `drv.preset` add them when they are missing.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`chip.add`](#chip-add) | Gives the sound a chip, with eight empty macros. |
| [`chip.bar`](#chip-bar) | Sets the value of one tick of a macro. |
| [`chip.bus`](#chip-bus) | Joins the track to the console bus, or takes it off. |
| [`chip.clear`](#chip-clear) | Deletes every tick of a macro. |
| [`chip.mac`](#chip-mac) | Shows a macro on the CHIP page. |
| [`chip.mode`](#chip-mode) | Chooses how the ARP or the PITCH macro counts. |
| [`chip.op`](#chip-op) | Makes an operator a chip voice. |
| [`chip.place`](#chip-place) | Sets where the operators stand in their cubes on one tick. |
| [`chip.point`](#chip-point) | Sets where a macro loops, or where it waits for the key to go up. |
| [`chip.ratio`](#chip-ratio) | Sets how fast the buzzer runs against the note. |
| [`chip.record`](#chip-record) | Writes a movement into the three CUBE macros, tick by tick, as a loop. |
| [`chip.remove`](#chip-remove) | Removes the chip and its macros from the sound. |
| [`chip.set`](#chip-set) | Writes a whole macro at once. |
| [`chip.start`](#chip-start) | Loads a ready chip onto the sound, with a chip voice on operator A. |
| [`chip.tick`](#chip-tick) | Adds a tick at the end of a macro, a copy of the last one, or removes the last tick. |
| [`chip.unplace`](#chip-unplace) | Removes one tick from the three CUBE macros. |
| [`chip.value`](#chip-value) | Sets one value of the chip. |
| [`chip.voice`](#chip-voice) | Chooses the chip voice of an operator, or turns it off. |
| [`chip.wander`](#chip-wander) | Writes sixteen ticks into the three CUBE macros that wander through the cube and come back, as a loop. |
| [`chip.wave`](#chip-wave) | Shows one of the drawn waves, or adds one. |
| [`chip.wram`](#chip-wram) | Sets one step of the drawn wave that the page shows. |
| [`drv.add`](#drv-add) | Gives the sound a driver, with four empty tables. |
| [`drv.clear`](#drv-clear) | Deletes every row of a table. |
| [`drv.ops`](#drv-ops) | Chooses whether a table changes an operator. |
| [`drv.preset`](#drv-preset) | Loads a ready driver onto the sound. |
| [`drv.remove`](#drv-remove) | Removes the driver and its tables from the sound. |
| [`drv.row.add`](#drv-row-add) | Adds a row to a table, after the selected one. |
| [`drv.row.del`](#drv-row-del) | Deletes the selected row of a table. |
| [`drv.row.flag`](#drv-row-flag) | Turns a trick of the wave on or off for one row of the WAVE table. |
| [`drv.row.sel`](#drv-row-sel) | Selects a row of a table. |
| [`drv.row.value`](#drv-row-value) | Changes one value of a row. |
| [`drv.scroll`](#drv-scroll) | Scrolls a table on the page by four rows. |
| [`drv.value`](#drv-value) | Sets one value of the driver. |

## chip.add

```text
chip.add
```

Gives the sound a chip, with eight empty macros. The sound plays as before until an operator becomes a chip voice or a macro has a tick.

Needs: a sound that has no chip yet.

```spl alone
track.select t=1
chip.add
```

```result
song.tracks[1].patch.chip: added a map
```

See also: [`chip.op`](cmd-chip.md#chip-op), [`chip.start`](cmd-chip.md#chip-start), [`chip.set`](cmd-chip.md#chip-set), [`chip.remove`](cmd-chip.md#chip-remove).

## chip.bar

```text
chip.bar mac=WHOLE i=WHOLE value=NUMBER
```

Sets the value of one tick of a macro.

Table: Arguments of chip.bar

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mac` | whole number | Yes |  |  | The macro: 0 ARP, 1 PITCH, 2 VOL, 3 DUTY, 4 NOISE, 5 CUBE, 6 CUBE Y, 7 CUBE Z. |
| `i` | whole number | Yes |  |  | The tick, counted from 0. |
| `value` | number | Yes | as in `chip.set` |  | The new value, in the range of the macro. |

Needs: a macro that has the tick.

```spl alone
track.select t=1
chip.op k=0 value=1
chip.set mac=0 v=[0, 4, 7] loop=0
chip.bar mac=0 i=1 value=3
```

```result
song.tracks[1].patch.chip.arp.v[1]: was 4, now 3
```

See also: [`chip.set`](cmd-chip.md#chip-set), [`chip.tick`](cmd-chip.md#chip-tick).

## chip.bus

```text
chip.bus
```

Joins the track to the console bus, or takes it off. The chip voices of all the tracks on the bus go through one mixer.

Needs: a track that is not in AUDIO.

```spl alone
track.select t=1
chip.bus
```

```result
song.tracks[1].console: added 1
```

See also: [`chip.value`](cmd-chip.md#chip-value).

## chip.clear

```text
chip.clear mac=WHOLE
```

Deletes every tick of a macro. The three CUBE macros are cleared together.

Table: Arguments of chip.clear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mac` | whole number | Yes |  |  | The macro: 0 ARP, 1 PITCH, 2 VOL, 3 DUTY, 4 NOISE, 5 CUBE, 6 CUBE Y, 7 CUBE Z. |

Needs: a macro with a tick.

```spl alone
track.select t=1
chip.op k=0 value=1
chip.set mac=0 v=[0, 4, 7] loop=0
chip.clear mac=0
```

```result
song.tracks[1].patch.chip.arp.v length: was 3, now 0
song.tracks[1].patch.chip.arp.loop: was 0, now -1
```

See also: [`chip.set`](cmd-chip.md#chip-set), [`chip.remove`](cmd-chip.md#chip-remove).

## chip.mac

```text
chip.mac mac=WHOLE
```

Shows a macro on the CHIP page.

Table: Arguments of chip.mac

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mac` | whole number | Yes |  |  | The macro: 0 ARP, 1 PITCH, 2 VOL, 3 DUTY, 4 NOISE, 5 CUBE, 6 CUBE Y, 7 CUBE Z. |

```spl alone
track.select t=1
chip.op k=0 value=1
chip.mac mac=3
```

The song does not change.

See also: [`chip.set`](cmd-chip.md#chip-set), [`chip.bar`](cmd-chip.md#chip-bar).

## chip.mode

```text
chip.mode mac=WHOLE value=NUMBER
```

Chooses how the ARP or the PITCH macro counts.

Table: Arguments of chip.mode

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mac` | whole number | Yes |  |  | 0 ARP or 1 PITCH. |
| `value` | number | Yes | 0 REL, 1 FIXED |  | For ARP, 0 counts semitones over the note and 1 plays fixed keys. For PITCH, 0 adds the cents on each tick and 1 sets them. |

Needs: a chip on the sound.

> **Note:** The ARP values move by 60, so that a 0 becomes middle C.

```spl alone
track.select t=1
chip.op k=0 value=1
chip.set mac=0 v=[0, 4, 7] loop=0
chip.mode mac=0 value=1
```

```result
song.tracks[1].patch.chip.arp.v[0]: was 0, now 60
song.tracks[1].patch.chip.arp.v[1]: was 4, now 64
song.tracks[1].patch.chip.arp.v[2]: was 7, now 67
song.tracks[1].patch.chip.arp.mode: was 0, now 1
```

See also: [`chip.set`](cmd-chip.md#chip-set), [`chip.bar`](cmd-chip.md#chip-bar).

## chip.op

```text
chip.op k=WHOLE [value=WHOLE]
```

Makes an operator a chip voice. A sound with no chip gets one.

Table: Arguments of chip.op

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `value` | whole number | No | 1 to 5 |  | The voice: 1 PULSE, 2 TRI, 3 WAVE, 4 NOISE, 5 BUZZ. Without it, 1. |

```spl alone
track.select t=1
chip.op k=0 value=1
```

```result
song.tracks[1].patch.ops[0].type: was "TABLE", now "OSC"
song.tracks[1].patch.ops[0].wave: was 0, now 3
song.tracks[1].patch.chip: added a map
```

See also: [`chip.voice`](cmd-chip.md#chip-voice), [`chip.start`](cmd-chip.md#chip-start), [Chip sounds and the music driver](../chips.md#four-voices).

## chip.place

```text
chip.place i=WHOLE x=NUMBER y=NUMBER z=NUMBER [add=TRUE]
```

Sets where the operators stand in their cubes on one tick. It writes the CUBE, CUBE Y and CUBE Z macros together.

Table: Arguments of chip.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The tick, counted from 0. |
| `x` | number | Yes |  |  | The place along X, 0 to 127. |
| `y` | number | Yes |  |  | The place along Y, 0 to 127. |
| `z` | number | Yes |  |  | The place along Z, 0 to 127. |
| `add` | true or false | No |  |  | `true` puts a new tick there. Without it, the tick that is there moves. |

Needs: a chip on the sound. It is heard with an operator on a cube.

```spl alone
track.select t=1
chip.add
chip.place i=0 x=0 y=0 z=0 add=true
chip.place i=1 x=127 y=64 z=0 add=true
```

```result
song.tracks[1].patch.chip.cube.v length: was 1, now 2
song.tracks[1].patch.chip.cubeY.v length: was 1, now 2
song.tracks[1].patch.chip.cubeZ.v length: was 1, now 2
```

See also: [`chip.unplace`](cmd-chip.md#chip-unplace), [`chip.wander`](cmd-chip.md#chip-wander), [`chip.record`](cmd-chip.md#chip-record), [A sound with three directions](../cubes.md).

## chip.point

```text
chip.point mac=WHOLE key=TEXT value=NUMBER
```

Sets where a macro loops, or where it waits for the key to go up.

Table: Arguments of chip.point

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mac` | whole number | Yes |  |  | The macro: 0 ARP, 1 PITCH, 2 VOL, 3 DUTY, 4 NOISE, 5 CUBE, 6 CUBE Y, 7 CUBE Z. |
| `key` | string | Yes |  |  | `"loop"` for the tick that the macro goes back to at its end. `"rel"` for the tick where it waits while the key is down. |
| `value` | number | Yes | -1 to the last tick |  | The tick, counted from 0. -1 turns the point off. |

Needs: a macro with a tick.

```spl alone
track.select t=1
chip.op k=0 value=1
chip.set mac=2 v=[15, 12, 9, 6, 3, 0]
chip.point mac=2 key="rel" value=3
```

```result
song.tracks[1].patch.chip.vol.rel: was -1, now 3
```

See also: [`chip.set`](cmd-chip.md#chip-set), [`chip.clear`](cmd-chip.md#chip-clear).

## chip.ratio

```text
chip.ratio value=NUMBER
```

Sets how fast the buzzer runs against the note.

Table: Arguments of chip.ratio

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0.125 to 8 | 1 | The length of the buzzer's cycle as a multiple of the note's. 2 is an octave lower. |

Needs: a chip on the sound. It is heard with a BUZZ voice.

```spl alone
track.select t=1
chip.op k=0 value=5
chip.ratio value=0.5
```

```result
song.tracks[1].patch.chip.ratio: was 1, now 0.5
```

See also: [`chip.op`](cmd-chip.md#chip-op), [`chip.value`](cmd-chip.md#chip-value).

## chip.record

```text
chip.record places=LIST
```

Writes a movement into the three CUBE macros, tick by tick, as a loop. The page uses it when you record a drag.

Table: Arguments of chip.record

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `places` | list | Yes |  |  | The movement: a list of 2 or more maps with `x`, `y` and `z` from 0 to 127, and `t`, the time in milliseconds. |

Needs: a chip on the sound.

```spl alone
track.select t=1
chip.add
chip.record places=[{x: 0, y: 0, z: 0, t: 0}, {x: 127, y: 64, z: 0, t: 300}]
```

```result
song.tracks[1].patch.chip.cube.v length: was 0, now 16
song.tracks[1].patch.chip.cube.loop: was -1, now 0
song.tracks[1].patch.chip.cubeY.v length: was 0, now 16
song.tracks[1].patch.chip.cubeY.loop: was -1, now 0
and 2 more changes
```

See also: [`chip.wander`](cmd-chip.md#chip-wander), [`chip.place`](cmd-chip.md#chip-place).

## chip.remove

```text
chip.remove
```

Removes the chip and its macros from the sound.

Needs: a chip on the sound.

```spl alone
track.select t=1
chip.op k=0 value=1
chip.set mac=0 v=[0, 4, 7] loop=0
chip.remove
```

```result
song.tracks[1].patch.chip: removed
```

See also: [`chip.add`](cmd-chip.md#chip-add), [`chip.clear`](cmd-chip.md#chip-clear).

## chip.set

```text
chip.set mac=WHOLE v=LIST [loop=WHOLE] [rel=WHOLE] [mode=WHOLE]
```

Writes a whole macro at once.

Table: Arguments of chip.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mac` | whole number | Yes |  |  | The macro: 0 ARP, 1 PITCH, 2 VOL, 3 DUTY, 4 NOISE, 5 CUBE, 6 CUBE Y, 7 CUBE Z. |
| `v` | list | Yes |  |  | The values, one for each tick, up to 64. |
| `loop` | whole number | No |  |  | The tick that the macro goes back to at its end, counted from 0. Without it, the macro stops on the last value. |
| `rel` | whole number | No |  |  | The tick where it waits while the key is down. Without it, there is no wait. |
| `mode` | whole number | No | 0 or 1 |  | The mode of ARP or PITCH, as in `chip.mode`. Without it, 0. |

Needs: a chip on the sound.

> **Note:** ARP is -24 to 24 semitones. PITCH is -100 to 100 cents. VOL is 0 to 15, and DUTY 0 to 7.

> **Note:** NOISE is 0 for the sound of the voice, 1 for noise, and 2 for a short noise that has a pitch. The three CUBE macros are 0 to 127.

> **Note:** For a WAVE voice, DUTY chooses the drawn wave.

```spl alone
track.select t=1
chip.op k=0 value=1
chip.set mac=0 v=[0, 4, 7] loop=0
```

```result
song.tracks[1].patch.chip.arp.v length: was 0, now 3
song.tracks[1].patch.chip.arp.loop: was -1, now 0
```

See also: [`chip.bar`](cmd-chip.md#chip-bar), [`chip.point`](cmd-chip.md#chip-point), [`chip.op`](cmd-chip.md#chip-op), [Chip sounds and the music driver](../chips.md#a-chord-from-one-voice).

## chip.start

```text
chip.start name=TEXT
```

Loads a ready chip onto the sound, with a chip voice on operator A. It replaces the chip that was there.

Table: Arguments of chip.start

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | `"MAJOR ARP"`, `"MINOR ARP"`, `"DUTY SWEEP"`, `"PLUCK FADE"`, `"NOISE SNARE"`, `"PITCH TOM"`, `"BUZZ BASS"`, `"WAVE BASS"` or `"VIBRATO"`. |

```spl alone
track.select t=1
chip.start name="MAJOR ARP"
```

```result
song.tracks[1].patch.ops[0].type: was "TABLE", now "OSC"
song.tracks[1].patch.ops[0].wave: was 0, now 3
song.tracks[1].patch.chip: added a map
```

See also: [`chip.add`](cmd-chip.md#chip-add), [`chip.set`](cmd-chip.md#chip-set), [`drv.preset`](cmd-chip.md#drv-preset), [Chip sounds and the music driver](../chips.md).

## chip.tick

```text
chip.tick mac=WHOLE d=WHOLE
```

Adds a tick at the end of a macro, a copy of the last one, or removes the last tick.

Table: Arguments of chip.tick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mac` | whole number | Yes |  |  | The macro: 0 ARP, 1 PITCH, 2 VOL, 3 DUTY, 4 NOISE, 5 CUBE, 6 CUBE Y, 7 CUBE Z. |
| `d` | whole number | Yes |  |  | 1 adds a tick, -1 removes one. |

Needs: a chip on the sound. A macro has up to 64 ticks.

```spl alone
track.select t=1
chip.op k=0 value=1
chip.set mac=0 v=[0, 4, 7] loop=0
chip.tick mac=0 d=1
chip.bar mac=0 i=3 value=12
```

```result
song.tracks[1].patch.chip.arp.v[3]: was 7, now 12
```

See also: [`chip.bar`](cmd-chip.md#chip-bar), [`chip.set`](cmd-chip.md#chip-set).

## chip.unplace

```text
chip.unplace i=WHOLE
```

Removes one tick from the three CUBE macros.

Table: Arguments of chip.unplace

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The tick, counted from 0. |

Needs: two ticks or more in the CUBE macros.

```spl alone
track.select t=1
chip.add
chip.place i=0 x=0 y=0 z=0 add=true
chip.place i=1 x=127 y=64 z=0 add=true
chip.unplace i=0
```

```result
song.tracks[1].patch.chip.cube.v length: was 2, now 1
song.tracks[1].patch.chip.cubeY.v length: was 2, now 1
song.tracks[1].patch.chip.cubeZ.v length: was 2, now 1
```

See also: [`chip.place`](cmd-chip.md#chip-place), [`chip.clear`](cmd-chip.md#chip-clear).

## chip.value

```text
chip.value key=TEXT value=NUMBER
```

Sets one value of the chip.

Table: Arguments of chip.value

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  | The setting: `"rate"`, `"sync"`, `"clock"`, `"mix"`, `"buzz"`, `"sq"`, `"semi"`, `"blep"` or `"step"`. |
| `value` | number | Yes | depends on the setting |  | The new value. |

Needs: a chip on the sound.

> **Note:** `rate` is the clock of the macros: 0 is 50 ticks a second, 1 is 60, 2 is 100, and 3 is 200. At 4 it follows the tempo, and `sync` is the ticks in a sixteenth note, 1 to 24.

> **Note:** `clock` chooses how a chip rounds its pitches, 0 to 4. 0 rounds nothing, and with the others high notes go out of tune.

> **Note:** `mix` at 1 adds the voices as a console does, which squeezes them. `blep` at 1 smooths the steps of the triangle and the drawn wave.

> **Note:** `buzz` is the shape of the buzzer, 0 to 7. `sq` is how much a square gates it, 0 to 100.

> **Note:** `semi` is the pitch of that square, -24 to 24 semitones from the note.

> **Note:** `step` at 1 makes the operators on a cube play the nearest frame, with no blend.

```spl alone
track.select t=1
chip.op k=0 value=1
chip.value key="rate" value=1
```

```result
song.tracks[1].patch.chip.rate: was 0, now 1
```

See also: [`chip.ratio`](cmd-chip.md#chip-ratio), [`chip.bus`](cmd-chip.md#chip-bus), [`drv.value`](cmd-chip.md#drv-value).

## chip.voice

```text
chip.voice k=WHOLE value=NUMBER
```

Chooses the chip voice of an operator, or turns it off.

Table: Arguments of chip.voice

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The operator: 0 for A, 1 for B, 2 for C, 3 for D. |
| `value` | number | Yes | 0 OFF, 1 PULSE, 2 TRI, 3 WAVE, 4 NOISE, 5 BUZZ |  | 0 OFF, 1 PULSE, 2 TRI, 3 WAVE, 4 NOISE, 5 BUZZ. |

Needs: a chip on the sound.

```spl alone
track.select t=1
chip.add
chip.voice k=0 value=2
```

```result
song.tracks[1].patch.ops[0].type: was "TABLE", now "OSC"
song.tracks[1].patch.ops[0].wave: was 0, now 1
song.tracks[1].patch.chip.voice[0]: was 0, now 2
```

See also: [`chip.op`](cmd-chip.md#chip-op), [`chip.wram`](cmd-chip.md#chip-wram).

## chip.wander

```text
chip.wander [seed=WHOLE]
```

Writes sixteen ticks into the three CUBE macros that wander through the cube and come back, as a loop.

Table: Arguments of chip.wander

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `seed` | whole number | No |  |  | A number that chooses the walk. The same number gives the same walk. Without it, each use gives another. |

Needs: a chip on the sound.

```spl alone
track.select t=1
chip.add
chip.wander seed=7
```

```result
song.tracks[1].patch.chip.cube.v length: was 0, now 16
song.tracks[1].patch.chip.cube.loop: was -1, now 0
song.tracks[1].patch.chip.cubeY.v length: was 0, now 16
song.tracks[1].patch.chip.cubeY.loop: was -1, now 0
and 2 more changes
```

See also: [`chip.record`](cmd-chip.md#chip-record), [`cube.wander`](cmd-op.md#cube-wander).

## chip.wave

```text
chip.wave w=WHOLE
```

Shows one of the drawn waves, or adds one. The new wave is a copy of the one shown.

Table: Arguments of chip.wave

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `w` | whole number | Yes | 0 to 7 |  | The wave, counted from 0. One past the last adds a wave. |

Needs: a chip on the sound.

```spl alone
track.select t=1
chip.op k=0 value=3
chip.wave w=1
```

```result
song.tracks[1].patch.chip.wram length: was 1, now 2
```

See also: [`chip.wram`](cmd-chip.md#chip-wram), [`chip.set`](cmd-chip.md#chip-set).

## chip.wram

```text
chip.wram i=WHOLE value=NUMBER
```

Sets one step of the drawn wave that the page shows. The wave has 32 steps.

Table: Arguments of chip.wram

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes | 0 to 31 |  | The step of the wave, counted from 0. |
| `value` | number | Yes | 0 to 15 |  | The height. |

Needs: a chip on the sound. It is heard with a WAVE voice.

```spl alone
track.select t=1
chip.op k=0 value=3
for i in range(32)
  chip.wram i=i value=i < 8 ? 15 : 0
end
```

```result
song.tracks[1].patch.ops[0].type: was "TABLE", now "OSC"
song.tracks[1].patch.chip: added a map
```

See also: [`chip.wave`](cmd-chip.md#chip-wave), [`chip.op`](cmd-chip.md#chip-op).

## drv.add

```text
drv.add
```

Gives the sound a driver, with four empty tables. The sound plays as before until a table has a row.

Needs: a sound that has no driver yet.

```spl alone
track.select t=1
drv.add
```

```result
song.tracks[1].patch.drv: added a map
```

See also: [`drv.preset`](cmd-chip.md#drv-preset), [`drv.row.add`](cmd-chip.md#drv-row-add), [`drv.remove`](cmd-chip.md#drv-remove), [Chip sounds and the music driver](../chips.md#the-driver).

## drv.clear

```text
drv.clear tab=WHOLE
```

Deletes every row of a table.

Table: Arguments of drv.clear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `tab` | whole number | Yes |  |  | The table: 0 ARP, 1 WAVE, 2 PULSE, 3 FILTER. |

Needs: a row in the table.

```spl alone
track.select t=1
drv.preset name="CHORD ARP"
drv.clear tab=0
```

```result
song.tracks[1].patch.drv.arp.rows length: was 4, now 0
```

See also: [`drv.row.del`](cmd-chip.md#drv-row-del), [`drv.remove`](cmd-chip.md#drv-remove).

## drv.ops

```text
drv.ops k=WHOLE tab=WHOLE
```

Chooses whether a table changes an operator. The command switches between the two.

Table: Arguments of drv.ops

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes | 0 to 4 |  | The operator: 0 for A to 3 for D, or 4 for every one that the table can change. |
| `tab` | whole number | Yes | 1 or 2 |  | The table: 1 WAVE or 2 PULSE. |

Needs: an operator that plays a plain chip wave, as `chip.op` makes it.

```spl alone
track.select t=1
chip.op k=0 value=1
drv.ops tab=1 k=0
```

```result
song.tracks[1].patch.drv: added a map
```

See also: [`drv.row.add`](cmd-chip.md#drv-row-add), [`chip.op`](cmd-chip.md#chip-op).

## drv.preset

```text
drv.preset name=TEXT
```

Loads a ready driver onto the sound. It replaces the driver that was there.

Table: Arguments of drv.preset

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | `"CHORD ARP"`, `"MINOR ARP"`, `"OCTAVE BOUNCE"`, `"S84 DRUM"`, `"S84 KICK"`, `"PWM SWEEP"`, `"FILTER PLUCK"`, `"FILTER SWEEP"` or `"VIBRATO"`. |

```spl alone
track.select t=1
drv.preset name="CHORD ARP"
```

```result
song.tracks[1].patch.drv: added a map
```

See also: [`drv.add`](cmd-chip.md#drv-add), [`drv.value`](cmd-chip.md#drv-value), [`chip.start`](cmd-chip.md#chip-start).

## drv.remove

```text
drv.remove
```

Removes the driver and its tables from the sound.

Needs: a driver on the sound.

```spl alone
track.select t=1
drv.preset name="CHORD ARP"
drv.remove
```

```result
song.tracks[1].patch.drv: removed
```

See also: [`drv.add`](cmd-chip.md#drv-add), [`drv.clear`](cmd-chip.md#drv-clear).

## drv.row.add

```text
drv.row.add c=WHOLE tab=WHOLE
```

Adds a row to a table, after the selected one. A sound with no driver gets one.

Table: Arguments of drv.row.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `c` | whole number | Yes | 0 to 2 |  | 0 adds a row like the one before it. 1 adds a loop back to the first row. 2 adds an end, which holds the last row. |
| `tab` | whole number | Yes |  |  | The table: 0 ARP, 1 WAVE, 2 PULSE, 3 FILTER. |

Needs: fewer than 32 rows in the table.

```spl alone
track.select t=1
drv.row.add tab=0 c=0
drv.row.add tab=0 c=0
drv.row.value tab=0 i=1 key="v" value=12
drv.row.add tab=0 c=1
```

```result
song.tracks[1].patch.drv.arp.rows length: was 2, now 3
```

See also: [`drv.row.value`](cmd-chip.md#drv-row-value), [`drv.row.del`](cmd-chip.md#drv-row-del), [`drv.preset`](cmd-chip.md#drv-preset).

## drv.row.del

```text
drv.row.del tab=WHOLE
```

Deletes the selected row of a table.

Table: Arguments of drv.row.del

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `tab` | whole number | Yes |  |  | The table: 0 ARP, 1 WAVE, 2 PULSE, 3 FILTER. |

Needs: a row in the table.

```spl alone
track.select t=1
drv.preset name="CHORD ARP"
drv.row.sel tab=0 i=1
drv.row.del tab=0
```

```result
song.tracks[1].patch.drv.arp.rows length: was 4, now 3
```

See also: [`drv.row.add`](cmd-chip.md#drv-row-add), [`drv.clear`](cmd-chip.md#drv-clear).

## drv.row.flag

```text
drv.row.flag bit=WHOLE i=WHOLE
```

Turns a trick of the wave on or off for one row of the WAVE table.

Table: Arguments of drv.row.flag

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bit` | whole number | Yes | 1, 2, 4 or 8 |  | 1 syncs the wave to the operator before. 2 is ring modulation with the operator before. 4 holds the wave at zero. 8 mutes the row while the wave runs on. |
| `i` | whole number | Yes |  |  | The row, counted from 0. |

Needs: a row in the WAVE table.

```spl alone
track.select t=1
chip.op k=0 value=1
drv.row.add tab=1 c=0
drv.row.flag i=0 bit=2
```

```result
song.tracks[1].patch.drv.wave.rows[0].f: was 0, now 2
```

See also: [`drv.row.value`](cmd-chip.md#drv-row-value), [`op.trick`](cmd-op.md#op-trick).

## drv.row.sel

```text
drv.row.sel i=WHOLE tab=WHOLE
```

Selects a row of a table.

Table: Arguments of drv.row.sel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The row, counted from 0. |
| `tab` | whole number | Yes |  |  | The table: 0 ARP, 1 WAVE, 2 PULSE, 3 FILTER. |

Needs: a row in the table.

```spl alone
track.select t=1
drv.preset name="CHORD ARP"
drv.row.sel tab=0 i=1
```

The song does not change.

See also: [`drv.row.add`](cmd-chip.md#drv-row-add), [`drv.row.del`](cmd-chip.md#drv-row-del).

## drv.row.value

```text
drv.row.value i=WHOLE key=TEXT tab=WHOLE value=NUMBER
```

Changes one value of a row.

Table: Arguments of drv.row.value

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The row, counted from 0. |
| `key` | string | Yes |  |  | `"v"` for the value, `"t"` for the number of ticks, `"m"` for the mode, or `"r"` for the resonance in the FILTER table. |
| `tab` | whole number | Yes |  |  | The table: 0 ARP, 1 WAVE, 2 PULSE, 3 FILTER. |
| `value` | number | Yes | depends on the key |  | The new value. |

Needs: a row in the table.

> **Note:** `"t"` is 1 to 64 ticks. `"r"` is 0 to 127, and -1 leaves the resonance as it is.

> **Note:** In ARP, `"v"` is -48 to 48 semitones over the note. With `"m"` at 1, it is a key from 0 to 127.

> **Note:** In WAVE, `"v"` is the number of a wave, and -1 changes nothing.

> **Note:** In PULSE, `"v"` is a width from 0 to 4095, and in FILTER a cutoff from 0 to 127. With `"m"` at 1, it is added on each tick.

> **Note:** In a loop row, `"v"` is the row to go back to.

```spl alone
track.select t=1
drv.preset name="CHORD ARP"
drv.row.value tab=0 i=1 key="v" value=3
```

```result
song.tracks[1].patch.drv.arp.rows[1].v: was 4, now 3
```

See also: [`drv.row.add`](cmd-chip.md#drv-row-add), [`drv.row.flag`](cmd-chip.md#drv-row-flag).

## drv.scroll

```text
drv.scroll d=WHOLE tab=WHOLE
```

Scrolls a table on the page by four rows.

Table: Arguments of drv.scroll

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  | 1 for down, -1 for up. |
| `tab` | whole number | Yes |  |  | The table: 0 ARP, 1 WAVE, 2 PULSE, 3 FILTER. |

Needs: more rows in that direction.

```spl alone
track.select t=1
drv.preset name="CHORD ARP"
drv.scroll tab=0 d=1
```

The song does not change.

See also: [`drv.row.sel`](cmd-chip.md#drv-row-sel).

## drv.value

```text
drv.value key=TEXT value=NUMBER
```

Sets one value of the driver. A sound with no driver gets one.

Table: Arguments of drv.value

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  | The setting, such as `"rate"`, `"speed"`, `"vib.depth"`, `"porta"`, `"hr"` or `"chord"`. |
| `value` | number | Yes | depends on the setting |  | The new value, in the unit of the setting. |

> **Note:** `rate` is the clock: 0 is 50 ticks a second, 1 is 60, 2 is 100, and 3 is 200. At 4 it follows the tempo, and `sync` is the ticks in a sixteenth note, 1 to 24.

> **Note:** `speed` makes every tick faster or slower, 25 to 400 percent. `digi` at 1 plays at sixteen levels, 4 bits.

> **Note:** `vib.depth` is the vibrato, 0 to 400 cents. `vib.speed` is the ticks in one cycle, 2 to 64, and `vib.delay` the ticks before it starts, 0 to 255.

> **Note:** `porta` slides between notes, 0 to 400 cents a tick. `hr` lets go of the note before by 0 to 3 ticks early.

> **Note:** `chord` lets notes struck together take turns on one voice. It is the ticks for each note, 0 to 8, and 0 is off.

```spl alone
track.select t=1
drv.value key="vib.depth" value=30
```

```result
song.tracks[1].patch.drv: added a map
```

See also: [`drv.preset`](cmd-chip.md#drv-preset), [`chip.value`](cmd-chip.md#chip-value).

## Related topics

- [Chip sounds and the music driver](../chips.md)
