# Voices and lyrics

<!-- guide -->

A voice is a sound that sings or speaks words. It is a model of a mouth and a throat, so it can sing any words at any pitch. The notes come from the pattern of the track, and each note takes one syllable.

## Purpose

Use a voice for a lead line with words, for a choir that holds vowels, or for speech. This chapter covers the box **Voice** of a track, the way words meet notes, and the commands for a voice in a script.

[Singing voices](ref/ref-voices.md) lists the singers with their ranges.

## The box Voice

The tab **Devices** of a track that sings starts with its words. **All settings** shows its box **Voice**, with the level and the tuning, and **More** in the box opens the mouth, the breath and the singers.

![The box of a voice with More open: 1 the mouth, 2 how clear the words are, 3 the number of singers, 4 the singer, 5 the model of the voice, 6 the throat, 7 the vibrato, 8 the style of singing, 9 how close the singers are](img/voices-box.png)

Table: The groups of a voice

| Group | Function |
| --- | --- |
| **Mouth** | Moves every vowel, and sets the length of the throat. |
| **Words** | Sets how loud and how clear the consonants are. |
| **Breath** | Adds air and whispering to the tone. |
| **Singers** | Chooses who sings, how many of them, and in which intervals. |
| **Model** | Chooses the way the voice is made. |
| **Throat** | Sets the effort, the ring, the growl and the creak. |
| **Vibrato** | Sets its speed, its wait and how even it is. |
| **Phrasing** | Chooses the style of singing, or speech, and how notes join. |
| **How together** | Sets how close the singers are in time and in pitch. |

The filter, the envelopes, the effects and the mix are as on any track: see [The sound of a track](sound.md).

Table: The voice models

| Model | Function |
| --- | --- |
| **Singer** | Sings the words as one woman or one man, learned from real voices. An alto or a soprano is the woman, a tenor or a bass the man. A new voice is the woman. |
| **Learned** | Makes the voice with a neural network. |
| **Sung** | Uses values that were measured from recorded singers. |
| **Resonator** | Puts a buzz through a set of filters. |
| **Tube** | Works out the air in a throat, slice by slice. |
| **Formant** | Makes each vowel from small grains of sound. |
| **Cube** | Reads the vowels from a [cube](cubes.md). |

## Adding a voice and its words

The words of a track are on its notes, one syllable to a note. You type them in the box **Lyrics**, or under the notes. Both show the same words.

To make a track that sings:

1. [Add a track](tracks.md#adding-and-removing-a-track).
2. Click **Replace** in the tab **Devices**.
3. Click **Voice** in the list of families.
4. Click a singer.
   You hear a note.
5. Click **Done**.
6. Draw the notes of the melody in [the tab Clip](notes.md).

To give a section its words:

1. Click the tab **Devices** of the track. The box **Lyrics** lists every section of the song, in order.
2. Click a section.
3. Type the words.
   They go on the notes as you type, from the first note of that section.
4. Press Return to go to the next section that has notes.
5. Click **Play** in the bar.
   Each note takes one syllable.

The program divides long words into syllables. To divide a word yourself, type a hyphen in it, as in `mor-ning`.

When there are fewer syllables than notes, the box says how many notes are over. **Hold** goes on with the last vowel, and **Silent** leaves those notes out. When there are more, the words with no note are kept, and the box shows them. Add notes, and click **Put them on the new notes**.

Two sections that play the same notes sing the same words, and the box says so. **Give it words of its own** makes a copy of the notes for one section, so that its words can differ.

To put in a whole lyric at once, click **Whole lyric**. Leave an empty line between verses, and click **Apply**. Each verse goes to the next section that has notes. A section that repeats needs its words once.

### Typing under the notes

The tab **Clip** of a track that sings has a line **Words** under the notes.

To type words under the notes:

1. Click the line under a note.
2. Type a syllable.
3. Press the space bar to go on to the next note, or type a hyphen to go on with the same word.
   The next note is marked, and its word can be typed.
4. Press Return to finish.

The arrow keys and Tab also go from note to note. A word stays with its note: when you move, add or delete a note, the other words stay where they are.

## More than one voice

The box **More than one voice** chooses what a voice does with a chord, or adds a second voice.

Table: More than one voice

| Choice | Function |
| --- | --- |
| **Together** | Every note of a chord sings the same syllable, with a singer for each. |
| **Double** | Two singers sing the line, on the same note or an octave apart, a little apart in time. |
| **Echo** | A second track sings the same words some beats later. Choose how many. |
| **Top note only** | The highest note is sung. The notes under it stay, and are silent. |
| **Hum** | The highest note has the words. The notes under it hum on a second track, on ooh or ah. |

The second track of an echo or a hum follows the first: change the notes or the words there, and it changes too.

For different words at the same time, use two tracks. **Make a second track** adds one with the same singer and no notes.

## Changing the singer

To choose another singer:

1. Click the tab **Devices** of the track, and press **All settings**.
2. Click **More** in the box **Voice**.
3. Choose a name beside **Singer**.
4. Raise **Singers** to 2, 3 or 4 for more voices on each note.
   The voices spread from left to right.
5. Choose **Octaves**, **Fifths** or **Triad** beside **They sing** to give them notes of their own.

A singer has a range. [The list](ref/ref-voices.md) gives the range of each one, so write the melody inside it.

## Words and notes in a script

The next cell makes a sung line. `singer` puts a voice on a track, and its third argument is the number of the singer: 2 is ALTO. `line` makes notes from a step, a pitch and a length. `sing` puts the notes and the words in the pattern together.

```spl
use "songs"
song.init
song.name value="STAY A WHILE"
song.bpm value=84
song.key value=0
usual()
preset.load for="fx" slot=2 name="Small hall"
singer(6, "ALTO", 2, 90, 0, [10, 0, 30])
pattern.length value=64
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
track.select track=6
op.select operator=0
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
track.select track=6
track.rename track=6 value="ANNOUNCER"
preset.load for="patch" name="Speech synth, spoken" track=6
pattern.length value=64
let words = "good eve- ning this is the ma- chine it is clear and cold to- night"
let at = [0, 2, 4, 8, 10, 12, 14, 16, 24, 26, 28, 32, 34, 38, 40]
let pitch = [47, 46, 43, 45, 44, 43, 46, 41, 46, 45, 47, 45, 46, 43, 40]
let speech = []
for s in at as i
  push(speech, {s: s, n: pitch[i], l: 2, v: 100})
end
note.add notes=speech words=words
```

Listen for the fall of the pitch at the end of each phrase. To change a voice of the open song to speech, choose **Spoken** beside **Style** in the box **Voice**.

## A choir

A choir sound has several singers on every note, and it sings chords. A word can be a single vowel, such as `ooh` or `ah`. The next cell holds four chords, each on another vowel.

```spl
song.init
song.name value="FOUR VOWELS"
song.bpm value=72
setup(3, 0, "CHOIR", 86, [0, 10, 55])
preset.load for="patch" name="Wide choir, sung" track=3
preset.load for="fx" slot=2 name="Long hall"
pattern.length value=64
for x in [[57, 64, 69, 72], [53, 60, 69, 72], [55, 62, 67, 71], [57, 64, 69, 73]] as bar
  for n in x
    note.add notes=[[bar * 16, n, 15, 88]] words=["ooh", "ah", "oh", "ah"][bar]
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
usual()
preset.load for="fx" slot=2 name="Small hall"
drums(0, "DRUMS", "Rhythm box kit", 46, [0, 0, 15])
beat("SOFT", {K: "x.....x.x.......", S: "....x.......x...", H: "x.x.x.x.x.x.x.x."}, 90, 56, 104, 0)
setup(1, 1, "BASS", 66, [0, 0, 0])
preset.load for="patch" name="Sub bass" track=1
phrase.put track=1 bar=1 bars=4 text="c2@6 c2@2 g1@8 | a1@6 a1@2 e2@8 | f1@6 f1@2 c2@8 | g1@6 g1@2 d2@8"
setup(2, 0, "KEYS", 48, [0, 25, 25])
preset.load for="patch" name="FM piano, sampled" track=2
phrase.put track=2 bar=1 bars=4 text="[e3,g3,c4]@16 | [e3,a3,c4]@16 | [f3,a3,c4]@16 | [d3,g3,b3]@16"
singer(6, "SINGER", 3, 88, 0, [12, 0, 30])
pattern.length value=64
sing(line([[0, 67, 3], [4, 67, 3], [8, 72, 6], [16, 71, 3], [20, 69, 3], [24, 64, 6], [32, 69, 3], [36, 69, 3], [40, 72, 3], [44, 74, 3], [48, 74, 12]], 100), "leave the porch light on for me I am al- most home")
```

A voice is heard best when the other tracks leave room for it. [`mix.voiceRoom`](ref/cmd-mix.md#mix-voiceroom) lowers the chords a little where words are told apart, only while the voice sings. See [Mixing](mixing.md) for level and EQ.

## In SPL

A command for a voice works on the VOICE operator of the selected track.

Table: Commands for one voice

| Command | Range | Function |
| --- | --- | --- |
| [`voice.type`](ref/cmd-voice.md#voice-type) | | Chooses the singer. |
| [`voice.engine`](ref/cmd-voice.md#voice-engine) | 0 to 6 | Chooses the engine: 0 KLATT, 1 TUBE, 2 FOF, 3 CUBE, 4 VOX-ML, 5 SUNG, 6 SINGER. |
| [`voice.style`](ref/cmd-voice.md#voice-style) | | Chooses the way of singing, or speech. |
| [`voice.phrasing`](ref/cmd-voice.md#voice-phrasing) | 0 to 100 | Sets how much SINGER phrases as a person does. At 0 she keeps to the notes. |
| [`voice.vib`](ref/cmd-voice.md#voice-vib) | 0 to 100 | Sets the depth of the vibrato. |
| [`voice.breath`](ref/cmd-voice.md#voice-breath) | 0 to 100 | Adds air to the tone. |
| [`voice.vowel`](ref/cmd-voice.md#voice-vowel) | −100 to 100 | Moves every vowel between EE and OO. |
| [`voice.diction`](ref/cmd-voice.md#voice-diction) | 0 to 100 | Sets how clear the consonants are. |

`note.add` takes words too, in its argument `words`, as the cells above show. [The voice commands](ref/cmd-voice.md) lists every command.

## Notes

- Every control of the box **Voice** has a command too. [Run a command on the open song](tracks.md#running-a-command-on-the-open-song).
- One voice at a time suits a lead line, because each syllable then ends when the next one starts. `track.mode mode=1` sets it.

## Related topics

- [Singing voices](ref/ref-voices.md): every singer, with its character and range.
- [The voice commands](ref/cmd-voice.md): every command, with its arguments.
- [Notes and the note editor](notes.md): drawing the melody.
- [Cubes](cubes.md): the vowels as places in a cube.
