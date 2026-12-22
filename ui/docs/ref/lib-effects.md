# The effects library

<!-- reference -->

The `effects` library turns the knobs of the effects that you write in SPL. An `effect` block brings its other function along, which puts the effect in the song.

```text
use "effects"
```

Table: Functions of effects

| Function | What it does |
| --- | --- |
| [`effect_build`](#effect-build) | Puts a program in the designs of the song and opens it. |
| [`turn_on`](#turn-on) | Turns a knob of an effect on any track. |
| [`turn`](#turn) | Turns a knob of an effect on the selected track. |

## effect_build

```text
effect_build(p)
```

Puts a program in the designs of the song and opens it. An `effect` block calls this at its end, so a script has no need to.

Table: Parameters of effect_build

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | map | The program as the block compiles it. |

Returns: `none`.

```spl alone
use "effects"
track.select t=2
effect HALVES
  knob LEVEL = 50
  left = left * LEVEL
  right = right * LEVEL
end
design.use
say song.micro[0].name
```

```result
HALVES
```

See also: [`turn`](lib-effects.md#turn), [`design.program`](cmd-design.md#design-program), [The effect block](../effects.md).

## turn_on

```text
turn_on(t, slot, name, amount)
```

Turns a knob of an effect on any track.

Table: Parameters of turn_on

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | number | The track, counted from 0. |
| `slot` | number | The place of the effect among the inserts of the track, counted from 0. |
| `name` | string | The name of the knob. Capitals do not matter. |
| `amount` | number | A whole number from 0 to 100. |

Returns: `none`.

Errors: Choose an insert on this track. Choose a programmable effect. Use a whole number from 0 to 100. HALVES has no control called GAIN.

```spl alone
use "effects"
track.select t=2
effect HALVES
  knob LEVEL = 50
  left = left * LEVEL
  right = right * LEVEL
end
design.use
turn_on(2, 0, "level", 80)
say song.tracks[2].inserts[0].p
```

```result
[80, 50, 50, 50]
```

See also: [`turn`](lib-effects.md#turn), [`insert.param`](cmd-insert.md#insert-param).

## turn

```text
turn(name, amount)
```

Turns a knob of an effect on the selected track. It finds the effect by the name of the knob.

Table: Parameters of turn

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name of the knob. Capitals do not matter. |
| `amount` | number | A whole number from 0 to 100. |

Returns: `none`.

Errors: More than one effect has LEVEL. Use turn_on(track, slot, name, amount). No effect on this track has a control called GAIN.

```spl alone
use "effects"
track.select t=2
effect HALVES
  knob LEVEL = 50
  left = left * LEVEL
  right = right * LEVEL
end
design.use
turn("level", 80)
say song.tracks[2].inserts[0].p
```

```result
[80, 50, 50, 50]
```

See also: [`turn_on`](lib-effects.md#turn-on), [`insert.param`](cmd-insert.md#insert-param), [The effect block](../effects.md).

## Related topics

- [The effect block](../effects.md)
- [The effects rack, one by one](../effects-rack.md)
- [Filters](../filters.md)
