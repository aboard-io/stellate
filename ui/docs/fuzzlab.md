# Fuzzlab

<!-- guide -->

Fuzzlab is an effect that bends a sound in up to four parts. Each part can work on the whole sound or on one band of frequencies.

## Purpose

Use Fuzzlab to bring out a bass on small loudspeakers or to give a drum hit a sharper edge. For a sweep without distortion, use [Filterlab](filterlab.md).

## The path

Choose a letter to set a part. The arrows beside it move the part earlier or later. **Path** puts the parts in a row, runs two paths in parallel or splits the sound into bands. **Curve** shows the result of a test tone. The dots on **Live** show the peaks as you play.

Table: The main settings of Fuzzlab

| Control | Function |
| --- | --- |
| **Drive** | Pushes the sound into a bend. **Drive weight** sets how much a part takes. |
| **Tone** | Changes the balance of low and high notes before the parts. Fuzzlab takes most of the change back out afterwards. |
| **Bite** | Bends one side of the wave more than the other. |
| **Touch** | Changes the drive as you play louder or softer. |
| **Mix** | Blends the result with the original. |

## Keeping the low notes clear

To bring out the upper notes of a bass:

1. Select the bass track and open **FX**.
2. Under **Add effect**, choose **Fuzzlab**.
3. Click the picture to open the effect.
4. Open the preset menu and choose **Keep the bottom**.
   The low band passes through. The upper band goes through **Tube** and **Low**.
5. Click **Path**.
6. Raise **Split** while the drums play.
   More of the bass stays clean.
7. Open the preset menu and choose **Save as** to keep your settings.

## Preset folders

Open the preset name to browse 48 presets. Use the arrows to step through sounds while the same phrase plays.

Table: A starting point in each Fuzzlab folder

| Folder | Preset | Listen for |
| --- | --- | --- |
| Repair | Bass drum point | Bring the initial strike through the soft knee and clamp the body. |
| Warm | Transient glass | A fast envelope catches the bright edge. A slower one shifts weight toward the oxide after the punch. |
| Move | Square switch | Alternate between the folded and unfolded pick on a steady guitar figure. |
| Break | Broken bass cone | A lopsided half wave hits a small speaker. Loud notes shift the bias. |
| Space | Wide tape grain | The side signal develops a grainy edge as the piano dies away. |

## In SPL

This example puts Fuzzlab on the second track of a new song at half Mix.

```spl
song.init
insert.add track=1 type="FUZZLAB"
insert.mix track=1 slot=0 value=50
```

## Notes

**Even** estimates a level correction from the settings. It leaves the rise and fall of the music alone. Check **Output** when you change the sound.

**Return** feeds a quiet, delayed copy back into the sum after the parts. Type a frequency, a note such as `A2`, a period such as `10 ms` or a length such as `1/8` in **Tune**. The period must be between 1 and 1,000 ms. A length uses the tempo at the time you enter it. Set **Return** to zero to stop the repeats.

## Related topics

- [The effects rack](effects-rack.md) explains **Listen** and **On**.
- [Effects](effects.md) describes how to build effects in SPL.
