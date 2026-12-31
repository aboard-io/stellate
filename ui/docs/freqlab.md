# Freqlab

<!-- guide -->

Freqlab cuts or lifts parts of a sound. Use up to eight sections in a row. Each section can listen to the sound it gets or to a second track.

## Purpose

Start with **Clear mud** on a crowded guitar. It takes out 3.5 dB around 280 Hz. Raise **Amount** to find the part that hides the notes, then bring it back until the guitar still has some body. For a ringing sweep, try [Filterlab](filterlab.md).

## Editing the curve

Touch an empty place to add a bell. Drag left or right for frequency and up or down for gain. The two smaller handles either side of the selected bell change its width. An arrow key moves the point one step. Hold Shift for fine steps. Escape cancels a drag.

Drop a wave on a bell for a moving boost or cut. Drop it on a side handle to vary the width.

When points overlap, pick a letter in **Parts**. Use **+** to add a section. Use **−**, Delete or a double tap on a point to remove it. The arrows beside a letter change which section hears the sound first.

**Shift** moves the frequencies together. **Amount** scales boosts and cuts. **Width** opens or narrows the bells. **Range** changes how far the detectors move them. The gray spectrum follows the input and rests in silence. The response test plays a short signal through the filters. It leaves out Mix and the final trim.

## Making room for a kick

To let each kick come through the bass:

1. Put Freqlab on the bass and choose **Room for the kick**.
   The preset prepares a dip in the bass.
2. Open **Path** and set **Hears** to the kick.
3. Choose A and set **Detector** to **Hears**. Lower **Threshold** until the bass dips on the beat.
4. Use a negative **Dynamic range** for a dip. Shorten **Release** until the next bass note comes through.

**Local** responds to the band at that point in the row. **Mid** changes what the speakers share and **Side** changes what differs between them. **Predict** follows repeated sounds. **Smooth** softens the steady parts of a note.

## Three bands

Choose **Three handles** or switch on **Isolator** in **Path**. Low, Middle and High take three of the eight places. **Split** sets the lower crossing. The other is three octaves higher. **Listen** plays the difference between the input and output. Splitting the bands shifts the timing of each frequency. You may still hear the note even with equal gains.

## Preset folders

Open the preset name to browse 37 presets. Use the arrows to step through sounds while the same phrase plays.

Table: A starting point in each Freqlab folder

| Folder | Preset | Listen for |
| --- | --- | --- |
| Repair | Bass cabinet notch | Listen for less boom around 100 Hz on bass. |
| Warm | Eight windows | Four pairs of alternating boosts and cuts outline the spectrum. The input controls the motion of the top pair. |
| Move | Moving hollow | Notch at 966 Hz. |
| Break | Two radios | A square wave alternates between two bandwidths. A bell moves slowly inside the passband. Up to 5.2 LU quieter on drums. |
| Space | Split treble | Highs sweep between speakers above a steady backing track. |

## In SPL

This puts a shallow bell on the second track.

```spl
song.init
insert.add track=1 type="FREQLAB"
```

## Related topics

- [The effects rack](effects-rack.md) explains Compare and Listen.
- [Delaylab](delaylab.md) puts repeats on the beat.
