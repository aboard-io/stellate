# Lyric commands

<!-- reference -->

Words are syllables on the notes of a pattern, and a VOICE operator sings them. These commands write the words, open the editors for them, and set how a word is pronounced.

The commands act on the current pattern of the selected track, which must not be in DRUMS. Each note holds one syllable. A syllable with a hyphen at its end belongs to the same word as the next one. The word hello is `"hel-"` and `"lo"`. `"-"` carries the vowel of the note before on to a new pitch, and `"_"` is a breath.

Notes are counted from 0 in the pattern's list of notes.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`words.edit`](#words-edit) | Opens a field above one note for its word. |
| [`words.flow`](#words-flow) | Writes a lyric over every pattern of the track, in the order the song plays them, one syllable for each note. |
| [`words.open`](#words-open) | Opens a field for the words of the whole pattern, or of the selected notes. |
| [`words.pick`](#words-pick) | Shows how the word of a note is sung, sound by sound. |
| [`words.pron`](#words-pron) | Sets how a word is pronounced everywhere in the song. |
| [`words.set`](#words-set) | Writes syllables onto notes, one for each note. |
| [`words.unpron`](#words-unpron) | Removes a pronunciation that `words.pron` set. |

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

Writes a lyric over every pattern of the track, in the order the song plays them, one syllable for each note. The lyric starts again when it ends.

Table: Arguments of words.flow

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `syl` | list | No |  |  | The syllables, a list of maps with the word `w`, in place of the ones made from the text. |
| `text` | string | Yes |  |  | The words. A hyphen at the end of a syllable joins it to the next. No text takes the words away. |

Needs: a track that is not DRUMS. Changes: the lyric of the track, and the syllables of its notes.

Errors: `words.flow REFUSED` on a drum track.

```spl alone
track.select t=6
note.add notes=[{s: 0, n: 60, l: 2}, {s: 4, n: 62, l: 2}, {s: 8, n: 64, l: 2}]
words.flow text="oh ri- ver"
say song.tracks[6].lyric
```

```result
oh ri- ver
```

See also: [`track.lyric`](cmd-track.md#track-lyric), [`words.set`](cmd-words.md#words-set).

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

## words.pick

```text
words.pick i=WHOLE
```

Shows how the word of a note is sung, sound by sound.

Table: Arguments of words.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  | The note, counted from 0 in the pattern's list of notes. -1 puts the picture away. |

```spl alone
track.select t=6
note.add notes=[{s: 0, n: 60, l: 4, v: 100}, {s: 4, n: 62, l: 4, v: 100}]
words.set idxs=[0, 1] syl=[{w: "hel-"}, {w: "lo"}]
words.pick i=0
```

The song does not change.

See also: [`words.pron`](cmd-words.md#words-pron), [`words.edit`](cmd-words.md#words-edit).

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

See also: [`words.unpron`](cmd-words.md#words-unpron), [`words.pick`](cmd-words.md#words-pick).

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

## Related topics

- [Voices and lyrics](../voices.md)
