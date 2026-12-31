# Beatlab

<!-- guide -->

Beatlab cuts incoming sound into slices. Repeat a slice or write a new rhythm.

## Purpose

To repeat the end of a beat:

1. Choose **Last sixteenth**.
2. Play a phrase.
   The last slice repeats at the end of the second bar.
3. Lower **Mix** to bring back more of the original.

Put **Last sixteenth** on a beat. Listen at the end of the second
bar. The previous sixteenth plays again, at 60% Mix. **Grid** sets
the space between steps. **Length** sets how much to take.
**Fade** smooths the joins. The song supplies the swing.

Hold **Repeat now** with a finger or press Space with the button
in focus. Set Play to **By hand** to trigger from the track's
keys or pads. Let go to hear the track again.

## Cut the beat

The moving line on the tape display marks where new sound enters the recording.
A seam is the boundary between two slices. Choose one beside **Repeat now**.
Drag it on the tape display to change where the next slice starts. Set **Slices** under Output.
With **Slice**, type slice numbers in the order you want to hear
them. Try `1 2 4 3`. The first slice is 1. The tape holds 5.4 seconds.
An empty slice needs a pass to fill it.

**Reverse** and **Pitch** change how the same head reads the tape.
Put a filter before the head to record the filtered sound.
Put it after the head to change the sound as it plays.

## Write a rhythm

Choose a lane. Tap its steps to turn them on or off. Each lane
has its own length. Type values separated by spaces for finer control.
Try `100_ 100 . 60?50 20/ 90`. The underscore (`_`) ties the first two steps.
The dot leaves a gap. The fourth step has an even chance of playing.
The slash glides to the next value. Pitch takes semitones from −24
to 24. Pan runs from −100 on the left to 100 on the right.

For a tail across a gap, put **Echo throw** or **Room throw** before
**Gate**. After the gate, only the open steps feed the tail.
For a gate that opens when a sound gets loud, use [Limitlab](limitlab.md).

## Preset folders

Open the preset name to browse 37 presets. Use the arrows to step through sounds while the same phrase plays.

Table: A starting point in each Beatlab folder

| Folder | Preset | Listen for |
| --- | --- | --- |
| Repair | Tuck the downstroke | A small level dip makes room for the singer on the final beat. |
| Warm | Low piano answer | A soft lower chord shadows the last beat of each bar. |
| Move | Turning sixteenths | The gate opens wider as the pan swings across the room. |
| Break | Drum dropout | A short burst of damage swallows the last few hits. |
| Space | Sides in pieces | Scatter grains along the stereo edges of a bus. The center stays put. |

## Related topics

- [The effects rack](effects-rack.md)
- [Mixing](mixing.md)
