# Operator algorithms

<!-- reference -->

Lists the ways to connect the four operators of a sound: which ones are heard and which ones change another.

A sound has four operators, A, B, C and D. An operator that feeds another one is a *modulator*: it is not heard but changes the tone of the one it feeds. An operator that is heard is a *carrier*. In the descriptions, A into B means that A changes B.

```spl alone
sound.algo value=2
```

```result
song.tracks[0].kit[0].algo: was 11, now 2
```

Table: operator algorithms

| Name | Heard | Description |
| --- | --- | --- |
| **STACK** | D | Feeds A into B, B into C and C into D, and D alone is heard. Three modulators in a row give the widest range of tones. |
| **TWO INTO TWO** | D | Feeds A and B into C, and C into D. D alone is heard. |
| **TWO PAIRS** | B D | Feeds A into B and C into D. B and D are heard, so a sound can have two separate parts, such as an attack and a body. |
| **THREE AND ONE** | C D | Feeds A into B and B into C. C and D are heard, and D has no modulator. |
| **ONE TO THREE** | B C D | Feeds A into B, C and D at once. All three are heard and share the same movement. |
| **PAIR AND TWO** | B C D | Feeds A into B, and leaves C and D as plain tones. B, C and D are heard. |
| **Y** | D | Feeds A into B, then B and C into D. D alone is heard. |
| **RING** | B D | Multiplies B by A and D by C, which gives clanging side tones. B and D are heard. |
| **FEEDBACK LOOP** | D | Works as STACK, with D fed back into A. A high level turns the tone to noise. |
| **THREE TO ONE** | D | Feeds A, B and C into D. D alone is heard, with three modulators beside each other. |
| **CHAIN AND CARRIER** | C D | Feeds A into B and B into C, with D beside them. C and D are heard. |
| **LAYER** | A B C D | Plays A, B, C and D side by side with no modulation, as four layers. |

## Related topics

- [A sound from four operators](../sound.md)
- [Instruments made of parts](../models.md)
