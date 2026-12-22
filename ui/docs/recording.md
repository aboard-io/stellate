# Recording audio

<!-- guide -->

An audio track plays recorded sound in place of notes. A take is one recording, and a clip is a place on the bars where the track plays a take.

## Purpose

Use an audio track for sound that comes from outside the program: a voice, a guitar, or a file. Recording and the editing of clips are in the full machine, which is the page `machine.html` at the address of the Studio.

To play a short recording from the keys, use [a sample](samples.md). To repeat what you play while you play it, use [the looper](live.md).

<!-- to write: The audio page: the clips, the wave, the recorder and the list of takes -->

## Making an audio track

To make a track play audio:

1. Open the full machine at the address `machine.html#audio`.
2. Click the track in the list at the left.
3. Click **AUDIO** at the top right.
   The track becomes an audio track, and the recorder appears.

<!-- to write: Recording from the microphone: in, out, count and stop -->

<!-- to write: Importing a file -->

<!-- to write: Placing and moving a clip: position, loops, lock to the tempo -->

<!-- to write: Editing a clip: trimming, splitting, fades, gain -->

<!-- to write: Changing a take: cut, silence, reverse, normalise, stretch, effects -->

<!-- to write: Notes: limits, and where takes are kept -->

## In SPL

This cell makes track 1 an audio track.

```spl
song.init
track.select t=0
track.mode v=3
say "Track 1 is " + (song.tracks[0].mode == "AUDIO" or song.tracks[0].mode == 4 ? "an AUDIO track" : "not an AUDIO track")
```

A cell has no sample library, so it cannot fetch a recording. On the full machine, this line puts a gong from the library on the track as a clip:

```
audio.sample group="GONG"
```

[The commands for audio](ref/cmd-audio.md) list the rest.

## Related topics

- [Samples and slices](samples.md) plays a recording from the keys.
- [Playing live](live.md) records loops while the song plays.
- [Commands for audio](ref/cmd-audio.md) lists every command for takes and clips.
