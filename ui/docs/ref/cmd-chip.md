# Chip and driver commands

<!-- reference -->

Chip and driver commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`chip.add`](#chip-add) | Give this sound a chip: macros and chip voices. |
| [`chip.bar`](#chip-bar) | Draw the ticks: drag across the bars. |
| [`chip.bus`](#chip-bus) | One console mixer across the tracks that join. |
| [`chip.clear`](#chip-clear) | Clear ARP: no ticks. |
| [`chip.mac`](#chip-mac) | Semitones over the note a tick, or a fixed note: fast arps fake chords. |
| [`chip.mode`](#chip-mode) | Semitones over the note, or a fixed note. |
| [`chip.op`](#chip-op) | Operator A as an old chip channel: pulse, triangle, drawn wave, noise or buzzer. |
| [`chip.place`](#chip-place) | Move the tick's place in the cube: CUBE, CUBE Y and CUBE Z at once. |
| [`chip.point`](#chip-point) | Where the macro goes back to at its end. |
| [`chip.ratio`](#chip-ratio) | The buzzer's period: the note's times this. |
| [`chip.record`](#chip-record) | Where the point went, tick by tick on CUBE, CUBE Y and CUBE Z, looping. |
| [`chip.remove`](#chip-remove) | Take the chip off: the sound plays as before. |
| [`chip.set`](#chip-set) | A whole macro at once, from a script. |
| [`chip.start`](#chip-start) | A chip program. |
| [`chip.tick`](#chip-tick) | A tick more on the macro, as the last. |
| [`chip.unplace`](#chip-unplace) | Take the tick off the cube's path: CUBE, CUBE Y and CUBE Z at once. |
| [`chip.value`](#chip-value) | A chip setting. |
| [`chip.voice`](#chip-voice) | Operator A as a chip voice. |
| [`chip.wander`](#chip-wander) | Sixteen ticks walked out and back on CUBE, CUBE Y and CUBE Z, new each press. |
| [`chip.wave`](#chip-wave) | Show wave 0: DUTY picks it a tick. |
| [`chip.wram`](#chip-wram) | Draw the wave: 32 steps, 0 to 15. |
| [`drv.add`](#drv-add) | Give this sound a driver: four tick tables, all empty. |
| [`drv.clear`](#drv-clear) | Clear the ARP table: no rows. |
| [`drv.ops`](#drv-ops) | The operators it drives. |
| [`drv.preset`](#drv-preset) | A driver program. |
| [`drv.remove`](#drv-remove) | Take the driver off: the sound plays as it did before. |
| [`drv.row.add`](#drv-row-add) | A row after the one picked: a tick of the same. |
| [`drv.row.del`](#drv-row-del) | Delete the row picked. |
| [`drv.row.flag`](#drv-row-flag) | A flag. |
| [`drv.row.sel`](#drv-row-sel) | Row 00 of ARP: click to pick it. |
| [`drv.row.value`](#drv-row-value) | A row setting. |
| [`drv.scroll`](#drv-scroll) | Down the table. |
| [`drv.value`](#drv-value) | A driver setting. |

## chip.add

```text
chip.add
```

Give this sound a chip: macros and chip voices.

See also: [`chip.bar`](cmd-chip.md#chip-bar), [`chip.bus`](cmd-chip.md#chip-bus).

## chip.bar

```text
chip.bar mac=WHOLE i=WHOLE value=NUMBER
```

Draw the ticks: drag across the bars.

Table: Arguments of chip.bar

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mac` | whole number | Yes |  |  |  |
| `i` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`chip.add`](cmd-chip.md#chip-add), [`chip.bus`](cmd-chip.md#chip-bus), [`chip.clear`](cmd-chip.md#chip-clear).

## chip.bus

```text
chip.bus
```

One console mixer across the tracks that join.

See also: [`chip.add`](cmd-chip.md#chip-add), [`chip.bar`](cmd-chip.md#chip-bar), [`chip.clear`](cmd-chip.md#chip-clear), [`chip.mac`](cmd-chip.md#chip-mac).

## chip.clear

```text
chip.clear mac=WHOLE
```

Clear ARP: no ticks.

Table: Arguments of chip.clear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mac` | whole number | Yes |  |  |  |

See also: [`chip.bar`](cmd-chip.md#chip-bar), [`chip.bus`](cmd-chip.md#chip-bus), [`chip.mac`](cmd-chip.md#chip-mac), [`chip.mode`](cmd-chip.md#chip-mode).

## chip.mac

```text
chip.mac mac=WHOLE
```

Semitones over the note a tick, or a fixed note: fast arps fake chords.

Table: Arguments of chip.mac

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mac` | whole number | Yes |  |  |  |

See also: [`chip.bus`](cmd-chip.md#chip-bus), [`chip.clear`](cmd-chip.md#chip-clear), [`chip.mode`](cmd-chip.md#chip-mode), [`chip.op`](cmd-chip.md#chip-op).

## chip.mode

```text
chip.mode mac=WHOLE value=NUMBER
```

Semitones over the note, or a fixed note.

Table: Arguments of chip.mode

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mac` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 1 |  |  |

See also: [`chip.clear`](cmd-chip.md#chip-clear), [`chip.mac`](cmd-chip.md#chip-mac), [`chip.op`](cmd-chip.md#chip-op), [`chip.place`](cmd-chip.md#chip-place).

## chip.op

```text
chip.op k=WHOLE [value=WHOLE]
```

Operator A as an old chip channel: pulse, triangle, drawn wave, noise or buzzer.

Table: Arguments of chip.op

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | No |  |  |  |

See also: [`chip.mac`](cmd-chip.md#chip-mac), [`chip.mode`](cmd-chip.md#chip-mode), [`chip.place`](cmd-chip.md#chip-place), [`chip.point`](cmd-chip.md#chip-point).

## chip.place

```text
chip.place i=WHOLE x=NUMBER y=NUMBER z=NUMBER [add=TRUE]
```

Move the tick's place in the cube: CUBE, CUBE Y and CUBE Z at once.

Table: Arguments of chip.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `x` | number | Yes |  |  |  |
| `y` | number | Yes |  |  |  |
| `z` | number | Yes |  |  |  |
| `add` | true or false | No |  |  |  |

See also: [`chip.mode`](cmd-chip.md#chip-mode), [`chip.op`](cmd-chip.md#chip-op), [`chip.point`](cmd-chip.md#chip-point), [`chip.ratio`](cmd-chip.md#chip-ratio).

## chip.point

```text
chip.point mac=WHOLE key=TEXT value=NUMBER
```

Where the macro goes back to at its end.

Table: Arguments of chip.point

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mac` | whole number | Yes |  |  |  |
| `key` | string | Yes |  |  |  |
| `value` | number | Yes | -1 to -1 |  |  |

See also: [`chip.op`](cmd-chip.md#chip-op), [`chip.place`](cmd-chip.md#chip-place), [`chip.ratio`](cmd-chip.md#chip-ratio), [`chip.record`](cmd-chip.md#chip-record).

## chip.ratio

```text
chip.ratio value=NUMBER
```

The buzzer's period: the note's times this.

Table: Arguments of chip.ratio

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0.125 to 8 | 1 |  |

See also: [`chip.place`](cmd-chip.md#chip-place), [`chip.point`](cmd-chip.md#chip-point), [`chip.record`](cmd-chip.md#chip-record), [`chip.remove`](cmd-chip.md#chip-remove).

## chip.record

```text
chip.record places=LIST
```

Where the point went, tick by tick on CUBE, CUBE Y and CUBE Z, looping.

Table: Arguments of chip.record

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `places` | list | Yes |  |  |  |

See also: [`chip.point`](cmd-chip.md#chip-point), [`chip.ratio`](cmd-chip.md#chip-ratio), [`chip.remove`](cmd-chip.md#chip-remove), [`chip.set`](cmd-chip.md#chip-set).

## chip.remove

```text
chip.remove
```

Take the chip off: the sound plays as before.

See also: [`chip.ratio`](cmd-chip.md#chip-ratio), [`chip.record`](cmd-chip.md#chip-record), [`chip.set`](cmd-chip.md#chip-set), [`chip.start`](cmd-chip.md#chip-start).

## chip.set

```text
chip.set mac=WHOLE v=LIST [loop=WHOLE] [rel=WHOLE] [mode=WHOLE]
```

A whole macro at once, from a script.

Table: Arguments of chip.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mac` | whole number | Yes |  |  |  |
| `v` | list | Yes |  |  |  |
| `loop` | whole number | No |  |  |  |
| `rel` | whole number | No |  |  |  |
| `mode` | whole number | No |  |  |  |

See also: [`chip.record`](cmd-chip.md#chip-record), [`chip.remove`](cmd-chip.md#chip-remove), [`chip.start`](cmd-chip.md#chip-start), [`chip.tick`](cmd-chip.md#chip-tick).

## chip.start

```text
chip.start name=TEXT
```

A chip program.

Table: Arguments of chip.start

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |

See also: [`chip.remove`](cmd-chip.md#chip-remove), [`chip.set`](cmd-chip.md#chip-set), [`chip.tick`](cmd-chip.md#chip-tick), [`chip.unplace`](cmd-chip.md#chip-unplace).

## chip.tick

```text
chip.tick mac=WHOLE d=WHOLE
```

A tick more on the macro, as the last.

Table: Arguments of chip.tick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mac` | whole number | Yes |  |  |  |
| `d` | whole number | Yes |  |  |  |

See also: [`chip.set`](cmd-chip.md#chip-set), [`chip.start`](cmd-chip.md#chip-start), [`chip.unplace`](cmd-chip.md#chip-unplace), [`chip.value`](cmd-chip.md#chip-value).

## chip.unplace

```text
chip.unplace i=WHOLE
```

Take the tick off the cube's path: CUBE, CUBE Y and CUBE Z at once.

Table: Arguments of chip.unplace

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`chip.start`](cmd-chip.md#chip-start), [`chip.tick`](cmd-chip.md#chip-tick), [`chip.value`](cmd-chip.md#chip-value), [`chip.voice`](cmd-chip.md#chip-voice).

## chip.value

```text
chip.value key=TEXT value=NUMBER
```

A chip setting.

Table: Arguments of chip.value

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  |  |
| `value` | number | Yes | 0 to 1 |  |  |

See also: [`chip.tick`](cmd-chip.md#chip-tick), [`chip.unplace`](cmd-chip.md#chip-unplace), [`chip.voice`](cmd-chip.md#chip-voice), [`chip.wander`](cmd-chip.md#chip-wander).

## chip.voice

```text
chip.voice k=WHOLE value=NUMBER
```

Operator A as a chip voice.

Table: Arguments of chip.voice

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 5 |  |  |

See also: [`chip.unplace`](cmd-chip.md#chip-unplace), [`chip.value`](cmd-chip.md#chip-value), [`chip.wander`](cmd-chip.md#chip-wander), [`chip.wave`](cmd-chip.md#chip-wave).

## chip.wander

```text
chip.wander [seed=WHOLE]
```

Sixteen ticks walked out and back on CUBE, CUBE Y and CUBE Z, new each press.

Table: Arguments of chip.wander

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `seed` | whole number | No |  |  |  |

See also: [`chip.value`](cmd-chip.md#chip-value), [`chip.voice`](cmd-chip.md#chip-voice), [`chip.wave`](cmd-chip.md#chip-wave), [`chip.wram`](cmd-chip.md#chip-wram).

## chip.wave

```text
chip.wave w=WHOLE
```

Show wave 0: DUTY picks it a tick.

Table: Arguments of chip.wave

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `w` | whole number | Yes |  |  |  |

See also: [`chip.voice`](cmd-chip.md#chip-voice), [`chip.wander`](cmd-chip.md#chip-wander), [`chip.wram`](cmd-chip.md#chip-wram).

## chip.wram

```text
chip.wram i=WHOLE value=NUMBER
```

Draw the wave: 32 steps, 0 to 15.

Table: Arguments of chip.wram

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`chip.wander`](cmd-chip.md#chip-wander), [`chip.wave`](cmd-chip.md#chip-wave).

## drv.add

```text
drv.add
```

Give this sound a driver: four tick tables, all empty.

See also: [`drv.clear`](cmd-chip.md#drv-clear), [`drv.ops`](cmd-chip.md#drv-ops).

## drv.clear

```text
drv.clear tab=WHOLE
```

Clear the ARP table: no rows.

Table: Arguments of drv.clear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `tab` | whole number | Yes |  |  |  |

See also: [`drv.add`](cmd-chip.md#drv-add), [`drv.ops`](cmd-chip.md#drv-ops), [`drv.preset`](cmd-chip.md#drv-preset).

## drv.ops

```text
drv.ops k=WHOLE tab=WHOLE
```

The operators it drives.

Table: Arguments of drv.ops

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `tab` | whole number | Yes |  |  |  |

See also: [`drv.add`](cmd-chip.md#drv-add), [`drv.clear`](cmd-chip.md#drv-clear), [`drv.preset`](cmd-chip.md#drv-preset), [`drv.remove`](cmd-chip.md#drv-remove).

## drv.preset

```text
drv.preset name=TEXT
```

A driver program.

Table: Arguments of drv.preset

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |

See also: [`drv.clear`](cmd-chip.md#drv-clear), [`drv.ops`](cmd-chip.md#drv-ops), [`drv.remove`](cmd-chip.md#drv-remove), [`drv.row.add`](cmd-chip.md#drv-row-add).

## drv.remove

```text
drv.remove
```

Take the driver off: the sound plays as it did before.

See also: [`drv.ops`](cmd-chip.md#drv-ops), [`drv.preset`](cmd-chip.md#drv-preset), [`drv.row.add`](cmd-chip.md#drv-row-add), [`drv.row.del`](cmd-chip.md#drv-row-del).

## drv.row.add

```text
drv.row.add c=WHOLE tab=WHOLE
```

A row after the one picked: a tick of the same.

Table: Arguments of drv.row.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `c` | whole number | Yes |  |  |  |
| `tab` | whole number | Yes |  |  |  |

See also: [`drv.row.del`](cmd-chip.md#drv-row-del), [`drv.row.flag`](cmd-chip.md#drv-row-flag).

## drv.row.del

```text
drv.row.del tab=WHOLE
```

Delete the row picked.

Table: Arguments of drv.row.del

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `tab` | whole number | Yes |  |  |  |

See also: [`drv.row.add`](cmd-chip.md#drv-row-add), [`drv.row.flag`](cmd-chip.md#drv-row-flag), [`drv.row.sel`](cmd-chip.md#drv-row-sel).

## drv.row.flag

```text
drv.row.flag bit=WHOLE i=WHOLE
```

A flag.

Table: Arguments of drv.row.flag

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bit` | whole number | Yes |  |  |  |
| `i` | whole number | Yes |  |  |  |

See also: [`drv.row.add`](cmd-chip.md#drv-row-add), [`drv.row.del`](cmd-chip.md#drv-row-del), [`drv.row.sel`](cmd-chip.md#drv-row-sel), [`drv.row.value`](cmd-chip.md#drv-row-value).

## drv.row.sel

```text
drv.row.sel i=WHOLE tab=WHOLE
```

Row 00 of ARP: click to pick it.

Table: Arguments of drv.row.sel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `tab` | whole number | Yes |  |  |  |

See also: [`drv.row.del`](cmd-chip.md#drv-row-del), [`drv.row.flag`](cmd-chip.md#drv-row-flag), [`drv.row.value`](cmd-chip.md#drv-row-value).

## drv.row.value

```text
drv.row.value i=WHOLE key=TEXT tab=WHOLE value=NUMBER
```

A row setting.

Table: Arguments of drv.row.value

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `key` | string | Yes |  |  |  |
| `tab` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`drv.row.flag`](cmd-chip.md#drv-row-flag), [`drv.row.sel`](cmd-chip.md#drv-row-sel).

## drv.scroll

```text
drv.scroll d=WHOLE tab=WHOLE
```

Down the table.

Table: Arguments of drv.scroll

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  |  |
| `tab` | whole number | Yes |  |  |  |

See also: [`drv.row.sel`](cmd-chip.md#drv-row-sel), [`drv.row.value`](cmd-chip.md#drv-row-value), [`drv.value`](cmd-chip.md#drv-value).

## drv.value

```text
drv.value key=TEXT value=NUMBER
```

A driver setting.

Table: Arguments of drv.value

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  |  |
| `value` | number | Yes | 0 to 1 |  |  |

See also: [`drv.row.value`](cmd-chip.md#drv-row-value), [`drv.scroll`](cmd-chip.md#drv-scroll).
