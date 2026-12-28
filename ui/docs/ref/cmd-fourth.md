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
| [`fourth.back`](#fourth-back) | Go back to the notes that the music box came with. |
| [`fourth.bare`](#fourth-bare) | Takes every pin out of one disc, or of all of them. |
| [`fourth.chain`](#fourth-chain) | Leads a chain from a part to an adder's second input. |
| [`fourth.choose`](#fourth-choose) | Sets the scale of the combs. |
| [`fourth.clear`](#fourth-clear) | Takes the machine out of the song. |
| [`fourth.keep`](#fourth-keep) | Adds the machine to the song as a new track, as its instrument. |
| [`fourth.notes`](#fourth-notes) | Set all the notes or steps of one turn. |
| [`fourth.place`](#fourth-place) | Moves a part to another wheel, another shaft or another side of the same wheel. |
| [`fourth.play`](#fourth-play) | Lets the machine run on an engine of its own, at the song's tempo. |
| [`fourth.plays`](#fourth-plays) | Play another track’s instrument, or leave the part its own sound. |
| [`fourth.print`](#fourth-print) | Writes what the machine plays as notes on new tracks: the combs on one, the hammers on another. |
| [`fourth.put`](#fourth-put) | Sets everything about the machine at once, its parts too. |
| [`fourth.set`](#fourth-set) | Sets one control of the machine by name: `drive.weight`, `drive.fly`, `drive.error` for the swing, `comb.held` for the clamp, `comb.gap`, `comb.stiff`, `felt`, `board`, and `level`. |
| [`fourth.sound`](#fourth-sound) | Chooses what a hammer strikes. |
| [`fourth.step`](#fourth-step) | Cuts a step in a hammer's cam. |
| [`fourth.stop`](#fourth-stop) | Stops the machine. |
| [`fourth.take`](#fourth-take) | Takes a part off the plate. |
| [`fourth.use`](#fourth-use) | Puts in one of the seven programs, with its parts and settings. |

## fourth.add

```text
fourth.add kind=TEXT [teeth=WHOLE] [what=TEXT] [by=WHOLE] [at=NUMBER] [on=WHOLE] [x=NUMBER] [y=NUMBER] [to=NUMBER] [far=NUMBER] [mesh=TRUE] [track=WHOLE]
```

Puts a new part on the plate, against a wheel, on its shaft, or free. If other teeth are in its way it goes round the wheel to the nearest place that is clear. Without a place it takes the first that is.

Table: Arguments of fourth.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `kind` | string | Yes |  |  | `gear`, `pins` for a disc, `cam` for a hammer, `cross` for a step wheel, `snail` for a chord cam, or `adder`. |
| `teeth` | whole number | No |  |  | How many teeth it has, 8 to 64. |
| `what` | string | No |  |  |  |
| `by` | whole number | No |  |  | The part that is to turn it. Their rims meet. |
| `at` | number | No |  |  | The direction it lies in from there, in degrees: 0 is right, 90 is down. |
| `on` | whole number | No |  |  | The part whose shaft it is to share, in place of `by`. |
| `x` | number | No |  |  | Millimetres from the left of the plate, to lay it down with nothing to turn it. |
| `y` | number | No |  |  | Millimetres from the top. |
| `to` | number | No |  |  | For a hammer, the direction its drum or bell lies in, in degrees. |
| `far` | number | No |  |  |  |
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

## fourth.back

```text
fourth.back [track=WHOLE]
```

Go back to the notes that the music box came with.

Table: Arguments of fourth.back

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

See also: [`fourth.add`](cmd-fourth.md#fourth-add), [`fourth.bare`](cmd-fourth.md#fourth-bare), [`fourth.chain`](cmd-fourth.md#fourth-chain).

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

## fourth.notes

```text
fourth.notes part=WHOLE value=LIST [length=WHOLE] [track=WHOLE]
```

Set all the notes or steps of one turn.

Table: Arguments of fourth.notes

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  |  |
| `value` | list | Yes |  |  | The value to set. |
| `length` | whole number | No |  |  |  |
| `track` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

See also: [`fourth.clear`](cmd-fourth.md#fourth-clear), [`fourth.keep`](cmd-fourth.md#fourth-keep), [`fourth.place`](cmd-fourth.md#fourth-place), [`fourth.play`](cmd-fourth.md#fourth-play).

## fourth.place

```text
fourth.place part=WHOLE [by=WHOLE] [at=NUMBER] [on=WHOLE] [x=NUMBER] [y=NUMBER] [to=NUMBER] [far=NUMBER] [mesh=TRUE] [track=WHOLE]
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
| `far` | number | No |  |  |  |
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

## fourth.plays

```text
fourth.plays part=WHOLE [plays=WHOLE] [note=WHOLE] [track=WHOLE]
```

Play another track’s instrument, or leave the part its own sound.

Table: Arguments of fourth.plays

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  |  |
| `plays` | whole number | No |  |  |  |
| `note` | whole number | No |  |  | A MIDI note: c4, or 60. |
| `track` | whole number | No |  |  | The track that has it as its instrument, counted from 0. Leave it out for the song's own. |

See also: [`fourth.place`](cmd-fourth.md#fourth-place), [`fourth.play`](cmd-fourth.md#fourth-play), [`fourth.print`](cmd-fourth.md#fourth-print), [`fourth.put`](cmd-fourth.md#fourth-put).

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

## fourth.step

```text
fourth.step part=WHOLE step=WHOLE [velocity=WHOLE] [length=NUMBER] [track=WHOLE]
```

Cuts a step in a hammer's cam. The cam lifts the hammer, and it falls at the step. A cam holds 8.

Table: Arguments of fourth.step

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  | The hammer, by its number. |
| `step` | whole number | Yes |  |  |  |
| `velocity` | whole number | No |  |  |  |
| `length` | number | No |  |  |  |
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
