# Transport and performance commands

<!-- reference -->

These commands start and stop the music, play notes and record. They also hold the moves of the PERFORM view, the small studios that you play by hand, and the jam room for several players.

PLAY plays the song, section after section. **LOOP SCENE** plays one scene again and again, and recording goes into that scene. A change that is made while the music plays starts at the next bar, so that nothing stops on the way.

The other commands come in groups:

- `keys` plays notes on the selected track, as the keys of the computer do.
- `follow` chooses whether the tracks move with the chords of the song.
- `perform` moves the controls of the PERFORM view of ARRANGE. A move can be recorded as an automation lane.
- `play` works the play studios, such as the orbits, the garden and the duet. Most of these change only their studio, until a command such as `play.gardenCapture` writes the music into the song.
- `jam` connects several players.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`follow.adopt`](#follow-adopt) | Makes a track follow the chords of the song, and rewrites its notes so that it sounds the same as before where it can. |
| [`follow.all`](#follow-all) | Makes every melodic track follow the chords of the song. |
| [`follow.none`](#follow-none) | Makes every track play its notes as they are written, whatever the chords of the song are. |
| [`groove.save`](#groove-save) | Saves the current pattern of the selected track as a groove in the presets. |
| [`jam.accept`](#jam-accept) | Uses a code from another player to connect the two computers. |
| [`jam.join`](#jam-join) | Opens a jam room, or enters one with the same name. |
| [`jam.leave`](#jam-leave) | Leaves the jam room. |
| [`jam.name`](#jam-name) | Sets the name that the other players see. |
| [`jam.offer`](#jam-offer) | Makes an invite code that connects two computers directly. |
| [`jam.sync`](#jam-sync) | Sends your song to every player in the jam room. |
| [`jam.syncPlay`](#jam-syncplay) | Starts or stops the song for every player in the jam room. |
| [`keys.modwheel`](#keys-modwheel) | Moves the modulation wheel. |
| [`keys.note`](#keys-note) | Plays a note on the selected track, as a key of the computer keyboard does. |
| [`keys.octDown`](#keys-octdown) | Moves the computer keyboard down an octave, to 3 octaves below its usual place at most. |
| [`keys.octUp`](#keys-octup) | Moves the computer keyboard up an octave, to 3 octaves above its usual place at most. |
| [`keys.play`](#keys-play) | Plays a note on the selected track with the velocity you give, as the keyboard on the screen does. |
| [`perform.clearLane`](#perform-clearlane) | Removes the automation lane of one control from the current pattern of a track. |
| [`perform.clearTrack`](#perform-cleartrack) | Removes from the current pattern of a track every lane that a PERFORM control can record. |
| [`perform.expand`](#perform-expand) | Opens the row of a track in the PERFORM view, to show all of its controls. |
| [`perform.gesture`](#perform-gesture) | Moves a control of a track, as a drag in the PERFORM view does. |
| [`perform.hold`](#perform-hold) | Chooses what happens when you let go of a control in the PERFORM view. |
| [`perform.master`](#perform-master) | Moves the level of the whole song, or the return of a send effect, as a drag in the PERFORM view does. |
| [`perform.play`](#perform-play) | Chooses how a move in the PERFORM view plays after you let go. |
| [`perform.record`](#perform-record) | Turns the recording of moves in the PERFORM view on or off. |
| [`perform.set`](#perform-set) | Chooses which controls each row of the PERFORM view shows. |
| [`perform.slide`](#perform-slide) | Moves along the controls when each row of the PERFORM view shows all of them, 5 at a time. |
| [`perform.smooth`](#perform-smooth) | Sets how long a control takes to reach a new value in the PERFORM view. |
| [`perform.stop`](#perform-stop) | Stops every move that is still playing in the PERFORM view. |
| [`play.duetAnswer`](#play-duetanswer) | Plays an answer to your phrase in the duet studio, in the style that is chosen. |
| [`play.duetClear`](#play-duetclear) | Empties your phrase and the answer in the duet studio. |
| [`play.duetKeep`](#play-duetkeep) | Writes your phrase and its answer into the current pattern of the selected track, in place of its notes. |
| [`play.duetNote`](#play-duetnote) | Plays a note of the scale and adds it to your phrase in the duet studio. |
| [`play.duetStyle`](#play-duetstyle) | Chooses how the duet studio answers your phrase. |
| [`play.gardenCapture`](#play-gardencapture) | Writes the melody of the garden studio into the current pattern of the selected track, in place of its notes. |
| [`play.gardenClear`](#play-gardenclear) | Replaces the plants of the garden studio with a new set. |
| [`play.gardenTool`](#play-gardentool) | Chooses what a click puts in the garden studio. |
| [`play.gardenWeather`](#play-gardenweather) | Sets the key, the scale and the tempo of the song together, as a weather of the garden studio. |
| [`play.pocketMode`](#play-pocketmode) | Chooses the surface of the pocket studio. |
| [`play.pocketOct`](#play-pocketoct) | Moves the notes of the pocket studio by an octave, up to 2 octaves from their usual place. |
| [`play.pocketVoice`](#play-pocketvoice) | Gives the selected track one of the instruments of the pocket studio. |
| [`play.run`](#play-run) | Starts or stops a studio that makes its own notes, the orbits or the garden. |
| [`play.solarChord`](#play-solarchord) | Goes to another chord of the song in the orbits studio, and plays it. |
| [`play.solarCommit`](#play-solarcommit) | Writes the orbits into the song: each track that is not muted gets a rhythm of evenly spread hits, on the notes of the chord. |
| [`play.solarOrbit`](#play-solarorbit) | Moves the orbit of a track in the orbits studio. |
| [`play.stageCue`](#play-stagecue) | Changes the whole band at once in the bandstand studio. |
| [`play.stageEnergy`](#play-stageenergy) | Takes a player of the bandstand studio to the next of four states: silent, sparse, steady and solo. |
| [`play.stagePos`](#play-stagepos) | Places a player on the stage of the bandstand studio. |
| [`play.storyCaption`](#play-storycaption) | Writes the line of text on a panel of the storyboard studio. |
| [`play.storyKeep`](#play-storykeep) | Writes the four panels of the storyboard studio into the song: four chords, four scenes with the names of the panels, and four sections. |
| [`play.storyMood`](#play-storymood) | Changes the chord of a panel in the storyboard studio, and plays it. |
| [`play.storySelect`](#play-storyselect) | Chooses a panel of the storyboard studio and plays its chord. |
| [`play.subwayClear`](#play-subwayclear) | Removes every stop from the route in the subway studio. |
| [`play.subwayCommit`](#play-subwaycommit) | Writes the route of the subway studio into the song: each stop becomes one chord of 4 beats. |
| [`play.subwayLine`](#play-subwayline) | Fills the route of the subway studio with a known chord sequence, and plays its first chord. |
| [`play.subwayStop`](#play-subwaystop) | Plays the chord of a station and adds it to the end of the route. |
| [`transport.fill`](#transport-fill) | Turns the fill on or off. |
| [`transport.loop`](#transport-loop) | Plays the current scene again and again. |
| [`transport.metro`](#transport-metro) | Turns the metronome on or off. |
| [`transport.play`](#transport-play) | Plays the song from the chosen section, or stops it if it is playing. |
| [`transport.rec`](#transport-rec) | Turns recording on or off. |
| [`transport.stop`](#transport-stop) | Stops the music and ends every note. |
| [`transport.toggle`](#transport-toggle) | Stops the music if it plays. |

## follow.adopt

```text
follow.adopt [t=WHOLE]
```

Makes a track follow the chords of the song, and rewrites its notes so that it sounds the same as before where it can.

Table: Arguments of follow.adopt

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | No |  |  | The track, counted from 0. Without it, every melodic track that does not follow. |

Needs: a track that does not follow the chords.

```spl alone
follow.none
follow.adopt t=2
```

```result
song.tracks[2].follow: was "OFF", now "DEGREE"
```

See also: [`follow.all`](cmd-transport.md#follow-all), [`track.follow`](cmd-track.md#track-follow), [Chords and voices](../chords.md).

## follow.all

```text
follow.all
```

Makes every melodic track follow the chords of the song. The notes are rewritten so that the tracks sound the same as before where they can.

Errors: `EVERY PITCHED TRACK FOLLOWS ALREADY` when there is nothing to change.

```spl alone
follow.none
follow.all
```

```result
song.tracks[1].follow: was "OFF", now "DEGREE"
song.tracks[2].follow: was "OFF", now "DEGREE"
song.tracks[3].follow: was "OFF", now "DEGREE"
song.tracks[5].follow: was "OFF", now "DEGREE"
and 2 more changes
```

See also: [`follow.none`](cmd-transport.md#follow-none), [`follow.adopt`](cmd-transport.md#follow-adopt), [`track.follow`](cmd-track.md#track-follow).

## follow.none

```text
follow.none
```

Makes every track play its notes as they are written, whatever the chords of the song are.

Errors: `NO TRACK FOLLOWS THE CHORDS` when there is nothing to change.

```spl alone
follow.none
say song.tracks[2].follow
```

```result
OFF
```

See also: [`follow.all`](cmd-transport.md#follow-all), [`track.follow`](cmd-track.md#track-follow).

## groove.save

```text
groove.save value=TEXT
```

Saves the current pattern of the selected track as a groove in the presets.

Table: Arguments of groove.save

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The name of the groove. A groove of yours with the same name is replaced. |

Changes: the presets of this browser, not the song.

```spl alone
track.select t=0
note.add notes=[{s: 0, n: 36}, {s: 4, n: 38}, {s: 8, n: 36}, {s: 12, n: 38}]
groove.save value="PLAIN BEAT"
```

The song does not change.

See also: [`library.keep`](cmd-view.md#library-keep), [`preset.load`](cmd-sound.md#preset-load).

## jam.accept

```text
jam.accept [code=TEXT]
```

Uses a code from another player to connect the two computers. For an invite it makes the answer to send back, and for an answer it completes the connection.

Table: Arguments of jam.accept

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `code` | string | No |  |  | The code. Without it, a window asks for it. |

```spl alone
jam.accept
```

The song does not change.

See also: [`jam.offer`](cmd-transport.md#jam-offer), [`jam.join`](cmd-transport.md#jam-join).

## jam.join

```text
jam.join [room=TEXT] [mode=TEXT] [url=TEXT]
```

Opens a jam room, or enters one with the same name. Notes and changes then pass between the players in it.

Table: Arguments of jam.join

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `room` | string | No |  |  | The name of the room, up to 20 characters. Without it, the last one, or `"STELLATE-1"`. |
| `mode` | string | No | local, relay, p2p |  | `"local"` connects windows of the same browser. `"relay"` connects through a server, and `"p2p"` waits for a code. Without it, `"local"`. |
| `url` | string | No |  |  | The address of the server for `"relay"`. |

```spl alone
jam.join room="KITCHEN" mode="local"
```

The song does not change.

See also: [`jam.leave`](cmd-transport.md#jam-leave), [`jam.sync`](cmd-transport.md#jam-sync), [`jam.offer`](cmd-transport.md#jam-offer).

## jam.leave

```text
jam.leave
```

Leaves the jam room. The song stays as it is.

Errors: `NOT CONNECTED TO A JAM ROOM` when there is no room.

```spl alone
jam.join room="KITCHEN"
jam.leave
```

The song does not change.

See also: [`jam.join`](cmd-transport.md#jam-join).

## jam.name

```text
jam.name [value=TEXT]
```

Sets the name that the other players see.

Table: Arguments of jam.name

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | The name, up to 14 characters. Without it, a window asks for it. |

```spl alone
jam.name value="BASS PLAYER"
```

The song does not change.

See also: [`jam.join`](cmd-transport.md#jam-join).

## jam.offer

```text
jam.offer
```

Makes an invite code that connects two computers directly. Send it to the other player, who gives it to `jam.accept`.

```spl alone
jam.offer
```

The song does not change.

See also: [`jam.accept`](cmd-transport.md#jam-accept), [`jam.join`](cmd-transport.md#jam-join).

## jam.sync

```text
jam.sync
```

Sends your song to every player in the jam room.

Errors: `JOIN A JAM ROOM FIRST` when there is no room.

```spl alone
jam.join room="KITCHEN"
jam.sync
```

The song does not change.

See also: [`jam.syncPlay`](cmd-transport.md#jam-syncplay), [`jam.join`](cmd-transport.md#jam-join).

## jam.syncPlay

```text
jam.syncPlay
```

Starts or stops the song for every player in the jam room.

Errors: `JOIN A JAM ROOM FIRST` when there is no room.

```spl alone
jam.join room="KITCHEN"
jam.syncPlay
jam.syncPlay
```

The song does not change.

See also: [`jam.sync`](cmd-transport.md#jam-sync), [`transport.toggle`](cmd-transport.md#transport-toggle).

## keys.modwheel

```text
keys.modwheel value=NUMBER
```

Moves the modulation wheel. It changes a sound that has the wheel as a source on the MOD page.

Table: Arguments of keys.modwheel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes | 0 to 1 |  | The place of the wheel, from 0 to 1. Parts such as 0.5 work. |

```spl alone
keys.modwheel value=0.5
keys.modwheel value=0
```

The song does not change.

See also: [`go.mod`](cmd-view.md#go-mod), [Modulation](../modulation.md).

## keys.note

```text
keys.note [key=TEXT] n=WHOLE [on=TRUE] [tap=TRUE]
```

Plays a note on the selected track, as a key of the computer keyboard does.

Table: Arguments of keys.note

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | No |  |  | The key that was pressed, which the keyboard on the screen shows as down. |
| `n` | whole number | Yes |  |  | The note as a MIDI number: 60 is middle C. |
| `on` | true or false | No |  |  | `true` starts the note and `false` ends it. |
| `tap` | true or false | No |  |  | `true` starts and ends the note at once. |

```spl alone
track.select t=2
keys.note n=60 tap=true
```

The song does not change.

See also: [`keys.play`](cmd-transport.md#keys-play), [`keys.octUp`](cmd-transport.md#keys-octup), [`note.add`](cmd-pattern.md#note-add).

## keys.octDown

```text
keys.octDown
```

Moves the computer keyboard down an octave, to 3 octaves below its usual place at most.

```spl alone
keys.octDown
keys.note n=48 tap=true
keys.octUp
```

The song does not change.

See also: [`keys.octUp`](cmd-transport.md#keys-octup), [`keys.note`](cmd-transport.md#keys-note).

## keys.octUp

```text
keys.octUp
```

Moves the computer keyboard up an octave, to 3 octaves above its usual place at most.

```spl alone
keys.octUp
keys.note n=72 tap=true
keys.octDown
```

The song does not change.

See also: [`keys.octDown`](cmd-transport.md#keys-octdown), [`keys.note`](cmd-transport.md#keys-note).

## keys.play

```text
keys.play n=WHOLE [on=TRUE] [tap=TRUE] [vel=WHOLE] [own=TRUE]
```

Plays a note on the selected track with the velocity you give, as the keyboard on the screen does.

Table: Arguments of keys.play

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  | The note as a MIDI number: 60 is middle C. |
| `on` | true or false | No |  |  | `true` starts the note and `false` ends it. |
| `tap` | true or false | No |  |  | `true` starts and ends the note at once. |
| `vel` | whole number | No | 1 to 127 |  | The velocity. Without it, 100. |
| `own` | true or false | No |  |  | `true` plays the selected track alone and passes over the key zones of the MIDI page. |

```spl alone
track.select t=2
keys.play n=64 vel=70 tap=true
```

The song does not change.

See also: [`keys.note`](cmd-transport.md#keys-note), [`go.zones`](cmd-view.md#go-zones).

## perform.clearLane

```text
perform.clearLane k=TEXT t=WHOLE
```

Removes the automation lane of one control from the current pattern of a track.

Table: Arguments of perform.clearLane

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | string | Yes |  |  | The control, such as `"CUTOFF"`. The names are those of `perform.gesture`. |
| `t` | whole number | Yes |  |  | The track, counted from 0. |

Errors: `NO LANE MOVES THIS CONTROL IN THIS PATTERN` when there is no such lane.

```spl alone
perform.gesture t=1 k="CUTOFF" value=40 final=true record=1
perform.clearLane t=1 k="CUTOFF"
```

```result
song.tracks[1].patterns[0].lanes length: was 1, now 0
```

See also: [`perform.clearTrack`](cmd-transport.md#perform-cleartrack), [`perform.gesture`](cmd-transport.md#perform-gesture), [Automation](../automation.md).

## perform.clearTrack

```text
perform.clearTrack t=WHOLE
```

Removes from the current pattern of a track every lane that a PERFORM control can record.

Table: Arguments of perform.clearTrack

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  | The track, counted from 0. |

Errors: `THE TRACK HAS NO RECORDED LANES IN THIS PATTERN` when there are none.

```spl alone
perform.gesture t=1 k="CUTOFF" value=40 final=true record=1
perform.gesture t=1 k="PAN" value=-30 final=true record=1
perform.clearTrack t=1
```

```result
song.tracks[1].patterns[0].lanes length: was 2, now 0
```

See also: [`perform.clearLane`](cmd-transport.md#perform-clearlane), [Automation](../automation.md).

## perform.expand

```text
perform.expand t=WHOLE
```

Opens the row of a track in the PERFORM view, to show all of its controls. A second call closes it.

Table: Arguments of perform.expand

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  | The track, counted from 0. |

```spl alone
go.arrange
perform.expand t=2
```

The song does not change.

See also: [`perform.set`](cmd-transport.md#perform-set), [`perform.gesture`](cmd-transport.md#perform-gesture).

## perform.gesture

```text
perform.gesture final=TRUE k=TEXT [play=WHOLE] [record=WHOLE] [smooth=TEXT] t=WHOLE value=WHOLE
```

Moves a control of a track, as a drag in the PERFORM view does. The control glides to the value in the time that `smooth` gives.

Table: Arguments of perform.gesture

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `final` | true or false | Yes |  |  | `true` ends the move, as letting go does. `false` is a point on the way. |
| `k` | string | Yes |  |  | The control: `"LEVEL"`, `"PAN"`, `"CUTOFF"`, `"RES"`, `"DRIVE"`, `"ENV"`, `"DECAY"`, `"AGE"`, `"SENDA"`, `"SENDB"` or `"SENDC"`. For the equalizer, `"EQLO"`, `"EQMID"`, `"EQMIDF"` or `"EQHI"`. |
| `play` | whole number | No | 0 to 2 |  | How the move plays: 0 once, 1 again and again, 2 forward and then back. Without it, the choice of `perform.play`. |
| `record` | whole number | No | 0 or 1 |  | 1 writes the move into the current pattern as an automation lane, and 0 does not. Without it, the choice of `perform.record`. |
| `smooth` | string | No | JUMP, STEP, 1/4, 1/2, 1 BAR, 2 BARS, 4 BARS, 8 BARS |  | The time of the glide. Without it, the choice of `perform.smooth`. |
| `t` | whole number | Yes |  |  | The track, counted from 0. |
| `value` | whole number | Yes |  |  | The new value, in the range of that control. `"PAN"` and `"ENV"` go from -100 to 100, `"CUTOFF"` and the equalizer from 0 to 127, and the rest from 0 to 100. |

Changes: the setting of the track, or a lane of its pattern when it records.

```spl alone
perform.gesture t=1 k="CUTOFF" value=40 final=true smooth="JUMP"
```

```result
song.tracks[1].patch.cut: was 110, now 40
```

See also: [`perform.record`](cmd-transport.md#perform-record), [`perform.smooth`](cmd-transport.md#perform-smooth), [`perform.stop`](cmd-transport.md#perform-stop), [Automation](../automation.md).

## perform.hold

```text
perform.hold v=WHOLE
```

Chooses what happens when you let go of a control in the PERFORM view.

Table: Arguments of perform.hold

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes | 0 or 1 |  | 1 returns the control to where it was, and 0 leaves it where you let go. |

```spl alone
perform.hold v=1
perform.hold v=0
```

The song does not change.

See also: [`perform.gesture`](cmd-transport.md#perform-gesture), [`perform.play`](cmd-transport.md#perform-play).

## perform.master

```text
perform.master final=TRUE k=TEXT value=WHOLE
```

Moves the level of the whole song, or the return of a send effect, as a drag in the PERFORM view does. The move is not recorded.

Table: Arguments of perform.master

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `final` | true or false | Yes |  |  | `true` ends the move, as letting go does. `false` is a point on the way. |
| `k` | string | Yes | MASTER, RETURNA, RETURNB, RETURNC |  | The control: `"MASTER"`, or `"RETURNA"`, `"RETURNB"` or `"RETURNC"` for the send effects. |
| `value` | whole number | Yes | 0 to 100 |  | The new level. |

```spl alone
perform.smooth v=0
perform.master k="MASTER" value=60 final=true
say song.master
```

```result
85
```

See also: [`song.master`](cmd-song.md#song-master), [`perform.gesture`](cmd-transport.md#perform-gesture), [Mixing](../mixing.md).

## perform.play

```text
perform.play v=WHOLE
```

Chooses how a move in the PERFORM view plays after you let go.

Table: Arguments of perform.play

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes | 0 to 2 |  | 0 plays it once and holds the end, 1 repeats it, and 2 plays it forward and then back. |

```spl alone
perform.play v=2
perform.play v=0
```

The song does not change.

See also: [`perform.smooth`](cmd-transport.md#perform-smooth), [`perform.gesture`](cmd-transport.md#perform-gesture), [`perform.stop`](cmd-transport.md#perform-stop).

## perform.record

```text
perform.record
```

Turns the recording of moves in the PERFORM view on or off. A recorded move becomes an automation lane in the current pattern.

```spl alone
perform.record
perform.gesture t=1 k="RES" value=60 final=true
perform.record
say song.tracks[1].patterns[0].lanes[0].dst
```

```result
RESONANCE
```

See also: [`perform.gesture`](cmd-transport.md#perform-gesture), [`perform.clearLane`](cmd-transport.md#perform-clearlane), [`transport.rec`](cmd-transport.md#transport-rec).

## perform.set

```text
perform.set v=WHOLE
```

Chooses which controls each row of the PERFORM view shows.

Table: Arguments of perform.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes | 0 to 3 |  | 0 is the tone: cutoff, resonance, drive, envelope and decay. 1 is the level, the place and the sends, 2 the equalizer, and 3 all of them. |

```spl alone
perform.set v=1
```

The song does not change.

See also: [`perform.slide`](cmd-transport.md#perform-slide), [`perform.expand`](cmd-transport.md#perform-expand).

## perform.slide

```text
perform.slide by=WHOLE
```

Moves along the controls when each row of the PERFORM view shows all of them, 5 at a time.

Table: Arguments of perform.slide

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  | The number of controls to move. A negative number goes to the left. |

Errors: `ONLY ALL HAS MORE CONTROLS THAN A ROW SHOWS` when another set is chosen.

```spl alone
perform.set v=3
perform.slide by=5
```

The song does not change.

See also: [`perform.set`](cmd-transport.md#perform-set).

## perform.smooth

```text
perform.smooth v=WHOLE
```

Sets how long a control takes to reach a new value in the PERFORM view. The song keeps the choice.

Table: Arguments of perform.smooth

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes | 0 to 7 |  | 0 jumps at once, 1 waits for the next step, and 2 glides over a beat. 3 is half a bar, and 4 to 7 are 1, 2, 4 and 8 bars. |

```spl alone
perform.smooth v=4
```

```result
song.perform.smooth: was "STEP", now "1 BAR"
```

See also: [`perform.play`](cmd-transport.md#perform-play), [`perform.gesture`](cmd-transport.md#perform-gesture).

## perform.stop

```text
perform.stop
```

Stops every move that is still playing in the PERFORM view. Automation lanes go on.

```spl alone
perform.stop
```

The song does not change.

See also: [`perform.gesture`](cmd-transport.md#perform-gesture), [`perform.clearTrack`](cmd-transport.md#perform-cleartrack).

## play.duetAnswer

```text
play.duetAnswer
```

Plays an answer to your phrase in the duet studio, in the style that is chosen.

```spl alone
track.select t=2
play.duetNote deg=0
play.duetNote deg=2
play.duetAnswer
```

The song does not change.

See also: [`play.duetStyle`](cmd-transport.md#play-duetstyle), [`play.duetKeep`](cmd-transport.md#play-duetkeep), [Two tunes at once](../counterpoint.md).

## play.duetClear

```text
play.duetClear
```

Empties your phrase and the answer in the duet studio.

```spl alone
play.duetClear
play.duetNote deg=4
```

The song does not change.

See also: [`play.duetNote`](cmd-transport.md#play-duetnote).

## play.duetKeep

```text
play.duetKeep
```

Writes your phrase and its answer into the current pattern of the selected track, in place of its notes. The phrase starts at step 0 and the answer at step 8.

Needs: a track that is not an audio track.

```spl alone
track.select t=2
play.duetClear
play.duetNote deg=0
play.duetNote deg=2
play.duetNote deg=4
play.duetKeep
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 6
```

See also: [`play.duetNote`](cmd-transport.md#play-duetnote), [`play.duetAnswer`](cmd-transport.md#play-duetanswer).

## play.duetNote

```text
play.duetNote deg=WHOLE
```

Plays a note of the scale and adds it to your phrase in the duet studio. After 6 notes, the next one starts a new phrase.

Table: Arguments of play.duetNote

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deg` | whole number | Yes | 0 to 12 |  | The note, counted in steps of the scale from the key: 0 is the key and 7 the octave in a scale of seven notes. |

```spl alone
track.select t=2
play.duetClear
play.duetNote deg=0
play.duetNote deg=4
```

The song does not change.

See also: [`play.duetAnswer`](cmd-transport.md#play-duetanswer), [`play.duetKeep`](cmd-transport.md#play-duetkeep), [`play.duetClear`](cmd-transport.md#play-duetclear).

## play.duetStyle

```text
play.duetStyle style=TEXT
```

Chooses how the duet studio answers your phrase.

Table: Arguments of play.duetStyle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `style` | string | Yes | ECHO, ANSWER, HARMONY, JAZZ |  | `"ECHO"` stays near your notes, `"ANSWER"` turns them upside down, `"HARMONY"` plays a third above, and `"JAZZ"` plays them backward with changes. |

```spl alone
play.duetStyle style="HARMONY"
play.duetAnswer
```

The song does not change.

See also: [`play.duetAnswer`](cmd-transport.md#play-duetanswer).

## play.gardenCapture

```text
play.gardenCapture
```

Writes the melody of the garden studio into the current pattern of the selected track, in place of its notes. A plant further right plays later, and a higher one plays a higher note.

Needs: a track that is not an audio track.

```spl alone
track.select t=2
play.gardenCapture
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 5
```

See also: [`play.gardenTool`](cmd-transport.md#play-gardentool), [`play.gardenClear`](cmd-transport.md#play-gardenclear).

## play.gardenClear

```text
play.gardenClear
```

Replaces the plants of the garden studio with a new set.

```spl alone
play.gardenClear
```

The song does not change.

See also: [`play.gardenTool`](cmd-transport.md#play-gardentool), [`play.gardenCapture`](cmd-transport.md#play-gardencapture).

## play.gardenTool

```text
play.gardenTool tool=TEXT
```

Chooses what a click puts in the garden studio.

Table: Arguments of play.gardenTool

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `tool` | string | Yes | STONE, REED, FIREFLY, ERASE |  | `"STONE"` plays a short, loud note and `"REED"` a long, soft one an octave lower. `"FIREFLY"` moves about and sounds the plants, and `"ERASE"` removes one. |

```spl alone
play.gardenTool tool="REED"
```

The song does not change.

See also: [`play.gardenCapture`](cmd-transport.md#play-gardencapture), [`play.gardenWeather`](cmd-transport.md#play-gardenweather).

## play.gardenWeather

```text
play.gardenWeather preset=TEXT
```

Sets the key, the scale and the tempo of the song together, as a weather of the garden studio.

Table: Arguments of play.gardenWeather

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `preset` | string | Yes | DAWN, RAIN, DUSK, BLOOM |  | `"DAWN"` is C major at 104 beats per minute, `"RAIN"` D Dorian at 88, `"DUSK"` A minor at 96, and `"BLOOM"` F Lydian at 116. |

Changes: `song.key`, `song.scale` and `song.bpm`.

```spl alone
play.gardenWeather preset="RAIN"
```

```result
song.bpm: was 120, now 88
song.key: was 0, now 2
song.scale: was "MINOR", now "DORIAN"
```

See also: [`song.key`](cmd-song.md#song-key), [`song.bpm`](cmd-song.md#song-bpm), [`play.gardenCapture`](cmd-transport.md#play-gardencapture).

## play.pocketMode

```text
play.pocketMode mode=TEXT
```

Chooses the surface of the pocket studio.

Table: Arguments of play.pocketMode

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mode` | string | Yes | HARP, RIBBON, PADS |  | `"HARP"` has strings, `"RIBBON"` a strip to slide along, and `"PADS"` squares to press. |

```spl alone
play.pocketMode mode="PADS"
```

The song does not change.

See also: [`play.pocketVoice`](cmd-transport.md#play-pocketvoice), [`play.pocketOct`](cmd-transport.md#play-pocketoct).

## play.pocketOct

```text
play.pocketOct d=WHOLE
```

Moves the notes of the pocket studio by an octave, up to 2 octaves from their usual place.

Table: Arguments of play.pocketOct

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes | -1 or 1 |  | 1 goes up an octave and -1 goes down. |

```spl alone
play.pocketOct d=1
play.pocketOct d=-1
```

The song does not change.

See also: [`play.pocketMode`](cmd-transport.md#play-pocketmode).

## play.pocketVoice

```text
play.pocketVoice preset=TEXT
```

Gives the selected track one of the instruments of the pocket studio. A drum track becomes a melodic one.

Table: Arguments of play.pocketVoice

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `preset` | string | Yes | PIANO, MARIMBA, GUITAR, STRINGS, BRASS, FLUTE |  | The instrument. |

Needs: a track that is not an audio track.

This command has no example here. It loads its instruments with `sound.builtGm`, which the program refuses at present, so the sound of the track stays as it was.

See also: [`play.pocketMode`](cmd-transport.md#play-pocketmode), [`sound.gm`](cmd-sound.md#sound-gm).

## play.run

```text
play.run [on=WHOLE]
```

Starts or stops a studio that makes its own notes, the orbits or the garden. The song stops, because the studio plays in its place.

Table: Arguments of play.run

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | whole number | No | 0 or 1 |  | 1 starts it and 0 stops it. Without it, the command changes from one to the other. |

```spl alone
go.studios
play.run on=1
play.run on=0
```

The song does not change.

See also: [`transport.toggle`](cmd-transport.md#transport-toggle), [`play.solarCommit`](cmd-transport.md#play-solarcommit), [`play.gardenCapture`](cmd-transport.md#play-gardencapture).

## play.solarChord

```text
play.solarChord [dir=WHOLE]
```

Goes to another chord of the song in the orbits studio, and plays it.

Table: Arguments of play.solarChord

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `dir` | whole number | No | -1 or 1 |  | 1 is the next chord and -1 the one before. Without it, the next. |

```spl alone
play.solarChord dir=1
```

The song does not change.

See also: [`play.solarCommit`](cmd-transport.md#play-solarcommit), [Chords and voices](../chords.md).

## play.solarCommit

```text
play.solarCommit
```

Writes the orbits into the song: each track that is not muted gets a rhythm of evenly spread hits, on the notes of the chord.

Changes: the notes in the current pattern of each track that has an orbit, in place of the old ones.

```spl alone
play.solarOrbit t=1 radius=0.8 steps=5
play.solarCommit
```

```result
song.tracks[0].patterns[0].notes length: was 0, now 4
song.tracks[1].patterns[0].notes length: was 0, now 5
song.tracks[2].patterns[0].notes length: was 0, now 3
song.tracks[3].patterns[0].notes length: was 0, now 7
and 2 more changes
```

See also: [`play.solarOrbit`](cmd-transport.md#play-solarorbit), [`play.solarChord`](cmd-transport.md#play-solarchord), [Rhythm from numbers](../rhythm.md).

## play.solarOrbit

```text
play.solarOrbit t=WHOLE [radius=NUMBER] [steps=WHOLE]
```

Moves the orbit of a track in the orbits studio. A wide orbit is lower and has more of send effect A.

Table: Arguments of play.solarOrbit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  | The track, counted from 0. |
| `radius` | number | No | 0.22 to 0.94 |  | The size of the orbit. Under 0.4 the notes go up an octave, and over 0.72 they go down one. Without it, the size stays. |
| `steps` | whole number | No | 1 to 12 |  | The number of notes in one turn. Without it, the size decides: a small orbit has more. |

Changes: the send of the track to effect A. The notes change with `play.solarCommit`.

```spl alone
play.solarOrbit t=2 radius=0.8 steps=5
```

```result
song.tracks[2].sends[0]: was 0, now 54
```

See also: [`play.solarCommit`](cmd-transport.md#play-solarcommit), [`track.send`](cmd-track.md#track-send).

## play.stageCue

```text
play.stageCue cue=TEXT
```

Changes the whole band at once in the bandstand studio.

Table: Arguments of play.stageCue

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `cue` | string | Yes | POCKET, BREAK, SWELL, SOLO, FILL |  | `"POCKET"` plays every track at an even level. `"BREAK"` leaves only the drums and the first track. `"SWELL"` makes everyone louder, with more of send effect A, and `"SOLO"` brings the selected track forward. `"FILL"` turns the fill steps on or off. |

Changes: the mute, the level and the first send of the tracks.

```spl alone
track.select t=5
play.stageCue cue="SOLO"
```

```result
song.tracks[0].level: was 80, now 48
song.tracks[1].level: was 80, now 48
song.tracks[2].level: was 80, now 48
song.tracks[3].level: was 80, now 48
and 4 more changes
```

See also: [`play.stageEnergy`](cmd-transport.md#play-stageenergy), [`track.mute`](cmd-track.md#track-mute), [`transport.fill`](cmd-transport.md#transport-fill).

## play.stageEnergy

```text
play.stageEnergy t=WHOLE
```

Takes a player of the bandstand studio to the next of four states: silent, sparse, steady and solo. After solo comes silent again.

Table: Arguments of play.stageEnergy

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  | The track, counted from 0. |

Changes: the mute and the level of the track.

```spl alone
play.stageEnergy t=2
say song.tracks[2].level
```

```result
82
```

See also: [`play.stageCue`](cmd-transport.md#play-stagecue), [`track.level`](cmd-track.md#track-level).

## play.stagePos

```text
play.stagePos t=WHOLE x=NUMBER y=NUMBER
```

Places a player on the stage of the bandstand studio. A player at the back is softer and has more of send effect A.

Table: Arguments of play.stagePos

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  | The track, counted from 0. |
| `x` | number | Yes | -1 to 1 |  | The place from left to right: -1 is the left, 0 the middle and 1 the right. |
| `y` | number | Yes | 0.04 to 0.96 |  | The distance: 0.04 is the front of the stage and 0.96 the back. |

Changes: the pan, the level and the first send of the track.

```spl alone
play.stagePos t=2 x=-0.5 y=0.3
```

```result
song.tracks[2].level: was 80, now 70
song.tracks[2].pan: was 0, now -50
song.tracks[2].sends[0]: was 0, now 23
```

See also: [`track.pan`](cmd-track.md#track-pan), [`go.place`](cmd-view.md#go-place), [`play.stageCue`](cmd-transport.md#play-stagecue).

## play.storyCaption

```text
play.storyCaption k=WHOLE [text=TEXT]
```

Writes the line of text on a panel of the storyboard studio.

Table: Arguments of play.storyCaption

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes | 0 to 3 |  | The panel, counted from 0. |
| `text` | string | No |  |  | The text, up to 64 characters. Without it, a window asks for it. |

```spl alone
play.storyCaption k=0 text="The street before anyone is awake"
```

The song does not change.

See also: [`play.storyMood`](cmd-transport.md#play-storymood), [`play.storyKeep`](cmd-transport.md#play-storykeep).

## play.storyKeep

```text
play.storyKeep
```

Writes the four panels of the storyboard studio into the song: four chords, four scenes with the names of the panels, and four sections.

Changes: the first chord sequence, the scenes and the sections. Scenes and sections that are missing are added.

```spl alone
play.storyMood k=2 mood="TWIST"
play.storyKeep
```

```result
song.sections length: was 1, now 4
song.scenes length: was 1, now 4
```

See also: [`play.storyMood`](cmd-transport.md#play-storymood), [`go.arrange`](cmd-view.md#go-arrange), [The timeline](../timeline.md).

## play.storyMood

```text
play.storyMood k=WHOLE mood=TEXT
```

Changes the chord of a panel in the storyboard studio, and plays it.

Table: Arguments of play.storyMood

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes | 0 to 3 |  | The panel, counted from 0. It has the chord at that place in the first sequence. |
| `mood` | string | Yes | BRIGHTER, DARKER, TWIST |  | `"BRIGHTER"` makes the chord major, or adds a note to a major one. `"DARKER"` makes it minor, and `"TWIST"` replaces it with a chord from outside the usual ones. |

Changes: one chord of the first chord sequence of the song.

```spl alone
play.storyMood k=1 mood="DARKER"
```

```result
song.progs[0].chords[1].q: was "MAJ", now "M7"
```

See also: [`play.storySelect`](cmd-transport.md#play-storyselect), [`play.storyKeep`](cmd-transport.md#play-storykeep), [Chords and voices](../chords.md).

## play.storySelect

```text
play.storySelect k=WHOLE
```

Chooses a panel of the storyboard studio and plays its chord.

Table: Arguments of play.storySelect

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes | 0 to 3 |  | The panel, counted from 0. |

```spl alone
play.storySelect k=2
```

The song does not change.

See also: [`play.storyMood`](cmd-transport.md#play-storymood).

## play.subwayClear

```text
play.subwayClear
```

Removes every stop from the route in the subway studio. The chords of the song stay as they are.

```spl alone
play.subwayClear
```

The song does not change.

See also: [`play.subwayStop`](cmd-transport.md#play-subwaystop), [`play.subwayLine`](cmd-transport.md#play-subwayline).

## play.subwayCommit

```text
play.subwayCommit
```

Writes the route of the subway studio into the song: each stop becomes one chord of 4 beats.

Needs: a route with at least one stop. Changes: the first chord sequence of the song, in place of its chords.

```spl alone
play.subwayLine line="BLUE"
play.subwayCommit
```

```result
song.progs[0].chords[0].deg: was "I", now "II"
song.progs[0].chords[0].q: was "MIN", now "M7"
song.progs[0].chords[0].beats: was 8, now 4
song.progs[0].chords[1].deg: was "VI", now "V"
and 8 more changes
```

See also: [`play.subwayLine`](cmd-transport.md#play-subwayline), [`play.subwayStop`](cmd-transport.md#play-subwaystop), [Chords and voices](../chords.md).

## play.subwayLine

```text
play.subwayLine line=TEXT
```

Fills the route of the subway studio with a known chord sequence, and plays its first chord.

Table: Arguments of play.subwayLine

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `line` | string | Yes | GOLD, BLUE, CORAL, GREEN |  | The line. `"GOLD"` is the chords on steps 1, 5, 6 and 4 of the scale, and `"BLUE"` on 2, 5, 1 and 6. `"CORAL"` is 1, a flat 6, a flat 7 and 1, and `"GREEN"` is 6, 4, 1 and 3. |

```spl alone
play.subwayLine line="GOLD"
```

The song does not change.

See also: [`play.subwayCommit`](cmd-transport.md#play-subwaycommit), [`play.subwayStop`](cmd-transport.md#play-subwaystop).

## play.subwayStop

```text
play.subwayStop i=WHOLE
```

Plays the chord of a station and adds it to the end of the route. A route holds 8 stops, and the ninth removes the first.

Table: Arguments of play.subwayStop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes | 0 to 9 |  | The station, counted from 0. In order, their chords stand on steps 1, 6, 4, 5, 2 and 3 of the scale. Then come a flat 6, a flat 7, a minor 4, and the first chord again with an added ninth. |

```spl alone
play.subwayClear
play.subwayStop i=0
play.subwayStop i=8
play.subwayStop i=3
play.subwayCommit
```

```result
song.progs[0].chords length: was 4, now 3
```

See also: [`play.subwayCommit`](cmd-transport.md#play-subwaycommit), [`play.subwayClear`](cmd-transport.md#play-subwayclear), [`play.subwayLine`](cmd-transport.md#play-subwayline).

## transport.fill

```text
transport.fill on=TRUE
```

Turns the fill on or off. While it is on, notes with the condition FILL play, and notes with NOT FILL are silent.

Table: Arguments of transport.fill

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | true or false | Yes |  |  | `true` starts the fill and `false` ends it. |

```spl alone
transport.fill on=true
transport.fill on=false
```

The song does not change.

See also: [`sel.field`](cmd-select.md#sel-field), [`play.stageCue`](cmd-transport.md#play-stagecue), [Playing live](../live.md).

## transport.loop

```text
transport.loop
```

Plays the current scene again and again. If the song is playing, the scene that sounds now starts to loop at the next bar. A scene that loops already goes on.

```spl alone
transport.loop
transport.stop
```

The song does not change.

See also: [`transport.play`](cmd-transport.md#transport-play), [`scene.launch`](cmd-arrange.md#scene-launch), [`transport.rec`](cmd-transport.md#transport-rec).

## transport.metro

```text
transport.metro
```

Turns the metronome on or off.

```spl alone
transport.metro
transport.metro
```

The song does not change.

See also: [`transport.rec`](cmd-transport.md#transport-rec), [`song.bpm`](cmd-song.md#song-bpm).

## transport.play

```text
transport.play
```

Plays the song from the chosen section, or stops it if it is playing. If a scene loops, the song takes over at the next bar.

```spl alone
transport.play
transport.stop
```

The song does not change.

See also: [`transport.toggle`](cmd-transport.md#transport-toggle), [`transport.loop`](cmd-transport.md#transport-loop), [`section.launch`](cmd-arrange.md#section-launch).

## transport.rec

```text
transport.rec
```

Turns recording on or off. What you play goes into the patterns of the scene that loops. With the music stopped, recording starts at the next **LOOP SCENE**.

```spl alone
transport.rec
transport.rec
```

The song does not change.

See also: [`transport.loop`](cmd-transport.md#transport-loop), [`transport.metro`](cmd-transport.md#transport-metro), [`perform.record`](cmd-transport.md#perform-record).

## transport.stop

```text
transport.stop
```

Stops the music and ends every note. The song stays at the section where it stopped, and a second call returns to the first section.

```spl alone
transport.play
transport.stop
transport.stop
```

The song does not change.

See also: [`transport.play`](cmd-transport.md#transport-play), [`transport.toggle`](cmd-transport.md#transport-toggle).

## transport.toggle

```text
transport.toggle
```

Stops the music if it plays. If not, starts the song or the scene, whichever played last. The space bar does this.

```spl alone
transport.toggle
transport.toggle
```

The song does not change.

See also: [`transport.play`](cmd-transport.md#transport-play), [`transport.loop`](cmd-transport.md#transport-loop), [`transport.stop`](cmd-transport.md#transport-stop).

## Related topics

- [A first song in five minutes](../first-song.md)
- [Playing live](../live.md)
- [Automation](../automation.md)
- [Chords and voices](../chords.md)
