# Arrangement commands

<!-- reference -->

The arrangement is the order of the song. These commands make scenes and sections, move and repeat them, join them with transitions, and place tracks in the space around the listener.

A **scene** chooses one pattern for each track, or silence, and one chord sequence. A **section** plays a scene for a number of bars. The song is a list of sections, and several sections can play the same scene. A new song has one scene, LOOP, and one section of 8 bars.

Scenes and sections are counted from 0. A song holds up to 64 scenes and 512 sections.

The `section` and `scene` commands change the song. The `arrange` commands change the screen, and the `remix` commands set the transitions that are played by hand. The `place` commands act on the selected track, so use `track.select` first.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`arrange.locate`](#arrange-locate) | Plays the song from a bar. |
| [`arrange.take`](#arrange-take) | Makes the arrangement from what each track played, bar by bar. |
| [`form.go`](#form-go) | Plays a scene. |
| [`form.take`](#form-take) | Starts to record the order in which you play scenes. |
| [`form.wander`](#form-wander) | Replaces the sections of the song with 8 sections made from its scenes, in a random order. |
| [`marker.add`](#marker-add) | Puts a named marker on the song. |
| [`marker.remove`](#marker-remove) | Removes a marker from the song. |
| [`place.air`](#place-air) | Turns the effect of air on or off for the selected track. |
| [`place.doppler`](#place-doppler) | Turns the Doppler effect on or off for the selected track. |
| [`place.orbit`](#place-orbit) | Moves the selected track once round the listener in each pass of its pattern. |
| [`place.path`](#place-path) | Moves the selected track along a path in each pass of its pattern. |
| [`place.render`](#place-render) | Chooses how the position of the selected track is heard: not at all, for headphones, or for speakers. |
| [`place.reset`](#place-reset) | Puts the selected track back in front of the listener, 2 metres away. |
| [`place.still`](#place-still) | Stops the movement of the selected track by deleting its position lanes. |
| [`place.value`](#place-value) | Sets where the selected track is around the listener: its direction, its height or its distance. |
| [`remix.amount`](#remix-amount) | Sets how many cuts CHOPPER makes. |
| [`remix.dice`](#remix-dice) | Chooses a new seed at random for the transition pads. |
| [`remix.edit`](#remix-edit) | Chooses how SPLICER puts the pieces of a bar back together. |
| [`remix.hold`](#remix-hold) | Chooses how a transition pad works: while you hold it, or from one press to the next. |
| [`remix.length`](#remix-length) | Sets the length of the transitions that the pads play. |
| [`remix.mix`](#remix-mix) | Sets how much of the transition you hear against the sound without it. |
| [`remix.seed`](#remix-seed) | Sets the number that chooses the pattern of SHUFFLE, SCRATCH, AUTO, CHOPPER and SPLICER. |
| [`remix.slice`](#remix-slice) | Sets the size of the pieces that STUTTER, SHUFFLE, CHOPPER and SPLICER cut. |
| [`remix.target`](#remix-target) | Chooses what the transition pads act on: the whole mix or one track. |
| [`scene.launch`](#scene-launch) | Plays a scene. |
| [`scene.newProg`](#scene-newprog) | Gives a scene a chord sequence of its own. |
| [`scene.now`](#scene-now) | Puts the patterns of a scene on the tracks without playing it. |
| [`scene.prog`](#scene-prog) | Chooses the chord sequence that a scene plays. |
| [`scene.remove`](#scene-remove) | Deletes a scene and every section that plays it. |
| [`scene.rename`](#scene-rename) | Names a scene. |
| [`section.add`](#section-add) | Makes a scene from the patterns that the tracks play now, and adds a section of 4 bars for it after the selected section. |
| [`section.append`](#section-append) | Adds a section of 4 bars at the end of the song for a scene that is already there. |
| [`section.autoTx`](#section-autotx) | Adds a transition to each section that needs one, chosen from the names of the scenes. |
| [`section.bars`](#section-bars) | Sets the length of a section. |
| [`section.copy`](#section-copy) | Adds a copy of a section after it, with a new scene. |
| [`section.fitMeter`](#section-fitmeter) | Makes every pattern of a section as long as one bar of the time signature. |
| [`section.ghost`](#section-ghost) | Repeats a section after itself with the same scene. |
| [`section.launch`](#section-launch) | Plays the song from the start of a section. |
| [`section.move`](#section-move) | Moves a section to another place in the song. |
| [`section.own`](#section-own) | Makes a section after this one whose patterns are its own: copies of the section's patterns, or the patterns given. |
| [`section.pc`](#section-pc) | Changes the sound of a track when a section starts. |
| [`section.remove`](#section-remove) | Takes a section out of the song. |
| [`section.scene`](#section-scene) | Changes the scene that a section plays, or adds a section for the scene. |
| [`section.select`](#section-select) | Selects a section. |
| [`section.transition`](#section-transition) | Puts a transition at the end of a section: an effect on the whole mix that leads into the next one. |
| [`section.txAmount`](#section-txamount) | Sets how strong the transition of a section is. |
| [`section.txLength`](#section-txlength) | Sets the length of a transition, and where in the section it starts. |
| [`section.txMix`](#section-txmix) | Sets how much of the transition of a section is heard over the song. |
| [`section.unlink`](#section-unlink) | Gives a section a scene of its own when several sections share one. |

## arrange.locate

```text
arrange.locate bar=WHOLE
```

Plays the song from a bar.

Table: Arguments of arrange.locate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bar` | whole number | Yes |  |  | The bar, counted from 0, so 4 is the fifth bar. |

Errors: The bar is past the end of the song.

```spl alone
arrange.locate bar=4
```

The song does not change.

See also: [`section.launch`](cmd-arrange.md#section-launch), [`transport.play`](cmd-transport.md#transport-play).

## arrange.take

```text
arrange.take bars=LIST
```

Makes the arrangement from what each track played, bar by bar. A scene that plays the same patterns is used again, and a new scene is made for the rest.

Table: Arguments of arrange.take

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bars` | list | Yes |  |  | The bars, one after the other: each a list with the pattern that every track plays, counted from 0, and -1 for a track at rest. Up to 4096 bars. |

Changes: the scenes and the sections of the song.

Errors: `arrange.take REFUSED` when there are no bars, or an item of the list is not a list.

> **Note:** Bars that follow each other with the same patterns become one section. A new scene is called REMIX and a number.

```spl alone
arrange.take bars=[[0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0],[0,0,1,-1,-1,-1,-1,-1]]
say len(song.sections)
```

```result
2
```

See also: [`section.add`](cmd-arrange.md#section-add), [`scene.now`](cmd-arrange.md#scene-now).

## form.go

```text
form.go scene=WHOLE
```

Plays a scene. While `form.take` records, the scene also becomes a section of the song.

Table: Arguments of form.go

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `scene` | whole number | Yes |  |  | The scene, counted from 0. |

```spl alone
form.go scene=0
```

The song does not change.

See also: [`form.take`](cmd-arrange.md#form-take), [`scene.launch`](cmd-arrange.md#scene-launch).

## form.take

```text
form.take
```

Starts to record the order in which you play scenes. The second call stops, and the scenes you played become the sections of the song.

```spl alone
form.take
```

The song does not change.

See also: [`form.go`](cmd-arrange.md#form-go), [`form.wander`](cmd-arrange.md#form-wander), [Playing live](../live.md).

## form.wander

```text
form.wander [seed=WHOLE]
```

Replaces the sections of the song with 8 sections made from its scenes, in a random order.

Table: Arguments of form.wander

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `seed` | whole number | No |  |  | A number that chooses the order. The same seed gives the same song, and without it each call gives a new one. |

Needs: at least 2 scenes.

```spl alone
section.copy section=0 vary=1
form.wander seed=5
say len(song.sections)
```

```result
8
```

See also: [`form.take`](cmd-arrange.md#form-take), [`section.move`](cmd-arrange.md#section-move).

## marker.add

```text
marker.add [id=TEXT] [name=TEXT] [timeBase=TEXT] at=NUMBER [color=TEXT]
```

Puts a named marker on the song.

Table: Arguments of marker.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | No |  |  | An id for the marker. Left out, it gets one. |
| `name` | string | No |  |  | The name of the marker. |
| `timeBase` | string | No |  |  | What `at` is counted in: `"SECONDS"`, `"BEATS"` or `"SMPTE"`. |
| `at` | number | Yes |  |  | Where the marker stands. |
| `color` | string | No |  |  | The colour of the marker. |

```spl alone
marker.add at=16 timeBase="BEATS" name="DROP"
say song.markers[0].name
```

```result
DROP
```

See also: [`marker.remove`](cmd-arrange.md#marker-remove).

## marker.remove

```text
marker.remove [id=TEXT] [index=WHOLE]
```

Removes a marker from the song.

Table: Arguments of marker.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | No |  |  | The marker by its id. |
| `index` | whole number | No |  |  | The marker, counted from 0, in place of `id`. |

Needs: a marker in the song.

```spl alone
marker.add at=16 timeBase="BEATS" name="DROP"
marker.remove index=0
```

```result
song.markers length: was 1, now 0
```

See also: [`marker.add`](cmd-arrange.md#marker-add).

## place.air

```text
place.air
```

Turns the effect of air on or off for the selected track. With it, a track far away loses its high sounds. It is on in a new track.

```spl alone
track.select track=5
place.air
```

```result
song.tracks[5].place: added {"air":0}
```

See also: [`place.doppler`](cmd-arrange.md#place-doppler), [`place.value`](cmd-arrange.md#place-value).

## place.doppler

```text
place.doppler
```

Turns the Doppler effect on or off for the selected track. With it, the pitch of the track bends as it moves closer or farther away.

```spl alone
track.select track=5
place.doppler
```

```result
song.tracks[5].place: added {"doppler":1}
```

See also: [`place.air`](cmd-arrange.md#place-air), [`place.path`](cmd-arrange.md#place-path).

## place.orbit

```text
place.orbit
```

Moves the selected track once round the listener in each pass of its pattern. The movement is 3 lanes in the pattern.

Errors: The pattern has 32 lanes, which is the most it holds.

```spl alone
track.select track=5
place.orbit
```

```result
song.tracks[5].patterns[0].lanes length: was 0, now 3
song.tracks[5].place: added {"render":"PHONES"}
```

See also: [`place.path`](cmd-arrange.md#place-path), [`place.still`](cmd-arrange.md#place-still), [`lane.add`](cmd-automation.md#lane-add).

## place.path

```text
place.path places=LIST
```

Moves the selected track along a path in each pass of its pattern. The movement is 3 lanes in the pattern.

Table: Arguments of place.path

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `places` | list | Yes |  |  | A list of at least 2 places, `{x, y, z, t}`. The `x` goes round the listener, `y` is the distance and `z` is the height, each from 0 to 127. The `t` is the time in milliseconds. |

Errors: The pattern has 32 lanes, which is the most it holds.

```spl alone
track.select track=5
place.path places=[{x: 0, y: 30, z: 64, t: 0}, {x: 64, y: 90, z: 80, t: 1000}, {x: 127, y: 30, z: 64, t: 2000}]
```

```result
song.tracks[5].patterns[0].lanes length: was 0, now 3
song.tracks[5].place: added {"render":"PHONES"}
```

See also: [`place.orbit`](cmd-arrange.md#place-orbit), [`place.still`](cmd-arrange.md#place-still), [Wave cubes](../cubes.md).

## place.render

```text
place.render value=NUMBER
```

Chooses how the position of the selected track is heard: not at all, for headphones, or for speakers.

Table: Arguments of place.render

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes | OFF, PHONES, SPEAKERS | OFF | The way: 0 is OFF, 1 is PHONES and 2 is SPEAKERS. |

```spl alone
place.render value="PHONES"
```

```result
song.tracks[0].place: added {"render":"PHONES"}
```

See also: [`place.value`](cmd-arrange.md#place-value), [`place.orbit`](cmd-arrange.md#place-orbit), [Mixing](../mixing.md).

## place.reset

```text
place.reset
```

Puts the selected track back in front of the listener, 2 metres away.

```spl alone
track.select track=2
place.value key="az" value=90
place.reset
```

```result
song.tracks[2].place: removed
```

See also: [`place.value`](cmd-arrange.md#place-value), [`place.still`](cmd-arrange.md#place-still).

## place.still

```text
place.still
```

Stops the movement of the selected track by deleting its position lanes. The track stays where its position is set.

Needs: a movement in the pattern, from `place.orbit` or `place.path`.

```spl alone
track.select track=5
place.orbit
place.still
```

```result
song.tracks[5].patterns[0].lanes length: was 3, now 0
```

See also: [`place.orbit`](cmd-arrange.md#place-orbit), [`place.reset`](cmd-arrange.md#place-reset).

## place.value

```text
place.value key=TEXT value=NUMBER
```

Sets where the selected track is around the listener: its direction, its height or its distance.

Table: Arguments of place.value

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  | What to set: `"az"` is the direction, `"el"` is the height and `"dist"` is the distance. |
| `value` | number | Yes | depends on `key` |  | For `"az"`, degrees from -180 to 180, where 0 is in front and 90 is to the right. For `"el"`, degrees from -90 to 90. For `"dist"`, metres from 0.5 to 50. |

```spl alone
place.render value="PHONES"
track.select track=2
place.value key="az" value=-45
place.value key="dist" value=4
```

```result
song.tracks[2].place.dist: added 4
```

See also: [`place.render`](cmd-arrange.md#place-render), [`place.path`](cmd-arrange.md#place-path), [`place.reset`](cmd-arrange.md#place-reset).

## remix.amount

```text
remix.amount value=WHOLE
```

Sets how many cuts CHOPPER makes.

Table: Arguments of remix.amount

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The amount in percent. 0 makes a few cuts, and 100 cuts everywhere. |

Changes: the pads, not the song.

```spl alone
remix.amount value=80
```

The song does not change.

See also: [`remix.slice`](cmd-arrange.md#remix-slice), [`remix.seed`](cmd-arrange.md#remix-seed).

## remix.dice

```text
remix.dice
```

Chooses a new seed at random for the transition pads.

Changes: the pads, not the song.

```spl alone
remix.dice
```

The song does not change.

See also: [`remix.seed`](cmd-arrange.md#remix-seed).

## remix.edit

```text
remix.edit value=WHOLE
```

Chooses how SPLICER puts the pieces of a bar back together.

Table: Arguments of remix.edit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The order: 0 is RANDOM, which uses the seed, 1 is SWAP 2+4, 2 is KICK PUSH, 3 is LAST BEAT, 4 is HALF REVERSE and 5 is ONE TWICE. |

Changes: the pads, not the song.

```spl alone
remix.edit value=4
```

The song does not change.

See also: [`remix.seed`](cmd-arrange.md#remix-seed), [`remix.slice`](cmd-arrange.md#remix-slice).

## remix.hold

```text
remix.hold hold=WHOLE
```

Chooses how a transition pad works: while you hold it, or from one press to the next.

Table: Arguments of remix.hold

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `hold` | whole number | Yes |  |  | The way: 1 is HOLD and 0 is LATCH. |

Changes: the pads, not the song.

```spl alone
remix.hold hold=0
```

The song does not change.

## remix.length

```text
remix.length value=WHOLE
```

Sets the length of the transitions that the pads play.

Table: Arguments of remix.length

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The length: 0 is 1/4 bar, 1 is 1/2 bar, 2 is 1 bar, 3 is 2 bars, 4 is 4 bars and 5 is 8 bars. |

Changes: the pads, not the song.

```spl alone
remix.length value=1
```

The song does not change.

See also: [`section.txLength`](cmd-arrange.md#section-txlength).

## remix.mix

```text
remix.mix value=WHOLE
```

Sets how much of the transition you hear against the sound without it.

Table: Arguments of remix.mix

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The amount in percent. At 100, only the transition sounds. |

Changes: the pads, not the song.

```spl alone
remix.mix value=70
```

The song does not change.

See also: [`remix.target`](cmd-arrange.md#remix-target).

## remix.seed

```text
remix.seed value=WHOLE
```

Sets the number that chooses the pattern of SHUFFLE, SCRATCH, AUTO, CHOPPER and SPLICER. The same seed gives the same pattern.

Table: Arguments of remix.seed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The seed, from 1 to 999. |

Changes: the pads, not the song.

```spl alone
remix.seed value=42
```

The song does not change.

See also: [`remix.dice`](cmd-arrange.md#remix-dice).

## remix.slice

```text
remix.slice value=WHOLE
```

Sets the size of the pieces that STUTTER, SHUFFLE, CHOPPER and SPLICER cut.

Table: Arguments of remix.slice

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The size: 0 is SHRINK, which gets smaller as it goes, 1 is 1/4, 2 is 1/8, 3 is 1/16 and 4 is 1/32. |

Changes: the pads, not the song.

```spl alone
remix.slice value=3
```

The song does not change.

See also: [`remix.amount`](cmd-arrange.md#remix-amount), [`remix.edit`](cmd-arrange.md#remix-edit).

## remix.target

```text
remix.target value=WHOLE
```

Chooses what the transition pads act on: the whole mix or one track.

Table: Arguments of remix.target

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The value 0 is the whole mix, 1 is the first track, 2 is the second, and so on. |

Changes: the pads, not the song.

```spl alone
remix.target value=1
```

The song does not change.

See also: [`remix.mix`](cmd-arrange.md#remix-mix).

## scene.launch

```text
scene.launch scene=WHOLE [light=TRUE]
```

Plays a scene. During playback the change comes at the start of a bar.

Table: Arguments of scene.launch

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `scene` | whole number | Yes |  |  | The scene, counted from 0. |
| `light` | true or false | No |  |  | `true` launches the scene on the engine alone, and starts the song if it is stopped. The page's own transport is left as it is. |

```spl alone
scene.launch scene=0
```

The song does not change.

See also: [`section.launch`](cmd-arrange.md#section-launch), [`form.go`](cmd-arrange.md#form-go), [Playing live](../live.md).

## scene.newProg

```text
scene.newProg scene=WHOLE [open=TRUE]
```

Gives a scene a chord sequence of its own. The new sequence is a copy of the one it plays now.

Table: Arguments of scene.newProg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `scene` | whole number | Yes |  |  | The scene, counted from 0. |
| `open` | true or false | No |  |  | `true`, or leaving it out, opens the new sequence on the CHORDS page. `false` makes it and leaves the page as it is. |

```spl alone
scene.newProg scene=0
say len(song.progs)
```

```result
2
```

See also: [`scene.prog`](cmd-arrange.md#scene-prog), [`prog.duplicate`](cmd-chord.md#prog-duplicate).

## scene.now

```text
scene.now scene=WHOLE
```

Puts the patterns of a scene on the tracks without playing it.

Table: Arguments of scene.now

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `scene` | whole number | Yes |  |  | The scene, counted from 0. |

Needs: a scene. Changes: the pattern each track has in front.

Errors: `scene.now REFUSED` when there is no such scene.

```spl alone
section.add blank=true bars=2
scene.now scene=1
```

```result
song.curScene: was 0, now 1
```

See also: [`scene.launch`](cmd-arrange.md#scene-launch), [`section.launch`](cmd-arrange.md#section-launch).

## scene.prog

```text
scene.prog scene=WHOLE progression=WHOLE
```

Chooses the chord sequence that a scene plays.

Table: Arguments of scene.prog

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `scene` | whole number | Yes |  |  | The scene, counted from 0. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

```spl alone
prog.library sequence=2
scene.prog scene=0 progression=1
```

```result
song.scenes[0].prog: added "p2"
```

See also: [`scene.newProg`](cmd-arrange.md#scene-newprog), [`prog.toArrange`](cmd-chord.md#prog-toarrange), [`chords`](lib-classics.md#chords).

## scene.remove

```text
scene.remove scene=WHOLE
```

Deletes a scene and every section that plays it. The patterns stay on their tracks.

Table: Arguments of scene.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `scene` | whole number | Yes |  |  | The scene, counted from 0. |

Needs: at least 2 scenes. The last one cannot be deleted.

```spl alone
section.copy section=0 vary=1
scene.remove scene=1
say len(song.scenes)
```

```result
1
```

See also: [`section.remove`](cmd-arrange.md#section-remove).

## scene.rename

```text
scene.rename scene=WHOLE value=TEXT
```

Names a scene.

Table: Arguments of scene.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `scene` | whole number | Yes |  |  | The scene, counted from 0. |
| `value` | string | Yes |  |  | The name, up to 24 characters. |

```spl alone
scene.rename scene=0 value="VERSE"
```

```result
song.scenes[0].name: was "LOOP", now "VERSE"
```

## section.add

```text
section.add [at=WHOLE] [bars=WHOLE] [blank=TRUE] [name=TEXT]
```

Makes a scene from the patterns that the tracks play now, and adds a section of 4 bars for it after the selected section. A muted track is silent in the scene.

Table: Arguments of section.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `at` | whole number | No |  |  | The place in the song, counted from 0, where the new section goes. Without it, after the section last used. |
| `bars` | whole number | No | 1 to 256 |  | How many bars. The default is 4. |
| `blank` | true or false | No |  |  | `true` makes the section with every track at rest, and the chords of the section before it. |
| `name` | string | No |  |  | The name of its scene, up to 24 letters. |

```spl alone
section.add
say len(song.sections)
```

```result
2
```

See also: [`section.append`](cmd-arrange.md#section-append), [`section.copy`](cmd-arrange.md#section-copy).

## section.append

```text
section.append scene=WHOLE
```

Adds a section of 4 bars at the end of the song for a scene that is already there.

Table: Arguments of section.append

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `scene` | whole number | Yes |  |  | The scene, counted from 0. |

```spl alone
section.append scene=0
section.bars section=1 bars=16
```

```result
song.sections[1].bars: was 4, now 16
```

See also: [`section.add`](cmd-arrange.md#section-add), [`section.scene`](cmd-arrange.md#section-scene), [`section.bars`](cmd-arrange.md#section-bars).

## section.autoTx

```text
section.autoTx
```

Adds a transition to each section that needs one, chosen from the names of the scenes. A section that already has a transition keeps it.

Needs: at least 2 sections.

> **Note:** A BUILD goes before a chorus, peak, drop or hook. A FILTER DROP goes before a bridge or break, and a STUTTER before a solo. An ECHO OUT goes from a chorus to a verse or outro. The last section gets a SLOWDOWN. None of them plays over sung words. A transition starts after the last word, and is shorter if it must be. Where there is no room, a FILTER DROP takes its place, or nothing.

```spl alone
section.copy section=0 vary=1
scene.rename scene=0 value="VERSE"
scene.rename scene=1 value="CHORUS"
section.autoTx
```

```result
song.sections[0].transition: added {"mode":"BUILD","length":"1 BAR","mix":100,"seed":1}
song.sections[1].transition: added {"mode":"SLOWDOWN","length":"2 BARS","mix":100,"seed":2}
```

See also: [`section.transition`](cmd-arrange.md#section-transition), [`scene.rename`](cmd-arrange.md#scene-rename).

## section.bars

```text
section.bars bars=WHOLE section=WHOLE [whole=TRUE]
```

Sets the length of a section. The lines over a section that is made longer are drawn out with it, so that a filter that opens towards the end still does.

Table: Arguments of section.bars

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bars` | whole number | Yes |  |  | The length in bars, from 1 to 256. |
| `section` | whole number | Yes |  |  | The section, counted from 0. |
| `whole` | true or false | No |  |  | Whether `bars` is the length of all the parts of one name together, such as BUILD 1/1 and BUILD 1/2. Each gets its share. |

```spl alone
section.bars section=0 bars=16
```

```result
song.sections[0].bars: was 8, now 16
```

See also: [`section.append`](cmd-arrange.md#section-append), [`form.wander`](cmd-arrange.md#form-wander).

## section.copy

```text
section.copy section=WHOLE [vary=WHOLE]
```

Adds a copy of a section after it, with a new scene. A change to the scene of the copy does not change the first one.

Table: Arguments of section.copy

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section, counted from 0. |
| `vary` | whole number | No |  |  | A track, counted from 0, whose pattern is copied too. Without it, both scenes use the same patterns. |

```spl alone
section.copy section=0 vary=1
say song.scenes[1].name
```

```result
LOOP 2
```

See also: [`section.ghost`](cmd-arrange.md#section-ghost), [`section.unlink`](cmd-arrange.md#section-unlink), [`pattern.duplicate`](cmd-pattern.md#pattern-duplicate).

## section.fitMeter

```text
section.fitMeter section=WHOLE
```

Makes every pattern of a section as long as one bar of the time signature.

Table: Arguments of section.fitMeter

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section, counted from 0. |

Needs: a section. Changes: the lengths of the patterns of the scene.

Errors: `section.fitMeter REFUSED` when there is no such section.

```spl alone
song.meter beats=3 unit=4
section.fitMeter section=0
say song.tracks[2].patterns[0].len
```

```result
12
```

See also: [`song.meter`](cmd-song.md#song-meter), [`pattern.double`](cmd-pattern.md#pattern-double).

## section.ghost

```text
section.ghost section=WHOLE
```

Repeats a section after itself with the same scene. A change to the scene changes both sections.

Table: Arguments of section.ghost

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section, counted from 0. |

```spl alone
section.ghost section=0
```

```result
song.sections length: was 1, now 2
```

See also: [`section.copy`](cmd-arrange.md#section-copy), [`section.unlink`](cmd-arrange.md#section-unlink).

## section.launch

```text
section.launch section=WHOLE
```

Plays the song from the start of a section. During playback the change comes at the next bar.

Table: Arguments of section.launch

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section, counted from 0. |

```spl alone
section.append scene=0
section.launch section=1
```

The song does not change.

See also: [`scene.launch`](cmd-arrange.md#scene-launch), [`arrange.locate`](cmd-arrange.md#arrange-locate).

## section.move

```text
section.move section=WHOLE to=WHOLE [copy=TRUE]
```

Moves a section to another place in the song.

Table: Arguments of section.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section, counted from 0. |
| `to` | whole number | Yes |  |  | The new place, counted from 0. |
| `copy` | true or false | No |  |  |  |

```spl alone
section.add
section.move section=1 to=0
```

```result
song.sections[0].scene: was "s1", now "s2"
song.sections[0].bars: was 8, now 4
song.sections[1].scene: was "s2", now "s1"
song.sections[1].bars: was 4, now 8
```

See also: [`section.scene`](cmd-arrange.md#section-scene), [`section.remove`](cmd-arrange.md#section-remove).

## section.own

```text
section.own section=WHOLE [tracks=LIST] [patterns=LIST] [here=TRUE] [name=TEXT] [bars=WHOLE]
```

Makes a section after this one whose patterns are its own: copies of the section's patterns, or the patterns given. A change then stays in that section.

Table: Arguments of section.own

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section, counted from 0. |
| `tracks` | list | No |  |  | The tracks that get patterns of their own, counted from 0. Without it, the tracks that play a pattern in the section. |
| `patterns` | list | No |  |  | The pattern for each of those tracks, as a map with its `notes`. Without it, copies of the section's patterns. |
| `here` | true or false | No |  |  | `true` makes this section itself the one with patterns of its own, in place of a new section after it. |
| `name` | string | No |  |  | The name of the new scene, up to 24 letters. Without it, a copy name. |
| `bars` | whole number | No | 1 to 256 |  | How many bars the new section has. Without it, the bars of this one. |

Needs: a section, with room for a scene and for a pattern on each track. Changes: the sections, the scenes and the patterns of the tracks.

Errors: `section.own REFUSED` when the song holds 64 scenes or 512 sections, or a track holds 64 patterns.

```spl alone
section.own section=0 name="COPY" bars=4
say len(song.sections)
```

```result
2
```

See also: [`section.copy`](cmd-arrange.md#section-copy), [`cell.copyNotes`](cmd-pattern.md#cell-copynotes).

## section.pc

```text
section.pc section=WHOLE track=WHOLE sound=WHOLE
```

Changes the sound of a track when a section starts. The track keeps that sound until another section changes it.

Table: Arguments of section.pc

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section, counted from 0. |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `sound` | whole number | Yes |  |  | The sound: 0 is the sound of the track, and 1 and up are the other sounds that it keeps. The value -1 makes no change here. |

Needs: a track that keeps more than one sound, for a value above 0. Add one with `sound.add`.

```spl alone
track.select track=1
sound.add
section.append scene=0
section.pc section=1 track=1 sound=1
```

```result
song.sections[1].pc: added [-1,1]
```

See also: [`sound.add`](cmd-sound.md#sound-add), [`section.select`](cmd-arrange.md#section-select).

## section.remove

```text
section.remove section=WHOLE [own=TRUE]
```

Takes a section out of the song. Its scene stays, so you can use it again.

Table: Arguments of section.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section, counted from 0. |
| `own` | true or false | No |  |  | `true` takes the scene and the patterns that nothing else plays away too. |

```spl alone
section.ghost section=0
section.remove section=1
```

```result
song.sections length: was 2, now 1
```

See also: [`scene.remove`](cmd-arrange.md#scene-remove), [`section.scene`](cmd-arrange.md#section-scene).

## section.scene

```text
section.scene section=WHOLE scene=WHOLE [add=TRUE]
```

Changes the scene that a section plays, or adds a section for the scene.

Table: Arguments of section.scene

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section, counted from 0. |
| `scene` | whole number | Yes |  |  | The scene, counted from 0. |
| `add` | true or false | No |  |  | Whether to add a new section at the place `k` and move the later ones along. Without it, section `k` changes its scene. |

> **Note:** A new section is as long as the last use of the scene. If no section uses the scene, it is 4 bars.

```spl alone
section.copy section=0 vary=1
section.scene section=1 scene=0
```

```result
song.sections[1].scene: was "s2", now "s1"
```

See also: [`section.append`](cmd-arrange.md#section-append), [`section.copy`](cmd-arrange.md#section-copy), [`scene.prog`](cmd-arrange.md#scene-prog).

## section.select

```text
section.select section=WHOLE [show=TRUE]
```

Selects a section. Commands such as `section.add` put new sections after it.

Table: Arguments of section.select

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section, counted from 0. |
| `show` | true or false | No |  |  | Whether to show the section. Without it, the page stays as it is. |

Changes: the screen, not the song.

```spl alone
section.append scene=0
section.select section=1 show=true
```

The song does not change.

See also: [`section.launch`](cmd-arrange.md#section-launch).

## section.transition

```text
section.transition section=WHOLE mode=TEXT [steps=LIST] [source=TEXT]
```

Puts a transition at the end of a section: an effect on the whole mix that leads into the next one. An empty name takes it out.

Table: Arguments of section.transition

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section, counted from 0. |
| `mode` | string | Yes |  |  | The kind of transition, from the list below, or `""` for none. With `steps`, it is a name of your own in capitals, up to 15 characters. |
| `steps` | list | No |  |  | A list of 1 to 16 parts, each `{op, parts}`. The `op` is an operation from the second list, and `parts` is its share of the length, from 1 to 16. |
| `source` | string | No |  |  | The text of a script to keep with the transition, so that you can edit it later. |

> **Note:** The kinds that change speed or direction are SLOWDOWN, SPEED UP, HALF TIME, DOUBLE TIME, REVERSE, SCRATCH, BRAKE, BOUNCE, BACKSPIN and TAKEOFF. The kinds that cut the bar are STUTTER, SHUFFLE, GATE, CHOPPER, SPLICER, RATCHET and TRIPWIRE. The others are BUILD, ECHO OUT, FILTER DROP, PICKUP, AUTO, VAPOUR, BREATH and DROPIFY.

> **Note:** The operations are STUTTER, SLOWDOWN, SPEEDUP, HALF, DOUBLE, REVERSE, SHUFFLE, SCRATCH, GATE, BUILD, ECHOOUT, FILTERDROP, PICKUP, AUTO, CHOPPER, SPLICER, DRY and REST. AUTO and SPLICER must be the only step.

> **Note:** A new transition lasts 1 bar. Change it with `section.txLength`.

```spl alone
section.append scene=0
section.transition section=0 mode="BUILD CUT" steps=[{op: "BUILD", parts: 6}, {op: "REST", parts: 2}]
```

```result
song.sections[0].transition: added a map
```

See also: [`section.txLength`](cmd-arrange.md#section-txlength), [`section.autoTx`](cmd-arrange.md#section-autotx).

## section.txAmount

```text
section.txAmount section=WHOLE value=NUMBER
```

Sets how strong the transition of a section is.

Table: Arguments of section.txAmount

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section, counted from 0. |
| `value` | number | Yes | 0 to 100 |  | The strength, in percent. |

Needs: a section with a transition. Changes: the transition of the section.

Errors: `section.txAmount REFUSED` when the section has no transition. `section.transition` gives it one.

```spl alone
section.transition section=0 mode="BUILD"
section.txAmount section=0 value=60
say song.sections[0].transition.amount
```

```result
60
```

See also: [`section.txMix`](cmd-arrange.md#section-txmix), [`section.transition`](cmd-arrange.md#section-transition).

## section.txLength

```text
section.txLength section=WHOLE [value=WHOLE] [beat=WHOLE] [beats=WHOLE]
```

Sets the length of a transition, and where in the section it starts.

Table: Arguments of section.txLength

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section, counted from 0. |
| `value` | whole number | No |  |  | The length: 0 is 1/4 bar, 1 is 1/2 bar, 2 is 1 bar, 3 is 2 bars, 4 is 4 bars and 5 is 8 bars. |
| `beat` | whole number | No |  |  | The beat of the section where the transition starts, counted from 0. A negative number puts it at the end again. Without it, the start does not change. |
| `beats` | whole number | No |  |  | The length in beats. Use this in place of `value` for other lengths. |

Needs: a transition in the section, and either `value` or `beats`.

```spl alone
section.append scene=0
section.transition section=0 mode="BUILD"
section.txLength section=0 beats=6
```

```result
song.sections[0].transition.length: removed
song.sections[0].transition.beats: added 6
```

See also: [`section.transition`](cmd-arrange.md#section-transition).

## section.txMix

```text
section.txMix section=WHOLE value=NUMBER
```

Sets how much of the transition of a section is heard over the song.

Table: Arguments of section.txMix

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section, counted from 0. |
| `value` | number | Yes | 0 to 100 |  | The share, in percent. |

Needs: a section with a transition. Changes: the transition of the section.

Errors: `section.txMix REFUSED` when the section has no transition. `section.transition` gives it one.

```spl alone
section.transition section=0 mode="BUILD"
section.txMix section=0 value=40
say song.sections[0].transition.mix
```

```result
40
```

See also: [`section.txAmount`](cmd-arrange.md#section-txamount), [`section.transition`](cmd-arrange.md#section-transition).

## section.unlink

```text
section.unlink section=WHOLE
```

Gives a section a scene of its own when several sections share one. The other sections keep the old scene.

Table: Arguments of section.unlink

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `section` | whole number | Yes |  |  | The section, counted from 0. |

Needs: a scene that at least 2 sections play.

```spl alone
section.ghost section=0
section.unlink section=1
```

```result
song.sections[1].scene: was "s1", now "s2"
song.scenes length: was 1, now 2
```

See also: [`section.ghost`](cmd-arrange.md#section-ghost), [`section.copy`](cmd-arrange.md#section-copy).

## Related topics

- [Arranging a song](../timeline.md)
- [A first song](../first-song.md)
- [Playing live](../live.md)
- [Mixing](../mixing.md)
