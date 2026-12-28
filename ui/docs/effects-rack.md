# The effects rack

<!-- guide -->

An insert processes the whole sound of a track, a drum pad, a bus or
the master. Each insert hears the one before it.

## Adding an effect

Open **Devices**, choose a track and press **Add effect**.
Type **phaser** to start with Phase in Modlab. Try **plate**,
**tape echo** or **de-esser** in the same way.

## Choosing an effect

| To hear | Open | Try |
|---|---|---|
| A softer edge or a broken speaker | [Fuzzlab](fuzzlab.md) | Drive, tape or fuzz |
| A moving peak | [Filterlab](filterlab.md) | Band and Follow |
| More even notes | [Limitlab](limitlab.md) | Compress |
| Less bite on a single note | [Freqlab](freqlab.md) | A narrow bell |
| A rhythm between the notes | [Delaylab](delaylab.md) | A tap and Swap |
| The walls around the sound | [Verblab](verblab.md) | Room or Plate |
| A wider chord | [Modlab](modlab.md) | Side chorus |

For pitched copies, try [Pitchlab](pitchlab.md). For a rhythm that cuts the sound
into slices, try [Beatlab](beatlab.md). See [Insert effects](ref/ref-inserts.md)
for the controls of each effect.

## Reading the picture

Drag a point to move it. Select its letter to change just that part.
The four sliders above the parts change the sound as a whole.
Try the same two parts in the opposite order.
A filter before a drive stage changes which notes distort.
After it, the filter takes the edge off the new harmonics.

## Comparing and removing

Use **Mix** to bring back the clean sound. Switch the insert off
to compare at the same listening level. Keep a setting with
**Save as** before removing the insert.

## In SPL

Put Phase on the first track. Move the centre of its sweep.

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
