# Pitch fix

<!-- guide -->

Pitch fix listens to one voice and moves each note to the nearest note of a scale. It can do this so gently that nobody notices, or so hard that the voice sounds like a robot.

## Purpose

Use Pitch fix for one voice or one instrument that plays one note at a time. It cannot tune a chord or a choir. To change single notes of a recording by hand, use [sung notes](sung-notes.md).

## Tuning a voice

To tune a voice:

1. Click the name of the track of the voice, and open the tab **Effects**.
2. Click **Add an effect**, and choose **Pitch fix**.
3. Click the picture on the small box of Pitch fix to open it.
4. Click **Preset**, and choose **Gently in tune**.
5. If the song is not in the key of the voice, choose the **Key** and the **Scale**.
   The lines of the picture are the notes the voice may have.
6. Play the song, and turn **Speed** down until the notes are in tune soon enough.

## Singing through it

To sing through Pitch fix and hear yourself:

1. Open Pitch fix, click **Preset**, and choose **Sing with less delay**.
2. Under **Singing now**, choose where your voice lies.
   You hear the tuned voice, late by the time in the table.

Table: How late the voice is

| Singing now | Lowest note it hears | Late by |
| --- | --- | --- |
| Off | 50 Hz | 55 ms |
| High voice | 160 Hz | 6.4 ms |
| Middle voice | 100 Hz | 10.1 ms |
| Low voice | 70 Hz | 14.4 ms |

If the low notes are left as they were, choose a lower voice. For a recording, choose **Off**, which makes fewer mistakes. The other tracks wait, so the song stays in time.

## Reading the picture

Time goes from left to right, and higher notes are higher. The gray line is what was sung. The colored line is what comes out.

Table: What you can take hold of in the picture

| Handle | Drag | Sets |
| --- | --- | --- |
| The one where a note begins | Left and right | **Speed**, how long it takes to reach the note. |
| The one on a held note | Up and down | **Strength**, how much of the way it goes. |

The word **Test** means that the engine tuned a short test voice with your settings. The word **Settings** means that the lines are drawn from the settings alone.

## Settings

Table: Settings of Pitch fix

| Control | Function |
| --- | --- |
| **Strength** | Sets how much of the way to the note the voice goes. |
| **Key** | Chooses the note that the scale starts on. **Song** uses the key of the song. |
| **Scale** | Chooses the notes the voice may have. |
| **Speed** | Sets how long the voice takes to reach the note. At 0 ms it jumps. |
| **Ease** | Leaves the vibrato of a held note as it was sung. |
| **Singing now** | Makes the voice less late, for singing now. |
| **Follow** | Uses the notes of another track, and not the scale. |
| **Formant** | Makes the voice sound smaller or larger without changing its notes. |

Table: Presets of Pitch fix

| Preset | Use it for |
| --- | --- |
| Gently in tune | A singer who should still sound like one. |
| Hard and robotic | A voice that jumps from note to note. |
| Sing with less delay | Singing through it. |
| Bass | A bass guitar, or a low voice down to 50 Hz. |

## Related topics

- [Sung notes](sung-notes.md)
- [Recording](recording.md)
- [The effects rack](effects-rack.md)
