# Insert commands

<!-- reference -->

An insert is an effect in the path of one track, pad, group or loop. All of the sound goes through it, one insert after another. These commands add inserts, set them, and move them between tracks.

A track, a drum pad, a group and a loop each have 3 places for inserts, `slot` 0, 1 and 2. The sound goes through them in that order.

Say whose insert you mean in every command, even for the selected track:

| Give | To act on |
| --- | --- |
| `t=2` | a track |
| `t=0 pad=3` | one pad of a drum track |
| `g=0` | a group |
| `loss=0` | one of the 4 loops |

Give the `slot` too, in every command but `insert.add`. There are 60 kinds of insert, and [the list of inserts](ref-inserts.md) shows what each one does and its settings.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`insert.add`](#insert-add) | Adds an insert after the ones that are already there. |
| [`insert.bypass`](#insert-bypass) | Turns an insert off, or on again. |
| [`insert.copy`](#insert-copy) | Copies an insert to another place or another track. |
| [`insert.duration`](#insert-duration) | Sets the length of the loop in a TAPE LOOP insert to a note length. |
| [`insert.fir`](#insert-fir) | Sets one of the 8 numbers that shape the tone of a FIR ECHO. |
| [`insert.gate`](#insert-gate) | Turns one step of a gate on or off. |
| [`insert.key`](#insert-key) | Chooses the sound that controls an insert, such as the kick drum that makes a compressor turn the bass down. |
| [`insert.keyHp`](#insert-keyhp) | Takes the low sounds out of the control sound of an insert, so that bass does not set it off. |
| [`insert.lay`](#insert-lay) | Moves the first three settings of an insert along a path that the song keeps. |
| [`insert.mix`](#insert-mix) | Sets how much of the effect you hear against the sound that came in. |
| [`insert.mode`](#insert-mode) | Chooses the mode of an insert that has several, such as low pass or high pass for a FILTER. |
| [`insert.move`](#insert-move) | Moves an insert to another place or another track. |
| [`insert.param`](#insert-param) | Sets one setting of an insert. |
| [`insert.path`](#insert-path) | Moves the first three settings of an insert along a path in each pass of the pattern. |
| [`insert.prog`](#insert-prog) | Chooses the design that a USER insert runs. |
| [`insert.program`](#insert-program) | Plays a track through an effect written in SPL. |
| [`insert.remove`](#insert-remove) | Takes an insert out. |
| [`insert.type`](#insert-type) | Changes an insert to another kind in the same place. |
| [`insert.wander`](#insert-wander) | Moves the first three settings of an insert along a random path, once in each pass of the pattern. |

## insert.add

```text
insert.add [t=WHOLE] type=TEXT [slot=WHOLE] [pad=WHOLE] [g=WHOLE] [loss=WHOLE]
```

Adds an insert after the ones that are already there.

Table: Arguments of insert.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | No |  |  | The track, counted from 0. |
| `type` | string | Yes |  |  | The kind of insert, such as `"COMPRESSOR"` or `"TAPE ECHO"`. |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `g` | whole number | No |  |  | A group, counted from 0, in place of a track. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

Errors: No track, group or loop is named. The message is SAY WHICH TRACK: T=2. All 3 places are full.

> **Note:** A pad cannot have a CHOPPER.

```spl alone
insert.add t=2 type="TAPE ECHO"
insert.mix t=2 slot=0 value=45
```

```result
song.tracks[2].inserts[0].mix: was 30, now 45
```

See also: [`insert.type`](cmd-insert.md#insert-type), [`insert.param`](cmd-insert.md#insert-param), [`insert.remove`](cmd-insert.md#insert-remove), [The effects rack](../effects-rack.md).

## insert.bypass

```text
insert.bypass [slot=WHOLE] [t=WHOLE] [pad=WHOLE] [g=WHOLE] [loss=WHOLE]
```

Turns an insert off, or on again. Its settings stay.

Table: Arguments of insert.bypass

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `t` | whole number | No |  |  | The track, counted from 0. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `g` | whole number | No |  |  | A group, counted from 0, in place of a track. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

```spl alone
insert.add t=2 type="PHASER"
insert.bypass t=2 slot=0
```

```result
song.tracks[2].inserts[0].on: was 1, now 0
```

See also: [`insert.mix`](cmd-insert.md#insert-mix), [`insert.remove`](cmd-insert.md#insert-remove).

## insert.copy

```text
insert.copy [slot=WHOLE] [t=WHOLE] [to=WHOLE] [toT=WHOLE] [pad=WHOLE] [g=WHOLE]
```

Copies an insert to another place or another track.

Table: Arguments of insert.copy

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `t` | whole number | No |  |  | The track, counted from 0. |
| `to` | whole number | No |  |  | The place for the copy, counted from 0. Without it, the copy goes after the last insert. |
| `toT` | whole number | No |  |  | The track for the copy, counted from 0. Without it, the copy stays on the same track. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `g` | whole number | No |  |  | A group, counted from 0, in place of a track. |

```spl alone
insert.add t=2 type="ENSEMBLE"
insert.param t=2 slot=0 k=1 value=70
insert.copy t=2 slot=0 toT=3
```

```result
song.tracks[3].inserts length: was 0, now 1
```

See also: [`insert.move`](cmd-insert.md#insert-move), [`insert.add`](cmd-insert.md#insert-add).

## insert.duration

```text
insert.duration [t=WHOLE] [pad=WHOLE] [g=WHOLE] slot=WHOLE value=WHOLE
```

Sets the length of the loop in a TAPE LOOP insert to a note length.

Table: Arguments of insert.duration

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | No |  |  | The track, counted from 0. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `g` | whole number | No |  |  | A group, counted from 0, in place of a track. |
| `slot` | whole number | Yes |  |  | The insert, counted from 0: 0, 1 or 2. |
| `value` | whole number | Yes |  |  | The length: a name such as `"1/8"`, `"1 beat"` or `"1 bar"`, or a number of steps from 1 to 16, where 4 steps are a beat. The value 0 sets the length in milliseconds with the LENGTH knob. |

Needs: a TAPE LOOP insert, from `studio.put`.

```spl alone
studio.put name="TAPE LOOP" t=2
insert.duration t=2 slot=0 value="3 beats"
```

```result
song.micro[0].knobs[0]: was "LENGTH", now "BEATS"
song.micro[0].lines[0]: was 1.6, now 6.4
song.micro[0].init length: was 14, now 16
song.micro[0].code length: was 51, now 53
and 5 more changes
```

See also: [`studio.put`](cmd-room.md#studio-put), [`insert.param`](cmd-insert.md#insert-param).

## insert.fir

```text
insert.fir k=WHOLE [slot=WHOLE] [t=WHOLE] value=WHOLE [pad=WHOLE] [g=WHOLE] [loss=WHOLE]
```

Sets one of the 8 numbers that shape the tone of a FIR ECHO. The mode becomes OWN.

Table: Arguments of insert.fir

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The number to set, counted from 0 to 7. |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `t` | whole number | No |  |  | The track, counted from 0. |
| `value` | whole number | Yes |  |  | The value, from -128 to 127. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `g` | whole number | No |  |  | A group, counted from 0, in place of a track. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

Needs: a FIR ECHO.

```spl alone
insert.add t=2 type="FIR ECHO"
insert.fir t=2 slot=0 k=0 value=90
```

```result
song.tracks[2].inserts[0].mode: was 0, now 5
song.tracks[2].inserts[0].fir: added [90,0,0,0,0,0,0,0]
```

See also: [`insert.mode`](cmd-insert.md#insert-mode).

## insert.gate

```text
insert.gate k=WHOLE [slot=WHOLE] [t=WHOLE] [pad=WHOLE] [g=WHOLE] [loss=WHOLE]
```

Turns one step of a gate on or off. The 16 steps make the rhythm that the sound is cut to.

Table: Arguments of insert.gate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The step, counted from 0 to 15. |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `t` | whole number | No |  |  | The track, counted from 0. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `g` | whole number | No |  |  | A group, counted from 0, in place of a track. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

Needs: an insert with steps, such as a TRANCE GATE.

```spl alone
insert.add t=3 type="TRANCE GATE"
insert.gate t=3 slot=0 k=1
insert.gate t=3 slot=0 k=5
```

```result
song.tracks[3].inserts[0].steps: was 65533, now 65501
```

See also: [`insert.param`](cmd-insert.md#insert-param), [The effects rack](../effects-rack.md).

## insert.key

```text
insert.key [slot=WHOLE] [t=WHOLE] value=WHOLE [pad=WHOLE] [g=WHOLE]
```

Chooses the sound that controls an insert, such as the kick drum that makes a compressor turn the bass down.

Table: Arguments of insert.key

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `t` | whole number | No |  |  | The track, counted from 0. |
| `value` | whole number | Yes | 0 to the end of the list |  | The control sound. 0 is none, so the insert uses its own sound. The numbers from 1 are the other tracks, and the pads of drum tracks, in the order of the song. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `g` | whole number | No |  |  | A group, counted from 0, in place of a track. |

Needs: an insert that has a control input, such as a COMPRESSOR, NOISE GATE or VOCODER.

```spl alone
insert.add t=1 type="COMPRESSOR"
insert.key t=1 slot=0 value=1
say song.tracks[1].inserts[0].key
```

```result
0
```

See also: [`insert.keyHp`](cmd-insert.md#insert-keyhp), [`insert.param`](cmd-insert.md#insert-param), [Mixing](../mixing.md).

## insert.keyHp

```text
insert.keyHp [slot=WHOLE] [t=WHOLE] value=WHOLE [pad=WHOLE] [g=WHOLE]
```

Takes the low sounds out of the control sound of an insert, so that bass does not set it off. What you hear does not lose its bass.

Table: Arguments of insert.keyHp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `t` | whole number | No |  |  | The track, counted from 0. |
| `value` | whole number | Yes |  |  | The strength of the filter, from 0 to 127. 0 is no filter. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `g` | whole number | No |  |  | A group, counted from 0, in place of a track. |

Needs: an insert with a control input that measures how loud the sound is, such as a COMPRESSOR.

```spl alone
insert.add t=2 type="COMPRESSOR"
insert.keyHp t=2 slot=0 value=50
```

```result
song.tracks[2].inserts[0].keyHp: added 50
```

See also: [`insert.key`](cmd-insert.md#insert-key).

## insert.lay

```text
insert.lay t=WHOLE slot=WHOLE i=WHOLE
```

Moves the first three settings of an insert along a path that the song keeps.

Table: Arguments of insert.lay

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  | The track, counted from 0. |
| `slot` | whole number | Yes |  |  | The insert, counted from 0: 0, 1 or 2. |
| `i` | whole number | Yes |  |  | The path in the song's list, counted from 0. |

Needs: a path in the song, and an insert on a track with at least 3 settings.

```spl alone
prog.keep p=0
insert.add t=2 type="FILTER"
insert.lay t=2 slot=0 i=0
```

```result
song.tracks[2].patterns[0].lanes length: was 0, now 3
```

See also: [`insert.path`](cmd-insert.md#insert-path), [`prog.keep`](cmd-chord.md#prog-keep), [Cubes](../cubes.md).

## insert.mix

```text
insert.mix [slot=WHOLE] [t=WHOLE] value=WHOLE [pad=WHOLE] [g=WHOLE] [loss=WHOLE]
```

Sets how much of the effect you hear against the sound that came in.

Table: Arguments of insert.mix

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `t` | whole number | No |  |  | The track, counted from 0. |
| `value` | whole number | Yes |  |  | The amount in percent. At 0 the insert makes no change, and at 100 only the effect sounds. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `g` | whole number | No |  |  | A group, counted from 0, in place of a track. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

```spl alone
insert.add t=2 type="HALL"
insert.mix t=2 slot=0 value=25
```

```result
song.tracks[2].inserts[0].mix: was 30, now 25
```

See also: [`insert.param`](cmd-insert.md#insert-param), [`insert.bypass`](cmd-insert.md#insert-bypass).

## insert.mode

```text
insert.mode [slot=WHOLE] [t=WHOLE] value=WHOLE [pad=WHOLE] [g=WHOLE] [loss=WHOLE]
```

Chooses the mode of an insert that has several, such as low pass or high pass for a FILTER.

Table: Arguments of insert.mode

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `t` | whole number | No |  |  | The track, counted from 0. |
| `value` | whole number | Yes |  |  | The mode, by name or by its place in the list, counted from 0. For a FILTER, 0 is LOW, 1 is BAND and 2 is HIGH. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `g` | whole number | No |  |  | A group, counted from 0, in place of a track. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

Needs: a FILTER, MULTIMODE, CONVOLVER, FIR ECHO or BBD, or another insert with modes.

```spl alone
insert.add t=2 type="FILTER"
insert.mode t=2 slot=0 value="HIGH"
```

```result
song.tracks[2].inserts[0].mode: was 0, now 2
```

See also: [`insert.param`](cmd-insert.md#insert-param), [`insert.fir`](cmd-insert.md#insert-fir).

## insert.move

```text
insert.move [slot=WHOLE] [t=WHOLE] [to=WHOLE] [toT=WHOLE] [pad=WHOLE] [g=WHOLE]
```

Moves an insert to another place or another track. The order matters: a DRIVE before an ECHO does not sound like a DRIVE after it.

Table: Arguments of insert.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `t` | whole number | No |  |  | The track, counted from 0. |
| `to` | whole number | No |  |  | The new place, counted from 0. Without it, the insert goes after the last one. |
| `toT` | whole number | No |  |  | The new track, counted from 0. Without it, the insert stays on the same track. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `g` | whole number | No |  |  | A group, counted from 0, in place of a track. |

```spl alone
insert.add t=2 type="ECHO"
insert.add t=2 type="DRIVE"
insert.move t=2 slot=1 to=0
```

```result
song.tracks[2].inserts[0].type: was "ECHO", now "DRIVE"
song.tracks[2].inserts[0].p[0]: was 5, now 40
song.tracks[2].inserts[0].p[1]: was 35, now 60
song.tracks[2].inserts[0].p[2]: was 60, now 20
and 8 more changes
```

See also: [`insert.copy`](cmd-insert.md#insert-copy), [The effects rack](../effects-rack.md).

## insert.param

```text
insert.param k=WHOLE [slot=WHOLE] [t=WHOLE] value=WHOLE [pad=WHOLE] [g=WHOLE] [loss=WHOLE]
```

Sets one setting of an insert.

Table: Arguments of insert.param

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The setting, counted from 0 in the order of [its entry](ref-inserts.md). For a COMPRESSOR, 0 is THRESHOLD and 1 is RATIO. |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `t` | whole number | No |  |  | The track, counted from 0. |
| `value` | whole number | Yes | depends on the setting |  | The value. Most settings go from 0 to 100. A setting that is a list of choices takes the place in the list, counted from 0. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `g` | whole number | No |  |  | A group, counted from 0, in place of a track. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

```spl alone
insert.add t=1 type="COMPRESSOR"
insert.param t=1 slot=0 k=0 value=40
insert.param t=1 slot=0 k=1 value=60
```

```result
song.tracks[1].inserts[0].p[1]: was 46, now 60
```

See also: [`insert.mix`](cmd-insert.md#insert-mix), [`insert.mode`](cmd-insert.md#insert-mode), [`insert.path`](cmd-insert.md#insert-path).

## insert.path

```text
insert.path t=WHOLE slot=WHOLE places=LIST
```

Moves the first three settings of an insert along a path in each pass of the pattern. The movement is 3 lanes in the pattern.

Table: Arguments of insert.path

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  | The track, counted from 0. |
| `slot` | whole number | Yes |  |  | The insert, counted from 0: 0, 1 or 2. |
| `places` | list | Yes |  |  | A list of at least 2 places, `{x, y, z, t}`. The `x`, `y` and `z` set the first, second and third settings, from 0 to 127. The `t` is the time in milliseconds. |

Needs: an insert on a track, with at least 3 settings.

```spl alone
insert.add t=2 type="FILTER"
insert.path t=2 slot=0 places=[{x: 20, y: 30, z: 0, t: 0}, {x: 110, y: 80, z: 40, t: 1000}, {x: 20, y: 30, z: 0, t: 2000}]
```

```result
song.tracks[2].patterns[0].lanes length: was 0, now 3
```

See also: [`insert.wander`](cmd-insert.md#insert-wander), [`insert.lay`](cmd-insert.md#insert-lay), [Cubes](../cubes.md).

## insert.prog

```text
insert.prog [slot=WHOLE] [t=WHOLE] value=WHOLE [pad=WHOLE] [g=WHOLE] [loss=WHOLE]
```

Chooses the design that a USER insert runs. A design is an effect made with the `design` commands or an [`effect` block](../effects.md).

Table: Arguments of insert.prog

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `t` | whole number | No |  |  | The track, counted from 0. |
| `value` | whole number | Yes |  |  | The design in the song, counted from 0. The value -1 is none, and the sound goes through with no change. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `g` | whole number | No |  |  | A group, counted from 0, in place of a track. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

Needs: a USER insert.

```spl alone
design.new factory=0
insert.add t=2 type="USER"
insert.prog t=2 slot=0 value=-1
```

```result
song.tracks[2].inserts[0].prog: was 0, now -1
```

See also: [`studio.put`](cmd-room.md#studio-put), [`insert.add`](cmd-insert.md#insert-add).

## insert.program

```text
insert.program prog=WHOLE|MAP [t=WHOLE] [slot=WHOLE] [p=LIST] [g=WHOLE] [loss=WHOLE]
```

Plays a track through an effect written in SPL. The effect goes in the first empty place, or the one named.

Table: Arguments of insert.program

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `prog` | whole number or map | Yes |  |  | The program: the number of one of the song's designs, or the whole program as a map. |
| `t` | whole number | No |  |  | The track, counted from 0. |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `p` | list | No | 0 to 127 for each |  | Its knobs, each 0 to 127. Without them, the ones the program starts with. |
| `g` | whole number | No |  |  | A group, counted from 0, in place of a track. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

Needs: a design that is a working music effect. Changes: the inserts, and the programs of the song when `prog` is a map.

Errors: `insert.program REFUSED` when no track, group or loop is named, the program is not a music effect, all 3 places are full, or the song holds 64 programs.

```spl alone
design.new factory=0
insert.program t=2 prog=0 p=[40, 50, 60, 70]
say song.tracks[2].inserts[0].type
```

```result
USER
```

See also: [`insert.add`](cmd-insert.md#insert-add), [`design.new`](cmd-design.md#design-new).

## insert.remove

```text
insert.remove [slot=WHOLE] [t=WHOLE] [keep=TRUE] [pad=WHOLE] [g=WHOLE] [loss=WHOLE]
```

Takes an insert out. The ones after it move up a place.

Table: Arguments of insert.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `t` | whole number | No |  |  | The track, counted from 0. |
| `keep` | true or false | No |  |  | `true` leaves the place empty, so the inserts after it stay where they are. Without it, they move up. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `g` | whole number | No |  |  | A group, counted from 0, in place of a track. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

```spl alone
insert.add t=2 type="DRIVE"
insert.remove t=2 slot=0
```

```result
song.tracks[2].inserts length: was 1, now 0
```

See also: [`insert.bypass`](cmd-insert.md#insert-bypass), [`insert.move`](cmd-insert.md#insert-move).

## insert.type

```text
insert.type [slot=WHOLE] [t=WHOLE] value=WHOLE|TEXT [pad=WHOLE] [g=WHOLE] [loss=WHOLE]
```

Changes an insert to another kind in the same place. It keeps its mix, and its other settings go back to the start.

Table: Arguments of insert.type

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `t` | whole number | No |  |  | The track, counted from 0. |
| `value` | whole number or string | Yes |  |  | The new kind, by name or by its place in the list, counted from 0. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `g` | whole number | No |  |  | A group, counted from 0, in place of a track. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

```spl alone
insert.add t=1 type="DRIVE"
insert.type t=1 slot=0 value="FUZZ"
```

```result
song.tracks[1].inserts[0].type: was "DRIVE", now "FUZZ"
song.tracks[1].inserts[0].p[0]: was 40, now 70
song.tracks[1].inserts[0].p[1]: was 60, now 50
song.tracks[1].inserts[0].p[2]: was 20, now 30
```

See also: [`insert.add`](cmd-insert.md#insert-add), [`insert.param`](cmd-insert.md#insert-param).

## insert.wander

```text
insert.wander t=WHOLE slot=WHOLE [seed=WHOLE]
```

Moves the first three settings of an insert along a random path, once in each pass of the pattern.

Table: Arguments of insert.wander

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  | The track, counted from 0. |
| `slot` | whole number | Yes |  |  | The insert, counted from 0: 0, 1 or 2. |
| `seed` | whole number | No |  |  | A number that chooses the path. The same seed gives the same path, and without it each call gives a new one. |

Needs: an insert on a track, with at least 3 settings.

```spl alone
insert.add t=2 type="PHASER"
insert.wander t=2 slot=0 seed=8
```

```result
song.tracks[2].patterns[0].lanes length: was 0, now 3
```

See also: [`insert.path`](cmd-insert.md#insert-path), [`insert.lay`](cmd-insert.md#insert-lay).

## Related topics

- [The effects rack](../effects-rack.md)
- [Mixing](../mixing.md)
- [The effect block](../effects.md)
