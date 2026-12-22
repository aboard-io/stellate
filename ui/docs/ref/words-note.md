# Note program nodes

<!-- reference -->

## OUT

The note it becomes: its note (off 0 to 127: none), velocity (0: none), a shift and a length in twelfths of a step; copies: how many notes of one, each run with its copy. not wired: as it came, one.

Inputs: `note`, `vel`, `shift`, `len`, `copies`.

## MAKE

A note made on this step: its note (off 0 to 127: none), velocity, a shift and a length in twelfths of a step; copies: how many, each run with its copy.

Inputs: `note`, `vel`, `shift`, `len`, `copies`.

## NOTE

The note going past (on drums, its pad).

Outputs: `v`.

## VELOCITY

Its velocity, 1 to 127.

Outputs: `v`.

## START

Where it starts in the bar, in twelfths of a step (a step is 12).

Outputs: `v`.

## LENGTH

How long it is, in twelfths of a step.

Outputs: `v`.

## INDEX

Which note of the bar it is, 0 the first (making notes: the step).

Outputs: `v`.

## COUNT

How many notes the bar has (making notes: its steps).

Outputs: `v`.

## ACCENT

1 if it is accented.

Outputs: `v`.

## COPY

Which copy of the note this is, 0 the first: the end's copies says how many.

Outputs: `v`.

## BAR

The bar, counted from the start.

Outputs: `v`.

## STEPS

The steps in a bar.

Outputs: `v`.

## ROOT

The root of the chord there, 0 (c) to 11.

Outputs: `v`.

## SETTING

One of the mangle's four settings, 0 to 127.

Outputs: `v`.

Table: Parameters of SETTING

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `k` | 0 to 3 | 0 |  |

## NUMBER

A number.

Outputs: `v`.

Table: Parameters of NUMBER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `v` | -2147483647 to 2147483647 | 1 |  |

## ADD

A + b.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of ADD

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 |  |
| `b` | -100000 to 100000 | 0 |  |

## SUB

A - b.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of SUB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 |  |
| `b` | -100000 to 100000 | 0 |  |

## MULT

A x B.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of MULT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 |  |
| `b` | -100000 to 100000 | 0 |  |

## DIV

A / b, whole (0 for b 0).

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of DIV

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 |  |
| `b` | -100000 to 100000 | 1 |  |

## MOD

A mod b: what is left, round and round.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of MOD

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 |  |
| `b` | -100000 to 100000 | 12 |  |

## MIN

The smaller.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of MIN

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 |  |
| `b` | -100000 to 100000 | 0 |  |

## MAX

The larger.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of MAX

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 |  |
| `b` | -100000 to 100000 | 0 |  |

## ABS

The size, never below 0.

Inputs: `a`. Outputs: `v`.

## DIGIT

Digit b of a, 0 the ones: a row of numbers 0 to 9 in one.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of DIGIT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -2147483647 to 2147483647 | 0 |  |
| `b` | 0 to 9 | 0 |  |

## LESS

1 where a is below b, else 0.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of LESS

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 |  |
| `b` | -100000 to 100000 | 0 |  |

## SAME

1 where a is b, else 0.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of SAME

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 |  |
| `b` | -100000 to 100000 | 0 |  |

## PICK

A where if is not 0, else b.

Inputs: `if`, `a`, `b`. Outputs: `v`.

Table: Parameters of PICK

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `if` | -100000 to 100000 | 0 |  |
| `a` | -100000 to 100000 | 0 |  |
| `b` | -100000 to 100000 | 0 |  |

## AND

The bits in both.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of AND

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 |  |
| `b` | -100000 to 100000 | 0 |  |

## OR

The bits in either.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of OR

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 |  |
| `b` | -100000 to 100000 | 0 |  |

## XOR

The bits in one.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of XOR

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 |  |
| `b` | -100000 to 100000 | 0 |  |

## SHIFT

A moved n bits: left for n above 0, right below.

Inputs: `a`. Outputs: `v`.

Table: Parameters of SHIFT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `n` | -31 to 31 | 1 |  |

## DICE

A throw of the dice, 0 to 99: the same for the same a and b in the same bar, so a bar plays the same each time.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of DICE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 |  |
| `b` | -100000 to 100000 | 0 |  |

## SNAP

A note moved into the song's scale (the nearest, down first).

Inputs: `a`. Outputs: `v`.

## DEGREES

A note moved b steps of the scale: up, or down below 0.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of DEGREES

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 60 |  |
| `b` | -64 to 64 | 2 |  |

## TONE

The chord's tone b (0 its root, then up in order) at or above note a.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of TONE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 48 |  |
| `b` | -64 to 64 | 0 |  |

## FADE

A thousand made a % softer, b times over: x fade / 1000 is x faded.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of FADE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | 0 to 100 | 30 |  |
| `b` | 0 to 64 | 1 |  |
