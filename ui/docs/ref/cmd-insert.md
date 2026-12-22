# Insert commands

<!-- reference -->

Insert commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`insert.add`](#insert-add) | Add an insert (three at most). |
| [`insert.bypass`](#insert-bypass) | Bypass the insert. |
| [`insert.copy`](#insert-copy) | Copy this insert to DRUMS. |
| [`insert.duration`](#insert-duration) | Length of one turn in sixteenths. Choose Free ms to set the time by hand. |
| [`insert.fir`](#insert-fir) | Tap 1 of the echo's filter, -128 to 127. |
| [`insert.gate`](#insert-gate) | Gate step. |
| [`insert.key`](#insert-key) | No key yet: pick the track that speaks through it. |
| [`insert.keyHp`](#insert-keyhp) | Cut bass from the sidechain only, or set zero for no filter. |
| [`insert.lay`](#insert-lay) | The effect walks the library's path: its automation, the path once a pattern. |
| [`insert.mix`](#insert-mix) | Blend the original sound with the effect. |
| [`insert.mode`](#insert-mode) | Low, band or high. |
| [`insert.move`](#insert-move) | Move this insert along the chain. |
| [`insert.param`](#insert-param) | Insert setting. |
| [`insert.path`](#insert-path) | Your gesture in the cube becomes the effect's automation, one round a pattern. |
| [`insert.prog`](#insert-prog) | Choose an effect from this song. Switching loads its starting settings. |
| [`insert.remove`](#insert-remove) | Remove this insert and its lanes (DELETE, BACKSPACE). |
| [`insert.type`](#insert-type) | Insert type. |
| [`insert.wander`](#insert-wander) | The effect drifts about where it is set, as its automation. Again, another drift. |

## insert.add

```text
insert.add [t=WHOLE] type=TEXT [pad=WHOLE] [g=WHOLE] [loss=WHOLE]
```

Add an insert (three at most).

Table: Arguments of insert.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | No |  |  |  |
| `type` | string | Yes |  |  |  |
| `pad` | whole number | No |  |  |  |
| `g` | whole number | No |  |  |  |
| `loss` | whole number | No |  |  |  |

See also: [`insert.bypass`](cmd-insert.md#insert-bypass), [`insert.copy`](cmd-insert.md#insert-copy).

## insert.bypass

```text
insert.bypass [slot=WHOLE] [t=WHOLE] [pad=WHOLE] [g=WHOLE] [loss=WHOLE]
```

Bypass the insert.

Table: Arguments of insert.bypass

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  |  |
| `t` | whole number | No |  |  |  |
| `pad` | whole number | No |  |  |  |
| `g` | whole number | No |  |  |  |
| `loss` | whole number | No |  |  |  |

See also: [`insert.add`](cmd-insert.md#insert-add), [`insert.copy`](cmd-insert.md#insert-copy), [`insert.duration`](cmd-insert.md#insert-duration).

## insert.copy

```text
insert.copy [slot=WHOLE] [t=WHOLE] [to=WHOLE] [toT=WHOLE] [pad=WHOLE] [g=WHOLE]
```

Copy this insert to DRUMS.

Table: Arguments of insert.copy

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  |  |
| `t` | whole number | No |  |  |  |
| `to` | whole number | No |  |  |  |
| `toT` | whole number | No |  |  |  |
| `pad` | whole number | No |  |  |  |
| `g` | whole number | No |  |  |  |

See also: [`insert.add`](cmd-insert.md#insert-add), [`insert.bypass`](cmd-insert.md#insert-bypass), [`insert.duration`](cmd-insert.md#insert-duration), [`insert.fir`](cmd-insert.md#insert-fir).

## insert.duration

```text
insert.duration [t=WHOLE] [pad=WHOLE] [g=WHOLE] slot=WHOLE value=WHOLE
```

Length of one turn in sixteenths. Choose Free ms to set the time by hand.

Table: Arguments of insert.duration

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | No |  |  |  |
| `pad` | whole number | No |  |  |  |
| `g` | whole number | No |  |  |  |
| `slot` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`insert.bypass`](cmd-insert.md#insert-bypass), [`insert.copy`](cmd-insert.md#insert-copy), [`insert.fir`](cmd-insert.md#insert-fir), [`insert.gate`](cmd-insert.md#insert-gate).

## insert.fir

```text
insert.fir k=WHOLE [slot=WHOLE] [t=WHOLE] value=WHOLE [pad=WHOLE] [g=WHOLE] [loss=WHOLE]
```

Tap 1 of the echo's filter, -128 to 127.

Table: Arguments of insert.fir

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `slot` | whole number | No |  |  |  |
| `t` | whole number | No |  |  |  |
| `value` | whole number | Yes |  |  |  |
| `pad` | whole number | No |  |  |  |
| `g` | whole number | No |  |  |  |
| `loss` | whole number | No |  |  |  |

See also: [`insert.copy`](cmd-insert.md#insert-copy), [`insert.duration`](cmd-insert.md#insert-duration), [`insert.gate`](cmd-insert.md#insert-gate), [`insert.key`](cmd-insert.md#insert-key).

## insert.gate

```text
insert.gate k=WHOLE [slot=WHOLE] [t=WHOLE] [pad=WHOLE] [g=WHOLE] [loss=WHOLE]
```

Gate step.

Table: Arguments of insert.gate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `slot` | whole number | No |  |  |  |
| `t` | whole number | No |  |  |  |
| `pad` | whole number | No |  |  |  |
| `g` | whole number | No |  |  |  |
| `loss` | whole number | No |  |  |  |

See also: [`insert.duration`](cmd-insert.md#insert-duration), [`insert.fir`](cmd-insert.md#insert-fir), [`insert.key`](cmd-insert.md#insert-key), [`insert.keyHp`](cmd-insert.md#insert-keyhp).

## insert.key

```text
insert.key [slot=WHOLE] [t=WHOLE] value=WHOLE [pad=WHOLE] [g=WHOLE]
```

No key yet: pick the track that speaks through it.

Table: Arguments of insert.key

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  |  |
| `t` | whole number | No |  |  |  |
| `value` | whole number | Yes |  |  |  |
| `pad` | whole number | No |  |  |  |
| `g` | whole number | No |  |  |  |

See also: [`insert.fir`](cmd-insert.md#insert-fir), [`insert.gate`](cmd-insert.md#insert-gate), [`insert.keyHp`](cmd-insert.md#insert-keyhp), [`insert.lay`](cmd-insert.md#insert-lay).

## insert.keyHp

```text
insert.keyHp [slot=WHOLE] [t=WHOLE] value=WHOLE [pad=WHOLE] [g=WHOLE]
```

Cut bass from the sidechain only, or set zero for no filter.

Table: Arguments of insert.keyHp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  |  |
| `t` | whole number | No |  |  |  |
| `value` | whole number | Yes |  |  |  |
| `pad` | whole number | No |  |  |  |
| `g` | whole number | No |  |  |  |

See also: [`insert.gate`](cmd-insert.md#insert-gate), [`insert.key`](cmd-insert.md#insert-key), [`insert.lay`](cmd-insert.md#insert-lay), [`insert.mix`](cmd-insert.md#insert-mix).

## insert.lay

```text
insert.lay t=WHOLE slot=WHOLE i=WHOLE
```

The effect walks the library's path: its automation, the path once a pattern.

Table: Arguments of insert.lay

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `slot` | whole number | Yes |  |  |  |
| `i` | whole number | Yes |  |  |  |

See also: [`insert.key`](cmd-insert.md#insert-key), [`insert.keyHp`](cmd-insert.md#insert-keyhp), [`insert.mix`](cmd-insert.md#insert-mix), [`insert.mode`](cmd-insert.md#insert-mode).

## insert.mix

```text
insert.mix [slot=WHOLE] [t=WHOLE] value=WHOLE [pad=WHOLE] [g=WHOLE] [loss=WHOLE]
```

Blend the original sound with the effect.

Table: Arguments of insert.mix

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  |  |
| `t` | whole number | No |  |  |  |
| `value` | whole number | Yes |  |  |  |
| `pad` | whole number | No |  |  |  |
| `g` | whole number | No |  |  |  |
| `loss` | whole number | No |  |  |  |

See also: [`insert.keyHp`](cmd-insert.md#insert-keyhp), [`insert.lay`](cmd-insert.md#insert-lay), [`insert.mode`](cmd-insert.md#insert-mode), [`insert.move`](cmd-insert.md#insert-move).

## insert.mode

```text
insert.mode [slot=WHOLE] [t=WHOLE] value=WHOLE [pad=WHOLE] [g=WHOLE] [loss=WHOLE]
```

Low, band or high.

Table: Arguments of insert.mode

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  |  |
| `t` | whole number | No |  |  |  |
| `value` | whole number | Yes |  |  |  |
| `pad` | whole number | No |  |  |  |
| `g` | whole number | No |  |  |  |
| `loss` | whole number | No |  |  |  |

See also: [`insert.lay`](cmd-insert.md#insert-lay), [`insert.mix`](cmd-insert.md#insert-mix), [`insert.move`](cmd-insert.md#insert-move), [`insert.param`](cmd-insert.md#insert-param).

## insert.move

```text
insert.move [slot=WHOLE] [t=WHOLE] [to=WHOLE] [toT=WHOLE] [pad=WHOLE] [g=WHOLE]
```

Move this insert along the chain.

Table: Arguments of insert.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  |  |
| `t` | whole number | No |  |  |  |
| `to` | whole number | No |  |  |  |
| `toT` | whole number | No |  |  |  |
| `pad` | whole number | No |  |  |  |
| `g` | whole number | No |  |  |  |

See also: [`insert.mix`](cmd-insert.md#insert-mix), [`insert.mode`](cmd-insert.md#insert-mode), [`insert.param`](cmd-insert.md#insert-param), [`insert.path`](cmd-insert.md#insert-path).

## insert.param

```text
insert.param k=WHOLE [slot=WHOLE] [t=WHOLE] value=WHOLE [pad=WHOLE] [g=WHOLE] [loss=WHOLE]
```

Insert setting.

Table: Arguments of insert.param

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `slot` | whole number | No |  |  |  |
| `t` | whole number | No |  |  |  |
| `value` | whole number | Yes |  |  |  |
| `pad` | whole number | No |  |  |  |
| `g` | whole number | No |  |  |  |
| `loss` | whole number | No |  |  |  |

See also: [`insert.mode`](cmd-insert.md#insert-mode), [`insert.move`](cmd-insert.md#insert-move), [`insert.path`](cmd-insert.md#insert-path), [`insert.prog`](cmd-insert.md#insert-prog).

## insert.path

```text
insert.path t=WHOLE slot=WHOLE places=LIST
```

Your gesture in the cube becomes the effect's automation, one round a pattern.

Table: Arguments of insert.path

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `slot` | whole number | Yes |  |  |  |
| `places` | list | Yes |  |  |  |

See also: [`insert.move`](cmd-insert.md#insert-move), [`insert.param`](cmd-insert.md#insert-param), [`insert.prog`](cmd-insert.md#insert-prog), [`insert.remove`](cmd-insert.md#insert-remove).

## insert.prog

```text
insert.prog [slot=WHOLE] [t=WHOLE] value=WHOLE [pad=WHOLE] [g=WHOLE] [loss=WHOLE]
```

Choose an effect from this song. Switching loads its starting settings.

Table: Arguments of insert.prog

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  |  |
| `t` | whole number | No |  |  |  |
| `value` | whole number | Yes |  |  |  |
| `pad` | whole number | No |  |  |  |
| `g` | whole number | No |  |  |  |
| `loss` | whole number | No |  |  |  |

See also: [`insert.param`](cmd-insert.md#insert-param), [`insert.path`](cmd-insert.md#insert-path), [`insert.remove`](cmd-insert.md#insert-remove), [`insert.type`](cmd-insert.md#insert-type).

## insert.remove

```text
insert.remove [slot=WHOLE] [t=WHOLE] [pad=WHOLE] [g=WHOLE] [loss=WHOLE]
```

Remove this insert and its lanes (DELETE, BACKSPACE).

Table: Arguments of insert.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  |  |
| `t` | whole number | No |  |  |  |
| `pad` | whole number | No |  |  |  |
| `g` | whole number | No |  |  |  |
| `loss` | whole number | No |  |  |  |

See also: [`insert.path`](cmd-insert.md#insert-path), [`insert.prog`](cmd-insert.md#insert-prog), [`insert.type`](cmd-insert.md#insert-type), [`insert.wander`](cmd-insert.md#insert-wander).

## insert.type

```text
insert.type [slot=WHOLE] [t=WHOLE] value=WHOLE [pad=WHOLE] [g=WHOLE] [loss=WHOLE]
```

Insert type.

Table: Arguments of insert.type

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  |  |
| `t` | whole number | No |  |  |  |
| `value` | whole number | Yes |  |  |  |
| `pad` | whole number | No |  |  |  |
| `g` | whole number | No |  |  |  |
| `loss` | whole number | No |  |  |  |

See also: [`insert.prog`](cmd-insert.md#insert-prog), [`insert.remove`](cmd-insert.md#insert-remove), [`insert.wander`](cmd-insert.md#insert-wander).

## insert.wander

```text
insert.wander t=WHOLE slot=WHOLE [seed=WHOLE]
```

The effect drifts about where it is set, as its automation. Again, another drift.

Table: Arguments of insert.wander

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `slot` | whole number | Yes |  |  |  |
| `seed` | whole number | No |  |  |  |

See also: [`insert.remove`](cmd-insert.md#insert-remove), [`insert.type`](cmd-insert.md#insert-type).
