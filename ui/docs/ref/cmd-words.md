# Lyric commands

<!-- reference -->

Lyric commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`words.edit`](#words-edit) | Type the word above this note. Space or a hyphen goes on to the next. |
| [`words.open`](#words-open) | Type the words for the notes picked, or for the whole pattern. |
| [`words.pick`](#words-pick) | Show how this note's word is sung, or put it away. |
| [`words.pron`](#words-pron) | How this word sounds everywhere in this song, in sounds like R IY1 D. |
| [`words.set`](#words-set) | Put the syllables typed onto the notes, one a note. |
| [`words.unpron`](#words-unpron) | This word goes back to how the dictionary says it. |

## words.edit

```text
words.edit i=WHOLE
```

Type the word above this note. Space or a hyphen goes on to the next.

Table: Arguments of words.edit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`words.open`](cmd-words.md#words-open), [`words.pick`](cmd-words.md#words-pick).

## words.open

```text
words.open
```

Type the words for the notes picked, or for the whole pattern.

See also: [`words.edit`](cmd-words.md#words-edit), [`words.pick`](cmd-words.md#words-pick), [`words.pron`](cmd-words.md#words-pron).

## words.pick

```text
words.pick i=WHOLE
```

Show how this note's word is sung, or put it away.

Table: Arguments of words.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`words.edit`](cmd-words.md#words-edit), [`words.open`](cmd-words.md#words-open), [`words.pron`](cmd-words.md#words-pron), [`words.set`](cmd-words.md#words-set).

## words.pron

```text
words.pron word=TEXT value=TEXT
```

How this word sounds everywhere in this song, in sounds like R IY1 D.

Table: Arguments of words.pron

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `word` | string | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`words.open`](cmd-words.md#words-open), [`words.pick`](cmd-words.md#words-pick), [`words.set`](cmd-words.md#words-set), [`words.unpron`](cmd-words.md#words-unpron).

## words.set

```text
words.set idxs=LIST syl=LIST
```

Put the syllables typed onto the notes, one a note.

Table: Arguments of words.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `idxs` | list | Yes |  |  |  |
| `syl` | list | Yes |  |  |  |

See also: [`words.pick`](cmd-words.md#words-pick), [`words.pron`](cmd-words.md#words-pron), [`words.unpron`](cmd-words.md#words-unpron).

## words.unpron

```text
words.unpron word=TEXT
```

This word goes back to how the dictionary says it.

Table: Arguments of words.unpron

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `word` | string | Yes |  |  |  |

See also: [`words.pron`](cmd-words.md#words-pron), [`words.set`](cmd-words.md#words-set).
