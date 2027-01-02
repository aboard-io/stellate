# The effects rack

<!-- guide -->

A grid holds the effects on one track, drum pad, bus or the Main strip. Sound travels to the right. On a phone it travels down.

## Purpose

To compare an effect with the original, open **FX** and press an empty place. Choose a Lab. Press its picture and lower **Mix** to hear more of the original. Press the power button to hear the sound with the Lab switched off.

## Adding an effect

Put a second Lab to the right of the first to hear them in order. Put it below the first to hear both at once. Drag an effect to an empty place, or focus its picture and press Alt with an arrow key. Joins stay connected as long as the effects still touch. Undo restores any that came loose. Press the cross on an effect to remove it, or select the effect and press Delete. Press the name at the foot of an effect to choose another preset. Undo brings back what you removed or replaced.

Choose **Other effects** to find a design in SPL, outside hardware or a hosted plug-in. Looplab and hosted plug-ins need a track. A hosted effect needs a connected host to process sound. Outside hardware stores the send, return and measured delay. The browser passes audio through that place unchanged.

## Joining effects

Press the circle between two effects or the dark square where their corners meet. At a crossing, choose the pair first. Press the names to reverse the direction. Choose a path and adjust its level before closing the panel. A join cannot lead back to its start.

* **Not joined** lets the two effects work separately.
* **All of it** sends the first effect's output to the second.
* **Lows** and **Highs** divide the sound at the frequency you set. Each falls by about 6 dB per octave. At the same frequency and level the two bands add back to the original sound, even alongside Direct.
* **Loud** and **Quiet** divide the sound around a threshold. A note can start on one path and fade into the other.
* **What it removed** subtracts the output from the input after lining them up in time.
* **Listens** sends a cue to the second effect's key input. The first effect can still play through the strip.

Press the dark tab at the lower left of a Lab to choose what comes in. Choose **All of it**, **Lows**, **Highs**, **Loud**, **Quiet** or **Nothing**. Set the level below. Turn on **Direct** to mix in the original sound alongside the effects. It starts off.

For a repeating change, choose **Steps and LFO** under Level or Split. Set **Steps** from 1 to 16 and drag each bar to set one sixteenth note. Zero steps returns control to the slider. Set **Depth** above or below zero to add a wave. Level and Split share one **Rate**.

In Arrange, add a lane for the level or split of a join or for a Lab's Send. The lane names the effects and follows the join when you reverse it or move either effect. A disconnected join leaves its lane silent.

An effect without an incoming audio path hears the strip's input. An effect without an outgoing audio path plays into the strip's output. When two paths meet, their levels add. Lower the level of either join if the result is too loud.

## Two paths to one room

To send a filtered sound and an echo to the same reverb:

1. Put Filterlab in the first place and Verblab to its right.
2. Put Delaylab below Verblab, and press the circle between them.
3. Choose **All of it** while the arrow points from Delaylab to Verblab.
   The room hears the filtered notes and an echo of the original. To echo only the part the filter took out, press the diagonal between Filterlab and Delaylab and choose **What it removed**.

Open **Grids** to try either version. **Save this grid** keeps a copy on this device. Choose another track and open **Grids** to use it there. **Save as .spl** writes a file you can share. **Open a grid** reads the file and replaces the effects on the selected strip.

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

Press the preset name. Choose **Repair** for corrections, **Warm** for softer edges or **Move** for rhythm. Try **Break** for distortion or **Space** for width. On the Room console, browse from the Presets page.

Looplab has its own folders for working with recordings, including **Overdubs** for building a new layer.

All shows the whole list. Inserts shows matching Library presets when available. Look in Saved for your own sounds. See [Insert effects](ref/ref-inserts.md) for the controls.

## Reading the picture

Drag a point to move it. Select its letter to change only that part.
Each part keeps its color and number when you change the order, and the thick line shows the combined sound.
Drop a wave on a handle to see the shape move. Drag the handle or its ring to change the setting.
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
