# Modlab

<!-- guide -->

Move the edges of a chord while its center stands still.
Start with **Side chorus** and try the same chord in mono.
The moving copies disappear and the center stays put.

## Purpose

To widen a chord:

1. Choose **Side chorus**.
2. Play a phrase.
   The moving copies spread to the sides.
3. Lower **Mix** to bring back more of the original.

## Moving a copy

Each dot shows the delay of one channel in milliseconds.
Drag sideways to change the delay. Drag up to increase how far the delay swings.
**Rate** sets the common cycle. **Depth** sets how much travel to use.
At the start it is 30% of 5 ms, or 1.5 ms each way.
**Width** spreads the copies. **Phase** puts the right ear half a turn behind.
Choose **Bucket** for a darker line that squeezes the signal on the way in
and expands it on the way out. Longer delays darken the copies.

To lock **Rate** to the beat, open **Output** and set **Sync**.
Choose **Free** to set the rate in Hz again.

For **Through zero**, take **Mix** and **Blend** to full.
The straight line is the delayed reference.
As a copy crosses it the two cancel. Listen for the hole twice a turn.

## Shaping the motion

Choose **Rising notches**. Count the dips in the left response.
The line shows the part on its own before **Blend** and **Mix**.
Drag a dip across to move the whole set, up for a wider sweep.
Raise **Feedback** until the edges ring.

On **Slow rotor**, the outer point is the horn and the inner one the drum.
Their speeds are multiples of **Rate**. Set both to zero to brake.
The drum takes longer to stop. **Width** separates the left and right channels.
**Phase** turns the pair around the speaker.
For a gentler turn above the bass, try **Turning light**.

Choose **Shift** to move every partial by the same number of Hz.
Negative values move down. **Spread** subtracts Hz on the left
and adds them on the right. **Feedback** shifts each return again.
**Ring** leaves a little of the original
when you raise **Leak**. Check **Pan**, **Orbit** and **Rotor** in mono.
A wide stereo effect can sound quieter in mono.

## Keeping the bass still

Try **High sides**. Set **Band** to **Above** and **Corner** to 300 Hz.
**Side** keeps motion out of the center.
Press **+** for another part. Use the arrows to swap neighbors.
Try **Tremolo** before **Rotor**, then after it.

Each letter marks a part. Its modulation routes stay with it when you reorder the parts. Drag a wave to a slider or picture handle.
The point and its curve follow the wave. The ring marks your setting.
The lab has four waves of its own. Open the matrix for track sources.
Choose **Save as** to keep the sound in **Saved**.

Choose **Parts** to build a chain of up to eight letters.

## Preset folders

Open the preset name to browse 37 presets. Use the arrows to step through sounds while the same phrase plays.

Table: A starting point in each Modlab folder

| Folder | Preset | Listen for |
| --- | --- | --- |
| Repair | Center stays clear | A loud attack pulls chorus off the center while the side signal keeps moving. |
| Warm | Voice soft double | A second voice spreads out behind sustained syllables. |
| Move | Sixteenth shadows | Quick flickering doubles fill the spaces between drum hits. |
| Break | Tilting bell | Bend a keyboard chord into a drifting metallic chime. |
| Space | Guitar opposite wall | A second guitar drifts across from the first. |

## In SPL

Put Side chorus on the second track.

```spl
song.init
insert.add track=1 type="MODLAB"
```

## Related topics

- [The effects rack](effects-rack.md) has examples to play.
- [Delaylab](delaylab.md) places longer repeats on the beat.
