# Form and colour lesson commands

<!-- reference -->

The lessons in form and sound colour use these commands. A lesson plays an example, and you change its order, its parts and its instruments.

Open a lesson first, with `studio.open`. Its parts are lanes and have names such as `TUNE` and `BASS`. Its blocks are the parts of the piece in time, and are counted from 1.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`colour.apart`](#colour-apart) | Tunes a part higher or lower than its neighbour, so that the two beat. |
| [`colour.block`](#colour-block) | Puts a block at the end of the piece. |
| [`colour.give`](#colour-give) | Gives a note of the line to another player. |
| [`colour.guess`](#colour-guess) | Says which instrument is playing. |
| [`colour.keep`](#colour-keep) | Finishes the lesson with the piece as you made it. |
| [`colour.layer`](#colour-layer) | Lets a part play in a block, or silences it there. |
| [`colour.letter`](#colour-letter) | Labels a block so you can mark repeated sections with the same letter. |
| [`colour.level`](#colour-level) | Sets how loud a part is. |
| [`colour.octave`](#colour-octave) | Moves a part by octaves, up to three either way. |
| [`colour.part`](#colour-part) | Lets a part be heard, or leaves it out of the whole piece. |
| [`colour.sound`](#colour-sound) | Gives a part another instrument. |
| [`colour.tap`](#colour-tap) | Taps when a new part starts, and measures how far off the tap was. |
| [`colour.unblock`](#colour-unblock) | Takes a block out of the piece. |

## colour.apart

```text
colour.apart part=TEXT cents=WHOLE
```

Tunes a part higher or lower than its neighbour, so that the two beat.

Table: Arguments of colour.apart

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | string | Yes |  |  | The name of a part, as it stands beside its lane. |
| `cents` | whole number | Yes |  |  | How far to tune it, in hundredths of a semitone, −100 to 100. |

Needs: a lesson in form or sound colour, open. Changes: the lesson's own song. The song you came from stays as it was.

```spl alone
studio.open name="colour-ombak"
colour.apart part="PENGISEP" cents=23
```

```result
song.tracks[2].patch.ops[0].fine: was 0, now 23
song.tracks[2].patch.ops[1].fine: was 0, now 23
song.tracks[2].patch.ops[2].fine: was 0, now 23
song.tracks[2].patch.ops[3].fine: was 0, now 23
```

See also: [`colour.octave`](cmd-colour.md#colour-octave), [`colour.level`](cmd-colour.md#colour-level).

## colour.block

```text
colour.block name=TEXT
```

Puts a block at the end of the piece.

Table: Arguments of colour.block

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of a block or of an instrument. |

Needs: a lesson in form or sound colour, open. Changes: the lesson's own song. The song you came from stays as it was.

```spl alone
studio.open name="form-again"
colour.block name="B"
```

```result
song.sections[0].bars: was 8, now 10
song.tracks[1].patterns[0].len: was 128, now 160
song.tracks[1].patterns[0].notes length: was 30, now 39
song.tracks[2].patterns[0].len: was 128, now 160
and 3 more changes
```

See also: [`colour.unblock`](cmd-colour.md#colour-unblock), [`colour.layer`](cmd-colour.md#colour-layer).

## colour.give

```text
colour.give note=WHOLE part=TEXT
```

Gives a note of the line to another player.

Table: Arguments of colour.give

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `note` | whole number | Yes |  |  | The place of a note in the line, counted from 1. |
| `part` | string | Yes |  |  | The name of a part, as it stands beside its lane. |

Needs: a lesson in form or sound colour, open. Changes: the lesson's own song. The song you came from stays as it was.

```spl alone
studio.open name="colour-klang"
colour.give note=2 part="HARP"
```

```result
song.tracks[1].patterns[0].notes length: was 8, now 7
song.tracks[3].patterns[0].notes length: was 0, now 1
```

See also: [`colour.sound`](cmd-colour.md#colour-sound), [`colour.part`](cmd-colour.md#colour-part).

## colour.guess

```text
colour.guess name=TEXT
```

Says which instrument is playing. A right answer goes on to another sound, picked by chance. After a wrong one, the same sound is asked again.

Table: Arguments of colour.guess

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of a block or of an instrument. |

Needs: a lesson in form or sound colour, open. Changes: the lesson, not the song.

```spl alone
studio.open name="colour-voice"
lesson.step step=3
let heard = song.tracks[1].patch.name
colour.guess name=heard
say song.tracks[1].patch.name != heard
```

```result
true
```

See also: [`colour.sound`](cmd-colour.md#colour-sound), [`lesson.step`](cmd-lesson.md#lesson-step).

## colour.keep

```text
colour.keep
```

Finishes the lesson with the piece as you made it. The button in the lesson also adds the piece to the song you came from.

Needs: a lesson in form or sound colour, open. Changes: the lesson, not the song.

```spl alone
studio.open name="form-rondo"
colour.keep
```

The song does not change.

See also: [`theory.use`](cmd-theory.md#theory-use), [`beat.keep`](cmd-lesson.md#beat-keep).

## colour.layer

```text
colour.layer part=TEXT block=WHOLE [on=TRUE]
```

Lets a part play in a block, or silences it there.

Table: Arguments of colour.layer

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | string | Yes |  |  | The name of a part, as it stands beside its lane. |
| `block` | whole number | Yes |  |  | The place of a block in the piece, counted from 1. |
| `on` | true or false | No |  |  | `true` to let it play, `false` to silence it. Without it, the command switches. |

Needs: a lesson in form or sound colour, open. Changes: the lesson's own song. The song you came from stays as it was.

```spl alone
studio.open name="form-rondo"
colour.layer part="STRINGS" block=1
```

```result
song.tracks[3].patterns[0].notes length: was 27, now 18
```

See also: [`colour.part`](cmd-colour.md#colour-part), [`colour.block`](cmd-colour.md#colour-block).

## colour.letter

```text
colour.letter block=WHOLE [letter=TEXT]
```

Labels a block so you can mark repeated sections with the same letter. Omit the letter to cycle through A, B, C and D.

Table: Arguments of colour.letter

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `block` | whole number | Yes |  |  | The place of a block in the piece, counted from 1. |
| `letter` | string | No |  |  | The letter, A to D. |

Needs: a lesson in form or sound colour, open. Changes: the lesson, not the song.

```spl alone
studio.open name="form-rondo"
colour.letter block=2 letter="B"
```

The song does not change.

See also: [`colour.block`](cmd-colour.md#colour-block), [`colour.tap`](cmd-colour.md#colour-tap).

## colour.level

```text
colour.level part=TEXT value=WHOLE
```

Sets how loud a part is.

Table: Arguments of colour.level

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | string | Yes |  |  | The name of a part, as it stands beside its lane. |
| `value` | whole number | Yes |  |  | The level, 0 to 100. |

Needs: a lesson in form or sound colour, open. Changes: the lesson's own song. The song you came from stays as it was.

```spl alone
studio.open name="colour-blend"
colour.level part="SECOND" value=55
```

```result
song.tracks[2].level: was 80, now 55
```

See also: [`colour.part`](cmd-colour.md#colour-part), [`colour.sound`](cmd-colour.md#colour-sound).

## colour.octave

```text
colour.octave part=TEXT by=WHOLE
```

Moves a part by octaves, up to three either way.

Table: Arguments of colour.octave

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | string | Yes |  |  | The name of a part, as it stands beside its lane. |
| `by` | whole number | Yes |  |  | How many octaves. A number below 0 goes down. |

Needs: a lesson in form or sound colour, open. Changes: the lesson's own song. The song you came from stays as it was.

```spl alone
studio.open name="colour-range"
colour.octave part="CLARINET" by=-1
```

```result
song.tracks[1].patterns[0].notes[0].n: was 52, now 40
song.tracks[1].patterns[0].notes[1].n: was 55, now 43
song.tracks[1].patterns[0].notes[2].n: was 57, now 45
song.tracks[1].patterns[0].notes[3].n: was 55, now 43
and 17 more changes
```

See also: [`colour.sound`](cmd-colour.md#colour-sound), [`colour.level`](cmd-colour.md#colour-level).

## colour.part

```text
colour.part part=TEXT
```

Lets a part be heard, or leaves it out of the whole piece.

Table: Arguments of colour.part

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | string | Yes |  |  | The name of a part, as it stands beside its lane. |

Needs: a lesson in form or sound colour, open. Changes: the lesson's own song. The song you came from stays as it was.

```spl alone
studio.open name="form-rondo"
colour.part part="KEYS"
```

```result
song.tracks[2].patterns[0].notes length: was 60, now 0
```

See also: [`colour.layer`](cmd-colour.md#colour-layer), [`colour.level`](cmd-colour.md#colour-level).

## colour.sound

```text
colour.sound part=TEXT name=TEXT
```

Gives a part another instrument.

Table: Arguments of colour.sound

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | string | Yes |  |  | The name of a part, as it stands beside its lane. |
| `name` | string | Yes |  |  | The name of a block or of an instrument. |

Needs: a lesson in form or sound colour, open. Changes: the lesson's own song. The song you came from stays as it was.

```spl alone
studio.open name="colour-voice"
lesson.step step=6
colour.sound part="OBOE" name="Harp, model"
```

```result
song.tracks[1].patch.name: was "Oboe, model", now "Harp, model"
song.tracks[1].patch.gain: was 2.7, now 13.81
song.tracks[1].patch.player: was 58, now 50
song.tracks[1].patch.handling: was 50, now 20
and 13 more changes
```

See also: [`colour.octave`](cmd-colour.md#colour-octave), [`colour.level`](cmd-colour.md#colour-level).

## colour.tap

```text
colour.tap [at=NUMBER]
```

Taps when a new part starts, and measures how far off the tap was.

Table: Arguments of colour.tap

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `at` | number | No |  |  | Where the tap was, in sixteenths. Without it, the place that is heard now. |

Needs: a lesson in form or sound colour, open. Changes: the lesson, not the song.

```spl alone
studio.open name="form-rondo"
colour.tap
```

The song does not change.

See also: [`colour.letter`](cmd-colour.md#colour-letter), [`beat.tap`](cmd-lesson.md#beat-tap).

## colour.unblock

```text
colour.unblock block=WHOLE
```

Takes a block out of the piece.

Table: Arguments of colour.unblock

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `block` | whole number | Yes |  |  | The place of a block in the piece, counted from 1. |

Needs: a lesson in form or sound colour, open. Changes: the lesson's own song. The song you came from stays as it was.

```spl alone
studio.open name="form-again"
colour.unblock block=1
```

```result
song.sections[0].bars: was 8, now 6
song.tracks[1].patterns[0].len: was 128, now 96
song.tracks[1].patterns[0].notes length: was 30, now 23
song.tracks[2].patterns[0].len: was 128, now 96
and 3 more changes
```

See also: [`colour.block`](cmd-colour.md#colour-block), [`colour.layer`](cmd-colour.md#colour-layer).

## Related topics

- [Music of the world](../theory.md)
- [Studios and rooms](../studios.md)
