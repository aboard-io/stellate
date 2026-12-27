# Words in a mangle block

<!-- reference -->

Lists what a mangle written in SPL can read, set and calculate for each note.

A `mangle` block holds one formula on each line. It runs once for each note of the bar and sets what the note becomes. With `makes` after its name, it runs once for each step and makes notes instead.

All numbers are whole, and time is counted in twelfths of a step. A knob goes from 0 to 127, and a mangle has four at most.

```spl alone
mangle "THIN OUT"
  knob CHANCE = 30
  note = pick(dice(index) < CHANCE, -1, note)
end
```

```result
song.micro: added a list of 1
```

## Reads

Table: Reads: words in a mangle block

| Name | Description |
| --- | --- |
| `note` | Gives the pitch of the note, from 0 to 127. On a drum track it is the pad. |
| `vel` | Gives the velocity of the note, from 1 to 127. |
| `velocity` | Gives the same number as `vel`. |
| `start` | Gives where the note starts in the bar, in twelfths of a step. |
| `len` | Gives the length of the note, in twelfths of a step. |
| `length` | Gives the same number as `len`. |
| `index` | Gives which note of the bar this is, counted from 0. In a block that makes notes it is the step. |
| `count` | Gives how many notes the bar has. In a block that makes notes it is the number of steps. |
| `accent` | Gives 1 for an accented note and 0 for any other. |
| `bar` | Gives the number of the bar, counted from the start of the song. |
| `steps` | Gives the number of steps in the bar. |
| `root` | Gives the root of the chord at that place, from 0 for C to 11 for B. |
| `copy` | Gives which copy of the note this is, counted from 0. |
| `octave` |  |

## Results

Table: Results: words in a mangle block

| Name | Description |
| --- | --- |
| `set note` | Sets the pitch. A number outside 0 to 127, such as -1, removes the note. |
| `set vel` | Sets the velocity. A velocity of 0 removes the note. |
| `set shift` | Sets how far the note moves in time, in twelfths of a step. A number below 0 is earlier. |
| `set len` | Sets the length, in twelfths of a step. |
| `set copies` | Sets how many notes come out of this one. The block runs again for each, with `copy` counting up. |

## Functions

Table: Functions: words in a mangle block

| Name | Description |
| --- | --- |
| `min()` | Returns the smaller of two numbers. |
| `max()` | Returns the larger of two numbers. |
| `abs()` | Returns the number without its sign. |
| `mod()` | Returns what is left when the first number is divided by the second. It is never below 0 when the second is above 0. |
| `less()` | Returns 1 when the first number is below the second, and 0 if not. |
| `same()` | Returns 1 when the two numbers are equal, and 0 if not. |
| `pick()` | Returns the second number when the first is not 0, and the third when it is. |
| `and()` | Returns the bits that both numbers have. |
| `or()` | Returns the bits that either number has. |
| `xor()` | Returns the bits that only one of the numbers has. |
| `shift()` | Moves the bits of a number, to the left for a count above 0 and to the right below 0. |
| `dice()` | Returns a random number from 0 to 99. The same arguments in the same bar give the same number, so the bar plays the same each time. |
| `snap()` | Moves a pitch to the nearest note in the scale of the song. |
| `degrees()` | Moves a pitch up or down by a number of steps of the scale. |
| `semitones()` |  |
| `tone()` | Returns a tone of the chord at or above a pitch. Tone 0 is the root, and the others go up from it. |
| `digit()` | Returns one digit of a number, with 0 for the ones. A number can so hold a row of values from 0 to 9. |
| `fade()` | Returns 1000 made softer by a percentage, a number of times over. `vel * fade(30, copy) / 1000` makes each copy 30% softer. |
| `not()` | Returns 1 for 0, and 0 for any other number. |

## Related topics

- [Mangles and transform lanes](../mangles.md)
- [Generative music](../generative.md)
- [SPL, a tour](../spl.md)
