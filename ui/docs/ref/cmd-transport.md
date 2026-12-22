# Transport and performance commands

<!-- reference -->

Transport and performance commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`follow.adopt`](#follow-adopt) | Every pitched track follows the chords. |
| [`follow.all`](#follow-all) | Every pitched track follows the chords, sounding as it does now. |
| [`follow.none`](#follow-none) | No track follows the chords: each plays its notes as written. |
| [`groove.save`](#groove-save) | Keep this pattern as a groove preset. |
| [`jam.accept`](#jam-accept) | Paste a peer P2P invite or answer code to link directly. |
| [`jam.join`](#jam-join) | Start or join a live multiuser OST jam room. |
| [`jam.leave`](#jam-leave) | Disconnect from the current multiuser jam room. |
| [`jam.name`](#jam-name) | Set your musician nickname shown to other players in the jam. |
| [`jam.offer`](#jam-offer) | Create a serverless WebRTC invite code to jam across the internet. |
| [`jam.sync`](#jam-sync) | Send your current song snapshot to everyone in the jam room. |
| [`jam.syncPlay`](#jam-syncplay) | Toggle playback and broadcast Play or Stop to every peer in the room. |
| [`keys.modwheel`](#keys-modwheel) | Mod wheel, a source in the mod matrix. |
| [`keys.note`](#keys-note) | Play notes on the selected track (A, W). |
| [`keys.octDown`](#keys-octdown) | Keyboard down an octave (Z). |
| [`keys.octUp`](#keys-octup) | Keyboard up an octave (X). |
| [`keys.play`](#keys-play) | Play the note. Lower on the key is louder. |
| [`perform.clearLane`](#perform-clearlane) | Clear this lane. |
| [`perform.clearTrack`](#perform-cleartrack) | Clear every recorded lane of DRUMS in this pattern. |
| [`perform.expand`](#perform-expand) | Show every control of DRUMS. |
| [`perform.gesture`](#perform-gesture) | DRUMS level. |
| [`perform.hold`](#perform-hold) | A move stays where you let go. |
| [`perform.master`](#perform-master) | Master. |
| [`perform.play`](#perform-play) | Gestures play. |
| [`perform.record`](#perform-record) | Record moves into the playing pattern as lanes. |
| [`perform.set`](#perform-set) | Cutoff, resonance, drive, envelope, decay. |
| [`perform.slide`](#perform-slide) | Controls to the right. |
| [`perform.smooth`](#perform-smooth) | Smoothing. |
| [`perform.stop`](#perform-stop) | Stop every moving gesture. |
| [`play.duetAnswer`](#play-duetanswer) | Hear Stellate improvise a live musical answer to your Call phrase. |
| [`play.duetClear`](#play-duetclear) | Clear your Call phrase to play a fresh idea. |
| [`play.duetKeep`](#play-duetkeep) | Stamp both your Call and Stellate's Answer into the active track pattern. |
| [`play.duetNote`](#play-duetnote) | Play a scale note into your Call phrase. |
| [`play.duetStyle`](#play-duetstyle) | Pick how Stellate replies: ECHO, ANSWER, HARMONY, or JAZZ. |
| [`play.gardenCapture`](#play-gardencapture) | Stamp the Sound Garden melody into the selected track pattern. |
| [`play.gardenClear`](#play-gardenclear) | Clear the Sound Garden and grow a fresh balanced grove. |
| [`play.gardenTool`](#play-gardentool) | Pick what to place in the Sound Garden: STONE, REED, FIREFLY, or ERASE. |
| [`play.gardenWeather`](#play-gardenweather) | Set the Sound Garden weather, tuning the song key, scale, and tempo. |
| [`play.pocketMode`](#play-pocketmode) | Switch Pocket Instrument between HARP, RIBBON, and PADS. |
| [`play.pocketOct`](#play-pocketoct) | Shift the Pocket Instrument range up or down one octave. |
| [`play.pocketVoice`](#play-pocketvoice) | Load a physically modeled instrument voice onto the active track. |
| [`play.run`](#play-run) | Start or stop this studio playing by itself, without the song. |
| [`play.solarChord`](#play-solarchord) | Walk the Sun to the next chord in your sequence and hear it. |
| [`play.solarCommit`](#play-solarcommit) | Stamp the active planetary orbits as Euclidean patterns in the song. |
| [`play.solarOrbit`](#play-solarorbit) | Move a planet orbit to adjust pitch register, rhythm density, and room depth. |
| [`play.stageCue`](#play-stagecue) | Conduct the whole ensemble with an instant stage cue. |
| [`play.stageEnergy`](#play-stageenergy) | Cycle a player through REST, SPARSE, POCKET, and SOLO energy. |
| [`play.stagePos`](#play-stagepos) | Place a musician on the stage for stereo pan, level, and hall depth. |
| [`play.storyCaption`](#play-storycaption) | Write a lyric or story cue on this Storyboard panel. |
| [`play.storyKeep`](#play-storykeep) | Write all four Storyboard chords and scene names into your song. |
| [`play.storyMood`](#play-storymood) | Change a Storyboard panel chord: BRIGHTER, DARKER, or TWIST. |
| [`play.storySelect`](#play-storyselect) | Select a Storyboard panel and hear its chord. |
| [`play.subwayClear`](#play-subwayclear) | Clear the plotted Subway chord stops to start a fresh route. |
| [`play.subwayCommit`](#play-subwaycommit) | Write the plotted Harmonic Subway stops into your song chord sequence. |
| [`play.subwayLine`](#play-subwayline) | Load a signature transit chord progression line onto the Subway map. |
| [`play.subwayStop`](#play-subwaystop) | Hear this chord station and add it to your Harmonic Subway route. |
| [`transport.fill`](#transport-fill) | Hold to play the fill steps. |
| [`transport.loop`](#transport-loop) | Loop INTRO B from its start. |
| [`transport.metro`](#transport-metro) | Metronome on or off. |
| [`transport.play`](#transport-play) | Play the song from here. |
| [`transport.rec`](#transport-rec) | Record into the looping scene. |
| [`transport.stop`](#transport-stop) | Stop, and release every note. |
| [`transport.toggle`](#transport-toggle) | Play or stop (SPACE). |

## follow.adopt

```text
follow.adopt [t=WHOLE]
```

Every pitched track follows the chords.

Table: Arguments of follow.adopt

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | No |  |  |  |

See also: [`follow.all`](cmd-transport.md#follow-all), [`follow.none`](cmd-transport.md#follow-none).

## follow.all

```text
follow.all
```

Every pitched track follows the chords, sounding as it does now.

See also: [`follow.adopt`](cmd-transport.md#follow-adopt), [`follow.none`](cmd-transport.md#follow-none).

## follow.none

```text
follow.none
```

No track follows the chords: each plays its notes as written.

See also: [`follow.adopt`](cmd-transport.md#follow-adopt), [`follow.all`](cmd-transport.md#follow-all).

## groove.save

```text
groove.save value=TEXT
```

Keep this pattern as a groove preset.

Table: Arguments of groove.save

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  |  |

## jam.accept

```text
jam.accept [code=TEXT]
```

Paste a peer P2P invite or answer code to link directly.

Table: Arguments of jam.accept

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `code` | string | No |  |  |  |

See also: [`jam.join`](cmd-transport.md#jam-join), [`jam.leave`](cmd-transport.md#jam-leave).

## jam.join

```text
jam.join [room=TEXT] [mode=TEXT] [url=TEXT]
```

Start or join a live multiuser OST jam room.

Table: Arguments of jam.join

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `room` | string | No |  |  |  |
| `mode` | string | No |  |  |  |
| `url` | string | No |  |  |  |

See also: [`jam.accept`](cmd-transport.md#jam-accept), [`jam.leave`](cmd-transport.md#jam-leave), [`jam.name`](cmd-transport.md#jam-name).

## jam.leave

```text
jam.leave
```

Disconnect from the current multiuser jam room.

See also: [`jam.accept`](cmd-transport.md#jam-accept), [`jam.join`](cmd-transport.md#jam-join), [`jam.name`](cmd-transport.md#jam-name), [`jam.offer`](cmd-transport.md#jam-offer).

## jam.name

```text
jam.name [value=TEXT]
```

Set your musician nickname shown to other players in the jam.

Table: Arguments of jam.name

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  |  |

See also: [`jam.join`](cmd-transport.md#jam-join), [`jam.leave`](cmd-transport.md#jam-leave), [`jam.offer`](cmd-transport.md#jam-offer), [`jam.sync`](cmd-transport.md#jam-sync).

## jam.offer

```text
jam.offer
```

Create a serverless WebRTC invite code to jam across the internet.

See also: [`jam.leave`](cmd-transport.md#jam-leave), [`jam.name`](cmd-transport.md#jam-name), [`jam.sync`](cmd-transport.md#jam-sync), [`jam.syncPlay`](cmd-transport.md#jam-syncplay).

## jam.sync

```text
jam.sync
```

Send your current song snapshot to everyone in the jam room.

See also: [`jam.name`](cmd-transport.md#jam-name), [`jam.offer`](cmd-transport.md#jam-offer), [`jam.syncPlay`](cmd-transport.md#jam-syncplay).

## jam.syncPlay

```text
jam.syncPlay
```

Toggle playback and broadcast Play or Stop to every peer in the room.

See also: [`jam.offer`](cmd-transport.md#jam-offer), [`jam.sync`](cmd-transport.md#jam-sync).

## keys.modwheel

```text
keys.modwheel value=NUMBER
```

Mod wheel, a source in the mod matrix.

Table: Arguments of keys.modwheel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  |  |

See also: [`keys.note`](cmd-transport.md#keys-note), [`keys.octDown`](cmd-transport.md#keys-octdown).

## keys.note

```text
keys.note [key=TEXT] n=WHOLE [on=TRUE] [tap=TRUE]
```

Play notes on the selected track (A, W).

Table: Arguments of keys.note

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | No |  |  |  |
| `n` | whole number | Yes |  |  |  |
| `on` | true or false | No |  |  |  |
| `tap` | true or false | No |  |  |  |

See also: [`keys.modwheel`](cmd-transport.md#keys-modwheel), [`keys.octDown`](cmd-transport.md#keys-octdown), [`keys.octUp`](cmd-transport.md#keys-octup).

## keys.octDown

```text
keys.octDown
```

Keyboard down an octave (Z).

See also: [`keys.modwheel`](cmd-transport.md#keys-modwheel), [`keys.note`](cmd-transport.md#keys-note), [`keys.octUp`](cmd-transport.md#keys-octup), [`keys.play`](cmd-transport.md#keys-play).

## keys.octUp

```text
keys.octUp
```

Keyboard up an octave (X).

See also: [`keys.note`](cmd-transport.md#keys-note), [`keys.octDown`](cmd-transport.md#keys-octdown), [`keys.play`](cmd-transport.md#keys-play).

## keys.play

```text
keys.play n=WHOLE [on=TRUE] [tap=TRUE] [vel=WHOLE] [own=TRUE]
```

Play the note. Lower on the key is louder.

Table: Arguments of keys.play

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `n` | whole number | Yes |  |  |  |
| `on` | true or false | No |  |  |  |
| `tap` | true or false | No |  |  |  |
| `vel` | whole number | No |  |  |  |
| `own` | true or false | No |  |  |  |

See also: [`keys.octDown`](cmd-transport.md#keys-octdown), [`keys.octUp`](cmd-transport.md#keys-octup).

## perform.clearLane

```text
perform.clearLane k=TEXT t=WHOLE
```

Clear this lane.

Table: Arguments of perform.clearLane

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | string | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |

See also: [`perform.clearTrack`](cmd-transport.md#perform-cleartrack), [`perform.expand`](cmd-transport.md#perform-expand).

## perform.clearTrack

```text
perform.clearTrack t=WHOLE
```

Clear every recorded lane of DRUMS in this pattern.

Table: Arguments of perform.clearTrack

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |

See also: [`perform.clearLane`](cmd-transport.md#perform-clearlane), [`perform.expand`](cmd-transport.md#perform-expand), [`perform.gesture`](cmd-transport.md#perform-gesture).

## perform.expand

```text
perform.expand t=WHOLE
```

Show every control of DRUMS.

Table: Arguments of perform.expand

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |

See also: [`perform.clearLane`](cmd-transport.md#perform-clearlane), [`perform.clearTrack`](cmd-transport.md#perform-cleartrack), [`perform.gesture`](cmd-transport.md#perform-gesture), [`perform.hold`](cmd-transport.md#perform-hold).

## perform.gesture

```text
perform.gesture final=TRUE k=TEXT [play=WHOLE] [record=WHOLE] [smooth=TEXT] t=WHOLE value=WHOLE
```

DRUMS level.

Table: Arguments of perform.gesture

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `final` | true or false | Yes |  |  |  |
| `k` | string | Yes |  |  |  |
| `play` | whole number | No |  |  |  |
| `record` | whole number | No |  |  |  |
| `smooth` | string | No |  |  |  |
| `t` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`perform.clearTrack`](cmd-transport.md#perform-cleartrack), [`perform.expand`](cmd-transport.md#perform-expand), [`perform.hold`](cmd-transport.md#perform-hold), [`perform.master`](cmd-transport.md#perform-master).

## perform.hold

```text
perform.hold v=WHOLE
```

A move stays where you let go.

Table: Arguments of perform.hold

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  |  |

See also: [`perform.expand`](cmd-transport.md#perform-expand), [`perform.gesture`](cmd-transport.md#perform-gesture), [`perform.master`](cmd-transport.md#perform-master), [`perform.play`](cmd-transport.md#perform-play).

## perform.master

```text
perform.master final=TRUE k=TEXT value=WHOLE
```

Master.

Table: Arguments of perform.master

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `final` | true or false | Yes |  |  |  |
| `k` | string | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`perform.gesture`](cmd-transport.md#perform-gesture), [`perform.hold`](cmd-transport.md#perform-hold), [`perform.play`](cmd-transport.md#perform-play), [`perform.record`](cmd-transport.md#perform-record).

## perform.play

```text
perform.play v=WHOLE
```

Gestures play.

Table: Arguments of perform.play

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  |  |

See also: [`perform.hold`](cmd-transport.md#perform-hold), [`perform.master`](cmd-transport.md#perform-master), [`perform.record`](cmd-transport.md#perform-record), [`perform.set`](cmd-transport.md#perform-set).

## perform.record

```text
perform.record
```

Record moves into the playing pattern as lanes.

See also: [`perform.master`](cmd-transport.md#perform-master), [`perform.play`](cmd-transport.md#perform-play), [`perform.set`](cmd-transport.md#perform-set), [`perform.slide`](cmd-transport.md#perform-slide).

## perform.set

```text
perform.set v=WHOLE
```

Cutoff, resonance, drive, envelope, decay.

Table: Arguments of perform.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  |  |

See also: [`perform.play`](cmd-transport.md#perform-play), [`perform.record`](cmd-transport.md#perform-record), [`perform.slide`](cmd-transport.md#perform-slide), [`perform.smooth`](cmd-transport.md#perform-smooth).

## perform.slide

```text
perform.slide by=WHOLE
```

Controls to the right.

Table: Arguments of perform.slide

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  |  |

See also: [`perform.record`](cmd-transport.md#perform-record), [`perform.set`](cmd-transport.md#perform-set), [`perform.smooth`](cmd-transport.md#perform-smooth), [`perform.stop`](cmd-transport.md#perform-stop).

## perform.smooth

```text
perform.smooth v=WHOLE
```

Smoothing.

Table: Arguments of perform.smooth

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  |  |

See also: [`perform.set`](cmd-transport.md#perform-set), [`perform.slide`](cmd-transport.md#perform-slide), [`perform.stop`](cmd-transport.md#perform-stop).

## perform.stop

```text
perform.stop
```

Stop every moving gesture.

See also: [`perform.slide`](cmd-transport.md#perform-slide), [`perform.smooth`](cmd-transport.md#perform-smooth).

## play.duetAnswer

```text
play.duetAnswer
```

Hear Stellate improvise a live musical answer to your Call phrase.

See also: [`play.duetClear`](cmd-transport.md#play-duetclear), [`play.duetKeep`](cmd-transport.md#play-duetkeep).

## play.duetClear

```text
play.duetClear
```

Clear your Call phrase to play a fresh idea.

See also: [`play.duetAnswer`](cmd-transport.md#play-duetanswer), [`play.duetKeep`](cmd-transport.md#play-duetkeep), [`play.duetNote`](cmd-transport.md#play-duetnote).

## play.duetKeep

```text
play.duetKeep
```

Stamp both your Call and Stellate's Answer into the active track pattern.

See also: [`play.duetAnswer`](cmd-transport.md#play-duetanswer), [`play.duetClear`](cmd-transport.md#play-duetclear), [`play.duetNote`](cmd-transport.md#play-duetnote), [`play.duetStyle`](cmd-transport.md#play-duetstyle).

## play.duetNote

```text
play.duetNote deg=WHOLE
```

Play a scale note into your Call phrase.

Table: Arguments of play.duetNote

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deg` | whole number | Yes |  |  |  |

See also: [`play.duetClear`](cmd-transport.md#play-duetclear), [`play.duetKeep`](cmd-transport.md#play-duetkeep), [`play.duetStyle`](cmd-transport.md#play-duetstyle), [`play.gardenCapture`](cmd-transport.md#play-gardencapture).

## play.duetStyle

```text
play.duetStyle style=TEXT
```

Pick how Stellate replies: ECHO, ANSWER, HARMONY, or JAZZ.

Table: Arguments of play.duetStyle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `style` | string | Yes |  |  |  |

See also: [`play.duetKeep`](cmd-transport.md#play-duetkeep), [`play.duetNote`](cmd-transport.md#play-duetnote), [`play.gardenCapture`](cmd-transport.md#play-gardencapture), [`play.gardenClear`](cmd-transport.md#play-gardenclear).

## play.gardenCapture

```text
play.gardenCapture
```

Stamp the Sound Garden melody into the selected track pattern.

See also: [`play.duetNote`](cmd-transport.md#play-duetnote), [`play.duetStyle`](cmd-transport.md#play-duetstyle), [`play.gardenClear`](cmd-transport.md#play-gardenclear), [`play.gardenTool`](cmd-transport.md#play-gardentool).

## play.gardenClear

```text
play.gardenClear
```

Clear the Sound Garden and grow a fresh balanced grove.

See also: [`play.duetStyle`](cmd-transport.md#play-duetstyle), [`play.gardenCapture`](cmd-transport.md#play-gardencapture), [`play.gardenTool`](cmd-transport.md#play-gardentool), [`play.gardenWeather`](cmd-transport.md#play-gardenweather).

## play.gardenTool

```text
play.gardenTool tool=TEXT
```

Pick what to place in the Sound Garden: STONE, REED, FIREFLY, or ERASE.

Table: Arguments of play.gardenTool

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `tool` | string | Yes |  |  |  |

See also: [`play.gardenCapture`](cmd-transport.md#play-gardencapture), [`play.gardenClear`](cmd-transport.md#play-gardenclear), [`play.gardenWeather`](cmd-transport.md#play-gardenweather), [`play.pocketMode`](cmd-transport.md#play-pocketmode).

## play.gardenWeather

```text
play.gardenWeather preset=TEXT
```

Set the Sound Garden weather, tuning the song key, scale, and tempo.

Table: Arguments of play.gardenWeather

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `preset` | string | Yes |  |  |  |

See also: [`play.gardenClear`](cmd-transport.md#play-gardenclear), [`play.gardenTool`](cmd-transport.md#play-gardentool), [`play.pocketMode`](cmd-transport.md#play-pocketmode), [`play.pocketOct`](cmd-transport.md#play-pocketoct).

## play.pocketMode

```text
play.pocketMode mode=TEXT
```

Switch Pocket Instrument between HARP, RIBBON, and PADS.

Table: Arguments of play.pocketMode

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mode` | string | Yes |  |  |  |

See also: [`play.gardenTool`](cmd-transport.md#play-gardentool), [`play.gardenWeather`](cmd-transport.md#play-gardenweather), [`play.pocketOct`](cmd-transport.md#play-pocketoct), [`play.pocketVoice`](cmd-transport.md#play-pocketvoice).

## play.pocketOct

```text
play.pocketOct d=WHOLE
```

Shift the Pocket Instrument range up or down one octave.

Table: Arguments of play.pocketOct

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  |  |

See also: [`play.gardenWeather`](cmd-transport.md#play-gardenweather), [`play.pocketMode`](cmd-transport.md#play-pocketmode), [`play.pocketVoice`](cmd-transport.md#play-pocketvoice), [`play.run`](cmd-transport.md#play-run).

## play.pocketVoice

```text
play.pocketVoice preset=TEXT
```

Load a physically modeled instrument voice onto the active track.

Table: Arguments of play.pocketVoice

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `preset` | string | Yes |  |  |  |

See also: [`play.pocketMode`](cmd-transport.md#play-pocketmode), [`play.pocketOct`](cmd-transport.md#play-pocketoct), [`play.run`](cmd-transport.md#play-run), [`play.solarChord`](cmd-transport.md#play-solarchord).

## play.run

```text
play.run [on=WHOLE]
```

Start or stop this studio playing by itself, without the song.

Table: Arguments of play.run

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | whole number | No |  |  |  |

See also: [`play.pocketOct`](cmd-transport.md#play-pocketoct), [`play.pocketVoice`](cmd-transport.md#play-pocketvoice), [`play.solarChord`](cmd-transport.md#play-solarchord), [`play.solarCommit`](cmd-transport.md#play-solarcommit).

## play.solarChord

```text
play.solarChord [dir=WHOLE]
```

Walk the Sun to the next chord in your sequence and hear it.

Table: Arguments of play.solarChord

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `dir` | whole number | No |  |  |  |

See also: [`play.pocketVoice`](cmd-transport.md#play-pocketvoice), [`play.run`](cmd-transport.md#play-run), [`play.solarCommit`](cmd-transport.md#play-solarcommit), [`play.solarOrbit`](cmd-transport.md#play-solarorbit).

## play.solarCommit

```text
play.solarCommit
```

Stamp the active planetary orbits as Euclidean patterns in the song.

See also: [`play.run`](cmd-transport.md#play-run), [`play.solarChord`](cmd-transport.md#play-solarchord), [`play.solarOrbit`](cmd-transport.md#play-solarorbit), [`play.stageCue`](cmd-transport.md#play-stagecue).

## play.solarOrbit

```text
play.solarOrbit t=WHOLE [radius=NUMBER] [steps=WHOLE]
```

Move a planet orbit to adjust pitch register, rhythm density, and room depth.

Table: Arguments of play.solarOrbit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `radius` | number | No |  |  |  |
| `steps` | whole number | No |  |  |  |

See also: [`play.solarChord`](cmd-transport.md#play-solarchord), [`play.solarCommit`](cmd-transport.md#play-solarcommit), [`play.stageCue`](cmd-transport.md#play-stagecue), [`play.stageEnergy`](cmd-transport.md#play-stageenergy).

## play.stageCue

```text
play.stageCue cue=TEXT
```

Conduct the whole ensemble with an instant stage cue.

Table: Arguments of play.stageCue

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `cue` | string | Yes |  |  |  |

See also: [`play.solarCommit`](cmd-transport.md#play-solarcommit), [`play.solarOrbit`](cmd-transport.md#play-solarorbit), [`play.stageEnergy`](cmd-transport.md#play-stageenergy), [`play.stagePos`](cmd-transport.md#play-stagepos).

## play.stageEnergy

```text
play.stageEnergy t=WHOLE
```

Cycle a player through REST, SPARSE, POCKET, and SOLO energy.

Table: Arguments of play.stageEnergy

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |

See also: [`play.solarOrbit`](cmd-transport.md#play-solarorbit), [`play.stageCue`](cmd-transport.md#play-stagecue), [`play.stagePos`](cmd-transport.md#play-stagepos), [`play.storyCaption`](cmd-transport.md#play-storycaption).

## play.stagePos

```text
play.stagePos t=WHOLE x=NUMBER y=NUMBER
```

Place a musician on the stage for stereo pan, level, and hall depth.

Table: Arguments of play.stagePos

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | Yes |  |  |  |
| `x` | number | Yes |  |  |  |
| `y` | number | Yes |  |  |  |

See also: [`play.stageCue`](cmd-transport.md#play-stagecue), [`play.stageEnergy`](cmd-transport.md#play-stageenergy), [`play.storyCaption`](cmd-transport.md#play-storycaption), [`play.storyKeep`](cmd-transport.md#play-storykeep).

## play.storyCaption

```text
play.storyCaption k=WHOLE [text=TEXT]
```

Write a lyric or story cue on this Storyboard panel.

Table: Arguments of play.storyCaption

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `text` | string | No |  |  |  |

See also: [`play.stageEnergy`](cmd-transport.md#play-stageenergy), [`play.stagePos`](cmd-transport.md#play-stagepos), [`play.storyKeep`](cmd-transport.md#play-storykeep), [`play.storyMood`](cmd-transport.md#play-storymood).

## play.storyKeep

```text
play.storyKeep
```

Write all four Storyboard chords and scene names into your song.

See also: [`play.stagePos`](cmd-transport.md#play-stagepos), [`play.storyCaption`](cmd-transport.md#play-storycaption), [`play.storyMood`](cmd-transport.md#play-storymood), [`play.storySelect`](cmd-transport.md#play-storyselect).

## play.storyMood

```text
play.storyMood k=WHOLE mood=TEXT
```

Change a Storyboard panel chord: BRIGHTER, DARKER, or TWIST.

Table: Arguments of play.storyMood

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `mood` | string | Yes |  |  |  |

See also: [`play.storyCaption`](cmd-transport.md#play-storycaption), [`play.storyKeep`](cmd-transport.md#play-storykeep), [`play.storySelect`](cmd-transport.md#play-storyselect), [`play.subwayClear`](cmd-transport.md#play-subwayclear).

## play.storySelect

```text
play.storySelect k=WHOLE
```

Select a Storyboard panel and hear its chord.

Table: Arguments of play.storySelect

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`play.storyKeep`](cmd-transport.md#play-storykeep), [`play.storyMood`](cmd-transport.md#play-storymood), [`play.subwayClear`](cmd-transport.md#play-subwayclear), [`play.subwayCommit`](cmd-transport.md#play-subwaycommit).

## play.subwayClear

```text
play.subwayClear
```

Clear the plotted Subway chord stops to start a fresh route.

See also: [`play.storyMood`](cmd-transport.md#play-storymood), [`play.storySelect`](cmd-transport.md#play-storyselect), [`play.subwayCommit`](cmd-transport.md#play-subwaycommit), [`play.subwayLine`](cmd-transport.md#play-subwayline).

## play.subwayCommit

```text
play.subwayCommit
```

Write the plotted Harmonic Subway stops into your song chord sequence.

See also: [`play.storySelect`](cmd-transport.md#play-storyselect), [`play.subwayClear`](cmd-transport.md#play-subwayclear), [`play.subwayLine`](cmd-transport.md#play-subwayline), [`play.subwayStop`](cmd-transport.md#play-subwaystop).

## play.subwayLine

```text
play.subwayLine line=TEXT
```

Load a signature transit chord progression line onto the Subway map.

Table: Arguments of play.subwayLine

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `line` | string | Yes |  |  |  |

See also: [`play.subwayClear`](cmd-transport.md#play-subwayclear), [`play.subwayCommit`](cmd-transport.md#play-subwaycommit), [`play.subwayStop`](cmd-transport.md#play-subwaystop).

## play.subwayStop

```text
play.subwayStop i=WHOLE
```

Hear this chord station and add it to your Harmonic Subway route.

Table: Arguments of play.subwayStop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`play.subwayCommit`](cmd-transport.md#play-subwaycommit), [`play.subwayLine`](cmd-transport.md#play-subwayline).

## transport.fill

```text
transport.fill on=TRUE
```

Hold to play the fill steps.

Table: Arguments of transport.fill

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `on` | true or false | Yes |  |  |  |

See also: [`transport.loop`](cmd-transport.md#transport-loop), [`transport.metro`](cmd-transport.md#transport-metro).

## transport.loop

```text
transport.loop
```

Loop INTRO B from its start.

See also: [`transport.fill`](cmd-transport.md#transport-fill), [`transport.metro`](cmd-transport.md#transport-metro), [`transport.play`](cmd-transport.md#transport-play).

## transport.metro

```text
transport.metro
```

Metronome on or off.

See also: [`transport.fill`](cmd-transport.md#transport-fill), [`transport.loop`](cmd-transport.md#transport-loop), [`transport.play`](cmd-transport.md#transport-play), [`transport.rec`](cmd-transport.md#transport-rec).

## transport.play

```text
transport.play
```

Play the song from here.

See also: [`transport.loop`](cmd-transport.md#transport-loop), [`transport.metro`](cmd-transport.md#transport-metro), [`transport.rec`](cmd-transport.md#transport-rec), [`transport.stop`](cmd-transport.md#transport-stop).

## transport.rec

```text
transport.rec
```

Record into the looping scene.

See also: [`transport.metro`](cmd-transport.md#transport-metro), [`transport.play`](cmd-transport.md#transport-play), [`transport.stop`](cmd-transport.md#transport-stop), [`transport.toggle`](cmd-transport.md#transport-toggle).

## transport.stop

```text
transport.stop
```

Stop, and release every note.

See also: [`transport.play`](cmd-transport.md#transport-play), [`transport.rec`](cmd-transport.md#transport-rec), [`transport.toggle`](cmd-transport.md#transport-toggle).

## transport.toggle

```text
transport.toggle
```

Play or stop (SPACE).

See also: [`transport.rec`](cmd-transport.md#transport-rec), [`transport.stop`](cmd-transport.md#transport-stop).
