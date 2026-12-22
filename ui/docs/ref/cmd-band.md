# Band and composer commands

<!-- reference -->

Band and composer commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`band.another`](#band-another) | The  song of the next seed, 2. |
| [`band.any`](#band-any) | A random genre. |
| [`band.dice`](#band-dice) | Play the genre's historical keyboard score. Off: back to the band. |
| [`band.hand`](#band-hand) | Open this hand alone as a song to edit. The full score plays both hands. |
| [`band.hold`](#band-hold) | Keep this part on the next roll. Tap again to release it. |
| [`band.length`](#band-length) | How long the new song runs: the peak alone, 32 bars at most, or the whole form. |
| [`band.lyric`](#band-lyric) | What the singer sings, a syllable a note (empty: the style's words). |
| [`band.member`](#band-member) | Who plays in the song NEW SONG makes (one at least). |
| [`band.mixAmount`](#band-mixamount) |  |
| [`band.mixIn`](#band-mixin) | This song 50% toward the genre, from the next bar. |
| [`band.newSong`](#band-newsong) | A new  song at the seed, played from the top. |
| [`band.pick`](#band-pick) | Pick this genre. |
| [`band.play`](#band-play) | A new genre song, from the top, on ARRANGE. |
| [`band.search`](#band-search) | Search by genre, place, family, meter, scale, instrument or score. |
| [`band.seed`](#band-seed) | The same seed makes the same song. |
| [`band.sort`](#band-sort) |  |
| [`band.toArrange`](#band-toarrange) | See this song on ARRANGE. |
| [`band.undo`](#band-undo) | Undo the last NEW SONG or MIX IN. |

## band.another

```text
band.another
```

The  song of the next seed, 2.

See also: [`band.any`](cmd-band.md#band-any), [`band.dice`](cmd-band.md#band-dice).

## band.any

```text
band.any
```

A random genre.

See also: [`band.another`](cmd-band.md#band-another), [`band.dice`](cmd-band.md#band-dice), [`band.hand`](cmd-band.md#band-hand).

## band.dice

```text
band.dice
```

Play the genre's historical keyboard score. Off: back to the band.

See also: [`band.another`](cmd-band.md#band-another), [`band.any`](cmd-band.md#band-any), [`band.hand`](cmd-band.md#band-hand), [`band.hold`](cmd-band.md#band-hold).

## band.hand

```text
band.hand staff=WHOLE
```

Open this hand alone as a song to edit. The full score plays both hands.

Table: Arguments of band.hand

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `staff` | whole number | Yes |  |  |  |

See also: [`band.any`](cmd-band.md#band-any), [`band.dice`](cmd-band.md#band-dice), [`band.hold`](cmd-band.md#band-hold), [`band.length`](cmd-band.md#band-length).

## band.hold

```text
band.hold part=WHOLE
```

Keep this part on the next roll. Tap again to release it.

Table: Arguments of band.hold

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  |  |

See also: [`band.dice`](cmd-band.md#band-dice), [`band.hand`](cmd-band.md#band-hand), [`band.length`](cmd-band.md#band-length), [`band.lyric`](cmd-band.md#band-lyric).

## band.length

```text
band.length value=TEXT
```

How long the new song runs: the peak alone, 32 bars at most, or the whole form.

Table: Arguments of band.length

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`band.hand`](cmd-band.md#band-hand), [`band.hold`](cmd-band.md#band-hold), [`band.lyric`](cmd-band.md#band-lyric), [`band.member`](cmd-band.md#band-member).

## band.lyric

```text
band.lyric value=TEXT
```

What the singer sings, a syllable a note (empty: the style's words).

Table: Arguments of band.lyric

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`band.hold`](cmd-band.md#band-hold), [`band.length`](cmd-band.md#band-length), [`band.member`](cmd-band.md#band-member), [`band.mixAmount`](cmd-band.md#band-mixamount).

## band.member

```text
band.member m=WHOLE
```

Who plays in the song NEW SONG makes (one at least).

Table: Arguments of band.member

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `m` | whole number | Yes |  |  |  |

See also: [`band.length`](cmd-band.md#band-length), [`band.lyric`](cmd-band.md#band-lyric), [`band.mixAmount`](cmd-band.md#band-mixamount), [`band.mixIn`](cmd-band.md#band-mixin).

## band.mixAmount

```text
band.mixAmount value=WHOLE
```

Table: Arguments of band.mixAmount

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`band.lyric`](cmd-band.md#band-lyric), [`band.member`](cmd-band.md#band-member), [`band.mixIn`](cmd-band.md#band-mixin), [`band.newSong`](cmd-band.md#band-newsong).

## band.mixIn

```text
band.mixIn genre=TEXT
```

This song 50% toward the genre, from the next bar.

Table: Arguments of band.mixIn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `genre` | string | Yes |  |  |  |

See also: [`band.member`](cmd-band.md#band-member), [`band.mixAmount`](cmd-band.md#band-mixamount), [`band.newSong`](cmd-band.md#band-newsong), [`band.pick`](cmd-band.md#band-pick).

## band.newSong

```text
band.newSong genre=TEXT
```

A new  song at the seed, played from the top.

Table: Arguments of band.newSong

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `genre` | string | Yes |  |  |  |

See also: [`band.mixAmount`](cmd-band.md#band-mixamount), [`band.mixIn`](cmd-band.md#band-mixin), [`band.pick`](cmd-band.md#band-pick), [`band.play`](cmd-band.md#band-play).

## band.pick

```text
band.pick name=TEXT
```

Pick this genre.

Table: Arguments of band.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |

See also: [`band.mixIn`](cmd-band.md#band-mixin), [`band.newSong`](cmd-band.md#band-newsong), [`band.play`](cmd-band.md#band-play), [`band.search`](cmd-band.md#band-search).

## band.play

```text
band.play name=TEXT
```

A new genre song, from the top, on ARRANGE.

Table: Arguments of band.play

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  |  |

See also: [`band.newSong`](cmd-band.md#band-newsong), [`band.pick`](cmd-band.md#band-pick), [`band.search`](cmd-band.md#band-search), [`band.seed`](cmd-band.md#band-seed).

## band.search

```text
band.search value=TEXT
```

Search by genre, place, family, meter, scale, instrument or score.

Table: Arguments of band.search

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

See also: [`band.pick`](cmd-band.md#band-pick), [`band.play`](cmd-band.md#band-play), [`band.seed`](cmd-band.md#band-seed), [`band.sort`](cmd-band.md#band-sort).

## band.seed

```text
band.seed value=WHOLE
```

The same seed makes the same song.

Table: Arguments of band.seed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`band.play`](cmd-band.md#band-play), [`band.search`](cmd-band.md#band-search), [`band.sort`](cmd-band.md#band-sort), [`band.toArrange`](cmd-band.md#band-toarrange).

## band.sort

```text
band.sort col=TEXT
```

Table: Arguments of band.sort

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `col` | string | Yes |  |  |  |

See also: [`band.search`](cmd-band.md#band-search), [`band.seed`](cmd-band.md#band-seed), [`band.toArrange`](cmd-band.md#band-toarrange), [`band.undo`](cmd-band.md#band-undo).

## band.toArrange

```text
band.toArrange
```

See this song on ARRANGE.

See also: [`band.seed`](cmd-band.md#band-seed), [`band.sort`](cmd-band.md#band-sort), [`band.undo`](cmd-band.md#band-undo).

## band.undo

```text
band.undo
```

Undo the last NEW SONG or MIX IN.

See also: [`band.sort`](cmd-band.md#band-sort), [`band.toArrange`](cmd-band.md#band-toarrange).
