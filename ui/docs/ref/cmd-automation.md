# Automation commands

<!-- reference -->

Automation commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`auto.add`](#auto-add) | Add a new arrangement-spanning automation lane. |
| [`auto.clear`](#auto-clear) | Flatten this automation lane back to a neutral horizontal line. |
| [`auto.curve`](#auto-curve) | Cycle curve interpolation shape (LINEAR, EXP, LOG, SMOOTH, STEP). |
| [`auto.mode`](#auto-mode) | Switch automation mode between OVERRIDE and OFFSET. |
| [`auto.point`](#auto-point) | Add or move a breakpoint on this automation curve. |
| [`auto.pointDel`](#auto-pointdel) | Delete a breakpoint from this automation curve. |
| [`auto.preset`](#auto-preset) | Draw a whole shape across the song, such as RISE, FALL or SWELL. |
| [`auto.rec`](#auto-rec) | Record knob and XY pad moves onto automation lanes as you play. |
| [`auto.remove`](#auto-remove) | Remove this arrangement automation lane. |
| [`auto.show`](#auto-show) | Show or hide arrangement-spanning automation lanes beneath the timeline. |
| [`auto.toggle`](#auto-toggle) | Enable or bypass this arrangement automation lane. |
| [`lane.add`](#lane-add) |  |
| [`lane.automate`](#lane-automate) |  |
| [`lane.clear`](#lane-clear) | Clear the lane. |
| [`lane.dst`](#lane-dst) | What the lane moves. |
| [`lane.humanize`](#lane-humanize) | Random drift around the values drawn. |
| [`lane.intensity`](#lane-intensity) | How far the shape goes (STEP has none). |
| [`lane.invert`](#lane-invert) | Flip the lane: high becomes low. |
| [`lane.length`](#lane-length) | Loop this lane in 1 to 256 steps. Zero follows the pattern. |
| [`lane.line`](#lane-line) | A straight line between two values. |
| [`lane.on`](#lane-on) | Turn the lane on or off. |
| [`lane.play`](#lane-play) | Lane plays. |
| [`lane.ramp`](#lane-ramp) | A ramp from the lowest value to the highest. |
| [`lane.randomize`](#lane-randomize) | Random values within the range drawn. |
| [`lane.remove`](#lane-remove) | Remove this lane. |
| [`lane.set`](#lane-set) | Draw the lane. |
| [`lane.shape`](#lane-shape) | How the lane moves between its steps. |
| [`lane.smooth`](#lane-smooth) | Smooth the lane. |
| [`lane.tab`](#lane-tab) | A lane. |
| [`lane.tool`](#lane-tool) | Lane tool. |
| [`lane.zoom`](#lane-zoom) | Taller lanes. |

## auto.add

```text
auto.add [track=WHOLE] [param=TEXT] [label=TEXT]
```

Add a new arrangement-spanning automation lane.

Table: Arguments of auto.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  |  |
| `param` | string | No |  |  |  |
| `label` | string | No |  |  |  |

See also: [`auto.clear`](cmd-automation.md#auto-clear), [`auto.curve`](cmd-automation.md#auto-curve).

## auto.clear

```text
auto.clear id=TEXT
```

Flatten this automation lane back to a neutral horizontal line.

Table: Arguments of auto.clear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  |  |

See also: [`auto.add`](cmd-automation.md#auto-add), [`auto.curve`](cmd-automation.md#auto-curve), [`auto.mode`](cmd-automation.md#auto-mode).

## auto.curve

```text
auto.curve id=TEXT index=WHOLE [curve=TEXT]
```

Cycle curve interpolation shape (LINEAR, EXP, LOG, SMOOTH, STEP).

Table: Arguments of auto.curve

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  |  |
| `index` | whole number | Yes |  |  |  |
| `curve` | string | No |  |  |  |

See also: [`auto.add`](cmd-automation.md#auto-add), [`auto.clear`](cmd-automation.md#auto-clear), [`auto.mode`](cmd-automation.md#auto-mode), [`auto.point`](cmd-automation.md#auto-point).

## auto.mode

```text
auto.mode id=TEXT [mode=TEXT]
```

Switch automation mode between OVERRIDE and OFFSET.

Table: Arguments of auto.mode

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  |  |
| `mode` | string | No |  |  |  |

See also: [`auto.clear`](cmd-automation.md#auto-clear), [`auto.curve`](cmd-automation.md#auto-curve), [`auto.point`](cmd-automation.md#auto-point), [`auto.pointDel`](cmd-automation.md#auto-pointdel).

## auto.point

```text
auto.point id=TEXT bar=NUMBER val=NUMBER [curve=TEXT] [index=WHOLE]
```

Add or move a breakpoint on this automation curve.

Table: Arguments of auto.point

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  |  |
| `bar` | number | Yes |  |  |  |
| `val` | number | Yes |  |  |  |
| `curve` | string | No |  |  |  |
| `index` | whole number | No |  |  |  |

See also: [`auto.curve`](cmd-automation.md#auto-curve), [`auto.mode`](cmd-automation.md#auto-mode), [`auto.pointDel`](cmd-automation.md#auto-pointdel), [`auto.preset`](cmd-automation.md#auto-preset).

## auto.pointDel

```text
auto.pointDel id=TEXT index=WHOLE
```

Delete a breakpoint from this automation curve.

Table: Arguments of auto.pointDel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  |  |
| `index` | whole number | Yes |  |  |  |

See also: [`auto.mode`](cmd-automation.md#auto-mode), [`auto.point`](cmd-automation.md#auto-point), [`auto.preset`](cmd-automation.md#auto-preset), [`auto.rec`](cmd-automation.md#auto-rec).

## auto.preset

```text
auto.preset id=TEXT kind=TEXT
```

Draw a whole shape across the song, such as RISE, FALL or SWELL.

Table: Arguments of auto.preset

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  |  |
| `kind` | string | Yes |  |  |  |

See also: [`auto.point`](cmd-automation.md#auto-point), [`auto.pointDel`](cmd-automation.md#auto-pointdel), [`auto.rec`](cmd-automation.md#auto-rec), [`auto.remove`](cmd-automation.md#auto-remove).

## auto.rec

```text
auto.rec [on=WHOLE]
```

Record knob and XY pad moves onto automation lanes as you play.

Table: Arguments of auto.rec

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | whole number | No |  |  |  |

See also: [`auto.pointDel`](cmd-automation.md#auto-pointdel), [`auto.preset`](cmd-automation.md#auto-preset), [`auto.remove`](cmd-automation.md#auto-remove), [`auto.show`](cmd-automation.md#auto-show).

## auto.remove

```text
auto.remove id=TEXT
```

Remove this arrangement automation lane.

Table: Arguments of auto.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  |  |

See also: [`auto.preset`](cmd-automation.md#auto-preset), [`auto.rec`](cmd-automation.md#auto-rec), [`auto.show`](cmd-automation.md#auto-show), [`auto.toggle`](cmd-automation.md#auto-toggle).

## auto.show

```text
auto.show [on=WHOLE]
```

Show or hide arrangement-spanning automation lanes beneath the timeline.

Table: Arguments of auto.show

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | whole number | No |  |  |  |

See also: [`auto.rec`](cmd-automation.md#auto-rec), [`auto.remove`](cmd-automation.md#auto-remove), [`auto.toggle`](cmd-automation.md#auto-toggle).

## auto.toggle

```text
auto.toggle id=TEXT
```

Enable or bypass this arrangement automation lane.

Table: Arguments of auto.toggle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  |  |

See also: [`auto.remove`](cmd-automation.md#auto-remove), [`auto.show`](cmd-automation.md#auto-show).

## lane.add

```text
lane.add dst=TEXT
```

Table: Arguments of lane.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `dst` | string | Yes |  |  |  |

See also: [`lane.automate`](cmd-automation.md#lane-automate), [`lane.clear`](cmd-automation.md#lane-clear).

## lane.automate

```text
lane.automate dst=TEXT t=WHOLE
```

Table: Arguments of lane.automate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `dst` | string | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |

See also: [`lane.add`](cmd-automation.md#lane-add), [`lane.clear`](cmd-automation.md#lane-clear), [`lane.dst`](cmd-automation.md#lane-dst).

## lane.clear

```text
lane.clear j=WHOLE
```

Clear the lane.

Table: Arguments of lane.clear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  |  |

See also: [`lane.add`](cmd-automation.md#lane-add), [`lane.automate`](cmd-automation.md#lane-automate), [`lane.dst`](cmd-automation.md#lane-dst), [`lane.humanize`](cmd-automation.md#lane-humanize).

## lane.dst

```text
lane.dst dst=TEXT j=WHOLE
```

What the lane moves.

Table: Arguments of lane.dst

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `dst` | string | Yes |  |  |  |
| `j` | whole number | Yes |  |  |  |

See also: [`lane.automate`](cmd-automation.md#lane-automate), [`lane.clear`](cmd-automation.md#lane-clear), [`lane.humanize`](cmd-automation.md#lane-humanize), [`lane.intensity`](cmd-automation.md#lane-intensity).

## lane.humanize

```text
lane.humanize [amount=WHOLE] j=WHOLE seed=WHOLE
```

Random drift around the values drawn.

Table: Arguments of lane.humanize

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `amount` | whole number | No |  |  |  |
| `j` | whole number | Yes |  |  |  |
| `seed` | whole number | Yes |  |  |  |

See also: [`lane.clear`](cmd-automation.md#lane-clear), [`lane.dst`](cmd-automation.md#lane-dst), [`lane.intensity`](cmd-automation.md#lane-intensity), [`lane.invert`](cmd-automation.md#lane-invert).

## lane.intensity

```text
lane.intensity j=WHOLE value=NUMBER
```

How far the shape goes (STEP has none).

Table: Arguments of lane.intensity

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  |  |
| `value` | number | Yes | 0 to 100 |  |  |

See also: [`lane.dst`](cmd-automation.md#lane-dst), [`lane.humanize`](cmd-automation.md#lane-humanize), [`lane.invert`](cmd-automation.md#lane-invert), [`lane.length`](cmd-automation.md#lane-length).

## lane.invert

```text
lane.invert j=WHOLE
```

Flip the lane: high becomes low.

Table: Arguments of lane.invert

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  |  |

See also: [`lane.humanize`](cmd-automation.md#lane-humanize), [`lane.intensity`](cmd-automation.md#lane-intensity), [`lane.length`](cmd-automation.md#lane-length), [`lane.line`](cmd-automation.md#lane-line).

## lane.length

```text
lane.length j=WHOLE value=WHOLE
```

Loop this lane in 1 to 256 steps. Zero follows the pattern.

Table: Arguments of lane.length

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`lane.intensity`](cmd-automation.md#lane-intensity), [`lane.invert`](cmd-automation.md#lane-invert), [`lane.line`](cmd-automation.md#lane-line), [`lane.on`](cmd-automation.md#lane-on).

## lane.line

```text
lane.line j=WHOLE s0=WHOLE s1=WHOLE v0=WHOLE v1=WHOLE
```

A straight line between two values.

Table: Arguments of lane.line

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  |  |
| `s0` | whole number | Yes |  |  |  |
| `s1` | whole number | Yes |  |  |  |
| `v0` | whole number | Yes |  |  |  |
| `v1` | whole number | Yes |  |  |  |

See also: [`lane.invert`](cmd-automation.md#lane-invert), [`lane.length`](cmd-automation.md#lane-length), [`lane.on`](cmd-automation.md#lane-on), [`lane.play`](cmd-automation.md#lane-play).

## lane.on

```text
lane.on j=WHOLE
```

Turn the lane on or off.

Table: Arguments of lane.on

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  |  |

See also: [`lane.length`](cmd-automation.md#lane-length), [`lane.line`](cmd-automation.md#lane-line), [`lane.play`](cmd-automation.md#lane-play), [`lane.ramp`](cmd-automation.md#lane-ramp).

## lane.play

```text
lane.play j=WHOLE v=WHOLE
```

Lane plays.

Table: Arguments of lane.play

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  |  |
| `v` | whole number | Yes |  |  |  |

See also: [`lane.line`](cmd-automation.md#lane-line), [`lane.on`](cmd-automation.md#lane-on), [`lane.ramp`](cmd-automation.md#lane-ramp), [`lane.randomize`](cmd-automation.md#lane-randomize).

## lane.ramp

```text
lane.ramp j=WHOLE
```

A ramp from the lowest value to the highest.

Table: Arguments of lane.ramp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  |  |

See also: [`lane.on`](cmd-automation.md#lane-on), [`lane.play`](cmd-automation.md#lane-play), [`lane.randomize`](cmd-automation.md#lane-randomize), [`lane.remove`](cmd-automation.md#lane-remove).

## lane.randomize

```text
lane.randomize j=WHOLE seed=WHOLE
```

Random values within the range drawn.

Table: Arguments of lane.randomize

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  |  |
| `seed` | whole number | Yes |  |  |  |

See also: [`lane.play`](cmd-automation.md#lane-play), [`lane.ramp`](cmd-automation.md#lane-ramp), [`lane.remove`](cmd-automation.md#lane-remove), [`lane.set`](cmd-automation.md#lane-set).

## lane.remove

```text
lane.remove j=WHOLE
```

Remove this lane.

Table: Arguments of lane.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  |  |

See also: [`lane.ramp`](cmd-automation.md#lane-ramp), [`lane.randomize`](cmd-automation.md#lane-randomize), [`lane.set`](cmd-automation.md#lane-set), [`lane.shape`](cmd-automation.md#lane-shape).

## lane.set

```text
lane.set j=WHOLE s=WHOLE v=WHOLE
```

Draw the lane.

Table: Arguments of lane.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  |  |
| `s` | whole number | Yes |  |  |  |
| `v` | whole number | Yes |  |  |  |

See also: [`lane.randomize`](cmd-automation.md#lane-randomize), [`lane.remove`](cmd-automation.md#lane-remove), [`lane.shape`](cmd-automation.md#lane-shape), [`lane.smooth`](cmd-automation.md#lane-smooth).

## lane.shape

```text
lane.shape j=WHOLE value=NUMBER
```

How the lane moves between its steps.

Table: Arguments of lane.shape

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`lane.remove`](cmd-automation.md#lane-remove), [`lane.set`](cmd-automation.md#lane-set), [`lane.smooth`](cmd-automation.md#lane-smooth), [`lane.tab`](cmd-automation.md#lane-tab).

## lane.smooth

```text
lane.smooth j=WHOLE
```

Smooth the lane.

Table: Arguments of lane.smooth

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  |  |

See also: [`lane.set`](cmd-automation.md#lane-set), [`lane.shape`](cmd-automation.md#lane-shape), [`lane.tab`](cmd-automation.md#lane-tab), [`lane.tool`](cmd-automation.md#lane-tool).

## lane.tab

```text
lane.tab j=WHOLE
```

A lane.

Table: Arguments of lane.tab

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `j` | whole number | Yes |  |  |  |

See also: [`lane.shape`](cmd-automation.md#lane-shape), [`lane.smooth`](cmd-automation.md#lane-smooth), [`lane.tool`](cmd-automation.md#lane-tool), [`lane.zoom`](cmd-automation.md#lane-zoom).

## lane.tool

```text
lane.tool v=WHOLE
```

Lane tool.

Table: Arguments of lane.tool

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  |  |

See also: [`lane.smooth`](cmd-automation.md#lane-smooth), [`lane.tab`](cmd-automation.md#lane-tab), [`lane.zoom`](cmd-automation.md#lane-zoom).

## lane.zoom

```text
lane.zoom d=WHOLE
```

Taller lanes.

Table: Arguments of lane.zoom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  |  |

See also: [`lane.tab`](cmd-automation.md#lane-tab), [`lane.tool`](cmd-automation.md#lane-tool).
