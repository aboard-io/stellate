# Pump

<!-- guide -->

Pump turns a sound down and lets it come back, on every beat or whenever another track hits. It makes room for a kick, or makes a held chord breathe with the song.

## Purpose

Use Pump when two sounds want the same place at the same moment. A bass that dips when the kick hits leaves the kick clear, and neither has to be quieter for the rest of the bar. Use it also for the movement itself, as dance music does with chords and pads.

A [compressor that another track ducks](mixing.md) does a similar job, but the loudness of the other track decides how far it goes down. With Pump, you draw the dip, and every dip is the same.

## Making room for another sound

To make a sound dip for the kick:

1. Click the name of the track that has to dip, such as the bass.
2. Open the tab **Devices**.
3. Click **Add effect**, and choose **Make room for…**.
   A menu shows the other tracks.
4. Choose the track of the drums.
   Pump appears in the chain and listens to that track.
5. Play the song.
   The bass goes down each time the kick hits.

This is one step of **Undo**. When the menu says **its kick**, Pump listens to that pad alone. Choose the whole kit under **Hears** to let other drums set it off too.

## Drawing the dip

Click the picture on the small box of Pump to open it. The picture shows one dip. The beat, or the hit, is the dashed line. The top line is the sound as it came in, and the bottom is silence.

Table: What you can take hold of in the picture

| Handle | Drag | Sets |
| --- | --- | --- |
| The lowest one | Up and down | **Depth**, how far the sound goes down. |
| The one at the end | Left and right | **Length**, when the sound is back. |
| The one on the curve | Up and down | **Bend**, whether it comes back early or late. |

The word at the side says what the picture is. **Live** is the sound of the track as it plays. **Test** is a test sound, played through the effect. **Settings** is drawn from the settings alone.

## Settings

Table: Settings of Pump

| Control | Function |
| --- | --- |
| **Depth** | Sets how far the sound dips. At 100% it goes silent. |
| **Length** | Sets how much of the note the dip lasts, until the sound is back. |
| **Every** | Chooses the note that one dip belongs to. When it dips on hits, this is the longest a dip can be. |
| **Dips on** | Follows the beat, or waits for the track it hears to hit. |
| **Only the lows** | Dips the bass of the sound and leaves the rest where it is. |
| **Hears** | Chooses the track that sets it off. It does nothing on **The beat**. |
| **Bend** | Below 0 the sound comes back early and settles. Above 0 it stays down and then rushes back. |
| **Hold** | Sets how much of the length the sound stays all the way down. |
| **Ahead** | Sets how long before the beat the dip begins. The lowest point is on the beat. |
| **Pattern** | Gives a dip to every note, to the off beats, or to three notes of four. |
| **Threshold** | Sets how loud a hit has to be. Engineers call this the threshold. |
| **Kick filter** | Leaves out the high part of what it hears. |
| **Lows below** | Sets where the bass ends, for **Only the lows**. |

**Listen** plays only what the dip takes away. It follows **Mix** and stops when you close Pump. It leaves the song and Undo alone.

In the web app, choose **Compare A/B** under **Preset**. B starts with the sound of A. Change either version, including Mix and Hears. Wait for **Loudness matched**, then switch between A and B to hear the same passage. The quieter version sets the listening level. Keep one version to write it into the song in one step, without the listening adjustment. Closing the face discards both drafts.

Table: Presets of Pump

| Preset | Use it for |
| --- | --- |
| Four on the floor | A dip on every beat of dance music. |
| Make room for the kick | A bass or a chord under a drum track. |
| Only the bass moves | A full sound whose high part must not pump. |
| Slow breath | A pad that swells once a bar. |
| Gallop | A quick pattern with one note left out. |
| Push the off beat | A dip between the beats. |
| Clear the hit | A short dip that is hard to hear as an effect. |

## Moving a setting

To let something else move a setting of Pump:

1. Open Pump, and click the name under the setting, such as **Depth**.
2. Under **Move this**, choose what moves it, such as **LFO 1**.
   A box asks how far it reaches.
3. Drag **How far**.
   A gray band in the picture shows where the setting can go.

The name of what moves the setting appears under it. Click that name to change how far it reaches, or to take it off. This works for effects on a track that plays notes, and not yet on a group, on one drum or on recorded sound.

## In time

On **The beat**, Pump counts from the place of the song. It follows a change of tempo, starts right wherever you start to play, and sounds the same when you export. A dotted note does not fit a bar. Round a loop it goes on evenly, so it does not begin again with the loop.

Because Pump begins before the beat, the sound has to wait as long as **Ahead** says. The other tracks wait with it, so everything stays in time.

## In SPL

```spl
song.init
insert.makeRoom track=1 key=0
insert.param track=1 slot=0 setting=0 value=80
```

The first line makes a song. The second puts Pump on the second track and lets it hear the first. The third makes the dip deeper. The effect is written in SPL itself, so you can [open it](#spl:effects/pump/in) and change it.

## Related topics

- [The effects rack](effects-rack.md)
- [Mixing](mixing.md)
- [Writing effects](effects.md)
