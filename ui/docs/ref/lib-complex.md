# The complex library

<!-- reference -->

FOUR COMPLEX VOICES (docs/COMPLEX-VOICES.md): Bellwether, Roundelay, Brigade and Spindrift, each a whole instrument that is one.

```text
use "complex"
```

It brings in [`racks`](lib-racks.md), [`classics`](lib-classics.md), and their functions work too.

Table: Functions of complex

| Function | What it does |
| --- | --- |
| [`complex_voice`](#complex-voice) | Instrument KIND in rack R, its knobs at SET, RIDES the knobs on the twelve, OUTS its two sides, HOLD ms its longest tail. |
| [`bellwether`](#bellwether) | BELLWETHER: a hand that turns and a hand that is locked. |
| [`roundelay`](#roundelay) | ROUNDELAY: three in a ring. |
| [`roundelays`](#roundelays) | The same with three of it to a key, as many keys as are held. |
| [`brigade`](#brigade) | BRIGADE: a ring of pails for each key, and a second line behind it. |
| [`spindrift`](#spindrift) | SPINDRIFT: two combs for each key, and what is blown into them. |

## complex_voice

```text
complex_voice(r, kind, title, set, rides, outs, hold)
```

Instrument KIND in rack R, its knobs at SET, RIDES the knobs on the twelve, OUTS its two sides, HOLD ms its longest tail.

Table: Parameters of complex_voice

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `kind` |  |  |
| `title` |  |  |
| `set` |  |  |
| `rides` |  |  |
| `outs` |  |  |
| `hold` |  |  |

## bellwether

```text
bellwether(r, set)
```

BELLWETHER: a hand that turns and a hand that is locked. Every key has a pair of its own.

Table: Parameters of bellwether

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `set` |  |  |

## roundelay

```text
roundelay(r, set)
```

ROUNDELAY: three in a ring. One key at a time sounds all three; what a key left going round goes on with the next.

Table: Parameters of roundelay

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `set` |  |  |

## roundelays

```text
roundelays(r, set)
```

The same with three of it to a key, as many keys as are held.

Table: Parameters of roundelays

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `set` |  |  |

## brigade

```text
brigade(r, set)
```

BRIGADE: a ring of pails for each key, and a second line behind it.

Table: Parameters of brigade

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `set` |  |  |

## spindrift

```text
spindrift(r, set)
```

SPINDRIFT: two combs for each key, and what is blown into them.

Table: Parameters of spindrift

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `set` |  |  |
