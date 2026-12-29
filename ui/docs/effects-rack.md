# The effects rack

<!-- guide -->

An insert processes the whole sound of a track, a drum pad, a bus or
the master. Each insert hears the one before it.

## Purpose

To compare an effect with the original:

1. Select a track and open **FX**.
   The first card shows the Labs.
2. Under **Add effect**, choose a Lab.
3. Play a phrase and lower **Mix** to hear more of the original.

## Adding an effect

Open **FX**. Under **Add effect**, press a Lab to add it.

To search, press the magnifying glass (**Every effect**) or the plus between effects. Type `phaser` in the search field and choose Phase in Modlab. Try `plate`, `tape echo` or `de-esser` the same way.

## Choosing an effect

Table: Choose a Lab by ear

| To hear | Open | Try |
|---|---|---|
| A softer edge or a broken speaker | [Fuzzlab](fuzzlab.md) | Drive, tape or fuzz |
| A moving peak | [Filterlab](filterlab.md) | Band and Follow |
| More even notes | [Limitlab](limitlab.md) | Compress |
| Less bite on a single note | [Freqlab](freqlab.md) | A narrow bell |
| A rhythm between the notes | [Delaylab](delaylab.md) | A tap and Swap |
| The walls around the sound | [Verblab](verblab.md) | Room or Plate |
| A wider chord | [Modlab](modlab.md) | Side chorus |
| Another voice above the melody | [Pitchlab](pitchlab.md) | Harmony |
| A stuttering last beat | [Beatlab](beatlab.md) | Last sixteenth |
| A new layer on each pass | [Looplab](looplab.md) | Call and reply |

## Preset folders

Open the preset name. Choose Basics for one sound or Layers for a chain. In Motion, hold a note to hear the sound change over time. In Touch, try a quiet phrase and a loud one. In Interplay, listen for one movement changing another. Looplab has Overdubs for building up a recording.

All shows the whole list. Inserts shows matching Library presets when available. Look in Saved for your own sounds. See [Insert effects](ref/ref-inserts.md) for the controls.

## Reading the picture

Drag a point to move it. Select its letter to change only that part.
The four sliders above the parts change the sound as a whole.
Try the same two parts in the opposite order.
A filter before a drive stage changes which notes distort.
After it, the filter takes the edge off the new harmonics.

## Comparing and removing

Use **Mix** to bring back the clean sound. Switch the insert off
to compare at the same listening level. Keep a setting with
**Save as** before removing the insert.

## In SPL

Put Phase on the first track. Move the center of its sweep.

```spl
song.init
insert.add track=0 type="MODLAB"
insert.param track=0 slot=0 setting=9 value=33
insert.param track=0 slot=0 setting=16 value=0
insert.param track=0 slot=0 setting=11 value=55
```

## Related topics

- [Mixing](mixing.md) explains sends and shared buses.
- [Writing an effect](effects.md) builds a circuit in SPL.
- [Insert commands](ref/cmd-insert.md) lists the commands.
