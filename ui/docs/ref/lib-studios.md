# The studios library

<!-- reference -->

THE STUDIOS' own words (ui/spl/studios/*.spl; docs/ROADMAP.md 1b): a studio's tool on a track, a recording played at.

```text
use "studios"
```

Table: Functions of studios

| Function | What it does |
| --- | --- |
| [`tool`](#tool) | Tool(0, "TAPE LOOP", {length: 62, again: 68}) changes just those knobs. |
| [`recording`](#recording) | THE TAPE STUDIO's varispeed keyboard: track T plays the library's recording GROUP from the keys, a key a speed (an octave down is half the speed: twice as long, as tape is), the filter open, the note let ring RING ms. |
| [`keyboard`](#keyboard) | A card's keyboard NAME ("VARISPEED", "GRAINS") as track T's sound, playing the library's recording GROUP from the keys (THE STUDIOS menu's KEYS: one pick, one undo step). |
| [`backwards`](#backwards) | The recording on track T played backwards (ON 1) or forwards (0). |
| [`score`](#score) | The shown pattern, STEPS long, playing NOTES: each [step, key, length in steps, velocity]. |
| [`sweep`](#sweep) | Knob K (0 to 3) of the tool at SLOT on the shown track, moved along the shown pattern from A to B (0 to 100). |
| [`glide`](#glide) | A lane moving DST (a lane's destination: "TABLE X" is an operator's X, a GRAINS' PLACE) along the shown pattern from A to B (0 to 100). |
| [`stage`](#stage) | The song down to N tracks, one scene BARS long. |
| [`editorstudios`](#editorstudios) | These studios work on the selected track or the song's loop machines. |

## tool

```text
tool(t, name, knobs)
```

Tool(0, "TAPE LOOP", {length: 62, again: 68}) changes just those knobs. A list sets knobs in order. Check the whole request before touching the track.

Table: Parameters of tool

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `name` |  |  |
| `knobs` |  |  |

## recording

```text
recording(t, name, group, level, ring)
```

THE TAPE STUDIO's varispeed keyboard: track T plays the library's recording GROUP from the keys, a key a speed (an octave down is half the speed: twice as long, as tape is), the filter open, the note let ring RING ms.

Table: Parameters of recording

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `name` |  |  |
| `group` |  |  |
| `level` |  |  |
| `ring` |  |  |

## keyboard

```text
keyboard(t, name, group)
```

A card's keyboard NAME ("VARISPEED", "GRAINS") as track T's sound, playing the library's recording GROUP from the keys (THE STUDIOS menu's KEYS: one pick, one undo step).

Table: Parameters of keyboard

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `name` |  |  |
| `group` |  |  |

## backwards

```text
backwards(t, on)
```

The recording on track T played backwards (ON 1) or forwards (0).

Table: Parameters of backwards

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `on` |  |  |

## score

```text
score(name, steps, notes)
```

The shown pattern, STEPS long, playing NOTES: each [step, key, length in steps, velocity].

Table: Parameters of score

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `steps` |  |  |
| `notes` |  |  |

## sweep

```text
sweep(slot, k, a, b)
```

Knob K (0 to 3) of the tool at SLOT on the shown track, moved along the shown pattern from A to B (0 to 100).

Table: Parameters of sweep

| Parameter | Type | Description |
| --- | --- | --- |
| `slot` |  |  |
| `k` |  |  |
| `a` |  |  |
| `b` |  |  |

## glide

```text
glide(dst, a, b)
```

A lane moving DST (a lane's destination: "TABLE X" is an operator's X, a GRAINS' PLACE) along the shown pattern from A to B (0 to 100).

Table: Parameters of glide

| Parameter | Type | Description |
| --- | --- | --- |
| `dst` |  |  |
| `a` |  |  |
| `b` |  |  |

## stage

```text
stage(n, bars)
```

The song down to N tracks, one scene BARS long.

Table: Parameters of stage

| Parameter | Type | Description |
| --- | --- | --- |
| `n` |  |  |
| `bars` |  |  |

## editorstudios

```text
editorstudios()
```

These studios work on the selected track or the song's loop machines. Choosing one opens its controls. Nothing is inserted or recorded.
