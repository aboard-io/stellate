# Picture program nodes

<!-- reference -->

Lists the nodes of a picture design, the boxes you wire together to give each pixel its color.

A design runs once for every pixel of every frame. Numbers are whole. A color is a number from 0 to 255 that points into the palette. The picture is 320 by 200 pixels, or 384 by 216 when it is wide.

## OUT

Ends the design. The number is the color of the pixel, and it goes round the palette past 255. In a wipe it is the time when the wipe reaches the pixel.

Inputs: `v`.

See also: [`X`](words-pixel.md#x), [`Y`](words-pixel.md#y), [`FIT`](words-pixel.md#fit).

## X

Gives the column of the pixel, from 0 at the left.

Outputs: `v`.

See also: [`Y`](words-pixel.md#y), [`WIDTH`](words-pixel.md#width), [`DIST`](words-pixel.md#dist).

## Y

Gives the row of the pixel, from 0 at the top.

Outputs: `v`.

See also: [`X`](words-pixel.md#x), [`HEIGHT`](words-pixel.md#height), [`DIST`](words-pixel.md#dist).

## WIDTH

Gives the width of the picture in pixels, 320 or 384.

Outputs: `v`.

See also: [`HEIGHT`](words-pixel.md#height), [`X`](words-pixel.md#x).

## HEIGHT

Gives the height of the picture in pixels, 200 or 216.

Outputs: `v`.

See also: [`WIDTH`](words-pixel.md#width), [`Y`](words-pixel.md#y).

## TIME

Gives the number of frames since the start, 30 a second. Add it to a color or a place to make the picture move.

Outputs: `v`.

See also: [`SPEED`](words-pixel.md#speed), [`ADD`](words-pixel.md#add), [`SIN`](words-pixel.md#sin).

## NOTE

Gives the last note of the channel, or -1 before the first one.

Outputs: `v`.

See also: [`TIME`](words-pixel.md#time), [`SETTING`](words-pixel.md#setting).

## SPEED

Gives the speed of the channel. A value of 64 is normal speed.

Outputs: `v`.

See also: [`TIME`](words-pixel.md#time), [`SCALE`](words-pixel.md#scale).

## SEED

Gives the seed of the channel, the number that chance starts from.

Outputs: `v`.

See also: [`ROLL`](words-pixel.md#roll), [`HASH`](words-pixel.md#hash).

## SETTING

Gives one of the eight settings of the channel, from 0 to 255.

Outputs: `v`.

Table: Parameters of SETTING

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `k` | 0 to 7 | 0 | Sets which setting it is, counted from 0. |

See also: [`NUMBER`](words-pixel.md#number), [`SCALE`](words-pixel.md#scale).

## ROLL

Gives a random number that the seed of the channel decides. It is the same for every pixel.

Inputs: `limit`. Outputs: `v`.

Table: Parameters of ROLL

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `limit` | 1 to 1000000 | 256 | Sets the number that the result stays below. |
| `draw` | 1 to 8 | 1 | Sets which of eight draws it is, for more than one number from a seed. |

See also: [`SEED`](words-pixel.md#seed), [`HASH`](words-pixel.md#hash).

## AVG

Gives the number halfway between two others, without its fraction.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of AVG

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -1000000 to 1000000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`ADD`](words-pixel.md#add), [`BOX2`](words-pixel.md#box2).

## NUMBER

Gives a number that does not change.

Outputs: `v`.

Table: Parameters of NUMBER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `v` | -1000000 to 1000000 | 1 | Sets the number. |

See also: [`SETTING`](words-pixel.md#setting), [`ADD`](words-pixel.md#add).

## ADD

Adds two numbers. **X** and **Y** added give diagonal stripes.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of ADD

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -1000000 to 1000000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`SUB`](words-pixel.md#sub), [`TIME`](words-pixel.md#time).

## SUB

Takes the second number away from the first. A place minus the center gives the distance along one side.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of SUB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -1000000 to 1000000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`ADD`](words-pixel.md#add), [`DIST`](words-pixel.md#dist), [`ANGLE`](words-pixel.md#angle).

## MULT

Multiplies two numbers.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of MULT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -1000000 to 1000000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`SCALE`](words-pixel.md#scale), [`DIV`](words-pixel.md#div).

## SCALE

Multiplies two numbers and divides by 256, so 256 leaves the first as it is and 128 halves it.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of SCALE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -1000000 to 1000000 | 256 | Sets the size, with 256 for no change. |

See also: [`MULT`](words-pixel.md#mult), [`SIN`](words-pixel.md#sin).

## DIV

Divides the first number by the second and drops the fraction. A division by 0 gives 0.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of DIV

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -1000000 to 1000000 | 1 | Sets the second number when nothing is wired to it. |

See also: [`MOD`](words-pixel.md#mod), [`SHIFT`](words-pixel.md#shift).

## MOD

Gives what is left when the first number is divided by the second, which repeats a pattern.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of MOD

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -1000000 to 1000000 | 256 | Sets the second number when nothing is wired to it. |

See also: [`DIV`](words-pixel.md#div), [`AND`](words-pixel.md#and).

## MIN

Gives the smaller of two numbers.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of MIN

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -1000000 to 1000000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`MAX`](words-pixel.md#max), [`PICK`](words-pixel.md#pick).

## MAX

Gives the larger of two numbers.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of MAX

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -1000000 to 1000000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`MIN`](words-pixel.md#min), [`PICK`](words-pixel.md#pick).

## ABS

Gives the number without its sign, which mirrors a pattern about 0.

Inputs: `a`. Outputs: `v`.

See also: [`SUB`](words-pixel.md#sub), [`DIST`](words-pixel.md#dist).

## LESS

Gives 1 where the first number is below the second, and 0 elsewhere.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of LESS

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -1000000 to 1000000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`PICK`](words-pixel.md#pick), [`MIN`](words-pixel.md#min).

## PICK

Chooses between two numbers for each pixel. It gives **a** where **if** is not 0, and **b** elsewhere.

Inputs: `if`, `a`, `b`. Outputs: `v`.

Table: Parameters of PICK

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `if` | -1000000 to 1000000 | 0 | Sets the test when nothing is wired to it. |
| `a` | -1000000 to 1000000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -1000000 to 1000000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`LESS`](words-pixel.md#less), [`AND`](words-pixel.md#and).

## AND

Gives the bits that both numbers have. **X** and **Y** together give nested triangles.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of AND

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -1000000 to 1000000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`OR`](words-pixel.md#or), [`XOR`](words-pixel.md#xor).

## OR

Gives the bits that either number has.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of OR

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -1000000 to 1000000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`AND`](words-pixel.md#and), [`XOR`](words-pixel.md#xor).

## XOR

Gives the bits that only one of the numbers has. **X** and **Y** together give squares inside squares.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of XOR

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -1000000 to 1000000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`AND`](words-pixel.md#and), [`OR`](words-pixel.md#or), [`TIME`](words-pixel.md#time).

## SHIFT

Moves the bits of a number, which doubles or halves it for each place.

Inputs: `a`. Outputs: `v`.

Table: Parameters of SHIFT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `n` | -31 to 31 | 1 | Sets how many places. Above 0 is to the left, and below 0 is to the right. |

See also: [`MULT`](words-pixel.md#mult), [`DIV`](words-pixel.md#div).

## SIN

Gives a sine from -127 to 127. A phase of 256 is one full turn.

Inputs: `phase`. Outputs: `v`.

See also: [`TIME`](words-pixel.md#time), [`SCALE`](words-pixel.md#scale), [`ANGLE`](words-pixel.md#angle).

## DIST

Gives the distance to a point from how far off it is across and down. It draws circles.

Inputs: `dx`, `dy`. Outputs: `v`.

See also: [`ANGLE`](words-pixel.md#angle), [`SUB`](words-pixel.md#sub).

## ANGLE

Gives the direction of a point, from 0 to 255 clockwise from straight up. It draws rays and spirals.

Inputs: `dx`, `dy`. Outputs: `v`.

See also: [`DIST`](words-pixel.md#dist), [`SIN`](words-pixel.md#sin).

## RAMP

Rises from 0 over a span of its input and then holds.

Inputs: `a`. Outputs: `v`.

Table: Parameters of RAMP

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `start` | 0 to 255 | 0 | Sets the input where it begins to rise. |
| `span` | 1 to 256 | 16 | Sets how much input the rise takes. |
| `rise` | -32768 to 32767 | 64 | Sets how far it rises. A number below 0 makes it fall. |

See also: [`MIN`](words-pixel.md#min), [`MAX`](words-pixel.md#max), [`FIT`](words-pixel.md#fit).

## FIT

Stretches a wipe so that it uses the whole range from 0 to 255 across the picture. Wire it straight to **OUT**.

Inputs: `a`. Outputs: `v`.

See also: [`WIPE`](words-pixel.md#wipe), [`OUT`](words-pixel.md#out).

## HASHMOD

Gives a random number below a limit that is the same each time for the same inputs.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of HASHMOD

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -1000000 to 1000000 | 0 | Sets the second number when nothing is wired to it. |
| `limit` | 1 to 1000000 | 256 | Sets the number that the result stays below. |

See also: [`HASH`](words-pixel.md#hash), [`HASHLOW`](words-pixel.md#hashlow), [`ROLL`](words-pixel.md#roll).

## HASHLOW

Gives the low byte of the number that **HASH** makes from the same inputs.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of HASHLOW

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -1000000 to 1000000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -1000000 to 1000000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`HASH`](words-pixel.md#hash), [`HASHMOD`](words-pixel.md#hashmod).

## HASH

Gives a random number from 0 to 255 for each pair of inputs. With **X** and **Y** it is still noise, and with **TIME** it flickers.

Inputs: `a`, `b`. Outputs: `v`.

See also: [`HASHMOD`](words-pixel.md#hashmod), [`ROLL`](words-pixel.md#roll), [`TIME`](words-pixel.md#time).

## BOX2

Blends four neighboring pixels of the picture into one, for a clean copy at half size. Wire it straight to **OUT**.

Inputs: `x`, `y`. Outputs: `v`.

See also: [`READ`](words-pixel.md#read), [`AVG`](words-pixel.md#avg).

## READ

Gives the color of the picture of the channel at a place, or 0 past the edge. A design that reads it is an effect on the picture.

Inputs: `x`, `y`. Outputs: `v`.

See also: [`X`](words-pixel.md#x), [`Y`](words-pixel.md#y), [`BOX2`](words-pixel.md#box2).

## WIPE

Gives the time when a stored wipe pattern reaches this pixel.

Outputs: `v`.

Table: Parameters of WIPE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `wipe` | 0 to 9999 | 0 | Sets the number of the pattern. |

See also: [`FIT`](words-pixel.md#fit), [`OUT`](words-pixel.md#out).

## Related topics

- [Pictures that hear the music](../pictures.md)
- [Scenes, layers and transitions](../video.md)
