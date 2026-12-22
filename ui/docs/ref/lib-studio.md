# The studio library

<!-- reference -->

A studio describes its controls. The host owns playback and the draft.

```text
use "studio"
```

Table: Functions of studio

| Function | What it does |
| --- | --- |
| [`part`](#part) | A studio describes its controls. |
| [`looppart`](#looppart) | Starting length for this instrument in each new section. |
| [`padbutton`](#padbutton) |  |
| [`looppad`](#looppad) | This pad wraps independently of the kit in new sections. |
| [`stepbutton`](#stepbutton) |  |
| [`manglebutton`](#manglebutton) | A shortcut to a pattern transformation. |
| [`envpanel`](#envpanel) |  |
| [`tone`](#tone) |  |
| [`takebar`](#takebar) | A take follows this part when its section is copied. |
| [`sendbar`](#sendbar) |  |
| [`timebar`](#timebar) |  |
| [`startpart`](#startpart) | What a part plays when the studio opens on HI-RES: [step, pad or note], or [step, note, "accent" or "slide"]. |
| [`variation`](#variation) | Each goal checks the player's own song. |

## part

```text
part(track, label)
```

A studio describes its controls. The host owns playback and the draft.

Table: Parameters of part

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |
| `label` |  |  |

## looppart

```text
looppart(track, label, steps)
```

Starting length for this instrument in each new section.

Table: Parameters of looppart

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |
| `label` |  |  |
| `steps` |  |  |

## padbutton

```text
padbutton(pad, label)
```

Table: Parameters of padbutton

| Parameter | Type | Description |
| --- | --- | --- |
| `pad` |  |  |
| `label` |  |  |

## looppad

```text
looppad(pad, label, steps)
```

This pad wraps independently of the kit in new sections.

Table: Parameters of looppad

| Parameter | Type | Description |
| --- | --- | --- |
| `pad` |  |  |
| `label` |  |  |
| `steps` |  |  |

## stepbutton

```text
stepbutton(action, label)
```

Table: Parameters of stepbutton

| Parameter | Type | Description |
| --- | --- | --- |
| `action` |  |  |
| `label` |  |  |

## manglebutton

```text
manglebutton(kind, label)
```

A shortcut to a pattern transformation. The full list stays available.

Table: Parameters of manglebutton

| Parameter | Type | Description |
| --- | --- | --- |
| `kind` |  |  |
| `label` |  |  |

## envpanel

```text
envpanel(target, label)
```

Table: Parameters of envpanel

| Parameter | Type | Description |
| --- | --- | --- |
| `target` |  |  |
| `label` |  |  |

## tone

```text
tone(key, label)
```

Table: Parameters of tone

| Parameter | Type | Description |
| --- | --- | --- |
| `key` |  |  |
| `label` |  |  |

## takebar

```text
takebar(key, label)
```

A take follows this part when its section is copied.

Table: Parameters of takebar

| Parameter | Type | Description |
| --- | --- | --- |
| `key` |  |  |
| `label` |  |  |

## sendbar

```text
sendbar(slot, label)
```

Table: Parameters of sendbar

| Parameter | Type | Description |
| --- | --- | --- |
| `slot` |  |  |
| `label` |  |  |

## timebar

```text
timebar(key, label)
```

Table: Parameters of timebar

| Parameter | Type | Description |
| --- | --- | --- |
| `key` |  |  |
| `label` |  |  |

## startpart

```text
startpart(track, notes)
```

What a part plays when the studio opens on HI-RES: [step, pad or note], or [step, note, "accent" or "slide"].

Table: Parameters of startpart

| Parameter | Type | Description |
| --- | --- | --- |
| `track` |  |  |
| `notes` |  |  |

## variation

```text
variation()
```

Each goal checks the player's own song. No demonstration notes or reset.
