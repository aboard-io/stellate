# Drum and pad commands

<!-- reference -->

Drum and pad commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`dnb.block`](#dnb-block) | Two bars that roll, or two of half-time. A tap turns it. |
| [`dnb.note`](#dnb-note) | A note here, as long as the drag, or out if one is there. |
| [`dnb.pitch`](#dnb-pitch) | The whole break up or down, in semitones. |
| [`dnb.put`](#dnb-put) | Put the chosen slice here, or take it out. |
| [`dnb.slice`](#dnb-slice) | Hear this slice and choose it for the grid. |
| [`drum.accent`](#drum-accent) | Accent a hit. |
| [`drum.accentStep`](#drum-accentstep) | Accent every hit on the step. |
| [`drum.hit`](#drum-hit) | Add or remove a hit. |
| [`drum.length`](#drum-length) | Loop this drum in 1 to 256 steps. Zero follows the kit. |
| [`drum.pad`](#drum-pad) | A pad. |
| [`drum.sound`](#drum-sound) | Edit the pad's sound on the SOUND page. |
| [`drum.velocity`](#drum-velocity) | Set a hit's velocity (drag up or down). |
| [`pad.eq`](#pad-eq) | Pad eq. |
| [`pad.eqOn`](#pad-eqon) | The pad's EQ on or off. |
| [`pad.level`](#pad-level) | Pad level. |
| [`pad.mute`](#pad-mute) | Mute a pad. |
| [`pad.pan`](#pad-pan) | Pad pan. |
| [`pad.reset`](#pad-reset) | Reset the pad strip. |
| [`pad.select`](#pad-select) | Edit the pad. |
| [`pad.send`](#pad-send) | Pad send. |
| [`pad.sendPre`](#pad-sendpre) | Pad pre-fader send. |
| [`pad.solo`](#pad-solo) | Solo a pad. |

## dnb.block

```text
dnb.block i=WHOLE
```

Two bars that roll, or two of half-time. A tap turns it.

Table: Arguments of dnb.block

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`dnb.note`](cmd-drum.md#dnb-note), [`dnb.pitch`](cmd-drum.md#dnb-pitch).

## dnb.note

```text
dnb.note s=WHOLE n=WHOLE [l=WHOLE]
```

A note here, as long as the drag, or out if one is there.

Table: Arguments of dnb.note

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `s` | whole number | Yes |  |  |  |
| `n` | whole number | Yes |  |  |  |
| `l` | whole number | No |  |  |  |

See also: [`dnb.block`](cmd-drum.md#dnb-block), [`dnb.pitch`](cmd-drum.md#dnb-pitch), [`dnb.put`](cmd-drum.md#dnb-put).

## dnb.pitch

```text
dnb.pitch value=NUMBER
```

The whole break up or down, in semitones.

Table: Arguments of dnb.pitch

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  |  |

See also: [`dnb.block`](cmd-drum.md#dnb-block), [`dnb.note`](cmd-drum.md#dnb-note), [`dnb.put`](cmd-drum.md#dnb-put), [`dnb.slice`](cmd-drum.md#dnb-slice).

## dnb.put

```text
dnb.put s=WHOLE
```

Put the chosen slice here, or take it out.

Table: Arguments of dnb.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `s` | whole number | Yes |  |  |  |

See also: [`dnb.note`](cmd-drum.md#dnb-note), [`dnb.pitch`](cmd-drum.md#dnb-pitch), [`dnb.slice`](cmd-drum.md#dnb-slice).

## dnb.slice

```text
dnb.slice k=WHOLE
```

Hear this slice and choose it for the grid.

Table: Arguments of dnb.slice

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`dnb.pitch`](cmd-drum.md#dnb-pitch), [`dnb.put`](cmd-drum.md#dnb-put).

## drum.accent

```text
drum.accent pad=WHOLE s=WHOLE
```

Accent a hit.

Table: Arguments of drum.accent

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  |  |
| `s` | whole number | Yes |  |  |  |

See also: [`drum.accentStep`](cmd-drum.md#drum-accentstep), [`drum.hit`](cmd-drum.md#drum-hit).

## drum.accentStep

```text
drum.accentStep s=WHOLE
```

Accent every hit on the step.

Table: Arguments of drum.accentStep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `s` | whole number | Yes |  |  |  |

See also: [`drum.accent`](cmd-drum.md#drum-accent), [`drum.hit`](cmd-drum.md#drum-hit), [`drum.length`](cmd-drum.md#drum-length).

## drum.hit

```text
drum.hit pad=WHOLE s=WHOLE
```

Add or remove a hit.

Table: Arguments of drum.hit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  |  |
| `s` | whole number | Yes |  |  |  |

See also: [`drum.accent`](cmd-drum.md#drum-accent), [`drum.accentStep`](cmd-drum.md#drum-accentstep), [`drum.length`](cmd-drum.md#drum-length), [`drum.pad`](cmd-drum.md#drum-pad).

## drum.length

```text
drum.length pad=WHOLE value=WHOLE
```

Loop this drum in 1 to 256 steps. Zero follows the kit.

Table: Arguments of drum.length

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`drum.accentStep`](cmd-drum.md#drum-accentstep), [`drum.hit`](cmd-drum.md#drum-hit), [`drum.pad`](cmd-drum.md#drum-pad), [`drum.sound`](cmd-drum.md#drum-sound).

## drum.pad

```text
drum.pad pad=WHOLE tap=TRUE
```

A pad.

Table: Arguments of drum.pad

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  |  |
| `tap` | true or false | Yes |  |  |  |

See also: [`drum.hit`](cmd-drum.md#drum-hit), [`drum.length`](cmd-drum.md#drum-length), [`drum.sound`](cmd-drum.md#drum-sound), [`drum.velocity`](cmd-drum.md#drum-velocity).

## drum.sound

```text
drum.sound pad=WHOLE
```

Edit the pad's sound on the SOUND page.

Table: Arguments of drum.sound

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  |  |

See also: [`drum.length`](cmd-drum.md#drum-length), [`drum.pad`](cmd-drum.md#drum-pad), [`drum.velocity`](cmd-drum.md#drum-velocity).

## drum.velocity

```text
drum.velocity i=WHOLE v=WHOLE
```

Set a hit's velocity (drag up or down).

Table: Arguments of drum.velocity

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `v` | whole number | Yes |  |  |  |

See also: [`drum.pad`](cmd-drum.md#drum-pad), [`drum.sound`](cmd-drum.md#drum-sound).

## pad.eq

```text
pad.eq band=TEXT pad=WHOLE t=WHOLE value=WHOLE
```

Pad eq.

Table: Arguments of pad.eq

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `band` | string | Yes |  |  |  |
| `pad` | whole number | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`pad.eqOn`](cmd-drum.md#pad-eqon), [`pad.level`](cmd-drum.md#pad-level).

## pad.eqOn

```text
pad.eqOn pad=WHOLE t=WHOLE
```

The pad's EQ on or off.

Table: Arguments of pad.eqOn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |

See also: [`pad.eq`](cmd-drum.md#pad-eq), [`pad.level`](cmd-drum.md#pad-level), [`pad.mute`](cmd-drum.md#pad-mute).

## pad.level

```text
pad.level pad=WHOLE t=WHOLE value=WHOLE
```

Pad level.

Table: Arguments of pad.level

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`pad.eq`](cmd-drum.md#pad-eq), [`pad.eqOn`](cmd-drum.md#pad-eqon), [`pad.mute`](cmd-drum.md#pad-mute), [`pad.pan`](cmd-drum.md#pad-pan).

## pad.mute

```text
pad.mute pad=WHOLE t=WHOLE
```

Mute a pad.

Table: Arguments of pad.mute

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |

See also: [`pad.eqOn`](cmd-drum.md#pad-eqon), [`pad.level`](cmd-drum.md#pad-level), [`pad.pan`](cmd-drum.md#pad-pan), [`pad.reset`](cmd-drum.md#pad-reset).

## pad.pan

```text
pad.pan pad=WHOLE t=WHOLE value=WHOLE
```

Pad pan.

Table: Arguments of pad.pan

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`pad.level`](cmd-drum.md#pad-level), [`pad.mute`](cmd-drum.md#pad-mute), [`pad.reset`](cmd-drum.md#pad-reset), [`pad.select`](cmd-drum.md#pad-select).

## pad.reset

```text
pad.reset pad=WHOLE t=WHOLE
```

Reset the pad strip.

Table: Arguments of pad.reset

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |

See also: [`pad.mute`](cmd-drum.md#pad-mute), [`pad.pan`](cmd-drum.md#pad-pan), [`pad.select`](cmd-drum.md#pad-select), [`pad.send`](cmd-drum.md#pad-send).

## pad.select

```text
pad.select pad=WHOLE t=WHOLE
```

Edit the pad.

Table: Arguments of pad.select

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |

See also: [`pad.pan`](cmd-drum.md#pad-pan), [`pad.reset`](cmd-drum.md#pad-reset), [`pad.send`](cmd-drum.md#pad-send), [`pad.sendPre`](cmd-drum.md#pad-sendpre).

## pad.send

```text
pad.send k=WHOLE pad=WHOLE t=WHOLE value=WHOLE
```

Pad send.

Table: Arguments of pad.send

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `pad` | whole number | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`pad.reset`](cmd-drum.md#pad-reset), [`pad.select`](cmd-drum.md#pad-select), [`pad.sendPre`](cmd-drum.md#pad-sendpre), [`pad.solo`](cmd-drum.md#pad-solo).

## pad.sendPre

```text
pad.sendPre k=WHOLE pad=WHOLE t=WHOLE
```

Pad pre-fader send.

Table: Arguments of pad.sendPre

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `pad` | whole number | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |

See also: [`pad.select`](cmd-drum.md#pad-select), [`pad.send`](cmd-drum.md#pad-send), [`pad.solo`](cmd-drum.md#pad-solo).

## pad.solo

```text
pad.solo pad=WHOLE t=WHOLE
```

Solo a pad.

Table: Arguments of pad.solo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |

See also: [`pad.send`](cmd-drum.md#pad-send), [`pad.sendPre`](cmd-drum.md#pad-sendpre).
