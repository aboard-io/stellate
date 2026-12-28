# The euro-effects library

<!-- reference -->

The euro-effects library makes a module of any effect: the effects of the machine, the microcode effects that come with it, and your own.

```text
use "euro-effects"
```

It brings in [`euro`](lib-euro.md), and their functions work too.

`use "euro-systems"` brings this library with the others, and the examples here do that.

An effect runs once for the track, and not once for each note, so an echo rings on from note to note. A rack holds four heavy effects. The table at the end says which are heavy.

A cord with a sound goes to IN L and IN R. IN R is the same as IN L until a cord is in it. A setting with a jack can be moved by a voltage, and a voltage of 1 is the whole reach of the knob.

Table: Functions of euro-effects

| Function | What it does |
| --- | --- |
| [`effect`](#effect) | Makes a module that is an effect. |
| [`turned`](#turned) | Sets a knob of an effect. |
| [`cv`](#cv) | Returns the jack of a setting, for a cord with a voltage. |
| [`mode`](#mode) | Chooses a mode of an effect that has modes, such as FILTER, MULTIMODE or CONVOLVER. |

## effect

```text
effect(r, name, kind)
```

Makes a module that is an effect. Its knobs, their ranges and where they start are those of the effect.

Table: Parameters of effect

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `kind` | string | The name of the effect, such as "VERBLAB", "DELAYLAB" or "FLOAT DELAY", or of an effect of your own in the song. |

Returns: (map) The jacks `in_l`, `in_r`, `key`, `out_l` and `out_r`. `key` is there for an effect that listens to a second sound.

Errors: Refused when the rack has four heavy effects and this is a fifth, and when there is no effect of that name.

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let e = effect(r, "VERBLAB", "HALL")
let way = output2(r, "OUTPUT")
cords([[osc.saw, e.in_l], [e.out_l, way.in1], [e.out_r, way.in2]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

See also: [`turned`](lib-euro-effects.md#turned), [`cv`](lib-euro-effects.md#cv), [`rack.module`](cmd-sound.md#rack-module).

## turned

```text
turned(e, setting, value)
```

Sets a knob of an effect.

Table: Parameters of turned

| Parameter | Type | Description |
| --- | --- | --- |
| `e` | map | The effect, as `effect` returned it. |
| `setting` | string | The name on the panel in small letters, with an underscore for a space or a hyphen, such as "pre_delay". |
| `value` | number | 0 to 100, or for a list the number of the choice, counted from 0. |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let e = effect(r, "VERBLAB", "HALL")
turned(e, "size", 80)
turned(e, "mix", 40)
let way = output2(r, "OUTPUT")
cords([[osc.saw, e.in_l], [e.out_l, way.in1], [e.out_r, way.in2]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

See also: [`effect`](lib-euro-effects.md#effect), [`mode`](lib-euro-effects.md#mode).

## cv

```text
cv(e, setting)
```

Returns the jack of a setting, for a cord with a voltage.

Table: Parameters of cv

| Parameter | Type | Description |
| --- | --- | --- |
| `e` | map | The effect, as `effect` returned it. |
| `setting` | string | The name on the panel, as `turned` takes it. |

Returns: (map) The jack.

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let slow = lfo4(r, "LFO")
let e = effect(r, "FILTER", "FILTER")
let way = output2(r, "OUTPUT")
cords([[osc.saw, e.in_l], [e.out_l, way.in1], [e.out_r, way.in2]])
patch(slow.sine, cv(e, "cutoff"))
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 5 more changes
```

See also: [`turned`](lib-euro-effects.md#turned), [`patch`](lib-racks.md#patch).

## The effects

See [Insert effects](ref-inserts.md) for the labs and their controls.
Use the name of the lab in the rack and turn its parts by their setting names.

## Related topics

- [Modular racks](../racks.md)
- [The effect block](../effects.md)
