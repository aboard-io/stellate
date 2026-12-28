# Modlab

<!-- guide -->

Move the edges of a chord while its centre stands still.
Start with **Side chorus** and try the same chord in mono.
The moving copies disappear and the centre stays put.

## Moving a copy

The dots show the two ears on a line in milliseconds.
Drag across for delay and up for travel.
**Rate** sets the common cycle. **Depth** sets how much travel to use.
At the start it is 30% of 5 ms, or 1.5 ms each way.
**Width** spreads the copies. **Phase** puts the right ear half a turn behind.
Choose **Bucket** for a darker line that squeezes the signal on the way in
and expands it on the way out.

For **Through zero**, take **Mix** and **Blend** to full.
The straight line is the delayed reference.
As a copy crosses it the two cancel. Listen for the hole twice a turn.

## Shaping the motion

Choose **Rising notches**. Count the dips in each row.
Drag a dip across to move the whole set, up for a wider sweep.
Raise **Feedback** until the edges ring.

On **Slow rotor**, the outer point is the horn and the inner one the drum.
Their speeds are multiples of **Rate**. Set both to zero to brake.
The drum takes longer to stop.

Choose **Shift** to move every partial by the same number of Hz.
Negative values move down. **Ring** leaves a little of the original
when you raise **Leak**. Check **Pan**, **Orbit** and **Rotor** in mono.
A wide turn can cost level when you add the ears together.

## Keeping the bass still

Try **High sides**. Set **Band** to **Above** and **Corner** to 300 Hz.
**Side** keeps motion out of the centre.
Press **+** for another part. Use the arrows to swap neighbours.
Try **Tremolo** before **Rotor**, then after it.

Each letter keeps its wires. Drag a wave to a slider or picture handle.
The lab has four waves of its own. Open the matrix for track sources.
Choose **Save as** to keep the sound in **Mine**.

Converted sounds keep their original settings under **Path**.
Choose **Parts** there to build a new chain of up to eight letters.

## In SPL

Put Side chorus on the second track.

```spl
song.init
insert.add track=1 type="MODLAB"
```

## Related topics

- [The effects rack](effects-rack.md) has examples to play.
- [Delaylab](delaylab.md) places longer repeats on the beat.
