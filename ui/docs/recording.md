# Recording audio

<!-- guide -->

An audio track plays recorded sound in place of notes. A take is one recording, and a clip is a place on the bars where the track plays a take, or a part of it. The Audio clips page records takes, brings in sound files and edits clips.

## Purpose

Use an audio track for sound that comes from outside the program: a voice, a guitar, or a file. An edit changes the clip and not the take, so you can always return to the whole recording.

To play a short recording from the keys, use [a sample](samples.md). To repeat what you play while you play it, use [the looper](live.md#the-looper).

## The Audio clips page

To open the page:

1. Click **TRACK** in the top bar.
2. Choose **Audio: recordings and sound files**.
   A new audio track appears, and the page opens on it.

A song has 16 tracks at most. To return to the page, click a clip on the timeline, or choose **SONG > Audio clips: record, edit, warp**.

![The Audio clips page: 1 brings in files, 2 records, 3 the three tools, 4 the grid that clips move by, 5 the ruler of bars, 6 a clip, 7 the end of its fade in, 8 the settings of the clip, 9 the settings of its tempo](img/recording-clip.png)

Table: The buttons of the page

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Track** | The tracks | The new track | Chooses the track to edit. |
| **Add files** | Button | None | Puts sound files at the cursor, one after another. |
| **Record** | ON, OFF | OFF | Records one take from the microphone. |
| **Record takes** | ON, OFF | OFF | Records a take each time a loop comes round. |
| **Play** | ON, OFF | OFF | Plays the song. |
| **Move**, **Slip**, **Warp** | One of three | **Move** | Chooses what a drag on a clip does. |
| **Split** | Button | None | Cuts the clip in two at the cursor. |
| **Duplicate** | Button | None | Puts a copy after the clip. |
| **Crossfade** | Button | None | Blends the clip into the next one. |
| **Delete** | Button | None | Removes the clip. The take stays in the browser. |
| **Undo**, **Redo** | Button | None | Removes the last edit, and brings it back. |
| **Snap** | Bar, Beat, 1/16, 1/32, Off | 1/16 | Sets the grid that clips and edges move by. |
| **−**, **+**, **All** | Button | None | Shows more bars, fewer bars or the whole song. |

Drag an empty place to move the view. A click sets the cursor, the line where files and recordings go.

## Bringing in a sound file

To put a file on the track:

1. Click the bar where the sound must start.
2. Click **Add files**.
   The browser asks for one or more files.
3. Choose the files.
   Each file becomes a clip.

You can also drop files on the page. They go to the bar under the pointer. The page reads WAV, AIFF, MP3, M4A, AAC, OGG, FLAC, Opus and WebM files. A clip from a file keeps its own speed until you tell it to [follow the tempo](#following-the-tempo-of-the-song).

## Recording from the microphone

> **Warning:** Use headphones. The song plays while you record, and the microphone can pick up the speakers.

To record a take:

1. Click the bar where the take must start.
2. Click **Record**.
   The first time, the browser asks to use the microphone. One bar plays as a count-in, and then the line under the page shows the time that is recorded.
3. Click **Record** again to stop.
   The take appears as a clip at that bar.

The song must be long enough to hold the take. When the cursor is past its last bar, the page asks you to add a section or to move the cursor.

## Recording several takes and choosing from them

A comp is one part made from the best pieces of several takes. Each take is a lane under the track, and the coloured part of a lane is what you hear.

To record takes:

1. Set a loop on the timeline: double-click a bar or a section.
2. Click **Record takes** on the Audio clips page.
   The loop plays, and each time round is another take. With no loop, the page loops 4 bars from the cursor.
3. Click **Record takes** again to stop.
   A comp appears with one lane for each take. The last complete take plays.

![A comp of three takes: 1 the clips that it plays, 2 the lane of a take, 3 the part of the lane that plays, 4 the name of the comp, 5 the length of the blend between parts, 6 makes ordinary clips of it](img/recording-comp.png)

To choose the parts:

1. Drag across a lane, over the beats that you want from that take.
   That part of the lane becomes coloured, and the clips above change.
2. Click another lane to use it for the whole part under the pointer.
3. Click **Hear it alone** to hear the chosen lane from start to end. Click it again to return.
4. Click **Flatten** when the comp is finished.
   The comp becomes ordinary clips and the lanes disappear. **Undo** brings them back.

Table: The settings of a comp and of a lane

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Name** | 24 characters | Comp, Take 1, Take 2 | Names the comp or the lane. |
| **Crossfade, ms** | 0 to 500 ms | 10 ms | Sets how long one part blends into the next. |
| **Flatten** | Button | None | Makes ordinary clips of the parts. |
| **Delete comp** | Button | None | Removes the comp and its clips. |
| **Colour** | 8 colours | One for each lane | Sets the colour of the lane. |
| **Hear it alone** | ON, OFF | OFF | Plays the whole lane in place of the comp. |
| **Use all of it** | Button | None | Makes the comp from this lane only. |

A pass that ends before a quarter of the loop is not kept.

## Editing a clip

To place and to trim a clip:

1. Drag the clip to another bar with the **Move** tool.
   The clip moves by the value of **Snap**. Hold Alt to move it freely.
2. Drag the left or the right edge of the clip.
   The clip becomes shorter or longer. The take is not cut.
3. Drag a dot at a top corner towards the middle of the clip.
   A line shows the fade.
4. Click **Slip** and drag the clip.
   The clip stays in its place and plays another part of the take.

On [the timeline](timeline.md), a drag moves a clip too.

Table: The settings of the selected clip

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Name** | 40 characters | The name of the file | Names the clip. |
| **Gain, dB** | −60 to 24 dB | 0 dB | Sets the level of the clip. |
| **Transpose, semitones** | −48 to 48 | 0 | Moves the pitch and keeps the speed. |
| **Times** | 1 to 64 | 1 | Plays the clip that many times in a row. |
| **Fade in, ms**, **Fade out, ms** | 0 to 600,000 ms | 0 ms | Sets the length of the fades. |
| **Fade shape** | Smooth, Equal power, Straight | Smooth | Sets the curve of both fades. |
| **Reverse** | ON, OFF | OFF | Plays the clip backwards. |
| **Mute** | ON, OFF | OFF | Silences the clip. |

Two clips that overlap both play. To blend two clips that meet or overlap, select the first and click **Crossfade**.

## Following the tempo of the song

Warping stretches a clip in time and keeps its pitch, so that a recording fits the tempo of the song. A recording made on this page follows the tempo from the start.

To fit a file with a beat to the song:

1. Click the clip.
2. Click **Find tempo**.
   The page listens, writes the tempo and puts the first downbeat on a bar. It says when it is not sure.
3. If the tempo is half or twice the real one, click **Double** or **Half**.
4. Choose a **Mode** for the kind of sound.
5. Choose the grid beside **To** and click **Straighten**, if single notes are early or late.
   Markers appear at the attacks and move them to the grid.

To move one moment by hand, click **Warp**, double-click the clip there and drag the marker. The marker goes to an attack that is close. The Delete key removes a marker that you select.

Table: The settings of the tempo

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Follow the song's tempo** | ON, OFF | ON for a recording, OFF for a file | Stretches the clip to the song. |
| **Its tempo** | 20 to 300 beats per minute | The tempo of the song | Tells the page how fast the take is. |
| **Half**, **Double** | Button | None | Halves or doubles that tempo, and removes the markers. |
| **Mode** | Full mix, Beats, Tones, Texture, As tape | Full mix | Chooses the way of stretching. |
| **Grain, ms** | 10 to 500 ms | 100 ms | Sets the length of the grains of Texture. |
| **Scatter, %** | 0 to 100% | 25% | Sets how unevenly the grains of Texture lie. |
| **Find tempo** | Button | None | Finds the tempo and the first downbeat. |
| **Find attacks** | Button | None | Marks where notes start. |
| **To** | Quarters, Eighths, Sixteenths | Eighths | Sets the grid of **Straighten**. |
| **Strength, %** | 1 to 100% | 100% | Sets how near to the grid the attacks go. |
| **Straighten** | Button | None | Moves the attacks to the grid. |
| **Marker at the cursor** | Button | None | Adds a marker at the cursor. |
| **Clear markers** | Button | None | Removes every marker. |

Table: The modes of warping

| Mode | Use it for |
| --- | --- |
| Full mix | A whole song, or several instruments together. |
| Beats | Drums. The sound is cut at its attacks. |
| Tones | One voice or one instrument that plays single notes. |
| Texture | Noise and long sounds. The sound is made of short grains. |
| As tape | Any sound. The pitch moves with the speed. |

## Keys

Click a clip first. In a comp, choose a lane first.

Table: Keys of the Audio clips page

| Key | Function |
| --- | --- |
| Left, Right | Moves the clip by the value of **Snap**, and by a bar with Shift. With a marker selected, they move the marker. |
| Up, Down | Raises or lowers the level by 1 dB. In a comp, they choose a lane. |
| S, D, X, R, 0 | Splits, duplicates, crossfades, reverses or silences the clip. |
| M | Adds a marker at the cursor. |
| Comma, full stop | Moves the pitch down or up a semitone. |
| [ and ] | Chooses the clip before or after. |
| + and − | Changes how many bars are in view. |
| Return | Uses the chosen lane for the part at the cursor. |
| Space, Home | Plays the song, and moves the cursor to its start. |
| Escape | Closes the page. |

## In SPL

This cell makes track 1 an audio track. A cell has no recordings, so the track is silent.

```spl
song.init
track.select t=0
track.mode v=3
say "Track 1 is " + (song.tracks[0].mode == "AUDIO" or song.tracks[0].mode == 4 ? "an audio track" : "not an audio track")
```

The commands [`clips`](ref/ref-repl.md) and `clip` of the console edit the clips of the active track. These lines list the clips, make the first one softer, put it at bar 5, and find its tempo:

```text
clips list
clip 1 gain -3
clip 1 move 5
clip 1 tempo find
```

## Notes

- The takes are kept in this browser. A song file has the recordings of the song in it, up to 300 MB: see [Songs and files](files.md).
- A take lasts an hour at most, and the browser keeps up to 1 GB of takes.
- A track has up to 256 clips.
- Markers work on a clip that plays forwards, once.

## Related topics

- [Samples](samples.md) plays a recording from the keys.
- [Playing live](live.md) records loops while the song plays.
- [Exporting](exporting.md) saves the song and its tracks as sound files.
- [Mixing](mixing.md) sets the level and the effects of an audio track.
