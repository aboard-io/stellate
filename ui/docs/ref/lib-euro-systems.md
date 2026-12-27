# The euro-systems library

<!-- reference -->

The euro-systems library brings every Eurorack module at once, and adds a short way to plug in many cords.

```text
use "euro-systems"
```

It brings in [`euro-sources`](lib-euro-sources.md), [`euro-shapers`](lib-euro-shapers.md), [`euro-control`](lib-euro-control.md), [`euro-sequence`](lib-euro-sequence.md), [`euro-models`](lib-euro-models.md), [`euro-voices`](lib-euro-voices.md), [`euro-cube`](lib-euro-cube.md), [`euro-units`](lib-euro-units.md), [`euro-effects`](lib-euro-effects.md), [`euro-tools`](lib-euro-tools.md), [`euro-sound`](lib-euro-sound.md), and their functions work too.

Start a rack for a case with `use "euro-systems"`, and make the case with `eurorack`.

Table: Functions of euro-systems

| Function | What it does |
| --- | --- |
| [`cords`](#cords) | Plugs in many cords at once. |

## cords

```text
cords(pairs)
```

Plugs in many cords at once.

Table: Parameters of cords

| Parameter | Type | Description |
| --- | --- | --- |
| `pairs` | list | The cords, each a list of the output jack and the input jack. |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let f = ladder(r, "LADDER")
let way = output2(r, "OUTPUT")
cords([[osc.saw, f.input], [f.out, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
and 4 more changes
```

See also: [`patch`](lib-racks.md#patch), [`turn`](lib-euro.md#turn).

## Related topics

- [Modular racks](../racks.md)
