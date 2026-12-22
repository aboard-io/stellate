# Envelope, LFO and modulation commands

<!-- reference -->

Envelope, LFO and modulation commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`env.add`](#env-add) | Add a point after the one picked. |
| [`env.invert`](#env-invert) | Upside down: it falls where it rose. |
| [`env.le`](#env-le) | The loop turns at this point. |
| [`env.loop`](#env-loop) | Repeat from START to END, go back and forth, or hold at the last point. |
| [`env.ls`](#env-ls) | The loop goes back to this point. |
| [`env.mseg`](#env-mseg) | Draw the envelope as points: curves, a loop. |
| [`env.pick`](#env-pick) | Point 1: edit its time, level and curve. |
| [`env.point`](#env-point) | How long it takes to get to this point, in ms. |
| [`env.remove`](#env-remove) | Remove the point picked. |
| [`env.sus`](#env-sus) | Hold here while the key is down. |
| [`env.value`](#env-value) | An envelope time. |
| [`filter.lay`](#filter-lay) | The filter walks the path, PATH n to CUTOFF, RESONANCE and ENV on MOD. |
| [`filter.record`](#filter-record) | A path of where the filter's point went, timed, for the filter to loop. |
| [`filter.wander`](#filter-wander) | A looping path that wanders round the filter's point. Again for another. |
| [`lfo.delay`](#lfo-delay) | Fade in after the note starts. |
| [`lfo.depth`](#lfo-depth) | How much of the LFO the routes get. A route to LFO AMOUNT moves it. |
| [`lfo.glide`](#lfo-glide) | How much of each step glides from the last, for DRAWN and GLIDE S&H. |
| [`lfo.pos`](#lfo-pos) | Where LFO 1 stands in its cube, on a shape or blended between two. |
| [`lfo.posY`](#lfo-posy) | Where the LFO stands along its set's second side, for a set that has one. |
| [`lfo.rate`](#lfo-rate) | Free rate, 0.02 Hz to 80 Hz. |
| [`lfo.record`](#lfo-record) | A path of where LFO 1's point went, timed, for its shape to loop. |
| [`lfo.retrig`](#lfo-retrig) | Restart with each note. |
| [`lfo.shape`](#lfo-shape) | A smooth swing up and down. |
| [`lfo.step`](#lfo-step) | Draw the steps with the mouse or a finger. |
| [`lfo.steps`](#lfo-steps) | Draw sixteen steps. |
| [`lfo.sync`](#lfo-sync) | FREE, or a note length or a number of bars at the tempo. |
| [`lfo.table`](#lfo-table) | The set of waves the LFO moves between, LFO SHAPES or any other. |
| [`lfo.uni`](#lfo-uni) | Unipolar: 0 to 1 instead of -1 to 1. |
| [`lfo.wander`](#lfo-wander) | A looping path that wanders LFO 1's shape, a new one each press. |
| [`mod.add`](#mod-add) | Add a route to. |
| [`mod.amt`](#mod-amt) | Route amount, positive or negative. |
| [`mod.dst`](#mod-dst) | Route destination. |
| [`mod.group`](#mod-group) | Route destination group. |
| [`mod.init`](#mod-init) | Reset the LFOs, mod envelope and routes. |
| [`mod.modulate`](#mod-modulate) |  |
| [`mod.remove`](#mod-remove) | Remove the route. |
| [`mod.src`](#mod-src) | Route source. |
| [`mod.via`](#mod-via) | Route via. |
| [`mod.wire`](#mod-wire) | A route from a script: a source, a destination and an amount, in a free slot. |

## env.add

```text
env.add where=TEXT k=WHOLE
```

Add a point after the one picked.

Table: Arguments of env.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |

See also: [`env.invert`](cmd-modulation.md#env-invert), [`env.le`](cmd-modulation.md#env-le).

## env.invert

```text
env.invert where=TEXT k=WHOLE
```

Upside down: it falls where it rose.

Table: Arguments of env.invert

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |

See also: [`env.add`](cmd-modulation.md#env-add), [`env.le`](cmd-modulation.md#env-le), [`env.loop`](cmd-modulation.md#env-loop).

## env.le

```text
env.le where=TEXT k=WHOLE
```

The loop turns at this point.

Table: Arguments of env.le

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |

See also: [`env.add`](cmd-modulation.md#env-add), [`env.invert`](cmd-modulation.md#env-invert), [`env.loop`](cmd-modulation.md#env-loop), [`env.ls`](cmd-modulation.md#env-ls).

## env.loop

```text
env.loop where=TEXT k=WHOLE value=NUMBER
```

Repeat from START to END, go back and forth, or hold at the last point.

Table: Arguments of env.loop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`env.invert`](cmd-modulation.md#env-invert), [`env.le`](cmd-modulation.md#env-le), [`env.ls`](cmd-modulation.md#env-ls), [`env.mseg`](cmd-modulation.md#env-mseg).

## env.ls

```text
env.ls where=TEXT k=WHOLE
```

The loop goes back to this point.

Table: Arguments of env.ls

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |

See also: [`env.le`](cmd-modulation.md#env-le), [`env.loop`](cmd-modulation.md#env-loop), [`env.mseg`](cmd-modulation.md#env-mseg), [`env.pick`](cmd-modulation.md#env-pick).

## env.mseg

```text
env.mseg where=TEXT k=WHOLE
```

Draw the envelope as points: curves, a loop.

Table: Arguments of env.mseg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |

See also: [`env.loop`](cmd-modulation.md#env-loop), [`env.ls`](cmd-modulation.md#env-ls), [`env.pick`](cmd-modulation.md#env-pick), [`env.point`](cmd-modulation.md#env-point).

## env.pick

```text
env.pick where=TEXT k=WHOLE i=WHOLE
```

Point 1: edit its time, level and curve.

Table: Arguments of env.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |
| `i` | whole number | Yes |  |  |  |

See also: [`env.ls`](cmd-modulation.md#env-ls), [`env.mseg`](cmd-modulation.md#env-mseg), [`env.point`](cmd-modulation.md#env-point), [`env.remove`](cmd-modulation.md#env-remove).

## env.point

```text
env.point where=TEXT k=WHOLE i=WHOLE key=TEXT value=NUMBER
```

How long it takes to get to this point, in ms.

Table: Arguments of env.point

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |
| `i` | whole number | Yes |  |  |  |
| `key` | string | Yes |  |  |  |
| `value` | number | Yes | 0 to 30000 |  |  |

See also: [`env.mseg`](cmd-modulation.md#env-mseg), [`env.pick`](cmd-modulation.md#env-pick), [`env.remove`](cmd-modulation.md#env-remove), [`env.sus`](cmd-modulation.md#env-sus).

## env.remove

```text
env.remove where=TEXT k=WHOLE
```

Remove the point picked.

Table: Arguments of env.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |

See also: [`env.pick`](cmd-modulation.md#env-pick), [`env.point`](cmd-modulation.md#env-point), [`env.sus`](cmd-modulation.md#env-sus), [`env.value`](cmd-modulation.md#env-value).

## env.sus

```text
env.sus where=TEXT k=WHOLE
```

Hold here while the key is down.

Table: Arguments of env.sus

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `where` | string | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |

See also: [`env.point`](cmd-modulation.md#env-point), [`env.remove`](cmd-modulation.md#env-remove), [`env.value`](cmd-modulation.md#env-value).

## env.value

```text
env.value k=WHOLE key=TEXT where=TEXT value=NUMBER
```

An envelope time.

Table: Arguments of env.value

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `key` | string | Yes |  |  |  |
| `where` | string | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`env.remove`](cmd-modulation.md#env-remove), [`env.sus`](cmd-modulation.md#env-sus).

## filter.lay

```text
filter.lay i=WHOLE
```

The filter walks the path, PATH n to CUTOFF, RESONANCE and ENV on MOD.

Table: Arguments of filter.lay

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`filter.record`](cmd-modulation.md#filter-record), [`filter.wander`](cmd-modulation.md#filter-wander).

## filter.record

```text
filter.record places=LIST [name=TEXT]
```

A path of where the filter's point went, timed, for the filter to loop.

Table: Arguments of filter.record

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `places` | list | Yes |  |  |  |
| `name` | string | No |  |  |  |

See also: [`filter.lay`](cmd-modulation.md#filter-lay), [`filter.wander`](cmd-modulation.md#filter-wander).

## filter.wander

```text
filter.wander [seed=WHOLE]
```

A looping path that wanders round the filter's point. Again for another.

Table: Arguments of filter.wander

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `seed` | whole number | No |  |  |  |

See also: [`filter.lay`](cmd-modulation.md#filter-lay), [`filter.record`](cmd-modulation.md#filter-record).

## lfo.delay

```text
lfo.delay k=WHOLE value=NUMBER
```

Fade in after the note starts.

Table: Arguments of lfo.delay

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 5000 |  |  |

See also: [`lfo.depth`](cmd-modulation.md#lfo-depth), [`lfo.glide`](cmd-modulation.md#lfo-glide).

## lfo.depth

```text
lfo.depth k=WHOLE value=NUMBER
```

How much of the LFO the routes get. A route to LFO AMOUNT moves it.

Table: Arguments of lfo.depth

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 100 |  |  |

See also: [`lfo.delay`](cmd-modulation.md#lfo-delay), [`lfo.glide`](cmd-modulation.md#lfo-glide), [`lfo.pos`](cmd-modulation.md#lfo-pos).

## lfo.glide

```text
lfo.glide k=WHOLE value=NUMBER
```

How much of each step glides from the last, for DRAWN and GLIDE S&H.

Table: Arguments of lfo.glide

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 100 |  |  |

See also: [`lfo.delay`](cmd-modulation.md#lfo-delay), [`lfo.depth`](cmd-modulation.md#lfo-depth), [`lfo.pos`](cmd-modulation.md#lfo-pos), [`lfo.posY`](cmd-modulation.md#lfo-posy).

## lfo.pos

```text
lfo.pos k=WHOLE value=NUMBER
```

Where LFO 1 stands in its cube, on a shape or blended between two.

Table: Arguments of lfo.pos

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 127 |  |  |

See also: [`lfo.depth`](cmd-modulation.md#lfo-depth), [`lfo.glide`](cmd-modulation.md#lfo-glide), [`lfo.posY`](cmd-modulation.md#lfo-posy), [`lfo.rate`](cmd-modulation.md#lfo-rate).

## lfo.posY

```text
lfo.posY k=WHOLE value=NUMBER
```

Where the LFO stands along its set's second side, for a set that has one.

Table: Arguments of lfo.posY

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 127 |  |  |

See also: [`lfo.glide`](cmd-modulation.md#lfo-glide), [`lfo.pos`](cmd-modulation.md#lfo-pos), [`lfo.rate`](cmd-modulation.md#lfo-rate), [`lfo.record`](cmd-modulation.md#lfo-record).

## lfo.rate

```text
lfo.rate k=WHOLE value=NUMBER
```

Free rate, 0.02 Hz to 80 Hz.

Table: Arguments of lfo.rate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes | -64 to 127 |  |  |

See also: [`lfo.pos`](cmd-modulation.md#lfo-pos), [`lfo.posY`](cmd-modulation.md#lfo-posy), [`lfo.record`](cmd-modulation.md#lfo-record), [`lfo.retrig`](cmd-modulation.md#lfo-retrig).

## lfo.record

```text
lfo.record k=WHOLE places=LIST [name=TEXT]
```

A path of where LFO 1's point went, timed, for its shape to loop.

Table: Arguments of lfo.record

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `places` | list | Yes |  |  |  |
| `name` | string | No |  |  |  |

See also: [`lfo.posY`](cmd-modulation.md#lfo-posy), [`lfo.rate`](cmd-modulation.md#lfo-rate), [`lfo.retrig`](cmd-modulation.md#lfo-retrig), [`lfo.shape`](cmd-modulation.md#lfo-shape).

## lfo.retrig

```text
lfo.retrig k=WHOLE
```

Restart with each note.

Table: Arguments of lfo.retrig

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`lfo.rate`](cmd-modulation.md#lfo-rate), [`lfo.record`](cmd-modulation.md#lfo-record), [`lfo.shape`](cmd-modulation.md#lfo-shape), [`lfo.step`](cmd-modulation.md#lfo-step).

## lfo.shape

```text
lfo.shape k=WHOLE value=NUMBER
```

A smooth swing up and down.

Table: Arguments of lfo.shape

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 13 |  |  |

See also: [`lfo.record`](cmd-modulation.md#lfo-record), [`lfo.retrig`](cmd-modulation.md#lfo-retrig), [`lfo.step`](cmd-modulation.md#lfo-step), [`lfo.steps`](cmd-modulation.md#lfo-steps).

## lfo.step

```text
lfo.step i=WHOLE k=WHOLE value=WHOLE
```

Draw the steps with the mouse or a finger.

Table: Arguments of lfo.step

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`lfo.retrig`](cmd-modulation.md#lfo-retrig), [`lfo.shape`](cmd-modulation.md#lfo-shape), [`lfo.steps`](cmd-modulation.md#lfo-steps), [`lfo.sync`](cmd-modulation.md#lfo-sync).

## lfo.steps

```text
lfo.steps k=WHOLE n=WHOLE
```

Draw sixteen steps.

Table: Arguments of lfo.steps

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `n` | whole number | Yes |  |  |  |

See also: [`lfo.shape`](cmd-modulation.md#lfo-shape), [`lfo.step`](cmd-modulation.md#lfo-step), [`lfo.sync`](cmd-modulation.md#lfo-sync), [`lfo.table`](cmd-modulation.md#lfo-table).

## lfo.sync

```text
lfo.sync k=WHOLE value=NUMBER
```

FREE, or a note length or a number of bars at the tempo.

Table: Arguments of lfo.sync

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 20 |  |  |

See also: [`lfo.step`](cmd-modulation.md#lfo-step), [`lfo.steps`](cmd-modulation.md#lfo-steps), [`lfo.table`](cmd-modulation.md#lfo-table), [`lfo.uni`](cmd-modulation.md#lfo-uni).

## lfo.table

```text
lfo.table k=WHOLE value=NUMBER
```

The set of waves the LFO moves between, LFO SHAPES or any other.

Table: Arguments of lfo.table

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`lfo.steps`](cmd-modulation.md#lfo-steps), [`lfo.sync`](cmd-modulation.md#lfo-sync), [`lfo.uni`](cmd-modulation.md#lfo-uni), [`lfo.wander`](cmd-modulation.md#lfo-wander).

## lfo.uni

```text
lfo.uni k=WHOLE
```

Unipolar: 0 to 1 instead of -1 to 1.

Table: Arguments of lfo.uni

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`lfo.sync`](cmd-modulation.md#lfo-sync), [`lfo.table`](cmd-modulation.md#lfo-table), [`lfo.wander`](cmd-modulation.md#lfo-wander).

## lfo.wander

```text
lfo.wander k=WHOLE [seed=WHOLE]
```

A looping path that wanders LFO 1's shape, a new one each press.

Table: Arguments of lfo.wander

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `seed` | whole number | No |  |  |  |

See also: [`lfo.table`](cmd-modulation.md#lfo-table), [`lfo.uni`](cmd-modulation.md#lfo-uni).

## mod.add

```text
mod.add g=WHOLE
```

Add a route to.

Table: Arguments of mod.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `g` | whole number | Yes |  |  |  |

See also: [`mod.amt`](cmd-modulation.md#mod-amt), [`mod.dst`](cmd-modulation.md#mod-dst).

## mod.amt

```text
mod.amt k=WHOLE value=NUMBER
```

Route amount, positive or negative.

Table: Arguments of mod.amt

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes | -100 to 100 |  |  |

See also: [`mod.add`](cmd-modulation.md#mod-add), [`mod.dst`](cmd-modulation.md#mod-dst), [`mod.group`](cmd-modulation.md#mod-group).

## mod.dst

```text
mod.dst k=WHOLE value=TEXT
```

Route destination.

Table: Arguments of mod.dst

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`mod.add`](cmd-modulation.md#mod-add), [`mod.amt`](cmd-modulation.md#mod-amt), [`mod.group`](cmd-modulation.md#mod-group), [`mod.init`](cmd-modulation.md#mod-init).

## mod.group

```text
mod.group k=WHOLE value=WHOLE
```

Route destination group.

Table: Arguments of mod.group

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`mod.amt`](cmd-modulation.md#mod-amt), [`mod.dst`](cmd-modulation.md#mod-dst), [`mod.init`](cmd-modulation.md#mod-init), [`mod.modulate`](cmd-modulation.md#mod-modulate).

## mod.init

```text
mod.init
```

Reset the LFOs, mod envelope and routes.

See also: [`mod.dst`](cmd-modulation.md#mod-dst), [`mod.group`](cmd-modulation.md#mod-group), [`mod.modulate`](cmd-modulation.md#mod-modulate), [`mod.remove`](cmd-modulation.md#mod-remove).

## mod.modulate

```text
mod.modulate dst=TEXT t=WHOLE [src=WHOLE] [stay=TRUE]
```

Table: Arguments of mod.modulate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `dst` | string | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |
| `src` | whole number | No |  |  |  |
| `stay` | true or false | No |  |  |  |

See also: [`mod.group`](cmd-modulation.md#mod-group), [`mod.init`](cmd-modulation.md#mod-init), [`mod.remove`](cmd-modulation.md#mod-remove), [`mod.src`](cmd-modulation.md#mod-src).

## mod.remove

```text
mod.remove k=WHOLE
```

Remove the route.

Table: Arguments of mod.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`mod.init`](cmd-modulation.md#mod-init), [`mod.modulate`](cmd-modulation.md#mod-modulate), [`mod.src`](cmd-modulation.md#mod-src), [`mod.via`](cmd-modulation.md#mod-via).

## mod.src

```text
mod.src k=WHOLE value=NUMBER
```

Route source.

Table: Arguments of mod.src

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 27 |  |  |

See also: [`mod.modulate`](cmd-modulation.md#mod-modulate), [`mod.remove`](cmd-modulation.md#mod-remove), [`mod.via`](cmd-modulation.md#mod-via), [`mod.wire`](cmd-modulation.md#mod-wire).

## mod.via

```text
mod.via k=WHOLE value=NUMBER
```

Route via.

Table: Arguments of mod.via

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 27 |  |  |

See also: [`mod.remove`](cmd-modulation.md#mod-remove), [`mod.src`](cmd-modulation.md#mod-src), [`mod.wire`](cmd-modulation.md#mod-wire).

## mod.wire

```text
mod.wire src=WHOLE|TEXT dst=TEXT amt=NUMBER
```

A route from a script: a source, a destination and an amount, in a free slot.

Table: Arguments of mod.wire

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `src` | whole number or string | Yes |  |  |  |
| `dst` | string | Yes |  |  |  |
| `amt` | number | Yes |  |  |  |

See also: [`mod.src`](cmd-modulation.md#mod-src), [`mod.via`](cmd-modulation.md#mod-via).
