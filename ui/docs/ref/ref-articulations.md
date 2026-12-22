# Articulations

<!-- reference -->

Lists the playing gestures that a modelled instrument takes from a lane, step by step.

A modelled instrument is computed from its strings, air or skin, so a lane can change how it is played in the middle of a note. A lane holds one value for each step, from 0 to 127. Each gesture works on the instruments of its group, and the menu of a track offers only the ones that fit its sound.

```spl alone
lane.add dst="WIND BREATH"
lane.set j=0 s=0 v=100
```

```result
song.tracks[0].patterns[0].lanes[0].vals[0]: was -1, now 100
```

## strings

Table: strings: articulations

| Name | Description |
| --- | --- |
| **HAMMER STRIKE** | Hits the string of a fused string model again each time the value rises from rest. |
| **STRING PLUCK** | Plucks the string of a fused string model each time the value rises from rest. |
| **CONTACT HARDNESS** | Sets how hard the hammer, pick or finger is. A harder one gives a brighter attack. |

## pickup

Table: pickup: articulations

| Name | Description |
| --- | --- |
| **PICKUP POSITION** | Sets where along the string the pickup listens, which changes the balance of the harmonics. |

## arco

Table: arco: articulations

| Name | Description |
| --- | --- |
| **BOW PRESSURE** | Sets how hard the bow presses on the string. |
| **BOW SPEED** | Sets how fast the bow moves. A value of 64 stops it, and the two sides move it in opposite directions. |

## contact

Table: contact: articulations

| Name | Description |
| --- | --- |
| **CONTACT POINT** | Sets where along the string or skin it is touched. |

## damped

Table: damped: articulations

| Name | Description |
| --- | --- |
| **CONTACT DAMPING** | Mutes the string by touch. A higher value fades it faster. |

## free

Table: free: articulations

| Name | Description |
| --- | --- |
| **REED BANK** | Changes the mix of the banks of reeds in a free-reed instrument, such as an accordion. |
| **REED GAP** | Sets the gap between a free reed and its frame. |

## hand

Table: hand: articulations

| Name | Description |
| --- | --- |
| **HAND STRIKE** | Hits a drum again by hand, harder at a higher value. |

## skin

Table: skin: articulations

| Name | Description |
| --- | --- |
| **HEAD PRESSURE** | Presses on the skin of a drum, which changes its pitch and its ring. |
| **HAND ROLL** | Rolls on the skin with repeated strokes. |

## loose

Table: loose: articulations

| Name | Description |
| --- | --- |
| **SHAKE ENERGY** | Shakes an instrument with loose parts, harder at a higher value. |

## both

Table: both: articulations

| Name | Description |
| --- | --- |
| **WIND BREATH** | Sets how hard the player blows. |
| **EMBOUCHURE** | Sets how tight the lips are on the mouthpiece. |
| **WIND TONGUE** | Stops the air with the tongue. A high value cuts it, and a drop starts a new attack. |
| **VIBRATO** | Sets the depth of the vibrato, at about 5 times a second. |

## Wind

Table: Wind: articulations

| Name | Description |
| --- | --- |
| **WIND GROWL** | Adds a growl from the throat to a wind instrument. |

## trombone

Table: trombone: articulations

| Name | Description |
| --- | --- |
| **SLIDE** | Moves the slide of a trombone. A value of 64 is the written pitch, and the ends are half an octave away. |

## Brass

Table: Brass: articulations

| Name | Description |
| --- | --- |
| **FLUTTER** | Adds a flutter of the tongue to a brass instrument. |
| **BRASS MUTE** | Puts a mute in the bell of a brass instrument, further in at a higher value. |

## Piano

Table: Piano: articulations

| Name | Description |
| --- | --- |
| **SUSTAIN PEDAL** | Holds the sustain pedal of a piano. The notes ring on from a value of 64. |
| **SOSTENUTO** | Holds only the notes that are down when the value reaches 64, and leaves later ones free. |
| **SOFT PEDAL** | Presses the soft pedal of a piano, for a softer and darker strike. |

## Related topics

- [Instruments made of parts](../models.md)
- [A sound from four operators](../sound.md)
