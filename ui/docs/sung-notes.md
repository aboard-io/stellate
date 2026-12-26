# Putting a voice in tune

<!-- guide -->

The program can find the notes in a recording of one voice, and show them on the grid of the note editor. You can then move each note, put it in tune, or change when it starts. The recording itself never changes.

## Purpose

Use this on a voice, a flute, a bass, or anything else that plays one note at a time. Chords do not work, because the program can follow only one pitch.

To fit a whole recording to the tempo, use [the Recording room](recording.md#following-the-tempo-of-the-song). To change the notes of a pattern, use [the note editor](notes.md).

## Finding the notes

To find the notes of a recording:

1. Click a clip on a track of recordings.
   The tab **Clip** opens under the song. On a phone, the clip fills the screen.
2. Press **Find the notes**.
   The program listens to the recording. **Stop** ends this and changes nothing.
3. Look at the notes that appear.

A note is thicker where the voice is louder. The line through it is the pitch that was sung, with its slides and its vibrato. A dashed outline shows where a note was before you moved it.

Choose a note to see how far it is from the nearest key, as in *A3, 23 cents low*. A semitone is 100 cents.

**Waveform** opens the recording itself, where you trim it and set its fades. A note that is not really a note, such as a breath, can go: choose the eraser and press it. Its sound stays, as it was sung.

## Putting notes in tune

To put one note in tune on a phone or a computer:

1. Tap the note.
   Its name and how far it is out of tune appear at the top.
2. Press **Tune this note**. You can also double-click the note.
3. To hear less correction, drag **Tune** back a little from 100%.

The settings change only the chosen notes. Tap a value to type a number,
or choose the setting with Tab and start typing. Return keeps it. Escape cancels it.

Tap an empty place on the grid or press Escape to clear the choice.
Check the count at the top, then press **Tune all notes** to tune the clip.

Table: The settings of a sung note

| Setting | Function |
| --- | --- |
| **Tune** | How near each note is to the right pitch. 0% is as sung. |
| **Vibrato** | How much of the fast wobble stays. 100% is as sung, and 200% is twice as much. |
| **Drift** | How much of the slow wander stays. At 0% the note holds still. |
| **Throat** | Makes the throat larger, below 0, or smaller, above 0. The pitch stays. |

The right notes are those of the key, the scale and [the tuning](tunings.md) of the song.

## Moving notes

- Drag a note up or down. It goes to notes of the key, and you hear each one. Hold Alt to move it freely.
- Drag a note sideways to move it in time. It keeps to the grid in the menu **Snap**.
- Drag the left or the right end of a note to change when it starts or stops.
- Choose the scissors and press a note to cut it in two. Choose the glue to join it to the next one.
- Choose the loudness tool and drag a note up or down to change its level.

On a phone, drag the middle of a short note to move it.
You can take either end from a little outside the note.
Two fingers move the page and make the notes larger or smaller.

While the song is stopped, a tone gives the pitch as you drag.
In the browser, you also hear a little of the edited recording when
you let go if the new sound is ready soon enough.

The menu **More** can put the starts of notes on the grid, write them as
a pattern on a new track, follow another sound or add a harmony.

## Restoring notes

Choose a changed note and press **Restore this note** to put its pitch,
timing, loudness and voice settings back as recorded.
For several notes, press **Restore selection**. Clear the choice first
to **Restore all notes** the clip plays.

Use Undo to take back a cut, join or removal. Each drag or key press
is one step of undo, even when you hold the key down.

The first item of **More**, which begins with **Find notes again**, finds the notes afresh. It replaces edits,
including cuts, joins and removals. If you have made changes, press
**Replace edits** to go ahead or **Cancel** to keep them.

## Keys

Click the grid first.

Table: Keys of the sung notes

| Key | Function |
| --- | --- |
| Page Up, Page Down | Choose the note before or after. |
| Home, End | Choose the first or the last note. |
| Up, Down | Move the chosen notes by a step of the scale, by an octave with Shift, and by 10 cents with Alt. |
| Left, Right | Move the chosen notes in time, and by a beat with Shift. |
| Return | Puts the chosen notes on the nearest right note. |
| Backspace | Takes the chosen notes off the list. |
| Escape | Chooses no note. |

## In SPL

A sung pitch is a key number with a fraction. This cell says how far one note is from its key.

```spl
let pitch = 56.77
let key = round(pitch)
say "Key " + key + ", " + round((pitch - key) * 100) + " cents"
```

[The sung note commands](ref/cmd-sung.md) find the notes, move them and put them in tune.

## Related topics

- [Recording](recording.md): how to record, trim and fit a take to the tempo.
- [The note editor](notes.md): the same grid, for patterns.
- [Tunings](tunings.md): which pitches are the right ones.
- [Sung note commands](ref/cmd-sung.md): every command, with its arguments.
