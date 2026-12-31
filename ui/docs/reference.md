# Finish the mix

<!-- guide -->

Open the **Console** of the [mixer](mixing.md#the-mixer), and choose **Finish** in the box **Main**. The page measures the sound after the Main strip. Its address is `#room:reference/in`.

## Purpose

Check how loud your song sounds and whether its peaks fit. Compare the balance of bass, voices and high sounds with a recording you know.

## Measure loudness

The broadcast target of −23 LUFS comes from EBU R 128. The others are common starting points.

To measure a song without playing it through:

1. Choose a **Target**. The tip explains each number.
2. Choose **Measure**.
   The percentage shows how far the measurement has got. You can play the song, change the target or press **Stop**.
3. Find **Whole song** on the loudness scale.
   The shaded band extends half a decibel either side of the target.
4. Check **True peak** before raising the level.
5. Choose **Bring to target** to adjust Main gain. **Undo** puts it back in one step.

Loudness is measured in LUFS. **Now** covers the last 400 milliseconds. **Last 3 s** shows the range of those readings. **Since Play** covers what has played. A whole song measurement replaces it until you edit the song. Very quiet passages fall below the loudness gate.

**True peak** includes peaks between samples. During playback it covers the last three seconds. After measurement it covers the whole song. Keep peaks below 0 dBTP.

**Bring to target** measures each change before applying it. Changing the target during a gain check stops that check. If the mix cannot reach the target safely, try a lower target or adjust the compressor. **Balance levels** also changes individual tracks.

## Compare a recording

To hear the difference at matched loudness:

1. Drop a mono or stereo recording on the page, choose **Open file** or choose **Use take**.
2. Press **Play**.
   The louder side turns down by the amount shown beside the recording. The marks show the original levels.
3. Press **B** or choose **Reference**.
4. Press **B** again or choose **Hearing Reference** in the top bar to hear **Mine**.
5. In **More**, choose **Loop part**.
6. Enter the start and end in seconds.
7. Choose **Set loop**.
8. Under **More**, choose **Follow song time** to start at the song’s position again.

The reference stays in this browser profile until you choose **More**, then **Remove**, or clear site data. It bypasses the Main strip and never goes into the song or the export. Closing the page or restarting playback returns to **Mine**.

## Read the tone

The thick line shows your song. The thin line shows the recording or its selected loop. The curves are matched by loudness even when you turn off **Match loudness** in **More**. The highest point of the pair is 0 dB. The shading shows where the two differ.

Read from low to high, with equal space for each octave. *More bass* means your mix has more bass than the recording. During playback the song curve averages a few seconds. Stop after measuring to see the whole song.

## Related topics

- [Mixing](mixing.md) describes the Main controls and limiter.
- [Export](exporting.md) writes the finished song to a file.
