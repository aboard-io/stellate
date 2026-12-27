# Fourth Hand commands

<!-- reference -->

The Fourth Hand is a clockwork that plays. A weight turns gears, and what the gears carry plucks steel combs and throws hammers. These commands build it and run it.

[The Fourth Hand](#lab:fourth-hand) is in the song, or it is a track's instrument.

One tooth goes by in each sixteenth at the first wheel, which is part 1 and has 16 teeth. So a part with 12 teeth turns once in 12 sixteenths, whatever stands between. Each new part has the next number, and keeps it.

A comb gives when a pin lifts it. A quiet pin at the same moment then bends its tine less, or misses it. `fourth.set control="comb.held" value=1` clamps the combs, and the lost notes come back.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`fourth.add`](#fourth-add) | Puts a new part on the plate, against a wheel, on its shaft, or free. |
| [`fourth.bare`](#fourth-bare) | Takes every pin out of one disc, or of all of them. |
| [`fourth.chain`](#fourth-chain) | Leads a chain from a part to an adder's second input. |
| [`fourth.choose`](#fourth-choose) | Sets the scale of the combs. |
| [`fourth.clear`](#fourth-clear) | Takes the machine out of the song. |
| [`fourth.keep`](#fourth-keep) | Adds the machine to the song as a new track, as its instrument. |
| [`fourth.move`](#fourth-move) | Moves a pin round its disc, across it to another tine, or makes it higher or lower. |
| [`fourth.pin`](#fourth-pin) | Puts a pin in a disc. |
| [`fourth.place`](#fourth-place) | Moves a part to another wheel, another shaft or another side of the same wheel. |
| [`fourth.play`](#fourth-play) | Lets the machine run on an engine of its own, at the song's tempo. |
| [`fourth.print`](#fourth-print) | Writes what the machine plays as notes on new tracks: the combs on one, the hammers on another. |
| [`fourth.put`](#fourth-put) | Sets everything about the machine at once, its parts too. |
| [`fourth.restep`](#fourth-restep) | Moves a step of a cam, or makes it deeper or shallower. |
| [`fourth.set`](#fourth-set) | Sets one control of the machine by name: `drive.weight`, `drive.fly`, `drive.error` for the swing, `comb.held` for the clamp, `comb.gap`, `comb.stiff`, `felt`, `board`, and `level`. |
| [`fourth.sound`](#fourth-sound) | Chooses what a hammer strikes. |
| [`fourth.stairs`](#fourth-stairs) | Sets the stairs of a chord cam. |
| [`fourth.step`](#fourth-step) | Cuts a step in a hammer's cam. |
| [`fourth.stop`](#fourth-stop) | Stops the machine. |
| [`fourth.take`](#fourth-take) | Takes a part off the plate. |
| [`fourth.unpin`](#fourth-unpin) | Takes one pin out of its disc. |
| [`fourth.unstep`](#fourth-unstep) | Takes a step out of a cam, so the hammer no longer falls there. |
| [`fourth.use`](#fourth-use) | Puts in one of the seven programs, with its parts and settings. |

## fourth.add

```text
fourth.add kind=TEXT [teeth=WHOLE] [by=WHOLE] [at=NUMBER] [on=WHOLE] [x=NUMBER] [y=NUMBER] [to=NUMBER] [mesh=TRUE] [track=WHOLE]
```

Puts a new part on the plate, against a wheel, on its shaft, or free. If other teeth are in its way it goes round the wheel to the nearest place that is clear. Without a place it takes the first that is.

Table: Arguments of fourth.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `kind` | string | Yes |  |  | `gear`, `pins` for a disc, `cam` for a hammer, `cross` for a step wheel, `snail` for a chord cam, or `adder`. |
| `teeth` | whole number | No |  |  | How many teeth it has, 8 to 64. |
| `by` | whole number | No |  |  | The part that is to turn it. Their rims meet. |
| `at` | number | No |  |  | The direction it lies in from there, in degrees: 0 is right, 90 is down. |
| `on` | whole number | No |  |  | The part whose shaft it is to share, in place of `by`. |
| `x` | number | No |  |  | Millimetres from the left of the plate, to lay it down with nothing to turn it. |
| `y` | number | No |  |  | Millimetres from the top. |
| `to` | number | No |  |  | For a hammer, the direction its drum or bell lies in, in degrees. |
| `mesh` | true or false | No |  |  |  |
| `track` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

> **Note:** A plate holds 16 parts. Of these, 4 can be discs, 4 hammers, 2 step wheels, 2 adders and 1 a chord cam.

```spl alone
fourth.use value="empty"
fourth.add kind="gear" teeth=24 by=1 at=41
fourth.add kind="pins" teeth=12 by=2 at=84
```

```result
song.labs.fourth.next: was 3, now 4
song.labs.fourth.parts length: was 1, now 2
```

See also: [`fourth.place`](cmd-fourth.md#fourth-place), [`fourth.take`](cmd-fourth.md#fourth-take).

## fourth.bare

```text
fourth.bare [part=WHOLE] [track=WHOLE]
```

Takes every pin out of one disc, or of all of them.

Table: Arguments of fourth.bare

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | No |  |  | The disc, by its number. Leave it out for all. |
| `track` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

```spl alone
fourth.use value="lullaby"
fourth.bare
```

```result
song.labs.fourth.parts[2].pins length: was 9, now 0
song.labs.fourth.parts[3].pins length: was 12, now 0
```

See also: [`fourth.pin`](cmd-fourth.md#fourth-pin).

## fourth.chain

```text
fourth.chain part=WHOLE [from=WHOLE] [track=WHOLE]
```

Leads a chain from a part to an adder's second input. The adder turns by half of each of its two inputs, so two nearly equal speeds drift slowly.

Table: Arguments of fourth.chain

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  | The adder, by its number. |
| `from` | whole number | No |  |  | The part the chain comes from. Leave it out to take the chain off. |
| `track` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

```spl alone
fourth.use value="apart"
fourth.chain part=5
```

```result
song.labs.fourth.parts[3].chain: removed
```

See also: [`fourth.add`](cmd-fourth.md#fourth-add).

## fourth.choose

```text
fourth.choose control=TEXT [value=TEXT] [track=WHOLE]
```

Sets the scale of the combs. Every pin keeps its tine, and the tine takes the note of the new scale.

Table: Arguments of fourth.choose

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `control` | string | Yes |  |  | `scale`. |
| `value` | string | No |  |  | A scale's name, such as `MINOR`. |
| `track` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

```spl alone
fourth.use value="lullaby"
fourth.choose control="scale" value="MINOR"
```

```result
song.labs.fourth.scale: was "MAJOR", now "MINOR"
```

See also: [`fourth.set`](cmd-fourth.md#fourth-set).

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
fourth.move part=WHOLE pin=WHOLE [turn=NUMBER] [tongue=WHOLE] [high=NUMBER] [track=WHOLE]
```

Moves a pin round its disc, across it to another tine, or makes it higher or lower. What is left out stays as it is.

Table: Arguments of fourth.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  | The disc, by its number. |
| `pin` | whole number | Yes |  |  | The pin, by its number, which it keeps while it is in the disc. |
| `turn` | number | No |  |  | Where on the turn, from 0 to 1. |
| `tongue` | whole number | No |  |  | The tine. The lowest is 0 and the highest 24, a step of the scale apart. |
| `high` | number | No |  |  | How high it stands, 0.04 to 0.4 mm. A higher pin plays louder, and lifts the comb more. |
| `track` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

```spl alone
fourth.use value="empty"
fourth.add kind="pins" teeth=16
fourth.move part=2 pin=1 tongue=9 high=0.3
```

```result
song.labs.fourth.parts[0].pins[0].tongue: was 0, now 9
```

See also: [`fourth.pin`](cmd-fourth.md#fourth-pin).

## fourth.pin

```text
fourth.pin part=WHOLE turn=NUMBER [tongue=WHOLE] [high=NUMBER] [track=WHOLE]
```

Puts a pin in a disc. It plays once in each turn. A disc holds 48.

Table: Arguments of fourth.pin

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  | The disc, by its number. |
| `turn` | number | Yes |  |  | Where on the turn, from 0 to 1. |
| `tongue` | whole number | No |  |  | The tine. The lowest is 0 and the highest 24, a step of the scale apart. |
| `high` | number | No |  |  | How high it stands, 0.04 to 0.4 mm. A higher pin plays louder, and lifts the comb more. |
| `track` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

```spl alone
fourth.use value="empty"
fourth.add kind="pins" teeth=16
fourth.pin part=2 turn=0.625 tongue=7 high=0.25
```

```result
song.labs.fourth.parts[0].next: was 5, now 6
song.labs.fourth.parts[0].pins length: was 4, now 5
```

See also: [`fourth.move`](cmd-fourth.md#fourth-move), [`fourth.unpin`](cmd-fourth.md#fourth-unpin).

## fourth.place

```text
fourth.place part=WHOLE [by=WHOLE] [at=NUMBER] [on=WHOLE] [x=NUMBER] [y=NUMBER] [to=NUMBER] [mesh=TRUE] [track=WHOLE]
```

Moves a part to another wheel, another shaft or another side of the same wheel. The parts it turns go with it.

Table: Arguments of fourth.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  | The part, by its number. |
| `by` | whole number | No |  |  | The part that is to turn it. Their rims meet. |
| `at` | number | No |  |  | The direction it lies in from there, in degrees: 0 is right, 90 is down. |
| `on` | whole number | No |  |  | The part whose shaft it is to share, in place of `by`. |
| `x` | number | No |  |  | Millimetres from the left of the plate, to lay it down with nothing to turn it. |
| `y` | number | No |  |  | Millimetres from the top. |
| `to` | number | No |  |  | For a hammer, the direction its drum or bell lies in, in degrees. |
| `mesh` | true or false | No |  |  |  |
| `track` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

```spl alone
fourth.use value="empty"
fourth.add kind="gear" teeth=24 by=1 at=41
fourth.place part=2 by=1 at=70
```

```result
song.labs.fourth.parts[0].at: was 41, now 70
```

See also: [`fourth.add`](cmd-fourth.md#fourth-add).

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
fourth.print [track=WHOLE]
```

Writes what the machine plays as notes on new tracks: the combs on one, the hammers on another. Each is as late and as loud as the machine plays it, and a pin that misses writes nothing. It writes until every wheel is back where it began, 16 bars at most.

Table: Arguments of fourth.print

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

Needs: a pin that is heard, and room for two tracks.

This command has no example here. It asks the sound engine for its result, and the machine that makes this page has none.

See also: [`fourth.keep`](cmd-fourth.md#fourth-keep).

## fourth.put

```text
fourth.put value=MAP [track=WHOLE]
```

Sets everything about the machine at once, its parts too. Anything left out is as it comes.

Table: Arguments of fourth.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | map | Yes |  |  | The whole state, as `song.labs.fourth` holds it. |
| `track` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

```spl alone
fourth.put value={ scale: "MINOR", parts: [{ id: 2, kind: "pins", teeth: 15, by: 1, at: 45, low: 48, pins: [{ id: 1, turn: 0, tongue: 7, high: 0.3 }] }] }
```

```result
song.labs: added a map
```

See also: [`fourth.use`](cmd-fourth.md#fourth-use), [`fourth.set`](cmd-fourth.md#fourth-set).

## fourth.restep

```text
fourth.restep part=WHOLE step=WHOLE [turn=NUMBER] [high=NUMBER] [track=WHOLE]
```

Moves a step of a cam, or makes it deeper or shallower. What is left out stays as it is.

Table: Arguments of fourth.restep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  | The hammer, by its number. |
| `step` | whole number | Yes |  |  | The step, by its number, which it keeps while it is in the cam. |
| `turn` | number | No |  |  | Where on the turn, from 0 to 1. |
| `high` | number | No |  |  | How far the hammer falls, 0.04 to 0.4 mm. A longer fall hits harder and is heavier to lift. |
| `track` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

```spl alone
fourth.use value="empty"
fourth.add kind="cam" teeth=16 by=1 at=60
fourth.restep part=2 step=1 turn=0.25
```

```result
song.labs.fourth.parts[0].falls[0].turn: was 0, now 0.25
```

See also: [`fourth.step`](cmd-fourth.md#fourth-step).

## fourth.set

```text
fourth.set control=TEXT [track=WHOLE] value=NUMBER
```

Sets one control of the machine by name: `drive.weight`, `drive.fly`, `drive.error` for the swing, `comb.held` for the clamp, `comb.gap`, `comb.stiff`, `felt`, `board`, and `level`. A part's own are `g` and its number, as in `g2.teeth` and `g3.low`.

Table: Arguments of fourth.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `control` | string | Yes |  |  | The control, by its name. |
| `track` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |
| `value` | number | Yes |  |  | A number in that control's own unit. 1 is on and 0 is off. |

```spl alone
fourth.use value="lullaby"
fourth.set control="comb.held" value=1
```

```result
song.labs.fourth.comb.held: was 0, now 1
```

See also: [`fourth.use`](cmd-fourth.md#fourth-use).

## fourth.sound

```text
fourth.sound part=WHOLE [value=TEXT] [track=WHOLE]
```

Chooses what a hammer strikes.

Table: Arguments of fourth.sound

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  | The hammer, by its number. |
| `value` | string | No |  |  | `drum`, `bell` or `block`. |
| `track` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

```spl alone
fourth.use value="empty"
fourth.add kind="cam" teeth=16 by=1 at=60
fourth.sound part=2 value="bell"
```

```result
song.labs.fourth.parts[0].what: was "drum", now "bell"
song.labs.fourth.parts[0].hz: was 62, now 523
```

See also: [`fourth.step`](cmd-fourth.md#fourth-step).

## fourth.stairs

```text
fourth.stairs part=WHOLE value=TEXT [track=WHOLE]
```

Sets the stairs of a chord cam. Every comb leans on them, so each stair moves all the pins to other notes of the scale.

Table: Arguments of fourth.stairs

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  | The chord cam, by its number. |
| `value` | string | Yes |  |  | 2 to 8 numbers from -12 to 12, each a move in steps of the scale. |
| `track` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

```spl alone
fourth.use value="empty"
fourth.add kind="snail" teeth=32
fourth.stairs part=2 value="0 -2 -4 -3"
```

```result
song.labs.fourth.parts[0].stairs[1]: was 3, now -2
song.labs.fourth.parts[0].stairs[2]: was 4, now -4
song.labs.fourth.parts[0].stairs[3]: was 2, now -3
```

See also: [`fourth.add`](cmd-fourth.md#fourth-add).

## fourth.step

```text
fourth.step part=WHOLE turn=NUMBER [high=NUMBER] [track=WHOLE]
```

Cuts a step in a hammer's cam. The cam lifts the hammer, and it falls at the step. A cam holds 8.

Table: Arguments of fourth.step

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  | The hammer, by its number. |
| `turn` | number | Yes |  |  | Where on the turn, from 0 to 1. |
| `high` | number | No |  |  | How far the hammer falls, 0.04 to 0.4 mm. A longer fall hits harder and is heavier to lift. |
| `track` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

```spl alone
fourth.use value="empty"
fourth.add kind="cam" teeth=16 by=1 at=60
fourth.step part=2 turn=0.5 high=0.2
```

```result
song.labs.fourth.parts[0].next: was 2, now 3
song.labs.fourth.parts[0].falls length: was 1, now 2
```

See also: [`fourth.restep`](cmd-fourth.md#fourth-restep), [`fourth.unstep`](cmd-fourth.md#fourth-unstep).

## fourth.stop

```text
fourth.stop
```

Stops the machine. The steel rings on for a moment.

Needs: the machine running.

This command has no example here. It needs a machine that runs, and the one that makes this page has no sound.

See also: [`fourth.play`](cmd-fourth.md#fourth-play).

## fourth.take

```text
fourth.take part=WHOLE [track=WHOLE]
```

Takes a part off the plate. The parts it turned stay where they are, and stop.

Table: Arguments of fourth.take

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  | The part, by its number. |
| `track` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

```spl alone
fourth.use value="lullaby"
fourth.take part=2
```

```result
song.labs.fourth.parts length: was 7, now 6
```

See also: [`fourth.add`](cmd-fourth.md#fourth-add).

## fourth.unpin

```text
fourth.unpin part=WHOLE pin=WHOLE [track=WHOLE]
```

Takes one pin out of its disc.

Table: Arguments of fourth.unpin

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  | The disc, by its number. |
| `pin` | whole number | Yes |  |  | The pin, by its number, which it keeps while it is in the disc. |
| `track` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

```spl alone
fourth.use value="empty"
fourth.add kind="pins" teeth=16
fourth.unpin part=2 pin=1
```

```result
song.labs.fourth.parts[0].pins length: was 4, now 3
```

See also: [`fourth.pin`](cmd-fourth.md#fourth-pin), [`fourth.bare`](cmd-fourth.md#fourth-bare).

## fourth.unstep

```text
fourth.unstep part=WHOLE step=WHOLE [track=WHOLE]
```

Takes a step out of a cam, so the hammer no longer falls there.

Table: Arguments of fourth.unstep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  | The hammer, by its number. |
| `step` | whole number | Yes |  |  | The step, by its number, which it keeps while it is in the cam. |
| `track` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

```spl alone
fourth.use value="empty"
fourth.add kind="cam" teeth=16 by=1 at=60
fourth.unstep part=2 step=1
```

```result
song.labs.fourth.parts[0].falls length: was 1, now 0
```

See also: [`fourth.step`](cmd-fourth.md#fourth-step).

## fourth.use

```text
fourth.use [value=TEXT] [track=WHOLE]
```

Puts in one of the seven programs, with its parts and settings. If you had turned the volume down, the new one is down as far.

Table: Arguments of fourth.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | `lullaby`, `tune`, `beat`, `three`, `apart`, `five` or `empty`. |
| `track` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

```spl alone
fourth.use value="beat"
```

```result
song.labs: added a map
```

See also: [`fourth.play`](cmd-fourth.md#fourth-play), [`fourth.add`](cmd-fourth.md#fourth-add).
