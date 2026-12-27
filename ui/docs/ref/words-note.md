# Note program nodes

<!-- reference -->

Lists the nodes of a mangle design, the boxes you wire together to rewrite or make notes.

A design runs once for each note of the bar, or once for each step when it ends in **MAKE**. Numbers are whole, and time is counted in twelfths of a step. Every node here has a word with the same work in the text form of a mangle.

## OUT

Ends the design and gives the note that comes out. An input that is not wired leaves that part of the note as it came.

Inputs: `note`, `vel`, `shift`, `len`, `copies`.

> **Note:** A pitch outside 0 to 127, or a velocity of 0, removes the note.

See also: [`MAKE`](words-note.md#make), [`COPY`](words-note.md#copy), [Words in a mangle block](words-mangle.md).

## MAKE

Makes a new note on this step, in a design that writes its own notes.

Inputs: `note`, `vel`, `shift`, `len`, `copies`.

> **Note:** A pitch outside 0 to 127, or a velocity of 0, leaves the step empty.

See also: [`OUT`](words-note.md#out), [`INDEX`](words-note.md#index), [Words in a mangle block](words-mangle.md).

## NOTE

Gives the pitch of the note. On a drum track it is the pad.

Outputs: `v`.

See also: [`VELOCITY`](words-note.md#velocity), [`SNAP`](words-note.md#snap), [`OUT`](words-note.md#out).

## VELOCITY

Gives the velocity of the note, from 1 to 127.

Outputs: `v`.

See also: [`ACCENT`](words-note.md#accent), [`FADE`](words-note.md#fade), [`OUT`](words-note.md#out).

## START

Gives where the note starts in the bar, in twelfths of a step.

Outputs: `v`.

See also: [`LENGTH`](words-note.md#length), [`STEPS`](words-note.md#steps), [`MOD`](words-note.md#mod).

## LENGTH

Gives the length of the note, in twelfths of a step.

Outputs: `v`.

See also: [`START`](words-note.md#start), [`OUT`](words-note.md#out).

## INDEX

Gives which note of the bar this is, counted from 0. In a design that makes notes it is the step.

Outputs: `v`.

See also: [`COUNT`](words-note.md#count), [`DICE`](words-note.md#dice), [`MAKE`](words-note.md#make).

## COUNT

Gives how many notes the bar has. In a design that makes notes it is the number of steps.

Outputs: `v`.

See also: [`INDEX`](words-note.md#index), [`STEPS`](words-note.md#steps).

## ACCENT

Gives 1 for an accented note and 0 for any other.

Outputs: `v`.

See also: [`VELOCITY`](words-note.md#velocity), [`PICK`](words-note.md#pick).

## COPY

Gives which copy of the note this is, counted from 0. The **copies** input of the last node sets how many there are.

Outputs: `v`.

See also: [`OUT`](words-note.md#out), [`FADE`](words-note.md#fade), [`MULT`](words-note.md#mult).

## BAR

Gives the number of the bar, counted from the start. With **MOD** it makes a change every few bars.

Outputs: `v`.

See also: [`MOD`](words-note.md#mod), [`STEPS`](words-note.md#steps), [`DICE`](words-note.md#dice).

## STEPS

Gives the number of steps in the bar.

Outputs: `v`.

See also: [`COUNT`](words-note.md#count), [`START`](words-note.md#start).

## ROOT

Gives the root of the chord at that place, from 0 for C to 11 for B.

Outputs: `v`.

See also: [`TONE`](words-note.md#tone), [`DEGREES`](words-note.md#degrees).

## SETTING

Gives one of the four settings of the mangle, from 0 to 127.

Outputs: `v`.

Table: Parameters of SETTING

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `k` | 0 to 3 | 0 | Sets which setting it is, counted from 0. |

See also: [`NUMBER`](words-note.md#number), [`USER`](ref-mangles.md#user).

## NUMBER

Gives a number that does not change.

Outputs: `v`.

Table: Parameters of NUMBER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `v` | -2147483647 to 2147483647 | 1 | Sets the number. |

See also: [`SETTING`](words-note.md#setting), [`ADD`](words-note.md#add).

## ADD

Adds two numbers. A pitch plus 12 is an octave higher.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of ADD

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -100000 to 100000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`SUB`](words-note.md#sub), [`DEGREES`](words-note.md#degrees).

## SUB

Takes the second number away from the first.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of SUB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -100000 to 100000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`ADD`](words-note.md#add), [`ABS`](words-note.md#abs).

## MULT

Multiplies two numbers.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of MULT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -100000 to 100000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`DIV`](words-note.md#div), [`FADE`](words-note.md#fade).

## DIV

Divides the first number by the second and drops the fraction. A division by 0 gives 0.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of DIV

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -100000 to 100000 | 1 | Sets the second number when nothing is wired to it. |

See also: [`MULT`](words-note.md#mult), [`MOD`](words-note.md#mod).

## MOD

Gives what is left when the first number is divided by the second. A pitch with **b** at 12 gives the note name without its octave.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of MOD

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -100000 to 100000 | 12 | Sets the second number when nothing is wired to it. |

See also: [`DIV`](words-note.md#div), [`SAME`](words-note.md#same).

## MIN

Gives the smaller of two numbers.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of MIN

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -100000 to 100000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`MAX`](words-note.md#max), [`PICK`](words-note.md#pick).

## MAX

Gives the larger of two numbers.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of MAX

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -100000 to 100000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`MIN`](words-note.md#min), [`PICK`](words-note.md#pick).

## ABS

Gives the number without its sign.

Inputs: `a`. Outputs: `v`.

See also: [`SUB`](words-note.md#sub), [`MAX`](words-note.md#max).

## DIGIT

Gives one digit of a number, so that one number holds a row of values from 0 to 9.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of DIGIT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -2147483647 to 2147483647 | 0 | Sets the number that is read. |
| `b` | 0 to 9 | 0 | Sets which digit it is, with 0 for the ones. |

See also: [`MOD`](words-note.md#mod), [`INDEX`](words-note.md#index).

## LESS

Gives 1 when the first number is below the second, and 0 if not.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of LESS

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -100000 to 100000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`SAME`](words-note.md#same), [`PICK`](words-note.md#pick), [`DICE`](words-note.md#dice).

## SAME

Gives 1 when the two numbers are equal, and 0 if not.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of SAME

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -100000 to 100000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`LESS`](words-note.md#less), [`PICK`](words-note.md#pick).

## PICK

Chooses between two numbers. It gives **a** when **if** is not 0, and **b** when it is.

Inputs: `if`, `a`, `b`. Outputs: `v`.

Table: Parameters of PICK

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `if` | -100000 to 100000 | 0 | Sets the test when nothing is wired to it. |
| `a` | -100000 to 100000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -100000 to 100000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`LESS`](words-note.md#less), [`SAME`](words-note.md#same).

## AND

Gives the bits that both numbers have. For numbers that are 0 or 1 it means both.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of AND

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -100000 to 100000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`OR`](words-note.md#or), [`XOR`](words-note.md#xor).

## OR

Gives the bits that either number has. For numbers that are 0 or 1 it means at least one.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of OR

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -100000 to 100000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`AND`](words-note.md#and), [`XOR`](words-note.md#xor).

## XOR

Gives the bits that only one of the numbers has.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of XOR

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -100000 to 100000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`AND`](words-note.md#and), [`OR`](words-note.md#or).

## SHIFT

Moves the bits of a number, which doubles or halves it for each place.

Inputs: `a`. Outputs: `v`.

Table: Parameters of SHIFT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `n` | -31 to 31 | 1 | Sets how many places. Above 0 is to the left, and below 0 is to the right. |

See also: [`MULT`](words-note.md#mult), [`DIV`](words-note.md#div).

## DICE

Gives a random number from 0 to 99. The same inputs in the same bar give the same number, so the bar plays the same each time.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of DICE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -100000 to 100000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`LESS`](words-note.md#less), [`INDEX`](words-note.md#index), [`BAR`](words-note.md#bar).

## OCTAVE

Keys to the octave.

Outputs: `v`.

## SEMITONES

Note a moved by b semitones.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of SEMITONES

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 60 | Sets the first number when nothing is wired to it. |
| `b` | -256 to 256 | 7 | Sets the second number when nothing is wired to it. |

## SNAP

Moves a pitch to the nearest note in the scale of the song. Between two notes at the same distance it goes down.

Inputs: `a`. Outputs: `v`.

See also: [`DEGREES`](words-note.md#degrees), [`TONE`](words-note.md#tone), [`SCALE`](ref-mangles.md#scale).

## DEGREES

Moves a pitch by steps of the scale.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of DEGREES

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 60 | Sets the pitch when nothing is wired to it. |
| `b` | -64 to 64 | 2 | Sets how many steps, below 0 for down. |

See also: [`SNAP`](words-note.md#snap), [`TONE`](words-note.md#tone), [`HARMONY`](ref-mangles.md#harmony).

## TONE

Gives a tone of the chord at or above a pitch.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of TONE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 48 | Sets the pitch it starts from. |
| `b` | -64 to 64 | 0 | Sets which tone, with 0 for the root and the others in order above it. |

See also: [`ROOT`](words-note.md#root), [`DEGREES`](words-note.md#degrees), [`CHORD`](ref-mangles.md#chord).

## FADE

Gives 1000 made softer by a percentage, a number of times over. Multiply a velocity by it and divide by 1000 to fade a row of copies.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of FADE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | 0 to 100 | 30 | Sets how much softer each time, in percent. |
| `b` | 0 to 64 | 1 | Sets how many times. |

See also: [`COPY`](words-note.md#copy), [`MULT`](words-note.md#mult), [`ECHO`](ref-mangles.md#echo).

## Related topics

- [Mangles and transform lanes](../mangles.md)
- [Generative music](../generative.md)
