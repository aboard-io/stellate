# Model a recording

<!-- guide -->

Choose a track, open the instrument tab (**Sound** on a phone), press **All settings**, and choose **Model a recording** (or open it from **Studios** under **Experiments** · **Build sounds**). The page changes a modeled instrument until it sounds like the one you recorded. Its address is `#room:model/in`.

## Purpose

A model plays any note at any strength, and its settings stay yours to change. Start from a few recorded notes of an instrument you own.

Winds, brass, bowed strings, plucked strings, bars, bells and pianos can be modeled. Drums, voices and chords cannot be modeled from a recording yet. Put those on a track as a recording.

## Give it some notes

To record an instrument or open a file:

1. Drop a sound file on the page, or choose **Choose a file**. To use the microphone, choose **Record**.
2. Play three to ten single notes from low to high, with a short gap after each.
   Let each note ring for a second or more.
3. Choose **Stop** when you have recorded enough.
   The page cuts the recording into notes and finds the pitch of each.
4. Look at **Notes**.
   Each note says **Used**, **Held back**, **Left out** or **Not usable**.

From three notes up, about one note in five is held back. The search never hears those notes. They show how the model does on a note it was not made from. At most 12 notes are used, spread over the range.

To correct a note:

1. Choose the note under **Notes**.
   It plays once. A note that cannot be used says why.
2. Set its **Pitch**. A bell or a bar can be read an octave too high.
3. Change **From** and **To** to trim it, in seconds.
4. Choose **Leave it out** to do without it.

## Choose where to begin

The page tries the library’s modeled instruments on your notes and shows four that are near. The picture shows the instrument and where it is played.

To begin from another one:

1. Choose a picture under **Which is nearest to yours?**
2. Choose **All instruments** if yours is not there.
   The words at the top say how far the library’s instrument is from your recording.

## Make the model

To make the model:

1. Choose **Make the model**.
   The curves come closer as it works. It takes a few seconds on a fast computer, and longer on a phone.
2. Choose **Play notes** to hear the best sound so far.
3. Press **B** to switch between **Recording** and **Model**.
   Both play at the same loudness.
4. Choose **Stop** if it is close enough.
   The best sound so far stays.
5. Read the result at the top of the page.

The song can play while it works. The keys are **B** to switch and **N** to play or stop the notes. The search waits while the page is hidden, and leaving the page ends it.

## Read the result

The result is a difference in decibels, averaged over the harmonics, the start, the noise and the length of the notes held back. Under 3 dB is very close. Under 5.5 dB is close. Over 9 dB is another sound.

- **Harmonics** shows how strong each harmonic of the chosen note is. Gray bars are the recording and the line is the model. For bars and bells it shows the tone from low to high.
- **Loudness over time** shows how the note begins and dies away.

If the search cannot beat the library’s instrument on the notes held back, the library’s setting stays and the page says so. Try another instrument, add notes, or keep the library’s. A room with a long echo makes every model worse.

## Keep it

To keep the model:

1. Choose **Keep**.
2. Type a name and choose **Save**.
   The sound is on the track and in the library under your own presets. A track of drums or recordings stays as it is, and the sound gets a new track.

**Undo** takes it off the track in one step. The preset stays in the library. It is an ordinary sound: change its settings, export it with the song, or read it as SPL. It says which notes it was made from.

The recording stays on the page until you reload it or choose another. It never goes into the song, the preset or anything you send.

## Related topics

- [Models](models.md) describes the instruments and their settings.
- [Recording](recording.md) puts a recording itself on a track.
- [The library](library.md) holds the presets you keep.
