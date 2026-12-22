# The effects library

<!-- reference -->

EFFECTS: an insert effect written in SPL (docs/STELLATE88.md 74), compiled to the DSP-88's microcode and put in the.

```text
use "effects"
```

Table: Functions of effects

| Function | What it does |
| --- | --- |
| [`effect_build`](#effect-build) | A program (p.code ... |
| [`turn_on`](#turn-on) | Turn a named control on an SPL effect. |
| [`turn`](#turn) | Use the selected track when the control name identifies a single insert. |

## effect_build

```text
effect_build(p)
```

A program (p.code ... as the block compiles it, p.spl the block as written) as a design of the song's, opened.

Table: Parameters of effect_build

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |

## turn_on

```text
turn_on(t, slot, name, amount)
```

Turn a named control on an SPL effect. Slots and tracks count from zero.

Table: Parameters of turn_on

| Parameter | Type | Description |
| --- | --- | --- |
| `t` |  |  |
| `slot` |  |  |
| `name` |  |  |
| `amount` |  |  |

## turn

```text
turn(name, amount)
```

Use the selected track when the control name identifies a single insert.

Table: Parameters of turn

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |
| `amount` |  |  |
