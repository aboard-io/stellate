# The seven products

<!-- guide -->

STELLATE is seven products in one window. Each has a purpose of its own, and you can use one without the others. What you make in one goes into the same song, or passes to another as a script in SPL.

## Purpose

Read this chapter to choose where to begin. Each section says what a product is for, what you make in it, how to open it, and what it gives to the others.

Table: The seven products

| Product | What you do there | What you have at the end |
| --- | --- | --- |
| [Composer](#composer) | Pick a genre and set its dials. | A whole song, with its notes on tracks |
| [Studio](#studio) | Arrange, edit notes, record, mix and export. | A finished song, with or without a picture |
| [Modeler](#modeler) | Build an instrument and play it. | The sound of a track |
| [Rack](#rack) | Join modules with cables. | A sound, and the notes that its sequencers play |
| [Voice](#voice) | Type words and choose who sings them. | A track that sings or speaks |
| [SPL](#spl) | Write music as code. | A script that makes a song, a sound, an effect or a picture |
| [Play](#play) | Pick up a small instrument and make a noise. | A short piece that a song can take in |

You do not have to choose at the start. A song that the Composer wrote opens in the Studio, and each of its tracks can take a sound from the Modeler, the Rack or the Voice.

## How the products work together

A song is the thing that they share. It has tracks, patterns and sounds, and each product writes into it.

SPL is how work passes between them. Everything in a song can be written as a script, and running the script makes the song again. A sound, a rack, a genre and a piece from Play are scripts too, and the shelf **Scripts** in the Library has many of them.

This cell uses four of the products. The Composer writes a song, and three of its tracks take new sounds.

```spl
song.init
band.seed value=7
band.newSong genre="HOUSE"
track.select track=1
op.modular operator=0 name="acid-box"
track.select track=2
preset.load for="patch" name="Kalimba, sampled" track=2
track.select track=3
preset.load for="patch" name="Lead singer, sung" track=3
```

The bass is now a rack, the next track is a sampled kalimba, and the one after it sings. Click **Hear** under the cell to hear them together.

**Use as the song** makes the result your open song, and Undo brings the other one back.

## Composer

The Composer writes a whole song in a style that you choose. There are more than 500 genres, from house to the music of the medieval church. Each one says how its drums, chords, bass and tune are played.

Use it when you want a song to start from, or a part that you can change. You make songs in it, and genres of your own.

To open the Composer:

1. Open the song menu at the left of the bar.
2. Choose **Compose…**.
   The Compose room opens.
3. Choose a genre, or start from an idea of your own.
4. Move the dials, and listen to what they do.
5. Write the song.
   It becomes the open song.

A click on a genre in the Library writes one at once.

It gives the others a song, with its tracks and parts. A genre is a script too, so SPL can write one, and `band.newSong` makes a song from a script.

Read next: [Genres and the composer](genres.md), [Chords](chords.md) and [Generative music](generative.md).

## Studio

The Studio is where a song is put together. It shows time from left to right and a row for each track. In it you arrange sections, edit notes, record, mix, add pictures and export.

Use it for every song that you want to finish. The other products lead here.

The Studio is what you see when STELLATE opens: the song, with the editor of what you choose under it. To come back to it from another place, click the cross of that place, or **Song** in the bar.

It gives the others a song to work on. It takes sounds from the Modeler, the Rack and the Voice, and songs from the Composer and Play. **Export…** in the menu of the song makes files for other programs.

Read next: [The window](studio-window.md), [Arranging a song](timeline.md) and [Mixing](mixing.md).

## Modeler

The Modeler makes the sound of a track. A sound can be a wave, a cube of waves, a recording, or a model that works out how a string, a pipe or a drum moves. NEURON joins up to four models and moves between them.

Use it when a preset is close to what you want, or when you want an instrument that does not exist. You make instruments and kits.

To open the Modeler on a track:

1. Click the name of a track.
2. Open the instrument tab. It shows the instrument name or, on a phone, **Sound**.
   The instrument appears, with its effects and its channel.
3. Click the three dots of the instrument, and choose **Edit sound…**.
   The NEURON room opens with this sound. It shows the voices and what moves them.
4. Click the cross at the top right to go back to the song.

It gives the others an instrument. The sound belongs to the track, so the Composer's notes play it, and the Rack can stand in its place. In a script, the `instrument` libraries build one from parts.

Read next: [The sound of a track](sound.md), [Models of instruments](models.md) and [Cubes](cubes.md).

## Rack

The Rack is a set of modular synthesizers. A module does one job, and cables carry sound and control from one module to the next. There are cabinets in the style of three large systems, and a rack that you fill yourself.

Use it when you want to choose the parts of a sound and their order, or to let sequencers and clocks make the notes.

To open the Rack:

1. Press B to show the browser. On a phone, tap **Browser**.
2. Click **Racks**.
   The racks appear in groups.
3. Under **Modular**, choose *Cabinet 55*.
   The rack opens on the selected track.

It gives the others a sound, on a track that the Studio mixes. The [Eurorack](#rack:eurorack-acid/in) is a case that you fill yourself, and it plays from a track too. In a script, [`op.modular`](ref/cmd-op.md#op-modular) puts a rack on a track, and the [`racks`](ref/lib-racks.md) library builds a new one.

Read next: [Modular racks](racks.md).

## Voice

The Voice sings or speaks the words that you type. It is a model of a mouth and a throat, so it can sing any word at any pitch.

Use it for a lead line with words, a choir, or a speaker. You make a track that takes its notes from a pattern and one syllable for each note.

To open the Voice:

1. Click the name of the track that is to sing.
2. Click the three dots on its head, and choose **Replace instrument…**.
   The Library opens at the sounds.
3. Click **Voice**, and click a singer.
   The notes of the track are now sung. The instrument tab has a box for the words.

It gives the others a singer on a track, which the Studio mixes as any other. The Composer can write the tune that it sings. In a script, the `voice` and `words` commands set the singer and the words.

Read next: [Voices and lyrics](voices.md) and [Singing voices](ref/ref-voices.md).

## SPL

SPL is a language for music. A script can write notes, choose sounds, mix, draw pictures, and make effects that no menu has. The command line takes one line at a time, and a document such as this one holds scripts that you can run.

Use it to do a thing many times, to do it exactly, or to do something that has no button. You make scripts, and libraries of functions for other scripts.

To open SPL:

1. Go to [the Script room](#room:script/in).
   It has a field for a script, and a line for commands under it.
2. Type `bpm 118` in the line for commands, and press Return.
   The tempo of the song changes.
3. Open a script from the shelf **Scripts** in the Library to read and change a longer one.

It joins the others. Each product writes what it made as SPL, and runs what another wrote.

Read next: [SPL, a tour](spl.md), [The command line](repl.md) and [Commands in common use](commands.md).

## Play

Play is a set of small instruments that need no preparation. The Stellate 85 is an 8-bit studio with four tracks. Drone Lab holds long tones that change slowly. Acid Line is a bass machine with a lesson. Others work with tape and loops.

Use it to begin without a plan, or for ten minutes with no song in mind. You make short pieces, and each works apart from your song until you keep it.

To open an instrument from Play:

1. Press B to show the browser. On a phone, tap **Browser**.
2. Open **Racks**.
   Find *Stellate 85* under **Classics**. Find **Drone Lab**, **Machine Builder** and **Handwriting** under **Experimental**.
3. Choose the instrument. If the name appears twice, choose the second row for the studio.
   The first row adds a rack to the track.

For Acid, open **Studios**. Look under **Experiments** · **Beats and lines**. For the Acid Line lesson, open **Learn**, then **Production** and **Make a style**.

In the Stellate 85, **FILE** has **KEEP IN SONG**, which adds its four tracks to your song, and **Open as a new song**. Drone Lab has **Keep in song** too. In a studio such as Acid Line, **Keep as my song** replaces the open song with the one that you made there.

Read next: [Studios and rooms](studios.md).

## Notes

- Every product uses the same library, the same files and the same limits. [The Library](library.md), [Files](files.md) and [Limits](limits.md) describe them.
- A Stellate 85 script creates a piece. Choose **KEEP IN SONG** in **FILE** to add its four tracks to the open song.
- Undo takes back a song that another product put in the place of yours.

## Related topics

- [Setting up](setting-up.md) for what you need to run STELLATE
- [A first song](first-song.md) for a song from start to end in the Studio
- [The grand tour](grand-tour.md) for one piece that uses nearly everything
- [About this manual](about-manual.md) for how its pages are arranged
