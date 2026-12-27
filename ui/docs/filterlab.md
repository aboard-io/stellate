# Filterlab

<!-- guide -->

Filterlab is an effect with two filters, A and B. You can move them together or set each one separately.

## Purpose

Use Filterlab to take the rumble out of a recording, soften a bright part or make a chord open up as it gets louder. For a narrow correction at one frequency, use [Surgical EQ](ref/ref-inserts.md#surgical-eq).

## The picture

In **Open sweep**, A cuts the highs above 1.8 kHz and B cuts the lows below 45 Hz. **Response** shows the gain in decibels across the frequencies. At 0 dB the level stays the same. The test leaves out **Even**, **Output**, **Safe clip** and **Mix**. **Live** shows the sound going in, in gray, and the result in colour.

Table: The main settings of Filterlab

| Control | Function |
| --- | --- |
| **Cutoff** | Moves both filters by the same musical interval. |
| **Resonance** | Raises or lowers the emphasis at both edges. |
| **Drive** | Pushes the sound into a soft limit before the filters. |
| **Follow** | Opens the filters on loud notes above zero and closes them on loud notes below zero. |
| **Mix** | Blends the filtered sound with the original. |

## Moving one filter

To soften the top of a chord while keeping the low cut in place:

1. Select the track and open **Devices**.
2. Click **Add effect** and choose **Filterlab**.
3. Click the picture to open **Open sweep**.
4. Drag A to the left.
   The high notes grow softer. B stays in place.
5. Drag A up to bring out the notes at the edge.

With the point selected, the left and right arrow keys move the cutoff. Up and down change resonance. Hold Shift for smaller steps. When two points meet, choose the letter below the picture. The arrows beside the letter change the order of the filters.

## In SPL

This example puts Filterlab on the second track and turns up **Follow**.

```spl
song.init
insert.add track=1 type="FILTERLAB"
insert.param track=1 slot=0 setting=3 value=75
```

## Notes

Choose **Path** to run the filters in series, in parallel or by band. **Even** starts off. When on, it compensates for the drive into the filters. A closed filter can still make the sound quieter.

## Related topics

- [The effects rack](effects-rack.md) explains how to compare sounds.
- [Fuzzlab](fuzzlab.md) adds harmonics to a band.
