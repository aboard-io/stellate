# Recording audio

<!-- guide -->

A track of recordings plays recorded sound in place of notes. A take is one recording, and a clip is a place on the bars where the track plays a take, or a part of it. The Recording room records takes and edits clips.

## Purpose

Use a track of recordings for sound that comes from outside the program: a voice, a guitar, or a file. An edit changes the clip and not the take, so you can always return to the whole recording.

To play a short recording from the keys, use [a sample](samples.md). To repeat what you play while you play it, use [the looper](live.md#the-looper). To write down the notes that you play, use [the keys](midi.md#recording-notes-from-the-keys).

## The Recording room

To open the room on a new track:

1. Click **Add a sound**, under the last track of the song.
   A menu shows the kinds of track.
2. Choose **Recordings**.
   [The Recording room](#room:recording/in) opens on the new track.

To open the room on a track that has recordings, click the name of the track, and press **Record and edit** on its tab **Devices**. A click on a clip opens [its notes](sung-notes.md), and **Waveform** there opens the room. You can also drop a sound file on the song: it makes a track by itself.

The cross at the top right, or the Escape key, returns to the song.

![The Recording room: 1 brings in a file, 2 what a drag does, 3 the grid that clips move by, 4 the clips on the bars, 5 the chosen clip, 6 records, 7 the settings of the clip, 8 the buttons that cut it, 9 the settings of its tempo](img/recording-clip.png)

[Controls](ref/ref-controls.md) lists every control of the room. A click on the bars sets the line where the next recording or file goes. The wheel moves along the bars, and **−**, **+** and **All** show more or fewer of them.

## Bringing in a sound file

Drop a sound file on the song. [Dropping a file on the window](files.md#dropping-a-file-on-the-window) says where it goes.

To put a file at a chosen bar of the track:

1. Click the bar in the Recording room.
2. Click **Add a file**.
   The browser asks for one or more files.
3. Choose the files.
   Each file becomes a clip.

The program reads the kinds of sound file that the browser can play, such as WAV, MP3, M4A and FLAC. A clip from a file keeps its own speed until you tell it to [follow the tempo](#following-the-tempo-of-the-song).

## Recording from the microphone

> **Warning:** Use headphones. The song plays while you record, and the microphone can pick up the speakers.

To record a take:

1. Click the bar where the take must start.
2. Choose the microphone in the menu **Input**.
   The first time, the browser asks to use it. The bar beside the red button shows how loud it is.
3. Choose **One** in the menu **Takes**.
4. Press the red button.
   The song counts one bar, and then the time beside the button runs.
5. Press the button again to stop.
   The take appears as a clip at that bar.

**Count in** sets how many bars the song counts. **Hear yourself** sends the microphone through the audio track. Choose **Off** for silence, **Auto** to listen on an armed track while stopped, or **In** to listen during playback too.

## Recording several takes and choosing from them

You can record the same bars again and again, and then use the best pieces of each take. Each take is a lane under the clip, and the colored part of a lane is what you hear.

To record takes:

1. Click the bar where the takes must start.
2. Choose **Round 2 bars** in the menu **Takes**, or another length.
   Those bars become red.
3. Press the red button.
   The bars go round, and each time round is another take.
4. Press the button again to stop.
   Each take has a lane, and the last complete one plays.

![Three takes of the same two bars: 1 the clips that play, 2 the lane of a take, 3 the part of the lane that plays, 4 makes one clip of the parts, 5 the length of the blend between parts, 6 plays the chosen lane alone](img/recording-comp.png)

To choose the parts:

1. Drag along a lane, over the beats that you want from that take.
   That part of the lane gets its color, and the clip above changes.
2. Click another lane, and press **Hear it alone** to hear it from start to end.
3. Press **Hear it alone** again to return to the parts.
4. Press **Make one clip** when the parts are right.
   The lanes disappear. **Undo** brings them back.

**Use all of it** plays the chosen lane from start to end. **Blend** sets how long one part takes to become the next.

## Editing a clip

To place and to trim a clip:

1. Drag the clip to another bar.
   It moves by the grid that the menu of beats shows. Hold Alt to move it freely.
2. Drag the left or the right end of the clip.
   The clip becomes shorter or longer. The take is not cut.
3. Drag a dot at a top corner towards the middle of the clip.
   A line shows the fade.
4. Choose **Slide**, and drag the clip.
   The clip stays in its place and plays another part of the take.
5. Choose **Move** again.

The box **Clip** sets the level, the pitch and the fades, and plays the clip more than once or backwards. The box **Cut** splits, copies and deletes it. These boxes appear when you choose a clip.

Two clips that overlap both play. To blend two clips that meet or overlap, choose the first and press **Blend**.

The level, the pitch and the fades of every clip are also on the tab **Devices** of the track.

## Following the tempo of the song

Warping stretches a clip in time and keeps its pitch, so that a recording fits the tempo of the song. A recording made in this room follows the tempo from the start.

To fit a file with a beat to the song:

1. Click the clip.
2. Press **Find its tempo**.
   The page listens, sets the tempo and puts the first beat on a bar.
3. Press **More** in the box **Tempo**.
4. Press **Double** or **Half** if the tempo is half or twice the real one.
5. Choose what the clip holds in the menu **Kind of sound**.
6. Press **Straighten** if single notes are early or late.
   Pins appear at the starts of the notes and move them to the grid.

**To every** sets the grid of **Straighten**, and **How far** sets how near to it the notes go. **Clear the pins** takes the pins out again.

To move one moment by hand:

1. Choose **Pin**.
2. Double-click the clip at that moment.
   A red line with a point appears. It goes to the start of a note that is close.
3. Drag the pin to another beat.
   The sound on both sides stretches.

The Delete key removes the pin that you chose last.

Table: The kinds of sound

| Kind | Use it for |
| --- | --- |
| **Any sound** | A whole song, or several instruments together. |
| **Drums** | Drums. The sound is cut at its attacks. |
| **One voice** | One voice or one instrument that plays single notes. |
| **Soft** | Noise and long sounds. The sound is made of short grains. |
| **Like tape** | Any sound. The pitch moves with the speed. |

To move single notes of a voice, or to put them in tune, see [Putting a voice in tune](sung-notes.md).

## Keys

Click a clip first. With takes, click a lane first.

Table: Keys of the Recording room

| Key | Function |
| --- | --- |
| Left, Right | Move the clip by one step of the grid, and by a bar with Shift. With a pin chosen, they move the pin. |
| Up, Down | Raise or lower the level by 1 dB. With takes, they choose a lane. |
| S, D, X, R, 0 | Split, copy, blend, reverse or silence the clip. |
| M | Adds a pin at the line. |
| Comma, full stop | Move the pitch down or up a semitone. |
| [ and ] | Choose the clip before or after. |
| + and − | Show fewer or more bars. |
| Return | Uses the chosen lane for the part at the line. |
| Home, End | Move the line to the start of the song, or to its end. |
| Escape | Closes the room. |

## In SPL

This cell makes track 1 an audio track. A cell has no recordings, so the track is silent.

```spl
song.init
track.select track=0
track.mode mode=3
say "Track 1 is " + (song.tracks[0].mode == "AUDIO" or song.tracks[0].mode == 4 ? "an audio track" : "not an audio track")
```

In [the command line](repl.md), [`clips`](ref/ref-repl.md) and `clip` edit the clips of the active track. These lines list the clips, make the first one softer, put it at bar 5, and find its tempo:

```text
clips list
clip 1 gain -3
clip 1 move 5
clip 1 tempo find
```

## Notes

- The takes are kept in this browser. [A disk](files.md) has the recordings of the song in it, up to 300 MB. A link does not.
- A take lasts an hour at most, and the browser keeps up to 1 GB of takes.
- A track has up to 256 clips.
- Pins work on a clip that plays forwards, once.

## Related topics

- [Samples](samples.md) plays a recording from the keys.
- [Playing live](live.md) records loops while the song plays.
- [Exporting](exporting.md) saves the song and its tracks as sound files.
- [Mixing](mixing.md) sets the level and the effects of a track.
