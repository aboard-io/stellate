# Insert commands

<!-- reference -->

An insert is an effect in the path of one track, pad, bus or loop. All of the sound goes through it, one insert after another. These commands add inserts, set them, and move them between tracks.

A track, a drum pad, a bus and a loop each have places for inserts, `slot` 0, 1 and so on. The sound goes through them in that order.

Say whose insert you mean in every command, even for the selected track:

| Give | To act on |
| --- | --- |
| `t=2` | a track |
| `t=0 pad=3` | one pad of a drum track |
| `g=0` | a bus, or the master with `g=-1` |
| `loss=0` | one of the 4 loops |

For `insert.` commands other than `insert.add`, give the `slot` too. The aquarium, weather and post office commands find their own insert. [The list of inserts](ref-inserts.md) shows what each one does and its settings.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`aquarium.set`](#aquarium-set) | Sets one control of the first aquarium that is on. |
| [`aquarium.tap`](#aquarium-tap) | Rings the glass of the first aquarium that is on. |
| [`aquarium.use`](#aquarium-use) | Adds AQUARIUM to a track or switches it on. |
| [`insert.add`](#insert-add) | Adds an insert after the ones that are already there. |
| [`insert.bypass`](#insert-bypass) | Turns an insert off, or on again. |
| [`insert.copy`](#insert-copy) | Copies an insert to another place or another track. |
| [`insert.div`](#insert-div) | Sets the note length for the time or the rate of an effect, and turns its sync on. |
| [`insert.duration`](#insert-duration) | Sets the length of the loop in a TAPE LOOP insert to a note length. |
| [`insert.fir`](#insert-fir) | Sets one of the 8 numbers that shape the tone of a FIR ECHO. |
| [`insert.gate`](#insert-gate) | Turns one step of a gate on or off. |
| [`insert.key`](#insert-key) | Chooses the sound that controls an insert, such as the kick drum that makes a compressor turn the bass down. |
| [`insert.keyHp`](#insert-keyhp) | Takes the low sounds out of the control sound of an insert, so that bass does not set it off. |
| [`insert.lay`](#insert-lay) | Moves the first three settings of an insert along a path that the song keeps. |
| [`insert.makeRoom`](#insert-makeroom) | Dips a track each time that another track hits, so that the other is heard. |
| [`insert.mix`](#insert-mix) | Sets how much of the effect you hear against the sound that came in. |
| [`insert.mode`](#insert-mode) | Chooses the mode of an insert that has several, such as low pass or high pass for a FILTER. |
| [`insert.move`](#insert-move) | Moves an insert to another place or another track. |
| [`insert.param`](#insert-param) | Sets one setting of an insert. |
| [`insert.path`](#insert-path) | Moves the first three settings of an insert along a path in each pass of the pattern. |
| [`insert.prog`](#insert-prog) | Chooses the design that a USER insert runs. |
| [`insert.program`](#insert-program) | Plays a track through an effect written in SPL. |
| [`insert.remove`](#insert-remove) | Takes an insert out. |
| [`insert.row`](#insert-row) | The steps of one lane: a number, or . for a rest; ?60 by chance, _ tied to the next, / gliding to it. |
| [`insert.sync`](#insert-sync) | Turns tempo sync on or off for an echo, or for an effect that turns. |
| [`insert.type`](#insert-type) | Changes an insert to another kind in the same place. |
| [`insert.wander`](#insert-wander) | Moves the first three settings of an insert along a random path, once in each pass of the pattern. |
| [`moth.lamp`](#moth-lamp) | Leads the first working moth to a frequency. |
| [`moth.set`](#moth-set) | Adjusts the first working moth. |
| [`moth.use`](#moth-use) | Adds MOTH or switches it on. |
| [`notice.hear`](#notice-hear) | Plays what was listened to round and round, apart from the song. |
| [`notice.listen`](#notice-listen) | Listens to some bars of a track for hits, for [Advance Notice](#lab:advance-notice). |
| [`notice.live`](#notice-live) | Adds the insert ADVANCE NOTICE to a track with the settings of the room. |
| [`notice.print`](#notice-print) | Works out the shadow of a track and puts it on an audio track of its own, beside the hits. |
| [`notice.set`](#notice-set) | Changes one setting of the shadow. |
| [`notice.stop`](#notice-stop) | Stops what `notice.hear` plays. |
| [`notice.use`](#notice-use) | Changes the settings to those of a shadow for a job. |
| [`post.bell`](#post-bell) | Rings the bell on the counter. |
| [`post.do`](#post-do) | Makes one of the six mistakes now, whatever MISTAKES is set to. |
| [`post.move`](#post-move) | Moves what is in one pigeonhole to another, which changes when it is heard and from which side. |
| [`post.nextDoor`](#post-nextdoor) | Chooses the track whose instrument plays the notes that are left with the wrong neighbour. |
| [`post.put`](#post-put) | Puts a copy of the newest note in a pigeonhole. |
| [`post.snail`](#post-snail) | Puts the snail in a pigeonhole, where it eats the highs of what it finds. |
| [`post.use`](#post-use) | Opens a post office on a track: an insert called POST OFFICE that delivers every note later, in time with the song. |
| [`weather.set`](#weather-set) | Sets one control of the weather on a track. |
| [`weather.umbrella`](#weather-umbrella) | Holds the umbrella over one boot, so that new rain sounds on the other side. |
| [`weather.use`](#weather-use) | Puts the weather on a track: an insert called WEATHER. |

## aquarium.set

```text
aquarium.set [track=WHOLE] key=TEXT value=WHOLE
```

Sets one control of the first aquarium that is on. If all are off, sets the first one.

Table: Arguments of aquarium.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the selected track. |
| `key` | string | Yes |  |  | Choose `sink`, `bubbles`, `hunger`, `water` or `mix`. |
| `value` | whole number | Yes |  |  | A whole number from 0 to 100. |

Needs: an AQUARIUM on the track. Changes: the insert.

```spl alone
aquarium.use track=0
aquarium.set track=0 key="sink" value=60
```

```result
song.tracks[0].inserts[0].p[0]: was 28, now 60
```

See also: [`aquarium.use`](cmd-insert.md#aquarium-use), [`insert.param`](cmd-insert.md#insert-param).

## aquarium.tap

```text
aquarium.tap [track=WHOLE]
```

Rings the glass of the first aquarium that is on. The fish dive and the echoes bend down. A tap leaves the song unchanged.

Table: Arguments of aquarium.tap

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the selected track. |

Needs: a track with AQUARIUM switched on.

```spl alone
aquarium.use track=0
aquarium.tap track=0
```

The song does not change.

See also: [`aquarium.use`](cmd-insert.md#aquarium-use), [`aquarium.set`](cmd-insert.md#aquarium-set).

## aquarium.use

```text
aquarium.use [track=WHOLE] [preset=TEXT]
```

Adds AQUARIUM to a track or switches it on. A preset sets all the controls.

Table: Arguments of aquarium.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the selected track. |
| `preset` | string | No |  |  | Choose `shallows`, `cathedral`, `soda` or `feeding`. Leave it out to keep the settings or start a new tank in the shallows. |

Needs: a free place or an AQUARIUM on the track. Changes: the inserts on the track.

```spl alone
aquarium.use track=0 preset="feeding"
```

```result
song.tracks[0].inserts length: was 0, now 1
```

See also: [`aquarium.set`](cmd-insert.md#aquarium-set), [`aquarium.tap`](cmd-insert.md#aquarium-tap), [`AQUARIUM`](ref-inserts.md#aquarium).

## insert.add

```text
insert.add [track=WHOLE] type=TEXT [slot=WHOLE] [pad=WHOLE] [bus=WHOLE] [loss=WHOLE]
```

Adds an insert after the ones that are already there.

Table: Arguments of insert.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `type` | string | Yes |  |  | The kind of insert, such as `"COMPRESSOR"` or `"TAPE ECHO"`. |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `bus` | whole number | No |  |  | A bus, counted from 0, in place of a track. -1 is the master. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

Errors: No track, bus or loop is named. The message is SAY WHICH TRACK: T=2. All 3 places are full.

> **Note:** A pad cannot have a CHOPPER.

```spl alone
insert.add track=2 type="TAPE ECHO"
insert.mix track=2 slot=0 value=45
```

```result
song.tracks[2].inserts[0].mix: was 30, now 45
```

See also: [`insert.type`](cmd-insert.md#insert-type), [`insert.param`](cmd-insert.md#insert-param), [`insert.remove`](cmd-insert.md#insert-remove), [The effects rack](../effects-rack.md).

## insert.bypass

```text
insert.bypass [slot=WHOLE] [track=WHOLE] [pad=WHOLE] [bus=WHOLE] [loss=WHOLE]
```

Turns an insert off, or on again. Its settings stay.

Table: Arguments of insert.bypass

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `bus` | whole number | No |  |  | A bus, counted from 0, in place of a track. -1 is the master. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

```spl alone
insert.add track=2 type="PHASER"
insert.bypass track=2 slot=0
```

```result
song.tracks[2].inserts[0].on: was 1, now 0
```

See also: [`insert.mix`](cmd-insert.md#insert-mix), [`insert.remove`](cmd-insert.md#insert-remove).

## insert.copy

```text
insert.copy [slot=WHOLE] [track=WHOLE] [to=WHOLE] [toTrack=WHOLE] [pad=WHOLE] [bus=WHOLE]
```

Copies an insert to another place or another track.

Table: Arguments of insert.copy

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `to` | whole number | No |  |  | The place for the copy, counted from 0. Without it, the copy goes after the last insert. |
| `toTrack` | whole number | No |  |  | The track for the copy, counted from 0. Without it, the copy stays on the same track. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `bus` | whole number | No |  |  | A bus, counted from 0, in place of a track. -1 is the master. |

```spl alone
insert.add track=2 type="ENSEMBLE"
insert.param track=2 slot=0 setting=1 value=70
insert.copy track=2 slot=0 toTrack=3
```

```result
song.tracks[3].inserts length: was 0, now 1
```

See also: [`insert.move`](cmd-insert.md#insert-move), [`insert.add`](cmd-insert.md#insert-add).

## insert.div

```text
insert.div value=WHOLE [slot=WHOLE] [track=WHOLE] [pad=WHOLE] [bus=WHOLE] [loss=WHOLE]
```

Sets the note length for the time or the rate of an effect, and turns its sync on.

Table: Arguments of insert.div

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | a name in the list |  | The note length by name. An echo takes 1/16, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2 and 1 BAR. The other effects take 4 BARS, 2 BARS, 1 BAR, 1/2, 1/4, 1/8, 1/16 and 1/32. |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `bus` | whole number | No |  |  | A bus, counted from 0, in place of a track. -1 is the master. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

```spl alone
insert.add track=2 type="ECHO"
insert.div track=2 slot=0 value="1/4"
```

```result
song.tracks[2].inserts[0].sync: added -1
```

See also: [`insert.sync`](cmd-insert.md#insert-sync), [`insert.param`](cmd-insert.md#insert-param).

## insert.duration

```text
insert.duration [track=WHOLE] [pad=WHOLE] [bus=WHOLE] slot=WHOLE value=WHOLE
```

Sets the length of the loop in a TAPE LOOP insert to a note length.

Table: Arguments of insert.duration

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `bus` | whole number | No |  |  | A bus, counted from 0, in place of a track. -1 is the master. |
| `slot` | whole number | Yes |  |  | The insert, counted from 0: 0, 1 or 2. |
| `value` | whole number | Yes |  |  | The length: a name such as `"1/8"`, `"1 beat"` or `"1 bar"`, or a number of steps from 1 to 16, where 4 steps are a beat. The value 0 sets the length in milliseconds with the LENGTH knob. |

Needs: a TAPE LOOP insert, from `studio.put`.

```spl alone
studio.put name="TAPE LOOP" track=2
insert.duration track=2 slot=0 value="3 beats"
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
insert.fir tap=WHOLE [slot=WHOLE] [track=WHOLE] value=WHOLE [pad=WHOLE] [bus=WHOLE] [loss=WHOLE]
```

Sets one of the 8 numbers that shape the tone of a FIR ECHO. The mode becomes OWN.

Table: Arguments of insert.fir

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `tap` | whole number | Yes |  |  | The number to set, counted from 0 to 7. |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `value` | whole number | Yes |  |  | The value, from -128 to 127. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `bus` | whole number | No |  |  | A bus, counted from 0, in place of a track. -1 is the master. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

Needs: a FIR ECHO.

```spl alone
insert.add track=2 type="FIR ECHO"
insert.fir track=2 slot=0 tap=0 value=90
```

```result
song.tracks[2].inserts[0].mode: was 0, now 5
song.tracks[2].inserts[0].fir: added [90,0,0,0,0,0,0,0]
```

See also: [`insert.mode`](cmd-insert.md#insert-mode).

## insert.gate

```text
insert.gate step=WHOLE [slot=WHOLE] [track=WHOLE] [pad=WHOLE] [bus=WHOLE] [loss=WHOLE]
```

Turns one step of a gate on or off. The 16 steps make the rhythm that the sound is cut to.

Table: Arguments of insert.gate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes |  |  | The step, counted from 0 to 15. |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `bus` | whole number | No |  |  | A bus, counted from 0, in place of a track. -1 is the master. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

Needs: an insert with steps, such as a TRANCE GATE.

```spl alone
insert.add track=3 type="TRANCE GATE"
insert.gate track=3 slot=0 step=1
insert.gate track=3 slot=0 step=5
```

```result
song.tracks[3].inserts[0].steps: was 65533, now 65501
```

See also: [`insert.param`](cmd-insert.md#insert-param), [The effects rack](../effects-rack.md).

## insert.key

```text
insert.key [slot=WHOLE] [track=WHOLE] value=WHOLE [pad=WHOLE] [bus=WHOLE]
```

Chooses the sound that controls an insert, such as the kick drum that makes a compressor turn the bass down.

Table: Arguments of insert.key

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `value` | whole number | Yes | 0 to the end of the list |  | The control sound. 0 is none, so the insert uses its own sound. The numbers from 1 are the other tracks, and the pads of drum tracks, in the order of the song. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `bus` | whole number | No |  |  | A bus, counted from 0, in place of a track. -1 is the master. |

Needs: an insert that has a control input, such as a COMPRESSOR, NOISE GATE or VOCODER.

```spl alone
insert.add track=1 type="COMPRESSOR"
insert.key track=1 slot=0 value=1
say song.tracks[1].inserts[0].key
```

```result
0
```

See also: [`insert.keyHp`](cmd-insert.md#insert-keyhp), [`insert.param`](cmd-insert.md#insert-param), [Mixing](../mixing.md).

## insert.keyHp

```text
insert.keyHp [slot=WHOLE] [track=WHOLE] value=WHOLE [pad=WHOLE] [bus=WHOLE]
```

Takes the low sounds out of the control sound of an insert, so that bass does not set it off. What you hear does not lose its bass.

Table: Arguments of insert.keyHp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `value` | whole number | Yes |  |  | The strength of the filter, from 0 to 127. 0 is no filter. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `bus` | whole number | No |  |  | A bus, counted from 0, in place of a track. -1 is the master. |

Needs: an insert with a control input that measures how loud the sound is, such as a COMPRESSOR.

```spl alone
insert.add track=2 type="COMPRESSOR"
insert.keyHp track=2 slot=0 value=50
```

```result
song.tracks[2].inserts[0].keyHp: added 50
```

See also: [`insert.key`](cmd-insert.md#insert-key).

## insert.lay

```text
insert.lay track=WHOLE slot=WHOLE path=WHOLE
```

Moves the first three settings of an insert along a path that the song keeps.

Table: Arguments of insert.lay

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `slot` | whole number | Yes |  |  | The insert, counted from 0: 0, 1 or 2. |
| `path` | whole number | Yes |  |  | The path in the song's list, counted from 0. |

Needs: a path in the song, and an insert on a track with at least 3 settings.

```spl alone
prog.write text="C Am F G"
prog.keep progression=0
insert.add track=2 type="FILTER"
insert.lay track=2 slot=0 path=0
```

```result
song.tracks[2].patterns[0].lanes length: was 0, now 3
```

See also: [`insert.path`](cmd-insert.md#insert-path), [`prog.keep`](cmd-chord.md#prog-keep), [Wave cubes](../cubes.md).

## insert.makeRoom

```text
insert.makeRoom [track=WHOLE] [key=WHOLE] [keyPad=WHOLE]
```

Dips a track each time that another track hits, so that the other is heard. It adds the effect Pump, set to listen to that track.

Table: Arguments of insert.makeRoom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `key` | whole number | No |  |  | The track that needs the room, by its number. |
| `keyPad` | whole number | No |  |  | One drum of that track, by its number, when it is a drum track. Without it, the lowest sounds of the whole kit set the dip. |

Errors: The two tracks are the same. The message is Choose another track to make room for. All 3 places are full.

```spl alone
insert.makeRoom track=2 key=0
```

```result
song.tracks[2].inserts length: was 0, now 1
song.micro: added a list of 1
```

See also: [`insert.add`](cmd-insert.md#insert-add), [`insert.param`](cmd-insert.md#insert-param), [Pump](../pump.md).

## insert.mix

```text
insert.mix [slot=WHOLE] [track=WHOLE] value=WHOLE [pad=WHOLE] [bus=WHOLE] [loss=WHOLE]
```

Sets how much of the effect you hear against the sound that came in.

Table: Arguments of insert.mix

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `value` | whole number | Yes |  |  | The amount in percent. At 0 the insert makes no change, and at 100 only the effect sounds. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `bus` | whole number | No |  |  | A bus, counted from 0, in place of a track. -1 is the master. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

```spl alone
insert.add track=2 type="HALL"
insert.mix track=2 slot=0 value=25
```

```result
song.tracks[2].inserts[0].mix: was 30, now 25
```

See also: [`insert.param`](cmd-insert.md#insert-param), [`insert.bypass`](cmd-insert.md#insert-bypass).

## insert.mode

```text
insert.mode [slot=WHOLE] [track=WHOLE] value=WHOLE [pad=WHOLE] [bus=WHOLE] [loss=WHOLE]
```

Chooses the mode of an insert that has several, such as low pass or high pass for a FILTER.

Table: Arguments of insert.mode

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `value` | whole number | Yes |  |  | The mode, by name or by its place in the list, counted from 0. For a FILTER, 0 is LOW, 1 is BAND and 2 is HIGH. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `bus` | whole number | No |  |  | A bus, counted from 0, in place of a track. -1 is the master. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

Needs: a FILTER, MULTIMODE, CONVOLVER, FIR ECHO or BBD, or another insert with modes.

```spl alone
insert.add track=2 type="FILTER"
insert.mode track=2 slot=0 value="HIGH"
```

```result
song.tracks[2].inserts[0].mode: was 0, now 2
```

See also: [`insert.param`](cmd-insert.md#insert-param), [`insert.fir`](cmd-insert.md#insert-fir).

## insert.move

```text
insert.move [slot=WHOLE] [track=WHOLE] [to=WHOLE] [toTrack=WHOLE] [pad=WHOLE] [bus=WHOLE]
```

Moves an insert to another place or another track. The order matters: a DRIVE before an ECHO does not sound like a DRIVE after it.

Table: Arguments of insert.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `to` | whole number | No |  |  | The new place, counted from 0. Without it, the insert goes after the last one. |
| `toTrack` | whole number | No |  |  | The new track, counted from 0. Without it, the insert stays on the same track. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `bus` | whole number | No |  |  | A bus, counted from 0, in place of a track. -1 is the master. |

```spl alone
insert.add track=2 type="ECHO"
insert.add track=2 type="DRIVE"
insert.move track=2 slot=1 to=0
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
insert.param setting=WHOLE [slot=WHOLE] [track=WHOLE] value=NUMBER [pad=WHOLE] [bus=WHOLE] [loss=WHOLE]
```

Sets one setting of an insert.

Table: Arguments of insert.param

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `setting` | whole number | Yes |  |  | The setting, counted from 0 in the order of [its entry](ref-inserts.md). For a COMPRESSOR, 0 is THRESHOLD and 1 is RATIO. |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `value` | number | Yes | depends on the setting |  | The value. Most settings go from 0 to 100. A setting that is a list of choices takes the place in the list, counted from 0. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `bus` | whole number | No |  |  | A bus, counted from 0, in place of a track. -1 is the master. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

```spl alone
insert.add track=1 type="COMPRESSOR"
insert.param track=1 slot=0 setting=0 value=40
insert.param track=1 slot=0 setting=1 value=60
```

```result
song.tracks[1].inserts[0].p[1]: was 20, now 60
```

See also: [`insert.mix`](cmd-insert.md#insert-mix), [`insert.mode`](cmd-insert.md#insert-mode), [`insert.path`](cmd-insert.md#insert-path).

## insert.path

```text
insert.path track=WHOLE slot=WHOLE places=LIST
```

Moves the first three settings of an insert along a path in each pass of the pattern. The movement is 3 lanes in the pattern.

Table: Arguments of insert.path

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `slot` | whole number | Yes |  |  | The insert, counted from 0: 0, 1 or 2. |
| `places` | list | Yes |  |  | A list of at least 2 places, `{x, y, z, t}`. The `x`, `y` and `z` set the first, second and third settings, from 0 to 127. The `t` is the time in milliseconds. |

Needs: an insert on a track, with at least 3 settings.

```spl alone
insert.add track=2 type="FILTER"
insert.path track=2 slot=0 places=[{x: 20, y: 30, z: 0, t: 0}, {x: 110, y: 80, z: 40, t: 1000}, {x: 20, y: 30, z: 0, t: 2000}]
```

```result
song.tracks[2].patterns[0].lanes length: was 0, now 3
```

See also: [`insert.wander`](cmd-insert.md#insert-wander), [`insert.lay`](cmd-insert.md#insert-lay), [Wave cubes](../cubes.md).

## insert.prog

```text
insert.prog [slot=WHOLE] [track=WHOLE] value=WHOLE [pad=WHOLE] [bus=WHOLE] [loss=WHOLE]
```

Chooses the design that a USER insert runs. A design is an effect made with the `design` commands or an [`effect` block](../effects.md).

Table: Arguments of insert.prog

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `value` | whole number | Yes |  |  | The design in the song, counted from 0. The value -1 is none, and the sound goes through with no change. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `bus` | whole number | No |  |  | A bus, counted from 0, in place of a track. -1 is the master. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

Needs: a USER insert.

```spl alone
design.new factory=0
insert.add track=2 type="USER"
insert.prog track=2 slot=0 value=-1
```

```result
song.tracks[2].inserts[0].prog: was 0, now -1
```

See also: [`studio.put`](cmd-room.md#studio-put), [`insert.add`](cmd-insert.md#insert-add).

## insert.program

```text
insert.program program=WHOLE|MAP [track=WHOLE] [slot=WHOLE] [knobs=LIST] [bus=WHOLE] [loss=WHOLE]
```

Plays a track through an effect written in SPL. The effect goes in the first empty place, or the one named.

Table: Arguments of insert.program

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `program` | whole number or map | Yes |  |  | The program: the number of one of the song's designs, or the whole program as a map. |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `knobs` | list | No | 0 to 127 for each |  | Its knobs, each 0 to 127. Without them, the ones the program starts with. |
| `bus` | whole number | No |  |  | A bus, counted from 0, in place of a track. -1 is the master. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

Needs: a design that is a working music effect. Changes: the inserts, and the programs of the song when `prog` is a map.

Errors: `insert.program REFUSED` when no track, bus or loop is named, the program is not a music effect, all 3 places are full, or the song holds 64 programs.

```spl alone
design.new factory=0
insert.program track=2 program=0 knobs=[40, 50, 60, 70]
say song.tracks[2].inserts[0].type
```

```result
USER
```

See also: [`insert.add`](cmd-insert.md#insert-add), [`design.new`](cmd-design.md#design-new).

## insert.remove

```text
insert.remove [slot=WHOLE] [track=WHOLE] [keep=TRUE] [pad=WHOLE] [bus=WHOLE] [loss=WHOLE]
```

Takes an insert out. The ones after it move up a place.

Table: Arguments of insert.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `keep` | true or false | No |  |  | `true` leaves the place empty, so the inserts after it stay where they are. Without it, they move up. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `bus` | whole number | No |  |  | A bus, counted from 0, in place of a track. -1 is the master. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

```spl alone
insert.add track=2 type="DRIVE"
insert.remove track=2 slot=0
```

```result
song.tracks[2].inserts length: was 1, now 0
```

See also: [`insert.bypass`](cmd-insert.md#insert-bypass), [`insert.move`](cmd-insert.md#insert-move).

## insert.row

```text
insert.row k=WHOLE [slot=WHOLE] [track=WHOLE] value=TEXT [pad=WHOLE] [bus=WHOLE] [loss=WHOLE]
```

The steps of one lane: a number, or . for a rest; ?60 by chance, _ tied to the next, / gliding to it.

Table: Arguments of insert.row

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The lane, from 0: level, filter, crush, pitch, pan, echo, room. |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `value` | string | Yes |  |  | Its steps, up to 32: a number or . for a rest, ?60 by chance, _ tied to the next, / gliding to it. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `bus` | whole number | No |  |  | A bus, counted from 0, in place of a track. -1 is the master. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

See also: [`insert.program`](cmd-insert.md#insert-program), [`insert.remove`](cmd-insert.md#insert-remove), [`insert.sync`](cmd-insert.md#insert-sync), [`insert.type`](cmd-insert.md#insert-type).

## insert.sync

```text
insert.sync [slot=WHOLE] [track=WHOLE] [pad=WHOLE] [bus=WHOLE] [loss=WHOLE]
```

Turns tempo sync on or off for an echo, or for an effect that turns. With it, its time or its rate is a note length, which `insert.div` sets.

Table: Arguments of insert.sync

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `bus` | whole number | No |  |  | A bus, counted from 0, in place of a track. -1 is the master. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

Needs: an ECHO, PING-PONG, TAPE ECHO, ENSEMBLE, FLANGER, PHASER or another effect with a time.

```spl alone
insert.add track=2 type="ECHO"
insert.sync track=2 slot=0
```

```result
song.tracks[2].inserts[0].p[0]: was 5, now 50
song.tracks[2].inserts[0].sync: added 0
```

See also: [`insert.div`](cmd-insert.md#insert-div), [`song.bpm`](cmd-song.md#song-bpm).

## insert.type

```text
insert.type [slot=WHOLE] [track=WHOLE] value=WHOLE|TEXT [pad=WHOLE] [bus=WHOLE] [loss=WHOLE]
```

Changes an insert to another kind in the same place. It keeps its mix, and its other settings go back to the start.

Table: Arguments of insert.type

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The insert, counted from 0: 0, 1 or 2. |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `value` | whole number or string | Yes |  |  | The new kind, by name or by its place in the list, counted from 0. |
| `pad` | whole number | No |  |  | A pad of the drum track `t`, counted from 0, for an insert on that pad alone. |
| `bus` | whole number | No |  |  | A bus, counted from 0, in place of a track. -1 is the master. |
| `loss` | whole number | No |  |  | A loop, counted from 0, in place of a track. |

```spl alone
insert.add track=1 type="DRIVE"
insert.type track=1 slot=0 value="FUZZ"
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
insert.wander track=WHOLE slot=WHOLE [seed=WHOLE]
```

Moves the first three settings of an insert along a random path, once in each pass of the pattern.

Table: Arguments of insert.wander

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `slot` | whole number | Yes |  |  | The insert, counted from 0: 0, 1 or 2. |
| `seed` | whole number | No |  |  | A number that chooses the path. The same seed gives the same path, and without it each call gives a new one. |

Needs: an insert on a track, with at least 3 settings.

```spl alone
insert.add track=2 type="PHASER"
insert.wander track=2 slot=0 seed=8
```

```result
song.tracks[2].patterns[0].lanes length: was 0, now 3
```

See also: [`insert.path`](cmd-insert.md#insert-path), [`insert.lay`](cmd-insert.md#insert-lay).

## moth.lamp

```text
moth.lamp [track=WHOLE] frequency=WHOLE
```

Leads the first working moth to a frequency. Release the lamp to follow the sound again. This leaves the song unchanged.

Table: Arguments of moth.lamp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the selected track. |
| `frequency` | whole number | Yes |  |  | A whole number from 63 to 16000 Hz. Send 0 to release. |

Needs: a track with MOTH switched on.

```spl alone
moth.use track=0
moth.lamp track=0 frequency=2400
```

The song does not change.

See also: [`moth.use`](cmd-insert.md#moth-use), [`moth.set`](cmd-insert.md#moth-set).

## moth.set

```text
moth.set [track=WHOLE] key=TEXT value=WHOLE
```

Adjusts the first working moth. If all are off, adjusts the first one.

Table: Arguments of moth.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the selected track. |
| `key` | string | Yes |  |  | Choose `flutter`, `appetite`, `fray`, `mending` or `mix`. |
| `value` | whole number | Yes |  |  | A whole number from 0 to 100. |

Needs: a MOTH on the track. Changes: the insert.

```spl alone
moth.use track=0
moth.set track=0 key="appetite" value=72
```

```result
song.tracks[0].inserts[0].p[1]: was 62, now 72
```

See also: [`moth.use`](cmd-insert.md#moth-use), [`insert.param`](cmd-insert.md#insert-param).

## moth.use

```text
moth.use [track=WHOLE] [preset=TEXT]
```

Adds MOTH or switches it on. A preset replaces its settings.

Table: Arguments of moth.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the selected track. |
| `preset` | string | No |  |  | Choose `brushed`, `best`, `night` or `lace`. Omit it to keep the settings or start with Best jumper. |

Needs: a free place or a MOTH on the track. Changes: the inserts on the track.

```spl alone
moth.use track=0 preset="lace"
```

```result
song.tracks[0].inserts length: was 0, now 1
```

See also: [`moth.set`](cmd-insert.md#moth-set), [`moth.lamp`](cmd-insert.md#moth-lamp), [`MOTH`](ref-inserts.md#moth).

## notice.hear

```text
notice.hear [what=TEXT]
```

Plays what was listened to round and round, apart from the song.

Table: Arguments of notice.hear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `what` | string | No |  |  | Choose `both`, `shadow` for the shadow alone, or `dry` for the hits alone. |

Needs: something listened to.

This command has no example here. The sound of a track is worked out by the page, with the song open.

See also: [`notice.stop`](cmd-insert.md#notice-stop).

## notice.listen

```text
notice.listen [track=WHOLE] [bar=WHOLE] [bars=WHOLE]
```

Listens to some bars of a track for hits, for [Advance Notice](#lab:advance-notice). The song stays as it is.

Table: Arguments of notice.listen

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the selected track. |
| `bar` | whole number | No |  |  | The first bar of the song to listen to, counted from 1. |
| `bars` | whole number | No |  |  | How many bars, 1 to 4. Leave it out for one. |

Needs: a track that plays in those bars.

This command has no example here. The sound of a track is worked out by the page, with the song open.

See also: [`notice.hear`](cmd-insert.md#notice-hear), [`notice.print`](cmd-insert.md#notice-print).

## notice.live

```text
notice.live [track=WHOLE]
```

Adds the insert ADVANCE NOTICE to a track with the settings of the room. It waits for each hit, and the mixer holds the rest of the song back by as much.

Table: Arguments of notice.live

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the selected track. |

Needs: a free place on the track. Changes: the inserts on the track.

```spl alone
notice.live track=0
```

```result
song.tracks[0].inserts length: was 0, now 1
```

See also: [`ADVANCE NOTICE`](ref-inserts.md#advance-notice), [`notice.print`](cmd-insert.md#notice-print).

## notice.print

```text
notice.print [track=WHOLE] [from=WHOLE] [to=WHOLE]
```

Works out the shadow of a track and puts it on an audio track of its own, beside the hits. They stay as they are. The settings follow their automation from bar to bar.

Table: Arguments of notice.print

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the selected track. |
| `from` | whole number | No |  |  | The first bar, counted from 1. Leave it out for the first of the song. |
| `to` | whole number | No |  |  | The last bar. Leave it out for the last of the song. |

Needs: a track with hits, and room for one more track. Changes: the tracks of the song.

This command has no example here. The sound of a track is worked out by the page, with the song open.

See also: [`notice.set`](cmd-insert.md#notice-set), [`notice.live`](cmd-insert.md#notice-live).

## notice.set

```text
notice.set key=TEXT value=NUMBER
```

Changes one setting of the shadow.

Table: Arguments of notice.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  | Choose `early`, `damage`, `water`, `tone`, `soft` or `level`. |
| `value` | number | Yes |  |  | `early` is in beats, from 0.0625 to 4. The others are 0 to 100. |

Changes: the shadow's settings in the song.

```spl alone
notice.set key="early" value=1
```

```result
song.labs: added a map
```

See also: [`notice.use`](cmd-insert.md#notice-use), [`notice.print`](cmd-insert.md#notice-print).

## notice.stop

```text
notice.stop
```

Stops what `notice.hear` plays.

```spl alone
notice.stop
```

The song does not change.

See also: [`notice.hear`](cmd-insert.md#notice-hear).

## notice.use

```text
notice.use preset=TEXT
```

Changes the settings to those of a shadow for a job.

Table: Arguments of notice.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `preset` | string | Yes |  |  | Choose `best`, `breath`, `draught`, `puddle` or `rumour`. |

Changes: the shadow's settings in the song.

```spl alone
notice.use preset="breath"
```

```result
song.labs: added a map
```

See also: [`notice.set`](cmd-insert.md#notice-set).

## post.bell

```text
post.bell [track=WHOLE]
```

Rings the bell on the counter. The bell is posted like a note and comes back later.

Table: Arguments of post.bell

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track of the post office. Without it, the selected track, or the first track that has one. |

Needs: a post office on a track.

```spl alone
post.use track=0
post.bell
```

The song does not change.

See also: [`post.use`](cmd-insert.md#post-use), [`post.put`](cmd-insert.md#post-put).

## post.do

```text
post.do id=TEXT [track=WHOLE]
```

Makes one of the six mistakes now, whatever MISTAKES is set to.

Table: Arguments of post.do

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The mistake: `SAW`, `RETURN`, `NEXTDOOR`, `SNAIL`, `CLOSING` or `LOST`. |
| `track` | whole number | No |  |  | The track of the post office. Without it, the selected track, or the first track that has one. |

Needs: a post office on a track.

> **Note:** `SAW`, `RETURN` and `NEXTDOOR` act on the newest note that waits on the wall. Without one, nothing happens. `LOST` needs a letter that has fallen behind the wall, which takes a while.

```spl alone
post.use track=0
post.bell
post.do id="SAW"
```

The song does not change.

See also: [`post.nextDoor`](cmd-insert.md#post-nextdoor), [`POST OFFICE`](ref-inserts.md#post-office).

## post.move

```text
post.move row=WHOLE column=WHOLE toRow=WHOLE toColumn=WHOLE [track=WHOLE]
```

Moves what is in one pigeonhole to another, which changes when it is heard and from which side.

Table: Arguments of post.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `row` | whole number | Yes |  |  | The row the letter is in, from 0 at the top. |
| `column` | whole number | Yes |  |  | The hole the letter is in, from 0. |
| `toRow` | whole number | Yes |  |  | The row it goes to, from 0 at the top. |
| `toColumn` | whole number | Yes |  |  | The hole it goes to, from 0. |
| `track` | whole number | No |  |  | The track of the post office. Without it, the selected track, or the first track that has one. |

Needs: a post office on a track.

> **Note:** Nothing happens if the hole is empty.

```spl alone
post.use track=0
post.bell
post.put row=1 column=6
post.move row=1 column=6 toRow=3 toColumn=7
```

The song does not change.

See also: [`post.put`](cmd-insert.md#post-put), [`post.snail`](cmd-insert.md#post-snail).

## post.nextDoor

```text
post.nextDoor [from=WHOLE] [track=WHOLE]
```

Chooses the track whose instrument plays the notes that are left with the wrong neighbour. Without a track, no other track is touched.

Table: Arguments of post.nextDoor

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | whole number | No |  |  | The track next door, counted from 0. Leave it out for none. |
| `track` | whole number | No |  |  | The track next door, counted from 0. Leave it out for none. |

Needs: a post office on a track. Changes: the NEXT DOOR setting of the insert.

> **Note:** The notes are played on the other track and never written into the song.

```spl alone
post.use track=0
post.nextDoor track=0 from=2
```

```result
song.tracks[0].inserts[0].p[6]: was 0, now 3
```

See also: [`post.do`](cmd-insert.md#post-do), [`insert.param`](cmd-insert.md#insert-param).

## post.put

```text
post.put row=WHOLE column=WHOLE [track=WHOLE]
```

Puts a copy of the newest note in a pigeonhole. It is heard when Len comes to that hole.

Table: Arguments of post.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `row` | whole number | Yes |  |  | The row, from 0 at the top. Rows go from the right-hand speaker at the top to the left-hand one at the bottom. |
| `column` | whole number | Yes |  |  | The hole along the row, from 0. Each is an eighth of a round. |
| `track` | whole number | No |  |  | The track of the post office. Without it, the selected track, or the first track that has one. |

Needs: a post office on a track.

> **Note:** If nothing has been posted yet, the bell goes in the hole.

```spl alone
post.use track=0
post.bell
post.put row=1 column=6
```

The song does not change.

See also: [`post.move`](cmd-insert.md#post-move), [`post.bell`](cmd-insert.md#post-bell).

## post.snail

```text
post.snail row=WHOLE column=WHOLE [track=WHOLE]
```

Puts the snail in a pigeonhole, where it eats the highs of what it finds.

Table: Arguments of post.snail

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `row` | whole number | Yes |  |  | The row, from 0 at the top. |
| `column` | whole number | Yes |  |  | The hole along the row, from 0. |
| `track` | whole number | No |  |  | The track of the post office. Without it, the selected track, or the first track that has one. |

Needs: a post office on a track.

> **Note:** It moves on from there by itself. At a MISTAKES setting of 0 it eats nothing.

```spl alone
post.use track=0
post.snail row=2 column=5
```

The song does not change.

See also: [`post.move`](cmd-insert.md#post-move), [`post.do`](cmd-insert.md#post-do).

## post.use

```text
post.use [track=WHOLE]
```

Opens a post office on a track: an insert called POST OFFICE that delivers every note later, in time with the song.

Table: Arguments of post.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: an empty place among the inserts of the track. Changes: the track's list of inserts.

```spl alone
post.use track=0
```

```result
song.tracks[0].inserts length: was 0, now 1
```

See also: [`post.bell`](cmd-insert.md#post-bell), [`post.nextDoor`](cmd-insert.md#post-nextdoor), [`POST OFFICE`](ref-inserts.md#post-office).

## weather.set

```text
weather.set [track=WHOLE] key=TEXT value=WHOLE
```

Sets one control of the weather on a track.

Table: Arguments of weather.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |
| `key` | string | Yes |  |  | The control: `wind`, `rain`, `fog`, `thunder`, `distance`, `step` or `mix`. |
| `value` | whole number | Yes |  |  | 0 to 100. For `distance` it is 1 or 2 seconds, and for `step` it is 4, 8 or 16, a note length. |

Needs: a WEATHER on the track. Changes: the insert.

```spl alone
weather.use track=0
weather.set track=0 key="rain" value=40
```

```result
song.tracks[0].inserts[0].p[1]: was 60, now 40
```

See also: [`weather.use`](cmd-insert.md#weather-use), [`insert.param`](cmd-insert.md#insert-param).

## weather.umbrella

```text
weather.umbrella [track=WHOLE] side=TEXT
```

Holds the umbrella over one boot, so that new rain sounds on the other side.

Table: Arguments of weather.umbrella

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |
| `side` | string | Yes |  |  | The boot to cover: `left` or `right`. `auto` lets the forecaster choose. |

Needs: a WEATHER on the track. Changes: the insert.

> **Note:** A drop that is already falling keeps its side.

```spl alone
weather.use track=0
weather.umbrella track=0 side="left"
```

```result
song.tracks[0].inserts[0].mode: was 0, now 1
```

See also: [`weather.use`](cmd-insert.md#weather-use), [`weather.set`](cmd-insert.md#weather-set).

## weather.use

```text
weather.use [track=WHOLE] [preset=TEXT]
```

Puts the weather on a track: an insert called WEATHER. With a preset it also sets the controls.

Table: Arguments of weather.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |
| `preset` | string | No |  |  | Where the controls start: `pier`, `drizzle`, `channel` or `storm`. Without it, a new one starts as `pier`, and one that is there is switched on as it was. |

Needs: an empty place among the inserts of the track, or a WEATHER on it. Changes: the track's list of inserts.

```spl alone
weather.use track=0 preset="drizzle"
```

```result
song.tracks[0].inserts length: was 0, now 1
```

See also: [`weather.set`](cmd-insert.md#weather-set), [`weather.umbrella`](cmd-insert.md#weather-umbrella), [`WEATHER`](ref-inserts.md#weather).

## Related topics

- [The effects rack](../effects-rack.md)
- [Mixing](../mixing.md)
- [The effect block](../effects.md)
