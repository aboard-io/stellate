# Delaylab

<!-- guide -->

Delaylab plays up to sixteen copies of a sound at times you choose. One of them can feed the next round of repeats.

## Purpose

Try **One answer** on a short phrase. The first reply lands three quarters of a beat later. **Duck** keeps the words in front. Raise it to push the repeats further down while the singer is singing.

## Placing the replies

Touch an empty place on the ruler to add a tap. Drag it sideways to change its time and up or down for level. Use the arrow keys for steps and Shift for smaller steps. Escape cancels a drag. A double tap, Delete or **−** removes the tap.

Choose a letter in **Parts** to reach a tap hidden behind another. Set **Pan** to place it between the speakers or **Pitch** to move it up or down by as much as an octave. Choose **Reverse** under **Tap** for short backward slices. The letter stays with the tap when it crosses another.

In **Path**, **Mirror** reverses the spacing, **Thin** removes alternate taps and **Fill** adds the missing letters. **Snap taps** moves the pattern to straight sixteenths, dotted sixteenths, eighth-note triplets or swung eighths. After snapping you can move each tap freely again.

**Time** stretches the whole pattern. At the starting time, **Position** reads in quarter notes. Choose **Crossfade** in **Path** to keep the pitch steady while changing time. **Tape** lets the pitch bend on the way. The longest delay is six seconds. Leave enough tail when exporting a slow pattern.

## Making one tap repeat

Choose the letter under **Feedback tap**. The arrow on the ruler marks the one that goes round again. The tap sends after its level and before its pan. Turning it off stops the return. **Feedback** reaches 95 percent. **Tone** takes highs off the first reply and each trip.

In **Path**, try **Tape** followed by **Filter**, then use the arrows to swap them. The four colour positions work on the repeats. **Head** also offers the original single delays and special patterns. Choose **Taps** to edit the sixteen letters again.

## Saving a pattern

Open the preset menu and choose **Save as**. **Share .spl** writes a copy you can load with **Open .spl**. Compare holds a second version while you listen. Choose the one you want to keep before closing.

## In SPL

This puts the starting answer on the second track.

```spl
song.init
insert.add track=1 type="DELAYLAB"
```

## Related topics

- [The effects rack](effects-rack.md) explains sends and returns.
- [Freqlab](freqlab.md) shapes the sound before it repeats.
