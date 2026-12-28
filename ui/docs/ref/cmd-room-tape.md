# Commands for the tape in the Room

<!-- reference -->

A loop of tape stands in the Room. It runs over bark, stone and rust, past four heads, and wears a little every lap. These commands string it, record on it and move what stands along it.

Put a tape in the song first with `room.tape.use`. There is one in a song.

Each thing that the tape runs past has a number. It keeps the number for as long as it stands there, also when another thing is taken away. In a tape that you have just put there, the numbers are the places in the list, counted from 0. The heads have numbers of their own.

Recording takes real time, so a script starts a recording and does not wait for the end of it.

The lengths of loops are in steps, where 4 steps are a beat and 16 are a bar. A script can also give a name, such as `"1/8"`, `"3 beats"` or `"2 bars"`.

The commands that start with `room.air` are for the loudspeakers and microphones round the tape.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`room.air.amp`](#room-air-amp) | Sets how much of what the microphones hear the loudspeakers play at once. |
| [`room.air.hear`](#room-air-hear) | Sets how loud you hear the microphones. |
| [`room.air.mic`](#room-air-mic) | Puts a microphone by the tape. |
| [`room.air.micLevel`](#room-air-miclevel) | Sets how much a microphone is turned up. |
| [`room.air.micMove`](#room-air-micmove) | Moves a microphone. |
| [`room.air.micTake`](#room-air-mictake) | Takes a microphone away. |
| [`room.air.speaker`](#room-air-speaker) | Puts a loudspeaker by the tape. |
| [`room.air.speakerLevel`](#room-air-speakerlevel) | Sets how loud a loudspeaker is. |
| [`room.air.speakerMove`](#room-air-speakermove) | Moves a loudspeaker. |
| [`room.air.speakerTake`](#room-air-speakertake) | Takes a loudspeaker away. |
| [`room.air.speakerTurn`](#room-air-speakerturn) | Turns a loudspeaker. |
| [`room.tape.add`](#room-tape-add) | Puts something on the table, or hangs it from the ceiling. |
| [`room.tape.again`](#room-tape-again) | Puts the recording back as it was before it wore. |
| [`room.tape.always`](#room-tape-always) | Sets whether the tape goes round while the song is stopped. |
| [`room.tape.arm`](#room-tape-arm) | Makes the song record the loop itself, each time it passes a bar. |
| [`room.tape.back`](#room-tape-back) | Runs the tape backwards, or forwards again. |
| [`room.tape.bars`](#room-tape-bars) | Sets how many bars the loop is. |
| [`room.tape.chord`](#room-tape-chord) | Plays a wide chord in the key of the song and records it on the tape. |
| [`room.tape.clean`](#room-tape-clean) | Takes the oxide off a head, or off all of them. |
| [`room.tape.clear`](#room-tape-clear) | Takes the tape off, so the table is ready for a new loop. |
| [`room.tape.cut`](#room-tape-cut) | Sets how long the ends of the next loop fade into each other. |
| [`room.tape.dish`](#room-tape-dish) | Hollows the table, so a marble rolls back to the middle. |
| [`room.tape.dist`](#room-tape-dist) | Sets how far over the tape a magnet hangs. |
| [`room.tape.drone`](#room-tape-drone) | Records one of the drones of the Drone Lab on the tape. |
| [`room.tape.dub`](#room-tape-dub) | Records on top of the loop until you run it again. |
| [`room.tape.erase`](#room-tape-erase) | Erases the sound and leaves the tape as worn as it is. |
| [`room.tape.even`](#room-tape-even) | Makes the loop a whole number of bars, the nearest to what it is. |
| [`room.tape.every`](#room-tape-every) | Sets how often a hammer or a lumpy wheel strikes, a pinch closes, a magnet swings or a log turns, in time with the song. |
| [`room.tape.feed`](#room-tape-feed) | Sets how much of what the heads play goes back to a record head. |
| [`room.tape.flick`](#room-tape-flick) | Flicks a marble. |
| [`room.tape.from`](#room-tape-from) | Chooses what the tape records. |
| [`room.tape.grid`](#room-tape-grid) | Sets what lengths snap to when you drag a head or a post. |
| [`room.tape.headAt`](#room-tape-headat) | Moves a head along the tape. |
| [`room.tape.headKind`](#room-tape-headkind) | Sets what a head does. |
| [`room.tape.headLevel`](#room-tape-headlevel) | Sets how loud a head is, or how hard it writes or wipes. |
| [`room.tape.headPan`](#room-tape-headpan) | Sets where a head is heard from left to right. |
| [`room.tape.headSet`](#room-tape-headset) | Sets one fault of a head, or its bias. |
| [`room.tape.headState`](#room-tape-headstate) | Sets what is wrong with a head, or how its bias is set, all at once. |
| [`room.tape.height`](#room-tape-height) | Sets how high a post, a hook, a pulley or a weight holds the tape. |
| [`room.tape.hiss`](#room-tape-hiss) | Sets the level of the noise of the tape. |
| [`room.tape.hold`](#room-tape-hold) | Holds the tape as worn as it is. |
| [`room.tape.keep`](#room-tape-keep) | Sets how much of the old sound a record head leaves under the new. |
| [`room.tape.later`](#room-tape-later) | Lets laps go by unheard in a few seconds. |
| [`room.tape.lean`](#room-tape-lean) | Sets which way the table tilts. |
| [`room.tape.level`](#room-tape-level) | Sets how loud the tape is in the song. |
| [`room.tape.light`](#room-tape-light) | Sets how bright the studio round the tape in the Room is. |
| [`room.tape.lock`](#room-tape-lock) | Sets the clock the loop goes by: the song's, or its own. |
| [`room.tape.material`](#room-tape-material) | Changes what a log is made of. |
| [`room.tape.more`](#room-tape-more) | Puts more tape in the loop, folded back and forth round new posts. |
| [`room.tape.move`](#room-tape-move) | Moves what holds the tape. |
| [`room.tape.on`](#room-tape-on) | Turns the tape in the Room on or off. |
| [`room.tape.period`](#room-tape-period) | Sets how long one swing of a magnet takes. |
| [`room.tape.place`](#room-tape-place) | Moves a magnet, a hammer or a pinch along the tape. |
| [`room.tape.press`](#room-tape-press) | Sets how hard a log leans on the tape, how strongly a thing moves it, or how heavy a weight or a marble is. |
| [`room.tape.pull`](#room-tape-pull) | Pulls the tape by hand. |
| [`room.tape.record`](#room-tape-record) | Records a new loop on the tape, from the next bar. |
| [`room.tape.remove`](#room-tape-remove) | Takes the tape in the Room and its tape out of the song. |
| [`room.tape.rock`](#room-tape-rock) | Turns the tilt round the table, so a marble does not come to rest. |
| [`room.tape.rocks`](#room-tape-rocks) | Turns the tilt round the table in time with the song. |
| [`room.tape.rough`](#room-tape-rough) | Sets how sharp the bark of a log is. |
| [`room.tape.run`](#room-tape-run) | Starts or stops the tape. |
| [`room.tape.secs`](#room-tape-secs) | Sets how long the loop is in seconds. |
| [`room.tape.section`](#room-tape-section) | Sets how long the tape runs from one head or thing to another, in the time of the song. |
| [`room.tape.seed`](#room-tape-seed) | Chooses the tape. |
| [`room.tape.send`](#room-tape-send) | Sets how much of the tape goes to one of the three effects of the song. |
| [`room.tape.size`](#room-tape-size) | Sets how thick a post or a log is. |
| [`room.tape.speed`](#room-tape-speed) | Sets the speed of the tape. |
| [`room.tape.spin`](#room-tape-spin) | Sets how fast a log turns. |
| [`room.tape.strength`](#room-tape-strength) | Sets how strong a magnet is. |
| [`room.tape.swing`](#room-tape-swing) | Sets how far a magnet swings to each side. |
| [`room.tape.take`](#room-tape-take) | Takes a thing off the table. |
| [`room.tape.tilt`](#room-tape-tilt) | Tilts the table, so what rolls on it rolls down. |
| [`room.tape.turn`](#room-tape-turn) | Turns a log by hand, so other bark meets the tape. |
| [`room.tape.use`](#room-tape-use) | Puts a tape in the Room, set out as one of the starting tables. |

## room.air.amp

```text
room.air.amp value=NUMBER
```

Sets how much of what the microphones hear the loudspeakers play at once. Enough of it howls, at a note that their distance sets.

Table: Arguments of room.air.amp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 | The amount, from 0 to 100. |

Needs: a loudspeaker or a microphone by the tape. Changes: the air round the tape.

```spl alone
room.tape.use value="BARK"
room.air.speaker
room.air.amp value=30
```

```result
song.tapeTable.air.amp: was 0, now 30
```

See also: [`room.air.hear`](cmd-room-tape.md#room-air-hear).

## room.air.hear

```text
room.air.hear value=NUMBER
```

Sets how loud you hear the microphones.

Table: Arguments of room.air.hear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 | The level, from 0 to 100. |

Needs: a loudspeaker or a microphone by the tape. Changes: the air round the tape.

```spl alone
room.tape.use value="BARK"
room.air.speaker
room.air.hear value=50
```

The song does not change.

See also: [`room.air.amp`](cmd-room-tape.md#room-air-amp).

## room.air.mic

```text
room.air.mic [x=NUMBER] [y=NUMBER] [turn=NUMBER]
```

Puts a microphone by the tape. What it hears goes back on the tape at a record head.

Table: Arguments of room.air.mic

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `x` | number | No |  |  | Where it stands across, in centimetres from the middle. Leave it out for a free place. |
| `y` | number | No |  |  | Where it stands down, in centimetres from the middle. Leave it out for a free place. |
| `turn` | number | No |  |  | Which way it faces, in degrees. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the air round the tape.

```spl alone
room.tape.use value="BARK"
room.air.mic
```

```result
song.tapeTable.air: added a map
```

See also: [`room.air.speaker`](cmd-room-tape.md#room-air-speaker).

## room.air.micLevel

```text
room.air.micLevel mic=WHOLE value=NUMBER
```

Sets how much a microphone is turned up.

Table: Arguments of room.air.micLevel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mic` | whole number | Yes |  |  | The microphone, counted from 0. |
| `value` | number | Yes | 0 to 100 |  | The level, from 0 to 100. |

Needs: a microphone by the tape, from `room.air.mic`. Changes: the air round the tape.

```spl alone
room.tape.use value="BARK"
room.air.mic
room.air.micLevel mic=0 value=70
```

```result
song.tapeTable.air.mics[0].level: was 50, now 70
```

See also: [`room.air.speakerLevel`](cmd-room-tape.md#room-air-speakerlevel).

## room.air.micMove

```text
room.air.micMove mic=WHOLE x=NUMBER y=NUMBER
```

Moves a microphone. Near enough to a loudspeaker, it howls.

Table: Arguments of room.air.micMove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mic` | whole number | Yes |  |  | The microphone, counted from 0. |
| `x` | number | Yes |  |  | Where it stands across, in centimetres from the middle. |
| `y` | number | Yes |  |  | Where it stands down, in centimetres from the middle. |

Needs: a microphone by the tape, from `room.air.mic`. Changes: the air round the tape.

```spl alone
room.tape.use value="BARK"
room.air.mic
room.air.micMove mic=0 x=60 y=40
```

```result
song.tapeTable.air.mics[0].y: was 210, now 40
```

See also: [`room.air.speakerMove`](cmd-room-tape.md#room-air-speakermove).

## room.air.micTake

```text
room.air.micTake mic=WHOLE
```

Takes a microphone away.

Table: Arguments of room.air.micTake

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mic` | whole number | Yes |  |  | The microphone, counted from 0. |

Needs: a microphone by the tape, from `room.air.mic`. Changes: the air round the tape.

```spl alone
room.tape.use value="BARK"
room.air.mic
room.air.micTake mic=0
```

```result
song.tapeTable.air.mics length: was 1, now 0
```

See also: [`room.air.speakerTake`](cmd-room-tape.md#room-air-speakertake).

## room.air.speaker

```text
room.air.speaker [x=NUMBER] [y=NUMBER] [turn=NUMBER]
```

Puts a loudspeaker by the tape. It plays what the heads hear into the air.

Table: Arguments of room.air.speaker

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `x` | number | No |  |  | Where it stands across, in centimetres from the middle. Leave it out for a free place. |
| `y` | number | No |  |  | Where it stands down, in centimetres from the middle. Leave it out for a free place. |
| `turn` | number | No |  |  | Which way it faces, in degrees. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the air round the tape.

```spl alone
room.tape.use value="BARK"
room.air.speaker
```

```result
song.tapeTable.air: added a map
```

See also: [`room.air.mic`](cmd-room-tape.md#room-air-mic).

## room.air.speakerLevel

```text
room.air.speakerLevel speaker=WHOLE value=NUMBER
```

Sets how loud a loudspeaker is.

Table: Arguments of room.air.speakerLevel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `speaker` | whole number | Yes |  |  | The loudspeaker, counted from 0. |
| `value` | number | Yes | 0 to 100 |  | The level, from 0 to 100. |

Needs: a loudspeaker by the tape, from `room.air.speaker`. Changes: the air round the tape.

```spl alone
room.tape.use value="BARK"
room.air.speaker
room.air.speakerLevel speaker=0 value=70
```

```result
song.tapeTable.air.speakers[0].level: was 50, now 70
```

See also: [`room.air.micLevel`](cmd-room-tape.md#room-air-miclevel).

## room.air.speakerMove

```text
room.air.speakerMove speaker=WHOLE x=NUMBER y=NUMBER
```

Moves a loudspeaker. Nearer to a microphone, it is louder and sooner there.

Table: Arguments of room.air.speakerMove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `speaker` | whole number | Yes |  |  | The loudspeaker, counted from 0. |
| `x` | number | Yes |  |  | Where it stands across, in centimetres from the middle. |
| `y` | number | Yes |  |  | Where it stands down, in centimetres from the middle. |

Needs: a loudspeaker by the tape, from `room.air.speaker`. Changes: the air round the tape.

```spl alone
room.tape.use value="BARK"
room.air.speaker
room.air.speakerMove speaker=0 x=60 y=40
```

```result
song.tapeTable.air.speakers[0].x: was -200, now 60
song.tapeTable.air.speakers[0].y: was 150, now 40
```

See also: [`room.air.speakerTurn`](cmd-room-tape.md#room-air-speakerturn).

## room.air.speakerTake

```text
room.air.speakerTake speaker=WHOLE
```

Takes a loudspeaker away.

Table: Arguments of room.air.speakerTake

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `speaker` | whole number | Yes |  |  | The loudspeaker, counted from 0. |

Needs: a loudspeaker by the tape, from `room.air.speaker`. Changes: the air round the tape.

```spl alone
room.tape.use value="BARK"
room.air.speaker
room.air.speakerTake speaker=0
```

```result
song.tapeTable.air.speakers length: was 1, now 0
```

See also: [`room.air.micTake`](cmd-room-tape.md#room-air-mictake).

## room.air.speakerTurn

```text
room.air.speakerTurn speaker=WHOLE value=NUMBER
```

Turns a loudspeaker. It is loudest straight ahead.

Table: Arguments of room.air.speakerTurn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `speaker` | whole number | Yes |  |  | The loudspeaker, counted from 0. |
| `value` | number | Yes | 0 to 360 |  | Which way it faces, from 0 to 360 degrees. |

Needs: a loudspeaker by the tape, from `room.air.speaker`. Changes: the air round the tape.

```spl alone
room.tape.use value="BARK"
room.air.speaker
room.air.speakerTurn speaker=0 value=90
```

```result
song.tapeTable.air.speakers[0].turn: was 0, now 90
```

See also: [`room.air.speakerMove`](cmd-room-tape.md#room-air-speakermove).

## room.tape.add

```text
room.tape.add kind=TEXT [x=NUMBER] [y=NUMBER] [at=NUMBER] [z=NUMBER]
```

Puts something on the table, or hangs it from the ceiling. There is room for 48.

Table: Arguments of room.tape.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `kind` | string | Yes |  |  | What it is. These hold the tape: `"POST"`, `"HOOK"`, `"PULLEY"` and `"WEIGHT"`. A weight needs tape that hangs from a hook or a pulley. These wear it: `"PINE"`, `"BIRCH"`, `"OAK"`, `"SAND"`, `"STONE"`, `"GLASS"`, `"FELT"`, `"IRON"`, `"TIN"`, `"ICE"`, `"HONEY"` and `"MAGNET"`. These move it: `"MARBLE"`, `"CAM"`, `"HAMMER"`, `"ARM"`, `"ROLLER"` and `"PINCH"`. |
| `x` | number | No |  |  | The place across the table in centimetres. 0 is the middle. |
| `y` | number | No |  |  | The place down the table in centimetres. 0 is the middle. |
| `at` | number | No |  |  | The place round the loop, from 0 to 1, in place of `x` and `y`. |
| `z` | number | No |  |  | How high it holds the tape, in centimetres over the floor. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.add kind="BIRCH" x=50 y=0
```

```result
song.tapeTable.cm: was 304.8, now 306
song.tapeTable.things length: was 5, now 6
song.tapeTable.way length: was 5, now 6
song.tapeTable.heads[0].at: was 0.06, now 0.0772
and 3 more changes
```

See also: [`room.tape.move`](cmd-room-tape.md#room-tape-move), [`room.tape.height`](cmd-room-tape.md#room-tape-height), [`room.tape.take`](cmd-room-tape.md#room-tape-take).

## room.tape.again

```text
room.tape.again
```

Puts the recording back as it was before it wore.

Needs: a loop on the tape, from `room.tape.record`. Changes: the tape.

This command has no example here. It needs a loop on the tape, and recording takes real time.

See also: [`room.tape.add`](cmd-room-tape.md#room-tape-add), [`room.tape.always`](cmd-room-tape.md#room-tape-always), [`room.tape.arm`](cmd-room-tape.md#room-tape-arm).

## room.tape.always

```text
room.tape.always [value=WHOLE]
```

Sets whether the tape goes round while the song is stopped.

Table: Arguments of room.tape.always

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | No |  |  | 1 for on, 0 for off. Without it, the command changes from one to the other. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.always value=0
```

```result
song.tapeTable.always: was 1, now 0
```

See also: [`room.tape.add`](cmd-room-tape.md#room-tape-add), [`room.tape.again`](cmd-room-tape.md#room-tape-again), [`room.tape.arm`](cmd-room-tape.md#room-tape-arm), [`room.tape.back`](cmd-room-tape.md#room-tape-back).

## room.tape.arm

```text
room.tape.arm value=NUMBER
```

Makes the song record the loop itself, each time it passes a bar.

Table: Arguments of room.tape.arm

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The bar, counted from 0. Use -1 to record by hand. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.arm value=0
```

```result
song.tapeTable.arm: was -1, now 0
```

See also: [`room.tape.again`](cmd-room-tape.md#room-tape-again), [`room.tape.always`](cmd-room-tape.md#room-tape-always), [`room.tape.back`](cmd-room-tape.md#room-tape-back), [`room.tape.bars`](cmd-room-tape.md#room-tape-bars).

## room.tape.back

```text
room.tape.back [value=WHOLE]
```

Runs the tape backwards, or forwards again. It slows, stops and comes up to speed. With bars, it comes up on a beat of the song.

Table: Arguments of room.tape.back

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | No |  |  | 1 for backwards, 0 for forwards. Without it, the command changes from one to the other. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.back value=1
```

```result
song.tapeTable.back: was 0, now 1
```

See also: [`room.tape.pull`](cmd-room-tape.md#room-tape-pull), [`room.tape.lock`](cmd-room-tape.md#room-tape-lock).

## room.tape.bars

```text
room.tape.bars value=NUMBER
```

Sets how many bars the loop is. The table is drawn out or in until its path takes that much tape.

Table: Arguments of room.tape.bars

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The number of bars. 3.25 is three bars and a beat. The loop is an hour at most. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.bars value=2
```

```result
song.tapeTable.bars: was 8, now 2
song.tapeTable.cm: was 304.8, now 84.74
song.tapeTable.things[0].x: was -50.215, now -10.513
song.tapeTable.things[0].y: was -23.926, now -3.12
and 16 more changes
```

See also: [`room.tape.arm`](cmd-room-tape.md#room-tape-arm), [`room.tape.back`](cmd-room-tape.md#room-tape-back), [`room.tape.chord`](cmd-room-tape.md#room-tape-chord), [`room.tape.clean`](cmd-room-tape.md#room-tape-clean).

## room.tape.chord

```text
room.tape.chord [value=TEXT]
```

Plays a wide chord in the key of the song and records it on the tape.

Table: Arguments of room.tape.chord

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | The sound: `"PAD"`, `"CHOIR"`, `"REEDS"` or `"ANALOG"`. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape.

This command has no example here. It plays the sound on a second engine, which a script run without a page does not have.

See also: [`room.tape.drone`](cmd-room-tape.md#room-tape-drone), [`room.tape.record`](cmd-room-tape.md#room-tape-record).

## room.tape.clean

```text
room.tape.clean [head=WHOLE]
```

Takes the oxide off a head, or off all of them.

Table: Arguments of room.tape.clean

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `head` | whole number | No |  |  | The head's number. The first four are 0 to 3. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room and the heads.

```spl alone
room.tape.use value="BARK"
room.tape.headState head=0 value="DIRTY"
room.tape.clean head=0
```

```result
song.tapeTable.heads[0].set.dirt: was 0.4, now 0
```

See also: [`room.tape.headState`](cmd-room-tape.md#room-tape-headstate).

## room.tape.clear

```text
room.tape.clear
```

Takes the tape off, so the table is ready for a new loop.

Needs: a loop on the tape, from `room.tape.record`. Changes: the tape in the Room.

This command has no example here. It needs a loop on the tape, and recording takes real time.

See also: [`room.tape.chord`](cmd-room-tape.md#room-tape-chord), [`room.tape.clean`](cmd-room-tape.md#room-tape-clean), [`room.tape.cut`](cmd-room-tape.md#room-tape-cut), [`room.tape.dish`](cmd-room-tape.md#room-tape-dish).

## room.tape.cut

```text
room.tape.cut value=NUMBER
```

Sets how long the ends of the next loop fade into each other.

Table: Arguments of room.tape.cut

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0.005 to 2 | 0.03 | The length in seconds. A long one suits a held chord and a short one suits a beat. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.cut value=1.5
```

The song does not change.

See also: [`room.tape.clean`](cmd-room-tape.md#room-tape-clean), [`room.tape.clear`](cmd-room-tape.md#room-tape-clear), [`room.tape.dish`](cmd-room-tape.md#room-tape-dish), [`room.tape.dist`](cmd-room-tape.md#room-tape-dist).

## room.tape.dish

```text
room.tape.dish value=NUMBER
```

Hollows the table, so a marble rolls back to the middle.

Table: Arguments of room.tape.dish

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 | How deep the hollow is. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="MARBLES"
room.tape.dish value=20
```

```result
song.tapeTable.dish: was 12, now 20
```

See also: [`room.tape.clear`](cmd-room-tape.md#room-tape-clear), [`room.tape.cut`](cmd-room-tape.md#room-tape-cut), [`room.tape.dist`](cmd-room-tape.md#room-tape-dist), [`room.tape.drone`](cmd-room-tape.md#room-tape-drone).

## room.tape.dist

```text
room.tape.dist thing=WHOLE value=NUMBER
```

Sets how far over the tape a magnet hangs.

Table: Arguments of room.tape.dist

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes | 0.2 to 8 |  | The distance in centimetres. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="PENDULUM"
room.tape.dist thing=4 value=2
```

```result
song.tapeTable.things[4].dist: was 1, now 2
```

See also: [`room.tape.cut`](cmd-room-tape.md#room-tape-cut), [`room.tape.dish`](cmd-room-tape.md#room-tape-dish), [`room.tape.drone`](cmd-room-tape.md#room-tape-drone), [`room.tape.dub`](cmd-room-tape.md#room-tape-dub).

## room.tape.drone

```text
room.tape.drone [value=TEXT]
```

Records one of the drones of the Drone Lab on the tape.

Table: Arguments of room.tape.drone

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | The name of the drone, such as `"cab55"`. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape.

This command has no example here. It plays the sound on a second engine, which a script run without a page does not have.

See also: [`room.tape.chord`](cmd-room-tape.md#room-tape-chord).

## room.tape.dub

```text
room.tape.dub
```

Records on top of the loop until you run it again.

Needs: a loop on the tape, from `room.tape.record`. Changes: the tape.

This command has no example here. It needs a loop on the tape, and recording takes real time.

See also: [`room.tape.dist`](cmd-room-tape.md#room-tape-dist), [`room.tape.drone`](cmd-room-tape.md#room-tape-drone), [`room.tape.erase`](cmd-room-tape.md#room-tape-erase), [`room.tape.even`](cmd-room-tape.md#room-tape-even).

## room.tape.erase

```text
room.tape.erase
```

Erases the sound and leaves the tape as worn as it is. `room.tape.again` brings the recording back.

Needs: a loop on the tape, from `room.tape.record`. Changes: the tape.

This command has no example here. It needs a loop on the tape, and recording takes real time.

See also: [`room.tape.drone`](cmd-room-tape.md#room-tape-drone), [`room.tape.dub`](cmd-room-tape.md#room-tape-dub), [`room.tape.even`](cmd-room-tape.md#room-tape-even), [`room.tape.every`](cmd-room-tape.md#room-tape-every).

## room.tape.even

```text
room.tape.even
```

Makes the loop a whole number of bars, the nearest to what it is.

Needs: a tape in the Room that goes by the song's clock. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.bars value=3.25
room.tape.even
```

```result
song.tapeTable.bars: was 3.25, now 3
song.tapeTable.cm: was 123.82, now 114.3
song.tapeTable.things[0].x: was -17.922, now -16.169
song.tapeTable.things[0].y: was -7.002, now -6.083
and 16 more changes
```

See also: [`room.tape.bars`](cmd-room-tape.md#room-tape-bars).

## room.tape.every

```text
room.tape.every thing=WHOLE value=NUMBER
```

Sets how often a hammer or a lumpy wheel strikes, a pinch closes, a magnet swings or a log turns, in time with the song.

Table: Arguments of room.tape.every

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes |  |  | The time in sixteenths: 4 is a beat. 0 goes by its own seconds. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="STUMBLE"
room.tape.add kind="HAMMER"
room.tape.every thing=6 value=0
```

```result
song.tapeTable.things[6].every: was 8, now 0
```

See also: [`room.tape.erase`](cmd-room-tape.md#room-tape-erase), [`room.tape.even`](cmd-room-tape.md#room-tape-even), [`room.tape.feed`](cmd-room-tape.md#room-tape-feed), [`room.tape.flick`](cmd-room-tape.md#room-tape-flick).

## room.tape.feed

```text
room.tape.feed value=NUMBER
```

Sets how much of what the heads play goes back to a record head.

Table: Arguments of room.tape.feed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 | The amount. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.feed value=35
```

```result
song.tapeTable.feed: was 0, now 35
```

See also: [`room.tape.even`](cmd-room-tape.md#room-tape-even), [`room.tape.every`](cmd-room-tape.md#room-tape-every), [`room.tape.flick`](cmd-room-tape.md#room-tape-flick), [`room.tape.from`](cmd-room-tape.md#room-tape-from).

## room.tape.flick

```text
room.tape.flick thing=WHOLE speedX=NUMBER speedY=NUMBER
```

Flicks a marble. The flick is kept with the song, so the marble rolls the same way each time.

Table: Arguments of room.tape.flick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `speedX` | number | Yes |  |  | The speed to the right, in centimetres a second. |
| `speedY` | number | Yes |  |  | The speed to the front, in centimetres a second. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="MARBLES"
room.tape.flick thing=4 speedX=80 speedY=-40
```

```result
song.tapeTable.things[4].vx: was 74, now 80
song.tapeTable.things[4].vy: was 41, now -40
```

See also: [`room.tape.every`](cmd-room-tape.md#room-tape-every), [`room.tape.feed`](cmd-room-tape.md#room-tape-feed), [`room.tape.from`](cmd-room-tape.md#room-tape-from), [`room.tape.grid`](cmd-room-tape.md#room-tape-grid).

## room.tape.from

```text
room.tape.from value=WHOLE
```

Chooses what the tape records.

Table: Arguments of room.tape.from

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The track, counted from 0. Use -1 for the whole song and -2 for nothing. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.from value=0
```

```result
song.tapeTable.from: was -1, now 0
```

See also: [`room.tape.feed`](cmd-room-tape.md#room-tape-feed), [`room.tape.flick`](cmd-room-tape.md#room-tape-flick), [`room.tape.grid`](cmd-room-tape.md#room-tape-grid), [`room.tape.headAt`](cmd-room-tape.md#room-tape-headat).

## room.tape.grid

```text
room.tape.grid value=NUMBER
```

Sets what lengths snap to when you drag a head or a post.

Table: Arguments of room.tape.grid

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The step in sixteenths: 4 is a beat. 0 snaps to nothing. |

Needs: a tape in the Room that goes by the song's clock. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.grid value=2
```

```result
song.tapeTable.grid: was 4, now 2
```

See also: [`room.tape.section`](cmd-room-tape.md#room-tape-section).

## room.tape.headAt

```text
room.tape.headAt head=WHOLE value=NUMBER
```

Moves a head along the tape. A head that plays bends in pitch as it moves.

Table: Arguments of room.tape.headAt

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `head` | whole number | Yes |  |  | The head's number. The first four are 0 to 3. |
| `value` | number | Yes | 0 to 1 |  | The place, from 0 to 1 round the loop. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.headAt head=0 value=0.5
```

```result
song.tapeTable.heads[0].at: was 0.06, now 0.4517
song.tapeTable.heads[1].at: was 0.2162, now 0.6079
song.tapeTable.heads[2].at: was 0.435, now 0.8267
```

See also: [`room.tape.from`](cmd-room-tape.md#room-tape-from), [`room.tape.grid`](cmd-room-tape.md#room-tape-grid), [`room.tape.headKind`](cmd-room-tape.md#room-tape-headkind), [`room.tape.headLevel`](cmd-room-tape.md#room-tape-headlevel).

## room.tape.headKind

```text
room.tape.headKind head=WHOLE value=TEXT
```

Sets what a head does.

Table: Arguments of room.tape.headKind

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `head` | whole number | Yes |  |  | The head's number. The first four are 0 to 3. |
| `value` | string | Yes |  |  | `"PLAY"` hears the tape, `"RECORD"` writes on it and `"ERASE"` wipes it. `"LOSS"` plays only what was lost since the play head before it. `"OFF"` lifts the head. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.headKind head=3 value="LOSS"
```

```result
song.tapeTable.heads[3].kind: was "OFF", now "LOSS"
```

See also: [`room.tape.grid`](cmd-room-tape.md#room-tape-grid), [`room.tape.headAt`](cmd-room-tape.md#room-tape-headat), [`room.tape.headLevel`](cmd-room-tape.md#room-tape-headlevel), [`room.tape.headPan`](cmd-room-tape.md#room-tape-headpan).

## room.tape.headLevel

```text
room.tape.headLevel head=WHOLE value=NUMBER
```

Sets how loud a head is, or how hard it writes or wipes.

Table: Arguments of room.tape.headLevel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `head` | whole number | Yes |  |  | The head's number. The first four are 0 to 3. |
| `value` | number | Yes | 0 to 100 |  | The level. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.headLevel head=0 value=60
```

```result
song.tapeTable.heads[0].level: was 75, now 60
```

See also: [`room.tape.headAt`](cmd-room-tape.md#room-tape-headat), [`room.tape.headKind`](cmd-room-tape.md#room-tape-headkind), [`room.tape.headPan`](cmd-room-tape.md#room-tape-headpan), [`room.tape.headSet`](cmd-room-tape.md#room-tape-headset).

## room.tape.headPan

```text
room.tape.headPan head=WHOLE value=NUMBER
```

Sets where a head is heard from left to right.

Table: Arguments of room.tape.headPan

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `head` | whole number | Yes |  |  | The head's number. The first four are 0 to 3. |
| `value` | number | Yes | -100 to 100 |  | The place. Negative values are left. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.headPan head=1 value=-40
```

```result
song.tapeTable.heads[1].pan: was -70, now -40
```

See also: [`room.tape.headKind`](cmd-room-tape.md#room-tape-headkind), [`room.tape.headLevel`](cmd-room-tape.md#room-tape-headlevel), [`room.tape.headSet`](cmd-room-tape.md#room-tape-headset), [`room.tape.headState`](cmd-room-tape.md#room-tape-headstate).

## room.tape.headSet

```text
room.tape.headSet head=WHOLE what=TEXT value=NUMBER
```

Sets one fault of a head, or its bias.

Table: Arguments of room.tape.headSet

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `head` | whole number | Yes |  |  | The head's number. The first four are 0 to 3. |
| `what` | string | Yes |  |  | The fault: `"worn"`, `"dirt"`, `"cakes"`, `"tilt"`, `"magnet"`, `"loose"`, `"crack"`, `"left"`, `"right"`, `"hum"`, `"mains"`, `"cross"`, `"bias"`, `"dc"`, `"unsteady"` or `"drive"`. |
| `value` | number | Yes | 0 to 1 |  | How much, from 0 to 1. `"tilt"` goes from -2 to 2 degrees, `"bias"` from 0 to 2 with 1 as lined up, `"drive"` from 0 to 24 dB, and `"mains"` is 50 or 60. For `"left"` and `"right"`, 1 is a good side. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.headSet head=0 what="tilt" value=0.6
```

```result
song.tapeTable.heads[0].set.tilt: was 0, now 0.6
```

See also: [`room.tape.headState`](cmd-room-tape.md#room-tape-headstate).

## room.tape.headState

```text
room.tape.headState head=WHOLE value=TEXT
```

Sets what is wrong with a head, or how its bias is set, all at once.

Table: Arguments of room.tape.headState

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `head` | whole number | Yes |  |  | The head's number. The first four are 0 to 3. |
| `value` | string | Yes |  |  | For a play head: `"GOOD"`, `"WORN"`, `"DIRTY"`, `"CROOKED"`, `"MAGNETISED"`, `"LOOSE"`, `"CRACKED"`, `"ONE SIDE"`, `"HUMMING"`, `"LEAKING"` or `"OLD TIMER"`. For a record head: `"LINED UP"`, `"UNDER-BIASED"`, `"OVER-BIASED"`, `"NO BIAS"`, `"DC BIAS"`, `"UNSTEADY"` or `"TOO LOUD"`. For an erase head: `"WIPES CLEAN"`, `"WEAK"` or `"MAGNET"`. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.headState head=0 value="LOOSE"
```

```result
song.tapeTable.heads[0].set.loose: was 0, now 0.6
```

See also: [`room.tape.headSet`](cmd-room-tape.md#room-tape-headset), [`room.tape.clean`](cmd-room-tape.md#room-tape-clean).

## room.tape.height

```text
room.tape.height thing=WHOLE value=NUMBER [snap=TRUE]
```

Sets how high a post, a hook, a pulley or a weight holds the tape. The loop is as long as its path, up and down too.

Table: Arguments of room.tape.height

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes |  |  | The height over the floor in centimetres: 5.3 to 120 for a post, 20 to 225 for what hangs. A weight hangs no higher than the tape would run without it. |
| `snap` | true or false | No |  |  | `true` stops it where the loop is a whole number of beats, or of what `room.tape.grid` says. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="CEILING"
room.tape.height thing=2 value=150
```

```result
song.tapeTable.bars: was 12, now 13.75
song.tapeTable.cm: was 457.2, now 519.99
song.tapeTable.things[1].at: was 0.0896, now 0.0787
song.tapeTable.things[2].z: was 118, now 150
and 8 more changes
```

See also: [`room.tape.add`](cmd-room-tape.md#room-tape-add), [`room.tape.move`](cmd-room-tape.md#room-tape-move).

## room.tape.hiss

```text
room.tape.hiss value=NUMBER
```

Sets the level of the noise of the tape.

Table: Arguments of room.tape.hiss

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 20 | The level. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.hiss value=40
```

```result
song.tapeTable.hiss: was 20, now 40
```

See also: [`room.tape.headState`](cmd-room-tape.md#room-tape-headstate), [`room.tape.height`](cmd-room-tape.md#room-tape-height), [`room.tape.hold`](cmd-room-tape.md#room-tape-hold), [`room.tape.keep`](cmd-room-tape.md#room-tape-keep).

## room.tape.hold

```text
room.tape.hold [value=WHOLE]
```

Holds the tape as worn as it is. The loop plays on and nothing wears it.

Table: Arguments of room.tape.hold

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | No |  |  | 1 for on, 0 for off. Without it, the command changes from one to the other. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.hold value=1
```

```result
song.tapeTable.hold: was 0, now 1
```

See also: [`room.tape.height`](cmd-room-tape.md#room-tape-height), [`room.tape.hiss`](cmd-room-tape.md#room-tape-hiss), [`room.tape.keep`](cmd-room-tape.md#room-tape-keep), [`room.tape.later`](cmd-room-tape.md#room-tape-later).

## room.tape.keep

```text
room.tape.keep value=NUMBER
```

Sets how much of the old sound a record head leaves under the new.

Table: Arguments of room.tape.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 100 | The amount. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.keep value=88
```

```result
song.tapeTable.keep: was 100, now 88
```

See also: [`room.tape.hiss`](cmd-room-tape.md#room-tape-hiss), [`room.tape.hold`](cmd-room-tape.md#room-tape-hold), [`room.tape.later`](cmd-room-tape.md#room-tape-later), [`room.tape.lean`](cmd-room-tape.md#room-tape-lean).

## room.tape.later

```text
room.tape.later [value=NUMBER]
```

Lets laps go by unheard in a few seconds. The logs, the magnets and the heads do to the tape what they would have done. Run it again to stop there.

Table: Arguments of room.tape.later

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | No |  |  | How many laps. |

Needs: a loop on the tape, from `room.tape.record`. Changes: the tape.

This command has no example here. It needs a loop on the tape, and recording takes real time.

See also: [`room.tape.hold`](cmd-room-tape.md#room-tape-hold), [`room.tape.again`](cmd-room-tape.md#room-tape-again).

## room.tape.lean

```text
room.tape.lean value=NUMBER
```

Sets which way the table tilts.

Table: Arguments of room.tape.lean

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 360 | 0 | The direction, in degrees. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="MARBLES"
room.tape.lean value=90
```

```result
song.tapeTable.lean: added 90
```

See also: [`room.tape.keep`](cmd-room-tape.md#room-tape-keep), [`room.tape.later`](cmd-room-tape.md#room-tape-later), [`room.tape.level`](cmd-room-tape.md#room-tape-level), [`room.tape.light`](cmd-room-tape.md#room-tape-light).

## room.tape.level

```text
room.tape.level value=NUMBER
```

Sets how loud the tape is in the song.

Table: Arguments of room.tape.level

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 85 | The level. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.level value=70
```

```result
song.tapeTable.level: was 85, now 70
```

See also: [`room.tape.later`](cmd-room-tape.md#room-tape-later), [`room.tape.lean`](cmd-room-tape.md#room-tape-lean), [`room.tape.light`](cmd-room-tape.md#room-tape-light), [`room.tape.lock`](cmd-room-tape.md#room-tape-lock).

## room.tape.light

```text
room.tape.light value=NUMBER
```

Sets how bright the studio round the tape in the Room is.

Table: Arguments of room.tape.light

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 80 | The light. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.light value=60
```

```result
song.tapeTable.light: added 60
```

See also: [`room.tape.lean`](cmd-room-tape.md#room-tape-lean), [`room.tape.level`](cmd-room-tape.md#room-tape-level), [`room.tape.lock`](cmd-room-tape.md#room-tape-lock), [`room.tape.material`](cmd-room-tape.md#room-tape-material).

## room.tape.lock

```text
room.tape.lock value=TEXT
```

Sets the clock the loop goes by: the song's, or its own.

Table: Arguments of room.tape.lock

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | `"BARS"` for the song's clock: whole beats, at any tempo. `"FREE"` for its own: the loop is as long as its tape. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.lock value="FREE"
room.tape.secs value=9
```

```result
song.tapeTable.secs: was 16, now 9
song.tapeTable.cm: was 304.8, now 171.45
song.tapeTable.things[0].x: was -50.215, now -26.531
song.tapeTable.things[0].y: was -23.926, now -11.514
and 16 more changes
```

See also: [`room.tape.level`](cmd-room-tape.md#room-tape-level), [`room.tape.light`](cmd-room-tape.md#room-tape-light), [`room.tape.material`](cmd-room-tape.md#room-tape-material), [`room.tape.more`](cmd-room-tape.md#room-tape-more).

## room.tape.material

```text
room.tape.material thing=WHOLE value=TEXT
```

Changes what a log is made of. Sandpaper takes the top evenly, stone makes the tape wobble, and glass makes it squeal. Felt drags and leaves fluff, iron prints a little noise, and tin hums. Ice melts and wets the tape, and honey sticks and lets go.

Table: Arguments of room.tape.material

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | string | Yes |  |  | `"PINE"`, `"BIRCH"`, `"OAK"`, `"SANDPAPER"`, `"STONE"`, `"GLASS"`, `"FELT"`, `"IRON"`, `"TIN"`, `"ICE"` or `"HONEY"`. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.material thing=3 value="TIN"
```

```result
song.tapeTable.cm: was 304.8, now 304.25
song.tapeTable.things[1].at: was 0.3403, now 0.3409
song.tapeTable.things[2].at: was 0.504, now 0.5048
song.tapeTable.things[3].kind: was "PINE", now "TIN"
and 6 more changes
```

See also: [`room.tape.light`](cmd-room-tape.md#room-tape-light), [`room.tape.lock`](cmd-room-tape.md#room-tape-lock), [`room.tape.more`](cmd-room-tape.md#room-tape-more), [`room.tape.move`](cmd-room-tape.md#room-tape-move).

## room.tape.more

```text
room.tape.more value=NUMBER [folds=WHOLE]
```

Puts more tape in the loop, folded back and forth round new posts.

Table: Arguments of room.tape.more

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | How much more tape, in metres. |
| `folds` | whole number | No |  |  | How many times it goes out and back. Without it, as many as suit the length. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.more value=50
```

```result
song.tapeTable.bars: was 8, now 139.25
song.tapeTable.cm: was 304.8, now 5304.81
song.tapeTable.things length: was 5, now 14
song.tapeTable.way length: was 5, now 14
and 4 more changes
```

See also: [`room.tape.move`](cmd-room-tape.md#room-tape-move), [`room.tape.secs`](cmd-room-tape.md#room-tape-secs).

## room.tape.move

```text
room.tape.move thing=WHOLE x=NUMBER y=NUMBER [snap=TRUE]
```

Moves what holds the tape. The loop is as long as its path, so a post pulled out makes a longer loop. The tape never goes through anything, itself least of all: what is in the way is pushed along with it.

Table: Arguments of room.tape.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `x` | number | Yes |  |  | The place across the table in centimetres. 0 is the middle. |
| `y` | number | Yes |  |  | The place down the table in centimetres. 0 is the middle. |
| `snap` | true or false | No |  |  | `true` stops it where the loop is a whole number of beats, or of what `room.tape.grid` says. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.move thing=3 x=10 y=-26
```

```result
song.tapeTable.bars: was 8, now 9.25
song.tapeTable.cm: was 304.8, now 356.86
song.tapeTable.things[1].at: was 0.3403, now 0.2935
song.tapeTable.things[2].at: was 0.504, now 0.4351
and 9 more changes
```

See also: [`room.tape.material`](cmd-room-tape.md#room-tape-material), [`room.tape.more`](cmd-room-tape.md#room-tape-more), [`room.tape.on`](cmd-room-tape.md#room-tape-on), [`room.tape.period`](cmd-room-tape.md#room-tape-period).

## room.tape.on

```text
room.tape.on [value=WHOLE]
```

Turns the tape in the Room on or off. Off, it is silent and the tape stands still.

Table: Arguments of room.tape.on

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | No |  |  | 1 for on, 0 for off. Without it, the command changes from one to the other. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.on value=0
```

```result
song.tapeTable.on: was 1, now 0
```

See also: [`room.tape.more`](cmd-room-tape.md#room-tape-more), [`room.tape.move`](cmd-room-tape.md#room-tape-move), [`room.tape.period`](cmd-room-tape.md#room-tape-period), [`room.tape.place`](cmd-room-tape.md#room-tape-place).

## room.tape.period

```text
room.tape.period thing=WHOLE value=NUMBER
```

Sets how long one swing of a magnet takes.

Table: Arguments of room.tape.period

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes | 0.2 to 120 |  | The time in seconds. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="PENDULUM"
room.tape.period thing=4 value=5
```

```result
song.tapeTable.things[4].period: was 10.75, now 5
```

See also: [`room.tape.move`](cmd-room-tape.md#room-tape-move), [`room.tape.on`](cmd-room-tape.md#room-tape-on), [`room.tape.place`](cmd-room-tape.md#room-tape-place), [`room.tape.press`](cmd-room-tape.md#room-tape-press).

## room.tape.place

```text
room.tape.place thing=WHOLE value=NUMBER
```

Moves a magnet, a hammer or a pinch along the tape.

Table: Arguments of room.tape.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes | 0 to 1 |  | The place, from 0 to 1 round the loop. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="PENDULUM"
room.tape.place thing=4 value=0.4
```

```result
song.tapeTable.things[4].at: was 0.78, now 0.3867
```

See also: [`room.tape.on`](cmd-room-tape.md#room-tape-on), [`room.tape.period`](cmd-room-tape.md#room-tape-period), [`room.tape.press`](cmd-room-tape.md#room-tape-press), [`room.tape.pull`](cmd-room-tape.md#room-tape-pull).

## room.tape.press

```text
room.tape.press thing=WHOLE value=NUMBER
```

Sets how hard a log leans on the tape, how strongly a thing moves it, or how heavy a weight or a marble is.

Table: Arguments of room.tape.press

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes | 0 to 100 |  | The pressure. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.press thing=3 value=80
```

```result
song.tapeTable.things[3].press: was 60, now 80
```

See also: [`room.tape.period`](cmd-room-tape.md#room-tape-period), [`room.tape.place`](cmd-room-tape.md#room-tape-place), [`room.tape.pull`](cmd-room-tape.md#room-tape-pull), [`room.tape.record`](cmd-room-tape.md#room-tape-record).

## room.tape.pull

```text
room.tape.pull length=NUMBER [hold=TRUE]
```

Pulls the tape by hand. You hear it go by, and it wears as it goes.

Table: Arguments of room.tape.pull

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `length` | number | Yes |  |  | How far, in centimetres along the path. Less than 0 pulls it back. |
| `hold` | true or false | No |  |  | `true` keeps the hand on the tape, so it stays still after the pull. Run the command again with `cm=0` to let go. |

Needs: a loop on the tape, from `room.tape.record`. Changes: the tape.

This command has no example here. It needs a loop on the tape, and recording takes real time.

See also: [`room.tape.back`](cmd-room-tape.md#room-tape-back).

## room.tape.record

```text
room.tape.record
```

Records a new loop on the tape, from the next bar. When the song is stopped it starts at once.

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape.

```spl alone
room.tape.use value="BARK"
room.tape.bars value=2
room.tape.record
```

The song does not change.

See also: [`room.tape.from`](cmd-room-tape.md#room-tape-from), [`room.tape.arm`](cmd-room-tape.md#room-tape-arm).

## room.tape.remove

```text
room.tape.remove
```

Takes the tape in the Room and its tape out of the song.

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.remove
```

```result
song.tapeTable: removed
```

See also: [`room.tape.pull`](cmd-room-tape.md#room-tape-pull), [`room.tape.record`](cmd-room-tape.md#room-tape-record), [`room.tape.rock`](cmd-room-tape.md#room-tape-rock), [`room.tape.rocks`](cmd-room-tape.md#room-tape-rocks).

## room.tape.rock

```text
room.tape.rock value=NUMBER
```

Turns the tilt round the table, so a marble does not come to rest.

Table: Arguments of room.tape.rock

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 120 | 0 | The time of one turn, in seconds. 0 keeps the tilt still. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="MARBLES"
room.tape.rock value=9
```

The song does not change.

See also: [`room.tape.record`](cmd-room-tape.md#room-tape-record), [`room.tape.remove`](cmd-room-tape.md#room-tape-remove), [`room.tape.rocks`](cmd-room-tape.md#room-tape-rocks), [`room.tape.rough`](cmd-room-tape.md#room-tape-rough).

## room.tape.rocks

```text
room.tape.rocks value=NUMBER
```

Turns the tilt round the table in time with the song.

Table: Arguments of room.tape.rocks

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The time of one turn in sixteenths: 16 is a bar. 0 goes by seconds, from `room.tape.rock`. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="MARBLES"
room.tape.rocks value=16
```

```result
song.tapeTable.rocks: added 16
```

See also: [`room.tape.rock`](cmd-room-tape.md#room-tape-rock).

## room.tape.rough

```text
room.tape.rough thing=WHOLE value=NUMBER
```

Sets how sharp the bark of a log is.

Table: Arguments of room.tape.rough

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes | 0 to 100 |  | The amount. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.rough thing=3 value=30
```

```result
song.tapeTable.things[3].rough: was 70, now 30
```

See also: [`room.tape.rock`](cmd-room-tape.md#room-tape-rock), [`room.tape.rocks`](cmd-room-tape.md#room-tape-rocks), [`room.tape.run`](cmd-room-tape.md#room-tape-run), [`room.tape.secs`](cmd-room-tape.md#room-tape-secs).

## room.tape.run

```text
room.tape.run [value=WHOLE]
```

Starts or stops the tape. It slows down and speeds up as a tape does.

Table: Arguments of room.tape.run

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | No |  |  | 1 for on, 0 for off. Without it, the command changes from one to the other. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.run value=0
```

```result
song.tapeTable.run: was 1, now 0
```

See also: [`room.tape.rocks`](cmd-room-tape.md#room-tape-rocks), [`room.tape.rough`](cmd-room-tape.md#room-tape-rough), [`room.tape.secs`](cmd-room-tape.md#room-tape-secs), [`room.tape.section`](cmd-room-tape.md#room-tape-section).

## room.tape.secs

```text
room.tape.secs value=NUMBER
```

Sets how long the loop is in seconds. The table is drawn out or in until its path takes that much tape.

Table: Arguments of room.tape.secs

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The length in seconds, 3600 at most. With the length by bars, it is rounded to a bar. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.secs value=12
```

```result
song.tapeTable.bars: was 8, now 6
song.tapeTable.cm: was 304.8, now 228.6
song.tapeTable.things[0].x: was -50.215, now -36.717
song.tapeTable.things[0].y: was -23.926, now -16.852
and 16 more changes
```

See also: [`room.tape.rough`](cmd-room-tape.md#room-tape-rough), [`room.tape.run`](cmd-room-tape.md#room-tape-run), [`room.tape.section`](cmd-room-tape.md#room-tape-section), [`room.tape.seed`](cmd-room-tape.md#room-tape-seed).

## room.tape.section

```text
room.tape.section from=TEXT to=TEXT value=NUMBER
```

Sets how long the tape runs from one head or thing to another, in the time of the song. The head goes along the tape to there and is kept there at any tempo. Between two posts, the second post is moved.

Table: Arguments of room.tape.section

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | string | Yes |  |  | Where the length starts: `h0` for the first head, `t0` for the first thing. |
| `to` | string | Yes |  |  | Where it ends. |
| `value` | number | Yes |  |  | The length in sixteenths: 4 is a beat, 16 is a bar. 0 lets it go. |

Needs: a tape in the Room that goes by the song's clock. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.section from="h0" to="h1" value=12
```

```result
song.tapeTable.heads[1].at: was 0.2162, now 0.1537
song.tapeTable.heads[1].gap: was 20, now 12
song.tapeTable.heads[2].at: was 0.435, now 0.3725
```

See also: [`room.tape.grid`](cmd-room-tape.md#room-tape-grid), [`room.tape.bars`](cmd-room-tape.md#room-tape-bars).

## room.tape.seed

```text
room.tape.seed value=NUMBER
```

Chooses the tape. Each number is weak in other places.

Table: Arguments of room.tape.seed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 65535 | 88 | Any number from 0 to 65535. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.seed value=12
```

```result
song.tapeTable.seed: was 88, now 12
```

See also: [`room.tape.secs`](cmd-room-tape.md#room-tape-secs), [`room.tape.section`](cmd-room-tape.md#room-tape-section), [`room.tape.send`](cmd-room-tape.md#room-tape-send), [`room.tape.size`](cmd-room-tape.md#room-tape-size).

## room.tape.send

```text
room.tape.send slot=WHOLE value=NUMBER
```

Sets how much of the tape goes to one of the three effects of the song.

Table: Arguments of room.tape.send

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | The effect, from 0 to 2. |
| `value` | number | Yes | 0 to 100 |  | The amount. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
bus.add type="VERBLAB"
room.tape.send slot=0 value=40
```

```result
song.tapeTable.sends length: was 0, now 1
```

See also: [`room.tape.section`](cmd-room-tape.md#room-tape-section), [`room.tape.seed`](cmd-room-tape.md#room-tape-seed), [`room.tape.size`](cmd-room-tape.md#room-tape-size), [`room.tape.speed`](cmd-room-tape.md#room-tape-speed).

## room.tape.size

```text
room.tape.size thing=WHOLE value=NUMBER
```

Sets how thick a post or a log is. The tape goes round it, so the length of the path changes.

Table: Arguments of room.tape.size

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes |  |  | The size, from 2.5 to 13. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.size thing=3 value=8
```

```result
song.tapeTable.cm: was 304.8, now 306.04
song.tapeTable.things[1].at: was 0.3403, now 0.339
song.tapeTable.things[2].at: was 0.504, now 0.5021
song.tapeTable.things[3].at: was 0.6613, now 0.6606
and 6 more changes
```

See also: [`room.tape.seed`](cmd-room-tape.md#room-tape-seed), [`room.tape.send`](cmd-room-tape.md#room-tape-send), [`room.tape.speed`](cmd-room-tape.md#room-tape-speed), [`room.tape.spin`](cmd-room-tape.md#room-tape-spin).

## room.tape.speed

```text
room.tape.speed value=NUMBER
```

Sets the speed of the tape. A slower tape loses more of its high notes.

Table: Arguments of room.tape.speed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The speed in centimetres a second. |

Needs: a tape in the Room. With the length by bars, a recorded loop keeps its speed. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.speed value=9.5
```

```result
song.tapeTable.speed: was 19.05, now 9.5
song.tapeTable.cm: was 304.8, now 152
song.tapeTable.things[0].x: was -50.215, now -23.037
song.tapeTable.things[0].y: was -23.926, now -9.683
and 16 more changes
```

See also: [`room.tape.send`](cmd-room-tape.md#room-tape-send), [`room.tape.size`](cmd-room-tape.md#room-tape-size), [`room.tape.spin`](cmd-room-tape.md#room-tape-spin), [`room.tape.strength`](cmd-room-tape.md#room-tape-strength).

## room.tape.spin

```text
room.tape.spin thing=WHOLE value=NUMBER
```

Sets how fast a log turns.

Table: Arguments of room.tape.spin

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes | -60 to 60 |  | The speed in turns a minute. Negative values turn it the other way. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.spin thing=3 value=-2
```

```result
song.tapeTable.things[3].spin: was 1.3, now -2
```

See also: [`room.tape.size`](cmd-room-tape.md#room-tape-size), [`room.tape.speed`](cmd-room-tape.md#room-tape-speed), [`room.tape.strength`](cmd-room-tape.md#room-tape-strength), [`room.tape.swing`](cmd-room-tape.md#room-tape-swing).

## room.tape.strength

```text
room.tape.strength thing=WHOLE value=NUMBER
```

Sets how strong a magnet is.

Table: Arguments of room.tape.strength

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes | 0 to 100 |  | The strength. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="PENDULUM"
room.tape.strength thing=4 value=60
```

```result
song.tapeTable.things[4].strength: was 90, now 60
```

See also: [`room.tape.speed`](cmd-room-tape.md#room-tape-speed), [`room.tape.spin`](cmd-room-tape.md#room-tape-spin), [`room.tape.swing`](cmd-room-tape.md#room-tape-swing), [`room.tape.take`](cmd-room-tape.md#room-tape-take).

## room.tape.swing

```text
room.tape.swing thing=WHOLE value=NUMBER
```

Sets how far a magnet swings to each side.

Table: Arguments of room.tape.swing

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes | 0 to 8 |  | The distance in centimetres. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="PENDULUM"
room.tape.swing thing=4 value=3
```

```result
song.tapeTable.things[4].swing: was 7, now 3
```

See also: [`room.tape.spin`](cmd-room-tape.md#room-tape-spin), [`room.tape.strength`](cmd-room-tape.md#room-tape-strength), [`room.tape.take`](cmd-room-tape.md#room-tape-take), [`room.tape.tilt`](cmd-room-tape.md#room-tape-tilt).

## room.tape.take

```text
room.tape.take thing=WHOLE
```

Takes a thing off the table. Two posts or logs must stay to hold the tape.

Table: Arguments of room.tape.take

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.take thing=0
```

```result
song.tapeTable.bars: was 8, now 7
song.tapeTable.cm: was 304.8, now 266.32
song.tapeTable.things length: was 5, now 4
song.tapeTable.way length: was 5, now 4
and 6 more changes
```

See also: [`room.tape.strength`](cmd-room-tape.md#room-tape-strength), [`room.tape.swing`](cmd-room-tape.md#room-tape-swing), [`room.tape.tilt`](cmd-room-tape.md#room-tape-tilt), [`room.tape.turn`](cmd-room-tape.md#room-tape-turn).

## room.tape.tilt

```text
room.tape.tilt value=NUMBER
```

Tilts the table, so what rolls on it rolls down.

Table: Arguments of room.tape.tilt

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 10 | 0 | The slope, in degrees. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="MARBLES"
room.tape.tilt value=2
```

The song does not change.

See also: [`room.tape.swing`](cmd-room-tape.md#room-tape-swing), [`room.tape.take`](cmd-room-tape.md#room-tape-take), [`room.tape.turn`](cmd-room-tape.md#room-tape-turn), [`room.tape.use`](cmd-room-tape.md#room-tape-use).

## room.tape.turn

```text
room.tape.turn thing=WHOLE value=NUMBER
```

Turns a log by hand, so other bark meets the tape.

Table: Arguments of room.tape.turn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes | 0 to 360 |  | The angle. |

Needs: a tape in the Room, from `room.tape.use`. Changes: the tape in the Room.

```spl alone
room.tape.use value="BARK"
room.tape.turn thing=3 value=90
```

```result
song.tapeTable.things[3].turn: was 0, now 90
```

See also: [`room.tape.take`](cmd-room-tape.md#room-tape-take), [`room.tape.tilt`](cmd-room-tape.md#room-tape-tilt), [`room.tape.use`](cmd-room-tape.md#room-tape-use).

## room.tape.use

```text
room.tape.use [value=TEXT]
```

Puts a tape in the Room, set out as one of the starting tables. A loop on the tape stays.

Table: Arguments of room.tape.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | The table: `"BARK"`, `"PENDULUM"`, `"LOST"`, `"AGAIN"`, `"MARBLES"`, `"STUMBLE"`, `"CEILING"`, `"MINUTE"` or `"HALFHOUR"`. |

Needs: an open song. Changes: the tape in the Room.

```spl alone
room.tape.use value="PENDULUM"
```

```result
song.tapeTable: added a map
```

See also: [`room.tape.record`](cmd-room-tape.md#room-tape-record), [`room.tape.chord`](cmd-room-tape.md#room-tape-chord).

## Related topics

- [Playing live](../live.md)
- [Samples](../samples.md)
- [Ageing and loss](../aging.md)
- [Arranging a song](../timeline.md)
