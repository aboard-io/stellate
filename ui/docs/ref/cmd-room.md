# Room commands

<!-- reference -->

The Room is a floor for things that act on each other: by strings, belts, wind and knocks. These commands put them there, tie them and play them.

One track of a song can have [the Room](#room). What the track plays goes in at one end, through whatever it is led through, and out to the song.

A thing is named by its `slot`, which it keeps for as long as it stands there. In the start called `first`, slot 0 is the way in, 1 the fan and 2 the way out.

Toothed wheels that touch turn each other. The start called `drums` is a drum machine made of such wheels: slot 0 is the spring drive, and each other slot a wheel whose pegs lift one hammer.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`room.add`](#room-add) | Stands a thing on the Table at the nearest place with room for it, and leads it to the way out if there is one. |
| [`room.adjust`](#room-adjust) | Open or close the 3D adjustment plate beside a thing. |
| [`room.bars`](#room-bars) | Sets how often everything goes back to where it was put. |
| [`room.bring`](#room-bring) | Stands all the things of a starting table beside what is on the Table already. |
| [`room.carry`](#room-carry) | Moves what lies on a piano's strings, along its string or to another. |
| [`room.choose`](#room-choose) | Gives the notes of the track to this thing. |
| [`room.clip`](#room-clip) | Keeps one lap of the tape, as a television reads it by its head, as a clip of 64 pictures in the song's film. |
| [`room.cloth`](#room-cloth) | Lays a cloth on the Table, or takes it off. |
| [`room.finger`](#room-finger) | Rests a finger on a string of a piano. |
| [`room.forget`](#room-forget) | Forgets moves that were kept, of one dial, of one thing, or all of them. |
| [`room.from`](#room-from) | Chooses whether the track's own sound is played into the Table, or only its notes. |
| [`room.gather`](#room-gather) | Take away what was thrown. |
| [`room.gesture`](#room-gesture) | Keeps the moves of a dial with their places in the song, so that they are made again each time. |
| [`room.hit`](#room-hit) | A hammer in your hand, on an instrument. Hold longer to hit harder. |
| [`room.inTime`](#room-intime) | Puts the tape and the clockwork on the song’s clock, and the loop at the nearest whole bars. |
| [`room.lay`](#room-lay) | Lays something on a piano's strings, or stands it between them. |
| [`room.learn`](#room-learn) | Pegs the wheels with one bar of a drum track. |
| [`room.level`](#room-level) | Sets how loud the whole Table is. |
| [`room.lift`](#room-lift) | Takes one thing off a piano's strings, or all of them. |
| [`room.light`](#room-light) | Sets how bright the lamp over the Table is. |
| [`room.look`](#room-look) | Frame the whole room, a thing, or its keys and pedals. |
| [`room.make`](#room-make) | Give a part of an instrument another material: a wooden bell, a glass bar, gut strings. You see it and hear it. |
| [`room.mend`](#room-mend) | Mend the broken parts and any torn paper. |
| [`room.menu`](#room-menu) | Open or close the flight-case menu inside the Room. |
| [`room.mic`](#room-mic) | Moves one of the two microphones. |
| [`room.move`](#room-move) | Moves a thing. |
| [`room.nerves`](#room-nerves) | How easily a blow startles the players. At the top they lose their footing. |
| [`room.off`](#room-off) | Takes the Table off its track, with everything on it. |
| [`room.pattern`](#room-pattern) | Puts the drum pattern of a kind of music on the peg wheels. |
| [`room.pegs`](#room-pegs) | Sets the pegs of several wheels at once, and how many steps each has. |
| [`room.pin`](#room-pin) | Puts a peg into a wheel at a step. |
| [`room.pins`](#room-pins) | Sets all of a wheel's pegs at once. |
| [`room.place`](#room-place) | Puts many things and microphones where they are to stand, all at once and as one step to undo. |
| [`room.pluck`](#room-pluck) | Plucks a string of a piano with a finger. |
| [`room.pour`](#room-pour) | Pours water at one place on the Table at the start of each round. |
| [`room.preset`](#room-preset) | Sets all the dials of a thing at once. |
| [`room.print`](#room-print) | Writes what a thing strikes in one round as notes, each at its own place and as hard as it was struck, on a new track. |
| [`room.printAll`](#room-printall) | Writes what every hammer strikes in one round as notes on a new drum track, each at its own place and as hard as it was struck. |
| [`room.read`](#room-read) | The things, the strings between them and what is not in time; with a name, the dials of that thing. |
| [`room.roll`](#room-roll) | Cut a paper roll for the piano out of a track’s notes, or a file’s. The piano then plays it by itself. |
| [`room.scars`](#room-scars) | Keep the damage for the next performance. |
| [`room.set`](#room-set) | Sets one dial of a thing. |
| [`room.shift`](#room-shift) | Moves a toothed wheel and every wheel that turns with it, so the train stays together. |
| [`room.size`](#room-size) | How large the room is, what its walls are made of, and how much of it is heard. |
| [`room.slide`](#room-slide) | Slides a peg round its wheel, earlier or later. |
| [`room.string`](#room-string) | Sets how much of the sound a string carries. |
| [`room.take`](#room-take) | Takes a thing off the Table. |
| [`room.tear`](#room-tear) | Tear a hole in the paper: every note under it plays at once. Torn right across, the roll ends there. |
| [`room.throw`](#room-throw) | Drag it over the room and let go, or throw it. Tap: at what is chosen. |
| [`room.tie`](#room-tie) | Draws a string that leads the sound of one thing into another, or a belt between two that turn. |
| [`room.turn`](#room-turn) | Turns a thing where it stands. |
| [`room.unpin`](#room-unpin) | Takes the peg out of a wheel at a step. |
| [`room.unroll`](#room-unroll) | Take the paper out of the piano. |
| [`room.untie`](#room-untie) | Takes a string or a belt off. |
| [`room.use`](#room-use) | Puts [the Room](#room) on a track, with a few things on it to start from. |
| [`room.wear`](#room-wear) | Choose what is broken at the start. |

## room.add

```text
room.add kind=TEXT [x=NUMBER] [y=NUMBER] [turn=NUMBER] [face=TEXT] [horn=LIST] [insert=TEXT] [track=WHOLE]
```

Stands a thing on the Table at the nearest place with room for it, and leads it to the way out if there is one.

Table: Arguments of room.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `kind` | string | Yes |  |  | Which thing, such as `fan`. The guide to things lists them. |
| `x` | number | No |  |  | Centimetres to the right of the middle. |
| `y` | number | No |  |  | Centimetres towards you from the middle. |
| `turn` | number | No |  |  | Which way it looks, in degrees. |
| `face` | string | No |  |  | Which drawn synth, by its id: walnut. |
| `horn` | list | No |  |  | Loudspeaker [x, y, turn] beside a synth case, in cm. |
| `insert` | string | No |  |  | Lab socket, for example t0.0.DELAYLAB. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
room.use track=0
room.add kind="fan" x=60 y=0
```

```result
song.tracks[0].host.state.things length: was 3, now 4
song.tracks[0].host.state.strings length: was 2, now 3
song.tracks[0].host.state.chosen: was 1, now 3
```

See also: [`room.tie`](cmd-room.md#room-tie), [`room.take`](cmd-room.md#room-take).

## room.adjust

```text
room.adjust [slot=WHOLE|TEXT] [open=TRUE] [track=WHOLE]
```

Open or close the 3D adjustment plate beside a thing.

Table: Arguments of room.adjust

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | No |  |  |  |
| `open` | true or false | No |  |  | What a page does to open its list. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`room.add`](cmd-room.md#room-add), [`room.bars`](cmd-room.md#room-bars), [`room.bring`](cmd-room.md#room-bring).

## room.bars

```text
room.bars value=WHOLE [track=WHOLE]
```

Sets how often everything goes back to where it was put. This is what makes a song the same each time it is played.

Table: Arguments of room.bars

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | 1, 2, 4, 8, 16, 32 or 64 bars. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
room.use track=0
room.bars value=8
```

```result
song.tracks[0].host.state.bars: was 4, now 8
```

See also: [`room.add`](cmd-room.md#room-add), [`room.adjust`](cmd-room.md#room-adjust), [`room.bring`](cmd-room.md#room-bring), [`room.carry`](cmd-room.md#room-carry).

## room.bring

```text
room.bring preset=TEXT [track=WHOLE]
```

Stands all the things of a starting table beside what is on the Table already. This is how the clockwork drum machine joins other things.

Table: Arguments of room.bring

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `preset` | string | Yes |  |  | The starting table, such as `drums`. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
room.use track=0
room.bring preset="drums"
```

```result
song.tracks[0].host.state.things length: was 3, now 10
song.tracks[0].host.state.chosen: was 1, now 3
```

See also: [`room.use`](cmd-room.md#room-use), [`room.shift`](cmd-room.md#room-shift).

## room.carry

```text
room.carry slot=WHOLE|TEXT one=WHOLE [key=NUMBER] [along=NUMBER] [track=WHOLE]
```

Moves what lies on a piano's strings, along its string or to another.

Table: Arguments of room.carry

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | Which piano. |
| `one` | whole number | Yes |  |  | Which of the things that lie there, counted from 0. |
| `key` | number | No |  |  | Over which note, 36 to 84. |
| `along` | number | No |  |  | How far along the string, in percent of its length from the keys: 18 to 96. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with something on a piano's strings. Changes: the piano.

```spl alone
room.use track=0 preset="piano-prepared"
room.carry slot=0 one=0 along=40
```

```result
song.tracks[0].host.state.things[0].lies[0][2]: was 31, now 40
```

See also: [`room.lay`](cmd-room.md#room-lay), [`room.lift`](cmd-room.md#room-lift).

## room.choose

```text
room.choose slot=WHOLE|TEXT [track=WHOLE]
```

Gives the notes of the track to this thing.

Table: Arguments of room.choose

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The thing's place in the list, as `song.tracks[t].host.state.things` has it. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
room.use track=0
room.choose slot=1
```

The song does not change.

See also: [`room.bring`](cmd-room.md#room-bring), [`room.carry`](cmd-room.md#room-carry), [`room.clip`](cmd-room.md#room-clip), [`room.cloth`](cmd-room.md#room-cloth).

## room.clip

```text
room.clip slot=WHOLE|TEXT [to=WHOLE]
```

Keeps one lap of the tape, as a television reads it by its head, as a clip of 64 pictures in the song's film.

Table: Arguments of room.clip

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The television's place in the list, as `song.tracks[t].host.state.things` has it. |
| `to` | whole number | No |  |  | The scene of the film, counted from 1. Leave it out for the first. |

Needs: a television that reads the tape by a head, a recorded loop that plays, and a page with a screen. Changes: the film: a clip more in the scene.

```spl alone
room.use track=0 preset="videotape"
room.set slot=3 key="HEAD" value=50
```

```result
song.tracks[0].host.state.things[3].set.HEAD: was 25, now 50
```

See also: [`room.tape.record`](cmd-room-tape.md#room-tape-record).

## room.cloth

```text
room.cloth [value=TRUE] [track=WHOLE]
```

Lays a cloth on the Table, or takes it off. With a cloth no knock goes from one thing to another.

Table: Arguments of room.cloth

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | true or false | No |  |  | `true` or `false`. Leave it out to change it over. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
room.use track=0
room.cloth value=true
```

```result
song.tracks[0].host.state.cloth: was 0, now 1
```

See also: [`room.choose`](cmd-room.md#room-choose), [`room.clip`](cmd-room.md#room-clip), [`room.finger`](cmd-room.md#room-finger), [`room.forget`](cmd-room.md#room-forget).

## room.finger

```text
room.finger slot=WHOLE key=WHOLE along=NUMBER [press=NUMBER] [track=WHOLE]
```

Rests a finger on a string of a piano. It stops the string, or leaves an overtone where the finger is on a half or a third of it. The song does not change.

Table: Arguments of room.finger

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | Which piano. |
| `key` | whole number | Yes |  |  | Which note, 36 to 84. |
| `along` | number | Yes |  |  | How far along the string, 1 to 100. |
| `press` | number | No |  |  | How firmly, 1 to 100. `0` lifts the finger. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with a piano on it. Changes: nothing.

```spl alone
room.use track=0 preset="piano-prepared"
room.finger slot=0 key=48 along=50
```

The song does not change.

See also: [`room.pluck`](cmd-room.md#room-pluck).

## room.forget

```text
room.forget [slot=WHOLE|TEXT] [key=TEXT] [track=WHOLE]
```

Forgets moves that were kept, of one dial, of one thing, or all of them.

Table: Arguments of room.forget

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | No |  |  | The thing's place in the list, as `song.tracks[t].host.state.things` has it. Leave it out for all. |
| `key` | string | No |  |  | The dial's name. Leave it out for all of the thing's dials. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
room.use track=0
room.gesture slot=1 key="SPEED" list=[0,20,16,80]
room.forget
```

```result
song.tracks[0].host.state.gestures: removed
```

See also: [`room.gesture`](cmd-room.md#room-gesture).

## room.from

```text
room.from value=TEXT [track=WHOLE]
```

Chooses whether the track's own sound is played into the Table, or only its notes.

Table: Arguments of room.from

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | `TRACK` for its sound, `KEYS` for its notes alone. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
room.use track=0
room.from value="KEYS"
```

```result
song.tracks[0].host.state.from: was "TRACK", now "KEYS"
```

See also: [`room.choose`](cmd-room.md#room-choose).

## room.gather

```text
room.gather [one=WHOLE] [track=WHOLE]
```

Take away what was thrown.

Table: Arguments of room.gather

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `one` | whole number | No |  |  |  |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`room.forget`](cmd-room.md#room-forget), [`room.from`](cmd-room.md#room-from), [`room.gesture`](cmd-room.md#room-gesture), [`room.hit`](cmd-room.md#room-hit).

## room.gesture

```text
room.gesture slot=WHOLE|TEXT key=TEXT list=LIST [track=WHOLE]
```

Keeps the moves of a dial with their places in the song, so that they are made again each time. Moves kept before between the first and the last place are replaced.

Table: Arguments of room.gesture

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The thing's place in the list, as `song.tracks[t].host.state.things` has it. |
| `key` | string | Yes |  |  | The dial's name in capitals. |
| `list` | list | Yes |  |  | Places and values by turns: a place in sixteenths from the start of the song, then the dial from 0 to 100. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
room.use track=0
room.gesture slot=1 key="SPEED" list=[0,20,16,80,32,20]
```

```result
song.tracks[0].host.state.gestures: added [[1,"SPEED",[0,20,16,80,32,20]]]
```

See also: [`room.forget`](cmd-room.md#room-forget).

## room.hit

```text
room.hit slot=WHOLE [part=WHOLE] [along=NUMBER] [how=NUMBER] [track=WHOLE]
```

A hammer in your hand, on an instrument. Hold longer to hit harder.

Table: Arguments of room.hit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  |  |
| `part` | whole number | No |  |  |  |
| `along` | number | No |  |  |  |
| `how` | number | No |  |  |  |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`room.gather`](cmd-room.md#room-gather), [`room.gesture`](cmd-room.md#room-gesture), [`room.inTime`](cmd-room.md#room-intime), [`room.lay`](cmd-room.md#room-lay).

## room.inTime

```text
room.inTime
```

Puts the tape and the clockwork on the song’s clock, and the loop at the nearest whole bars.

See also: [`room.gesture`](cmd-room.md#room-gesture), [`room.hit`](cmd-room.md#room-hit), [`room.lay`](cmd-room.md#room-lay), [`room.learn`](cmd-room.md#room-learn).

## room.lay

```text
room.lay slot=WHOLE|TEXT what=TEXT key=NUMBER along=NUMBER [track=WHOLE]
```

Lays something on a piano's strings, or stands it between them. A piano holds twelve.

Table: Arguments of room.lay

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | Which piano. |
| `what` | string | Yes |  |  | `bolt`, `screw`, `eraser`, `felt`, `coin`, `paper`, `chain` or `ball`. |
| `key` | number | Yes |  |  | Over which note, 36 to 84. |
| `along` | number | Yes |  |  | How far along the string, in percent of its length from the keys: 18 to 96. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with a piano on it. Changes: the piano.

```spl alone
room.use track=0 preset="piano-prepared"
room.lay slot=0 what="coin" key=67 along=45
```

```result
song.tracks[0].host.state.things[0].lies length: was 2, now 3
```

See also: [`room.carry`](cmd-room.md#room-carry), [`room.lift`](cmd-room.md#room-lift).

## room.learn

```text
room.learn from=WHOLE [bar=WHOLE] [track=WHOLE]
```

Pegs the wheels with one bar of a drum track. How hard and how early each note is comes along.

Table: Arguments of room.learn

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
room.use track=1 preset="drums"
room.learn from=0
```

```result
song.tracks[1].host.state.things[0].set.BEAT: was 22, now 0
song.tracks[1].host.state.things[1].set.GEAR: added 71.4
song.tracks[1].host.state.things[1].set.HAMMER: added 100
song.tracks[1].host.state.things[1].pins length: was 4, now 3
and 12 more changes
```

See also: [`room.pattern`](cmd-room.md#room-pattern), [`room.printAll`](cmd-room.md#room-printall).

## room.level

```text
room.level value=NUMBER [track=WHOLE]
```

Sets how loud the whole Table is.

Table: Arguments of room.level

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | A percentage, from 0 to 200. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
room.use track=0
room.level value=80
```

```result
song.tracks[0].host.state.level: was 100, now 80
```

See also: [`room.lay`](cmd-room.md#room-lay), [`room.learn`](cmd-room.md#room-learn), [`room.lift`](cmd-room.md#room-lift), [`room.light`](cmd-room.md#room-light).

## room.lift

```text
room.lift slot=WHOLE|TEXT [one=WHOLE] [track=WHOLE]
```

Takes one thing off a piano's strings, or all of them. The string is a piano's again.

Table: Arguments of room.lift

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | Which piano. |
| `one` | whole number | No |  |  | Which of the things that lie there, counted from 0. Leave it out for all of them. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with something on a piano's strings. Changes: the piano.

```spl alone
room.use track=0 preset="piano-prepared"
room.lift slot=0 one=0
```

```result
song.tracks[0].host.state.things[0].lies length: was 2, now 1
```

See also: [`room.lay`](cmd-room.md#room-lay), [`room.carry`](cmd-room.md#room-carry).

## room.light

```text
room.light value=NUMBER [track=WHOLE]
```

Sets how bright the lamp over the Table is. It changes nothing in the sound.

Table: Arguments of room.light

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | From 0 to 100. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
room.use track=0
room.light value=40
```

```result
song.tracks[0].host.state.light: was 80, now 40
```

See also: [`room.level`](cmd-room.md#room-level), [`room.lift`](cmd-room.md#room-lift), [`room.look`](cmd-room.md#room-look), [`room.make`](cmd-room.md#room-make).

## room.look

```text
room.look [at=TEXT] [slot=WHOLE|TEXT] [track=WHOLE]
```

Frame the whole room, a thing, or its keys and pedals.

Table: Arguments of room.look

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `at` | string | No |  |  |  |
| `slot` | whole number or string | No |  |  |  |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`room.lift`](cmd-room.md#room-lift), [`room.light`](cmd-room.md#room-light), [`room.make`](cmd-room.md#room-make), [`room.mend`](cmd-room.md#room-mend).

## room.make

```text
room.make slot=WHOLE|TEXT part=TEXT of=TEXT [one=WHOLE] [track=WHOLE]
```

Give a part of an instrument another material: a wooden bell, a glass bar, gut strings. You see it and hear it.

Table: Arguments of room.make

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | A thing by its name on the table: Tape machine, or its number. |
| `part` | string | Yes |  |  | The part: BELL, BAR, STRINGS, HAMMERS, STICKS. |
| `of` | string | Yes |  |  | The material: maple. |
| `one` | whole number | No |  |  | Which of them, from 0. None: all. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`room.light`](cmd-room.md#room-light), [`room.look`](cmd-room.md#room-look), [`room.mend`](cmd-room.md#room-mend), [`room.menu`](cmd-room.md#room-menu).

## room.mend

```text
room.mend [slot=WHOLE|TEXT] [track=WHOLE]
```

Mend the broken parts and any torn paper.

Table: Arguments of room.mend

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | No |  |  |  |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`room.look`](cmd-room.md#room-look), [`room.make`](cmd-room.md#room-make), [`room.menu`](cmd-room.md#room-menu), [`room.mic`](cmd-room.md#room-mic).

## room.menu

```text
room.menu [open=TRUE] [section=TEXT] [shelf=TEXT]
```

Open or close the flight-case menu inside the Room.

Table: Arguments of room.menu

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `open` | true or false | No |  |  | What a page does to open its list. |
| `section` | string | No |  |  |  |
| `shelf` | string | No |  |  |  |

See also: [`room.make`](cmd-room.md#room-make), [`room.mend`](cmd-room.md#room-mend), [`room.mic`](cmd-room.md#room-mic), [`room.move`](cmd-room.md#room-move).

## room.mic

```text
room.mic mic=WHOLE [x=NUMBER] [y=NUMBER] [z=NUMBER] [track=WHOLE]
```

Moves one of the two microphones. They hear what is tied to nothing, later and softer the farther off it is. The first is heard on the left.

Table: Arguments of room.mic

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mic` | whole number | Yes |  |  | 0 for the left one, 1 for the right. |
| `x` | number | No |  |  | Centimetres to the right of the middle. |
| `y` | number | No |  |  | Centimetres towards you from the middle. |
| `z` | number | No |  |  | How high it hangs, from 5 to 220 centimetres. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
room.use track=0
room.mic mic=0 x=-60 y=40
```

```result
song.tracks[0].host.state.mics[0][0]: was -22, now -60
song.tracks[0].host.state.mics[0][1]: was 62, now 40
```

See also: [`room.untie`](cmd-room.md#room-untie).

## room.move

```text
room.move slot=WHOLE|TEXT x=NUMBER y=NUMBER [track=WHOLE]
```

Moves a thing. Nothing can stand in anything else, so it goes to the nearest free place.

Table: Arguments of room.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The thing's place in the list, as `song.tracks[t].host.state.things` has it. |
| `x` | number | Yes |  |  | Centimetres to the right of the middle. |
| `y` | number | Yes |  |  | Centimetres towards you from the middle. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
room.use track=0
room.move slot=1 x=20 y=-10
```

```result
song.tracks[0].host.state.things[1].x: was 0, now 20
song.tracks[0].host.state.things[1].y: was 0, now -10
```

See also: [`room.turn`](cmd-room.md#room-turn).

## room.nerves

```text
room.nerves value=NUMBER [track=WHOLE]
```

How easily a blow startles the players. At the top they lose their footing.

Table: Arguments of room.nerves

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The value to set. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`room.mic`](cmd-room.md#room-mic), [`room.move`](cmd-room.md#room-move), [`room.off`](cmd-room.md#room-off), [`room.pattern`](cmd-room.md#room-pattern).

## room.off

```text
room.off [track=WHOLE]
```

Takes the Table off its track, with everything on it. The track plays as it did before.

Table: Arguments of room.off

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
room.use track=0
room.off
```

```result
song.tracks[0].host: was a map, now null
```

See also: [`room.use`](cmd-room.md#room-use).

## room.pattern

```text
room.pattern name=TEXT [track=WHOLE]
```

Puts the drum pattern of a kind of music on the peg wheels. Each wheel takes the part of what it strikes. If a part has no wheel, a wheel with nothing to do gets something else to strike.

Table: Arguments of room.pattern

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The genre's name, in capitals or not: `HOUSE`, `samba`. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with a peg wheel on it. Changes: the wheels, and how far out of beat the drive is.

```spl alone
room.use track=0 preset="drums"
room.pattern name="FUNK"
```

```result
song.tracks[0].host.state.things[0].set.BEAT: was 22, now 16
song.tracks[0].host.state.things[1].set.GEAR: added 71.4
song.tracks[0].host.state.things[1].set.HAMMER: added 100
song.tracks[0].host.state.things[1].pins length: was 4, now 6
and 16 more changes
```

See also: [`room.learn`](cmd-room.md#room-learn), [`room.pegs`](cmd-room.md#room-pegs).

## room.pegs

```text
room.pegs wheels=ANY [track=WHOLE]
```

Sets the pegs of several wheels at once, and how many steps each has. The train closes up again round wheels that change size.

Table: Arguments of room.pegs

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `wheels` | any value | Yes |  |  | For each slot, `pins` as in `room.pins`, and `count` for the number of steps if it changes. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with a peg wheel on it. Changes: the wheels.

```spl alone
room.use track=0 preset="drums"
room.pegs wheels={"1": {"pins": [[0, 90], [5, 70]], "count": 12}}
```

```result
song.tracks[0].host.state.things[1].x: was -14.9, now -12.6
song.tracks[0].host.state.things[1].set.COUNT: was 44.8, now 31
song.tracks[0].host.state.things[1].pins length: was 4, now 2
song.tracks[0].host.state.things[3].x: was -14.9, now -12.6
and 3 more changes
```

See also: [`room.pins`](cmd-room.md#room-pins), [`room.pattern`](cmd-room.md#room-pattern).

## room.pin

```text
room.pin slot=WHOLE|TEXT step=NUMBER [high=NUMBER] [track=WHOLE]
```

Puts a peg into a wheel at a step. A peg already there gets the new height. The higher the peg, the farther the hammer falls and the harder it strikes.

Table: Arguments of room.pin

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The wheel's slot. |
| `step` | number | Yes |  |  | Which step, counted from 0. A peg can stand between two steps: `4.3` is a little late. |
| `high` | number | No |  |  | How high the peg is, from 1 to 100. 80 if you leave it out. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with a peg wheel on it. Changes: the wheel's pegs.

```spl alone
room.use track=0 preset="drums"
room.pin slot=1 step=10 high=60
```

```result
song.tracks[0].host.state.things[1].pins length: was 4, now 5
```

See also: [`room.unpin`](cmd-room.md#room-unpin), [`room.slide`](cmd-room.md#room-slide), [`room.pins`](cmd-room.md#room-pins).

## room.pins

```text
room.pins slot=WHOLE|TEXT list=LIST [track=WHOLE]
```

Sets all of a wheel's pegs at once.

Table: Arguments of room.pins

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The wheel's slot. |
| `list` | list | Yes |  |  | Each peg as `[step, height]`, the step from 0 and the height from 1 to 100. An empty list takes them all out. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with a peg wheel on it. Changes: the wheel's pegs.

```spl alone
room.use track=0 preset="drums"
room.pins slot=1 list=[[0, 95], [7, 50], [10, 80]]
```

```result
song.tracks[0].host.state.things[1].pins length: was 4, now 3
```

See also: [`room.pin`](cmd-room.md#room-pin), [`room.pegs`](cmd-room.md#room-pegs).

## room.place

```text
room.place [things=LIST] [mics=LIST] [track=WHOLE]
```

Puts many things and microphones where they are to stand, all at once and as one step to undo. It is what a hand leaves when it shoves things about. Whatever would stand in something else goes to the nearest free place.

Table: Arguments of room.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `things` | list | No |  |  | A list of `[slot, x, y, turn]`: the thing's place in the list, centimetres right and towards you from the middle, and degrees. |
| `mics` | list | No |  |  | A list of `[k, x, y]`: 0 for the left microphone or 1 for the right, and where it stands. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
room.use track=0
room.place things=[[1,20,-10,45]]
```

```result
song.tracks[0].host.state.things[1].x: was 0, now 20
song.tracks[0].host.state.things[1].y: was 0, now -10
song.tracks[0].host.state.things[1].turn: was 90, now 45
```

See also: [`room.move`](cmd-room.md#room-move), [`room.turn`](cmd-room.md#room-turn).

## room.pluck

```text
room.pluck slot=WHOLE key=WHOLE along=NUMBER [how=NUMBER] [track=WHOLE]
```

Plucks a string of a piano with a finger. It is heard, and the song does not change.

Table: Arguments of room.pluck

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | Which piano. |
| `key` | whole number | Yes |  |  | Which note, 36 to 84. |
| `along` | number | Yes |  |  | How far along the string, 1 to 100. |
| `how` | number | No |  |  | How hard, 1 to 100. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with a piano on it. Changes: nothing.

```spl alone
room.use track=0 preset="piano-prepared"
room.pluck slot=0 key=55 along=30 how=60
```

The song does not change.

See also: [`room.finger`](cmd-room.md#room-finger).

## room.pour

```text
room.pour x=NUMBER y=NUMBER grams=NUMBER [track=WHOLE]
```

Pours water at one place on the Table at the start of each round. Move a thing under it to hear what changes.

Table: Arguments of room.pour

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `x` | number | Yes |  |  | Centimetres to the right of the middle. |
| `y` | number | Yes |  |  | Centimetres towards you from the middle. |
| `grams` | number | Yes |  |  | How much water falls, up to 1000 grams. Use 0 to stop pouring. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
room.use track=0 preset="harp-window"
room.pour x=0 y=0 grams=20
```

```result
song.tracks[0].host.state.pour: added [0,0,20]
```

See also: [`room.place`](cmd-room.md#room-place), [`room.pluck`](cmd-room.md#room-pluck), [`room.preset`](cmd-room.md#room-preset), [`room.print`](cmd-room.md#room-print).

## room.preset

```text
room.preset slot=WHOLE|TEXT name=TEXT [track=WHOLE]
```

Sets all the dials of a thing at once.

Table: Arguments of room.preset

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The thing's place in the list, as `song.tracks[t].host.state.things` has it. |
| `name` | string | Yes |  |  | One of the thing's presets, such as `Slow and close`. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
room.use track=0
room.preset slot=1 name="Slow and close"
```

```result
song.tracks[0].host.state.things[1].set.SPEED: was 30, now 7
song.tracks[0].host.state.things[1].set.SWEEP: was 50, now 0
song.tracks[0].host.state.things[1].set.NEAR: added 100
song.tracks[0].host.state.things[1].set.AIR: added 5
```

See also: [`room.set`](cmd-room.md#room-set).

## room.print

```text
room.print [slot=WHOLE|TEXT] [track=WHOLE]
```

Writes what a thing strikes in one round as notes, each at its own place and as hard as it was struck, on a new track.

Table: Arguments of room.print

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | No |  |  | The thing's place in the list, as `song.tracks[t].host.state.things` has it. Leave it out for the first that strikes anything. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with a thing on it that strikes. Changes: the tracks: a new one, last.

```spl alone
room.use track=0 preset="ball"
room.print
```

```result
song.tracks length: was 8, now 9
song.scenes[0].pats length: was 8, now 9
```

See also: [`room.gesture`](cmd-room.md#room-gesture).

## room.printAll

```text
room.printAll [track=WHOLE]
```

Writes what every hammer strikes in one round as notes on a new drum track, each at its own place and as hard as it was struck.

Table: Arguments of room.printAll

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with a peg wheel on it. Changes: the tracks: a new one, last.

```spl alone
room.use track=0 preset="drums"
room.printAll
```

```result
song.tracks length: was 8, now 9
song.scenes[0].pats length: was 8, now 9
```

See also: [`room.print`](cmd-room.md#room-print), [`room.learn`](cmd-room.md#room-learn).

## room.read

```text
room.read [slot=WHOLE|TEXT]
```

The things, the strings between them and what is not in time; with a name, the dials of that thing.

Table: Arguments of room.read

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | No |  |  | A thing by its name on the table: Tape machine, or its number. |

See also: [`room.print`](cmd-room.md#room-print), [`room.printAll`](cmd-room.md#room-printall), [`room.roll`](cmd-room.md#room-roll), [`room.scars`](cmd-room.md#room-scars).

## room.roll

```text
room.roll [slot=WHOLE|TEXT] [from=WHOLE] [notes=LIST] [name=TEXT] [length=NUMBER] [again=TRUE] [pedal=TRUE] [track=WHOLE]
```

Cut a paper roll for the piano out of a track’s notes, or a file’s. The piano then plays it by itself.

Table: Arguments of room.roll

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | No |  |  |  |
| `from` | whole number | No |  |  |  |
| `notes` | list | No |  |  |  |
| `name` | string | No |  |  | Its name. |
| `length` | number | No |  |  |  |
| `again` | true or false | No |  |  |  |
| `pedal` | true or false | No |  |  |  |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`room.printAll`](cmd-room.md#room-printall), [`room.read`](cmd-room.md#room-read), [`room.scars`](cmd-room.md#room-scars), [`room.set`](cmd-room.md#room-set).

## room.scars

```text
room.scars [slot=WHOLE|TEXT] [list=LIST] [broken=LIST] [track=WHOLE]
```

Keep the damage for the next performance.

Table: Arguments of room.scars

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | No |  |  |  |
| `list` | list | No |  |  |  |
| `broken` | list | No |  |  |  |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`room.read`](cmd-room.md#room-read), [`room.roll`](cmd-room.md#room-roll), [`room.set`](cmd-room.md#room-set), [`room.shift`](cmd-room.md#room-shift).

## room.set

```text
room.set slot=WHOLE|TEXT key=TEXT value=NUMBER [track=WHOLE]
```

Sets one dial of a thing. Every dial goes from 0 to 100, whatever its own unit is.

Table: Arguments of room.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The thing's place in the list, as `song.tracks[t].host.state.things` has it. |
| `key` | string | Yes |  |  | The dial's name in capitals, such as `SPEED`. |
| `value` | number | Yes |  |  | From 0 to 100. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
room.use track=0
room.set slot=1 key="SPEED" value=40
```

```result
song.tracks[0].host.state.things[1].set.SPEED: was 30, now 40
```

See also: [`room.preset`](cmd-room.md#room-preset), [`room.gesture`](cmd-room.md#room-gesture).

## room.shift

```text
room.shift slot=WHOLE|TEXT x=NUMBER y=NUMBER [track=WHOLE]
```

Moves a toothed wheel and every wheel that turns with it, so the train stays together. If something is in the way, it goes as far as there is room.

Table: Arguments of room.shift

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The slot of any wheel in the train. |
| `x` | number | Yes |  |  | Centimetres to the right of the middle, for that wheel. |
| `y` | number | Yes |  |  | Centimetres towards you from the middle, for that wheel. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
room.use track=0 preset="drums"
room.shift slot=0 x=20 y=-10
```

```result
song.tracks[0].host.state.things[0].x: was 0, now 20
song.tracks[0].host.state.things[0].y: was 0, now -10
song.tracks[0].host.state.things[1].x: was -14.9, now 5.1
song.tracks[0].host.state.things[1].y: was 0, now -10
and 10 more changes
```

See also: [`room.move`](cmd-room.md#room-move).

## room.size

```text
room.size [width=NUMBER] [by=NUMBER] [height=NUMBER] [walls=TEXT] [mix=NUMBER] [off=TRUE] [track=WHOLE]
```

How large the room is, what its walls are made of, and how much of it is heard.

Table: Arguments of room.size

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `width` | number | No |  |  | How wide it is, in centimetres. |
| `by` | number | No |  |  | How deep it is, in centimetres. |
| `height` | number | No |  |  | How high it is, in centimetres. |
| `walls` | string | No |  |  | Choose from CURTAIN, WOOD, PLASTER, STONE, FELT, GLASS. |
| `mix` | number | No |  |  | From the near microphones to the pair. |
| `off` | true or false | No |  |  | True: no room, as a table of its own. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`room.set`](cmd-room.md#room-set), [`room.shift`](cmd-room.md#room-shift), [`room.slide`](cmd-room.md#room-slide), [`room.string`](cmd-room.md#room-string).

## room.slide

```text
room.slide slot=WHOLE|TEXT step=NUMBER to=NUMBER [high=NUMBER] [track=WHOLE]
```

Slides a peg round its wheel, earlier or later. It stops for no step, so it is how one blow is made to lean.

Table: Arguments of room.slide

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The wheel's slot. |
| `step` | number | Yes |  |  | Where the peg is, counted from 0. |
| `to` | number | Yes |  |  | Where it goes. Past the last step it comes round to the first. |
| `high` | number | No |  |  | A new height, from 1 to 100. Leave it out to keep the old one. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with a peg wheel on it. Changes: the wheel's pegs.

```spl alone
room.use track=0 preset="drums"
room.slide slot=1 step=8 to=8.25
```

```result
song.tracks[0].host.state.things[1].pins[2][0]: was 8, now 8.25
```

See also: [`room.pin`](cmd-room.md#room-pin).

## room.string

```text
room.string string=WHOLE value=NUMBER [track=WHOLE]
```

Sets how much of the sound a string carries.

Table: Arguments of room.string

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `string` | whole number | Yes |  |  | The string, counted from 0. |
| `value` | number | Yes |  |  | From 0 to 100. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
room.use track=0
room.string string=0 value=60
```

```result
song.tracks[0].host.state.strings[0][4]: was 100, now 60
```

See also: [`room.tie`](cmd-room.md#room-tie).

## room.take

```text
room.take slot=WHOLE|TEXT [track=WHOLE]
```

Takes a thing off the Table. What was led into it is led on to where it led.

Table: Arguments of room.take

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The thing's place in the list, as `song.tracks[t].host.state.things` has it. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
room.use track=0
room.take slot=1
```

```result
song.tracks[0].host.state.things length: was 3, now 2
song.tracks[0].host.state.strings length: was 2, now 1
song.tracks[0].host.state.chosen: was 1, now -1
```

See also: [`room.add`](cmd-room.md#room-add).

## room.tear

```text
room.tear slot=WHOLE|TEXT at=NUMBER [key=WHOLE] [size=NUMBER] [track=WHOLE]
```

Tear a hole in the paper: every note under it plays at once. Torn right across, the roll ends there.

Table: Arguments of room.tear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  |  |
| `at` | number | Yes |  |  |  |
| `key` | whole number | No |  |  | Which setting, by name. |
| `size` | number | No |  |  |  |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`room.string`](cmd-room.md#room-string), [`room.take`](cmd-room.md#room-take), [`room.throw`](cmd-room.md#room-throw), [`room.tie`](cmd-room.md#room-tie).

## room.throw

```text
room.throw what=TEXT [slot=WHOLE|TEXT] [to=LIST] [from=LIST] [way=LIST] [spin=LIST] [when=NUMBER] [one=WHOLE] [lies=LIST] [track=WHOLE]
```

Drag it over the room and let go, or throw it. Tap: at what is chosen.

Table: Arguments of room.throw

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `what` | string | Yes |  |  |  |
| `slot` | whole number or string | No |  |  |  |
| `to` | list | No |  |  |  |
| `from` | list | No |  |  |  |
| `way` | list | No |  |  |  |
| `spin` | list | No |  |  |  |
| `when` | number | No |  |  |  |
| `one` | whole number | No |  |  |  |
| `lies` | list | No |  |  |  |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`room.take`](cmd-room.md#room-take), [`room.tear`](cmd-room.md#room-tear), [`room.tie`](cmd-room.md#room-tie), [`room.turn`](cmd-room.md#room-turn).

## room.tie

```text
room.tie from=WHOLE|TEXT to=WHOLE|TEXT [fromEnd=WHOLE] [toEnd=WHOLE] [level=NUMBER] [belt=TRUE] [instead=WHOLE|TEXT] [track=WHOLE]
```

Draws a string that leads the sound of one thing into another, or a belt between two that turn. A string that comes back round to where it began is heard a moment late, so that it cannot run away.

Table: Arguments of room.tie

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
room.use track=0
room.untie string=0
room.tie from=0 to=1
```

```result
song.tracks[0].host.state.strings length: was 1, now 2
```

See also: [`room.untie`](cmd-room.md#room-untie), [`room.string`](cmd-room.md#room-string).

## room.turn

```text
room.turn slot=WHOLE|TEXT value=NUMBER [track=WHOLE]
```

Turns a thing where it stands. A fan blows the way it looks.

Table: Arguments of room.turn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The thing's place in the list, as `song.tracks[t].host.state.things` has it. |
| `value` | number | Yes |  |  | Degrees, from 0 to 359. At 0 it looks to the right, at 90 towards you. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
room.use track=0
room.turn slot=1 value=90
```

The song does not change.

See also: [`room.move`](cmd-room.md#room-move).

## room.unpin

```text
room.unpin slot=WHOLE|TEXT step=NUMBER [track=WHOLE]
```

Takes the peg out of a wheel at a step.

Table: Arguments of room.unpin

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  | The wheel's slot. |
| `step` | number | Yes |  |  | The peg's step, counted from 0. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table with a peg wheel on it. Changes: the wheel's pegs.

```spl alone
room.use track=0 preset="drums"
room.unpin slot=1 step=0
```

```result
song.tracks[0].host.state.things[1].pins length: was 4, now 3
```

See also: [`room.pin`](cmd-room.md#room-pin), [`room.pins`](cmd-room.md#room-pins).

## room.unroll

```text
room.unroll slot=WHOLE|TEXT [track=WHOLE]
```

Take the paper out of the piano.

Table: Arguments of room.unroll

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  |  |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`room.turn`](cmd-room.md#room-turn), [`room.unpin`](cmd-room.md#room-unpin), [`room.untie`](cmd-room.md#room-untie), [`room.use`](cmd-room.md#room-use).

## room.untie

```text
room.untie string=WHOLE [track=WHOLE]
```

Takes a string or a belt off. A thing that leads nowhere is heard by the two microphones, across the air.

Table: Arguments of room.untie

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `string` | whole number | Yes |  |  | The string, counted from 0 in the order they were tied. |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

Needs: a Table in the song. Changes: the Table.

```spl alone
room.use track=0
room.untie string=1
```

```result
song.tracks[0].host.state.strings length: was 2, now 1
```

See also: [`room.tie`](cmd-room.md#room-tie), [`room.mic`](cmd-room.md#room-mic).

## room.use

```text
room.use [track=WHOLE] [preset=TEXT] [notes=TRUE]
```

Puts [the Room](#room) on a track, with a few things on it to start from. The track's sound goes in at one end and out to the song at the other. A song has one Table, so it is moved from any other track.

Table: Arguments of room.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the selected track. |
| `preset` | string | No |  |  | What it starts from, such as `first`, a fan with the track's sound led through it, or `air`, where the fan is heard across the room. |
| `notes` | true or false | No |  |  | `true` for a table that is played by the track's notes and not sent its sound. |

Needs: a track. Changes: the track's instrument.

```spl alone
room.use track=0 preset="first"
```

```result
song.tracks[0].host: added a map
```

See also: [`room.add`](cmd-room.md#room-add), [`room.off`](cmd-room.md#room-off).

## room.wear

```text
room.wear slot=WHOLE|TEXT what=TEXT [which=WHOLE] [how=NUMBER] [track=WHOLE]
```

Choose what is broken at the start.

Table: Arguments of room.wear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number or string | Yes |  |  |  |
| `what` | string | Yes |  |  |  |
| `which` | whole number | No |  |  |  |
| `how` | number | No |  |  |  |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the track the Table is on. |

See also: [`room.untie`](cmd-room.md#room-untie), [`room.use`](cmd-room.md#room-use).
