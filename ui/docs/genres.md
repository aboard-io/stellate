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

## The genre page

The genre page shows one genre as a script and as pictures of that script. A change to a picture is written into the script, and a change to the script redraws the pictures. [House](#/open/genre/house) is one to look at.

Table: Panels of the genre page

| Panel | What it shows |
| --- | --- |
| **DIALS** | How the genre is played. Each dial changes one thing. |
| **GROOVE** | The steps of each drum, for up to four bars. |
| **FEEL** | The tempo and the swing, with how far each can vary. |
| **HARMONY** | The chords of the verse, the chorus and the bridge. |
| **FORM** | The sections of the song and how full each is. |
| **BAND** | The sound, the line and the level of each player. **ADD** calls in another. |

## Making a genre of your own

To make a genre from one that is there:

1. Open the page of a genre that is close to the one you want.
2. Click **NEW FROM THIS**.
   A new genre opens that starts from the first.
3. Type a name in the name field.
4. Change the dials, the groove or the script.
5. Click **PLAY**.
   A song in your genre plays.
6. Click **ANOTHER SONG** to hear a different song in the same genre.

## What a genre file holds

A genre file sets one variable, `genre`. It names the genre that it starts from and says only what differs. The value `none` takes away a part that the first genre had.

```text
let genre = {
  name: "PORCH HOUSE", from: "HOUSE", tempo: [112, 118],
  drums: {clap: [4, 12], tom: none},
  bass: {sound: "Upright bass, sampled"},
  dials: {swells: 30},
}
```

Table: Fields of a genre

| Field | What it sets |
| --- | --- |
| `tempo`, `meter`, `feel` | The speed, the meter and the swing. A range such as `[112, 118]` lets the seed choose. |
| `key`, `scale`, `tuning` | The notes that the genre uses. |
| `harmony` | The chords of each kind of section. |
| `form` | The plan of the song and the sections that every song has. |
| `drums` | The steps of each drum, numbered from 0. The field `then` adds up to three more bars. |
| `bass`, `chords`, `lead` | The sound, the line and the level of each player. |
| `percussion`, `drone`, `rhythm`, `texture`, `counter`, `voice` | More players. The field `plays` says what each one does. |
| `melody`, `bassline`, `comping`, `beat`, `flow` | How the tune, the bass, the chords, the drums and the words are made up. The field `style` names a kind. |
| `dials` | How the genre is played, each from 0 to 100. |

<!-- to write: Composing from an energy curve: the Energy window and its three modes -->

## Notes

- Every genre has four players: drums, a low part, a middle part and a lead. It can add up to six more: `percussion`, `drone`, `rhythm`, `texture`, `counter` and `voice`.
- The seed makes a new tune, and chooses between the sounds, tempos and chords that the genre allows. Some genres allow few.
- A dial that changes a player has no effect in a genre where that player is silent.

## Related topics

- [Band and composer commands](ref/cmd-band.md): the commands that write songs.
- [The genres library](ref/lib-genres.md): the words of a genre file.
- [Generative music](generative.md): music from rules and chance.
