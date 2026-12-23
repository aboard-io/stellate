# The matrix library

<!-- reference -->

THE MATRIX CABINET modules: the big matrix-switch modular of 1970, a module a function, numbered as its panels were.

```text
use "matrix"
```

It brings in [`racks`](lib-racks.md), and their functions work too.

Table: Functions of matrix

| Function | What it does |
| --- | --- |
| [`matrixrack`](#matrixrack) | The rack R made a matrix cabinet: its lines, and the colours its panels may wear. |
| [`out`](#out) | An output and an input as jacks that know which they are: OUT and INTO. |
| [`into`](#into) |  |
| [`sound`](#sound) | The sliders of JACKS moved to LINE (1 to 10) above the modules, where the sound runs; 0 takes them off. |
| [`control`](#control) | The same below them, where control runs. |
| [`linked`](#linked) | Line LINE of the cabinet on row ROW (0 the first) joined to the same line of the one under it. |
| [`octaves`](#octaves) | A number in octaves as a multiplier: 1 doubles, -1 halves (behind the panel). |
| [`twocv`](#twocv) | Two controls, an amount each, added: PART the start of their nodes' names, NAMES the jacks', AMTS the knobs'. |
| [`tuned`](#tuned) | An oscillator's pitch: TUNE times the key, or RATE cycles a second when KEYS is off. |
| [`adsr`](#adsr) | An ADSR on GATE's node: up over ATTACK, down over DECAY to SUSTAIN, let go over RELEASE. |
| [`gatein`](#gatein) | A gate input the key holds until something stands on its line. |
| [`wireout`](#wireout) | Wire() from output OUT of a node: a PAN's 0 is its left side and 1 its right. |
| [`panned`](#panned) | A PAN knob called LABEL, START from left (-1) to right (1), CV its jack: {cv: "NAME"}, or {} for none. |
| [`fourpans`](#fourpans) | Four sounds, a level and a pan each, and their two sides under one MASTER: {g: the levels, p: the pans, left, right}. |
| [`twoways`](#twoways) | The two ways in of an OUTPUT, IN 1 on the left and IN 2 on the right, a LEVEL and a PAN each. |

## matrixrack

```text
matrixrack(r)
```

The rack R made a matrix cabinet: its lines, and the colours its panels may wear.

Table: Parameters of matrixrack

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |

## out

```text
out(id, port, side)
```

An output and an input as jacks that know which they are: OUT and INTO. SIDE is "above" (a sound), "below" (a control) or "both".

Table: Parameters of out

| Parameter | Type | Description |
| --- | --- | --- |
| `id` |  |  |
| `port` |  |  |
| `side` |  |  |

## into

```text
into(id, port, side)
```

Table: Parameters of into

| Parameter | Type | Description |
| --- | --- | --- |
| `id` |  |  |
| `port` |  |  |
| `side` |  |  |

## sound

```text
sound(line, jacks)
```

The sliders of JACKS moved to LINE (1 to 10) above the modules, where the sound runs; 0 takes them off.

Table: Parameters of sound

| Parameter | Type | Description |
| --- | --- | --- |
| `line` |  |  |
| `jacks` |  |  |

## control

```text
control(line, jacks)
```

The same below them, where control runs.

Table: Parameters of control

| Parameter | Type | Description |
| --- | --- | --- |
| `line` |  |  |
| `jacks` |  |  |

## linked

```text
linked(row, side, line)
```

Line LINE of the cabinet on row ROW (0 the first) joined to the same line of the one under it.

Table: Parameters of linked

| Parameter | Type | Description |
| --- | --- | --- |
| `row` |  |  |
| `side` |  |  |
| `line` |  |  |

## octaves

```text
octaves(m, part, from)
```

A number in octaves as a multiplier: 1 doubles, -1 halves (behind the panel).

Table: Parameters of octaves

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `part` |  |  |
| `from` |  |  |

## twocv

```text
twocv(m, part, names, amts, start)
```

Two controls, an amount each, added: PART the start of their nodes' names, NAMES the jacks', AMTS the knobs'. Returns {in1, in2, sum}.

Table: Parameters of twocv

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `part` |  |  |
| `names` |  |  |
| `amts` |  |  |
| `start` |  |  |

## tuned

```text
tuned(m, p, n, tune, rate)
```

An oscillator's pitch: TUNE times the key, or RATE cycles a second when KEYS is off. Returns the node of its hz.

Table: Parameters of tuned

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `p` |  |  |
| `n` |  |  |
| `tune` |  |  |
| `rate` |  |  |

## adsr

```text
adsr(m, p, gate, names, at, label)
```

An ADSR on GATE's node: up over ATTACK, down over DECAY to SUSTAIN, let go over RELEASE. NAMES the four knobs', AT where they start. Returns the node of its output.

Table: Parameters of adsr

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `p` |  |  |
| `gate` |  |  |
| `names` |  |  |
| `at` |  |  |
| `label` |  |  |

## gatein

```text
gatein(m, part, name)
```

A gate input the key holds until something stands on its line.

Table: Parameters of gatein

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `part` |  |  |
| `name` |  |  |

## wireout

```text
wireout(from, out, to, port)
```

Wire() from output OUT of a node: a PAN's 0 is its left side and 1 its right.

Table: Parameters of wireout

| Parameter | Type | Description |
| --- | --- | --- |
| `from` |  |  |
| `out` |  |  |
| `to` |  |  |
| `port` |  |  |

## panned

```text
panned(m, part, label, cv, start)
```

A PAN knob called LABEL, START from left (-1) to right (1), CV its jack: {cv: "NAME"}, or {} for none.

Table: Parameters of panned

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `part` |  |  |
| `label` |  |  |
| `cv` |  |  |
| `start` |  |  |

## fourpans

```text
fourpans(m)
```

Four sounds, a level and a pan each, and their two sides under one MASTER: {g: the levels, p: the pans, left, right}.

Table: Parameters of fourpans

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |

## twoways

```text
twoways(m, start)
```

The two ways in of an OUTPUT, IN 1 on the left and IN 2 on the right, a LEVEL and a PAN each. With a cable in one only, it goes to both sides. {id: the node with the jacks, left, right}.

Table: Parameters of twoways

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `start` |  |  |
