# The acoustics library

<!-- reference -->

ACOUSTICS, part of SPL's standard library: steps for physical-modeling acoustics lessons.

```text
use "acoustics"
```

Table: Functions of acoustics

| Function | What it does |
| --- | --- |
| [`ac_range`](#ac-range) | Set a physical parameter K within [LO, HI]; TO is where Show me sets it. |
| [`ac_compare`](#ac-compare) | Switch between two or more modeled instruments and compare them. |
| [`ac_explore`](#ac-explore) | Shape at least N physical parameters freely to explore the model's acoustic space. |
| [`ac_keep`](#ac-keep) | The last step: the instrument, as it is now, goes into the open song. |
| [`ac_at`](#ac-at) | What a step begins from: {posY: 100}. |
| [`ac_tune`](#ac-tune) | A step with a tune of its own: "open" or "chord" (PHRASES in ui/os/app/acoustics-room.js). |

## ac_range

```text
ac_range(goal, ask, model, k, lo, hi, to, recap, note)
```

Set a physical parameter K within [LO, HI]; TO is where Show me sets it.

Table: Parameters of ac_range

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` |  |  |
| `ask` |  |  |
| `model` |  |  |
| `k` |  |  |
| `lo` |  |  |
| `hi` |  |  |
| `to` |  |  |
| `recap` |  |  |
| `note` |  |  |

## ac_compare

```text
ac_compare(goal, ask, model, models, recap, note)
```

Switch between two or more modeled instruments and compare them.

Table: Parameters of ac_compare

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` |  |  |
| `ask` |  |  |
| `model` |  |  |
| `models` |  |  |
| `recap` |  |  |
| `note` |  |  |

## ac_explore

```text
ac_explore(goal, ask, model, ks, n, recap, note)
```

Shape at least N physical parameters freely to explore the model's acoustic space.

Table: Parameters of ac_explore

| Parameter | Type | Description |
| --- | --- | --- |
| `goal` |  |  |
| `ask` |  |  |
| `model` |  |  |
| `ks` |  |  |
| `n` |  |  |
| `recap` |  |  |
| `note` |  |  |

## ac_keep

```text
ac_keep(ask, model, recap)
```

The last step: the instrument, as it is now, goes into the open song.

Table: Parameters of ac_keep

| Parameter | Type | Description |
| --- | --- | --- |
| `ask` |  |  |
| `model` |  |  |
| `recap` |  |  |

## ac_at

```text
ac_at(s, vals)
```

What a step begins from: {posY: 100}.

Table: Parameters of ac_at

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |
| `vals` |  |  |

## ac_tune

```text
ac_tune(s, name)
```

A step with a tune of its own: "open" or "chord" (PHRASES in ui/os/app/acoustics-room.js).

Table: Parameters of ac_tune

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |
| `name` |  |  |
