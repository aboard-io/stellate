# Looper, tape and deck commands

<!-- reference -->

These commands work with recorded sound that goes round. They are for the 4 loops, the machines that copy them, the two DJ decks, the tape studio and the Tape Table.

There are five groups of commands here.

- `loop`: the 4 loops. They record the audio input, such as a microphone or a guitar, in time with the song.
- `loss`: the same 4 loops fed by the tracks. Each pass can be a copy of the last one, on a machine that loses some of the sound.
- `dj`: two decks, A and B, that each play a whole song, with a mixer between them.
- `tape`: the tape studio, which slows, cuts and loops a phrase. Open it first with `room.open name="tape"`. Only `tape.grab` works without it.
- `tapeTable`: a loop of tape that runs over bark and past a magnet, with four heads. It is in the song. Put one there first with `tapeTable.use`.

The argument `k` is a loop, counted from 0. Recording takes real time, so many commands here wait for something that a script cannot finish by itself. These have no example to run.

The lengths of loops are in steps, where 4 steps are a beat and 16 are a bar. A script can also give a name, such as `"1/8"`, `"3 beats"` or `"2 bars"`.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`dj.blendGo`](#dj-blendgo) | Plays the last move that you made between the decks, or stops it. |
| [`dj.blendPath`](#dj-blendpath) | Moves the crossfader and the EQ together along a path, and starts to play the move. |
| [`dj.blendWander`](#dj-blendwander) | Makes a random move from one deck to the other. |
| [`dj.cue`](#dj-cue) | Stops a playing deck and sends it back to its cue point. |
| [`dj.eq`](#dj-eq) | Sets one band of the EQ on a deck. |
| [`dj.fader`](#dj-fader) | Sets the level of a deck. |
| [`dj.kept`](#dj-kept) | Puts a song that you kept in this browser on a deck. |
| [`dj.load`](#dj-load) | Makes a song from a genre and puts it on a deck. |
| [`dj.nudge`](#dj-nudge) | Pushes a deck a little ahead or holds it back a little, to bring its beat in line with the other one. |
| [`dj.pitch`](#dj-pitch) | Makes a deck play faster or slower. |
| [`dj.play`](#dj-play) | Plays a deck, or stops it. |
| [`dj.seek`](#dj-seek) | Moves a deck to another place in its song. |
| [`dj.song`](#dj-song) | Puts one of the library's songs on a deck. |
| [`dj.sync`](#dj-sync) | Sets the speed of a deck so that its tempo is the same as the other one. |
| [`dj.xfade`](#dj-xfade) | Moves the crossfader between the two decks. |
| [`loop.bar`](#loop-bar) | Sets the bar where `loop.keep` puts a loop. |
| [`loop.cc`](#loop-cc) | Chooses the MIDI controller that works as the footswitch for `loop.cycle`. |
| [`loop.clear`](#loop-clear) | Erases a loop, so that it can record again. |
| [`loop.cycle`](#loop-cycle) | Does the next thing to the selected loop, as a footswitch does. |
| [`loop.double`](#loop-double) | Makes a loop twice as long by repeating it, so that you can add a longer layer. |
| [`loop.dub`](#loop-dub) | Records the audio input on top of a loop as it plays. |
| [`loop.fade`](#loop-fade) | Sets how much of the older layers a loop keeps each time you record over it. |
| [`loop.half`](#loop-half) | Makes a loop half as long by keeping its first half. |
| [`loop.keep`](#loop-keep) | Puts a loop on the selected AUDIO track as a clip, so that the song keeps it. |
| [`loop.learn`](#loop-learn) | Waits for a MIDI pedal, and makes the next one you press the footswitch. |
| [`loop.length`](#loop-length) | Sets how long a loop records from the audio input before it starts to play. |
| [`loop.level`](#loop-level) | Sets how loud a loop is. |
| [`loop.monitor`](#loop-monitor) | Plays the audio input through the selected loop, so that you hear yourself. |
| [`loop.pick`](#loop-pick) | Selects a loop. |
| [`loop.play`](#loop-play) | Plays a loop from the next bar. |
| [`loop.rec`](#loop-rec) | Records the audio input into an empty loop, from the next bar. |
| [`loop.redo`](#loop-redo) | Puts back the layer that `loop.undo` took off. |
| [`loop.reverse`](#loop-reverse) | Plays a loop backwards, or forwards again. |
| [`loop.stop`](#loop-stop) | Stops a loop at the next bar. |
| [`loop.track`](#loop-track) | Sends a loop through the inserts of a track. |
| [`loop.trim`](#loop-trim) | Moves recordings earlier or later to correct the delay of the audio input. |
| [`loop.undo`](#loop-undo) | Takes off the last layer that you added to a loop. |
| [`loss.age`](#loss-age) | Starts to wear a loop out. |
| [`loss.capture`](#loss-capture) | Records all the empty loops that the tracks feed at the same moment. |
| [`loss.dry`](#loss-dry) | Sets how loud the song is under the loops. |
| [`loss.grid`](#loss-grid) | Chooses whether a loop starts on the next beat or on the next bar. |
| [`loss.length`](#loss-length) | Sets the length of a loop that the tracks feed. |
| [`loss.listen`](#loss-listen) | Turns one way of listening to a loop on or off. |
| [`loss.phase`](#loss-phase) | Starts the LFO of a loop again from the beginning of its cycle. |
| [`loss.reset`](#loss-reset) | Throws away the copies of a loop and goes back to the first recording. |
| [`loss.send`](#loss-send) | Sets how much of a track goes into a loop. |
| [`loss.set`](#loss-set) | Sets the machine that copies a loop, or one of its controls. |
| [`loss.source`](#loss-source) | Feeds a loop from the tracks, or from the audio input again. |
| [`loss.stopAll`](#loss-stopall) | Stops every loop that the tracks feed, and any recording that is not finished. |
| [`tape.cut`](#tape-cut) | Cuts the tape in two at a place. |
| [`tape.feedback`](#tape-feedback) | Sets how much of the echo goes back on the tape, which sets how many times it repeats. |
| [`tape.fresh`](#tape-fresh) | Puts a new copy of the phrase on the tape, with no cuts, loop or wear. |
| [`tape.gap`](#tape-gap) | Sets the time between the record head and the play head, which is the time of the echo. |
| [`tape.grab`](#tape-grab) | Keeps a piece of what you have heard as a sample. |
| [`tape.loop`](#tape-loop) | Makes a part of the tape go round and round. |
| [`tape.move`](#tape-move) | Moves a piece of the tape to another place and joins it there. |
| [`tape.out`](#tape-out) | Takes a piece out of the tape and joins the ends. |
| [`tape.play`](#tape-play) | Plays the tape in the tape studio, or stops it. |
| [`tape.record`](#tape-record) | Records one pass of the tape on top of itself, with the echo and the wear that are set. |
| [`tape.reel`](#tape-reel) | Turns a reel of the tape by hand. |
| [`tape.reverse`](#tape-reverse) | Plays the tape backwards or forwards. |
| [`tape.speed`](#tape-speed) | Sets the speed of the tape. |
| [`tape.tool`](#tape-tool) | Chooses what a drag on the tape does. |
| [`tape.wear`](#tape-wear) | Sets how worn the tape is. |
| [`tapeTable.add`](#tapetable-add) | Puts something on the table, or hangs it from the ceiling. |
| [`tapeTable.again`](#tapetable-again) | Puts the recording back as it was before it wore. |
| [`tapeTable.always`](#tapetable-always) | Sets whether the tape goes round while the song is stopped. |
| [`tapeTable.arm`](#tapetable-arm) | Makes the song record the loop itself, each time it passes a bar. |
| [`tapeTable.back`](#tapetable-back) | Runs the tape backwards, or forwards again. |
| [`tapeTable.bars`](#tapetable-bars) | Sets how many bars the loop is. |
| [`tapeTable.chord`](#tapetable-chord) | Plays a wide chord in the key of the song and records it on the tape. |
| [`tapeTable.clean`](#tapetable-clean) | Takes the oxide off a head, or off all of them. |
| [`tapeTable.clear`](#tapetable-clear) | Takes the tape off, so the table is ready for a new loop. |
| [`tapeTable.cut`](#tapetable-cut) | Sets how long the ends of the next loop fade into each other. |
| [`tapeTable.dish`](#tapetable-dish) | Hollows the table, so a marble rolls back to the middle. |
| [`tapeTable.dist`](#tapetable-dist) | Sets how far over the tape a magnet hangs. |
| [`tapeTable.drone`](#tapetable-drone) | Records one of the drones of the Drone Lab on the tape. |
| [`tapeTable.dub`](#tapetable-dub) | Records on top of the loop until you run it again. |
| [`tapeTable.erase`](#tapetable-erase) | Erases the sound and leaves the tape as worn as it is. |
| [`tapeTable.even`](#tapetable-even) | Makes the loop a whole number of bars, the nearest to what it is. |
| [`tapeTable.every`](#tapetable-every) | Sets how often a hammer or a lumpy wheel strikes, a pinch closes, a magnet swings or a log turns, in time with the song. |
| [`tapeTable.feed`](#tapetable-feed) | Sets how much of what the heads play goes back to a record head. |
| [`tapeTable.flick`](#tapetable-flick) | Flicks a marble. |
| [`tapeTable.from`](#tapetable-from) | Chooses what the tape records. |
| [`tapeTable.grid`](#tapetable-grid) | Sets what lengths snap to when you drag a head or a post. |
| [`tapeTable.headAt`](#tapetable-headat) | Moves a head along the tape. |
| [`tapeTable.headKind`](#tapetable-headkind) | Sets what a head does. |
| [`tapeTable.headLevel`](#tapetable-headlevel) | Sets how loud a head is, or how hard it writes or wipes. |
| [`tapeTable.headPan`](#tapetable-headpan) | Sets where a head is heard from left to right. |
| [`tapeTable.headSet`](#tapetable-headset) | Sets one fault of a head, or its bias. |
| [`tapeTable.headState`](#tapetable-headstate) | Sets what is wrong with a head, or how its bias is set, all at once. |
| [`tapeTable.height`](#tapetable-height) | Sets how high a post, a hook, a pulley or a weight holds the tape. |
| [`tapeTable.hiss`](#tapetable-hiss) | Sets the level of the noise of the tape. |
| [`tapeTable.hold`](#tapetable-hold) | Holds the tape as worn as it is. |
| [`tapeTable.keep`](#tapetable-keep) | Sets how much of the old sound a record head leaves under the new. |
| [`tapeTable.later`](#tapetable-later) | Lets laps go by unheard in a few seconds. |
| [`tapeTable.lean`](#tapetable-lean) | Sets which way the table tilts. |
| [`tapeTable.level`](#tapetable-level) | Sets how loud the tape is in the song. |
| [`tapeTable.light`](#tapetable-light) | Sets how bright the studio round the Tape Table is. |
| [`tapeTable.lock`](#tapetable-lock) | Sets the clock the loop goes by: the song's, or its own. |
| [`tapeTable.material`](#tapetable-material) | Changes what a log is made of. |
| [`tapeTable.more`](#tapetable-more) | Puts more tape in the loop, folded back and forth round new posts. |
| [`tapeTable.move`](#tapetable-move) | Moves what holds the tape. |
| [`tapeTable.on`](#tapetable-on) | Turns the Tape Table on or off. |
| [`tapeTable.period`](#tapetable-period) | Sets how long one swing of a magnet takes. |
| [`tapeTable.place`](#tapetable-place) | Moves a magnet, a hammer or a pinch along the tape. |
| [`tapeTable.press`](#tapetable-press) | Sets how hard a log leans on the tape, how strongly a thing moves it, or how heavy a weight or a marble is. |
| [`tapeTable.pull`](#tapetable-pull) | Pulls the tape by hand. |
| [`tapeTable.record`](#tapetable-record) | Records a new loop on the tape, from the next bar. |
| [`tapeTable.remove`](#tapetable-remove) | Takes the Tape Table and its tape out of the song. |
| [`tapeTable.rock`](#tapetable-rock) | Turns the tilt round the table, so a marble does not come to rest. |
| [`tapeTable.rocks`](#tapetable-rocks) | Turns the tilt round the table in time with the song. |
| [`tapeTable.rough`](#tapetable-rough) | Sets how sharp the bark of a log is. |
| [`tapeTable.run`](#tapetable-run) | Starts or stops the tape. |
| [`tapeTable.secs`](#tapetable-secs) | Sets how long the loop is in seconds. |
| [`tapeTable.section`](#tapetable-section) | Sets how long the tape runs from one head or thing to another, in the time of the song. |
| [`tapeTable.seed`](#tapetable-seed) | Chooses the tape. |
| [`tapeTable.send`](#tapetable-send) | Sets how much of the tape goes to one of the three effects of the song. |
| [`tapeTable.size`](#tapetable-size) | Sets how thick a post or a log is. |
| [`tapeTable.speed`](#tapetable-speed) | Sets the speed of the tape. |
| [`tapeTable.spin`](#tapetable-spin) | Sets how fast a log turns. |
| [`tapeTable.strength`](#tapetable-strength) | Sets how strong a magnet is. |
| [`tapeTable.swing`](#tapetable-swing) | Sets how far a magnet swings to each side. |
| [`tapeTable.take`](#tapetable-take) | Takes a thing off the table. |
| [`tapeTable.tilt`](#tapetable-tilt) | Tilts the table, so what rolls on it rolls down. |
| [`tapeTable.turn`](#tapetable-turn) | Turns a log by hand, so other bark meets the tape. |
| [`tapeTable.use`](#tapetable-use) | Puts a Tape Table in the song, set out as one of the starting tables. |

## dj.blendGo

```text
dj.blendGo
```

Plays the last move that you made between the decks, or stops it.

Needs: a move, from `dj.blendPath` or `dj.blendWander`. Changes: the decks, not the song.

```spl alone
dj.blendWander seed=6
dj.blendGo
```

The song does not change.

See also: [`dj.blendPath`](cmd-loop.md#dj-blendpath), [`dj.blendWander`](cmd-loop.md#dj-blendwander).

## dj.blendPath

```text
dj.blendPath places=LIST
```

Moves the crossfader and the EQ together along a path, and starts to play the move.

Table: Arguments of dj.blendPath

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `places` | list | Yes |  |  | A list of at least 2 places, `{x, y, z, t}`. The `x` is the crossfader, `y` is the swap of the bass and `z` is the swap of the highs, each from 0 for deck A to 127 for deck B. The `t` is the time in milliseconds. |

Changes: the decks, not the song.

```spl alone
dj.blendPath places=[{x: 0, y: 0, z: 0, t: 0}, {x: 64, y: 0, z: 127, t: 4000}, {x: 127, y: 127, z: 127, t: 8000}]
```

The song does not change.

See also: [`dj.blendGo`](cmd-loop.md#dj-blendgo), [`dj.blendWander`](cmd-loop.md#dj-blendwander), [`dj.xfade`](cmd-loop.md#dj-xfade).

## dj.blendWander

```text
dj.blendWander [seed=WHOLE]
```

Makes a random move from one deck to the other.

Table: Arguments of dj.blendWander

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `seed` | whole number | No |  |  | A number that chooses the move. The same seed gives the same move, and without it each call gives a new one. |

Changes: the decks, not the song.

```spl alone
dj.blendWander seed=6
```

The song does not change.

See also: [`dj.blendPath`](cmd-loop.md#dj-blendpath), [`dj.blendGo`](cmd-loop.md#dj-blendgo).

## dj.cue

```text
dj.cue deck=WHOLE
```

Stops a playing deck and sends it back to its cue point. When the deck is stopped, the command sets the cue point where the deck is.

Table: Arguments of dj.cue

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deck` | whole number | Yes |  |  | The deck: 0 is A and 1 is B. |

Needs: a song on the deck that has finished loading. Changes: the deck, not the song.

This command has no example here. The deck takes a few seconds to load, and a script does not wait for it.

See also: [`dj.play`](cmd-loop.md#dj-play), [`dj.seek`](cmd-loop.md#dj-seek).

## dj.eq

```text
dj.eq deck=WHOLE band=TEXT value=NUMBER
```

Sets one band of the EQ on a deck. To swap the bass, turn it down on one deck and up on the other.

Table: Arguments of dj.eq

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deck` | whole number | Yes |  |  | The deck: 0 is A and 1 is B. |
| `band` | string | Yes |  |  | The band: `"hi"`, `"mid"` or `"low"`. |
| `value` | number | Yes |  |  | The gain, from -26 to 6. 0 makes no change. |

Changes: the deck, not the song.

```spl alone
dj.eq deck=1 band="low" value=-26
```

The song does not change.

See also: [`dj.xfade`](cmd-loop.md#dj-xfade), [`dj.fader`](cmd-loop.md#dj-fader), [`dj.blendPath`](cmd-loop.md#dj-blendpath).

## dj.fader

```text
dj.fader deck=WHOLE value=NUMBER
```

Sets the level of a deck.

Table: Arguments of dj.fader

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deck` | whole number | Yes |  |  | The deck: 0 is A and 1 is B. |
| `value` | number | Yes |  |  | The level, from 0 to 100. |

Changes: the deck, not the song.

```spl alone
dj.fader deck=0 value=85
```

The song does not change.

See also: [`dj.xfade`](cmd-loop.md#dj-xfade), [`dj.eq`](cmd-loop.md#dj-eq).

## dj.kept

```text
dj.kept deck=WHOLE name=TEXT
```

Puts a song that you kept in this browser on a deck.

Table: Arguments of dj.kept

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deck` | whole number | Yes |  |  | The deck: 0 is A and 1 is B. |
| `name` | string | Yes |  |  | The name that you kept the song under. |

Changes: the deck, not the song.

> **Note:** The deck prepares the song in the background.

This command has no example here. The song is one that you kept, and a script has none.

See also: [`dj.load`](cmd-loop.md#dj-load).

## dj.load

```text
dj.load deck=WHOLE genre=TEXT
```

Makes a song from a genre and puts it on a deck.

Table: Arguments of dj.load

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deck` | whole number | Yes |  |  | The deck: 0 is A and 1 is B. |
| `genre` | string | Yes |  |  | The genre, such as `"HOUSE"`. The value `""` puts the song you are working on there. |

Changes: the deck, not the song.

> **Note:** The deck prepares the song in the background. The commands that play it are refused with STILL LOADING until it is ready.

```spl alone
dj.load deck=0 genre="HOUSE"
dj.load deck=1 genre="TECHNO"
```

The song does not change.

See also: [`dj.play`](cmd-loop.md#dj-play), [`dj.sync`](cmd-loop.md#dj-sync), [Genres and the composer](../genres.md).

## dj.nudge

```text
dj.nudge deck=WHOLE way=WHOLE
```

Pushes a deck a little ahead or holds it back a little, to bring its beat in line with the other one.

Table: Arguments of dj.nudge

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deck` | whole number | Yes |  |  | The deck: 0 is A and 1 is B. |
| `way` | whole number | Yes |  |  | The direction: 1 is ahead and -1 is back. |

Needs: a song on the deck that has finished loading. Changes: the deck, not the song.

This command has no example here. The deck takes a few seconds to load, and a script does not wait for it.

See also: [`dj.sync`](cmd-loop.md#dj-sync), [`dj.pitch`](cmd-loop.md#dj-pitch).

## dj.pitch

```text
dj.pitch deck=WHOLE value=NUMBER
```

Makes a deck play faster or slower.

Table: Arguments of dj.pitch

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deck` | whole number | Yes |  |  | The deck: 0 is A and 1 is B. |
| `value` | number | Yes |  |  | The change of speed in percent, from -8 to 8. |

Needs: a song on the deck that has finished loading. Changes: the deck, not the song.

This command has no example here. The deck takes a few seconds to load, and a script does not wait for it.

See also: [`dj.sync`](cmd-loop.md#dj-sync), [`dj.nudge`](cmd-loop.md#dj-nudge).

## dj.play

```text
dj.play deck=WHOLE
```

Plays a deck, or stops it.

Table: Arguments of dj.play

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deck` | whole number | Yes |  |  | The deck: 0 is A and 1 is B. |

Needs: a song on the deck that has finished loading. Changes: the deck, not the song.

This command has no example here. The deck takes a few seconds to load, and a script does not wait for it.

See also: [`dj.load`](cmd-loop.md#dj-load), [`dj.cue`](cmd-loop.md#dj-cue), [`dj.xfade`](cmd-loop.md#dj-xfade).

## dj.seek

```text
dj.seek deck=WHOLE at=NUMBER
```

Moves a deck to another place in its song.

Table: Arguments of dj.seek

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deck` | whole number | Yes |  |  | The deck: 0 is A and 1 is B. |
| `at` | number | Yes |  |  | The place, from 0 at the start to 1 at the end. |

Needs: a song on the deck that has finished loading. Changes: the deck, not the song.

This command has no example here. The deck takes a few seconds to load, and a script does not wait for it.

See also: [`dj.cue`](cmd-loop.md#dj-cue), [`dj.nudge`](cmd-loop.md#dj-nudge).

## dj.song

```text
dj.song deck=WHOLE file=TEXT [name=TEXT]
```

Puts one of the library's songs on a deck.

Table: Arguments of dj.song

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deck` | whole number | Yes |  |  | 0 for deck A, 1 for deck B. |
| `file` | string | Yes |  |  | The song's file, such as "river.json". |
| `name` | string | No |  |  | The name to show for it. |

```spl alone
dj.song deck=0 file="river.json"
```

The song does not change.

See also: [`dj.play`](cmd-loop.md#dj-play), [`dj.cue`](cmd-loop.md#dj-cue).

## dj.sync

```text
dj.sync deck=WHOLE
```

Sets the speed of a deck so that its tempo is the same as the other one.

Table: Arguments of dj.sync

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deck` | whole number | Yes |  |  | The deck: 0 is A and 1 is B. |

Needs: a song on both decks that has finished loading. Changes: the deck, not the song.

This command has no example here. The deck takes a few seconds to load, and a script does not wait for it.

See also: [`dj.pitch`](cmd-loop.md#dj-pitch), [`dj.nudge`](cmd-loop.md#dj-nudge).

## dj.xfade

```text
dj.xfade value=NUMBER
```

Moves the crossfader between the two decks.

Table: Arguments of dj.xfade

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The position: 0 is only deck A, 50 is both, and 100 is only deck B. |

Changes: the decks, not the song.

```spl alone
dj.xfade value=50
```

The song does not change.

See also: [`dj.fader`](cmd-loop.md#dj-fader), [`dj.eq`](cmd-loop.md#dj-eq), [`dj.blendPath`](cmd-loop.md#dj-blendpath).

## loop.bar

```text
loop.bar value=WHOLE
```

Sets the bar where `loop.keep` puts a loop.

Table: Arguments of loop.bar

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The bar, counted from 1 as the page shows it. |

Changes: the looper, not the song.

```spl alone
loop.bar value=5
```

The song does not change.

See also: [`loop.keep`](cmd-loop.md#loop-keep).

## loop.cc

```text
loop.cc value=WHOLE
```

Chooses the MIDI controller that works as the footswitch for `loop.cycle`.

Table: Arguments of loop.cc

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The controller number. The value -1 is none. |

Changes: the looper, not the song.

```spl alone
loop.cc value=64
```

The song does not change.

See also: [`loop.learn`](cmd-loop.md#loop-learn), [`loop.cycle`](cmd-loop.md#loop-cycle).

## loop.clear

```text
loop.clear [loop=WHOLE]
```

Erases a loop, so that it can record again.

Table: Arguments of loop.clear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | No |  |  | The loop, counted from 0. Without it, the command erases the selected loop. |

Needs: a loop that is not empty. Changes: the looper, not the song.

This command has no example here. The example needs a recording, which is made in real time from the audio input.

See also: [`loop.rec`](cmd-loop.md#loop-rec), [`loop.keep`](cmd-loop.md#loop-keep).

## loop.cycle

```text
loop.cycle
```

Does the next thing to the selected loop, as a footswitch does. An empty loop records, a recording loop plays, and a playing loop takes another layer.

Changes: the looper, not the song.

```spl alone
loop.pick loop=0
loop.cycle
```

The song does not change.

See also: [`loop.rec`](cmd-loop.md#loop-rec), [`loop.dub`](cmd-loop.md#loop-dub), [`loop.cc`](cmd-loop.md#loop-cc).

## loop.double

```text
loop.double [loop=WHOLE]
```

Makes a loop twice as long by repeating it, so that you can add a longer layer.

Table: Arguments of loop.double

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | No |  |  | The loop, counted from 0. Without it, the command acts on the selected loop. |

Needs: a loop that holds a recording. Changes: the looper, not the song.

This command has no example here. The example needs a recording, which is made in real time from the audio input.

See also: [`loop.half`](cmd-loop.md#loop-half), [`loop.dub`](cmd-loop.md#loop-dub).

## loop.dub

```text
loop.dub [loop=WHOLE]
```

Records the audio input on top of a loop as it plays.

Table: Arguments of loop.dub

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | No |  |  | The loop, counted from 0. Without it, the command acts on the selected loop. |

Needs: a loop that holds a recording. Changes: the looper, not the song.

This command has no example here. The example needs a recording, which is made in real time from the audio input.

See also: [`loop.fade`](cmd-loop.md#loop-fade), [`loop.undo`](cmd-loop.md#loop-undo), [`loop.rec`](cmd-loop.md#loop-rec).

## loop.fade

```text
loop.fade loop=WHOLE value=NUMBER
```

Sets how much of the older layers a loop keeps each time you record over it. With a low value, old layers fade away.

Table: Arguments of loop.fade

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | Yes |  |  | The loop, counted from 0. There are 4. |
| `value` | number | Yes |  |  | The amount in percent. 100 keeps the old layers as they are. |

Changes: the looper, not the song.

```spl alone
loop.fade loop=0 value=70
```

The song does not change.

See also: [`loop.dub`](cmd-loop.md#loop-dub), [`loss.set`](cmd-loop.md#loss-set).

## loop.half

```text
loop.half [loop=WHOLE]
```

Makes a loop half as long by keeping its first half.

Table: Arguments of loop.half

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | No |  |  | The loop, counted from 0. Without it, the command acts on the selected loop. |

Needs: a loop that holds a recording. Changes: the looper, not the song.

This command has no example here. The example needs a recording, which is made in real time from the audio input.

See also: [`loop.double`](cmd-loop.md#loop-double), [`loop.length`](cmd-loop.md#loop-length).

## loop.keep

```text
loop.keep [loop=WHOLE]
```

Puts a loop on the selected AUDIO track as a clip, so that the song keeps it. `loop.bar` sets the place.

Table: Arguments of loop.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | No |  |  | The loop, counted from 0. Without it, the command keeps the selected loop. |

Needs: an AUDIO track, selected, and a loop that holds a recording.

This command has no example here. The example needs a recording, which is made in real time from the audio input.

See also: [`loop.bar`](cmd-loop.md#loop-bar), [`track.mode`](cmd-track.md#track-mode), [Samples](../samples.md).

## loop.learn

```text
loop.learn
```

Waits for a MIDI pedal, and makes the next one you press the footswitch. The second call stops waiting.

Changes: the looper, not the song.

```spl alone
loop.learn
```

The song does not change.

See also: [`loop.cc`](cmd-loop.md#loop-cc).

## loop.length

```text
loop.length loop=WHOLE value=WHOLE
```

Sets how long a loop records from the audio input before it starts to play.

Table: Arguments of loop.length

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | Yes |  |  | The loop, counted from 0. There are 4. |
| `value` | whole number | Yes |  |  | The length: a name such as `"2 bars"`, or a number of steps up to 64. The value 0 lets you stop the recording by hand. |

```spl alone
loop.length loop=0 value="2 bars"
```

```result
song.loss: added [{"inputSteps":32},{},{},{}]
```

See also: [`loop.rec`](cmd-loop.md#loop-rec), [`loss.length`](cmd-loop.md#loss-length).

## loop.level

```text
loop.level loop=WHOLE value=NUMBER
```

Sets how loud a loop is.

Table: Arguments of loop.level

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | Yes |  |  | The loop, counted from 0. There are 4. |
| `value` | number | Yes |  |  | The level in percent. 100 is as loud as it was recorded. |

Changes: the looper, not the song.

```spl alone
loop.level loop=0 value=80
```

The song does not change.

See also: [`loop.fade`](cmd-loop.md#loop-fade), [`loop.track`](cmd-loop.md#loop-track).

## loop.monitor

```text
loop.monitor
```

Plays the audio input through the selected loop, so that you hear yourself. The second call stops it.

Changes: what you hear, not the song.

```spl alone
loop.monitor
```

The song does not change.

See also: [`loop.trim`](cmd-loop.md#loop-trim), [`loop.track`](cmd-loop.md#loop-track).

## loop.pick

```text
loop.pick loop=WHOLE
```

Selects a loop. The other `loop` commands act on it when they have no `k`.

Table: Arguments of loop.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | Yes |  |  | The loop, counted from 0. There are 4. |

Changes: the looper, not the song.

```spl alone
loop.pick loop=1
```

The song does not change.

See also: [`loop.rec`](cmd-loop.md#loop-rec), [`loop.cycle`](cmd-loop.md#loop-cycle).

## loop.play

```text
loop.play [loop=WHOLE]
```

Plays a loop from the next bar. If the loop is recording, the recording ends at the bar and the loop plays.

Table: Arguments of loop.play

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | No |  |  | The loop, counted from 0. Without it, the selected loop plays. |

Needs: a loop that holds a recording, or that is recording. Changes: the looper, not the song.

This command has no example here. The example needs a recording, which is made in real time from the audio input.

See also: [`loop.stop`](cmd-loop.md#loop-stop), [`loop.rec`](cmd-loop.md#loop-rec).

## loop.rec

```text
loop.rec [loop=WHOLE]
```

Records the audio input into an empty loop, from the next bar.

Table: Arguments of loop.rec

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | No |  |  | The loop, counted from 0. Without it, the selected loop records. |

Needs: an empty loop. Use `loop.clear` first if it holds a recording. Changes: the looper, not the song.

```spl alone
loop.length loop=0 value="2 bars"
loop.rec loop=0
```

The song does not change.

See also: [`loop.length`](cmd-loop.md#loop-length), [`loop.play`](cmd-loop.md#loop-play), [`loop.dub`](cmd-loop.md#loop-dub), [Playing live](../live.md).

## loop.redo

```text
loop.redo [loop=WHOLE]
```

Puts back the layer that `loop.undo` took off.

Table: Arguments of loop.redo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | No |  |  | The loop, counted from 0. Without it, the command acts on the selected loop. |

Needs: a layer that `loop.undo` took off. Changes: the looper, not the song.

This command has no example here. The example needs a recorded layer, which is made in real time from the audio input.

See also: [`loop.undo`](cmd-loop.md#loop-undo).

## loop.reverse

```text
loop.reverse [loop=WHOLE]
```

Plays a loop backwards, or forwards again.

Table: Arguments of loop.reverse

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | No |  |  | The loop, counted from 0. Without it, the command acts on the selected loop. |

Needs: a loop that holds a recording. Changes: the looper, not the song.

This command has no example here. The example needs a recording, which is made in real time from the audio input.

See also: [`loop.half`](cmd-loop.md#loop-half), [`tape.reverse`](cmd-loop.md#tape-reverse).

## loop.stop

```text
loop.stop [loop=WHOLE]
```

Stops a loop at the next bar. The recording stays.

Table: Arguments of loop.stop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | No |  |  | The loop, counted from 0. Without it, the selected loop stops. |

Needs: a loop that plays or records. Changes: the looper, not the song.

This command has no example here. The example needs a recording, which is made in real time from the audio input.

See also: [`loop.play`](cmd-loop.md#loop-play), [`loop.clear`](cmd-loop.md#loop-clear).

## loop.track

```text
loop.track loop=WHOLE value=WHOLE
```

Sends a loop through the inserts of a track.

Table: Arguments of loop.track

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | Yes |  |  | The loop, counted from 0. There are 4. |
| `value` | whole number | Yes |  |  | The track, counted from 0. The value -1 sends the loop to the master strip. |

Needs: a loop that records the audio input, not one that `loss.source` feeds from the tracks. Changes: the looper, not the song.

```spl alone
insert.add track=2 type="TAPE"
loop.track loop=0 value=2
```

The song does not change.

See also: [`loop.level`](cmd-loop.md#loop-level), [`insert.add`](cmd-insert.md#insert-add).

## loop.trim

```text
loop.trim value=NUMBER
```

Moves recordings earlier or later to correct the delay of the audio input.

Table: Arguments of loop.trim

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The time. A positive number moves loops earlier, and a negative one moves them later. |

Changes: the looper, not the song.

```spl alone
loop.trim value=12
```

The song does not change.

See also: [`loop.monitor`](cmd-loop.md#loop-monitor), [`loop.rec`](cmd-loop.md#loop-rec).

## loop.undo

```text
loop.undo [loop=WHOLE]
```

Takes off the last layer that you added to a loop. If it has no added layers, the recording itself comes off.

Table: Arguments of loop.undo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | No |  |  | The loop, counted from 0. Without it, the command acts on the selected loop. |

Needs: a loop that holds a recording. Changes: the looper, not the song.

This command has no example here. The example needs a recorded layer, which is made in real time from the audio input.

See also: [`loop.redo`](cmd-loop.md#loop-redo), [`loop.dub`](cmd-loop.md#loop-dub).

## loss.age

```text
loss.age loop=WHOLE
```

Starts to wear a loop out. You hear only this loop, and each pass is a tape copy of the one before.

Table: Arguments of loss.age

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | Yes |  |  | The loop, counted from 0. There are 4. |

Needs: a loop that the tracks feed and that holds a recording. Changes: the loop and the song's settings for it.

This command has no example here. The example needs a recording, which is made in real time from the tracks.

See also: [`loss.reset`](cmd-loop.md#loss-reset), [`loss.set`](cmd-loop.md#loss-set), [Ageing and loss](../aging.md).

## loss.capture

```text
loss.capture
```

Records all the empty loops that the tracks feed at the same moment.

Needs: at least 2 empty loops with a send from a track. Changes: the looper, not the song.

```spl alone
loss.send loop=0 track=1 value=100
loss.send loop=1 track=2 value=100
loss.capture
```

The song does not change.

See also: [`loss.send`](cmd-loop.md#loss-send), [`loop.rec`](cmd-loop.md#loop-rec), [`loss.stopAll`](cmd-loop.md#loss-stopall).

## loss.dry

```text
loss.dry value=WHOLE
```

Sets how loud the song is under the loops. A value above 0 turns solo off.

Table: Arguments of loss.dry

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The level in percent. At 0 you hear only the loops. |

Needs: a loop that the tracks feed.

```spl alone
loss.send loop=0 track=2 value=100
loss.dry value=30
```

```result
song.lossDry: added 30
```

See also: [`loss.listen`](cmd-loop.md#loss-listen), [`loop.level`](cmd-loop.md#loop-level).

## loss.grid

```text
loss.grid loop=WHOLE [tracks=WHOLE]
```

Chooses whether a loop starts on the next beat or on the next bar. Each call changes from one to the other.

Table: Arguments of loss.grid

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | Yes |  |  | The loop, counted from 0. There are 4. |
| `tracks` | whole number | No |  |  | The value 1 also makes the loop take its sound from the tracks. |

Needs: a loop that the tracks feed, or `tracks=1`.

```spl alone
loss.send loop=0 track=2 value=100
loss.grid loop=0
```

```result
song.loss[0].grid: added 4
```

See also: [`loss.length`](cmd-loop.md#loss-length), [`loss.capture`](cmd-loop.md#loss-capture).

## loss.length

```text
loss.length loop=WHOLE value=WHOLE [tracks=WHOLE]
```

Sets the length of a loop that the tracks feed.

Table: Arguments of loss.length

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | Yes |  |  | The loop, counted from 0. There are 4. |
| `value` | whole number | Yes |  |  | The length: a name such as `"2 bars"`, or a number of steps from 1 to 64. |
| `tracks` | whole number | No |  |  | The value 1 also makes the loop take its sound from the tracks. |

Needs: a loop that the tracks feed, or `tracks=1`.

```spl alone
loss.send loop=0 track=2 value=100
loss.length loop=0 value="3 beats"
```

```result
song.loss[0].length: added 12
```

See also: [`loss.grid`](cmd-loop.md#loss-grid), [`loop.length`](cmd-loop.md#loop-length).

## loss.listen

```text
loss.listen loop=WHOLE key=TEXT
```

Turns one way of listening to a loop on or off.

Table: Arguments of loss.listen

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | Yes |  |  | The loop, counted from 0. There are 4. |
| `key` | string | Yes |  |  | The way: `"solo"` plays only this loop and needs a recording in it, `"monitor"` plays the sound that goes into the loop, and `"bypass"` silences the loop as it goes round. |

Needs: a loop that the tracks feed.

```spl alone
loss.send loop=0 track=2 value=100
loss.listen loop=0 key="monitor"
```

```result
song.loss[0].monitor: added 1
```

See also: [`loss.dry`](cmd-loop.md#loss-dry), [`loss.set`](cmd-loop.md#loss-set).

## loss.phase

```text
loss.phase loop=WHOLE
```

Starts the LFO of a loop again from the beginning of its cycle.

Table: Arguments of loss.phase

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | Yes |  |  | The loop, counted from 0. There are 4. |

Needs: an LFO with a target. Set one with `loss.set`. Changes: the looper, not the song.

```spl alone
loss.send loop=0 track=2 value=100
loss.set loop=0 key="target" value="Filter"
loss.phase loop=0
```

The song does not change.

See also: [`loss.set`](cmd-loop.md#loss-set).

## loss.reset

```text
loss.reset loop=WHOLE
```

Throws away the copies of a loop and goes back to the first recording.

Table: Arguments of loss.reset

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | Yes |  |  | The loop, counted from 0. There are 4. |

Needs: a loop that has made copies. Changes: the looper, not the song.

This command has no example here. The example needs a loop with copies, which are made in real time.

See also: [`loss.age`](cmd-loop.md#loss-age), [`loss.set`](cmd-loop.md#loss-set).

## loss.send

```text
loss.send loop=WHOLE track=WHOLE value=NUMBER
```

Sets how much of a track goes into a loop. The loop then takes its sound from the tracks.

Table: Arguments of loss.send

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | Yes |  |  | The loop, counted from 0. There are 4. |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `value` | number | Yes |  |  | The amount in percent. |

```spl alone
loss.send loop=0 track=2 value=100
loss.send loop=0 track=3 value=60
```

```result
song.tracks[3].lossSends: added [60,0,0,0]
```

See also: [`loss.source`](cmd-loop.md#loss-source), [`loss.capture`](cmd-loop.md#loss-capture), [`loss.length`](cmd-loop.md#loss-length).

## loss.set

```text
loss.set loop=WHOLE key=TEXT value=WHOLE
```

Sets the machine that copies a loop, or one of its controls. The machine decides what each copy loses.

Table: Arguments of loss.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | Yes |  |  | The loop, counted from 0. There are 4. |
| `key` | string | Yes |  |  | The control: `"medium"` is the machine, `"copy"` is how it copies, and `"listen"` is the copy that you hear. The notes list the others. |
| `value` | whole number | Yes |  |  | The setting, by name as the page shows it or as a number. |

Needs: a loop that the tracks feed, and the machine that has the control.

> **Note:** The machines for `"medium"` are Digital, Tape, Room, Film and Disc. For `"copy"`, Freeze makes no copies, Once copies the first recording, and Recopy copies the last copy again. For `"listen"`, the choices are Original, First, Latest, Match 1 and Match now.

> **Note:** Digital has `hz`, `bits` and `linear`. Tape has `playback`, `stock`, `speed`, `bias`, `drive`, `wear`, `hiss`, `wow`, `flutter`, `dropout` and `seed`.

> **Note:** Room has `depth`, `width`, `height`, `axis`, `reflections` and `damping`. Film has `slit`, `contrast`, `filmRate`, `weave`, `grain` and `dust`. Disc has `rpm`, `groove`, `eccentric`, `bleed`, `scratch` and `crackle`.

> **Note:** The LFO of every machine has `target`, `amount`, `period`, `shape` and `offset`.

```spl alone
loss.send loop=0 track=2 value=100
loss.set loop=0 key="medium" value="Tape"
loss.set loop=0 key="copy" value="Recopy"
loss.set loop=0 key="wow" value="25%"
```

```result
song.loss[0].wow: added 25
```

See also: [`loss.age`](cmd-loop.md#loss-age), [Ageing and loss](../aging.md).

## loss.source

```text
loss.source loop=WHOLE
```

Feeds a loop from the tracks, or from the audio input again.

Table: Arguments of loss.source

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `loop` | whole number | Yes |  |  | The loop, counted from 0. There are 4. |

Needs: a loop that is not recording.

```spl alone
loss.source loop=0
```

```result
song.loss: added [{"on":1,"monitor":0,"solo":0,"bypass":0},{},{},{}]
```

See also: [`loss.send`](cmd-loop.md#loss-send), [`loop.rec`](cmd-loop.md#loop-rec), [Ageing and loss](../aging.md).

## loss.stopAll

```text
loss.stopAll
```

Stops every loop that the tracks feed, and any recording that is not finished. Solo and monitor go off.

Needs: a loop that the tracks feed.

```spl alone
loss.send loop=0 track=2 value=100
loss.stopAll
```

The song does not change.

See also: [`loss.capture`](cmd-loop.md#loss-capture), [`loop.stop`](cmd-loop.md#loop-stop).

## tape.cut

```text
tape.cut [strip=WHOLE] at=NUMBER
```

Cuts the tape in two at a place. A cut near one that is there takes that one out and joins the pieces.

Table: Arguments of tape.cut

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `strip` | whole number | No |  |  | The piece of tape: 0 is the first and 1 is the second. Without it, the command acts on the first. |
| `at` | number | Yes |  |  | The place, from 0 at the start of the tape to 1 at the end. |

Needs: the tape studio, from `room.open name="tape"`. Changes: the tape, not the song.

```spl alone
room.open name="tape"
tape.cut at=0.25
tape.cut at=0.5
```

The song does not change.

See also: [`tape.move`](cmd-loop.md#tape-move), [`tape.out`](cmd-loop.md#tape-out), [`tape.fresh`](cmd-loop.md#tape-fresh).

## tape.feedback

```text
tape.feedback value=NUMBER
```

Sets how much of the echo goes back on the tape, which sets how many times it repeats.

Table: Arguments of tape.feedback

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The amount, from 0 to 1.05. Above 1, the echo gets louder each time. |

Needs: the tape studio, from `room.open name="tape"`. Changes: the tape, not the song.

```spl alone
room.open name="tape"
tape.feedback value=0.6
```

The song does not change.

See also: [`tape.gap`](cmd-loop.md#tape-gap), [`tape.wear`](cmd-loop.md#tape-wear).

## tape.fresh

```text
tape.fresh
```

Puts a new copy of the phrase on the tape, with no cuts, loop or wear.

Needs: the tape studio, from `room.open name="tape"`. Changes: the tape, not the song.

```spl alone
room.open name="tape"
tape.cut at=0.5
tape.fresh
```

The song does not change.

See also: [`tape.cut`](cmd-loop.md#tape-cut), [`room.fresh`](cmd-room.md#room-fresh).

## tape.gap

```text
tape.gap value=NUMBER
```

Sets the time between the record head and the play head, which is the time of the echo.

Table: Arguments of tape.gap

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The time, from 0.05 to 0.9. |

Needs: the tape studio, from `room.open name="tape"`. Changes: the tape, not the song.

```spl alone
room.open name="tape"
tape.gap value=0.375
```

The song does not change.

See also: [`tape.feedback`](cmd-loop.md#tape-feedback), [`tape.wear`](cmd-loop.md#tape-wear).

## tape.grab

```text
tape.grab back=NUMBER length=NUMBER
```

Keeps a piece of what you have heard as a sample. The program always remembers the last 30 seconds of the mix.

Table: Arguments of tape.grab

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `back` | number | Yes |  |  | How long ago the piece starts, in seconds. |
| `length` | number | Yes |  |  | The length of the piece, in seconds. It must be more than 0.05. |

Changes: the sample library.

```spl alone
tape.grab back=8 length=2
```

The song does not change.

See also: [Samples](../samples.md), [`loop.keep`](cmd-loop.md#loop-keep).

## tape.loop

```text
tape.loop [strip=WHOLE] from=NUMBER to=NUMBER
```

Makes a part of the tape go round and round.

Table: Arguments of tape.loop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `strip` | whole number | No |  |  | The piece of tape: 0 is the first and 1 is the second. Without it, the command acts on the first. |
| `from` | number | Yes |  |  | The start of the loop, from 0 at the start of the tape to 1 at the end. |
| `to` | number | Yes |  |  | The end of the loop. With `from=0`, the value 1 takes the loop out. |

Needs: the tape studio, from `room.open name="tape"`. Changes: the tape, not the song.

```spl alone
room.open name="tape"
tape.loop from=0.25 to=0.5
```

The song does not change.

See also: [`tape.cut`](cmd-loop.md#tape-cut), [`tape.gap`](cmd-loop.md#tape-gap).

## tape.move

```text
tape.move [strip=WHOLE] piece=WHOLE to=WHOLE
```

Moves a piece of the tape to another place and joins it there.

Table: Arguments of tape.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `strip` | whole number | No |  |  | The piece of tape: 0 is the first and 1 is the second. Without it, the command acts on the first. |
| `piece` | whole number | Yes |  |  | The piece, counted from 0. |
| `to` | whole number | Yes |  |  | The new place, counted from 0. |

Needs: the tape studio, and a tape cut into at least 2 pieces. Changes: the tape, not the song.

```spl alone
room.open name="tape"
tape.cut at=0.25
tape.cut at=0.5
tape.move piece=2 to=0
```

The song does not change.

See also: [`tape.cut`](cmd-loop.md#tape-cut), [`tape.out`](cmd-loop.md#tape-out).

## tape.out

```text
tape.out [strip=WHOLE] piece=WHOLE
```

Takes a piece out of the tape and joins the ends.

Table: Arguments of tape.out

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `strip` | whole number | No |  |  | The piece of tape: 0 is the first and 1 is the second. Without it, the command acts on the first. |
| `piece` | whole number | Yes |  |  | The piece, counted from 0. |

Needs: the tape studio, and a tape cut into at least 2 pieces. Changes: the tape, not the song.

```spl alone
room.open name="tape"
tape.cut at=0.5
tape.out piece=1
```

The song does not change.

See also: [`tape.cut`](cmd-loop.md#tape-cut), [`tape.fresh`](cmd-loop.md#tape-fresh).

## tape.play

```text
tape.play
```

Plays the tape in the tape studio, or stops it.

Needs: the tape studio, from `room.open name="tape"`. Changes: the tape, not the song.

```spl alone
room.open name="tape"
tape.play
```

The song does not change.

See also: [`tape.speed`](cmd-loop.md#tape-speed), [`room.open`](cmd-room.md#room-open).

## tape.record

```text
tape.record
```

Records one pass of the tape on top of itself, with the echo and the wear that are set.

Needs: the tape studio, from `room.open name="tape"`. Changes: the tape, not the song.

```spl alone
room.open name="tape"
tape.record
```

The song does not change.

See also: [`tape.feedback`](cmd-loop.md#tape-feedback), [`tape.fresh`](cmd-loop.md#tape-fresh).

## tape.reel

```text
tape.reel way=WHOLE
```

Turns a reel of the tape by hand. The tape starts to play if it is stopped.

Table: Arguments of tape.reel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `way` | whole number | Yes |  |  | The direction: 1 plays the tape forwards and -1 plays it backwards. |

Needs: the tape studio, from `room.open name="tape"`. Changes: the tape, not the song.

```spl alone
room.open name="tape"
tape.reel way=-1
```

The song does not change.

See also: [`tape.speed`](cmd-loop.md#tape-speed).

## tape.reverse

```text
tape.reverse [on=TRUE]
```

Plays the tape backwards or forwards.

Table: Arguments of tape.reverse

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | true or false | No |  |  | Whether the tape runs backwards. Without it, the command changes from one to the other. |

Needs: the tape studio, from `room.open name="tape"`. Changes: the tape, not the song.

```spl alone
room.open name="tape"
tape.reverse on=true
```

The song does not change.

See also: [`tape.speed`](cmd-loop.md#tape-speed), [`loop.reverse`](cmd-loop.md#loop-reverse).

## tape.speed

```text
tape.speed value=NUMBER
```

Sets the speed of the tape. A slower tape is also lower in pitch.

Table: Arguments of tape.speed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The speed, from 0.25 to 2.5. 1 is the normal speed, and 0.5 is half speed and an octave down. |

Needs: the tape studio, from `room.open name="tape"`. Changes: the tape, not the song.

```spl alone
room.open name="tape"
tape.speed value=0.5
```

The song does not change.

See also: [`tape.reverse`](cmd-loop.md#tape-reverse), [`tape.reel`](cmd-loop.md#tape-reel).

## tape.tool

```text
tape.tool tool=TEXT
```

Chooses what a drag on the tape does.

Table: Arguments of tape.tool

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `tool` | string | Yes |  |  | The tool: `"cut"`, `"move"` or `"loop"`. |

Needs: the tape studio, from `room.open name="tape"`. Changes: the screen, not the song.

```spl alone
room.open name="tape"
tape.tool tool="loop"
```

The song does not change.

See also: [`tape.cut`](cmd-loop.md#tape-cut), [`tape.move`](cmd-loop.md#tape-move), [`tape.loop`](cmd-loop.md#tape-loop).

## tape.wear

```text
tape.wear value=NUMBER
```

Sets how worn the tape is. A worn tape distorts, goes in and out of tune, and hisses.

Table: Arguments of tape.wear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The amount, from 0 for a new tape to 1 for a very old one. |

Needs: the tape studio, from `room.open name="tape"`. Changes: the tape, not the song.

```spl alone
room.open name="tape"
tape.wear value=0.7
```

The song does not change.

See also: [`tape.feedback`](cmd-loop.md#tape-feedback), [`loss.set`](cmd-loop.md#loss-set), [Ageing and loss](../aging.md).

## tapeTable.add

```text
tapeTable.add kind=TEXT [x=NUMBER] [y=NUMBER] [at=NUMBER] [z=NUMBER]
```

Puts something on the table, or hangs it from the ceiling. There is room for 48.

Table: Arguments of tapeTable.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `kind` | string | Yes |  |  | What it is. These hold the tape: `"POST"`, `"HOOK"`, `"PULLEY"` and `"WEIGHT"`. A weight needs tape that hangs from a hook or a pulley. These wear it: `"PINE"`, `"BIRCH"`, `"OAK"`, `"SAND"`, `"STONE"`, `"GLASS"`, `"FELT"`, `"IRON"`, `"TIN"`, `"ICE"`, `"HONEY"` and `"MAGNET"`. These move it: `"MARBLE"`, `"CAM"`, `"HAMMER"`, `"ARM"`, `"ROLLER"` and `"PINCH"`. |
| `x` | number | No |  |  | The place across the table in centimetres. 0 is the middle. |
| `y` | number | No |  |  | The place down the table in centimetres. 0 is the middle. |
| `at` | number | No |  |  | The place round the loop, from 0 to 1, in place of `x` and `y`. |
| `z` | number | No |  |  | How high it holds the tape, in centimetres over the floor. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.add kind="BIRCH" x=50 y=0
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.move`](cmd-loop.md#tapetable-move), [`tapeTable.height`](cmd-loop.md#tapetable-height), [`tapeTable.take`](cmd-loop.md#tapetable-take).

## tapeTable.again

```text
tapeTable.again
```

Puts the recording back as it was before it wore.

Needs: a loop on the tape, from `tapeTable.record`. Changes: the tape.

This command has no example here. It needs a loop on the tape, and recording takes real time.

See also: [`tapeTable.add`](cmd-loop.md#tapetable-add), [`tapeTable.always`](cmd-loop.md#tapetable-always), [`tapeTable.arm`](cmd-loop.md#tapetable-arm).

## tapeTable.always

```text
tapeTable.always [value=WHOLE]
```

Sets whether the tape goes round while the song is stopped.

Table: Arguments of tapeTable.always

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | No |  |  | 1 for on, 0 for off. Without it, the command changes from one to the other. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.always value=0
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.add`](cmd-loop.md#tapetable-add), [`tapeTable.again`](cmd-loop.md#tapetable-again), [`tapeTable.arm`](cmd-loop.md#tapetable-arm), [`tapeTable.back`](cmd-loop.md#tapetable-back).

## tapeTable.arm

```text
tapeTable.arm value=NUMBER
```

Makes the song record the loop itself, each time it passes a bar.

Table: Arguments of tapeTable.arm

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The bar, counted from 0. Use -1 to record by hand. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.arm value=0
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.again`](cmd-loop.md#tapetable-again), [`tapeTable.always`](cmd-loop.md#tapetable-always), [`tapeTable.back`](cmd-loop.md#tapetable-back), [`tapeTable.bars`](cmd-loop.md#tapetable-bars).

## tapeTable.back

```text
tapeTable.back [value=WHOLE]
```

Runs the tape backwards, or forwards again. It slows, stops and comes up to speed. With bars, it comes up on a beat of the song.

Table: Arguments of tapeTable.back

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | No |  |  | 1 for backwards, 0 for forwards. Without it, the command changes from one to the other. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.back value=1
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.pull`](cmd-loop.md#tapetable-pull), [`tapeTable.lock`](cmd-loop.md#tapetable-lock).

## tapeTable.bars

```text
tapeTable.bars value=NUMBER
```

Sets how many bars the loop is. The table is drawn out or in until its path takes that much tape.

Table: Arguments of tapeTable.bars

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The number of bars. 3.25 is three bars and a beat. The loop is an hour at most. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.bars value=2
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.arm`](cmd-loop.md#tapetable-arm), [`tapeTable.back`](cmd-loop.md#tapetable-back), [`tapeTable.chord`](cmd-loop.md#tapetable-chord), [`tapeTable.clean`](cmd-loop.md#tapetable-clean).

## tapeTable.chord

```text
tapeTable.chord [value=TEXT]
```

Plays a wide chord in the key of the song and records it on the tape.

Table: Arguments of tapeTable.chord

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | The sound: `"PAD"`, `"CHOIR"`, `"REEDS"` or `"ANALOG"`. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the tape.

This command has no example here. It plays the sound on a second engine, which a script run without a page does not have.

See also: [`tapeTable.drone`](cmd-loop.md#tapetable-drone), [`tapeTable.record`](cmd-loop.md#tapetable-record).

## tapeTable.clean

```text
tapeTable.clean [head=WHOLE]
```

Takes the oxide off a head, or off all of them.

Table: Arguments of tapeTable.clean

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `head` | whole number | No |  |  | The head, counted from 0. There are 4. Without it, all of them. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table and the heads.

```spl alone
tapeTable.use value="BARK"
tapeTable.headState head=0 value="DIRTY"
tapeTable.clean head=0
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.headState`](cmd-loop.md#tapetable-headstate).

## tapeTable.clear

```text
tapeTable.clear
```

Takes the tape off, so the table is ready for a new loop.

Needs: a loop on the tape, from `tapeTable.record`. Changes: the song's Tape Table.

This command has no example here. It needs a loop on the tape, and recording takes real time.

See also: [`tapeTable.chord`](cmd-loop.md#tapetable-chord), [`tapeTable.clean`](cmd-loop.md#tapetable-clean), [`tapeTable.cut`](cmd-loop.md#tapetable-cut), [`tapeTable.dish`](cmd-loop.md#tapetable-dish).

## tapeTable.cut

```text
tapeTable.cut value=NUMBER
```

Sets how long the ends of the next loop fade into each other.

Table: Arguments of tapeTable.cut

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0.005 to 2 | 0.03 | The length in seconds. A long one suits a held chord and a short one suits a beat. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.cut value=1.5
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.clean`](cmd-loop.md#tapetable-clean), [`tapeTable.clear`](cmd-loop.md#tapetable-clear), [`tapeTable.dish`](cmd-loop.md#tapetable-dish), [`tapeTable.dist`](cmd-loop.md#tapetable-dist).

## tapeTable.dish

```text
tapeTable.dish value=NUMBER
```

Hollows the table, so a marble rolls back to the middle.

Table: Arguments of tapeTable.dish

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 | How deep the hollow is. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="MARBLES"
tapeTable.dish value=20
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.clear`](cmd-loop.md#tapetable-clear), [`tapeTable.cut`](cmd-loop.md#tapetable-cut), [`tapeTable.dist`](cmd-loop.md#tapetable-dist), [`tapeTable.drone`](cmd-loop.md#tapetable-drone).

## tapeTable.dist

```text
tapeTable.dist thing=WHOLE value=NUMBER
```

Sets how far over the tape a magnet hangs.

Table: Arguments of tapeTable.dist

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes | 0.2 to 8 |  | The distance in centimetres. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="PENDULUM"
tapeTable.dist thing=4 value=2
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.cut`](cmd-loop.md#tapetable-cut), [`tapeTable.dish`](cmd-loop.md#tapetable-dish), [`tapeTable.drone`](cmd-loop.md#tapetable-drone), [`tapeTable.dub`](cmd-loop.md#tapetable-dub).

## tapeTable.drone

```text
tapeTable.drone [value=TEXT]
```

Records one of the drones of the Drone Lab on the tape.

Table: Arguments of tapeTable.drone

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | The name of the drone, such as `"cab55"`. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the tape.

This command has no example here. It plays the sound on a second engine, which a script run without a page does not have.

See also: [`tapeTable.chord`](cmd-loop.md#tapetable-chord).

## tapeTable.dub

```text
tapeTable.dub
```

Records on top of the loop until you run it again.

Needs: a loop on the tape, from `tapeTable.record`. Changes: the tape.

This command has no example here. It needs a loop on the tape, and recording takes real time.

See also: [`tapeTable.dist`](cmd-loop.md#tapetable-dist), [`tapeTable.drone`](cmd-loop.md#tapetable-drone), [`tapeTable.erase`](cmd-loop.md#tapetable-erase), [`tapeTable.even`](cmd-loop.md#tapetable-even).

## tapeTable.erase

```text
tapeTable.erase
```

Erases the sound and leaves the tape as worn as it is. `tapeTable.again` brings the recording back.

Needs: a loop on the tape, from `tapeTable.record`. Changes: the tape.

This command has no example here. It needs a loop on the tape, and recording takes real time.

See also: [`tapeTable.drone`](cmd-loop.md#tapetable-drone), [`tapeTable.dub`](cmd-loop.md#tapetable-dub), [`tapeTable.even`](cmd-loop.md#tapetable-even), [`tapeTable.every`](cmd-loop.md#tapetable-every).

## tapeTable.even

```text
tapeTable.even
```

Makes the loop a whole number of bars, the nearest to what it is.

Needs: a Tape Table in the song that goes by the song's clock. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.bars value=3.25
tapeTable.even
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.bars`](cmd-loop.md#tapetable-bars).

## tapeTable.every

```text
tapeTable.every thing=WHOLE value=NUMBER
```

Sets how often a hammer or a lumpy wheel strikes, a pinch closes, a magnet swings or a log turns, in time with the song.

Table: Arguments of tapeTable.every

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes |  |  | The time in sixteenths: 4 is a beat. 0 goes by its own seconds. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="STUMBLE"
tapeTable.add kind="HAMMER"
tapeTable.every thing=6 value=0
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.erase`](cmd-loop.md#tapetable-erase), [`tapeTable.even`](cmd-loop.md#tapetable-even), [`tapeTable.feed`](cmd-loop.md#tapetable-feed), [`tapeTable.flick`](cmd-loop.md#tapetable-flick).

## tapeTable.feed

```text
tapeTable.feed value=NUMBER
```

Sets how much of what the heads play goes back to a record head.

Table: Arguments of tapeTable.feed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 0 | The amount. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.feed value=35
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.even`](cmd-loop.md#tapetable-even), [`tapeTable.every`](cmd-loop.md#tapetable-every), [`tapeTable.flick`](cmd-loop.md#tapetable-flick), [`tapeTable.from`](cmd-loop.md#tapetable-from).

## tapeTable.flick

```text
tapeTable.flick thing=WHOLE speedX=NUMBER speedY=NUMBER
```

Flicks a marble. The flick is kept with the song, so the marble rolls the same way each time.

Table: Arguments of tapeTable.flick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `speedX` | number | Yes |  |  | The speed to the right, in centimetres a second. |
| `speedY` | number | Yes |  |  | The speed to the front, in centimetres a second. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="MARBLES"
tapeTable.flick thing=4 speedX=80 speedY=-40
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.every`](cmd-loop.md#tapetable-every), [`tapeTable.feed`](cmd-loop.md#tapetable-feed), [`tapeTable.from`](cmd-loop.md#tapetable-from), [`tapeTable.grid`](cmd-loop.md#tapetable-grid).

## tapeTable.from

```text
tapeTable.from value=WHOLE
```

Chooses what the tape records.

Table: Arguments of tapeTable.from

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The track, counted from 0. Use -1 for the whole song and -2 for nothing. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.from value=0
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.feed`](cmd-loop.md#tapetable-feed), [`tapeTable.flick`](cmd-loop.md#tapetable-flick), [`tapeTable.grid`](cmd-loop.md#tapetable-grid), [`tapeTable.headAt`](cmd-loop.md#tapetable-headat).

## tapeTable.grid

```text
tapeTable.grid value=NUMBER
```

Sets what lengths snap to when you drag a head or a post.

Table: Arguments of tapeTable.grid

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The step in sixteenths: 4 is a beat. 0 snaps to nothing. |

Needs: a Tape Table in the song that goes by the song's clock. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.grid value=2
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.section`](cmd-loop.md#tapetable-section).

## tapeTable.headAt

```text
tapeTable.headAt head=WHOLE value=NUMBER
```

Moves a head along the tape. A head that plays bends in pitch as it moves.

Table: Arguments of tapeTable.headAt

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `head` | whole number | Yes |  |  | The head, counted from 0. There are 4. |
| `value` | number | Yes | 0 to 1 |  | The place, from 0 to 1 round the loop. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.headAt head=0 value=0.5
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.from`](cmd-loop.md#tapetable-from), [`tapeTable.grid`](cmd-loop.md#tapetable-grid), [`tapeTable.headKind`](cmd-loop.md#tapetable-headkind), [`tapeTable.headLevel`](cmd-loop.md#tapetable-headlevel).

## tapeTable.headKind

```text
tapeTable.headKind head=WHOLE value=TEXT
```

Sets what a head does.

Table: Arguments of tapeTable.headKind

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `head` | whole number | Yes |  |  | The head, counted from 0. There are 4. |
| `value` | string | Yes |  |  | `"PLAY"` hears the tape, `"RECORD"` writes on it and `"ERASE"` wipes it. `"LOSS"` plays only what was lost since the play head before it. `"OFF"` lifts the head. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.headKind head=3 value="LOSS"
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.grid`](cmd-loop.md#tapetable-grid), [`tapeTable.headAt`](cmd-loop.md#tapetable-headat), [`tapeTable.headLevel`](cmd-loop.md#tapetable-headlevel), [`tapeTable.headPan`](cmd-loop.md#tapetable-headpan).

## tapeTable.headLevel

```text
tapeTable.headLevel head=WHOLE value=NUMBER
```

Sets how loud a head is, or how hard it writes or wipes.

Table: Arguments of tapeTable.headLevel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `head` | whole number | Yes |  |  | The head, counted from 0. There are 4. |
| `value` | number | Yes | 0 to 100 |  | The level. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.headLevel head=0 value=60
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.headAt`](cmd-loop.md#tapetable-headat), [`tapeTable.headKind`](cmd-loop.md#tapetable-headkind), [`tapeTable.headPan`](cmd-loop.md#tapetable-headpan), [`tapeTable.headSet`](cmd-loop.md#tapetable-headset).

## tapeTable.headPan

```text
tapeTable.headPan head=WHOLE value=NUMBER
```

Sets where a head is heard from left to right.

Table: Arguments of tapeTable.headPan

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `head` | whole number | Yes |  |  | The head, counted from 0. There are 4. |
| `value` | number | Yes | -100 to 100 |  | The place. Negative values are left. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.headPan head=1 value=-40
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.headKind`](cmd-loop.md#tapetable-headkind), [`tapeTable.headLevel`](cmd-loop.md#tapetable-headlevel), [`tapeTable.headSet`](cmd-loop.md#tapetable-headset), [`tapeTable.headState`](cmd-loop.md#tapetable-headstate).

## tapeTable.headSet

```text
tapeTable.headSet head=WHOLE what=TEXT value=NUMBER
```

Sets one fault of a head, or its bias.

Table: Arguments of tapeTable.headSet

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `head` | whole number | Yes |  |  | The head, counted from 0. There are 4. |
| `what` | string | Yes |  |  | The fault: `"worn"`, `"dirt"`, `"cakes"`, `"tilt"`, `"magnet"`, `"loose"`, `"crack"`, `"left"`, `"right"`, `"hum"`, `"mains"`, `"cross"`, `"bias"`, `"dc"`, `"unsteady"` or `"drive"`. |
| `value` | number | Yes | 0 to 1 |  | How much, from 0 to 1. `"tilt"` goes from -2 to 2 degrees, `"bias"` from 0 to 2 with 1 as lined up, `"drive"` from 0 to 24 dB, and `"mains"` is 50 or 60. For `"left"` and `"right"`, 1 is a good side. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.headSet head=0 what="tilt" value=0.6
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.headState`](cmd-loop.md#tapetable-headstate).

## tapeTable.headState

```text
tapeTable.headState head=WHOLE value=TEXT
```

Sets what is wrong with a head, or how its bias is set, all at once.

Table: Arguments of tapeTable.headState

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `head` | whole number | Yes |  |  | The head, counted from 0. There are 4. |
| `value` | string | Yes |  |  | For a play head: `"GOOD"`, `"WORN"`, `"DIRTY"`, `"CROOKED"`, `"MAGNETISED"`, `"LOOSE"`, `"CRACKED"`, `"ONE SIDE"`, `"HUMMING"`, `"LEAKING"` or `"OLD TIMER"`. For a record head: `"LINED UP"`, `"UNDER-BIASED"`, `"OVER-BIASED"`, `"NO BIAS"`, `"DC BIAS"`, `"UNSTEADY"` or `"TOO LOUD"`. For an erase head: `"WIPES CLEAN"`, `"WEAK"` or `"MAGNET"`. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.headState head=0 value="LOOSE"
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.headSet`](cmd-loop.md#tapetable-headset), [`tapeTable.clean`](cmd-loop.md#tapetable-clean).

## tapeTable.height

```text
tapeTable.height thing=WHOLE value=NUMBER [snap=TRUE]
```

Sets how high a post, a hook, a pulley or a weight holds the tape. The loop is as long as its path, up and down too.

Table: Arguments of tapeTable.height

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes |  |  | The height over the floor in centimetres: 5.3 to 120 for a post, 20 to 225 for what hangs. A weight hangs no higher than the tape would run without it. |
| `snap` | true or false | No |  |  | `true` stops it where the loop is a whole number of beats, or of what `tapeTable.grid` says. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="CEILING"
tapeTable.height thing=2 value=150
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.add`](cmd-loop.md#tapetable-add), [`tapeTable.move`](cmd-loop.md#tapetable-move).

## tapeTable.hiss

```text
tapeTable.hiss value=NUMBER
```

Sets the level of the noise of the tape.

Table: Arguments of tapeTable.hiss

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 20 | The level. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.hiss value=40
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.headState`](cmd-loop.md#tapetable-headstate), [`tapeTable.height`](cmd-loop.md#tapetable-height), [`tapeTable.hold`](cmd-loop.md#tapetable-hold), [`tapeTable.keep`](cmd-loop.md#tapetable-keep).

## tapeTable.hold

```text
tapeTable.hold [value=WHOLE]
```

Holds the tape as worn as it is. The loop plays on and nothing wears it.

Table: Arguments of tapeTable.hold

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | No |  |  | 1 for on, 0 for off. Without it, the command changes from one to the other. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.hold value=1
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.height`](cmd-loop.md#tapetable-height), [`tapeTable.hiss`](cmd-loop.md#tapetable-hiss), [`tapeTable.keep`](cmd-loop.md#tapetable-keep), [`tapeTable.later`](cmd-loop.md#tapetable-later).

## tapeTable.keep

```text
tapeTable.keep value=NUMBER
```

Sets how much of the old sound a record head leaves under the new.

Table: Arguments of tapeTable.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 100 | The amount. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.keep value=88
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.hiss`](cmd-loop.md#tapetable-hiss), [`tapeTable.hold`](cmd-loop.md#tapetable-hold), [`tapeTable.later`](cmd-loop.md#tapetable-later), [`tapeTable.lean`](cmd-loop.md#tapetable-lean).

## tapeTable.later

```text
tapeTable.later [value=NUMBER]
```

Lets laps go by unheard in a few seconds. The logs, the magnets and the heads do to the tape what they would have done. Run it again to stop there.

Table: Arguments of tapeTable.later

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | No |  |  | How many laps. |

Needs: a loop on the tape, from `tapeTable.record`. Changes: the tape.

This command has no example here. It needs a loop on the tape, and recording takes real time.

See also: [`tapeTable.hold`](cmd-loop.md#tapetable-hold), [`tapeTable.again`](cmd-loop.md#tapetable-again).

## tapeTable.lean

```text
tapeTable.lean value=NUMBER
```

Sets which way the table tilts.

Table: Arguments of tapeTable.lean

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 360 | 0 | The direction, in degrees. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="MARBLES"
tapeTable.lean value=90
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.keep`](cmd-loop.md#tapetable-keep), [`tapeTable.later`](cmd-loop.md#tapetable-later), [`tapeTable.level`](cmd-loop.md#tapetable-level), [`tapeTable.light`](cmd-loop.md#tapetable-light).

## tapeTable.level

```text
tapeTable.level value=NUMBER
```

Sets how loud the tape is in the song.

Table: Arguments of tapeTable.level

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 85 | The level. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.level value=70
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.later`](cmd-loop.md#tapetable-later), [`tapeTable.lean`](cmd-loop.md#tapetable-lean), [`tapeTable.light`](cmd-loop.md#tapetable-light), [`tapeTable.lock`](cmd-loop.md#tapetable-lock).

## tapeTable.light

```text
tapeTable.light value=NUMBER
```

Sets how bright the studio round the Tape Table is.

Table: Arguments of tapeTable.light

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 100 | 80 | The light. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.light value=60
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.lean`](cmd-loop.md#tapetable-lean), [`tapeTable.level`](cmd-loop.md#tapetable-level), [`tapeTable.lock`](cmd-loop.md#tapetable-lock), [`tapeTable.material`](cmd-loop.md#tapetable-material).

## tapeTable.lock

```text
tapeTable.lock value=TEXT
```

Sets the clock the loop goes by: the song's, or its own.

Table: Arguments of tapeTable.lock

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | `"BARS"` for the song's clock: whole beats, at any tempo. `"FREE"` for its own: the loop is as long as its tape. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.lock value="FREE"
tapeTable.secs value=9
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.level`](cmd-loop.md#tapetable-level), [`tapeTable.light`](cmd-loop.md#tapetable-light), [`tapeTable.material`](cmd-loop.md#tapetable-material), [`tapeTable.more`](cmd-loop.md#tapetable-more).

## tapeTable.material

```text
tapeTable.material thing=WHOLE value=TEXT
```

Changes what a log is made of. Sandpaper takes the top evenly, stone makes the tape wobble, and glass makes it squeal. Felt drags and leaves fluff, iron prints a little noise, and tin hums. Ice melts and wets the tape, and honey sticks and lets go.

Table: Arguments of tapeTable.material

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | string | Yes |  |  | `"PINE"`, `"BIRCH"`, `"OAK"`, `"SANDPAPER"`, `"STONE"`, `"GLASS"`, `"FELT"`, `"IRON"`, `"TIN"`, `"ICE"` or `"HONEY"`. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.material thing=3 value="TIN"
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.light`](cmd-loop.md#tapetable-light), [`tapeTable.lock`](cmd-loop.md#tapetable-lock), [`tapeTable.more`](cmd-loop.md#tapetable-more), [`tapeTable.move`](cmd-loop.md#tapetable-move).

## tapeTable.more

```text
tapeTable.more value=NUMBER [folds=WHOLE]
```

Puts more tape in the loop, folded back and forth round new posts.

Table: Arguments of tapeTable.more

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | How much more tape, in metres. |
| `folds` | whole number | No |  |  | How many times it goes out and back. Without it, as many as suit the length. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.more value=50
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.move`](cmd-loop.md#tapetable-move), [`tapeTable.secs`](cmd-loop.md#tapetable-secs).

## tapeTable.move

```text
tapeTable.move thing=WHOLE x=NUMBER y=NUMBER [snap=TRUE]
```

Moves what holds the tape. The loop is as long as its path, so a post pulled out makes a longer loop. The tape never goes through anything, itself least of all: what is in the way is pushed along with it.

Table: Arguments of tapeTable.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `x` | number | Yes |  |  | The place across the table in centimetres. 0 is the middle. |
| `y` | number | Yes |  |  | The place down the table in centimetres. 0 is the middle. |
| `snap` | true or false | No |  |  | `true` stops it where the loop is a whole number of beats, or of what `tapeTable.grid` says. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.move thing=3 x=10 y=-26
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.material`](cmd-loop.md#tapetable-material), [`tapeTable.more`](cmd-loop.md#tapetable-more), [`tapeTable.on`](cmd-loop.md#tapetable-on), [`tapeTable.period`](cmd-loop.md#tapetable-period).

## tapeTable.on

```text
tapeTable.on [value=WHOLE]
```

Turns the Tape Table on or off. Off, it is silent and the tape stands still.

Table: Arguments of tapeTable.on

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | No |  |  | 1 for on, 0 for off. Without it, the command changes from one to the other. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.on value=0
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.more`](cmd-loop.md#tapetable-more), [`tapeTable.move`](cmd-loop.md#tapetable-move), [`tapeTable.period`](cmd-loop.md#tapetable-period), [`tapeTable.place`](cmd-loop.md#tapetable-place).

## tapeTable.period

```text
tapeTable.period thing=WHOLE value=NUMBER
```

Sets how long one swing of a magnet takes.

Table: Arguments of tapeTable.period

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes | 0.2 to 120 |  | The time in seconds. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="PENDULUM"
tapeTable.period thing=4 value=5
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.move`](cmd-loop.md#tapetable-move), [`tapeTable.on`](cmd-loop.md#tapetable-on), [`tapeTable.place`](cmd-loop.md#tapetable-place), [`tapeTable.press`](cmd-loop.md#tapetable-press).

## tapeTable.place

```text
tapeTable.place thing=WHOLE value=NUMBER
```

Moves a magnet, a hammer or a pinch along the tape.

Table: Arguments of tapeTable.place

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes | 0 to 1 |  | The place, from 0 to 1 round the loop. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="PENDULUM"
tapeTable.place thing=4 value=0.4
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.on`](cmd-loop.md#tapetable-on), [`tapeTable.period`](cmd-loop.md#tapetable-period), [`tapeTable.press`](cmd-loop.md#tapetable-press), [`tapeTable.pull`](cmd-loop.md#tapetable-pull).

## tapeTable.press

```text
tapeTable.press thing=WHOLE value=NUMBER
```

Sets how hard a log leans on the tape, how strongly a thing moves it, or how heavy a weight or a marble is.

Table: Arguments of tapeTable.press

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes | 0 to 100 |  | The pressure. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.press thing=3 value=80
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.period`](cmd-loop.md#tapetable-period), [`tapeTable.place`](cmd-loop.md#tapetable-place), [`tapeTable.pull`](cmd-loop.md#tapetable-pull), [`tapeTable.record`](cmd-loop.md#tapetable-record).

## tapeTable.pull

```text
tapeTable.pull length=NUMBER [hold=TRUE]
```

Pulls the tape by hand. You hear it go by, and it wears as it goes.

Table: Arguments of tapeTable.pull

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `length` | number | Yes |  |  | How far, in centimetres along the path. Less than 0 pulls it back. |
| `hold` | true or false | No |  |  | `true` keeps the hand on the tape, so it stays still after the pull. Run the command again with `cm=0` to let go. |

Needs: a loop on the tape, from `tapeTable.record`. Changes: the tape.

This command has no example here. It needs a loop on the tape, and recording takes real time.

See also: [`tapeTable.back`](cmd-loop.md#tapetable-back).

## tapeTable.record

```text
tapeTable.record
```

Records a new loop on the tape, from the next bar. When the song is stopped it starts at once.

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the tape.

```spl alone
tapeTable.use value="BARK"
tapeTable.bars value=2
tapeTable.record
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.from`](cmd-loop.md#tapetable-from), [`tapeTable.arm`](cmd-loop.md#tapetable-arm).

## tapeTable.remove

```text
tapeTable.remove
```

Takes the Tape Table and its tape out of the song.

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.remove
```

The song does not change.

See also: [`tapeTable.pull`](cmd-loop.md#tapetable-pull), [`tapeTable.record`](cmd-loop.md#tapetable-record), [`tapeTable.rock`](cmd-loop.md#tapetable-rock), [`tapeTable.rocks`](cmd-loop.md#tapetable-rocks).

## tapeTable.rock

```text
tapeTable.rock value=NUMBER
```

Turns the tilt round the table, so a marble does not come to rest.

Table: Arguments of tapeTable.rock

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 120 | 0 | The time of one turn, in seconds. 0 keeps the tilt still. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="MARBLES"
tapeTable.rock value=9
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.record`](cmd-loop.md#tapetable-record), [`tapeTable.remove`](cmd-loop.md#tapetable-remove), [`tapeTable.rocks`](cmd-loop.md#tapetable-rocks), [`tapeTable.rough`](cmd-loop.md#tapetable-rough).

## tapeTable.rocks

```text
tapeTable.rocks value=NUMBER
```

Turns the tilt round the table in time with the song.

Table: Arguments of tapeTable.rocks

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The time of one turn in sixteenths: 16 is a bar. 0 goes by seconds, from `tapeTable.rock`. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="MARBLES"
tapeTable.rocks value=16
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.rock`](cmd-loop.md#tapetable-rock).

## tapeTable.rough

```text
tapeTable.rough thing=WHOLE value=NUMBER
```

Sets how sharp the bark of a log is.

Table: Arguments of tapeTable.rough

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes | 0 to 100 |  | The amount. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.rough thing=3 value=30
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.rock`](cmd-loop.md#tapetable-rock), [`tapeTable.rocks`](cmd-loop.md#tapetable-rocks), [`tapeTable.run`](cmd-loop.md#tapetable-run), [`tapeTable.secs`](cmd-loop.md#tapetable-secs).

## tapeTable.run

```text
tapeTable.run [value=WHOLE]
```

Starts or stops the tape. It slows down and speeds up as a tape does.

Table: Arguments of tapeTable.run

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | No |  |  | 1 for on, 0 for off. Without it, the command changes from one to the other. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.run value=0
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.rocks`](cmd-loop.md#tapetable-rocks), [`tapeTable.rough`](cmd-loop.md#tapetable-rough), [`tapeTable.secs`](cmd-loop.md#tapetable-secs), [`tapeTable.section`](cmd-loop.md#tapetable-section).

## tapeTable.secs

```text
tapeTable.secs value=NUMBER
```

Sets how long the loop is in seconds. The table is drawn out or in until its path takes that much tape.

Table: Arguments of tapeTable.secs

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The length in seconds, 3600 at most. With the length by bars, it is rounded to a bar. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.secs value=12
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.rough`](cmd-loop.md#tapetable-rough), [`tapeTable.run`](cmd-loop.md#tapetable-run), [`tapeTable.section`](cmd-loop.md#tapetable-section), [`tapeTable.seed`](cmd-loop.md#tapetable-seed).

## tapeTable.section

```text
tapeTable.section from=TEXT to=TEXT value=NUMBER
```

Sets how long the tape runs from one head or thing to another, in the time of the song. The head goes along the tape to there and is kept there at any tempo. Between two posts, the second post is moved.

Table: Arguments of tapeTable.section

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | string | Yes |  |  | Where the length starts: `h0` for the first head, `t0` for the first thing. |
| `to` | string | Yes |  |  | Where it ends. |
| `value` | number | Yes |  |  | The length in sixteenths: 4 is a beat, 16 is a bar. 0 lets it go. |

Needs: a Tape Table in the song that goes by the song's clock. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.section from="h0" to="h1" value=12
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.grid`](cmd-loop.md#tapetable-grid), [`tapeTable.bars`](cmd-loop.md#tapetable-bars).

## tapeTable.seed

```text
tapeTable.seed value=NUMBER
```

Chooses the tape. Each number is weak in other places.

Table: Arguments of tapeTable.seed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 65535 | 88 | Any number from 0 to 65535. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.seed value=12
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.secs`](cmd-loop.md#tapetable-secs), [`tapeTable.section`](cmd-loop.md#tapetable-section), [`tapeTable.send`](cmd-loop.md#tapetable-send), [`tapeTable.size`](cmd-loop.md#tapetable-size).

## tapeTable.send

```text
tapeTable.send slot=WHOLE value=NUMBER
```

Sets how much of the tape goes to one of the three effects of the song.

Table: Arguments of tapeTable.send

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | The effect, from 0 to 2. |
| `value` | number | Yes | 0 to 100 |  | The amount. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.send slot=0 value=40
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.section`](cmd-loop.md#tapetable-section), [`tapeTable.seed`](cmd-loop.md#tapetable-seed), [`tapeTable.size`](cmd-loop.md#tapetable-size), [`tapeTable.speed`](cmd-loop.md#tapetable-speed).

## tapeTable.size

```text
tapeTable.size thing=WHOLE value=NUMBER
```

Sets how thick a post or a log is. The tape goes round it, so the length of the path changes.

Table: Arguments of tapeTable.size

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes |  |  | The size, from 2.5 to 13. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.size thing=3 value=8
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.seed`](cmd-loop.md#tapetable-seed), [`tapeTable.send`](cmd-loop.md#tapetable-send), [`tapeTable.speed`](cmd-loop.md#tapetable-speed), [`tapeTable.spin`](cmd-loop.md#tapetable-spin).

## tapeTable.speed

```text
tapeTable.speed value=NUMBER
```

Sets the speed of the tape. A slower tape loses more of its high notes.

Table: Arguments of tapeTable.speed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | The speed in centimetres a second. |

Needs: a Tape Table in the song. With the length by bars, a recorded loop keeps its speed. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.speed value=9.5
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.send`](cmd-loop.md#tapetable-send), [`tapeTable.size`](cmd-loop.md#tapetable-size), [`tapeTable.spin`](cmd-loop.md#tapetable-spin), [`tapeTable.strength`](cmd-loop.md#tapetable-strength).

## tapeTable.spin

```text
tapeTable.spin thing=WHOLE value=NUMBER
```

Sets how fast a log turns.

Table: Arguments of tapeTable.spin

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes | -60 to 60 |  | The speed in turns a minute. Negative values turn it the other way. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.spin thing=3 value=-2
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.size`](cmd-loop.md#tapetable-size), [`tapeTable.speed`](cmd-loop.md#tapetable-speed), [`tapeTable.strength`](cmd-loop.md#tapetable-strength), [`tapeTable.swing`](cmd-loop.md#tapetable-swing).

## tapeTable.strength

```text
tapeTable.strength thing=WHOLE value=NUMBER
```

Sets how strong a magnet is.

Table: Arguments of tapeTable.strength

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes | 0 to 100 |  | The strength. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="PENDULUM"
tapeTable.strength thing=4 value=60
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.speed`](cmd-loop.md#tapetable-speed), [`tapeTable.spin`](cmd-loop.md#tapetable-spin), [`tapeTable.swing`](cmd-loop.md#tapetable-swing), [`tapeTable.take`](cmd-loop.md#tapetable-take).

## tapeTable.swing

```text
tapeTable.swing thing=WHOLE value=NUMBER
```

Sets how far a magnet swings to each side.

Table: Arguments of tapeTable.swing

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes | 0 to 8 |  | The distance in centimetres. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="PENDULUM"
tapeTable.swing thing=4 value=3
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.spin`](cmd-loop.md#tapetable-spin), [`tapeTable.strength`](cmd-loop.md#tapetable-strength), [`tapeTable.take`](cmd-loop.md#tapetable-take), [`tapeTable.tilt`](cmd-loop.md#tapetable-tilt).

## tapeTable.take

```text
tapeTable.take thing=WHOLE
```

Takes a thing off the table. Two posts or logs must stay to hold the tape.

Table: Arguments of tapeTable.take

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.take thing=0
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.strength`](cmd-loop.md#tapetable-strength), [`tapeTable.swing`](cmd-loop.md#tapetable-swing), [`tapeTable.tilt`](cmd-loop.md#tapetable-tilt), [`tapeTable.turn`](cmd-loop.md#tapetable-turn).

## tapeTable.tilt

```text
tapeTable.tilt value=NUMBER
```

Tilts the table, so what rolls on it rolls down.

Table: Arguments of tapeTable.tilt

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 10 | 0 | The slope, in degrees. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="MARBLES"
tapeTable.tilt value=2
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.swing`](cmd-loop.md#tapetable-swing), [`tapeTable.take`](cmd-loop.md#tapetable-take), [`tapeTable.turn`](cmd-loop.md#tapetable-turn), [`tapeTable.use`](cmd-loop.md#tapetable-use).

## tapeTable.turn

```text
tapeTable.turn thing=WHOLE value=NUMBER
```

Turns a log by hand, so other bark meets the tape.

Table: Arguments of tapeTable.turn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `thing` | whole number | Yes |  |  | The thing on the table, counted from 0 in the order the tape passes. |
| `value` | number | Yes | 0 to 360 |  | The angle. |

Needs: a Tape Table in the song, from `tapeTable.use`. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="BARK"
tapeTable.turn thing=3 value=90
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.take`](cmd-loop.md#tapetable-take), [`tapeTable.tilt`](cmd-loop.md#tapetable-tilt), [`tapeTable.use`](cmd-loop.md#tapetable-use).

## tapeTable.use

```text
tapeTable.use [value=TEXT]
```

Puts a Tape Table in the song, set out as one of the starting tables. A loop on the tape stays.

Table: Arguments of tapeTable.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | The table: `"BARK"`, `"PENDULUM"`, `"LOST"`, `"AGAIN"`, `"MARBLES"`, `"STUMBLE"`, `"CEILING"`, `"MINUTE"` or `"HALFHOUR"`. |

Needs: an open song. Changes: the song's Tape Table.

```spl alone
tapeTable.use value="PENDULUM"
```

```result
song.tapeTable: added a map
```

See also: [`tapeTable.record`](cmd-loop.md#tapetable-record), [`tapeTable.chord`](cmd-loop.md#tapetable-chord).

## Related topics

- [Playing live](../live.md)
- [Samples](../samples.md)
- [Ageing and loss](../aging.md)
- [Arranging a song](../timeline.md)
