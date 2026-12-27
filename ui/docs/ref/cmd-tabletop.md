# Table commands

<!-- reference -->

The Table is a floor for things that act on each other: by strings, belts, wind and knocks. These commands put them there, tie them and play them.

One track of a song can have [the Room](#room). What the track plays goes in at one end, through whatever it is led through, and out to the song.

A thing is named by its `slot`, which it keeps for as long as it stands there. In the start called `first`, slot 0 is the way in, 1 the fan and 2 the way out.

Toothed wheels that touch turn each other. The start called `drums` is a drum machine made of such wheels: slot 0 is the spring drive, and each other slot a wheel whose pegs lift one hammer.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`tabletop.add`](#tabletop-add) | Stands a thing on the Table at the nearest place with room for it, and leads it to the way out if there is one. |
| [`tabletop.bars`](#tabletop-bars) | Sets how often everything goes back to where it was put. |
| [`tabletop.bring`](#tabletop-bring) | Stands all the things of a starting table beside what is on the Table already. |
| [`tabletop.carry`](#tabletop-carry) | Moves what lies on a piano's strings, along its string or to another. |
| [`tabletop.choose`](#tabletop-choose) | Gives the notes of the track to this thing. |
| [`tabletop.clip`](#tabletop-clip) | Keeps one lap of the tape, as a television reads it by its head, as a clip of 64 pictures in the song's film. |
| [`tabletop.cloth`](#tabletop-cloth) | Lays a cloth on the Table, or takes it off. |
| [`tabletop.finger`](#tabletop-finger) | Rests a finger on a string of a piano. |
| [`tabletop.forget`](#tabletop-forget) | Forgets moves that were kept, of one dial, of one thing, or all of them. |
| [`tabletop.from`](#tabletop-from) | Chooses whether the track's own sound is played into the Table, or only its notes. |
| [`tabletop.gather`](#tabletop-gather) | Take away what was thrown. |
| [`tabletop.gesture`](#tabletop-gesture) | Keeps the moves of a dial with their places in the song, so that they are made again each time. |
| [`tabletop.hit`](#tabletop-hit) | A hammer in your hand, on an instrument. Hold longer to hit harder. |
| [`tabletop.inTime`](#tabletop-intime) | Puts the tape and the clockwork on the song’s clock, and the loop at the nearest whole bars. |
| [`tabletop.lay`](#tabletop-lay) | Lays something on a piano's strings, or stands it between them. |
| [`tabletop.learn`](#tabletop-learn) | Pegs the wheels with one bar of a drum track. |
| [`tabletop.level`](#tabletop-level) | Sets how loud the whole Table is. |
| [`tabletop.lift`](#tabletop-lift) | Takes one thing off a piano's strings, or all of them. |
| [`tabletop.light`](#tabletop-light) | Sets how bright the lamp over the Table is. |
| [`tabletop.make`](#tabletop-make) | Give a part of an instrument another material: a wooden bell, a glass bar, gut strings. You see it and hear it. |
| [`tabletop.mend`](#tabletop-mend) | New strings, new felt, three legs, a whole board, and paper without a tear. |
| [`tabletop.mic`](#tabletop-mic) | Moves one of the two microphones. |
| [`tabletop.move`](#tabletop-move) | Moves a thing. |
| [`tabletop.off`](#tabletop-off) | Takes the Table off its track, with everything on it. |
| [`tabletop.pattern`](#tabletop-pattern) | Puts the drum pattern of a kind of music on the peg wheels. |
| [`tabletop.pegs`](#tabletop-pegs) | Sets the pegs of several wheels at once, and how many steps each has. |
| [`tabletop.pin`](#tabletop-pin) | Puts a peg into a wheel at a step. |
| [`tabletop.pins`](#tabletop-pins) | Sets all of a wheel's pegs at once. |
| [`tabletop.place`](#tabletop-place) | Puts many things and microphones where they are to stand, all at once and as one step to undo. |
| [`tabletop.pluck`](#tabletop-pluck) | Plucks a string of a piano with a finger. |
| [`tabletop.pour`](#tabletop-pour) | Pours water at one place on the Table at the start of each round. |
| [`tabletop.preset`](#tabletop-preset) | Sets all the dials of a thing at once. |
| [`tabletop.print`](#tabletop-print) | Writes what a thing strikes in one round as notes, each at its own place and as hard as it was struck, on a new track. |
| [`tabletop.printAll`](#tabletop-printall) | Writes what every hammer strikes in one round as notes on a new drum track, each at its own place and as hard as it was struck. |
| [`tabletop.read`](#tabletop-read) | The things, the strings between them and what is not in time; with a name, the dials of that thing. |
| [`tabletop.roll`](#tabletop-roll) | Cut a paper roll for the piano out of a track’s notes, or a file’s. The piano then plays it by itself. |
| [`tabletop.room`](#tabletop-room) | How large the room is, what its walls are made of, and how much of it is heard. |
| [`tabletop.scars`](#tabletop-scars) | The song begins with the piano as it is now. |
| [`tabletop.set`](#tabletop-set) | Sets one dial of a thing. |
| [`tabletop.shift`](#tabletop-shift) | Moves a toothed wheel and every wheel that turns with it, so the train stays together. |
| [`tabletop.slide`](#tabletop-slide) | Slides a peg round its wheel, earlier or later. |
| [`tabletop.string`](#tabletop-string) | Sets how much of the sound a string carries. |
| [`tabletop.take`](#tabletop-take) | Takes a thing off the Table. |
| [`tabletop.tear`](#tabletop-tear) | Tear a hole in the paper: every note under it plays at once. Torn right across, the roll ends there. |
| [`tabletop.throw`](#tabletop-throw) | Drag it over the room and let go, or throw it. Tap: at what is chosen. |
| [`tabletop.tie`](#tabletop-tie) | Draws a string that leads the sound of one thing into another, or a belt between two that turn. |
| [`tabletop.turn`](#tabletop-turn) | Turns a thing where it stands. |
| [`tabletop.unpin`](#tabletop-unpin) | Takes the peg out of a wheel at a step. |
| [`tabletop.unroll`](#tabletop-unroll) | Take the paper out of the piano. |
| [`tabletop.untie`](#tabletop-untie) | Takes a string or a belt off. |
| [`tabletop.use`](#tabletop-use) | Puts [the Room](#room) on a track, with a few things on it to start from. |
| [`tabletop.wear`](#tabletop-wear) | Say how worn the piano is when the song begins: a string, a hammer, a damper, a leg, the board. |

## tabletop.add

```text
tabletop.add kind=TEXT [x=NUMBER] [y=NUMBER] [turn=NUMBER] [track=WHOLE]
```

Stands a thing on the Table at the nearest place with room for it, and leads it to the way out if there is one.

Table: Arguments of tabletop.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `kind` | string | Yes |  |  | Which thing, such as `fan`. The guide to things lists them. |
| `x` | number | No |  |  | Centimetres to the right of the middle. |
| `y` | number | No |  |  | Centimetres towards you from the middle. |
| `turn` | number | No |  |  | Which way it looks, in degrees. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0
tabletop.add kind="fan" x=60 y=0
```

```result
song.tracks[0].host.state.things length: was 3, now 4
song.tracks[0].host.state.strings length: was 2, now 3
song.tracks[0].host.state.chosen: was 1, now 3
```

See also: [`tabletop.tie`](cmd-tabletop.md#tabletop-tie), [`tabletop.take`](cmd-tabletop.md#tabletop-take).

## tabletop.bars

```text
tabletop.bars value=WHOLE [track=WHOLE]
```

Sets how often everything goes back to where it was put. This is what makes a song the same each time it is played.

Table: Arguments of tabletop.bars

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 1, 2, 4, 8, 16, 32 or 64 bars. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0
tabletop.bars value=8
```

```result
song.tracks[0].host.state.bars: was 4, now 8
```

See also: [`tabletop.add`](cmd-tabletop.md#tabletop-add), [`tabletop.bring`](cmd-tabletop.md#tabletop-bring), [`tabletop.carry`](cmd-tabletop.md#tabletop-carry).

## tabletop.bring

```text
tabletop.bring preset=TEXT [track=WHOLE]
```

Stands all the things of a starting table beside what is on the Table already. This is how the clockwork drum machine joins other things.

Table: Arguments of tabletop.bring

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `preset` | string | Yes |  |  | The starting table, such as `drums`. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0
tabletop.bring preset="drums"
```

```result
song.tracks[0].host.state.things length: was 3, now 10
song.tracks[0].host.state.chosen: was 1, now 3
```

See also: [`tabletop.use`](cmd-tabletop.md#tabletop-use), [`tabletop.shift`](cmd-tabletop.md#tabletop-shift).

## tabletop.carry

```text
tabletop.carry slot=WHOLE one=WHOLE [key=NUMBER] [along=NUMBER] [track=WHOLE]
```

Moves what lies on a piano's strings, along its string or to another.

Table: Arguments of tabletop.carry

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | Which piano. |
| `one` | whole number | Yes |  |  | Which of the things that lie there, counted from 0. |
| `key` | number | No |  |  | Over which note, 36 to 84. |
| `along` | number | No |  |  | How far along the string, in percent of its length from the keys: 18 to 96. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with something on a piano's strings. Changes: the piano.

```spl alone
tabletop.use track=0 preset="piano-prepared"
tabletop.carry slot=0 one=0 along=40
```

```result
song.tracks[0].host.state.things[0].lies[0][2]: was 31, now 40
```

See also: [`tabletop.lay`](cmd-tabletop.md#tabletop-lay), [`tabletop.lift`](cmd-tabletop.md#tabletop-lift).

## tabletop.choose

```text
tabletop.choose slot=WHOLE|TEXT [track=WHOLE]
```

Gives the notes of the track to this thing.

Table: Arguments of tabletop.choose

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The thing's place in the list, as `song.tracks[t].host.state.things` has it. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0
tabletop.choose slot=1
```

The song does not change.

See also: [`tabletop.bring`](cmd-tabletop.md#tabletop-bring), [`tabletop.carry`](cmd-tabletop.md#tabletop-carry), [`tabletop.clip`](cmd-tabletop.md#tabletop-clip), [`tabletop.cloth`](cmd-tabletop.md#tabletop-cloth).

## tabletop.clip

```text
tabletop.clip slot=WHOLE|TEXT [to=WHOLE]
```

Keeps one lap of the tape, as a television reads it by its head, as a clip of 64 pictures in the song's film.

Table: Arguments of tabletop.clip

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The television's place in the list, as `song.tracks[t].host.state.things` has it. |
| `to` | whole number | No |  |  | The scene of the film, counted from 1. Leave it out for the first. |

Needs: a television that reads the tape by a head, a recorded loop that plays, and a page with a screen. Changes: the film: a clip more in the scene.

```spl alone
tabletop.use track=0 preset="videotape"
tabletop.set slot=3 key="HEAD" value=50
```

```result
song.tracks[0].host.state.things[3].set.HEAD: was 25, now 50
```

See also: [`tapeTable.record`](cmd-loop.md#tapetable-record).

## tabletop.cloth

```text
tabletop.cloth [value=TRUE] [track=WHOLE]
```

Lays a cloth on the Table, or takes it off. With a cloth no knock goes from one thing to another.

Table: Arguments of tabletop.cloth

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | true or false | No |  |  | `true` or `false`. Leave it out to change it over. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0
tabletop.cloth value=true
```

```result
song.tracks[0].host.state.cloth: was 0, now 1
```

See also: [`tabletop.choose`](cmd-tabletop.md#tabletop-choose), [`tabletop.clip`](cmd-tabletop.md#tabletop-clip), [`tabletop.finger`](cmd-tabletop.md#tabletop-finger), [`tabletop.forget`](cmd-tabletop.md#tabletop-forget).

## tabletop.finger

```text
tabletop.finger slot=WHOLE key=WHOLE along=NUMBER [press=NUMBER] [track=WHOLE]
```

Rests a finger on a string of a piano. It stops the string, or leaves an overtone where the finger is on a half or a third of it. The song does not change.

Table: Arguments of tabletop.finger

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | Which piano. |
| `key` | whole number | Yes |  |  | Which note, 36 to 84. |
| `along` | number | Yes |  |  | How far along the string, 1 to 100. |
| `press` | number | No |  |  | How firmly, 1 to 100. `0` lifts the finger. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with a piano on it. Changes: nothing.

```spl alone
tabletop.use track=0 preset="piano-prepared"
tabletop.finger slot=0 key=48 along=50
```

The song does not change.

See also: [`tabletop.pluck`](cmd-tabletop.md#tabletop-pluck).

## tabletop.forget

```text
tabletop.forget [slot=WHOLE] [key=TEXT] [track=WHOLE]
```

Forgets moves that were kept, of one dial, of one thing, or all of them.

Table: Arguments of tabletop.forget

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The thing's place in the list, as `song.tracks[t].host.state.things` has it. Leave it out for all. |
| `key` | string | No |  |  | The dial's name. Leave it out for all of the thing's dials. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0
tabletop.gesture slot=1 key="SPEED" list=[0,20,16,80]
tabletop.forget
```

```result
song.tracks[0].host.state.gestures: removed
```

See also: [`tabletop.gesture`](cmd-tabletop.md#tabletop-gesture).

## tabletop.from

```text
tabletop.from value=TEXT [track=WHOLE]
```

Chooses whether the track's own sound is played into the Table, or only its notes.

Table: Arguments of tabletop.from

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | `TRACK` for its sound, `KEYS` for its notes alone. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0
tabletop.from value="KEYS"
```

```result
song.tracks[0].host.state.from: was "TRACK", now "KEYS"
```

See also: [`tabletop.choose`](cmd-tabletop.md#tabletop-choose).

## tabletop.gather

```text
tabletop.gather [one=WHOLE] [track=WHOLE]
```

Take away what was thrown.

Table: Arguments of tabletop.gather

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `one` | whole number | No |  |  |  |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`tabletop.forget`](cmd-tabletop.md#tabletop-forget), [`tabletop.from`](cmd-tabletop.md#tabletop-from), [`tabletop.gesture`](cmd-tabletop.md#tabletop-gesture), [`tabletop.hit`](cmd-tabletop.md#tabletop-hit).

## tabletop.gesture

```text
tabletop.gesture slot=WHOLE|TEXT key=TEXT list=LIST [track=WHOLE]
```

Keeps the moves of a dial with their places in the song, so that they are made again each time. Moves kept before between the first and the last place are replaced.

Table: Arguments of tabletop.gesture

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The thing's place in the list, as `song.tracks[t].host.state.things` has it. |
| `key` | string | Yes |  |  | The dial's name in capitals. |
| `list` | list | Yes |  |  | Places and values by turns: a place in sixteenths from the start of the song, then the dial from 0 to 100. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0
tabletop.gesture slot=1 key="SPEED" list=[0,20,16,80,32,20]
```

```result
song.tracks[0].host.state.gestures: added [[1,"SPEED",[0,20,16,80,32,20]]]
```

See also: [`tabletop.forget`](cmd-tabletop.md#tabletop-forget).

## tabletop.hit

```text
tabletop.hit slot=WHOLE [part=WHOLE] [along=NUMBER] [how=NUMBER] [track=WHOLE]
```

A hammer in your hand, on an instrument. Hold longer to hit harder.

Table: Arguments of tabletop.hit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  |  |
| `part` | whole number | No |  |  |  |
| `along` | number | No |  |  |  |
| `how` | number | No |  |  |  |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`tabletop.gather`](cmd-tabletop.md#tabletop-gather), [`tabletop.gesture`](cmd-tabletop.md#tabletop-gesture), [`tabletop.inTime`](cmd-tabletop.md#tabletop-intime), [`tabletop.lay`](cmd-tabletop.md#tabletop-lay).

## tabletop.inTime

```text
tabletop.inTime
```

Puts the tape and the clockwork on the song’s clock, and the loop at the nearest whole bars.

See also: [`tabletop.gesture`](cmd-tabletop.md#tabletop-gesture), [`tabletop.hit`](cmd-tabletop.md#tabletop-hit), [`tabletop.lay`](cmd-tabletop.md#tabletop-lay), [`tabletop.learn`](cmd-tabletop.md#tabletop-learn).

## tabletop.lay

```text
tabletop.lay slot=WHOLE what=TEXT key=NUMBER along=NUMBER [track=WHOLE]
```

Lays something on a piano's strings, or stands it between them. A piano holds twelve.

Table: Arguments of tabletop.lay

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | Which piano. |
| `what` | string | Yes |  |  | `bolt`, `screw`, `eraser`, `felt`, `coin`, `paper`, `chain` or `ball`. |
| `key` | number | Yes |  |  | Over which note, 36 to 84. |
| `along` | number | Yes |  |  | How far along the string, in percent of its length from the keys: 18 to 96. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with a piano on it. Changes: the piano.

```spl alone
tabletop.use track=0 preset="piano-prepared"
tabletop.lay slot=0 what="coin" key=67 along=45
```

```result
song.tracks[0].host.state.things[0].lies length: was 2, now 3
```

See also: [`tabletop.carry`](cmd-tabletop.md#tabletop-carry), [`tabletop.lift`](cmd-tabletop.md#tabletop-lift).

## tabletop.learn

```text
tabletop.learn from=WHOLE [bar=WHOLE] [track=WHOLE]
```

Pegs the wheels with one bar of a drum track. How hard and how early each note is comes along.

Table: Arguments of tabletop.learn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | whole number | Yes |  |  | The drum track, counted from 0. |
| `bar` | whole number | No |  |  | Which bar of its pattern, counted from 0. The first if you leave it out. |
| `track` | whole number | No |  |  | The drum track, counted from 0. |

Needs: a Table with a peg wheel, and a drum track with notes. Changes: the wheels.

```spl alone
track.select track=0
for s in [0, 7, 10]
  drum.hit pad=0 step=s
end
tabletop.use track=1 preset="drums"
tabletop.learn from=0
```

```result
song.tracks[1].host.state.things[0].set.BEAT: was 22, now 0
song.tracks[1].host.state.things[1].set.GEAR: added 71.4
song.tracks[1].host.state.things[1].set.HAMMER: added 100
song.tracks[1].host.state.things[1].pins length: was 4, now 3
and 12 more changes
```

See also: [`tabletop.pattern`](cmd-tabletop.md#tabletop-pattern), [`tabletop.printAll`](cmd-tabletop.md#tabletop-printall).

## tabletop.level

```text
tabletop.level value=NUMBER [track=WHOLE]
```

Sets how loud the whole Table is.

Table: Arguments of tabletop.level

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | A percentage, from 0 to 200. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0
tabletop.level value=80
```

```result
song.tracks[0].host.state.level: was 100, now 80
```

See also: [`tabletop.lay`](cmd-tabletop.md#tabletop-lay), [`tabletop.learn`](cmd-tabletop.md#tabletop-learn), [`tabletop.lift`](cmd-tabletop.md#tabletop-lift), [`tabletop.light`](cmd-tabletop.md#tabletop-light).

## tabletop.lift

```text
tabletop.lift slot=WHOLE [one=WHOLE] [track=WHOLE]
```

Takes one thing off a piano's strings, or all of them. The string is a piano's again.

Table: Arguments of tabletop.lift

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | Which piano. |
| `one` | whole number | No |  |  | Which of the things that lie there, counted from 0. Leave it out for all of them. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with something on a piano's strings. Changes: the piano.

```spl alone
tabletop.use track=0 preset="piano-prepared"
tabletop.lift slot=0 one=0
```

```result
song.tracks[0].host.state.things[0].lies length: was 2, now 1
```

See also: [`tabletop.lay`](cmd-tabletop.md#tabletop-lay), [`tabletop.carry`](cmd-tabletop.md#tabletop-carry).

## tabletop.light

```text
tabletop.light value=NUMBER [track=WHOLE]
```

Sets how bright the lamp over the Table is. It changes nothing in the sound.

Table: Arguments of tabletop.light

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | From 0 to 100. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0
tabletop.light value=40
```

```result
song.tracks[0].host.state.light: was 80, now 40
```

See also: [`tabletop.level`](cmd-tabletop.md#tabletop-level), [`tabletop.lift`](cmd-tabletop.md#tabletop-lift), [`tabletop.make`](cmd-tabletop.md#tabletop-make), [`tabletop.mend`](cmd-tabletop.md#tabletop-mend).

## tabletop.make

```text
tabletop.make slot=WHOLE|TEXT part=TEXT of=TEXT [one=WHOLE] [track=WHOLE]
```

Give a part of an instrument another material: a wooden bell, a glass bar, gut strings. You see it and hear it.

Table: Arguments of tabletop.make

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | A thing by its name on the table: Tape machine, or its number. |
| `part` | string | Yes |  |  | The part: BELL, BAR, STRINGS, HAMMERS, STICKS. |
| `of` | string | Yes |  |  | The material: maple. |
| `one` | whole number | No |  |  | Which of them, from 0. None: all. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`tabletop.lift`](cmd-tabletop.md#tabletop-lift), [`tabletop.light`](cmd-tabletop.md#tabletop-light), [`tabletop.mend`](cmd-tabletop.md#tabletop-mend), [`tabletop.mic`](cmd-tabletop.md#tabletop-mic).

## tabletop.mend

```text
tabletop.mend [slot=WHOLE] [track=WHOLE]
```

New strings, new felt, three legs, a whole board, and paper without a tear.

Table: Arguments of tabletop.mend

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  |  |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`tabletop.light`](cmd-tabletop.md#tabletop-light), [`tabletop.make`](cmd-tabletop.md#tabletop-make), [`tabletop.mic`](cmd-tabletop.md#tabletop-mic), [`tabletop.move`](cmd-tabletop.md#tabletop-move).

## tabletop.mic

```text
tabletop.mic mic=WHOLE [x=NUMBER] [y=NUMBER] [z=NUMBER] [track=WHOLE]
```

Moves one of the two microphones. They hear what is tied to nothing, later and softer the farther off it is. The first is heard on the left.

Table: Arguments of tabletop.mic

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mic` | whole number | Yes |  |  | 0 for the left one, 1 for the right. |
| `x` | number | No |  |  | Centimetres to the right of the middle. |
| `y` | number | No |  |  | Centimetres towards you from the middle. |
| `z` | number | No |  |  | How high it hangs, from 5 to 220 centimetres. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0
tabletop.mic mic=0 x=-60 y=40
```

```result
song.tracks[0].host.state.mics[0][0]: was -22, now -60
song.tracks[0].host.state.mics[0][1]: was 62, now 40
```

See also: [`tabletop.untie`](cmd-tabletop.md#tabletop-untie).

## tabletop.move

```text
tabletop.move slot=WHOLE|TEXT x=NUMBER y=NUMBER [track=WHOLE]
```

Moves a thing. Nothing can stand in anything else, so it goes to the nearest free place.

Table: Arguments of tabletop.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The thing's place in the list, as `song.tracks[t].host.state.things` has it. |
| `x` | number | Yes |  |  | Centimetres to the right of the middle. |
| `y` | number | Yes |  |  | Centimetres towards you from the middle. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0
tabletop.move slot=1 x=20 y=-10
```

```result
song.tracks[0].host.state.things[1].x: was 0, now 20
song.tracks[0].host.state.things[1].y: was 0, now -10
```

See also: [`tabletop.turn`](cmd-tabletop.md#tabletop-turn).

## tabletop.off

```text
tabletop.off [track=WHOLE]
```

Takes the Table off its track, with everything on it. The track plays as it did before.

Table: Arguments of tabletop.off

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0
tabletop.off
```

```result
song.tracks[0].host: was a map, now null
```

See also: [`tabletop.use`](cmd-tabletop.md#tabletop-use).

## tabletop.pattern

```text
tabletop.pattern name=TEXT [track=WHOLE]
```

Puts the drum pattern of a kind of music on the peg wheels. Each wheel takes the part of what it strikes. If a part has no wheel, a wheel with nothing to do gets something else to strike.

Table: Arguments of tabletop.pattern

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The genre's name, in capitals or not: `HOUSE`, `samba`. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with a peg wheel on it. Changes: the wheels, and how far out of beat the drive is.

```spl alone
tabletop.use track=0 preset="drums"
tabletop.pattern name="FUNK"
```

```result
song.tracks[0].host.state.things[0].set.BEAT: was 22, now 16
song.tracks[0].host.state.things[1].set.GEAR: added 71.4
song.tracks[0].host.state.things[1].set.HAMMER: added 100
song.tracks[0].host.state.things[1].pins length: was 4, now 6
and 16 more changes
```

See also: [`tabletop.learn`](cmd-tabletop.md#tabletop-learn), [`tabletop.pegs`](cmd-tabletop.md#tabletop-pegs).

## tabletop.pegs

```text
tabletop.pegs wheels=ANY [track=WHOLE]
```

Sets the pegs of several wheels at once, and how many steps each has. The train closes up again round wheels that change size.

Table: Arguments of tabletop.pegs

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `wheels` | any value | Yes |  |  | For each slot, `pins` as in `tabletop.pins`, and `count` for the number of steps if it changes. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with a peg wheel on it. Changes: the wheels.

```spl alone
tabletop.use track=0 preset="drums"
tabletop.pegs wheels={"1": {"pins": [[0, 90], [5, 70]], "count": 12}}
```

```result
song.tracks[0].host.state.things[1].x: was -14.9, now -12.6
song.tracks[0].host.state.things[1].set.COUNT: was 44.8, now 31
song.tracks[0].host.state.things[1].pins length: was 4, now 2
song.tracks[0].host.state.things[3].x: was -14.9, now -12.6
and 3 more changes
```

See also: [`tabletop.pins`](cmd-tabletop.md#tabletop-pins), [`tabletop.pattern`](cmd-tabletop.md#tabletop-pattern).

## tabletop.pin

```text
tabletop.pin slot=WHOLE|TEXT step=NUMBER [high=NUMBER] [track=WHOLE]
```

Puts a peg into a wheel at a step. A peg already there gets the new height. The higher the peg, the farther the hammer falls and the harder it strikes.

Table: Arguments of tabletop.pin

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The wheel's slot. |
| `step` | number | Yes |  |  | Which step, counted from 0. A peg can stand between two steps: `4.3` is a little late. |
| `high` | number | No |  |  | How high the peg is, from 1 to 100. 80 if you leave it out. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with a peg wheel on it. Changes: the wheel's pegs.

```spl alone
tabletop.use track=0 preset="drums"
tabletop.pin slot=1 step=10 high=60
```

```result
song.tracks[0].host.state.things[1].pins length: was 4, now 5
```

See also: [`tabletop.unpin`](cmd-tabletop.md#tabletop-unpin), [`tabletop.slide`](cmd-tabletop.md#tabletop-slide), [`tabletop.pins`](cmd-tabletop.md#tabletop-pins).

## tabletop.pins

```text
tabletop.pins slot=WHOLE list=LIST [track=WHOLE]
```

Sets all of a wheel's pegs at once.

Table: Arguments of tabletop.pins

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | The wheel's slot. |
| `list` | list | Yes |  |  | Each peg as `[step, height]`, the step from 0 and the height from 1 to 100. An empty list takes them all out. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with a peg wheel on it. Changes: the wheel's pegs.

```spl alone
tabletop.use track=0 preset="drums"
tabletop.pins slot=1 list=[[0, 95], [7, 50], [10, 80]]
```

```result
song.tracks[0].host.state.things[1].pins length: was 4, now 3
```

See also: [`tabletop.pin`](cmd-tabletop.md#tabletop-pin), [`tabletop.pegs`](cmd-tabletop.md#tabletop-pegs).

## tabletop.place

```text
tabletop.place [things=LIST] [mics=LIST] [track=WHOLE]
```

Puts many things and microphones where they are to stand, all at once and as one step to undo. It is what a hand leaves when it shoves things about. Whatever would stand in something else goes to the nearest free place.

Table: Arguments of tabletop.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `things` | list | No |  |  | A list of `[slot, x, y, turn]`: the thing's place in the list, centimetres right and towards you from the middle, and degrees. |
| `mics` | list | No |  |  | A list of `[k, x, y]`: 0 for the left microphone or 1 for the right, and where it stands. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0
tabletop.place things=[[1,20,-10,45]]
```

```result
song.tracks[0].host.state.things[1].x: was 0, now 20
song.tracks[0].host.state.things[1].y: was 0, now -10
song.tracks[0].host.state.things[1].turn: was 90, now 45
```

See also: [`tabletop.move`](cmd-tabletop.md#tabletop-move), [`tabletop.turn`](cmd-tabletop.md#tabletop-turn).

## tabletop.pluck

```text
tabletop.pluck slot=WHOLE key=WHOLE along=NUMBER [how=NUMBER] [track=WHOLE]
```

Plucks a string of a piano with a finger. It is heard, and the song does not change.

Table: Arguments of tabletop.pluck

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | Which piano. |
| `key` | whole number | Yes |  |  | Which note, 36 to 84. |
| `along` | number | Yes |  |  | How far along the string, 1 to 100. |
| `how` | number | No |  |  | How hard, 1 to 100. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with a piano on it. Changes: nothing.

```spl alone
tabletop.use track=0 preset="piano-prepared"
tabletop.pluck slot=0 key=55 along=30 how=60
```

The song does not change.

See also: [`tabletop.finger`](cmd-tabletop.md#tabletop-finger).

## tabletop.pour

```text
tabletop.pour x=NUMBER y=NUMBER grams=NUMBER [track=WHOLE]
```

Pours water at one place on the Table at the start of each round. Move a thing under it to hear what changes.

Table: Arguments of tabletop.pour

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `x` | number | Yes |  |  | Centimetres to the right of the middle. |
| `y` | number | Yes |  |  | Centimetres towards you from the middle. |
| `grams` | number | Yes |  |  | How much water falls, up to 1000 grams. Use 0 to stop pouring. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0 preset="harp-window"
tabletop.pour x=0 y=0 grams=20
```

```result
song.tracks[0].host.state.pour: added [0,0,20]
```

See also: [`tabletop.place`](cmd-tabletop.md#tabletop-place), [`tabletop.pluck`](cmd-tabletop.md#tabletop-pluck), [`tabletop.preset`](cmd-tabletop.md#tabletop-preset), [`tabletop.print`](cmd-tabletop.md#tabletop-print).

## tabletop.preset

```text
tabletop.preset slot=WHOLE|TEXT name=TEXT [track=WHOLE]
```

Sets all the dials of a thing at once.

Table: Arguments of tabletop.preset

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The thing's place in the list, as `song.tracks[t].host.state.things` has it. |
| `name` | string | Yes |  |  | One of the thing's presets, such as `Slow and close`. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0
tabletop.preset slot=1 name="Slow and close"
```

```result
song.tracks[0].host.state.things[1].set.SPEED: was 30, now 7
song.tracks[0].host.state.things[1].set.SWEEP: was 50, now 0
song.tracks[0].host.state.things[1].set.NEAR: added 100
song.tracks[0].host.state.things[1].set.AIR: added 5
```

See also: [`tabletop.set`](cmd-tabletop.md#tabletop-set).

## tabletop.print

```text
tabletop.print [slot=WHOLE] [track=WHOLE]
```

Writes what a thing strikes in one round as notes, each at its own place and as hard as it was struck, on a new track.

Table: Arguments of tabletop.print

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  | The thing's place in the list, as `song.tracks[t].host.state.things` has it. Leave it out for the first that strikes anything. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with a thing on it that strikes. Changes: the tracks: a new one, last.

```spl alone
tabletop.use track=0 preset="ball"
tabletop.print
```

```result
song.tracks length: was 8, now 9
song.scenes[0].pats length: was 8, now 9
```

See also: [`tabletop.gesture`](cmd-tabletop.md#tabletop-gesture).

## tabletop.printAll

```text
tabletop.printAll [track=WHOLE]
```

Writes what every hammer strikes in one round as notes on a new drum track, each at its own place and as hard as it was struck.

Table: Arguments of tabletop.printAll

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with a peg wheel on it. Changes: the tracks: a new one, last.

```spl alone
tabletop.use track=0 preset="drums"
tabletop.printAll
```

```result
song.tracks length: was 8, now 9
song.scenes[0].pats length: was 8, now 9
```

See also: [`tabletop.print`](cmd-tabletop.md#tabletop-print), [`tabletop.learn`](cmd-tabletop.md#tabletop-learn).

## tabletop.read

```text
tabletop.read [slot=WHOLE|TEXT]
```

The things, the strings between them and what is not in time; with a name, the dials of that thing.

Table: Arguments of tabletop.read

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | No |  |  | A thing by its name on the table: Tape machine, or its number. |

See also: [`tabletop.print`](cmd-tabletop.md#tabletop-print), [`tabletop.printAll`](cmd-tabletop.md#tabletop-printall), [`tabletop.roll`](cmd-tabletop.md#tabletop-roll), [`tabletop.room`](cmd-tabletop.md#tabletop-room).

## tabletop.roll

```text
tabletop.roll [slot=WHOLE] [from=WHOLE] [notes=LIST] [name=TEXT] [length=NUMBER] [again=TRUE] [pedal=TRUE] [track=WHOLE]
```

Cut a paper roll for the piano out of a track’s notes, or a file’s. The piano then plays it by itself.

Table: Arguments of tabletop.roll

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  |  |
| `from` | whole number | No |  |  |  |
| `notes` | list | No |  |  |  |
| `name` | string | No |  |  | Its name. |
| `length` | number | No |  |  |  |
| `again` | true or false | No |  |  |  |
| `pedal` | true or false | No |  |  |  |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`tabletop.printAll`](cmd-tabletop.md#tabletop-printall), [`tabletop.read`](cmd-tabletop.md#tabletop-read), [`tabletop.room`](cmd-tabletop.md#tabletop-room), [`tabletop.scars`](cmd-tabletop.md#tabletop-scars).

## tabletop.room

```text
tabletop.room [width=NUMBER] [by=NUMBER] [height=NUMBER] [walls=TEXT] [mix=NUMBER] [off=TRUE] [track=WHOLE]
```

How large the room is, what its walls are made of, and how much of it is heard.

Table: Arguments of tabletop.room

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `width` | number | No |  |  | How wide it is, in centimetres. |
| `by` | number | No |  |  | How deep it is, in centimetres. |
| `height` | number | No |  |  | How high it is, in centimetres. |
| `walls` | string | No |  |  | What they are made of: CURTAIN, WOOD, PLASTER or STONE. |
| `mix` | number | No |  |  | From the near microphones to the pair. |
| `off` | true or false | No |  |  | True: no room, as a table of its own. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`tabletop.read`](cmd-tabletop.md#tabletop-read), [`tabletop.roll`](cmd-tabletop.md#tabletop-roll), [`tabletop.scars`](cmd-tabletop.md#tabletop-scars), [`tabletop.set`](cmd-tabletop.md#tabletop-set).

## tabletop.scars

```text
tabletop.scars [slot=WHOLE] [list=LIST] [track=WHOLE]
```

The song begins with the piano as it is now.

Table: Arguments of tabletop.scars

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | No |  |  |  |
| `list` | list | No |  |  |  |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`tabletop.roll`](cmd-tabletop.md#tabletop-roll), [`tabletop.room`](cmd-tabletop.md#tabletop-room), [`tabletop.set`](cmd-tabletop.md#tabletop-set), [`tabletop.shift`](cmd-tabletop.md#tabletop-shift).

## tabletop.set

```text
tabletop.set slot=WHOLE|TEXT key=TEXT value=NUMBER [track=WHOLE]
```

Sets one dial of a thing. Every dial goes from 0 to 100, whatever its own unit is.

Table: Arguments of tabletop.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The thing's place in the list, as `song.tracks[t].host.state.things` has it. |
| `key` | string | Yes |  |  | The dial's name in capitals, such as `SPEED`. |
| `value` | number | Yes |  |  | From 0 to 100. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0
tabletop.set slot=1 key="SPEED" value=40
```

```result
song.tracks[0].host.state.things[1].set.SPEED: was 30, now 40
```

See also: [`tabletop.preset`](cmd-tabletop.md#tabletop-preset), [`tabletop.gesture`](cmd-tabletop.md#tabletop-gesture).

## tabletop.shift

```text
tabletop.shift slot=WHOLE|TEXT x=NUMBER y=NUMBER [track=WHOLE]
```

Moves a toothed wheel and every wheel that turns with it, so the train stays together. If something is in the way, it goes as far as there is room.

Table: Arguments of tabletop.shift

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The slot of any wheel in the train. |
| `x` | number | Yes |  |  | Centimetres to the right of the middle, for that wheel. |
| `y` | number | Yes |  |  | Centimetres towards you from the middle, for that wheel. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0 preset="drums"
tabletop.shift slot=0 x=20 y=-10
```

```result
song.tracks[0].host.state.things[0].x: was 0, now 20
song.tracks[0].host.state.things[0].y: was 0, now -10
song.tracks[0].host.state.things[1].x: was -14.9, now 5.1
song.tracks[0].host.state.things[1].y: was 0, now -10
and 10 more changes
```

See also: [`tabletop.move`](cmd-tabletop.md#tabletop-move).

## tabletop.slide

```text
tabletop.slide slot=WHOLE|TEXT step=NUMBER to=NUMBER [high=NUMBER] [track=WHOLE]
```

Slides a peg round its wheel, earlier or later. It stops for no step, so it is how one blow is made to lean.

Table: Arguments of tabletop.slide

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The wheel's slot. |
| `step` | number | Yes |  |  | Where the peg is, counted from 0. |
| `to` | number | Yes |  |  | Where it goes. Past the last step it comes round to the first. |
| `high` | number | No |  |  | A new height, from 1 to 100. Leave it out to keep the old one. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with a peg wheel on it. Changes: the wheel's pegs.

```spl alone
tabletop.use track=0 preset="drums"
tabletop.slide slot=1 step=8 to=8.25
```

```result
song.tracks[0].host.state.things[1].pins[2][0]: was 8, now 8.25
```

See also: [`tabletop.pin`](cmd-tabletop.md#tabletop-pin).

## tabletop.string

```text
tabletop.string string=WHOLE value=NUMBER [track=WHOLE]
```

Sets how much of the sound a string carries.

Table: Arguments of tabletop.string

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `string` | whole number | Yes |  |  | The string, counted from 0. |
| `value` | number | Yes |  |  | From 0 to 100. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0
tabletop.string string=0 value=60
```

```result
song.tracks[0].host.state.strings[0][4]: was 100, now 60
```

See also: [`tabletop.tie`](cmd-tabletop.md#tabletop-tie).

## tabletop.take

```text
tabletop.take slot=WHOLE|TEXT [track=WHOLE]
```

Takes a thing off the Table. What was led into it is led on to where it led.

Table: Arguments of tabletop.take

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The thing's place in the list, as `song.tracks[t].host.state.things` has it. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0
tabletop.take slot=1
```

```result
song.tracks[0].host.state.things length: was 3, now 2
song.tracks[0].host.state.strings length: was 2, now 1
song.tracks[0].host.state.chosen: was 1, now -1
```

See also: [`tabletop.add`](cmd-tabletop.md#tabletop-add).

## tabletop.tear

```text
tabletop.tear slot=WHOLE at=NUMBER [key=WHOLE] [size=NUMBER] [track=WHOLE]
```

Tear a hole in the paper: every note under it plays at once. Torn right across, the roll ends there.

Table: Arguments of tabletop.tear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  |  |
| `at` | number | Yes |  |  |  |
| `key` | whole number | No |  |  | Which setting, by name. |
| `size` | number | No |  |  |  |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`tabletop.string`](cmd-tabletop.md#tabletop-string), [`tabletop.take`](cmd-tabletop.md#tabletop-take), [`tabletop.throw`](cmd-tabletop.md#tabletop-throw), [`tabletop.tie`](cmd-tabletop.md#tabletop-tie).

## tabletop.throw

```text
tabletop.throw what=TEXT [slot=WHOLE|TEXT] [to=LIST] [from=LIST] [way=LIST] [one=WHOLE] [lies=LIST] [track=WHOLE]
```

Drag it over the room and let go, or throw it. Tap: at what is chosen.

Table: Arguments of tabletop.throw

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `what` | string | Yes |  |  |  |
| `slot` | whole number or string | No |  |  |  |
| `to` | list | No |  |  |  |
| `from` | list | No |  |  |  |
| `way` | list | No |  |  |  |
| `one` | whole number | No |  |  |  |
| `lies` | list | No |  |  |  |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`tabletop.take`](cmd-tabletop.md#tabletop-take), [`tabletop.tear`](cmd-tabletop.md#tabletop-tear), [`tabletop.tie`](cmd-tabletop.md#tabletop-tie), [`tabletop.turn`](cmd-tabletop.md#tabletop-turn).

## tabletop.tie

```text
tabletop.tie from=WHOLE|TEXT to=WHOLE|TEXT [fromEnd=WHOLE] [toEnd=WHOLE] [level=NUMBER] [belt=TRUE] [instead=WHOLE|TEXT] [track=WHOLE]
```

Draws a string that leads the sound of one thing into another, or a belt between two that turn. A string that comes back round to where it began is heard a moment late, so that it cannot run away.

Table: Arguments of tabletop.tie

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | whole number or string | Yes |  |  | The slot of the thing it leads from. |
| `to` | whole number or string | Yes |  |  | The slot of the thing it leads to. |
| `fromEnd` | whole number | No |  |  | Which of its ways out, counted from 0. |
| `toEnd` | whole number | No |  |  | Which of the other's ways in, counted from 0. |
| `level` | number | No |  |  | How much it carries, from 0 to 100. |
| `belt` | true or false | No |  |  | `true` for a belt. |
| `instead` | whole number or string | No |  |  | What it takes the place of: the thing that is led there now, or the number of its string. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0
tabletop.untie string=0
tabletop.tie from=0 to=1
```

```result
song.tracks[0].host.state.strings length: was 1, now 2
```

See also: [`tabletop.untie`](cmd-tabletop.md#tabletop-untie), [`tabletop.string`](cmd-tabletop.md#tabletop-string).

## tabletop.turn

```text
tabletop.turn slot=WHOLE|TEXT value=NUMBER [track=WHOLE]
```

Turns a thing where it stands. A fan blows the way it looks.

Table: Arguments of tabletop.turn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The thing's place in the list, as `song.tracks[t].host.state.things` has it. |
| `value` | number | Yes |  |  | Degrees, from 0 to 359. At 0 it looks to the right, at 90 towards you. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0
tabletop.turn slot=1 value=90
```

The song does not change.

See also: [`tabletop.move`](cmd-tabletop.md#tabletop-move).

## tabletop.unpin

```text
tabletop.unpin slot=WHOLE|TEXT step=NUMBER [track=WHOLE]
```

Takes the peg out of a wheel at a step.

Table: Arguments of tabletop.unpin

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The wheel's slot. |
| `step` | number | Yes |  |  | The peg's step, counted from 0. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with a peg wheel on it. Changes: the wheel's pegs.

```spl alone
tabletop.use track=0 preset="drums"
tabletop.unpin slot=1 step=0
```

```result
song.tracks[0].host.state.things[1].pins length: was 4, now 3
```

See also: [`tabletop.pin`](cmd-tabletop.md#tabletop-pin), [`tabletop.pins`](cmd-tabletop.md#tabletop-pins).

## tabletop.unroll

```text
tabletop.unroll slot=WHOLE [track=WHOLE]
```

Take the paper out of the piano.

Table: Arguments of tabletop.unroll

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  |  |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`tabletop.turn`](cmd-tabletop.md#tabletop-turn), [`tabletop.unpin`](cmd-tabletop.md#tabletop-unpin), [`tabletop.untie`](cmd-tabletop.md#tabletop-untie), [`tabletop.use`](cmd-tabletop.md#tabletop-use).

## tabletop.untie

```text
tabletop.untie string=WHOLE [track=WHOLE]
```

Takes a string or a belt off. A thing that leads nowhere is heard by the two microphones, across the air.

Table: Arguments of tabletop.untie

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `string` | whole number | Yes |  |  | The string, counted from 0 in the order they were tied. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
tabletop.use track=0
tabletop.untie string=1
```

```result
song.tracks[0].host.state.strings length: was 2, now 1
```

See also: [`tabletop.tie`](cmd-tabletop.md#tabletop-tie), [`tabletop.mic`](cmd-tabletop.md#tabletop-mic).

## tabletop.use

```text
tabletop.use [track=WHOLE] [preset=TEXT] [notes=TRUE]
```

Puts [the Room](#room) on a track, with a few things on it to start from. The track's sound goes in at one end and out to the song at the other. A song has one Table, so it is moved from any other track.

Table: Arguments of tabletop.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the selected track. |
| `preset` | string | No |  |  | What it starts from, such as `first`, a fan with the track's sound led through it, or `air`, where the fan is heard across the room. |
| `notes` | true or false | No |  |  | `true` for a table that is played by the track's notes and not sent its sound. |

Needs: a track. Changes: the track's instrument.

```spl alone
tabletop.use track=0 preset="first"
```

```result
song.tracks[0].host: added a map
```

See also: [`tabletop.add`](cmd-tabletop.md#tabletop-add), [`tabletop.off`](cmd-tabletop.md#tabletop-off).

## tabletop.wear

```text
tabletop.wear slot=WHOLE what=TEXT [which=WHOLE] [how=NUMBER] [track=WHOLE]
```

Say how worn the piano is when the song begins: a string, a hammer, a damper, a leg, the board.

Table: Arguments of tabletop.wear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  |  |
| `what` | string | Yes |  |  |  |
| `which` | whole number | No |  |  |  |
| `how` | number | No |  |  |  |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`tabletop.untie`](cmd-tabletop.md#tabletop-untie), [`tabletop.use`](cmd-tabletop.md#tabletop-use).
