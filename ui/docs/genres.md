# Genres and the composer

<!-- guide -->

A genre is a short script that describes a style of music. It gives the tempo, the meter, the chords, the drum patterns and the players. The composer reads a genre and writes a whole song from it.

## Purpose

Use the composer to get a song to start from. The result is an ordinary song, with notes on tracks that you can change.

To write each part by hand, use [the note editor](notes.md) and [chords](chords.md). To make music from rules of your own, use [Generative music](generative.md).

## In SPL

[`band.newSong`](ref/cmd-band.md#band-newsong) writes a song in a genre. [`band.seed`](ref/cmd-band.md#band-seed) sets the number that every choice starts from. The same genre and the same seed give the same song.

```spl
use "widgets"
let seed_ = slider("seed_", "Seed", 1, 200, 7)
```

This cell writes a song and lists its tracks. Move the slider, and listen for what changes while the style stays the same.

```spl
song.init
band.seed value=seed_.value
band.newSong genre="HOUSE"
say song.name + ", " + song.bpm + " beats a minute, " + len(song.sections) + " sections"
for t in song.tracks
  say t.name
end
```

To write a song from this page:

1. Click the run button of the first cell.
   A slider for the seed appears.
2. Drag the slider to a number.
3. Click the run button of the second cell.
   The composer writes the song, and the list of its tracks appears.

<!-- to write: Finding a genre: LIBRARY, GENRES, the filter field, the inspector, AUDITION GROOVE, MAKE A SONG -->

<!-- to write: Composing step by step: the compose window, its six steps, the cards, ROLL VARIATIONS, KEEP THIS SONG -->

<!-- to write: Building a song from motifs: the motif composer, its six steps, the arcs and the recipes -->

<!-- to write: Making a genre of your own: the genre editor, its fields, YOUR GENRES -->

<!-- to write: Composing from an energy curve: the Energy window and its three modes -->

<!-- to write: What a genre file holds: the words for time, key, form, chords, drums, players and rules -->

<!-- to write: Notes: what the seed changes, and the limits of one band of four players -->

## Related topics

- [Band and composer commands](ref/cmd-band.md): the commands that write songs.
- [The genres library](ref/lib-genres.md): the words of a genre file.
- [Generative music](generative.md): music from rules and chance.
