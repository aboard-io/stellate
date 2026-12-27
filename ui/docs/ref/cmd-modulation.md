# Envelope, LFO and modulation commands

<!-- reference -->

Modulation moves a value of the sound while a note plays. These commands set the four LFOs, the envelopes, and the routes that join a source, such as an LFO, to a destination, such as the filter.

The commands act on the selected sound: the sound of the selected track, or the selected pad when the track is in DRUMS. Use `track.select` first.

A sound has four LFOs, counted from 0: `k=0` is LFO 1. It has up to 32 routes, also counted from 0. An LFO is heard only when a route uses it. `mod.wire` makes a route in one line. [Modulation sources](ref-sources.md) and [destinations](ref-destinations.md) have the names.

The commands that start with `env` and act on points need an envelope that `env.mseg` turned into points. They act on the point that `env.pick` chose.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`env.add`](#env-add) | Adds a point after the chosen one, 100 ms later and at the same level. |
| [`env.beats`](#env-beats) | Puts the times of an envelope's points in the song's beats, or back in milliseconds. |
| [`env.invert`](#env-invert) | Turns an envelope upside down, so that it falls where it rose. |
| [`env.kind`](#env-kind) | Changes an envelope into another kind, as near to its old shape as that kind can be. |
| [`env.le`](#env-le) | Makes the chosen point the end of the loop. |
| [`env.loop`](#env-loop) | Sets how an envelope repeats between the start and the end of its loop. |
| [`env.ls`](#env-ls) | Makes the chosen point the start of the loop. |
| [`env.mseg`](#env-mseg) | Turns an envelope into points that you can move, with a curve between them and a loop. |
| [`env.pick`](#env-pick) | Chooses the point that the other point commands act on. |
| [`env.point`](#env-point) | Changes one point of an envelope. |
| [`env.put`](#env-put) | Sets an envelope whole: its times, or its points. |
| [`env.remove`](#env-remove) | Removes the chosen point. |
| [`env.shape`](#env-shape) | Draws an envelope as one of the ready shapes. |
| [`env.sus`](#env-sus) | Makes the chosen point the one where the envelope waits while the key is down. |
| [`env.value`](#env-value) | Sets one of the four values of an envelope: attack, decay, sustain or release. |
| [`filter.lay`](#filter-lay) | Makes the filter follow a path of the song's library: X moves the cutoff, Y the resonance and Z the envelope amount. |
| [`filter.record`](#filter-record) | Keeps a movement of the filter as a path that loops, and routes it to the cutoff, the resonance and the envelope amount. |
| [`filter.type`](#filter-type) | Chooses the type of a filter. |
| [`filter.wander`](#filter-wander) | Makes a path that wanders slowly around the filter's settings, and routes it to the cutoff, the resonance and the envelope amount. |
| [`lfo.delay`](#lfo-delay) | Sets how long an LFO takes to come in after a note starts. |
| [`lfo.depth`](#lfo-depth) | Sets how much of an LFO reaches all of its routes. |
| [`lfo.glide`](#lfo-glide) | Sets how much of each step an LFO spends on the way from the last one. |
| [`lfo.phase`](#lfo-phase) | Where in its turn the LFO starts, in degrees. |
| [`lfo.point`](#lfo-point) | Move a point of the shape, or bend the line that leads to it: at is its place in the turn, 0 to 1000. |
| [`lfo.pointAdd`](#lfo-pointadd) | Put a point on the shape, at a place in the turn, 0 to 1000. |
| [`lfo.pointRemove`](#lfo-pointremove) | Take a point off the shape. |
| [`lfo.pos`](#lfo-pos) | Moves an LFO through its set of shapes. |
| [`lfo.posY`](#lfo-posy) | Moves an LFO along the second side of its set. |
| [`lfo.posZ`](#lfo-posz) | Where the LFO stands along its set's third side, for a set that has one. |
| [`lfo.put`](#lfo-put) | Sets several settings of an LFO at once. |
| [`lfo.rate`](#lfo-rate) | Sets the speed of a free LFO. |
| [`lfo.record`](#lfo-record) | Keeps a movement of an LFO's place in its set as a path that loops. |
| [`lfo.retrig`](#lfo-retrig) | Chooses whether an LFO starts its cycle again with each note. |
| [`lfo.runs`](#lfo-runs) | Whether the LFO starts with each note, turns once, runs free, or is one for all the notes. |
| [`lfo.shape`](#lfo-shape) | Chooses the shape of an LFO. |
| [`lfo.skew`](#lfo-skew) | The middle of the turn, earlier or later. A square's width. |
| [`lfo.step`](#lfo-step) | Sets the level of one step of a drawn LFO. |
| [`lfo.steps`](#lfo-steps) | Sets how many steps a drawn LFO has. |
| [`lfo.sync`](#lfo-sync) | Ties the length of an LFO's cycle to the tempo, or leaves it free. |
| [`lfo.table`](#lfo-table) | Chooses the wave cube that an LFO reads its shape from. |
| [`lfo.uni`](#lfo-uni) | Switches an LFO between two ranges: from -1 to 1 around the value, or from 0 to 1 on one side of it. |
| [`lfo.wait`](#lfo-wait) | How long after the note the LFO begins. |
| [`lfo.wander`](#lfo-wander) | Makes a path that wanders slowly around an LFO's place in its set, and routes it to the LFO's shape. |
| [`mod.add`](#mod-add) | Adds a route from LFO 1 to the first destination of a group, with an amount of 0. |
| [`mod.amt`](#mod-amt) | Sets how far a route moves its destination. |
| [`mod.dst`](#mod-dst) | Sets the destination of a route. |
| [`mod.group`](#mod-group) | Sets the destination of a route to the first one of a group. |
| [`mod.init`](#mod-init) | Resets the four LFOs, the MOD ENV and all the routes of the sound. |
| [`mod.modulate`](#mod-modulate) | Adds a route from an LFO to a destination. |
| [`mod.remove`](#mod-remove) | Removes a route. |
| [`mod.src`](#mod-src) | Sets the source of a route. |
| [`mod.sweep`](#mod-sweep) | Makes an operator move through its cube by itself, each side at a slow rate of its own. |
| [`mod.via`](#mod-via) | Sets a second source that scales a route. |
| [`mod.wire`](#mod-wire) | Makes a route from a source to a destination. |

## env.add

```text
env.add where=TEXT operator=WHOLE
```

Adds a point after the chosen one, 100 ms later and at the same level.

Table: Arguments of env.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes |  |  | `"op"` for the volume envelope of an operator, or `"menv"` for the MOD ENV. |
| `operator` | whole number | Yes |  |  | The operator for `"op"`: 0 for A to 3 for D. With `"menv"`, give 0. |

Needs: an envelope that `env.mseg` turned into points, with fewer than 16 of them.

```spl alone
track.select track=2
env.mseg where="op" operator=0
env.pick where="op" operator=0 point=0
env.add where="op" operator=0
```

```result
song.tracks[2].patch.ops[0].env.pts length: was 2, now 3
song.tracks[2].patch.ops[0].env.sus: was 1, now 2
```

See also: [`env.remove`](cmd-modulation.md#env-remove), [`env.point`](cmd-modulation.md#env-point), [`env.pick`](cmd-modulation.md#env-pick).

## env.beats

```text
env.beats where=TEXT operator=WHOLE
```

Puts the times of an envelope's points in the song's beats, or back in milliseconds. At the tempo of the song it sounds the same.

Table: Arguments of env.beats

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes | menv, op |  | Whose envelope: `"menv"` is the mod envelope of the sound, `"op"` the envelope of an operator. |
| `operator` | whole number | Yes |  |  | The operator, 0 for A to 3 for D. The mod envelope has none, so it is not used with `"menv"`. |

Needs: an envelope with points. Changes: the envelope.

Errors: `env.beats REFUSED` when the envelope has no points.

```spl alone
track.select track=2
env.kind where="op" operator=0 kind="LOOP"
env.beats where="op" operator=0
```

```result
song.tracks[2].patch.ops[0].env.pts[0][0]: was 2, now 4
song.tracks[2].patch.ops[0].env.pts[1][0]: was 400, now 800
song.tracks[2].patch.ops[0].env.pts[2][0]: was 400, now 800
song.tracks[2].patch.ops[0].env.beats: added 1
```

See also: [`env.kind`](cmd-modulation.md#env-kind).

## env.invert

```text
env.invert where=TEXT operator=WHOLE
```

Turns an envelope upside down, so that it falls where it rose. Used again, it turns it back.

Table: Arguments of env.invert

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes |  |  | `"op"` for the volume envelope of an operator, or `"menv"` for the MOD ENV. |
| `operator` | whole number | Yes |  |  | The operator for `"op"`: 0 for A to 3 for D. With `"menv"`, give 0. |

Needs: an envelope that `env.mseg` turned into points.

```spl alone
track.select track=2
env.mseg where="op" operator=0
env.invert where="op" operator=0
```

```result
song.tracks[2].patch.ops[0].env.inv: added 1
```

See also: [`env.mseg`](cmd-modulation.md#env-mseg), [`mod.amt`](cmd-modulation.md#mod-amt).

## env.kind

```text
env.kind where=TEXT [operator=WHOLE] kind=TEXT
```

Changes an envelope into another kind, as near to its old shape as that kind can be.

Table: Arguments of env.kind

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes | menv, op, layers |  | Whose envelope: `"menv"` is the mod envelope of the sound, `"op"` the envelope of an operator, and `"layers"` the envelope of every operator that sounds. |
| `operator` | whole number | No |  |  | The operator, 0 for A to 3 for D. The mod envelope has none, so it is not used with `"menv"`. |
| `kind` | string | Yes | ADSR, DAHDSR, AD, CURVE, LOOP, DRAWN |  | The kind: four stages, with a delay and a hold, a hit, bent, going round, or drawn. |

Needs: a sound with that envelope. Changes: the envelope.

Errors: `env.kind REFUSED` when the kind has no such name, or there is no such envelope.

```spl alone
track.select track=2
env.kind where="op" operator=0 kind="LOOP"
```

```result
song.tracks[2].patch.ops[0].env.pts: added [[2,100,0],[400,30,40],[400,100,-40]]
song.tracks[2].patch.ops[0].env.sus: added -1
song.tracks[2].patch.ops[0].env.ls: added 0
song.tracks[2].patch.ops[0].env.le: added 2
and 1 more changes
```

See also: [`env.put`](cmd-modulation.md#env-put), [`env.shape`](cmd-modulation.md#env-shape).

## env.le

```text
env.le where=TEXT operator=WHOLE
```

Makes the chosen point the end of the loop. Used again on the same point, it removes the end.

Table: Arguments of env.le

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes |  |  | `"op"` for the volume envelope of an operator, or `"menv"` for the MOD ENV. |
| `operator` | whole number | Yes |  |  | The operator for `"op"`: 0 for A to 3 for D. With `"menv"`, give 0. |

Needs: an envelope that `env.mseg` turned into points.

```spl alone
track.select track=2
env.mseg where="op" operator=0
env.pick where="op" operator=0 point=1
env.le where="op" operator=0
```

```result
song.tracks[2].patch.ops[0].env.le: added 1
```

See also: [`env.ls`](cmd-modulation.md#env-ls), [`env.loop`](cmd-modulation.md#env-loop).

## env.loop

```text
env.loop where=TEXT operator=WHOLE value=NUMBER
```

Sets how an envelope repeats between the start and the end of its loop.

Table: Arguments of env.loop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes |  |  | `"op"` for the volume envelope of an operator, or `"menv"` for the MOD ENV. |
| `operator` | whole number | Yes |  |  | The operator for `"op"`: 0 for A to 3 for D. With `"menv"`, give 0. |
| `value` | string | Yes | NONE, REPEAT, ALTERNATE, HOLD |  | `"NONE"` plays it once. `"REPEAT"` goes from the end to the start again. `"ALTERNATE"` goes back and forth. `"HOLD"` waits at the last point. |

Needs: an envelope that `env.mseg` turned into points.

```spl alone
track.select track=2
env.mseg where="op" operator=0
env.loop where="op" operator=0 value="REPEAT"
```

```result
song.tracks[2].patch.ops[0].env.loop: added "REPEAT"
```

See also: [`env.ls`](cmd-modulation.md#env-ls), [`env.le`](cmd-modulation.md#env-le), [`env.sus`](cmd-modulation.md#env-sus).

## env.ls

```text
env.ls where=TEXT operator=WHOLE
```

Makes the chosen point the start of the loop. Used again on the same point, it removes the start.

Table: Arguments of env.ls

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes |  |  | `"op"` for the volume envelope of an operator, or `"menv"` for the MOD ENV. |
| `operator` | whole number | Yes |  |  | The operator for `"op"`: 0 for A to 3 for D. With `"menv"`, give 0. |

Needs: an envelope that `env.mseg` turned into points.

```spl alone
track.select track=2
env.mseg where="op" operator=0
env.pick where="op" operator=0 point=0
env.ls where="op" operator=0
```

```result
song.tracks[2].patch.ops[0].env.ls: added 0
```

See also: [`env.le`](cmd-modulation.md#env-le), [`env.loop`](cmd-modulation.md#env-loop).

## env.mseg

```text
env.mseg where=TEXT operator=WHOLE
```

Turns an envelope into points that you can move, with a curve between them and a loop. Used again, it goes back to attack, decay, sustain and release.

Table: Arguments of env.mseg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes |  |  | `"op"` for the volume envelope of an operator, or `"menv"` for the MOD ENV. |
| `operator` | whole number | Yes |  |  | The operator for `"op"`: 0 for A to 3 for D. With `"menv"`, give 0. |

```spl alone
track.select track=2
env.mseg where="op" operator=0
```

```result
song.tracks[2].patch.ops[0].env.pts: added [[2,100,0],[400,80,0]]
song.tracks[2].patch.ops[0].env.sus: added 1
```

See also: [`env.point`](cmd-modulation.md#env-point), [`env.add`](cmd-modulation.md#env-add), [`env.loop`](cmd-modulation.md#env-loop), [`env.value`](cmd-modulation.md#env-value).

## env.pick

```text
env.pick where=TEXT operator=WHOLE point=WHOLE
```

Chooses the point that the other point commands act on.

Table: Arguments of env.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes |  |  | `"op"` for the volume envelope of an operator, or `"menv"` for the MOD ENV. |
| `operator` | whole number | Yes |  |  | The operator for `"op"`: 0 for A to 3 for D. With `"menv"`, give 0. |
| `point` | whole number | Yes |  |  | The point, counted from 0. |

Needs: an envelope that `env.mseg` turned into points.

```spl alone
track.select track=2
env.mseg where="op" operator=0
env.pick where="op" operator=0 point=0
```

The song does not change.

See also: [`env.point`](cmd-modulation.md#env-point), [`env.add`](cmd-modulation.md#env-add), [`env.sus`](cmd-modulation.md#env-sus).

## env.point

```text
env.point where=TEXT operator=WHOLE point=WHOLE key=TEXT value=NUMBER
```

Changes one point of an envelope.

Table: Arguments of env.point

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes |  |  | `"op"` for the volume envelope of an operator, or `"menv"` for the MOD ENV. |
| `operator` | whole number | Yes |  |  | The operator for `"op"`: 0 for A to 3 for D. With `"menv"`, give 0. |
| `point` | whole number | Yes |  |  | The point, counted from 0. |
| `key` | string | Yes |  |  | `"t"` for the time to reach the point, `"l"` for its level, `"c"` for the curve on the way to it. |
| `value` | number | Yes | 0 to 30000 for `"t"`, 0 to 100 for `"l"`, -100 to 100 for `"c"` |  | The time in milliseconds, or the level or the curve in percent. A curve of 0 is a straight line. |

Needs: an envelope that `env.mseg` turned into points.

```spl alone
track.select track=2
env.mseg where="op" operator=0
env.point where="op" operator=0 point=1 key="l" value=40
```

```result
song.tracks[2].patch.ops[0].env.pts[1][1]: was 80, now 40
```

See also: [`env.pick`](cmd-modulation.md#env-pick), [`env.add`](cmd-modulation.md#env-add), [`env.mseg`](cmd-modulation.md#env-mseg).

## env.put

```text
env.put where=TEXT operator=WHOLE envelope=MAP
```

Sets an envelope whole: its times, or its points.

Table: Arguments of env.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes | menv, op, morph |  | Whose envelope: `"menv"` is the mod envelope of the sound, `"op"` the envelope of an operator, and `"morph"` the morph envelope of an operator. |
| `operator` | whole number | Yes |  |  | The operator, 0 for A to 3 for D. The mod envelope has none, so it is not used with `"menv"`. |
| `envelope` | map | Yes |  |  | The envelope: a map with `a`, `d`, `s` and `r`, the times in milliseconds, or its points. What it does not give stays. |

Needs: a sound with that envelope. Changes: the envelope.

Errors: `env.put REFUSED` when `where` is not one of the three, or there is no such operator.

```spl alone
track.select track=2
env.put where="menv" operator=0 envelope={a: 20, d: 400}
say song.tracks[2].patch.menv
```

```result
{a: 20, d: 400, s: 0, r: 300}
```

See also: [`env.shape`](cmd-modulation.md#env-shape).

## env.remove

```text
env.remove where=TEXT operator=WHOLE
```

Removes the chosen point.

Table: Arguments of env.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes |  |  | `"op"` for the volume envelope of an operator, or `"menv"` for the MOD ENV. |
| `operator` | whole number | Yes |  |  | The operator for `"op"`: 0 for A to 3 for D. With `"menv"`, give 0. |

Needs: an envelope that `env.mseg` turned into points, with 2 of them or more.

```spl alone
track.select track=2
env.mseg where="op" operator=0
env.pick where="op" operator=0 point=0
env.remove where="op" operator=0
```

```result
song.tracks[2].patch.ops[0].env.pts length: was 2, now 1
song.tracks[2].patch.ops[0].env.sus: was 1, now 0
```

See also: [`env.add`](cmd-modulation.md#env-add), [`env.pick`](cmd-modulation.md#env-pick).

## env.shape

```text
env.shape where=TEXT operator=WHOLE [shape=TEXT]
```

Draws an envelope as one of the ready shapes. Without a shape, it goes back to the times a, d, s and r.

Table: Arguments of env.shape

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes | menv, op, morph |  | Whose envelope: `"menv"` is the mod envelope of the sound, `"op"` the envelope of an operator, and `"morph"` the morph envelope of an operator. |
| `operator` | whole number | Yes |  |  | The operator, 0 for A to 3 for D. The mod envelope has none, so it is not used with `"menv"`. |
| `shape` | string | No | pluck, swell, tail30, pulse, bounce, clap, reverse, sway, duck, stair |  | A ready shape: `"pluck"`, `"swell"`, `"tail30"`, `"pulse"`, `"bounce"`, `"clap"`, `"reverse"`, `"sway"`, `"duck"` or `"stair"`. |

Needs: a sound with that envelope. Changes: the envelope.

Errors: `env.shape REFUSED` when the shape has no such name, or there is no such operator.

```spl alone
track.select track=2
env.shape where="op" operator=0 shape="pluck"
```

```result
song.tracks[2].patch.ops[0].env.pts: added [[8,100,-40],[260,12,-55],[480,0,-35]]
song.tracks[2].patch.ops[0].env.sus: added -1
song.tracks[2].patch.ops[0].env.ls: added -1
song.tracks[2].patch.ops[0].env.le: added -1
and 1 more changes
```

See also: [`env.put`](cmd-modulation.md#env-put).

## env.sus

```text
env.sus where=TEXT operator=WHOLE
```

Makes the chosen point the one where the envelope waits while the key is down. Used again on the same point, it removes the wait.

Table: Arguments of env.sus

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes |  |  | `"op"` for the volume envelope of an operator, or `"menv"` for the MOD ENV. |
| `operator` | whole number | Yes |  |  | The operator for `"op"`: 0 for A to 3 for D. With `"menv"`, give 0. |

Needs: an envelope that `env.mseg` turned into points.

```spl alone
track.select track=2
env.mseg where="op" operator=0
env.pick where="op" operator=0 point=0
env.sus where="op" operator=0
```

```result
song.tracks[2].patch.ops[0].env.sus: was 1, now 0
```

See also: [`env.loop`](cmd-modulation.md#env-loop), [`env.pick`](cmd-modulation.md#env-pick).

## env.value

```text
env.value operator=WHOLE key=TEXT where=TEXT value=NUMBER
```

Sets one of the four values of an envelope: attack, decay, sustain or release.

Table: Arguments of env.value

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `operator` | whole number | Yes |  |  | The operator for `"op"` and `"morph"`: 0 for A to 3 for D. With `"menv"`, give 0. |
| `key` | string | Yes |  |  | `"a"` for the attack, `"d"` for the decay, `"s"` for the sustain level, `"r"` for the release. |
| `where` | string | Yes |  |  | `"op"` for the volume envelope of an operator, `"menv"` for the MOD ENV, or `"morph"` for the envelope that moves a TABLE operator through its set. |
| `value` | number | Yes | 0 to 10000 for `"a"`, 1 to 10000 for `"d"` and `"r"`, 0 to 100 for `"s"` |  | The time in milliseconds, or the level in percent for `"s"`. |

```spl alone
track.select track=2
env.value where="op" operator=0 key="a" value=250
```

```result
song.tracks[2].patch.ops[0].env.a: was 2, now 250
```

See also: [`env.mseg`](cmd-modulation.md#env-mseg), [`op.value`](cmd-op.md#op-value), [The sound of a track](../sound.md).

## filter.lay

```text
filter.lay path=WHOLE
```

Makes the filter follow a path of the song's library: X moves the cutoff, Y the resonance and Z the envelope amount.

Table: Arguments of filter.lay

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `path` | whole number | Yes |  |  | The path in the library, counted from 0. |

Needs: a path in the library, and fewer than 4 paths on the sound.

```spl alone
track.select track=2
paths.new name="RISE"
filter.lay path=0
```

```result
song.tracks[2].patch.mod[0].src: was 0, now 16
song.tracks[2].patch.mod[0].dst: was "OFF", now "CUTOFF"
song.tracks[2].patch.mod[0].amt: was 0, now 100
song.tracks[2].patch.mod[1].src: was 0, now 17
and 6 more changes
```

See also: [`paths.lay`](cmd-paths.md#paths-lay), [`paths.new`](cmd-paths.md#paths-new), [`filter.wander`](cmd-modulation.md#filter-wander).

## filter.record

```text
filter.record places=LIST [name=TEXT]
```

Keeps a movement of the filter as a path that loops, and routes it to the cutoff, the resonance and the envelope amount.

Table: Arguments of filter.record

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `places` | list | Yes |  |  | The movement: a list of 2 or more maps. `x` is the cutoff, `y` the resonance and `z` the envelope amount, each from 0 to 127, and `t` is the time in milliseconds. |
| `name` | string | No |  |  | The name of the new path in the song's library. Without it, the program chooses one. |

Needs: fewer than 4 paths on the sound. Changes: the filter's three values, the paths of the sound, the song's library of paths, and three routes.

```spl alone
track.select track=2
filter.record places=[{x: 40, y: 20, z: 64, t: 0}, {x: 100, y: 60, z: 64, t: 1000}, {x: 40, y: 20, z: 64, t: 2000}]
```

```result
song.tracks[2].patch.cut: was 110, now 40
song.tracks[2].patch.res: was 10, now 20
song.tracks[2].patch.fenv: was 0, now 1
song.tracks[2].patch.mod[0].src: was 0, now 16
and 10 more changes
```

See also: [`filter.wander`](cmd-modulation.md#filter-wander), [`filter.lay`](cmd-modulation.md#filter-lay), [`lfo.record`](cmd-modulation.md#lfo-record).

## filter.type

```text
filter.type value=WHOLE [which=WHOLE] [cutoff=NUMBER] [resonance=NUMBER] [shape=NUMBER]
```

Chooses the type of a filter. The cutoff, the resonance and SHAPE go where that type is heard, when they are not there already.

Table: Arguments of filter.type

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 40 |  | The type, by its number in the list of filters. 0 is OFF. |
| `which` | whole number | No | 1, 2 |  | 1 is the filter of the sound, and 2 its second filter. Without it, 1. |
| `cutoff` | number | No | 0 to 127 |  | The cutoff to give it. |
| `resonance` | number | No | 0 to 127 |  | The resonance to give it. |
| `shape` | number | No | 0 to 127 |  | The SHAPE to give it. |

Needs: a track that is not AUDIO. Changes: the filter of the sound.

Errors: `filter.type REFUSED` when there is no such type.

```spl alone
track.select track=2
filter.type value=3 cutoff=70 resonance=60
```

```result
song.tracks[2].patch.filter: was 1, now 3
song.tracks[2].patch.cut: was 110, now 70
song.tracks[2].patch.res: was 10, now 60
```

See also: [`env.kind`](cmd-modulation.md#env-kind).

## filter.wander

```text
filter.wander [seed=WHOLE]
```

Makes a path that wanders slowly around the filter's settings, and routes it to the cutoff, the resonance and the envelope amount.

Table: Arguments of filter.wander

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `seed` | whole number | No |  |  | A number that chooses the path. The same number gives the same path. Without it, the time chooses. |

Needs: fewer than 4 paths on the sound. Changes: the filter's three values, the paths of the sound, the song's library of paths, and three routes.

```spl alone
track.select track=2
filter.wander seed=7
```

```result
song.tracks[2].patch.cut: was 110, now 83
song.tracks[2].patch.res: was 10, now 6
song.tracks[2].patch.fenv: was 0, now -11
song.tracks[2].patch.mod[0].src: was 0, now 16
and 10 more changes
```

See also: [`filter.record`](cmd-modulation.md#filter-record), [`cube.wander`](cmd-table.md#cube-wander), [Filters](../filters.md).

## lfo.delay

```text
lfo.delay lfo=WHOLE value=NUMBER
```

Sets how long an LFO takes to come in after a note starts.

Table: Arguments of lfo.delay

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, 0 to 3. |
| `value` | number | Yes | 0 to 5000 ms |  | The time until the LFO is at its full depth. |

```spl alone
track.select track=2
mod.wire source="LFO 1" target="PITCH" amount=5
lfo.delay lfo=0 value=600
```

```result
song.tracks[2].patch.lfo[0].delay: was 0, now 600
```

See also: [`lfo.depth`](cmd-modulation.md#lfo-depth), [`lfo.retrig`](cmd-modulation.md#lfo-retrig).

## lfo.depth

```text
lfo.depth lfo=WHOLE value=NUMBER
```

Sets how much of an LFO reaches all of its routes.

Table: Arguments of lfo.depth

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, 0 to 3. |
| `value` | number | Yes | 0 to 100 % |  | The amount. 100 is all of it. |

```spl alone
track.select track=2
mod.wire source="LFO 1" target="CUTOFF" amount=40
lfo.depth lfo=0 value=50
```

```result
song.tracks[2].patch.lfo[0].depth: was 100, now 50
```

See also: [`mod.amt`](cmd-modulation.md#mod-amt), [`lfo.delay`](cmd-modulation.md#lfo-delay).

## lfo.glide

```text
lfo.glide lfo=WHOLE value=NUMBER
```

Sets how much of each step an LFO spends on the way from the last one.

Table: Arguments of lfo.glide

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, 0 to 3. |
| `value` | number | Yes | 0 to 100 % |  | The part of the step. 0 jumps, and 100 glides for the whole step. |

Needs: an LFO on DRAWN (11) or GLIDE S&H (12).

```spl alone
track.select track=2
lfo.shape lfo=0 value=12
lfo.glide lfo=0 value=60
```

```result
song.tracks[2].patch.lfo[0].glide: was 0, now 60
```

See also: [`lfo.step`](cmd-modulation.md#lfo-step), [`lfo.shape`](cmd-modulation.md#lfo-shape).

## lfo.phase

```text
lfo.phase lfo=WHOLE value=NUMBER
```

Where in its turn the LFO starts, in degrees.

Table: Arguments of lfo.phase

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, from 0. |
| `value` | number | Yes | 0 to 360 |  |  |

See also: [`lfo.depth`](cmd-modulation.md#lfo-depth), [`lfo.glide`](cmd-modulation.md#lfo-glide), [`lfo.point`](cmd-modulation.md#lfo-point), [`lfo.pointAdd`](cmd-modulation.md#lfo-pointadd).

## lfo.point

```text
lfo.point lfo=WHOLE step=WHOLE [at=NUMBER] [level=NUMBER] [bend=NUMBER]
```

Move a point of the shape, or bend the line that leads to it: at is its place in the turn, 0 to 1000.

Table: Arguments of lfo.point

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, from 0. |
| `step` | whole number | Yes |  |  | The step, from 0. |
| `at` | number | No |  |  |  |
| `level` | number | No |  |  |  |
| `bend` | number | No |  |  |  |

See also: [`lfo.glide`](cmd-modulation.md#lfo-glide), [`lfo.phase`](cmd-modulation.md#lfo-phase), [`lfo.pointAdd`](cmd-modulation.md#lfo-pointadd), [`lfo.pointRemove`](cmd-modulation.md#lfo-pointremove).

## lfo.pointAdd

```text
lfo.pointAdd lfo=WHOLE at=NUMBER [level=NUMBER]
```

Put a point on the shape, at a place in the turn, 0 to 1000.

Table: Arguments of lfo.pointAdd

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, from 0. |
| `at` | number | Yes |  |  |  |
| `level` | number | No |  |  |  |

See also: [`lfo.phase`](cmd-modulation.md#lfo-phase), [`lfo.point`](cmd-modulation.md#lfo-point), [`lfo.pointRemove`](cmd-modulation.md#lfo-pointremove), [`lfo.pos`](cmd-modulation.md#lfo-pos).

## lfo.pointRemove

```text
lfo.pointRemove lfo=WHOLE step=WHOLE
```

Take a point off the shape.

Table: Arguments of lfo.pointRemove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, from 0. |
| `step` | whole number | Yes |  |  | The step, from 0. |

See also: [`lfo.point`](cmd-modulation.md#lfo-point), [`lfo.pointAdd`](cmd-modulation.md#lfo-pointadd), [`lfo.pos`](cmd-modulation.md#lfo-pos), [`lfo.posY`](cmd-modulation.md#lfo-posy).

## lfo.pos

```text
lfo.pos lfo=WHOLE value=NUMBER
```

Moves an LFO through its set of shapes. Between two shapes it plays a blend of both.

Table: Arguments of lfo.pos

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, 0 to 3. |
| `value` | number | Yes | 0 to 127 |  | The place in the set, where 0 is the first shape. |

Needs: an LFO on a set of shapes. DRAWN and the random shapes have no place in one.

```spl alone
track.select track=2
lfo.pos lfo=0 value=30
```

```result
song.tracks[2].patch.lfo[0].shape: was 0, now 13
song.tracks[2].patch.lfo[0].pos: was 0, now 30
```

See also: [`lfo.posY`](cmd-modulation.md#lfo-posy), [`lfo.table`](cmd-modulation.md#lfo-table), [`lfo.wander`](cmd-modulation.md#lfo-wander).

## lfo.posY

```text
lfo.posY lfo=WHOLE value=NUMBER
```

Moves an LFO along the second side of its set.

Table: Arguments of lfo.posY

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, 0 to 3. |
| `value` | number | Yes | 0 to 127 |  | The place along the Y axis. |

Needs: an LFO on a set that has a second side, such as a cube.

```spl alone
track.select track=2
lfo.table lfo=0 value="ANALOG CUBE"
lfo.posY lfo=0 value=64
```

```result
song.tracks[2].patch.lfo[0].posY: was 0, now 64
```

See also: [`lfo.pos`](cmd-modulation.md#lfo-pos), [`lfo.table`](cmd-modulation.md#lfo-table).

## lfo.posZ

```text
lfo.posZ lfo=WHOLE value=NUMBER
```

Where the LFO stands along its set's third side, for a set that has one.

Table: Arguments of lfo.posZ

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, from 0. |
| `value` | number | Yes | 0 to 127 |  |  |

See also: [`lfo.pos`](cmd-modulation.md#lfo-pos), [`lfo.posY`](cmd-modulation.md#lfo-posy), [`lfo.put`](cmd-modulation.md#lfo-put), [`lfo.rate`](cmd-modulation.md#lfo-rate).

## lfo.put

```text
lfo.put lfo=WHOLE settings=MAP
```

Sets several settings of an LFO at once. What it does not give stays.

Table: Arguments of lfo.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes | 0 to 3 |  | The settings, by name: `shape`, `rate`, `depth`, `delay`, `div`, `glide` and others. |
| `settings` | map | Yes |  |  | The settings, by name: `shape`, `rate`, `depth`, `delay`, `div`, `glide` and others. |

Needs: a track that is not AUDIO. Changes: the LFO of the sound.

Errors: `lfo.put REFUSED` when `k` is not 0 to 3, or the track is AUDIO.

> **Note:** An LFO is heard only when a route uses it.

```spl alone
track.select track=2
lfo.put lfo=0 settings={shape: 1, rate: 40}
say song.tracks[2].patch.lfo[0].rate
```

```result
40
```

See also: [`mod.wire`](cmd-modulation.md#mod-wire).

## lfo.rate

```text
lfo.rate lfo=WHOLE value=NUMBER
```

Sets the speed of a free LFO.

Table: Arguments of lfo.rate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, 0 to 3. |
| `value` | number | Yes | -64 to 127 |  | The speed on a scale from about 0.02 Hz at the bottom to about 80 Hz at the top. |

> **Note:** It has no effect while `lfo.sync` gives the LFO a note length.

```spl alone
track.select track=2
mod.wire source="LFO 1" target="CUTOFF" amount=40
lfo.rate lfo=0 value=70
```

```result
song.tracks[2].patch.lfo[0].rate: was 50, now 70
```

See also: [`lfo.sync`](cmd-modulation.md#lfo-sync), [`lfo.shape`](cmd-modulation.md#lfo-shape).

## lfo.record

```text
lfo.record lfo=WHOLE places=LIST [name=TEXT]
```

Keeps a movement of an LFO's place in its set as a path that loops. The page uses it when you record a drag.

Table: Arguments of lfo.record

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, 0 to 3. |
| `places` | list | Yes |  |  | The movement: a list of 2 or more maps with `x`, `y` and `z` from 0 to 127, and `t`, the time in milliseconds. |
| `name` | string | No |  |  | The name of the new path in the song's library. Without it, the program chooses one. |

Needs: fewer than 4 paths on the sound.

```spl alone
track.select track=2
lfo.record lfo=0 places=[{x: 0, t: 0}, {x: 100, t: 600}, {x: 30, t: 1200}]
```

```result
song.tracks[2].patch.mod[0].src: was 0, now 16
song.tracks[2].patch.mod[0].dst: was "OFF", now "LFO 1 SHAPE"
song.tracks[2].patch.mod[0].amt: was 0, now 100
song.tracks[2].patch.paths: added a list of 1
and 1 more changes
```

See also: [`lfo.wander`](cmd-modulation.md#lfo-wander), [`filter.record`](cmd-modulation.md#filter-record), [`paths.record`](cmd-paths.md#paths-record).

## lfo.retrig

```text
lfo.retrig lfo=WHOLE
```

Chooses whether an LFO starts its cycle again with each note. The command switches between the two, and a new sound has it on.

Table: Arguments of lfo.retrig

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, 0 to 3. |

```spl alone
track.select track=2
lfo.retrig lfo=0
```

```result
song.tracks[2].patch.lfo[0].retrig: was 1, now 0
```

See also: [`lfo.sync`](cmd-modulation.md#lfo-sync), [`lfo.uni`](cmd-modulation.md#lfo-uni).

## lfo.runs

```text
lfo.runs lfo=WHOLE how=TEXT
```

Whether the LFO starts with each note, turns once, runs free, or is one for all the notes.

Table: Arguments of lfo.runs

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, from 0. |
| `how` | string | Yes |  |  |  |

See also: [`lfo.record`](cmd-modulation.md#lfo-record), [`lfo.retrig`](cmd-modulation.md#lfo-retrig), [`lfo.shape`](cmd-modulation.md#lfo-shape), [`lfo.skew`](cmd-modulation.md#lfo-skew).

## lfo.shape

```text
lfo.shape lfo=WHOLE value=NUMBER
```

Chooses the shape of an LFO.

Table: Arguments of lfo.shape

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, 0 to 3. 0 is LFO 1. |
| `value` | number | Yes | 0 to 13 |  | 0 SINE, 1 TRIANGLE, 2 SAW UP, 3 SAW DOWN, 4 SQUARE, 5 PULSE, 6 SAMPLE & HOLD, 7 SMOOTH RANDOM, 8 STEPS, 9 BOUNCE, 10 EXPO RISE, 11 DRAWN, 12 GLIDE S&H, 13 CUBE. |

```spl alone
track.select track=2
mod.wire source="LFO 1" target="CUTOFF" amount=40
lfo.shape lfo=0 value=4
```

```result
song.tracks[2].patch.lfo[0].shape: was 0, now 4
song.tracks[2].patch.lfo[0].pos: was 0, now 63.5
```

See also: [`lfo.sync`](cmd-modulation.md#lfo-sync), [`lfo.rate`](cmd-modulation.md#lfo-rate), [`lfo.step`](cmd-modulation.md#lfo-step), [Modulation](../modulation.md#an-lfo-in-a-script).

## lfo.skew

```text
lfo.skew lfo=WHOLE value=NUMBER
```

The middle of the turn, earlier or later. A square's width.

Table: Arguments of lfo.skew

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, from 0. |
| `value` | number | Yes | -100 to 100 |  |  |

See also: [`lfo.runs`](cmd-modulation.md#lfo-runs), [`lfo.shape`](cmd-modulation.md#lfo-shape), [`lfo.step`](cmd-modulation.md#lfo-step), [`lfo.steps`](cmd-modulation.md#lfo-steps).

## lfo.step

```text
lfo.step step=WHOLE lfo=WHOLE value=WHOLE
```

Sets the level of one step of a drawn LFO. An LFO on another shape becomes DRAWN.

Table: Arguments of lfo.step

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes | 0 to 15, or to 31 with 32 steps |  | The step, counted from 0. |
| `lfo` | whole number | Yes |  |  | The LFO, 0 to 3. |
| `value` | whole number | Yes | -100 to 100 |  | The level. |

```spl alone
track.select track=2
lfo.step lfo=0 step=4 value=100
lfo.step lfo=0 step=12 value=-60
```

```result
song.tracks[2].patch.lfo[0].steps[12]: was -99, now -60
```

See also: [`lfo.steps`](cmd-modulation.md#lfo-steps), [`lfo.glide`](cmd-modulation.md#lfo-glide), [Modulation](../modulation.md).

## lfo.steps

```text
lfo.steps lfo=WHOLE steps=WHOLE
```

Sets how many steps a drawn LFO has. The steps drawn already are stretched to fit.

Table: Arguments of lfo.steps

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, 0 to 3. |
| `steps` | whole number | Yes | 16 or 32 |  | 16 or 32. |

```spl alone
track.select track=2
lfo.steps lfo=0 steps=32
```

```result
song.tracks[2].patch.lfo[0].shape: was 0, now 11
song.tracks[2].patch.lfo[0].steps length: was 0, now 32
```

See also: [`lfo.step`](cmd-modulation.md#lfo-step), [`lfo.shape`](cmd-modulation.md#lfo-shape).

## lfo.sync

```text
lfo.sync lfo=WHOLE value=NUMBER
```

Ties the length of an LFO's cycle to the tempo, or leaves it free.

Table: Arguments of lfo.sync

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, 0 to 3. |
| `value` | number | Yes | 0 to 20 |  | 0 FREE. From 1 the lengths grow: 1 is 1/32, 3 is 1/16, 6 is 1/8, 9 is 1/4, 12 is 1/2 and 14 is a bar. 15 to 20 are 2, 3, 4, 8, 16 and 32 bars. |

> **Note:** The numbers between are the triplets and the dotted notes. The triplets are 2 for 1/16T, 5 for 1/8T, 8 for 1/4T and 11 for 1/2T.

> **Note:** The dotted notes are 4 for 1/16, 7 for 1/8, 10 for 1/4 and 13 for 1/2.

```spl alone
track.select track=2
mod.wire source="LFO 1" target="CUTOFF" amount=40
lfo.sync lfo=0 value=9
```

```result
song.tracks[2].patch.lfo[0].div: was 0, now 9
```

See also: [`lfo.rate`](cmd-modulation.md#lfo-rate), [`lfo.retrig`](cmd-modulation.md#lfo-retrig).

## lfo.table

```text
lfo.table lfo=WHOLE value=NUMBER
```

Chooses the wave cube that an LFO reads its shape from. The shape becomes CUBE for every set but LFO SHAPES.

Table: Arguments of lfo.table

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, 0 to 3. |
| `value` | number | Yes | a set in the list |  | The place of the set in the list of [wave cubes](ref-wavetables.md), counted from 0, or its name in quotes. |

```spl alone
track.select track=2
lfo.table lfo=0 value="ANALOG CUBE"
```

```result
song.tracks[2].patch.lfo[0].shape: was 0, now 13
song.tracks[2].patch.lfo[0].table: was "LFO SHAPES", now "ANALOG CUBE"
```

See also: [`lfo.pos`](cmd-modulation.md#lfo-pos), [`lfo.shape`](cmd-modulation.md#lfo-shape), [`cube.try`](cmd-table.md#cube-try).

## lfo.uni

```text
lfo.uni lfo=WHOLE
```

Switches an LFO between two ranges: from -1 to 1 around the value, or from 0 to 1 on one side of it.

Table: Arguments of lfo.uni

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, 0 to 3. |

```spl alone
track.select track=2
lfo.uni lfo=0
```

```result
song.tracks[2].patch.lfo[0].uni: was 0, now 1
```

See also: [`mod.amt`](cmd-modulation.md#mod-amt), [`lfo.depth`](cmd-modulation.md#lfo-depth).

## lfo.wait

```text
lfo.wait lfo=WHOLE value=NUMBER
```

How long after the note the LFO begins.

Table: Arguments of lfo.wait

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, from 0. |
| `value` | number | Yes | 0 to 5000 |  |  |

See also: [`lfo.table`](cmd-modulation.md#lfo-table), [`lfo.uni`](cmd-modulation.md#lfo-uni), [`lfo.wander`](cmd-modulation.md#lfo-wander).

## lfo.wander

```text
lfo.wander lfo=WHOLE [seed=WHOLE]
```

Makes a path that wanders slowly around an LFO's place in its set, and routes it to the LFO's shape.

Table: Arguments of lfo.wander

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, 0 to 3. |
| `seed` | whole number | No |  |  | A number that chooses the path. The same number gives the same path. Without it, the time chooses. |

Needs: fewer than 4 paths on the sound. Changes: the paths of the sound, the song's library of paths, and one or more routes.

```spl alone
track.select track=2
lfo.wander lfo=0 seed=7
```

```result
song.tracks[2].patch.mod[0].src: was 0, now 16
song.tracks[2].patch.mod[0].dst: was "OFF", now "LFO 1 SHAPE"
song.tracks[2].patch.mod[0].amt: was 0, now 100
song.tracks[2].patch.paths: added a list of 1
and 1 more changes
```

See also: [`lfo.record`](cmd-modulation.md#lfo-record), [`filter.wander`](cmd-modulation.md#filter-wander), [`cube.wander`](cmd-table.md#cube-wander).

## mod.add

```text
mod.add group=WHOLE
```

Adds a route from LFO 1 to the first destination of a group, with an amount of 0.

Table: Arguments of mod.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `group` | whole number | Yes |  |  | The group of destinations, counted from 0, in the order of [the list of destinations](ref-destinations.md). |

Needs: a free route.

```spl alone
track.select track=2
mod.add group=6
```

```result
song.tracks[2].patch.mod[0].src: was 0, now 2
song.tracks[2].patch.mod[0].dst: was "OFF", now "PATCH LEVEL"
```

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [`mod.group`](cmd-modulation.md#mod-group), [`mod.amt`](cmd-modulation.md#mod-amt).

## mod.amt

```text
mod.amt route=WHOLE value=NUMBER
```

Sets how far a route moves its destination.

Table: Arguments of mod.amt

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `route` | whole number | Yes |  |  | The route, counted from 0. |
| `value` | number | Yes | -100 to 100 |  | The amount. Less than 0 moves the destination the other way. |

```spl alone
track.select track=2
mod.wire source="LFO 1" target="CUTOFF" amount=40
mod.amt route=0 value=-30
```

```result
song.tracks[2].patch.mod[0].amt: was 40, now -30
```

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [`lfo.depth`](cmd-modulation.md#lfo-depth).

## mod.dst

```text
mod.dst route=WHOLE value=TEXT
```

Sets the destination of a route.

Table: Arguments of mod.dst

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `route` | whole number | Yes |  |  | The route, counted from 0. |
| `value` | string | Yes |  |  | The name of the destination, such as `"RESONANCE"`. [Modulation destinations](ref-destinations.md) lists them. |

```spl alone
track.select track=2
mod.wire source="LFO 1" target="CUTOFF" amount=40
mod.dst route=0 value="RESONANCE"
```

```result
song.tracks[2].patch.mod[0].dst: was "CUTOFF", now "RESONANCE"
```

See also: [`mod.src`](cmd-modulation.md#mod-src), [`mod.group`](cmd-modulation.md#mod-group), [`mod.wire`](cmd-modulation.md#mod-wire).

## mod.group

```text
mod.group route=WHOLE value=WHOLE
```

Sets the destination of a route to the first one of a group.

Table: Arguments of mod.group

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `route` | whole number | Yes |  |  | The route, counted from 0. |
| `value` | whole number | Yes | a group in the list |  | The group, counted from 0, in the order of [the list of destinations](ref-destinations.md). |

```spl alone
track.select track=2
mod.wire source="LFO 1" target="CUTOFF" amount=40
mod.group route=0 value=6
```

```result
song.tracks[2].patch.mod[0].dst: was "CUTOFF", now "PATCH LEVEL"
```

See also: [`mod.dst`](cmd-modulation.md#mod-dst), [`mod.add`](cmd-modulation.md#mod-add).

## mod.init

```text
mod.init
```

Resets the four LFOs, the MOD ENV and all the routes of the sound. The operators and the filter stay as they are.

```spl alone
track.select track=2
mod.wire source="LFO 1" target="CUTOFF" amount=40
mod.init
```

```result
song.tracks[2].patch.mod[0].src: was 2, now 0
song.tracks[2].patch.mod[0].dst: was "CUTOFF", now "OFF"
song.tracks[2].patch.mod[0].amt: was 40, now 0
```

See also: [`mod.remove`](cmd-modulation.md#mod-remove), [`sound.init`](cmd-sound.md#sound-init).

## mod.modulate

```text
mod.modulate target=TEXT track=WHOLE [source=WHOLE] [stay=TRUE]
```

Adds a route from an LFO to a destination. The amount is 25, or 10 cents for a pitch.

Table: Arguments of mod.modulate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `target` | string | Yes |  |  | The destination, by its name, such as `"CUTOFF"`. |
| `track` | whole number | Yes |  |  | The track, counted from 0. The command selects it. |
| `source` | whole number | No |  |  | The source, by its number. Without it, the first LFO that no route uses. |
| `stay` | true or false | No |  |  | `true` stays on the page shown. |

Needs: a free route.

```spl alone
mod.modulate target="CUTOFF" track=2
```

```result
song.tracks[2].patch.mod[0].src: was 0, now 2
song.tracks[2].patch.mod[0].dst: was "OFF", now "CUTOFF"
song.tracks[2].patch.mod[0].amt: was 0, now 25
```

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [`mod.amt`](cmd-modulation.md#mod-amt).

## mod.remove

```text
mod.remove route=WHOLE
```

Removes a route. The other routes keep their numbers.

Table: Arguments of mod.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `route` | whole number | Yes |  |  | The route, counted from 0. |

Needs: a route that has a destination.

```spl alone
track.select track=2
mod.wire source="LFO 1" target="CUTOFF" amount=40
mod.remove route=0
```

```result
song.tracks[2].patch.mod[0].src: was 2, now 0
song.tracks[2].patch.mod[0].dst: was "CUTOFF", now "OFF"
song.tracks[2].patch.mod[0].amt: was 40, now 0
```

See also: [`mod.wire`](cmd-modulation.md#mod-wire), [`mod.init`](cmd-modulation.md#mod-init).

## mod.src

```text
mod.src route=WHOLE value=NUMBER
```

Sets the source of a route.

Table: Arguments of mod.src

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `route` | whole number | Yes |  |  | The route, counted from 0. |
| `value` | number | Yes | 0 to 29 |  | 0 OFF, 1 MOD ENV, 2 LFO 1, 3 LFO 2, 4 GLOBAL LFO, 5 VELOCITY, 6 KEY, 7 MOD WHEEL, 8 RANDOM, 9 AMP ENV, 10 LANE, 11 SINGER, 12 LFO 3, 13 LFO 4, 14 RELEASE VEL, 15 PRESSURE. 16 to 27 are the X, Y and Z of paths 1 to 4. 28 is SLIDE, where a finger is along its key. |

```spl alone
track.select track=2
mod.wire source="LFO 1" target="CUTOFF" amount=40
mod.src route=0 value=1
```

```result
song.tracks[2].patch.mod[0].src: was 2, now 1
```

See also: [`mod.dst`](cmd-modulation.md#mod-dst), [`mod.via`](cmd-modulation.md#mod-via), [`mod.wire`](cmd-modulation.md#mod-wire).

## mod.sweep

```text
mod.sweep operator=WHOLE
```

Makes an operator move through its cube by itself, each side at a slow rate of its own. Used again, it takes the routes away.

Table: Arguments of mod.sweep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `operator` | whole number | Yes |  |  | The operator, 0 for A to 3 for D. |

Needs: an operator. Changes: the LFOs and the routes of the sound.

Errors: `mod.sweep REFUSED` when there is no such operator.

```spl alone
track.select track=2
mod.sweep operator=0
```

```result
song.tracks[2].patch.lfo[0].rate: was 50, now 22
song.tracks[2].patch.mod length: was 6, now 8
```

See also: [`op.point`](cmd-op.md#op-point), [`mod.wire`](cmd-modulation.md#mod-wire).

## mod.via

```text
mod.via route=WHOLE value=NUMBER
```

Sets a second source that scales a route. With the mod wheel, the route comes in as the wheel goes up.

Table: Arguments of mod.via

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `route` | whole number | Yes |  |  | The route, counted from 0. |
| `value` | number | Yes | 0 to 29 |  | The second source, by its number, as in `mod.src`. 0 is none, and 7 is the mod wheel. |

```spl alone
track.select track=2
mod.wire source="LFO 1" target="PITCH" amount=5
mod.via route=0 value=7
```

```result
song.tracks[2].patch.mod[0].via: was 0, now 7
```

See also: [`mod.src`](cmd-modulation.md#mod-src), [`mod.amt`](cmd-modulation.md#mod-amt).

## mod.wire

```text
mod.wire source=WHOLE|TEXT target=TEXT amount=NUMBER [one=TRUE] [lfo=MAP] [key=TEXT]
```

Makes a route from a source to a destination. When a route joins the two already, it takes the new amount.

Table: Arguments of mod.wire

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `source` | whole number or string | Yes |  |  | The source, by its name, such as `"LFO 1"`, `"VELOCITY"` or `"MOD WHEEL"`, or by its number. |
| `target` | string | Yes |  |  | The destination, by its name, such as `"CUTOFF"`, `"PITCH"` or `"PAN"`. |
| `amount` | number | Yes | -100 to 100 |  | The amount. Less than 0 turns the movement upside down. |
| `one` | true or false | No |  |  | `true` makes this the only route to the destination: the others to it are taken away. With an amount of 0, the route goes. |
| `lfo` | map | No |  |  | Settings for the LFO the route comes from, by name, such as `rate` or `shape`. It is used when the source is an LFO. |
| `key` | string | No |  |  | Which setting, by name. |

Needs: a free route: a sound has 32.

```spl alone
track.select track=2
mod.wire source="LFO 1" target="CUTOFF" amount=40
```

```result
song.tracks[2].patch.mod[0].src: was 0, now 2
song.tracks[2].patch.mod[0].dst: was "OFF", now "CUTOFF"
song.tracks[2].patch.mod[0].amt: was 0, now 40
```

See also: [`mod.modulate`](cmd-modulation.md#mod-modulate), [`mod.via`](cmd-modulation.md#mod-via), [`mod.remove`](cmd-modulation.md#mod-remove), [`lfo.shape`](cmd-modulation.md#lfo-shape).

## Related topics

- [Modulation](../modulation.md)
- [The sound of a track](../sound.md)
- [An acid line](../acid.md)
