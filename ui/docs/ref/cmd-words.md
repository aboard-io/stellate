# Lyric commands

<!-- reference -->

Words are syllables on the notes of a pattern, and a VOICE operator sings them. These commands write the words, open the editors for them, and set how a word is pronounced.

The commands act on the current pattern of the selected track, which must not be in DRUMS. Each note holds one syllable. A syllable with a hyphen at its end belongs to the same word as the next one. The word hello is `"hel-"` and `"lo"`. `"-"` carries the vowel of the note before on to a new pitch, and `"_"` is a breath.

Notes are counted from 0 in the pattern's list of notes.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`words.edit`](#words-edit) | Opens a field above one note for its word. |
| [`words.flow`](#words-flow) | Writes a whole lyric, a verse a section. |
| [`words.open`](#words-open) | Opens a field for the words of the whole pattern, or of the selected notes. |
| [`words.pron`](#words-pron) | Sets how a word is pronounced everywhere in the song. |
| [`words.section`](#words-section) | Writes the words of one section, one syllable for each note, from its first note on. |
| [`words.set`](#words-set) | Writes syllables onto notes, one for each note. |
| [`words.shift`](#words-shift) | Sing it over the next note too. The words after it move on a note. |
| [`words.track`](#words-track) | Makes a second track with the same singer, for other words at the same time. |
| [`words.tune`](#words-tune) | Words for a section without notes, and a plain tune in the key to sing them on. Again gives another tune. |
| [`words.unpron`](#words-unpron) | Removes a pronunciation that `words.pron` set. |
| [`words.voices`](#words-voices) | Chooses what a singing track makes of more than one note at a time, or gives it a second voice. |

## words.edit

```text
words.edit i=WHOLE
```

Opens a field above one note for its word. A space or a hyphen moves on to the next note.

Table: Arguments of words.edit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The note, counted from 0 in the pattern's list of notes. |

Needs: notes in the pattern.

```spl alone
track.select t=6
note.add notes=[{s: 0, n: 60, l: 4, v: 100}, {s: 4, n: 62, l: 4, v: 100}]
words.edit i=0
```

The song does not change.

See also: [`words.open`](cmd-words.md#words-open), [`words.set`](cmd-words.md#words-set).

## words.flow

```text
words.flow [syl=LIST] text=TEXT
```

Writes a whole lyric, a verse a section. Each verse starts at the first note of its section. An empty line goes between verses, or else each line is a verse. A line in square brackets is a heading, and is not sung.

Table: Arguments of words.flow

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `syl` | list | No |  |  | The syllables of each verse, a list of lists of maps with the word `w`, in place of the ones made from the text. |
| `text` | string | Yes |  |  | The words. A hyphen at the end of a syllable joins it to the next. No text takes all the words away. |

Needs: a track that is not DRUMS, with notes that the song plays. Changes: the syllables of the notes, and `wordsLeft` of the last pattern when there are more verses than sections. Sections after the last verse keep their words.

Errors: `words.flow REFUSED` on a drum track, and on a track without notes.

```spl alone
track.select t=6
note.add notes=[{s: 0, n: 60, l: 2}, {s: 4, n: 62, l: 2}, {s: 8, n: 64, l: 2}]
words.flow text="oh ri- ver"
say song.tracks[6].patterns[0].notes[0].w
```

```result
oh
```

See also: [`words.section`](cmd-words.md#words-section), [`words.set`](cmd-words.md#words-set).

## words.open

```text
words.open
```

Opens a field for the words of the whole pattern, or of the selected notes. You type the text, and it is divided over the notes.

Needs: notes in the pattern.

```spl alone
track.select t=6
note.add notes=[{s: 0, n: 60, l: 4, v: 100}, {s: 4, n: 62, l: 4, v: 100}]
words.open
```

The song does not change.

See also: [`words.set`](cmd-words.md#words-set), [`words.edit`](cmd-words.md#words-edit).

## words.pron

```text
words.pron word=TEXT value=TEXT
```

Sets how a word is pronounced everywhere in the song.

Table: Arguments of words.pron

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `word` | string | Yes |  |  | The word, in small letters. |
| `value` | string | Yes |  |  | The sounds of the word, as the ARPAbet writes them, with a space between them. A 1 after a vowel is the stress. |

```spl alone
words.pron word="live" value="L AY1 V"
```

```result
song.pron: added {"live":"L AY1 V"}
```

See also: [`words.unpron`](cmd-words.md#words-unpron).

## words.section

```text
words.section k=WHOLE [silent=TRUE] [syl=LIST] text=TEXT
```

Writes the words of one section, one syllable for each note, from its first note on. Notes after the last word hold its vowel. Words after the last note are kept with the pattern as `wordsLeft`.

Table: Arguments of words.section

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  | The section, counted from 0. |
| `silent` | true or false | No |  |  | True makes the notes after the last word silent, and false makes them hold its vowel. Without it they stay as they were. |
| `syl` | list | No |  |  | The syllables, a list of maps with the word `w`, in place of the ones made from the text. |
| `text` | string | Yes |  |  | The words. A hyphen at the end of a syllable joins it to the next. No text takes the words away. |

Needs: notes of the track in that section. Changes: the syllables of the notes. Sections that play the same pattern sing the same words.

Errors: `words.section REFUSED` when the track has no notes in that section.

```spl alone
track.select t=6
note.add notes=[{s: 0, n: 60, l: 2}, {s: 4, n: 62, l: 2}, {s: 8, n: 64, l: 2}]
words.section k=0 text="oh ri- ver"
```

```result
song.tracks[6].patterns[0].notes[0].w: added "oh"
song.tracks[6].patterns[0].notes[1].w: added "ri-"
song.tracks[6].patterns[0].notes[2].w: added "ver"
```

See also: [`words.flow`](cmd-words.md#words-flow), [`words.set`](cmd-words.md#words-set), [`cell.copyNotes`](cmd-pattern.md#cell-copynotes).

## words.set

```text
words.set idxs=LIST syl=LIST
```

Writes syllables onto notes, one for each note.

Table: Arguments of words.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `idxs` | list | Yes |  |  | The notes, as a list of numbers counted from 0, in the order in which they are sung. |
| `syl` | list | Yes |  |  | The syllables, as a list of maps. `w` is the syllable as text, and `ph` its sounds if you want to give them. |

Needs: notes in the pattern.

```spl alone
track.select t=6
note.add notes=[{s: 0, n: 60, l: 4, v: 100}, {s: 4, n: 62, l: 4, v: 100}]
words.set idxs=[0, 1] syl=[{w: "hel-"}, {w: "lo"}]
```

```result
song.tracks[6].patterns[0].notes[0].w: added "hel-"
song.tracks[6].patterns[0].notes[1].w: added "lo"
```

See also: [`words.open`](cmd-words.md#words-open), [`words.pron`](cmd-words.md#words-pron), [`note.word`](cmd-pattern.md#note-word), [`voice.say`](cmd-voice.md#voice-say).

## words.shift

```text
words.shift [by=WHOLE] i=WHOLE
```

Sing it over the next note too. The words after it move on a note.

Table: Arguments of words.shift

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | No |  |  |  |
| `i` | whole number | Yes |  |  | The note, counted from 0 in the pattern's list of notes. |

See also: [`words.section`](cmd-words.md#words-section), [`words.set`](cmd-words.md#words-set), [`words.track`](cmd-words.md#words-track), [`words.tune`](cmd-words.md#words-tune).

## words.track

```text
words.track
```

Makes a second track with the same singer, for other words at the same time. Its patterns are as long, and have no notes.

Needs: a track that is not DRUMS, and room for another track. Changes: the tracks, and the scenes, which play the new track where they play this one.

Errors: `words.track REFUSED` when the song is full.

```spl alone
track.select t=6
words.track
say song.tracks[7].name
```

```result
VOICE 2
```

See also: [`words.voices`](cmd-words.md#words-voices), [`track.dup`](cmd-track.md#track-dup).

## words.tune

```text
words.tune k=WHOLE [seed=WHOLE] [syl=LIST] [text=TEXT]
```

Words for a section without notes, and a plain tune in the key to sing them on. Again gives another tune.

Table: Arguments of words.tune

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `seed` | whole number | No |  |  |  |
| `syl` | list | No |  |  |  |
| `text` | string | No |  |  |  |

See also: [`words.shift`](cmd-words.md#words-shift), [`words.track`](cmd-words.md#words-track), [`words.unpron`](cmd-words.md#words-unpron), [`words.voices`](cmd-words.md#words-voices).

## words.unpron

```text
words.unpron word=TEXT
```

Removes a pronunciation that `words.pron` set. The word is sung as the dictionary has it again.

Table: Arguments of words.unpron

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `word` | string | Yes |  |  | The word, in small letters. |

Needs: a word that `words.pron` changed.

```spl alone
words.pron word="live" value="L AY1 V"
words.unpron word="live"
```

```result
song.pron: removed
```

See also: [`words.pron`](cmd-words.md#words-pron).

## words.voices

```text
words.voices how=TEXT [beats=NUMBER] [apart=TEXT] [hum=TEXT] [third=TEXT]
```

Chooses what a singing track makes of more than one note at a time, or gives it a second voice.

Table: Arguments of words.voices

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `how` | string | Yes |  |  | `"TOGETHER"`: all the notes of a chord sing the same syllable. `"DOUBLE"`: two singers on the one line. `"ECHO"`: the same words again, later, on a track that follows this one. `"TOP"`: the top note only. `"HUM"`: the notes under the top one hum, on a track that follows this one. |
| `beats` | number | No | 0.25 to 32 |  | How much later the echo is, in beats. Notes that would start after the end of the pattern are left out. |
| `apart` | string | No |  |  | Where the second singer of `DOUBLE` is: `"SAME"` or `"OCTAVE"`. |
| `hum` | string | No |  |  | The vowel of `HUM`: `"OO"` or `"AH"`. |
| `third` | string | No |  |  |  |

Needs: a singer on the track. Changes: the field `manyVoices` of the track, the number of its singers, the chance of its lower notes, and the track of the echo or hum.

Errors: `words.voices REFUSED` on a track that follows another, and when an echo or a hum needs a track and the song is full.

```spl alone
track.select t=6
op.kind k=0 type="VOICE"
note.add notes=[{s: 0, n: 60, l: 2}, {s: 4, n: 62, l: 2}] words="oh ri-"
words.voices how="ECHO" beats=2
say song.tracks[7].name
```

```result
VOICE ECHO
```

See also: [`words.track`](cmd-words.md#words-track), [`voice.singers`](cmd-voice.md#voice-singers).

## Related topics

- [Voices and lyrics](../voices.md)
