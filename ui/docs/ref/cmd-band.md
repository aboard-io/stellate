# Band and composer commands

<!-- reference -->

The band writes songs. Choose one of its genres and it makes a whole song: a drum part, a bass line, chords and a tune, with sections and a mix. These commands choose the genre and the players, and make the songs.

The BAND page lists more than 500 genres. Each one has rules for its tempo, its drums, its chords and its form.

Two things decide a song: the genre and the **seed**, a number from 1 to 9999. The same genre and seed always give the same song. Change the seed to hear another song in the same style.

`band.newSong` replaces the song you are working on. `band.mixIn` keeps your song and moves it toward a genre. Both can be undone.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`band.another`](#band-another) | Adds 1 to the seed and makes a new song in the genre that is picked. |
| [`band.any`](#band-any) | Picks a genre at random. |
| [`band.dice`](#band-dice) | Turns the dice game on or off. |
| [`band.hand`](#band-hand) | Makes a song from one hand of a piano score, so that you can edit that hand alone. |
| [`band.hold`](#band-hold) | Keeps one part of a dice piece for the next roll, or lets it change again. |
| [`band.length`](#band-length) | Sets how long the next song is. |
| [`band.lyric`](#band-lyric) | Sets the words that the singer sings in the next song, with one syllable on each note. |
| [`band.member`](#band-member) | Takes a player out of the band for the next song, or brings the player back. |
| [`band.mixAmount`](#band-mixamount) | Sets how far `band.mixIn` moves the song toward a genre. |
| [`band.mixIn`](#band-mixin) | Moves the song toward a genre, by the amount that `band.mixAmount` sets. |
| [`band.newSong`](#band-newsong) | Makes a new song in a genre, with the seed, players and length that are set, and plays it. |
| [`band.pick`](#band-pick) | Picks a genre on the BAND page and shows its details. |
| [`band.play`](#band-play) | Picks a genre, makes a new song in it, and opens the ARRANGE page to show it. |
| [`band.search`](#band-search) | Shows the genres that match a word, and picks the best match. |
| [`band.seed`](#band-seed) | Sets the number that chooses the song. |
| [`band.sort`](#band-sort) | Sorts the list of genres by a column. |
| [`band.toArrange`](#band-toarrange) | Opens the song on the ARRANGE page. |
| [`band.undo`](#band-undo) | Takes back the last new song or mix that the band made. |

## band.another

```text
band.another
```

Adds 1 to the seed and makes a new song in the genre that is picked.

Needs: a genre from `band.pick`, `band.play` or `band.any`. The genre of `band.newSong` does not count. Changes: the whole song. The old one comes back with undo.

```spl alone
band.seed value=5
band.pick name="HOUSE"
band.another
say song.name
```

```result
HOUSE 6
```

See also: [`band.seed`](cmd-band.md#band-seed), [`band.newSong`](cmd-band.md#band-newsong), [`band.undo`](cmd-band.md#band-undo).

## band.any

```text
band.any
```

Picks a genre at random.

Changes: the band, not the song.

```spl alone
go.band
band.any
```

The song does not change.

See also: [`band.pick`](cmd-band.md#band-pick), [`band.search`](cmd-band.md#band-search).

## band.dice

```text
band.dice
```

Turns the dice game on or off. In the game, the band builds a piece from the bars of an old keyboard score, chosen by dice.

Needs: a genre with a dice score, such as WALTZ, from `band.pick`. Changes: the band, not the song.

```spl alone
band.pick name="WALTZ"
band.dice
band.newSong genre="WALTZ"
band.dice
```

The song does not change.

See also: [`band.hold`](cmd-band.md#band-hold), [`band.newSong`](cmd-band.md#band-newsong), [Generative music](../generative.md).

## band.hand

```text
band.hand staff=WHOLE
```

Makes a song from one hand of a piano score, so that you can edit that hand alone.

Table: Arguments of band.hand

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `staff` | whole number | Yes |  |  | The hand: 0 is the right hand and 1 is the left. |

Needs: a genre with a part for two hands, such as MAZURKA, from `band.pick`. Changes: the whole song. The old one comes back with undo.

```spl alone
band.pick name="MAZURKA"
band.hand staff=1
```

```result
song.name: was "UNTITLED", now "MAZURKA"
song.bpm: was 120, now 127
song.key: was 0, now 2
song.sections length: was 1, now 5
and 23 more changes
```

See also: [`band.pick`](cmd-band.md#band-pick), [`band.dice`](cmd-band.md#band-dice), [Taking scores apart](../scores.md).

## band.hold

```text
band.hold part=WHOLE
```

Keeps one part of a dice piece for the next roll, or lets it change again. The other part gets new bars.

Table: Arguments of band.hold

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  | The part of the piece: 0 is the first and 1 is the second. |

Needs: a dice piece from `band.dice`. Changes: the band, not the song.

```spl alone
band.pick name="WALTZ"
band.dice
band.newSong genre="WALTZ"
band.hold part=0
band.dice
```

The song does not change.

See also: [`band.dice`](cmd-band.md#band-dice), [`band.another`](cmd-band.md#band-another).

## band.length

```text
band.length value=TEXT
```

Sets how long the next song is.

Table: Arguments of band.length

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The length: `"LOOP"` is only the main part, `"SHORT"` is at most 32 bars, and `"FULL"` is the whole form. |

Changes: the band, not the song.

```spl alone
band.length value="SHORT"
band.newSong genre="HOUSE"
say len(song.sections)
band.length value="FULL"
```

```result
16
```

See also: [`band.newSong`](cmd-band.md#band-newsong), [`band.member`](cmd-band.md#band-member).

## band.lyric

```text
band.lyric value=TEXT
```

Sets the words that the singer sings in the next song, with one syllable on each note.

Table: Arguments of band.lyric

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The words, up to 240 characters. The value `""` uses the words of the genre. |

Changes: the band, not the song.

```spl alone
band.lyric value="we go up and we come down"
band.newSong genre="HOUSE"
band.lyric value=""
```

The song does not change.

See also: [`band.newSong`](cmd-band.md#band-newsong), [`voices`](lib-course.md#voices).

## band.member

```text
band.member m=WHOLE
```

Takes a player out of the band for the next song, or brings the player back. At least one player stays.

Table: Arguments of band.member

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `m` | whole number | Yes |  |  | The player: 0 is DRUMS, 1 is BASS, 2 is KEYS and 3 is LEAD. |

Changes: the band, not the song.

```spl alone
band.member m=3
band.newSong genre="HOUSE"
band.member m=3
```

The song does not change.

See also: [`band.length`](cmd-band.md#band-length), [`band.newSong`](cmd-band.md#band-newsong).

## band.mixAmount

```text
band.mixAmount value=WHOLE
```

Sets how far `band.mixIn` moves the song toward a genre.

Table: Arguments of band.mixAmount

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 25, 50, 75 or 100 |  | The amount in percent: 25, 50, 75 or 100. At 100, the genre plays your song in its own way. |

Changes: the band, not the song.

```spl alone
band.mixAmount value=25
```

The song does not change.

See also: [`band.mixIn`](cmd-band.md#band-mixin).

## band.mixIn

```text
band.mixIn genre=TEXT
```

Moves the song toward a genre, by the amount that `band.mixAmount` sets. The song keeps playing and the change comes at the next bar.

Table: Arguments of band.mixIn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `genre` | string | Yes |  |  | The name of the genre, as the BAND page shows it, such as `"HOUSE"`. |

Needs: a genre that a band plays. The studies of single composers and scores cannot be mixed in.

```spl alone
band.newSong genre="HOUSE"
band.mixAmount value=50
band.mixIn genre="KWAITO"
```

```result
song.bpm: was 122, now 114
song.scale: was "MAJOR", now "DORIAN"
song.tracks[0].patterns[0].notes length: was 12, now 17
song.tracks[0].patterns[1].notes length: was 48, now 76
and 197 more changes
```

See also: [`band.mixAmount`](cmd-band.md#band-mixamount), [`band.undo`](cmd-band.md#band-undo), [`band.newSong`](cmd-band.md#band-newsong).

## band.newSong

```text
band.newSong genre=TEXT
```

Makes a new song in a genre, with the seed, players and length that are set, and plays it.

Table: Arguments of band.newSong

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `genre` | string | Yes |  |  | The name of the genre, as the BAND page shows it, such as `"HOUSE"`. |

Changes: the whole song. The old one comes back with undo.

```spl alone
band.seed value=12
band.newSong genre="REGGAE"
say song.bpm
```

```result
76
```

See also: [`band.seed`](cmd-band.md#band-seed), [`band.another`](cmd-band.md#band-another), [`band.mixIn`](cmd-band.md#band-mixin), [Genres and the composer](../genres.md).

## band.pick

```text
band.pick name=TEXT
```

Picks a genre on the BAND page and shows its details.

Table: Arguments of band.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the genre, as the BAND page shows it, such as `"HOUSE"`. |

Changes: the band, not the song.

```spl alone
go.band
band.pick name="HOUSE"
```

The song does not change.

See also: [`band.search`](cmd-band.md#band-search), [`band.play`](cmd-band.md#band-play), [`band.any`](cmd-band.md#band-any).

## band.play

```text
band.play name=TEXT
```

Picks a genre, makes a new song in it, and opens the ARRANGE page to show it.

Table: Arguments of band.play

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the genre, as the BAND page shows it, such as `"HOUSE"`. |

Changes: the whole song. The old one comes back with undo.

```spl alone
band.seed value=3
band.play name="HOUSE"
say song.bpm
```

```result
122
```

See also: [`band.newSong`](cmd-band.md#band-newsong), [`band.pick`](cmd-band.md#band-pick), [`band.toArrange`](cmd-band.md#band-toarrange).

## band.search

```text
band.search value=TEXT
```

Shows the genres that match a word, and picks the best match.

Table: Arguments of band.search

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The word: a genre, place, family, meter, scale or instrument. The value `""` shows them all. |

Changes: the screen, not the song.

```spl alone
go.band
band.search value="BRAZIL"
band.search value=""
```

The song does not change.

See also: [`band.sort`](cmd-band.md#band-sort), [`band.pick`](cmd-band.md#band-pick).

## band.seed

```text
band.seed value=WHOLE
```

Sets the number that chooses the song. The same genre and seed always give the same song.

Table: Arguments of band.seed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The seed, from 1 to 9999. |

Changes: the band, not the song.

```spl alone
band.seed value=88
band.newSong genre="HOUSE"
```

```result
song.name: was "UNTITLED", now "HOUSE 88"
song.bpm: was 120, now 122
song.swing: was 50, now 53
song.key: was 0, now 9
and 29 more changes
```

See also: [`band.another`](cmd-band.md#band-another), [`band.newSong`](cmd-band.md#band-newsong), [Generative music](../generative.md).

## band.sort

```text
band.sort col=TEXT
```

Sorts the list of genres by a column. A second call with the same column turns the order round.

Table: Arguments of band.sort

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `col` | string | Yes |  |  | The column: `"NAME"`, `"YEAR"`, `"PLACE"`, `"FAMILY"`, `"BPM"` or `"MODE"`. |

Changes: the screen, not the song.

```spl alone
go.band
band.sort col="BPM"
```

The song does not change.

See also: [`band.search`](cmd-band.md#band-search), [`band.pick`](cmd-band.md#band-pick).

## band.toArrange

```text
band.toArrange
```

Opens the song on the ARRANGE page.

Changes: the screen, not the song.

```spl alone
band.newSong genre="HOUSE"
band.toArrange
```

The song does not change.

See also: [`band.play`](cmd-band.md#band-play), [`arrange.view`](cmd-arrange.md#arrange-view).

## band.undo

```text
band.undo
```

Takes back the last new song or mix that the band made.

Needs: a song or a mix from the band.

```spl alone
band.newSong genre="HOUSE"
band.undo
```

```result
song.name: was "HOUSE 88", now "UNTITLED"
song.bpm: was 122, now 120
song.swing: was 53, now 50
song.key: was 9, now 0
and 29 more changes
```

See also: [`band.newSong`](cmd-band.md#band-newsong), [`band.mixIn`](cmd-band.md#band-mixin).

## Related topics

- [Genres and the composer](../genres.md)
- [Generative music](../generative.md)
- [A first song](../first-song.md)
