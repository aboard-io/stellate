# Fourth Hand commands

<!-- reference -->

The Fourth Hand is a watch that plays. Pins on two wheels lift steel tongues on one comb, and the comb gives. These commands build it and run it.

[The Fourth Hand](#lab:fourth-hand) is in the song, or it is a track's instrument.

Its tongues share one mounting on springs. A loud pin lifts the whole comb, so a quiet pin at the same moment bends its tongue less, or misses it. `fourth.set control="comb.held" value=1` clamps the comb, and the lost notes come back.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`fourth.bare`](#fourth-bare) | Takes every pin out of one wheel, or of both. |
| [`fourth.clear`](#fourth-clear) | Takes the machine out of the song. |
| [`fourth.keep`](#fourth-keep) | Adds the machine to the song as a new track, as its instrument. |
| [`fourth.move`](#fourth-move) | Moves a pin round its wheel, along it to another tongue, or makes it higher or lower. |
| [`fourth.pin`](#fourth-pin) | Puts a pin in a wheel. |
| [`fourth.play`](#fourth-play) | Lets the machine run on an engine of its own, at the song's tempo. |
| [`fourth.print`](#fourth-print) | Writes what the machine plays as notes on new tracks: the tongues on one, the hammer on another. |
| [`fourth.put`](#fourth-put) | Sets everything about the machine at once, pins too. |
| [`fourth.set`](#fourth-set) | Sets one part of the machine by name: `comb.held` for the clamp, `comb.gap`, `comb.stiff`, `drive.fly`, `drive.error`, `drive.direct`, `hammer.spring`, `hammer.skin`, `hammer.pad`, `wheel1.teeth`, `wheel1.start`, the same for `wheel2`, and `low`, `felt`, `board` and `level`. |
| [`fourth.stop`](#fourth-stop) | Stops the machine. |
| [`fourth.unpin`](#fourth-unpin) | Takes one pin out of its wheel. |
| [`fourth.use`](#fourth-use) | Puts in one of the three starts, with its pins and settings. |

## fourth.bare

```text
fourth.bare [wheel=WHOLE] [t=WHOLE]
```

Takes every pin out of one wheel, or of both.

Table: Arguments of fourth.bare

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `wheel` | whole number | No |  |  | The wheel, 1 or 2. Leave it out for both. |
| `t` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

```spl alone
fourth.use value="tune"
fourth.bare wheel=2
```

```result
song.labs.fourth.wheels[1].pins length: was 7, now 0
```

See also: [`fourth.pin`](cmd-fourth.md#fourth-pin).

## fourth.clear

```text
fourth.clear
```

Takes the machine out of the song. It starts afresh the next time it is opened. A track that has it as its instrument keeps it.

Needs: the machine in the song.

```spl alone
fourth.use value="tune"
fourth.clear
```

```result
song.labs.fourth: removed
```

See also: [`fourth.use`](cmd-fourth.md#fourth-use).

## fourth.keep

```text
fourth.keep
```

Adds the machine to the song as a new track, as its instrument. There it turns with the song.

Needs: a free track. Changes: the tracks and scenes of the song.

```spl alone
song.init
fourth.use value="beat"
fourth.keep
```

```result
song.tracks length: was 8, now 9
song.scenes[0].pats length: was 8, now 9
```

See also: [`fourth.print`](cmd-fourth.md#fourth-print).

## fourth.move

```text
fourth.move wheel=WHOLE pin=WHOLE [at=NUMBER] [tongue=WHOLE] [drum=TRUE] [high=NUMBER] [t=WHOLE]
```

Moves a pin round its wheel, along it to another tongue, or makes it higher or lower. What is left out stays as it is.

Table: Arguments of fourth.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `wheel` | whole number | Yes |  |  | The wheel: 1 on the left, 2 on the right. |
| `pin` | whole number | Yes |  |  | The pin, by its number, which it keeps while it is in the wheel. |
| `at` | number | No |  |  | Where it speaks, in sixteenths from the wheel's start. It may fall between two. |
| `tongue` | whole number | No |  |  | The lowest tongue is 0 and the highest 24, a semitone apart. |
| `drum` | true or false | No |  |  | `true` for a pin that lifts the hammer, not a tongue. |
| `high` | number | No |  |  | How high it stands, 0.04 to 0.4 mm. A higher pin bends its tongue further, and lifts the comb more. |
| `t` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

```spl alone
fourth.use value="tune"
fourth.move wheel=1 pin=1 at=2 high=0.3
```

```result
song.labs.fourth.wheels[0].pins[0].turn: was 0, now 0.0625
song.labs.fourth.wheels[0].pins[0].high: was 0.34, now 0.3
```

See also: [`fourth.pin`](cmd-fourth.md#fourth-pin).

## fourth.pin

```text
fourth.pin wheel=WHOLE at=NUMBER [tongue=WHOLE] [drum=TRUE] [high=NUMBER] [t=WHOLE]
```

Puts a pin in a wheel. The wheel goes one tooth a sixteenth, so the pin speaks once in each turn. A wheel holds 48.

Table: Arguments of fourth.pin

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `wheel` | whole number | Yes |  |  | The wheel: 1 on the left, 2 on the right. |
| `at` | number | Yes |  |  | Where it speaks, in sixteenths from the wheel's start. It may fall between two. |
| `tongue` | whole number | No |  |  | The lowest tongue is 0 and the highest 24, a semitone apart. |
| `drum` | true or false | No |  |  | `true` for a pin that lifts the hammer, not a tongue. |
| `high` | number | No |  |  | How high it stands, 0.04 to 0.4 mm. A higher pin bends its tongue further, and lifts the comb more. |
| `t` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

```spl alone
fourth.pin wheel=1 at=4 tongue=7 high=0.25
```

```result
song.labs: added a map
```

See also: [`fourth.move`](cmd-fourth.md#fourth-move), [`fourth.unpin`](cmd-fourth.md#fourth-unpin).

## fourth.play

```text
fourth.play
```

Lets the machine run on an engine of its own, at the song's tempo. The song is left as it is.

Needs: a browser that can play sound.

This command has no example here. It needs sound from a browser, and the machine that makes this page has none.

See also: [`fourth.stop`](cmd-fourth.md#fourth-stop), [`fourth.keep`](cmd-fourth.md#fourth-keep).

## fourth.print

```text
fourth.print [t=WHOLE]
```

Writes what the machine plays as notes on new tracks: the tongues on one, the hammer on another. Each is as late and as loud as the machine plays it, and a pin that misses writes nothing. It writes until both wheels are back where they began, 16 bars at most.

Table: Arguments of fourth.print

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

Needs: a pin that is heard, and room for two tracks.

This command has no example here. It asks the sound engine what will happen, and the machine that makes this page has none.

See also: [`fourth.keep`](cmd-fourth.md#fourth-keep).

## fourth.put

```text
fourth.put value=MAP [t=WHOLE]
```

Sets everything about the machine at once, pins too. Anything left out is as it comes.

Table: Arguments of fourth.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | map | Yes |  |  | The whole state, as `song.labs.fourth` holds it. |
| `t` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

```spl alone
fourth.put value={ low: 48, wheels: [{ teeth: 15, pins: [{ turn: 0, tongue: 7, high: 0.3 }] }] }
```

```result
song.labs: added a map
```

See also: [`fourth.use`](cmd-fourth.md#fourth-use), [`fourth.set`](cmd-fourth.md#fourth-set).

## fourth.set

```text
fourth.set control=TEXT [t=WHOLE] value=NUMBER
```

Sets one part of the machine by name: `comb.held` for the clamp, `comb.gap`, `comb.stiff`, `drive.fly`, `drive.error`, `drive.direct`, `hammer.spring`, `hammer.skin`, `hammer.pad`, `wheel1.teeth`, `wheel1.start`, the same for `wheel2`, and `low`, `felt`, `board` and `level`.

Table: Arguments of fourth.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `control` | string | Yes |  |  | The part, by its name. |
| `t` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |
| `value` | number | Yes |  |  | A number in that part's own unit. 1 is on and 0 is off. |

```spl alone
fourth.set control="comb.held" value=1
```

```result
song.labs: added a map
```

See also: [`fourth.use`](cmd-fourth.md#fourth-use).

## fourth.stop

```text
fourth.stop
```

Stops the machine. The steel rings on for a moment.

Needs: the machine running.

This command has no example here. It needs a machine that runs, and the one that makes this page has no sound.

See also: [`fourth.play`](cmd-fourth.md#fourth-play).

## fourth.unpin

```text
fourth.unpin wheel=WHOLE pin=WHOLE [t=WHOLE]
```

Takes one pin out of its wheel.

Table: Arguments of fourth.unpin

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `wheel` | whole number | Yes |  |  | The wheel: 1 on the left, 2 on the right. |
| `pin` | whole number | Yes |  |  | The pin, by its number, which it keeps while it is in the wheel. |
| `t` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

```spl alone
fourth.use value="tune"
fourth.unpin wheel=1 pin=1
```

```result
song.labs.fourth.wheels[0].pins length: was 20, now 19
```

See also: [`fourth.pin`](cmd-fourth.md#fourth-pin), [`fourth.bare`](cmd-fourth.md#fourth-bare).

## fourth.use

```text
fourth.use [value=TEXT] [t=WHOLE]
```

Puts in one of the three starts, with its pins and settings. If you had turned the volume down, the new one is down as far.

Table: Arguments of fourth.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | `tune`, `beat` or `three`. |
| `t` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

```spl alone
fourth.use value="beat"
```

```result
song.labs: added a map
```

See also: [`fourth.play`](cmd-fourth.md#fourth-play), [`fourth.bare`](cmd-fourth.md#fourth-bare).
