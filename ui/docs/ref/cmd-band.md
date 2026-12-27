# Band and composer commands

<!-- reference -->

The band writes songs. Choose one of its genres and it makes a whole song: a drum part, a bass line, chords and a tune, with sections and a mix. These commands choose the genre and the players, and make the songs.

There are more than 500 genres, in [the Library](../library.md). Each one has rules for its tempo, its drums, its chords and its form.

Two things decide a song: the genre and the **seed**, a number from 1 to 9999. The same genre and seed always give the same song. Change the seed to hear another song in the same style.

`band.newSong` replaces the song you are working on. `band.mixIn` keeps your song and moves it toward a genre. Both can be undone.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`band.another`](#band-another) | Adds 1 to the seed and makes a new song in the genre that is picked. |
| [`band.dice`](#band-dice) | Turns the dice game on or off. |
| [`band.hand`](#band-hand) | Makes a song from one hand of a piano score, so that you can edit that hand alone. |
| [`band.hold`](#band-hold) | Keeps one part of a dice piece for the next roll, or lets it change again. |
| [`band.length`](#band-length) | Sets how long the next song is. |
| [`band.lyric`](#band-lyric) | Sets the words that the singer sings in the next song, with one syllable on each note. |
| [`band.member`](#band-member) | Takes a player out of the band for the next song, or brings the player back. |
| [`band.mixAmount`](#band-mixamount) | Sets how far `band.mixIn` moves the song toward a genre. |
| [`band.mixIn`](#band-mixin) | Moves the song toward a genre, by the amount that `band.mixAmount` sets. |
| [`band.newSong`](#band-newsong) | Makes a new song in a genre, with the seed, players and length that are set, and plays it. |
| [`band.pick`](#band-pick) | Picks the genre that the other `band` commands use. |
| [`band.play`](#band-play) | Makes a new song in a genre, with the seed that `band.seed` set. |
| [`band.seed`](#band-seed) | Sets the number that chooses the song. |
| [`band.slider`](#band-slider) | Moves the open song toward the target genre by crossing each musical layer in turn. |
| [`band.sliderCommit`](#band-slidercommit) | Keeps the current slid song as the new starting song at 0 and releases all held layers. |
| [`band.sliderCompare`](#band-slidercompare) | Switches playback between the starting song and the slider at the next bar. |
| [`band.sliderCross`](#band-slidercross) | Moves the point where one layer is halfway to the target genre. |
| [`band.sliderHold`](#band-sliderhold) | Holds a slider layer where it stands so the main slider does not move it, or releases it back to follow the main slider. |
| [`band.sliderLayer`](#band-sliderlayer) | Sets one layer of the genre slider to its own position and holds it there independently of the main slider. |
| [`band.sliderPick`](#band-sliderpick) | Every layer as in the original. Let go of the ones that may cross. |
| [`band.sliderReset`](#band-sliderreset) | Returns the genre slider to 0, releases all held layers and restores the starting song unchanged to the bit. |
| [`band.sliderSeed`](#band-sliderseed) | Sets the seed used by the genre slider so the same song, target and seed always give the same result. |
| [`band.sliderTarget`](#band-slidertarget) | Sets the target genre for the genre slider, and an optional second genre mixed into it. |
| [`band.sliderTune`](#band-slidertune) | The tune stays note for note while everything round it moves. |
| [`band.undo`](#band-undo) | Takes back the last new song or mix that the band made. |

## band.another

```text
band.another
```

Adds 1 to the seed and makes a new song in the genre that is picked.

Needs: a genre from `band.pick` or `band.play`. The genre of `band.newSong` does not count. Changes: the whole song. The old one comes back with undo.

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
and 22 more changes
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
band.member member=WHOLE
```

Takes a player out of the band for the next song, or brings the player back. At least one player stays.

Table: Arguments of band.member

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `member` | whole number | Yes |  |  | The player: 0 is DRUMS, 1 is BASS, 2 is KEYS and 3 is LEAD. |

Changes: the band, not the song.

```spl alone
band.member member=3
band.newSong genre="HOUSE"
band.member member=3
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
| `genre` | string | Yes |  |  | The name of the genre, as [the Library](../library.md) has it, such as `"HOUSE"`. |

Needs: a genre that a band plays. The studies of single composers and scores cannot be mixed in.

```spl alone
band.newSong genre="HOUSE"
band.mixAmount value=50
band.mixIn genre="KWAITO"
```

```result
song.bpm: was 125, now 115
song.swing: was 55, now 54
song.scale: was "DORIAN", now "MAJOR"
song.tracks[0].kit[1].strip.level: was 50.1, now 25.1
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
| `genre` | string | Yes |  |  | The name of the genre, as [the Library](../library.md) has it, such as `"HOUSE"`. |

Changes: the whole song. The old one comes back with undo.

```spl alone
band.seed value=12
band.newSong genre="REGGAE"
say song.bpm
```

```result
70
```

See also: [`band.seed`](cmd-band.md#band-seed), [`band.another`](cmd-band.md#band-another), [`band.mixIn`](cmd-band.md#band-mixin), [Genres and the composer](../genres.md).

## band.pick

```text
band.pick name=TEXT
```

Picks the genre that the other `band` commands use.

Table: Arguments of band.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the genre, as [the Library](../library.md) has it, such as `"HOUSE"`. |

Changes: the band, not the song.

```spl alone
band.pick name="HOUSE"
```

The song does not change.

See also: [`band.play`](cmd-band.md#band-play).

## band.play

```text
band.play name=TEXT
```

Makes a new song in a genre, with the seed that `band.seed` set.

Table: Arguments of band.play

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the genre, as [the Library](../library.md) has it, such as `"HOUSE"`. |

Changes: the whole song. The old one comes back with undo.

```spl alone
band.seed value=3
band.play name="HOUSE"
say song.bpm
```

```result
127
```

See also: [`band.newSong`](cmd-band.md#band-newsong), [`band.pick`](cmd-band.md#band-pick).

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
song.bpm: was 120, now 121
song.swing: was 50, now 55
song.key: was 0, now 9
and 40 more changes
```

See also: [`band.another`](cmd-band.md#band-another), [`band.newSong`](cmd-band.md#band-newsong), [Generative music](../generative.md).

## band.slider

```text
band.slider value=WHOLE
```

Moves the open song toward the target genre by crossing each musical layer in turn. At 0 the original song comes back unchanged to the bit.

Table: Arguments of band.slider

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 100 |  | The slider position, from 0 to 100. |

Changes: the whole song in one undo step.

```spl alone
band.newSong genre="MINUET"
band.sliderTarget genre="JAZZ" blend="DASTGAH" mix=50
band.slider value=50
say song.bpm
```

```result
99
```

See also: [`band.sliderTarget`](cmd-band.md#band-slidertarget), [`band.sliderLayer`](cmd-band.md#band-sliderlayer), [`band.sliderHold`](cmd-band.md#band-sliderhold), [`band.sliderReset`](cmd-band.md#band-sliderreset).

## band.sliderCommit

```text
band.sliderCommit
```

Keeps the current slid song as the new starting song at 0 and releases all held layers.

Changes: the slider starting point, not the open song.

```spl alone
band.newSong genre="MINUET"
band.sliderTarget genre="JAZZ"
band.slider value=50
band.sliderCommit
```

The song does not change.

See also: [`band.slider`](cmd-band.md#band-slider), [`band.sliderReset`](cmd-band.md#band-sliderreset).

## band.sliderCompare

```text
band.sliderCompare [on=TRUE]
```

Switches playback between the starting song and the slider at the next bar.

Table: Arguments of band.sliderCompare

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | true or false | No |  |  | True plays the original. False plays the slider. Leave it out to switch. |

```spl alone
band.slider value=60
band.sliderCompare on=true
```

The song does not change.

See also: [`band.slider`](cmd-band.md#band-slider), [`band.sliderCommit`](cmd-band.md#band-slidercommit), [`band.sliderCross`](cmd-band.md#band-slidercross), [`band.sliderHold`](cmd-band.md#band-sliderhold).

## band.sliderCross

```text
band.sliderCross layer=TEXT value=WHOLE
```

Moves the point where one layer is halfway to the target genre.

Table: Arguments of band.sliderCross

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `layer` | string | Yes |  |  | The name of the layer, as for `band.sliderLayer`. |
| `value` | whole number | Yes |  |  | The position on the main slider, from 0 to 100. |

> **Note:** A held layer follows the new crossing when you release it.

```spl alone
band.sliderCross layer="feel" value=35
```

The song does not change.

See also: [`band.sliderCommit`](cmd-band.md#band-slidercommit), [`band.sliderCompare`](cmd-band.md#band-slidercompare), [`band.sliderHold`](cmd-band.md#band-sliderhold), [`band.sliderLayer`](cmd-band.md#band-sliderlayer).

## band.sliderHold

```text
band.sliderHold layer=TEXT [on=TRUE]
```

Holds a slider layer where it stands so the main slider does not move it, or releases it back to follow the main slider.

Table: Arguments of band.sliderHold

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `layer` | string | Yes |  |  | The layer name: `"feel"`, `"drums"`, `"bass"`, `"harmony"`, `"scale"`, `"ornament"`, `"instruments"` or `"formMix"`. |
| `on` | true or false | No |  |  | True to hold the layer, false to release it. Omitting it toggles the hold. |

Changes: the held layer map, and the song when releasing moves the layer.

```spl alone
band.newSong genre="MINUET"
band.sliderTarget genre="JAZZ"
band.sliderHold layer="harmony" on=true
band.slider value=75
```

```result
song.bpm: was 155, now 94
song.swing: was 50, now 62
song.swingDiv: was 16, now 8
song.scale: was "MAJOR", now "SHUR"
and 53 more changes
```

See also: [`band.sliderLayer`](cmd-band.md#band-sliderlayer), [`band.slider`](cmd-band.md#band-slider).

## band.sliderLayer

```text
band.sliderLayer layer=TEXT value=WHOLE
```

Sets one layer of the genre slider to its own position and holds it there independently of the main slider.

Table: Arguments of band.sliderLayer

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `layer` | string | Yes |  |  | The layer name: `"feel"`, `"drums"`, `"bass"`, `"harmony"`, `"scale"`, `"ornament"`, `"instruments"` or `"formMix"`. |
| `value` | whole number | Yes | 0 to 100 |  | The layer position, from 0 to 100. |

Changes: the song in one undo step, and holds that layer.

```spl alone
band.newSong genre="MINUET"
band.sliderTarget genre="JAZZ"
band.sliderLayer layer="drums" value=80
```

```result
song.tracks length: was 7, now 8
song.scenes[0].pats length: was 7, now 8
song.scenes[1].pats length: was 7, now 8
song.scenes[2].pats length: was 7, now 8
and 13 more changes
```

See also: [`band.slider`](cmd-band.md#band-slider), [`band.sliderHold`](cmd-band.md#band-sliderhold), [`band.sliderReset`](cmd-band.md#band-sliderreset).

## band.sliderPick

```text
band.sliderPick
```

Every layer as in the original. Let go of the ones that may cross.

See also: [`band.sliderHold`](cmd-band.md#band-sliderhold), [`band.sliderLayer`](cmd-band.md#band-sliderlayer), [`band.sliderReset`](cmd-band.md#band-sliderreset), [`band.sliderSeed`](cmd-band.md#band-sliderseed).

## band.sliderReset

```text
band.sliderReset
```

Returns the genre slider to 0, releases all held layers and restores the starting song unchanged to the bit.

Changes: the whole song in one undo step.

```spl alone
band.newSong genre="MINUET"
band.sliderTarget genre="JAZZ"
band.slider value=50
band.sliderReset
```

```result
song.bpm: was 99, now 155
song.swing: was 61, now 50
song.swingDiv: was 8, now 16
song.tracks length: was 8, now 7
and 43 more changes
```

See also: [`band.slider`](cmd-band.md#band-slider), [`band.sliderCommit`](cmd-band.md#band-slidercommit).

## band.sliderSeed

```text
band.sliderSeed value=WHOLE
```

Sets the seed used by the genre slider so the same song, target and seed always give the same result.

Table: Arguments of band.sliderSeed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 1 to 9999 |  | The seed, from 1 to 9999. |

Changes: the slider seed, and the song when the slider is above 0.

```spl alone
band.sliderSeed value=42
```

The song does not change.

See also: [`band.slider`](cmd-band.md#band-slider), [`band.seed`](cmd-band.md#band-seed).

## band.sliderTarget

```text
band.sliderTarget genre=TEXT [blend=TEXT] [mix=WHOLE]
```

Sets the target genre for the genre slider, and an optional second genre mixed into it.

Table: Arguments of band.sliderTarget

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `genre` | string | Yes |  |  | The primary target genre, such as `"JAZZ"`. |
| `blend` | string | No |  |  | An optional second genre to mix into the target, such as `"DASTGAH"`. Empty removes the second genre. |
| `mix` | whole number | No | 0 to 100 |  | How much of the second genre to mix in, from 0 to 100. |

Changes: the slider target, and the song when the slider is above 0.

```spl alone
band.newSong genre="MINUET"
band.sliderTarget genre="JAZZ" blend="DASTGAH" mix=50
```

The song does not change.

See also: [`band.slider`](cmd-band.md#band-slider), [`band.sliderLayer`](cmd-band.md#band-sliderlayer), [`band.sliderReset`](cmd-band.md#band-sliderreset).

## band.sliderTune

```text
band.sliderTune [on=TRUE]
```

The tune stays note for note while everything round it moves.

Table: Arguments of band.sliderTune

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | true or false | No |  |  | Keep the tune as it is, or let it change. |

See also: [`band.sliderSeed`](cmd-band.md#band-sliderseed), [`band.sliderTarget`](cmd-band.md#band-slidertarget), [`band.undo`](cmd-band.md#band-undo).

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
song.bpm: was 121, now 120
song.swing: was 55, now 50
song.key: was 9, now 0
and 40 more changes
```

See also: [`band.newSong`](cmd-band.md#band-newsong), [`band.mixIn`](cmd-band.md#band-mixin).

## Related topics

- [Genres and the composer](../genres.md)
- [Generative music](../generative.md)
- [A first song](../first-song.md)
