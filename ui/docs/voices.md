# Voices and lyrics

<!-- guide -->

A voice is a sound that sings or speaks words. It is a model of a mouth and a throat, so it can sing any words at any pitch. The notes come from the pattern of the track, and each note takes one syllable.

## Purpose

Use a voice for a lead line with words, for a choir that holds vowels, or for speech. This chapter covers the voice row in the Studio, the way words meet notes, and the commands for a voice in a script.

[Singing voices](ref/ref-voices.md) lists the singers with their ranges.

## The row of a voice

![The sound row of a voice: 1 the sound, 2 the six engines, 3 the singer, 4 the number of singers, 5 singing or speech, 6 hearing the phrase, 7 spreading the words, 8 the words](img/voices-row.png)

Table: The controls of a voice

| Control | Function |
| --- | --- |
| **SING** | Plays the words of the track as a short phrase. |
| Engines | Chooses the way the voice is made. |
| Singer | Chooses who sings. |
| **1V** | Adds a singer with each click, up to four. The next click goes back to one. |
| **SNG** | Changes between singing and speech. |
| **HEAR** | Plays the words, as **SING** does. |
| **SYNC** | Spreads the words over the notes of the track again. |
| **LAB** | Opens a listening test for the neural voice. It does not change the song. |
| **Type lyrics + Enter...** | Takes the words of the track. |

The filter, the envelopes, the effects and the mix are as on any track: see [The sound of a track](sound.md).

Table: The engines

| Engine | Function |
| --- | --- |
| **VOX-ML** | Makes the voice with a neural network. |
| **SUNG** | Uses values that were measured from recorded singers. |
| **KLATT** | Puts a buzz through a set of filters. |
| **TUBE** | Works out the air in a throat, slice by slice. |
| **FOF** | Makes each vowel from small grains of sound. |
| **CUBE** | Reads the vowels from a [cube](cubes.md). |

## Adding a voice and its words

To make a track that sings:

1. Click **TRACK** in the bar at the top.
2. Click **Neural Voice (VOX-ML)**.
   A track appears with its voice row open.
3. Draw the notes of the melody in the [note editor](notes.md).
4. Click the field **Type lyrics + Enter...**.
5. Type the words.
6. Press Enter.
   Each note takes one syllable. When the words run out, they start again.
7. Click **HEAR** to hear the words.

The program divides long words into syllables. You can also divide a word yourself: end a syllable with a hyphen, and the word goes on in the next note, as in `mor- ning`.

## Changing the singer

To choose another singer:

1. Click the name of the singer in the voice row.
   A menu shows the singers.
2. Click a name.
   The new singer sings one note.
3. Click **1V** to add a singer.
   With two or more, the voices spread from left to right.

A singer has a range. [The list](ref/ref-voices.md) gives the range of each one, so write the melody inside it.

## Words and notes in a script

The next cell makes a sung line. `singer` puts a voice on a track, and its third argument is the number of the singer: 2 is ALTO. `line` makes notes from a step, a pitch and a length. `sing` puts the notes and the words in the pattern together.

```spl
use "songs"
song.init
song.name value="STAY A WHILE"
song.bpm value=84
song.key value=0
preset.load for="fx" slot=2 name="Small hall"
singer(6, "ALTO", 2, 90, 0, [10, 0, 30])
pattern.len value=64
sing(line([[0, 67, 4], [4, 69, 4], [8, 72, 8], [16, 71, 4], [20, 69, 4], [24, 67, 8], [32, 65, 4], [36, 67, 4], [40, 69, 8], [48, 67, 14]], 100), "stay a while and let the eve- ning come")
```

Listen for `eve- ning`, which is one word over two notes.

The next cells change the voice that you have. The menu chooses the singer, and the sliders set the vibrato and the breath.

```spl
use "widgets"
let who = choice("who", "Voice", ["BASS", "TENOR", "ALTO", "SOPRANO", "ROBOT", "WHISPER", "CHILD", "OLD MAN", "OLD WOMAN", "GIANT", "CHIPMUNK", "DIVA", "MONK"], 6)
let wobble = slider("wobble", "Vibrato", 0, 100, 40)
let air = slider("air", "Breath", 0, 100, 15)
```

```spl
track.select t=6
op.select k=0
voice.type value=who.value
voice.vib value=wobble.value
voice.breath value=air.value
```

## Speech

A speaking voice takes its words in the same way. The pitch of each note is the pitch of the talk, so low notes that change little sound the most natural. A gap between phrases leaves time for a breath.

```spl
song.init
song.name value="THE FORECAST"
song.bpm value=100
track.select t=6
track.rename t=6 value="ANNOUNCER"
preset.load for="patch" name="Narrator, spoken" t=6
pattern.len value=64
let words = "good eve- ning this is the ma- chine it is clear and cold to- night"
let at = [0, 2, 4, 8, 10, 12, 14, 16, 24, 26, 28, 32, 34, 38, 40]
let pitch = [47, 46, 43, 45, 44, 43, 46, 41, 46, 45, 47, 45, 46, 43, 40]
let speech = []
for s in at as i
  push(speech, {s: s, n: pitch[i], l: 2, v: 100})
end
note.add notes=speech words=words
```

Listen for the fall of the pitch at the end of each phrase. To change a voice to speech in the Studio, click **SNG**.

## A choir

A choir sound has several singers on every note, and it sings chords. A word can be a single vowel, such as `ooh` or `ah`. The next cell holds four chords, each on another vowel.

```spl
song.init
song.name value="FOUR VOWELS"
song.bpm value=72
setup(3, 0, "CHOIR", 86, [0, 10, 55])
preset.load for="patch" name="Wide choir, sung" t=3
preset.load for="fx" slot=2 name="Long hall"
pattern.len value=64
for x in [[57, 64, 69, 72], [53, 60, 69, 72], [55, 62, 67, 71], [57, 64, 69, 73]] as bar
  for n in x
    note.add notes=[{s: bar * 16, n: n, l: 15, v: 88}] words=["ooh", "ah", "oh", "ah"][bar]
  end
end
```

Listen for the change of vowel at each chord.

Table: The commands of a choir

| Command | Range | Function |
| --- | --- | --- |
| [`voice.singers`](ref/cmd-voice.md#voice-singers) | 1 to 4 | Sets how many singers each note has. |
| [`voice.harmony`](ref/cmd-voice.md#voice-harmony) | | Puts the singers in unison, octaves, fifths or triads. |
| [`voice.scatter`](ref/cmd-voice.md#voice-scatter) | 0 to 100 | Spreads the moments at which they start. |
| [`voice.spread`](ref/cmd-voice.md#voice-spread) | 0 to 100 | Spreads their pitch. |
| [`voice.blend`](ref/cmd-voice.md#voice-blend) | 0 to 100 | Makes the singers more alike. |
| [`voice.stage`](ref/cmd-voice.md#voice-stage) | 0 to 100 | Spreads their places from left to right. |

## A voice with a band

The next cell puts a singer over a kit, a bass and an electric piano, for one verse of four chords.

```spl
song.init
song.name value="PORCH LIGHT"
song.bpm value=78
song.key value=0
sequence(0, [["I", "MAJ"], ["VI", "MIN"], ["IV", "MAJ"], ["V", "MAJ"]])
preset.load for="fx" slot=2 name="Small hall"
drums(0, "DRUMS", "Rhythm box kit", 46, [0, 0, 15])
beat("SOFT", {K: "x.....x.x.......", S: "....x.......x...", H: "x.x.x.x.x.x.x.x."}, 90, 56, 104, 0)
setup(1, 1, "BASS", 66, [0, 0, 0])
preset.load for="patch" name="Sub bass" t=1
phrase.put t=1 bar=1 bars=4 text="c2@6 c2@2 g1@8 | a1@6 a1@2 e2@8 | f1@6 f1@2 c2@8 | g1@6 g1@2 d2@8"
setup(2, 0, "KEYS", 48, [0, 25, 25])
preset.load for="patch" name="FM piano, sampled" t=2
phrase.put t=2 bar=1 bars=4 text="[e3,g3,c4]@16 | [e3,a3,c4]@16 | [f3,a3,c4]@16 | [d3,g3,b3]@16"
singer(6, "SINGER", 3, 88, 0, [12, 0, 30])
pattern.len value=64
sing(line([[0, 67, 3], [4, 67, 3], [8, 72, 6], [16, 71, 3], [20, 69, 3], [24, 64, 6], [32, 69, 3], [36, 69, 3], [40, 72, 3], [44, 74, 3], [48, 74, 12]], 100), "leave the porch light on for me I am al- most home")
```

A voice is heard best when the other tracks leave room for it. See [Mixing](mixing.md) for level and EQ.

## In SPL

A command for a voice works on the VOICE operator of the selected track.

Table: Commands for one voice

| Command | Range | Function |
| --- | --- | --- |
| [`voice.type`](ref/cmd-voice.md#voice-type) | | Chooses the singer. |
| [`voice.engine`](ref/cmd-voice.md#voice-engine) | 0 to 5 | Chooses the engine: 0 KLATT, 1 TUBE, 2 FOF, 3 CUBE, 4 VOX-ML, 5 SUNG. |
| [`voice.style`](ref/cmd-voice.md#voice-style) | | Chooses the way of singing, or speech. |
| [`voice.vib`](ref/cmd-voice.md#voice-vib) | 0 to 100 | Sets the depth of the vibrato. |
| [`voice.breath`](ref/cmd-voice.md#voice-breath) | 0 to 100 | Adds air to the tone. |
| [`voice.vowel`](ref/cmd-voice.md#voice-vowel) | −100 to 100 | Moves every vowel between EE and OO. |
| [`voice.diction`](ref/cmd-voice.md#voice-diction) | 0 to 100 | Sets how clear the consonants are. |

`note.add` takes words too, in its argument `words`, as the cells above show. [The voice commands](ref/cmd-voice.md) lists every command.

## Notes

- The row has the main controls of a voice. The vibrato, the breath, the throat and the settings of a choir have commands. [Run them on the open song](tracks.md#running-a-command-on-the-open-song).
- **MONO** suits a lead line, because each syllable then ends when the next one starts.

## Related topics

- [Singing voices](ref/ref-voices.md): every singer, with its character and range.
- [The voice commands](ref/cmd-voice.md): every command, with its arguments.
- [Notes and the note editor](notes.md): drawing the melody.
- [Cubes](cubes.md): the vowels as places in a cube.
