# Looper, tape and deck commands

<!-- reference -->

Looper, tape and deck commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`dj.blendGo`](#dj-blendgo) | THE BLEND's move, played through from its start (or stopped where it is). |
| [`dj.blendPath`](#dj-blendpath) | The gesture on THE BLEND becomes its move, played now and with PLAY MOVE. |
| [`dj.blendWander`](#dj-blendwander) | A move to the other deck, crossfade, then bass, then highs, a bar a step. |
| [`dj.cue`](#dj-cue) | Deck  back to its cue and stopped, or its cue set here when stopped. |
| [`dj.eq`](#dj-eq) | Eq. |
| [`dj.fader`](#dj-fader) | Deck 's fader. |
| [`dj.load`](#dj-load) | Load this song on deck. |
| [`dj.nudge`](#dj-nudge) | Push deck  a little back. |
| [`dj.pitch`](#dj-pitch) | Deck 's speed: its tempo and key, as a turntable's pitch fader. |
| [`dj.play`](#dj-play) | Play or stop deck. |
| [`dj.seek`](#dj-seek) | Move the deck to this place in its song. |
| [`dj.sync`](#dj-sync) | Deck 's tempo to the other deck's. |
| [`dj.xfade`](#dj-xfade) | Between deck A on the left and deck B on the right. |
| [`loop.bar`](#loop-bar) | The bar KEEP puts the loop on. |
| [`loop.cc`](#loop-cc) | The MIDI CC that works the footswitch (-1: none). |
| [`loop.clear`](#loop-clear) | Empty the loop. |
| [`loop.cycle`](#loop-cycle) | Record the selected loop (F2). |
| [`loop.double`](#loop-double) | Twice as long, played twice: overdub the second half. |
| [`loop.dub`](#loop-dub) | Layer the input over the loop. |
| [`loop.fade`](#loop-fade) | What an overdub keeps of the layers under it, in %. |
| [`loop.half`](#loop-half) | Keep its first half. |
| [`loop.keep`](#loop-keep) | Put the loop on DRUMS as a clip, saved with the song. |
| [`loop.learn`](#loop-learn) | Press a MIDI pedal to make it the footswitch. |
| [`loop.length`](#loop-length) | Record 1 to 64 steps at song tempo. Set 0 for a free recording. |
| [`loop.level`](#loop-level) | How loud it plays, in %. |
| [`loop.monitor`](#loop-monitor) | Hear the input through the loop picked. |
| [`loop.pick`](#loop-pick) | The loop the footswitch works. |
| [`loop.play`](#loop-play) | Play it from the next bar. |
| [`loop.rec`](#loop-rec) | Record now. The first free loop sets the tempo. |
| [`loop.redo`](#loop-redo) | Put the layer back. |
| [`loop.reverse`](#loop-reverse) | Play it backwards. |
| [`loop.stop`](#loop-stop) | Silence it at the next bar. |
| [`loop.track`](#loop-track) | The track whose inserts it plays through (OFF: the master's). |
| [`loop.trim`](#loop-trim) | Loops earlier (+) or later, in ms. Now 0 ms early. |
| [`loop.undo`](#loop-undo) | Take the recording off. |
| [`loss.age`](#loss-age) | Solo this loop and copy each pass through tape. Listen to the latest copy. |
| [`loss.capture`](#loss-capture) | Raise sends to at least two empty track loops. |
| [`loss.deck`](#loss-deck) | Switch between track sends and machine settings. |
| [`loss.dry`](#loss-dry) | Blend the song under the loops, raising it leaves Solo. |
| [`loss.grid`](#loss-grid) | Start on the next beat or the next bar. |
| [`loss.length`](#loss-length) | Record 1 to 64 sixteenth notes on the next capture, on the same start grid. |
| [`loss.lfo`](#loss-lfo) | Move one control as each pass is recorded. |
| [`loss.listen`](#loss-listen) | Mute this return and keep its clock running. |
| [`loss.phase`](#loss-phase) | Restart the clock and keep every completed pass. |
| [`loss.reset`](#loss-reset) | Discard the copy history and begin again from the recording. |
| [`loss.send`](#loss-send) | Send. |
| [`loss.set`](#loss-set) | Choose a machine control. |
| [`loss.source`](#loss-source) | Use the track sends instead of the external input. |
| [`loss.stopAll`](#loss-stopall) | Stop all track loops now. Cancel unfinished captures and turn off Input and Solo. |
| [`loss.view`](#loss-view) | Route tracks to the four loops. |
| [`tape.cut`](#tape-cut) | Put a blade through the tape here, or take a cut away. |
| [`tape.feedback`](#tape-feedback) | How much of the playback goes back to the record head, round and round. |
| [`tape.fresh`](#tape-fresh) | The phrase back as it was recorded: no cuts, no loops, nothing over it. |
| [`tape.gap`](#tape-gap) | Seconds of tape between the record head and the playback head: the echo's delay. |
| [`tape.grab`](#tape-grab) | The last 30 seconds of the mix. Drag across to keep a piece as a sample. |
| [`tape.loop`](#tape-loop) | Join the ends of this stretch of tape so it goes round. |
| [`tape.move`](#tape-move) | Splice this piece in at another place along the tape. |
| [`tape.out`](#tape-out) | Lift this piece off the tape. The pieces either side join up. |
| [`tape.play`](#tape-play) | Run the tape round, or stop the reels. |
| [`tape.record`](#tape-record) | One pass of the tape as it plays now, recorded over what is there. |
| [`tape.reel`](#tape-reel) | Turn a reel by hand: the other way round plays the tape backwards. |
| [`tape.reverse`](#tape-reverse) | Run the tape the other way, every sound from its tail to its start. |
| [`tape.speed`](#tape-speed) | How fast the tape runs: half is an octave down, double an octave up. |
| [`tape.tool`](#tape-tool) | A click on the tape cuts it. |
| [`tape.wear`](#tape-wear) | Old tape on a tired machine: saturation, wow and flutter, and hiss. |

## dj.blendGo

```text
dj.blendGo
```

THE BLEND's move, played through from its start (or stopped where it is).

See also: [`dj.blendPath`](cmd-loop.md#dj-blendpath), [`dj.blendWander`](cmd-loop.md#dj-blendwander).

## dj.blendPath

```text
dj.blendPath places=LIST
```

The gesture on THE BLEND becomes its move, played now and with PLAY MOVE.

Table: Arguments of dj.blendPath

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `places` | list | Yes |  |  |  |

See also: [`dj.blendGo`](cmd-loop.md#dj-blendgo), [`dj.blendWander`](cmd-loop.md#dj-blendwander), [`dj.cue`](cmd-loop.md#dj-cue).

## dj.blendWander

```text
dj.blendWander [seed=WHOLE]
```

A move to the other deck, crossfade, then bass, then highs, a bar a step.

Table: Arguments of dj.blendWander

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `seed` | whole number | No |  |  |  |

See also: [`dj.blendGo`](cmd-loop.md#dj-blendgo), [`dj.blendPath`](cmd-loop.md#dj-blendpath), [`dj.cue`](cmd-loop.md#dj-cue), [`dj.eq`](cmd-loop.md#dj-eq).

## dj.cue

```text
dj.cue deck=WHOLE
```

Deck  back to its cue and stopped, or its cue set here when stopped.

Table: Arguments of dj.cue

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deck` | whole number | Yes |  |  |  |

See also: [`dj.blendPath`](cmd-loop.md#dj-blendpath), [`dj.blendWander`](cmd-loop.md#dj-blendwander), [`dj.eq`](cmd-loop.md#dj-eq), [`dj.fader`](cmd-loop.md#dj-fader).

## dj.eq

```text
dj.eq deck=WHOLE band=TEXT value=NUMBER
```

Eq.

Table: Arguments of dj.eq

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deck` | whole number | Yes |  |  |  |
| `band` | string | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`dj.blendWander`](cmd-loop.md#dj-blendwander), [`dj.cue`](cmd-loop.md#dj-cue), [`dj.fader`](cmd-loop.md#dj-fader), [`dj.load`](cmd-loop.md#dj-load).

## dj.fader

```text
dj.fader deck=WHOLE value=NUMBER
```

Deck 's fader.

Table: Arguments of dj.fader

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deck` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`dj.cue`](cmd-loop.md#dj-cue), [`dj.eq`](cmd-loop.md#dj-eq), [`dj.load`](cmd-loop.md#dj-load), [`dj.nudge`](cmd-loop.md#dj-nudge).

## dj.load

```text
dj.load deck=WHOLE genre=TEXT
```

Load this song on deck.

Table: Arguments of dj.load

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deck` | whole number | Yes |  |  |  |
| `genre` | string | Yes |  |  |  |

See also: [`dj.eq`](cmd-loop.md#dj-eq), [`dj.fader`](cmd-loop.md#dj-fader), [`dj.nudge`](cmd-loop.md#dj-nudge), [`dj.pitch`](cmd-loop.md#dj-pitch).

## dj.nudge

```text
dj.nudge deck=WHOLE dir=WHOLE
```

Push deck  a little back.

Table: Arguments of dj.nudge

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deck` | whole number | Yes |  |  |  |
| `dir` | whole number | Yes |  |  |  |

See also: [`dj.fader`](cmd-loop.md#dj-fader), [`dj.load`](cmd-loop.md#dj-load), [`dj.pitch`](cmd-loop.md#dj-pitch), [`dj.play`](cmd-loop.md#dj-play).

## dj.pitch

```text
dj.pitch deck=WHOLE value=NUMBER
```

Deck 's speed: its tempo and key, as a turntable's pitch fader.

Table: Arguments of dj.pitch

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deck` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`dj.load`](cmd-loop.md#dj-load), [`dj.nudge`](cmd-loop.md#dj-nudge), [`dj.play`](cmd-loop.md#dj-play), [`dj.seek`](cmd-loop.md#dj-seek).

## dj.play

```text
dj.play deck=WHOLE
```

Play or stop deck.

Table: Arguments of dj.play

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deck` | whole number | Yes |  |  |  |

See also: [`dj.nudge`](cmd-loop.md#dj-nudge), [`dj.pitch`](cmd-loop.md#dj-pitch), [`dj.seek`](cmd-loop.md#dj-seek), [`dj.sync`](cmd-loop.md#dj-sync).

## dj.seek

```text
dj.seek deck=WHOLE at=NUMBER
```

Move the deck to this place in its song.

Table: Arguments of dj.seek

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deck` | whole number | Yes |  |  |  |
| `at` | number | Yes |  |  |  |

See also: [`dj.pitch`](cmd-loop.md#dj-pitch), [`dj.play`](cmd-loop.md#dj-play), [`dj.sync`](cmd-loop.md#dj-sync), [`dj.xfade`](cmd-loop.md#dj-xfade).

## dj.sync

```text
dj.sync deck=WHOLE
```

Deck 's tempo to the other deck's.

Table: Arguments of dj.sync

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deck` | whole number | Yes |  |  |  |

See also: [`dj.play`](cmd-loop.md#dj-play), [`dj.seek`](cmd-loop.md#dj-seek), [`dj.xfade`](cmd-loop.md#dj-xfade).

## dj.xfade

```text
dj.xfade value=NUMBER
```

Between deck A on the left and deck B on the right.

Table: Arguments of dj.xfade

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  |  |

See also: [`dj.seek`](cmd-loop.md#dj-seek), [`dj.sync`](cmd-loop.md#dj-sync).

## loop.bar

```text
loop.bar value=WHOLE
```

The bar KEEP puts the loop on.

Table: Arguments of loop.bar

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`loop.cc`](cmd-loop.md#loop-cc), [`loop.clear`](cmd-loop.md#loop-clear).

## loop.cc

```text
loop.cc value=WHOLE
```

The MIDI CC that works the footswitch (-1: none).

Table: Arguments of loop.cc

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`loop.bar`](cmd-loop.md#loop-bar), [`loop.clear`](cmd-loop.md#loop-clear), [`loop.cycle`](cmd-loop.md#loop-cycle).

## loop.clear

```text
loop.clear [k=WHOLE]
```

Empty the loop.

Table: Arguments of loop.clear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  |  |

See also: [`loop.bar`](cmd-loop.md#loop-bar), [`loop.cc`](cmd-loop.md#loop-cc), [`loop.cycle`](cmd-loop.md#loop-cycle), [`loop.double`](cmd-loop.md#loop-double).

## loop.cycle

```text
loop.cycle
```

Record the selected loop (F2).

See also: [`loop.cc`](cmd-loop.md#loop-cc), [`loop.clear`](cmd-loop.md#loop-clear), [`loop.double`](cmd-loop.md#loop-double), [`loop.dub`](cmd-loop.md#loop-dub).

## loop.double

```text
loop.double [k=WHOLE]
```

Twice as long, played twice: overdub the second half.

Table: Arguments of loop.double

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  |  |

See also: [`loop.clear`](cmd-loop.md#loop-clear), [`loop.cycle`](cmd-loop.md#loop-cycle), [`loop.dub`](cmd-loop.md#loop-dub), [`loop.fade`](cmd-loop.md#loop-fade).

## loop.dub

```text
loop.dub [k=WHOLE]
```

Layer the input over the loop.

Table: Arguments of loop.dub

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  |  |

See also: [`loop.cycle`](cmd-loop.md#loop-cycle), [`loop.double`](cmd-loop.md#loop-double), [`loop.fade`](cmd-loop.md#loop-fade), [`loop.half`](cmd-loop.md#loop-half).

## loop.fade

```text
loop.fade k=WHOLE value=NUMBER
```

What an overdub keeps of the layers under it, in %.

Table: Arguments of loop.fade

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`loop.double`](cmd-loop.md#loop-double), [`loop.dub`](cmd-loop.md#loop-dub), [`loop.half`](cmd-loop.md#loop-half), [`loop.keep`](cmd-loop.md#loop-keep).

## loop.half

```text
loop.half [k=WHOLE]
```

Keep its first half.

Table: Arguments of loop.half

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  |  |

See also: [`loop.dub`](cmd-loop.md#loop-dub), [`loop.fade`](cmd-loop.md#loop-fade), [`loop.keep`](cmd-loop.md#loop-keep), [`loop.learn`](cmd-loop.md#loop-learn).

## loop.keep

```text
loop.keep [k=WHOLE]
```

Put the loop on DRUMS as a clip, saved with the song.

Table: Arguments of loop.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  |  |

See also: [`loop.fade`](cmd-loop.md#loop-fade), [`loop.half`](cmd-loop.md#loop-half), [`loop.learn`](cmd-loop.md#loop-learn), [`loop.length`](cmd-loop.md#loop-length).

## loop.learn

```text
loop.learn
```

Press a MIDI pedal to make it the footswitch.

See also: [`loop.half`](cmd-loop.md#loop-half), [`loop.keep`](cmd-loop.md#loop-keep), [`loop.length`](cmd-loop.md#loop-length), [`loop.level`](cmd-loop.md#loop-level).

## loop.length

```text
loop.length k=WHOLE value=WHOLE
```

Record 1 to 64 steps at song tempo. Set 0 for a free recording.

Table: Arguments of loop.length

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`loop.keep`](cmd-loop.md#loop-keep), [`loop.learn`](cmd-loop.md#loop-learn), [`loop.level`](cmd-loop.md#loop-level), [`loop.monitor`](cmd-loop.md#loop-monitor).

## loop.level

```text
loop.level k=WHOLE value=NUMBER
```

How loud it plays, in %.

Table: Arguments of loop.level

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`loop.learn`](cmd-loop.md#loop-learn), [`loop.length`](cmd-loop.md#loop-length), [`loop.monitor`](cmd-loop.md#loop-monitor), [`loop.pick`](cmd-loop.md#loop-pick).

## loop.monitor

```text
loop.monitor
```

Hear the input through the loop picked.

See also: [`loop.length`](cmd-loop.md#loop-length), [`loop.level`](cmd-loop.md#loop-level), [`loop.pick`](cmd-loop.md#loop-pick), [`loop.play`](cmd-loop.md#loop-play).

## loop.pick

```text
loop.pick k=WHOLE
```

The loop the footswitch works.

Table: Arguments of loop.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`loop.level`](cmd-loop.md#loop-level), [`loop.monitor`](cmd-loop.md#loop-monitor), [`loop.play`](cmd-loop.md#loop-play), [`loop.rec`](cmd-loop.md#loop-rec).

## loop.play

```text
loop.play [k=WHOLE]
```

Play it from the next bar.

Table: Arguments of loop.play

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  |  |

See also: [`loop.monitor`](cmd-loop.md#loop-monitor), [`loop.pick`](cmd-loop.md#loop-pick), [`loop.rec`](cmd-loop.md#loop-rec), [`loop.redo`](cmd-loop.md#loop-redo).

## loop.rec

```text
loop.rec [k=WHOLE]
```

Record now. The first free loop sets the tempo.

Table: Arguments of loop.rec

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  |  |

See also: [`loop.pick`](cmd-loop.md#loop-pick), [`loop.play`](cmd-loop.md#loop-play), [`loop.redo`](cmd-loop.md#loop-redo), [`loop.reverse`](cmd-loop.md#loop-reverse).

## loop.redo

```text
loop.redo [k=WHOLE]
```

Put the layer back.

Table: Arguments of loop.redo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  |  |

See also: [`loop.play`](cmd-loop.md#loop-play), [`loop.rec`](cmd-loop.md#loop-rec), [`loop.reverse`](cmd-loop.md#loop-reverse), [`loop.stop`](cmd-loop.md#loop-stop).

## loop.reverse

```text
loop.reverse [k=WHOLE]
```

Play it backwards.

Table: Arguments of loop.reverse

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  |  |

See also: [`loop.rec`](cmd-loop.md#loop-rec), [`loop.redo`](cmd-loop.md#loop-redo), [`loop.stop`](cmd-loop.md#loop-stop), [`loop.track`](cmd-loop.md#loop-track).

## loop.stop

```text
loop.stop [k=WHOLE]
```

Silence it at the next bar.

Table: Arguments of loop.stop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  |  |

See also: [`loop.redo`](cmd-loop.md#loop-redo), [`loop.reverse`](cmd-loop.md#loop-reverse), [`loop.track`](cmd-loop.md#loop-track), [`loop.trim`](cmd-loop.md#loop-trim).

## loop.track

```text
loop.track k=WHOLE value=WHOLE
```

The track whose inserts it plays through (OFF: the master's).

Table: Arguments of loop.track

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`loop.reverse`](cmd-loop.md#loop-reverse), [`loop.stop`](cmd-loop.md#loop-stop), [`loop.trim`](cmd-loop.md#loop-trim), [`loop.undo`](cmd-loop.md#loop-undo).

## loop.trim

```text
loop.trim value=NUMBER
```

Loops earlier (+) or later, in ms. Now 0 ms early.

Table: Arguments of loop.trim

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  |  |

See also: [`loop.stop`](cmd-loop.md#loop-stop), [`loop.track`](cmd-loop.md#loop-track), [`loop.undo`](cmd-loop.md#loop-undo).

## loop.undo

```text
loop.undo [k=WHOLE]
```

Take the recording off.

Table: Arguments of loop.undo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | No |  |  |  |

See also: [`loop.track`](cmd-loop.md#loop-track), [`loop.trim`](cmd-loop.md#loop-trim).

## loss.age

```text
loss.age k=WHOLE
```

Solo this loop and copy each pass through tape. Listen to the latest copy.

Table: Arguments of loss.age

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`loss.capture`](cmd-loop.md#loss-capture), [`loss.deck`](cmd-loop.md#loss-deck).

## loss.capture

```text
loss.capture
```

Raise sends to at least two empty track loops.

See also: [`loss.age`](cmd-loop.md#loss-age), [`loss.deck`](cmd-loop.md#loss-deck), [`loss.dry`](cmd-loop.md#loss-dry).

## loss.deck

```text
loss.deck k=WHOLE
```

Switch between track sends and machine settings.

Table: Arguments of loss.deck

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`loss.age`](cmd-loop.md#loss-age), [`loss.capture`](cmd-loop.md#loss-capture), [`loss.dry`](cmd-loop.md#loss-dry), [`loss.grid`](cmd-loop.md#loss-grid).

## loss.dry

```text
loss.dry value=WHOLE
```

Blend the song under the loops, raising it leaves Solo.

Table: Arguments of loss.dry

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`loss.capture`](cmd-loop.md#loss-capture), [`loss.deck`](cmd-loop.md#loss-deck), [`loss.grid`](cmd-loop.md#loss-grid), [`loss.length`](cmd-loop.md#loss-length).

## loss.grid

```text
loss.grid k=WHOLE [tracks=WHOLE]
```

Start on the next beat or the next bar.

Table: Arguments of loss.grid

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `tracks` | whole number | No |  |  |  |

See also: [`loss.deck`](cmd-loop.md#loss-deck), [`loss.dry`](cmd-loop.md#loss-dry), [`loss.length`](cmd-loop.md#loss-length), [`loss.lfo`](cmd-loop.md#loss-lfo).

## loss.length

```text
loss.length k=WHOLE value=WHOLE [tracks=WHOLE]
```

Record 1 to 64 sixteenth notes on the next capture, on the same start grid.

Table: Arguments of loss.length

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |
| `tracks` | whole number | No |  |  |  |

See also: [`loss.dry`](cmd-loop.md#loss-dry), [`loss.grid`](cmd-loop.md#loss-grid), [`loss.lfo`](cmd-loop.md#loss-lfo), [`loss.listen`](cmd-loop.md#loss-listen).

## loss.lfo

```text
loss.lfo k=WHOLE
```

Move one control as each pass is recorded.

Table: Arguments of loss.lfo

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`loss.grid`](cmd-loop.md#loss-grid), [`loss.length`](cmd-loop.md#loss-length), [`loss.listen`](cmd-loop.md#loss-listen), [`loss.phase`](cmd-loop.md#loss-phase).

## loss.listen

```text
loss.listen k=WHOLE key=TEXT
```

Mute this return and keep its clock running.

Table: Arguments of loss.listen

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `key` | string | Yes |  |  |  |

See also: [`loss.length`](cmd-loop.md#loss-length), [`loss.lfo`](cmd-loop.md#loss-lfo), [`loss.phase`](cmd-loop.md#loss-phase), [`loss.reset`](cmd-loop.md#loss-reset).

## loss.phase

```text
loss.phase k=WHOLE
```

Restart the clock and keep every completed pass.

Table: Arguments of loss.phase

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`loss.lfo`](cmd-loop.md#loss-lfo), [`loss.listen`](cmd-loop.md#loss-listen), [`loss.reset`](cmd-loop.md#loss-reset), [`loss.send`](cmd-loop.md#loss-send).

## loss.reset

```text
loss.reset k=WHOLE
```

Discard the copy history and begin again from the recording.

Table: Arguments of loss.reset

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`loss.listen`](cmd-loop.md#loss-listen), [`loss.phase`](cmd-loop.md#loss-phase), [`loss.send`](cmd-loop.md#loss-send), [`loss.set`](cmd-loop.md#loss-set).

## loss.send

```text
loss.send k=WHOLE t=WHOLE value=NUMBER
```

Send.

Table: Arguments of loss.send

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |
| `value` | number | Yes |  |  |  |

See also: [`loss.phase`](cmd-loop.md#loss-phase), [`loss.reset`](cmd-loop.md#loss-reset), [`loss.set`](cmd-loop.md#loss-set), [`loss.source`](cmd-loop.md#loss-source).

## loss.set

```text
loss.set k=WHOLE key=TEXT value=WHOLE
```

Choose a machine control.

Table: Arguments of loss.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `key` | string | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`loss.reset`](cmd-loop.md#loss-reset), [`loss.send`](cmd-loop.md#loss-send), [`loss.source`](cmd-loop.md#loss-source), [`loss.stopAll`](cmd-loop.md#loss-stopall).

## loss.source

```text
loss.source k=WHOLE
```

Use the track sends instead of the external input.

Table: Arguments of loss.source

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`loss.send`](cmd-loop.md#loss-send), [`loss.set`](cmd-loop.md#loss-set), [`loss.stopAll`](cmd-loop.md#loss-stopall), [`loss.view`](cmd-loop.md#loss-view).

## loss.stopAll

```text
loss.stopAll
```

Stop all track loops now. Cancel unfinished captures and turn off Input and Solo.

See also: [`loss.set`](cmd-loop.md#loss-set), [`loss.source`](cmd-loop.md#loss-source), [`loss.view`](cmd-loop.md#loss-view).

## loss.view

```text
loss.view
```

Route tracks to the four loops.

See also: [`loss.source`](cmd-loop.md#loss-source), [`loss.stopAll`](cmd-loop.md#loss-stopall).

## tape.cut

```text
tape.cut [strip=WHOLE] at=NUMBER
```

Put a blade through the tape here, or take a cut away.

Table: Arguments of tape.cut

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `strip` | whole number | No |  |  |  |
| `at` | number | Yes |  |  |  |

See also: [`tape.feedback`](cmd-loop.md#tape-feedback), [`tape.fresh`](cmd-loop.md#tape-fresh).

## tape.feedback

```text
tape.feedback value=NUMBER
```

How much of the playback goes back to the record head, round and round.

Table: Arguments of tape.feedback

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  |  |

See also: [`tape.cut`](cmd-loop.md#tape-cut), [`tape.fresh`](cmd-loop.md#tape-fresh), [`tape.gap`](cmd-loop.md#tape-gap).

## tape.fresh

```text
tape.fresh
```

The phrase back as it was recorded: no cuts, no loops, nothing over it.

See also: [`tape.cut`](cmd-loop.md#tape-cut), [`tape.feedback`](cmd-loop.md#tape-feedback), [`tape.gap`](cmd-loop.md#tape-gap), [`tape.grab`](cmd-loop.md#tape-grab).

## tape.gap

```text
tape.gap value=NUMBER
```

Seconds of tape between the record head and the playback head: the echo's delay.

Table: Arguments of tape.gap

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  |  |

See also: [`tape.feedback`](cmd-loop.md#tape-feedback), [`tape.fresh`](cmd-loop.md#tape-fresh), [`tape.grab`](cmd-loop.md#tape-grab), [`tape.loop`](cmd-loop.md#tape-loop).

## tape.grab

```text
tape.grab back=NUMBER len=NUMBER
```

The last 30 seconds of the mix. Drag across to keep a piece as a sample.

Table: Arguments of tape.grab

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `back` | number | Yes |  |  |  |
| `len` | number | Yes |  |  |  |

See also: [`tape.fresh`](cmd-loop.md#tape-fresh), [`tape.gap`](cmd-loop.md#tape-gap), [`tape.loop`](cmd-loop.md#tape-loop), [`tape.move`](cmd-loop.md#tape-move).

## tape.loop

```text
tape.loop [strip=WHOLE] from=NUMBER to=NUMBER
```

Join the ends of this stretch of tape so it goes round.

Table: Arguments of tape.loop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `strip` | whole number | No |  |  |  |
| `from` | number | Yes |  |  |  |
| `to` | number | Yes |  |  |  |

See also: [`tape.gap`](cmd-loop.md#tape-gap), [`tape.grab`](cmd-loop.md#tape-grab), [`tape.move`](cmd-loop.md#tape-move), [`tape.out`](cmd-loop.md#tape-out).

## tape.move

```text
tape.move [strip=WHOLE] i=WHOLE to=WHOLE
```

Splice this piece in at another place along the tape.

Table: Arguments of tape.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `strip` | whole number | No |  |  |  |
| `i` | whole number | Yes |  |  |  |
| `to` | whole number | Yes |  |  |  |

See also: [`tape.grab`](cmd-loop.md#tape-grab), [`tape.loop`](cmd-loop.md#tape-loop), [`tape.out`](cmd-loop.md#tape-out), [`tape.play`](cmd-loop.md#tape-play).

## tape.out

```text
tape.out [strip=WHOLE] i=WHOLE
```

Lift this piece off the tape. The pieces either side join up.

Table: Arguments of tape.out

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `strip` | whole number | No |  |  |  |
| `i` | whole number | Yes |  |  |  |

See also: [`tape.loop`](cmd-loop.md#tape-loop), [`tape.move`](cmd-loop.md#tape-move), [`tape.play`](cmd-loop.md#tape-play), [`tape.record`](cmd-loop.md#tape-record).

## tape.play

```text
tape.play
```

Run the tape round, or stop the reels.

See also: [`tape.move`](cmd-loop.md#tape-move), [`tape.out`](cmd-loop.md#tape-out), [`tape.record`](cmd-loop.md#tape-record), [`tape.reel`](cmd-loop.md#tape-reel).

## tape.record

```text
tape.record
```

One pass of the tape as it plays now, recorded over what is there.

See also: [`tape.out`](cmd-loop.md#tape-out), [`tape.play`](cmd-loop.md#tape-play), [`tape.reel`](cmd-loop.md#tape-reel), [`tape.reverse`](cmd-loop.md#tape-reverse).

## tape.reel

```text
tape.reel dir=WHOLE
```

Turn a reel by hand: the other way round plays the tape backwards.

Table: Arguments of tape.reel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `dir` | whole number | Yes |  |  |  |

See also: [`tape.play`](cmd-loop.md#tape-play), [`tape.record`](cmd-loop.md#tape-record), [`tape.reverse`](cmd-loop.md#tape-reverse), [`tape.speed`](cmd-loop.md#tape-speed).

## tape.reverse

```text
tape.reverse [on=TRUE]
```

Run the tape the other way, every sound from its tail to its start.

Table: Arguments of tape.reverse

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | true or false | No |  |  |  |

See also: [`tape.record`](cmd-loop.md#tape-record), [`tape.reel`](cmd-loop.md#tape-reel), [`tape.speed`](cmd-loop.md#tape-speed), [`tape.tool`](cmd-loop.md#tape-tool).

## tape.speed

```text
tape.speed value=NUMBER
```

How fast the tape runs: half is an octave down, double an octave up.

Table: Arguments of tape.speed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  |  |

See also: [`tape.reel`](cmd-loop.md#tape-reel), [`tape.reverse`](cmd-loop.md#tape-reverse), [`tape.tool`](cmd-loop.md#tape-tool), [`tape.wear`](cmd-loop.md#tape-wear).

## tape.tool

```text
tape.tool tool=TEXT
```

A click on the tape cuts it.

Table: Arguments of tape.tool

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `tool` | string | Yes |  |  |  |

See also: [`tape.reverse`](cmd-loop.md#tape-reverse), [`tape.speed`](cmd-loop.md#tape-speed), [`tape.wear`](cmd-loop.md#tape-wear).

## tape.wear

```text
tape.wear value=NUMBER
```

Old tape on a tired machine: saturation, wow and flutter, and hiss.

Table: Arguments of tape.wear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  |  |

See also: [`tape.speed`](cmd-loop.md#tape-speed), [`tape.tool`](cmd-loop.md#tape-tool).
