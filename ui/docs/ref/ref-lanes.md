# Automation lanes

<!-- reference -->

Lists what a lane of a pattern can move, step by step.

A lane is a row of values drawn under a pattern, one for each step, from 0 to 127. A step without a value holds the one before it. When the pattern repeats, the lane repeats with it.

A lane that writes a control replaces its setting while the lane plays. The table, vowel and FM lanes move the sound about its own setting instead, and 64 leaves it alone. The BEND lane adds its value to the setting, and 0 leaves it alone. The second half of the table has the gestures of the modelled instruments.

```spl alone
lane.add target="CUTOFF"
lane.set lane=0 step=0 value=30
lane.set lane=0 step=8 value=110
```

```result
song.tracks[0].patterns[0].lanes[0].vals[8]: was -1, now 110
```

Table: automation lanes

| Name | Description |
| --- | --- |
| **VELOCITY** | Sets how hard the notes on each step are played, before the mangles of the track. |
| **LEVEL** | Sets the level of the track. |
| **PAN** | Sets the place of the track from left to right. A value of 64 is the middle. |
| **CUTOFF** | Sets the cutoff of the filter. |
| **RESONANCE** | Sets the resonance of the filter. |
| **DRIVE** | Sets the drive into the filter. |
| **ENV** | Sets how far the modulation envelope opens the filter. |
| **DECAY** | Sets the length of the envelopes. A value of 64 leaves them about as written. |
| **AGE** | Sets how old the converters of the track sound, with fewer bits and a lower rate as it rises. |
| **SEND A** | Sets how much of the track goes to effect A. |
| **SEND B** | Sets how much of the track goes to effect B. |
| **SEND C** | Sets how much of the track goes to effect C. |
| **TABLE X** | Moves every operator that reads a wave cube along the X side of the set. |
| **TABLE Y** | Moves every operator that reads a wave cube along the Y side of the set. |
| **TABLE Z** | Moves every operator that reads a wave cube along the Z side of the set. |
| **FM AMOUNT** | Changes how strongly the modulators act on the operators they feed, from none at 0 to double at 127. |
| **BEND** | Bends the shape of the waves of the operators. |
| **VOWEL** | Moves the vowel of a singing voice. |
| **EQ LOW** | Sets the bass of the track equalizer. |
| **EQ MID** | Sets the middle band of the track equalizer. |
| **EQ MID FREQ** | Sets the frequency of the middle band. |
| **EQ HIGH** | Sets the treble of the track equalizer. |
| **HAMMER STRIKE** | Hits the string of a fused string model again each time the value rises from rest. |
| **STRING PLUCK** | Plucks the string of a fused string model each time the value rises from rest. |
| **CONTACT HARDNESS** | Sets how hard the hammer, pick or finger is. A harder one gives a brighter attack. |
| **PICKUP POSITION** | Sets where along the string the pickup listens, which changes the balance of the harmonics. |
| **BOW PRESSURE** | Sets how hard the bow presses on the string. |
| **BOW SPEED** | Sets how fast the bow moves. A value of 64 stops it, and the two sides move it in opposite directions. |
| **CONTACT POINT** | Sets where along the string or skin it is touched. |
| **CONTACT DAMPING** | Mutes the string by touch. A higher value fades it faster. |
| **REED BANK** | Changes the mix of the banks of reeds in a free-reed instrument, such as an accordion. |
| **REED GAP** | Sets the gap between a free reed and its frame. |
| **HAND STRIKE** | Hits a drum again by hand, harder at a higher value. |
| **HEAD PRESSURE** | Presses the other hand on the skin of a drum. |
| **HAND ROLL** | Rolls on the skin with repeated strokes. |
| **SHAKE ENERGY** | Shakes an instrument with loose parts, harder at a higher value. |
| **WIND BREATH** | Sets how hard the player blows. |
| **EMBOUCHURE** | Sets how tight the lips are on the mouthpiece. |
| **WIND TONGUE** | Stops the air with the tongue. A high value cuts it, and a drop starts a new attack. |
| **VIBRATO** | Sets the depth of the vibrato, at about 5 times a second. |
| **WIND GROWL** | Adds a growl from the throat to a wind instrument. |
| **SLIDE** | Moves the slide of a trombone. A value of 64 is the written pitch, and the ends are half an octave away. |
| **FLUTTER** | Adds a flutter of the tongue to a brass instrument. |
| **BRASS MUTE** | Puts a mute in the bell of a brass instrument, further in at a higher value. |
| **SUSTAIN PEDAL** | Holds the sustain pedal of a piano. The notes ring on from a value of 64. |
| **SOSTENUTO** | Holds only the notes that are down when the value reaches 64, and leaves later ones free. |
| **SOFT PEDAL** | Presses the soft pedal of a piano, for a softer and darker strike. |

## Related topics

- [Automation](../automation.md)
- [Rhythm from numbers](../rhythm.md)
