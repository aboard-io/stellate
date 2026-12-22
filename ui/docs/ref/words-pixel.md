# Picture program nodes

<!-- reference -->

## OUT

What the pixel becomes: a colour (0 to 255, round the palette) or, for a wipe, when it is reached.

Inputs: `v`.

## X

The pixel's column, 0 at the left.

Outputs: `v`.

## Y

The pixel's row, 0 at the top.

Outputs: `v`.

## WIDTH

The picture's width (320, or 384 wide).

Outputs: `v`.

## HEIGHT

The picture's height (200, or 216 wide).

Outputs: `v`.

## TIME

The frame periods since the start (30 a second).

Outputs: `v`.

## NOTE

The channel's last note (-1 before one).

Outputs: `v`.

## SPEED

The channel's speed (64 is 1x).

Outputs: `v`.

## SEED

The channel's seed.

Outputs: `v`.

## SETTING

One of the channel's eight settings on its source page, 0 to 255.

Outputs: `v`.

Table: Parameters of SETTING

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `k` | 0 to 7 | 0 |  |

## ROLL

Draw 1 to 8 from the channel seed. the result stays below limit.

Inputs: `limit`. Outputs: `v`.

Table: Parameters of ROLL

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `limit` | 1 to 1000000 | 256 |  |
| `draw` | 1 to 8 | 1 |  |

## AVG

Halfway between a and b, rounded toward zero.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of AVG

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 |  |
| `b` | -1000000 to 1000000 | 0 |  |

## NUMBER

A number.

Outputs: `v`.

Table: Parameters of NUMBER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `v` | -1000000 to 1000000 | 1 |  |

## ADD

A + b.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of ADD

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 |  |
| `b` | -1000000 to 1000000 | 0 |  |

## SUB

A - b.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of SUB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 |  |
| `b` | -1000000 to 1000000 | 0 |  |

## MULT

A x B.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of MULT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 |  |
| `b` | -1000000 to 1000000 | 0 |  |

## SCALE

A x B / 256: A SCALED BY B (256 IS 1).

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of SCALE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 |  |
| `b` | -1000000 to 1000000 | 256 |  |

## DIV

A / b, whole (0 for b 0).

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of DIV

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 |  |
| `b` | -1000000 to 1000000 | 1 |  |

## MOD

A mod b: what is left, round and round.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of MOD

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 |  |
| `b` | -1000000 to 1000000 | 256 |  |

## MIN

The smaller.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of MIN

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 |  |
| `b` | -1000000 to 1000000 | 0 |  |

## MAX

The larger.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of MAX

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 |  |
| `b` | -1000000 to 1000000 | 0 |  |

## ABS

The size, never below 0.

Inputs: `a`. Outputs: `v`.

## LESS

1 where a is below b, else 0.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of LESS

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 |  |
| `b` | -1000000 to 1000000 | 0 |  |

## PICK

A where if is not 0, else b.

Inputs: `if`, `a`, `b`. Outputs: `v`.

Table: Parameters of PICK

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `if` | -1000000 to 1000000 | 0 |  |
| `a` | -1000000 to 1000000 | 0 |  |
| `b` | -1000000 to 1000000 | 0 |  |

## AND

The bits in both.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of AND

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 |  |
| `b` | -1000000 to 1000000 | 0 |  |

## OR

The bits in either.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of OR

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 |  |
| `b` | -1000000 to 1000000 | 0 |  |

## XOR

The bits in one: the munching squares.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of XOR

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 |  |
| `b` | -1000000 to 1000000 | 0 |  |

## SHIFT

A moved n bits: left for n above 0, right below.

Inputs: `a`. Outputs: `v`.

Table: Parameters of SHIFT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `n` | -31 to 31 | 1 |  |

## SIN

A sine, -127 to 127: 256 a turn.

Inputs: `phase`. Outputs: `v`.

## DIST

How far: the square root of dx squared and dy squared.

Inputs: `dx`, `dy`. Outputs: `v`.

## ANGLE

Which way: 0 to 255 round, clockwise from up.

Inputs: `dx`, `dy`. Outputs: `v`.

## RAMP

Rise from zero by the given amount over a span. hold the end value.

Inputs: `a`. Outputs: `v`.

Table: Parameters of RAMP

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `start` | 0 to 255 | 0 |  |
| `span` | 1 to 256 | 16 |  |
| `rise` | -32768 to 32767 | 64 |  |

## FIT

Spread a wipe from 0 to 255 across the picture. connect directly to out.

Inputs: `a`. Outputs: `v`.

## HASHMOD

Repeatable noise below limit.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of HASHMOD

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 |  |
| `b` | -1000000 to 1000000 | 0 |  |
| `limit` | 1 to 1000000 | 256 |  |

## HASHLOW

The low byte of the same noise used by hash.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of HASHLOW

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 |  |
| `b` | -1000000 to 1000000 | 0 |  |

## HASH

A random 0 to 255, the same for the same a and b: noise.

Inputs: `a`, `b`. Outputs: `v`.

## BOX2

Blend four pixels starting at x, y for half size. connect directly to out.

Inputs: `x`, `y`. Outputs: `v`.

## READ

The channel's picture at x, y (0 off the edge): a design that reads it is an effect.

Inputs: `x`, `y`. Outputs: `v`.

## WIPE

One of the wipe rom's patterns: when the wipe reaches this pixel.

Outputs: `v`.

Table: Parameters of WIPE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `wipe` | 0 to 9999 | 0 |  |
