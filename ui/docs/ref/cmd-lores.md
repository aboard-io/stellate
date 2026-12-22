# Small screen commands

<!-- reference -->

Small screen commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`lo.alone`](#lo-alone) | Changes apply to the scene and its repeats. |
| [`lo.card`](#lo-card) | Back to the list of pages. |
| [`lo.drv.tab`](#lo-drv-tab) | Notes over the played one, a tick each. |
| [`lo.explain`](#lo-explain) | Tap a control to see what it does. |
| [`lo.fx`](#lo-fx) |  |
| [`lo.len`](#lo-len) | A tap draws a note 1 step long. Tap for longer. |
| [`lo.lfo`](#lo-lfo) | Show LFO 1. |
| [`lo.melody.bar`](#lo-melody-bar) | Write in this bar. |
| [`lo.page`](#lo-page) | The next steps. 32 in all. |
| [`lo.scroll`](#lo-scroll) | The steps after. |
| [`lo.set`](#lo-set) | PLAY shows cutoff, resonance and decay. Tap for the next. |
| [`lo.sheet`](#lo-sheet) | A list. |
| [`lo.sheetClose`](#lo-sheetclose) | Close the list. |
| [`lo.tab`](#lo-tab) | Play a track live. |
| [`lo.tipClose`](#lo-tipclose) | Close the card. |
| [`lo.tool`](#lo-tool) | Choose what to do with a hit or a pad. |
| [`lo.track`](#lo-track) | Next track (LEFT, RIGHT). |
| [`lo.view`](#lo-view) | Show this. |
| [`lo.zoom`](#lo-zoom) | Zoom in. |

## lo.alone

```text
lo.alone
```

Changes apply to the scene and its repeats.

See also: [`lo.card`](cmd-lores.md#lo-card), [`lo.drv.tab`](cmd-lores.md#lo-drv-tab).

## lo.card

```text
lo.card card=TEXT
```

Back to the list of pages.

Table: Arguments of lo.card

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `card` | string | Yes |  |  |  |

See also: [`lo.alone`](cmd-lores.md#lo-alone), [`lo.drv.tab`](cmd-lores.md#lo-drv-tab), [`lo.explain`](cmd-lores.md#lo-explain).

## lo.drv.tab

```text
lo.drv.tab tab=WHOLE
```

Notes over the played one, a tick each.

Table: Arguments of lo.drv.tab

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `tab` | whole number | Yes |  |  |  |

## lo.explain

```text
lo.explain
```

Tap a control to see what it does.

See also: [`lo.card`](cmd-lores.md#lo-card), [`lo.drv.tab`](cmd-lores.md#lo-drv-tab), [`lo.fx`](cmd-lores.md#lo-fx), [`lo.len`](cmd-lores.md#lo-len).

## lo.fx

```text
lo.fx k=WHOLE
```

Table: Arguments of lo.fx

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`lo.drv.tab`](cmd-lores.md#lo-drv-tab), [`lo.explain`](cmd-lores.md#lo-explain), [`lo.len`](cmd-lores.md#lo-len), [`lo.lfo`](cmd-lores.md#lo-lfo).

## lo.len

```text
lo.len [v=WHOLE]
```

A tap draws a note 1 step long. Tap for longer.

Table: Arguments of lo.len

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | No |  |  |  |

See also: [`lo.explain`](cmd-lores.md#lo-explain), [`lo.fx`](cmd-lores.md#lo-fx), [`lo.lfo`](cmd-lores.md#lo-lfo), [`lo.melody.bar`](cmd-lores.md#lo-melody-bar).

## lo.lfo

```text
lo.lfo k=WHOLE
```

Show LFO 1.

Table: Arguments of lo.lfo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`lo.fx`](cmd-lores.md#lo-fx), [`lo.len`](cmd-lores.md#lo-len), [`lo.melody.bar`](cmd-lores.md#lo-melody-bar), [`lo.page`](cmd-lores.md#lo-page).

## lo.melody.bar

```text
lo.melody.bar b=WHOLE
```

Write in this bar.

Table: Arguments of lo.melody.bar

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `b` | whole number | Yes |  |  |  |

## lo.page

```text
lo.page d=WHOLE
```

The next steps. 32 in all.

Table: Arguments of lo.page

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  |  |

See also: [`lo.lfo`](cmd-lores.md#lo-lfo), [`lo.melody.bar`](cmd-lores.md#lo-melody-bar), [`lo.scroll`](cmd-lores.md#lo-scroll), [`lo.set`](cmd-lores.md#lo-set).

## lo.scroll

```text
lo.scroll axis=TEXT [d=WHOLE] [to=NUMBER]
```

The steps after.

Table: Arguments of lo.scroll

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `axis` | string | Yes |  |  |  |
| `d` | whole number | No |  |  |  |
| `to` | number | No |  |  |  |

See also: [`lo.melody.bar`](cmd-lores.md#lo-melody-bar), [`lo.page`](cmd-lores.md#lo-page), [`lo.set`](cmd-lores.md#lo-set), [`lo.sheet`](cmd-lores.md#lo-sheet).

## lo.set

```text
lo.set v=WHOLE
```

PLAY shows cutoff, resonance and decay. Tap for the next.

Table: Arguments of lo.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  |  |

See also: [`lo.page`](cmd-lores.md#lo-page), [`lo.scroll`](cmd-lores.md#lo-scroll), [`lo.sheet`](cmd-lores.md#lo-sheet), [`lo.sheetClose`](cmd-lores.md#lo-sheetclose).

## lo.sheet

```text
lo.sheet [args=MAP] [cmd=TEXT] [i=WHOLE] [k=WHOLE] kind=TEXT [mode=TEXT] [op=WHOLE] [p=WHOLE] [page=TEXT] [slot=WHOLE] [t=WHOLE] [title=TEXT]
```

A list.

Table: Arguments of lo.sheet

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `args` | map | No |  |  |  |
| `cmd` | string | No |  |  |  |
| `i` | whole number | No |  |  |  |
| `k` | whole number | No |  |  |  |
| `kind` | string | Yes |  |  |  |
| `mode` | string | No |  |  |  |
| `op` | whole number | No |  |  |  |
| `p` | whole number | No |  |  |  |
| `page` | string | No |  |  |  |
| `slot` | whole number | No |  |  |  |
| `t` | whole number | No |  |  |  |
| `title` | string | No |  |  |  |

See also: [`lo.scroll`](cmd-lores.md#lo-scroll), [`lo.set`](cmd-lores.md#lo-set), [`lo.sheetClose`](cmd-lores.md#lo-sheetclose), [`lo.tab`](cmd-lores.md#lo-tab).

## lo.sheetClose

```text
lo.sheetClose
```

Close the list.

See also: [`lo.set`](cmd-lores.md#lo-set), [`lo.sheet`](cmd-lores.md#lo-sheet), [`lo.tab`](cmd-lores.md#lo-tab), [`lo.tipClose`](cmd-lores.md#lo-tipclose).

## lo.tab

```text
lo.tab tab=TEXT
```

Play a track live.

Table: Arguments of lo.tab

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `tab` | string | Yes |  |  |  |

See also: [`lo.sheet`](cmd-lores.md#lo-sheet), [`lo.sheetClose`](cmd-lores.md#lo-sheetclose), [`lo.tipClose`](cmd-lores.md#lo-tipclose), [`lo.tool`](cmd-lores.md#lo-tool).

## lo.tipClose

```text
lo.tipClose
```

Close the card.

See also: [`lo.sheetClose`](cmd-lores.md#lo-sheetclose), [`lo.tab`](cmd-lores.md#lo-tab), [`lo.tool`](cmd-lores.md#lo-tool), [`lo.track`](cmd-lores.md#lo-track).

## lo.tool

```text
lo.tool value=WHOLE
```

Choose what to do with a hit or a pad.

Table: Arguments of lo.tool

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`lo.tab`](cmd-lores.md#lo-tab), [`lo.tipClose`](cmd-lores.md#lo-tipclose), [`lo.track`](cmd-lores.md#lo-track), [`lo.view`](cmd-lores.md#lo-view).

## lo.track

```text
lo.track d=WHOLE
```

Next track (LEFT, RIGHT).

Table: Arguments of lo.track

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  |  |

See also: [`lo.tipClose`](cmd-lores.md#lo-tipclose), [`lo.tool`](cmd-lores.md#lo-tool), [`lo.view`](cmd-lores.md#lo-view), [`lo.zoom`](cmd-lores.md#lo-zoom).

## lo.view

```text
lo.view page=TEXT v=TEXT
```

Show this.

Table: Arguments of lo.view

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `page` | string | Yes |  |  |  |
| `v` | string | Yes |  |  |  |

See also: [`lo.tool`](cmd-lores.md#lo-tool), [`lo.track`](cmd-lores.md#lo-track), [`lo.zoom`](cmd-lores.md#lo-zoom).

## lo.zoom

```text
lo.zoom d=WHOLE
```

Zoom in.

Table: Arguments of lo.zoom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  |  |

See also: [`lo.track`](cmd-lores.md#lo-track), [`lo.view`](cmd-lores.md#lo-view).
