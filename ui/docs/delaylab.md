# Delaylab

<!-- guide -->

Delaylab plays up to sixteen copies of a sound at times you choose. One of them can feed the next round of repeats.

In **FX**, press an empty place, choose **Other effects** and open **Design in SPL** and search for `grain delay` to start with one grain tap. To hear grains alongside ordinary and reversed echoes, open Layers → Glass and dust.

## Purpose

To hear grains between echoes:

1. Choose **Glass and dust** in Layers.
2. Play a phrase.
   Grains move around the clear first repeat.
3. Lower **Mix** to bring back more of the original.

Try **One answer** on a short phrase. The first reply lands three quarters of a beat later. **Duck** keeps the words in front. Raise it to push the repeats further down while the singer is singing.

## Placing the replies

Touch an empty place on the ruler to add a tap. Drag it sideways to change its time and up or down for level. Use the arrow keys for steps and Shift for smaller steps. Escape cancels a drag. A double tap, Delete or **−** removes the tap.

Choose a numbered tap to reach a tap hidden behind another. Set **Pan** to place it between the speakers or **Pitch** to move it up or down by as much as an octave. Choose **Reverse** under **Tap** for short backward slices. The number stays with the tap when it crosses another.

In **Output**, **Mirror** reverses the spacing, **Thin** removes alternate taps and **Fill** adds the missing taps. Snap taps moves the pattern to straight sixteenths, dotted sixteenths, eighth-note triplets or swung eighths. After snapping you can move each tap freely again.

**Time** stretches the whole pattern. At the starting time, **Position** reads in quarter notes. Choose **Crossfade** in **Output** to keep the pitch steady while changing time. **Tape** lets the pitch bend on the way. The longest delay is six seconds. Leave enough tail when exporting a slow pattern.

## Mixing grains with echoes

Open **Layers** and choose **Glass and dust**. The first tap, A, marks the pulse. B and C read short windows of the same recording on opposite sides of the stereo field. D reverses a lower copy of the phrase. Turn B and C off, then bring them back one at a time.

Choose **Grain** on any tap. **Size** sets the window length from 10 to 200 milliseconds. **Density** sets how many windows overlap on average. Turn it below one to hear gaps. At zero **Scatter**, the windows open at regular intervals. Raise it to vary both their timing and where they start in the recording.

All grain taps share these three settings. Each keeps its own position, pitch, pan and level. In **Glass and dust**, wave 2 changes grain size and wave 3 trades level between B and C. Set the depth of wave 3 to zero on both taps to hear the size change on its own.

## Giving a tap its own sound

Choose tap 1, open **Tap 1 color** and select **Tape**. Add a later tap and leave its color **Off**. With **Feedback** at zero, you can hear the first echo soften while the second stays clean.

Try **Filter** for a darker echo, **Bucket** for a grainier edge, **Shuffle** for a rhythmic pulse or **Diffuser** to spread the attack. **Bounce** swaps left and right. Pan the tap to one side first to hear it move.

## Making one tap repeat

Select a tap and press **Feedback tap** in **Feedback**. The arrow on the ruler marks the one that goes round again. The tap sends after its level and before its pan. Turning it off stops the return. **Feedback** reaches 95 percent. **Tone** takes highs off the first reply and each trip.

Raise **Feedback** and try **Tape** followed by **Filter** in **Feedback colors**. Drag the numbered handles to change the order. These four slots process the shared signal on each trip around the loop. Each tap applies its own color only to the sound you hear, keeping it out of the loop.

## Saving a pattern

Open the preset menu and choose **Save as**. **Share .spl** writes a copy you can load with **Open .spl**. Compare holds a second version while you listen. Choose the one you want to keep before closing.

## Choosing what goes in

**Send** changes what enters the effect. A sound already inside can finish. **Mix** sets how much of the result you hear.

* **Always** lets every note through.
* **Loud notes** opens the send above a threshold. Listen to the input or use **Hears** to let another sound open it.
* **On a trigger** opens the send on a hit from the chosen track or drum. To draw a rhythm, choose the pattern, mark the steps and set the length. Each step lasts a sixteenth note.
* **Hold** keeps new notes out and repeats up to two seconds of the sound inside. Choose another mode to let it fade away. With the face in focus, hold H for a moment and release it to return to the previous choice.

## Preset folders

Open the preset name to browse 41 presets. Use the arrows to step through sounds while the same phrase plays.

Table: A starting point in each Delaylab folder

| Folder | Preset | Listen for |
| --- | --- | --- |
| Repair | Echo under the vocal | The input follower lowers the first two taps during loud words. A dark, diffuse reply trails behind. Up to 2.8 LU quieter on chords. |
| Warm | Bass shadow | A dark lower echo follows the bass riff. |
| Move | Turnaround | A backward swell leads the mix into the next downbeat. |
| Break | Reverse bass skid | A backward bass note slides down and to the right. |
| Space | Late octave rain | High, scattered echoes sparkle around the singer. |

## In SPL

This puts the starting answer on the second track.

```spl
song.init
insert.add track=1 type="DELAYLAB"
```

## Related topics

- [The effects rack](effects-rack.md) explains sends and returns.
- [Freqlab](freqlab.md) shapes the sound before it repeats.
