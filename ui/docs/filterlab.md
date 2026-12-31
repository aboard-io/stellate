# Filterlab

<!-- guide -->

Filterlab is an effect with two filters, A and B. You can move them together or set each one separately.

## Purpose

Use Filterlab to take the rumble out of a recording, soften a bright part or make a chord open up as it gets louder. For a narrow correction at one frequency, use [Freqlab](freqlab.md).

## The picture

In **Open sweep**, A cuts the highs above 1.8 kHz and B cuts the lows below 45 Hz. **Response** shows the gain in decibels across the frequencies. At 0 dB the level stays the same. The test leaves out **Even**, **Output**, **Safe clip** and **Mix**. **Live** shows the sound going in, in gray, and the result in color.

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

1. Select the track and open **FX**.
2. Under **Add effect**, choose **Filterlab**.
3. Click the picture to open **Open sweep**.
4. Drag A to the left.
   The high notes grow softer. B stays in place.
5. Drag A up to bring out the notes at the edge.

Drag a wave onto A. Move sideways for cutoff or up for resonance, then let go. The point and the curve move together, even with the song stopped. The ring marks your setting.

With the point selected, the left and right arrow keys move the cutoff. Up and down change resonance. Hold Shift for smaller steps. When two points meet, choose the letter below the picture. The arrows beside the letter change the order of the filters.

## Preset folders

Open the preset name and choose a folder. Keep the same phrase playing as you compare these sounds.

Table: A starting point in each Filterlab folder

| Folder | Preset | Listen for |
| --- | --- | --- |
| Basics | Open sweep | A softer top and less rumble |
| Layers | Cut through the slope | A narrow dip moving through the slope |
| Motion | Light through glass | Two filters sweeping in opposite directions |
| Touch | Ripple at the rim | More ripple as you hold a note |
| Interplay | Round bass focus | A deeper sweep with a change of tone on accents |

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
