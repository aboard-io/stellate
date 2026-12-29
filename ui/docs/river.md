# River
<!-- tutorial -->

RIVER is the song that opens when STELLATE starts for the first time. This tutorial shows how the song is built, and makes a short song of the same shape with four tracks of its own.

## What you make

You make a song of 28 bars called BY THE RIVER. It uses three ideas from RIVER:

- one round of four chords that never changes
- one melody pattern of two bars, and an answer to it
- a chorus that starts before its melody does

The last idea is the main one. In RIVER the chorus starts at bar 29 and the melody comes in at bar 37. For eight bars you hear the chorus without its tune, so the tune arrives as an event.

## Before you start

RIVER has 96 bars at 104 beats per minute, in the key of D with the Dorian scale. It has nine tracks.

Table: The tracks of RIVER

| Track | What it plays | Patterns |
| --- | --- | --- |
| DRUMS | Kick, snare, hats, conga, bongo, shaker and gong | 9 |
| BASS | A riff of two bars, a pulse of eighths, and a held note | 3 |
| KEYS | Chords, held or pushed | 2 |
| PAD | One long chord that follows the round, and the same chord held down under the voice | 2 |
| TEXTURE | Drops of a kalimba with echo, the same held down, and a rising note | 3 |
| LEAD | The melody, its answer, and the melody an octave higher | 3 |
| SINGER | A sung line, a last line, and chords cut by a gate | 3 |
| CHOIR | Two halves of the chorus, and a long vowel | 3 |
| VOICE | A recording: four lines of “To the River”, by Edgar Allan Poe, cut at the breaths. Tape, a dark tape echo and a shimmer hall | None |

To hear the wait in the song itself:

1. Open the song menu at the left of the bar.
2. Choose **Open a default song**.
   RIVER replaces the open song.
3. Click the first **Chorus** in the line of parts over the tracks.
4. Press Space.
   The chorus starts. At bar 37 the melody comes in.

The script of the song is in [the source of RIVER](#spl:songs/river/in). It has the notes as lists, in the form that [The song format](song-format.md) describes.

## 1. The round of chords

A round of four chords, one bar each, plays 24 times in RIVER. The chords are written as degrees of the scale: i, VI, VII and v. In D they are Dm7, B7, C7 and Am7.

The pad has one pattern of four bars, and it only holds D, A, D and F. The track follows the chords: when the chord changes, its notes move by the same number of degrees. One pattern can therefore play through the whole song.

This cell makes the round and a pad that holds one bar. Listen for four different chords out of one written chord.

```spl
use "songs"
song.init
tracks(4)
song.name value="BY THE RIVER"
song.bpm value=104
song.swing value=56
song.key value=2
song.scale value="DORIAN"
sequence(0, [["i", "M7"], ["VI", "7"], ["VII", "7"], ["v", "M7"]])

setup(0, 0, "PAD", 62, [0, 30, 45])
preset.load for="patch" name="Glass pad" track=0
preset.load for="fx" slot=0 name="Eighth ping-pong"
preset.load for="fx" slot=2 name="Big hall"
track.follow track=0 value=1
phrase.put track=0 bar=1 bars=1 text="[d3,a3,d4,f4]@16"
section.bars section=0 bars=4
```

## 2. Drums and a bass that move at different speeds

The verse of RIVER has a pattern of drums that repeats after two bars, and a bass riff that also takes two bars. The round of chords takes four. So the riff meets the first two chords, and then the same riff meets the other two.

The bass does not follow the chords. Its low D stays while the pad changes above it, which holds the song in one place.

This cell adds drums and a riff of two bars. Listen for the low D under the second chord.

```spl
drums(1, "DRUMS", "Acoustic kit, sampled", 66, [0, 0, 12])
beat("VERSE", {
  K: "x.....x...x.....",
  S: "....x.......x...",
  H: "x.x.x.x.x.x.x.xx"
}, 104, 66, 116, 0)

setup(2, 1, "BASS", 72, [0, 0, 0])
preset.load for="patch" name="FM bass" track=2
track.follow track=2 value=0
phrase.put track=2 bar=1 bars=2 text="d2@3 d2@1 d3@2 ~@1 c3@1 d2@4 a2@2 c3@2 | d2@3 d2@1 f3@2 ~@1 d3@1 g2@4 f2@2 g2@2"
```

## 3. The call and the answer

The melody of RIVER is a hook of two bars. An answer of two bars follows it. The hook starts high and falls, and the answer starts low and ends on D, the key note. The lead does not follow the chords, so the ear hears the same notes each time over other chords.

This cell adds a lead with two patterns: the hook and the answer. You hear the hook here. Section 4 uses the answer.

```spl
setup(3, 1, "LEAD", 64, [35, 18, 30])
preset.load for="patch" name="Square lead" track=3
track.follow track=3 value=0
phrase.put track=3 bar=1 bars=2 text="d5@3 c5@1 a4@4 ~@2 g4@2 a4@4 | d5@2 e5@2 f5@6 ~@2 e5@2 d5@2"
pattern.name value="HOOK"
```

```spl
pattern.new
phrase.put track=3 bar=1 bars=2 text="~@4 a4@2 c5@2 d5@6 ~@2 | c5@2 a4@2 g4@4 ~@2 f4@2 d4@4"
pattern.name value="ANSWER"
cell.set section=0 track=3 pattern=1
```

## 4. The form

RIVER has 20 sections, and most of them last four or eight bars. This table joins the ones that belong together.

Table: The form of RIVER

| Bars | Sections | What changes |
| --- | --- | --- |
| 1 to 8 | INTRO | The voice reads, with the pad and the texture held down under it. Drums and choir come in at bar 5, and rise as the voice ends. |
| 9 to 24 | VERSE | Drums and bass. Keys and the singer come in at bar 17. |
| 25 to 28 | BUILD | The bass plays eighths, and a long note rises. |
| 29 to 36 | CHORUS, CHORUS B | The choir sings. The lead is silent. |
| 37 to 44 | CHORUS C, CHORUS D | The lead plays the hook. |
| 45 to 60 | VERSE 2 | Fewer drums. The lead answers from bar 53. |
| 61 to 68 | BREAKDOWN | No drums and no bass at first. The singer's chords are cut by a gate. |
| 69 to 72 | BUILD 2 | The build again. |
| 73 to 88 | PEAK | Everything plays, and the hook is an octave higher. |
| 89 to 96 | OUTRO | Tracks leave, and the singer has a last line. |

A section says which pattern each track plays. The same patterns come back in new groups, and that is how 96 bars come out of 25 patterns.

This cell sets out 28 bars in the same way. The numbers after each length are the patterns of the pad, the drums, the bass and the lead, where -1 is a rest. Play it from the start. The chorus begins at bar 9 and the hook at bar 13.

```spl
part(0, "INTRO", 4, [0, -1, -1, -1])
part(1, "VERSE", 4, [0, 0, 0, -1])
part(2, "CHORUS", 4, [0, 0, 0, -1])
part(3, "CHORUS B", 4, [0, 0, 0, 0])
part(4, "BREAKDOWN", 4, [0, -1, -1, 1])
part(5, "PEAK", 4, [0, 0, 0, 0])
part(6, "PEAK B", 4, [0, 0, 0, 1])
```

## 5. The breakdown makes the peak

At bar 61 RIVER takes away the drums and the bass. After eight bars and a build they return at bar 73, with the hook an octave higher and the choir under it. Nothing in the peak is louder than in the chorus because of its level. It sounds larger because of what was missing before it.

A second way to make the peak larger is a change in register. This cell gives the peak a third lead pattern, one octave higher. Listen to bar 21.

```spl
track.select track=3
pattern.new
phrase.put track=3 bar=1 bars=2 text="d6@3 c6@1 a5@4 ~@2 g5@2 a5@4 | d6@2 e6@2 f6@6 ~@2 e6@2 d6@2"
pattern.name value="HOOK HIGH"
cell.set section=5 track=3 pattern=2
```

## 6. The shape for another band

The library [river-form](ref/lib-river-form.md) holds the 96 bars of RIVER as a form for the composer: who plays in each section, and where the call and the answer come. The composer can use it with the band and the chords of another genre. [Genres](genres.md) describes the composer.

To hear the shape with other parts, change one thing in the cell of section 4 and run it again. For example, give section 2 the lead pattern 0 in place of -1. The hook then starts with the chorus, and there is no wait.

## Where to go next

- [The return](play-return.md) is an exercise on ways to bring a melody back.
- [Chords](chords.md) describes how a track follows the chords.
- [The timeline](timeline.md) describes sections and scenes.
- [The song format](song-format.md) describes the data in the script of RIVER.
