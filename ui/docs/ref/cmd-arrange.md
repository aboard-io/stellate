# Arrangement commands

<!-- reference -->

Arrangement commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`arrange.follow`](#arrange-follow) | Follow the playhead. |
| [`arrange.locate`](#arrange-locate) | Play the song from bar 1. |
| [`arrange.picture`](#arrange-picture) | Open these bars in Video with the score above the picture channels. |
| [`arrange.scroll`](#arrange-scroll) | Scroll along the song. |
| [`arrange.view`](#arrange-view) | The song: scenes, sections and the patterns each track plays. |
| [`arrange.zoom`](#arrange-zoom) | Zoom in: wider bars. |
| [`form.go`](#form-go) | Go to the scene. |
| [`form.take`](#form-take) | Record a take: the scenes you go to on the map, in order, become the song's form. |
| [`form.wander`](#form-wander) | A new form of eight sections, each a scene near the last, none twice running. |
| [`place.air`](#place-air) | The air dulls a far track. |
| [`place.doppler`](#place-doppler) | Distance as delay: a moving track bends in pitch. |
| [`place.orbit`](#place-orbit) | The track goes once round your head a pattern, where it stands now. |
| [`place.path`](#place-path) | The gesture becomes the track's motion: one round a pattern, as lanes. |
| [`place.render`](#place-render) | Where the track sits, round a head or wider than the speakers. |
| [`place.reset`](#place-reset) | Back ahead, at two metres, PLACE off. |
| [`place.still`](#place-still) | Take the track's motion away: it stays where its point is. |
| [`place.value`](#place-value) | Around the head: 0 ahead, 90 right, -90 left, 180 behind. |
| [`remix.amount`](#remix-amount) | How hard CHOPPER cuts, from a few cuts to shredded. |
| [`remix.dice`](#remix-dice) | New seed. |
| [`remix.edit`](#remix-edit) | How SPLICER rearranges the bar (RANDOM uses the seed). |
| [`remix.hold`](#remix-hold) | A pad runs its length up to the scene's end. |
| [`remix.len`](#remix-len) | How many of the scene's last bars a pad plays over. |
| [`remix.mix`](#remix-mix) | Transition wet level. |
| [`remix.pad`](#remix-pad) | Transition. |
| [`remix.seed`](#remix-seed) | Seed for SHUFFLE, SCRATCH, AUTO, CHOPPER and SPLICER. |
| [`remix.slice`](#remix-slice) | How big a slice is, for STUTTER, SHUFFLE, CHOPPER and SPLICER. |
| [`remix.target`](#remix-target) | The transition on the master or one track. |
| [`scene.capture`](#scene-capture) | Save the playing patterns and mutes as a new scene. |
| [`scene.color`](#scene-color) | Give the scene the next colour. |
| [`scene.delete`](#scene-delete) | Delete this scene. |
| [`scene.launch`](#scene-launch) | Launch a scene. |
| [`scene.newProg`](#scene-newprog) | A copy of these chords for this scene, opened on CHORDS. |
| [`scene.prog`](#scene-prog) | This scene plays. |
| [`scene.rename`](#scene-rename) | Rename this scene. |
| [`section.add`](#section-add) | Capture the current patterns for four bars after this section. Muted tracks rest. |
| [`section.append`](#section-append) | Scene  at the end of the song, for four bars. |
| [`section.autoTx`](#section-autotx) | A transition into each chorus, bridge, solo and the end, by the sections' names. |
| [`section.bars`](#section-bars) | Set how many bars a section plays. |
| [`section.copy`](#section-copy) | Insert a scene with the same patterns, then vary a part or rest a track. |
| [`section.ghost`](#section-ghost) | Play this scene again. Both sections follow the same pattern choices. |
| [`section.launch`](#section-launch) | Play the song from here. |
| [`section.move`](#section-move) | Move a section along the song. |
| [`section.pc`](#section-pc) | Switch to ITS OWN SOUND where this section starts. |
| [`section.remove`](#section-remove) | Remove the section from the song. Its scene stays. |
| [`section.scene`](#section-scene) | Play this scene here. |
| [`section.select`](#section-select) | ? |
| [`section.transition`](#section-transition) | No transition in ? |
| [`section.txLen`](#section-txlen) | Set the duration of this transition. |
| [`section.unlink`](#section-unlink) | Choose patterns for this section alone. Use Copy Notes to change the notes too. |

## arrange.follow

```text
arrange.follow
```

Follow the playhead.

See also: [`arrange.locate`](cmd-arrange.md#arrange-locate), [`arrange.picture`](cmd-arrange.md#arrange-picture).

## arrange.locate

```text
arrange.locate bar=WHOLE
```

Play the song from bar 1.

Table: Arguments of arrange.locate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bar` | whole number | Yes |  |  |  |

See also: [`arrange.follow`](cmd-arrange.md#arrange-follow), [`arrange.picture`](cmd-arrange.md#arrange-picture), [`arrange.scroll`](cmd-arrange.md#arrange-scroll).

## arrange.picture

```text
arrange.picture [step=WHOLE]
```

Open these bars in Video with the score above the picture channels.

Table: Arguments of arrange.picture

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | No |  |  |  |

See also: [`arrange.follow`](cmd-arrange.md#arrange-follow), [`arrange.locate`](cmd-arrange.md#arrange-locate), [`arrange.scroll`](cmd-arrange.md#arrange-scroll), [`arrange.view`](cmd-arrange.md#arrange-view).

## arrange.scroll

```text
arrange.scroll by=NUMBER
```

Scroll along the song.

Table: Arguments of arrange.scroll

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | number | Yes |  |  |  |

See also: [`arrange.locate`](cmd-arrange.md#arrange-locate), [`arrange.picture`](cmd-arrange.md#arrange-picture), [`arrange.view`](cmd-arrange.md#arrange-view), [`arrange.zoom`](cmd-arrange.md#arrange-zoom).

## arrange.view

```text
arrange.view v=WHOLE
```

The song: scenes, sections and the patterns each track plays.

Table: Arguments of arrange.view

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  |  |

See also: [`arrange.picture`](cmd-arrange.md#arrange-picture), [`arrange.scroll`](cmd-arrange.md#arrange-scroll), [`arrange.zoom`](cmd-arrange.md#arrange-zoom).

## arrange.zoom

```text
arrange.zoom d=WHOLE
```

Zoom in: wider bars.

Table: Arguments of arrange.zoom

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  |  |

See also: [`arrange.scroll`](cmd-arrange.md#arrange-scroll), [`arrange.view`](cmd-arrange.md#arrange-view).

## form.go

```text
form.go i=WHOLE
```

Go to the scene.

Table: Arguments of form.go

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`form.take`](cmd-arrange.md#form-take), [`form.wander`](cmd-arrange.md#form-wander).

## form.take

```text
form.take
```

Record a take: the scenes you go to on the map, in order, become the song's form.

See also: [`form.go`](cmd-arrange.md#form-go), [`form.wander`](cmd-arrange.md#form-wander).

## form.wander

```text
form.wander [seed=WHOLE]
```

A new form of eight sections, each a scene near the last, none twice running.

Table: Arguments of form.wander

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `seed` | whole number | No |  |  |  |

See also: [`form.go`](cmd-arrange.md#form-go), [`form.take`](cmd-arrange.md#form-take).

## place.air

```text
place.air
```

The air dulls a far track.

See also: [`place.doppler`](cmd-arrange.md#place-doppler), [`place.orbit`](cmd-arrange.md#place-orbit).

## place.doppler

```text
place.doppler
```

Distance as delay: a moving track bends in pitch.

See also: [`place.air`](cmd-arrange.md#place-air), [`place.orbit`](cmd-arrange.md#place-orbit), [`place.path`](cmd-arrange.md#place-path).

## place.orbit

```text
place.orbit
```

The track goes once round your head a pattern, where it stands now.

See also: [`place.air`](cmd-arrange.md#place-air), [`place.doppler`](cmd-arrange.md#place-doppler), [`place.path`](cmd-arrange.md#place-path), [`place.render`](cmd-arrange.md#place-render).

## place.path

```text
place.path places=LIST
```

The gesture becomes the track's motion: one round a pattern, as lanes.

Table: Arguments of place.path

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `places` | list | Yes |  |  |  |

See also: [`place.doppler`](cmd-arrange.md#place-doppler), [`place.orbit`](cmd-arrange.md#place-orbit), [`place.render`](cmd-arrange.md#place-render), [`place.reset`](cmd-arrange.md#place-reset).

## place.render

```text
place.render value=NUMBER
```

Where the track sits, round a head or wider than the speakers.

Table: Arguments of place.render

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  | OFF |  |

See also: [`place.orbit`](cmd-arrange.md#place-orbit), [`place.path`](cmd-arrange.md#place-path), [`place.reset`](cmd-arrange.md#place-reset), [`place.still`](cmd-arrange.md#place-still).

## place.reset

```text
place.reset
```

Back ahead, at two metres, PLACE off.

See also: [`place.path`](cmd-arrange.md#place-path), [`place.render`](cmd-arrange.md#place-render), [`place.still`](cmd-arrange.md#place-still), [`place.value`](cmd-arrange.md#place-value).

## place.still

```text
place.still
```

Take the track's motion away: it stays where its point is.

See also: [`place.render`](cmd-arrange.md#place-render), [`place.reset`](cmd-arrange.md#place-reset), [`place.value`](cmd-arrange.md#place-value).

## place.value

```text
place.value key=TEXT value=NUMBER
```

Around the head: 0 ahead, 90 right, -90 left, 180 behind.

Table: Arguments of place.value

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  |  |
| `value` | number | Yes | -180 to 180 |  |  |

See also: [`place.reset`](cmd-arrange.md#place-reset), [`place.still`](cmd-arrange.md#place-still).

## remix.amount

```text
remix.amount value=WHOLE
```

How hard CHOPPER cuts, from a few cuts to shredded.

Table: Arguments of remix.amount

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`remix.dice`](cmd-arrange.md#remix-dice), [`remix.edit`](cmd-arrange.md#remix-edit).

## remix.dice

```text
remix.dice
```

New seed.

See also: [`remix.amount`](cmd-arrange.md#remix-amount), [`remix.edit`](cmd-arrange.md#remix-edit), [`remix.hold`](cmd-arrange.md#remix-hold).

## remix.edit

```text
remix.edit value=WHOLE
```

How SPLICER rearranges the bar (RANDOM uses the seed).

Table: Arguments of remix.edit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`remix.amount`](cmd-arrange.md#remix-amount), [`remix.dice`](cmd-arrange.md#remix-dice), [`remix.hold`](cmd-arrange.md#remix-hold), [`remix.len`](cmd-arrange.md#remix-len).

## remix.hold

```text
remix.hold v=WHOLE
```

A pad runs its length up to the scene's end.

Table: Arguments of remix.hold

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  |  |

See also: [`remix.dice`](cmd-arrange.md#remix-dice), [`remix.edit`](cmd-arrange.md#remix-edit), [`remix.len`](cmd-arrange.md#remix-len), [`remix.mix`](cmd-arrange.md#remix-mix).

## remix.len

```text
remix.len value=WHOLE
```

How many of the scene's last bars a pad plays over.

Table: Arguments of remix.len

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`remix.edit`](cmd-arrange.md#remix-edit), [`remix.hold`](cmd-arrange.md#remix-hold), [`remix.mix`](cmd-arrange.md#remix-mix), [`remix.pad`](cmd-arrange.md#remix-pad).

## remix.mix

```text
remix.mix value=WHOLE
```

Transition wet level.

Table: Arguments of remix.mix

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`remix.hold`](cmd-arrange.md#remix-hold), [`remix.len`](cmd-arrange.md#remix-len), [`remix.pad`](cmd-arrange.md#remix-pad), [`remix.seed`](cmd-arrange.md#remix-seed).

## remix.pad

```text
remix.pad mode=TEXT [on=TRUE]
```

Transition.

Table: Arguments of remix.pad

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mode` | string | Yes |  |  |  |
| `on` | true or false | No |  |  |  |

See also: [`remix.len`](cmd-arrange.md#remix-len), [`remix.mix`](cmd-arrange.md#remix-mix), [`remix.seed`](cmd-arrange.md#remix-seed), [`remix.slice`](cmd-arrange.md#remix-slice).

## remix.seed

```text
remix.seed value=WHOLE
```

Seed for SHUFFLE, SCRATCH, AUTO, CHOPPER and SPLICER.

Table: Arguments of remix.seed

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`remix.mix`](cmd-arrange.md#remix-mix), [`remix.pad`](cmd-arrange.md#remix-pad), [`remix.slice`](cmd-arrange.md#remix-slice), [`remix.target`](cmd-arrange.md#remix-target).

## remix.slice

```text
remix.slice value=WHOLE
```

How big a slice is, for STUTTER, SHUFFLE, CHOPPER and SPLICER.

Table: Arguments of remix.slice

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`remix.pad`](cmd-arrange.md#remix-pad), [`remix.seed`](cmd-arrange.md#remix-seed), [`remix.target`](cmd-arrange.md#remix-target).

## remix.target

```text
remix.target value=WHOLE
```

The transition on the master or one track.

Table: Arguments of remix.target

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`remix.seed`](cmd-arrange.md#remix-seed), [`remix.slice`](cmd-arrange.md#remix-slice).

## scene.capture

```text
scene.capture
```

Save the playing patterns and mutes as a new scene.

See also: [`scene.color`](cmd-arrange.md#scene-color), [`scene.delete`](cmd-arrange.md#scene-delete).

## scene.color

```text
scene.color i=WHOLE
```

Give the scene the next colour.

Table: Arguments of scene.color

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`scene.capture`](cmd-arrange.md#scene-capture), [`scene.delete`](cmd-arrange.md#scene-delete), [`scene.launch`](cmd-arrange.md#scene-launch).

## scene.delete

```text
scene.delete i=WHOLE
```

Delete this scene.

Table: Arguments of scene.delete

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`scene.capture`](cmd-arrange.md#scene-capture), [`scene.color`](cmd-arrange.md#scene-color), [`scene.launch`](cmd-arrange.md#scene-launch), [`scene.newProg`](cmd-arrange.md#scene-newprog).

## scene.launch

```text
scene.launch i=WHOLE
```

Launch a scene.

Table: Arguments of scene.launch

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`scene.color`](cmd-arrange.md#scene-color), [`scene.delete`](cmd-arrange.md#scene-delete), [`scene.newProg`](cmd-arrange.md#scene-newprog), [`scene.prog`](cmd-arrange.md#scene-prog).

## scene.newProg

```text
scene.newProg k=WHOLE
```

A copy of these chords for this scene, opened on CHORDS.

Table: Arguments of scene.newProg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`scene.delete`](cmd-arrange.md#scene-delete), [`scene.launch`](cmd-arrange.md#scene-launch), [`scene.prog`](cmd-arrange.md#scene-prog), [`scene.rename`](cmd-arrange.md#scene-rename).

## scene.prog

```text
scene.prog k=WHOLE p=WHOLE
```

This scene plays.

Table: Arguments of scene.prog

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |

See also: [`scene.launch`](cmd-arrange.md#scene-launch), [`scene.newProg`](cmd-arrange.md#scene-newprog), [`scene.rename`](cmd-arrange.md#scene-rename).

## scene.rename

```text
scene.rename i=WHOLE value=TEXT
```

Rename this scene.

Table: Arguments of scene.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`scene.newProg`](cmd-arrange.md#scene-newprog), [`scene.prog`](cmd-arrange.md#scene-prog).

## section.add

```text
section.add
```

Capture the current patterns for four bars after this section. Muted tracks rest.

See also: [`section.append`](cmd-arrange.md#section-append), [`section.autoTx`](cmd-arrange.md#section-autotx).

## section.append

```text
section.append i=WHOLE
```

Scene  at the end of the song, for four bars.

Table: Arguments of section.append

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |

See also: [`section.add`](cmd-arrange.md#section-add), [`section.autoTx`](cmd-arrange.md#section-autotx), [`section.bars`](cmd-arrange.md#section-bars).

## section.autoTx

```text
section.autoTx
```

A transition into each chorus, bridge, solo and the end, by the sections' names.

See also: [`section.add`](cmd-arrange.md#section-add), [`section.append`](cmd-arrange.md#section-append), [`section.bars`](cmd-arrange.md#section-bars), [`section.copy`](cmd-arrange.md#section-copy).

## section.bars

```text
section.bars bars=WHOLE k=WHOLE
```

Set how many bars a section plays.

Table: Arguments of section.bars

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `bars` | whole number | Yes |  |  |  |
| `k` | whole number | Yes |  |  |  |

See also: [`section.append`](cmd-arrange.md#section-append), [`section.autoTx`](cmd-arrange.md#section-autotx), [`section.copy`](cmd-arrange.md#section-copy), [`section.ghost`](cmd-arrange.md#section-ghost).

## section.copy

```text
section.copy k=WHOLE [vary=WHOLE]
```

Insert a scene with the same patterns, then vary a part or rest a track.

Table: Arguments of section.copy

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `vary` | whole number | No |  |  |  |

See also: [`section.autoTx`](cmd-arrange.md#section-autotx), [`section.bars`](cmd-arrange.md#section-bars), [`section.ghost`](cmd-arrange.md#section-ghost), [`section.launch`](cmd-arrange.md#section-launch).

## section.ghost

```text
section.ghost k=WHOLE
```

Play this scene again. Both sections follow the same pattern choices.

Table: Arguments of section.ghost

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`section.bars`](cmd-arrange.md#section-bars), [`section.copy`](cmd-arrange.md#section-copy), [`section.launch`](cmd-arrange.md#section-launch), [`section.move`](cmd-arrange.md#section-move).

## section.launch

```text
section.launch k=WHOLE
```

Play the song from here.

Table: Arguments of section.launch

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`section.copy`](cmd-arrange.md#section-copy), [`section.ghost`](cmd-arrange.md#section-ghost), [`section.move`](cmd-arrange.md#section-move), [`section.pc`](cmd-arrange.md#section-pc).

## section.move

```text
section.move k=WHOLE to=WHOLE
```

Move a section along the song.

Table: Arguments of section.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `to` | whole number | Yes |  |  |  |

See also: [`section.ghost`](cmd-arrange.md#section-ghost), [`section.launch`](cmd-arrange.md#section-launch), [`section.pc`](cmd-arrange.md#section-pc), [`section.remove`](cmd-arrange.md#section-remove).

## section.pc

```text
section.pc k=WHOLE t=WHOLE v=WHOLE
```

Switch to ITS OWN SOUND where this section starts.

Table: Arguments of section.pc

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `t` | whole number | Yes |  |  |  |
| `v` | whole number | Yes |  |  |  |

See also: [`section.launch`](cmd-arrange.md#section-launch), [`section.move`](cmd-arrange.md#section-move), [`section.remove`](cmd-arrange.md#section-remove), [`section.scene`](cmd-arrange.md#section-scene).

## section.remove

```text
section.remove k=WHOLE
```

Remove the section from the song. Its scene stays.

Table: Arguments of section.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`section.move`](cmd-arrange.md#section-move), [`section.pc`](cmd-arrange.md#section-pc), [`section.scene`](cmd-arrange.md#section-scene), [`section.select`](cmd-arrange.md#section-select).

## section.scene

```text
section.scene k=WHOLE i=WHOLE [add=TRUE]
```

Play this scene here.

Table: Arguments of section.scene

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `i` | whole number | Yes |  |  |  |
| `add` | true or false | No |  |  |  |

See also: [`section.pc`](cmd-arrange.md#section-pc), [`section.remove`](cmd-arrange.md#section-remove), [`section.select`](cmd-arrange.md#section-select), [`section.transition`](cmd-arrange.md#section-transition).

## section.select

```text
section.select k=WHOLE [show=TRUE]
```

?

Table: Arguments of section.select

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `show` | true or false | No |  |  |  |

See also: [`section.remove`](cmd-arrange.md#section-remove), [`section.scene`](cmd-arrange.md#section-scene), [`section.transition`](cmd-arrange.md#section-transition), [`section.txLen`](cmd-arrange.md#section-txlen).

## section.transition

```text
section.transition k=WHOLE mode=TEXT [steps=LIST] [source=TEXT]
```

No transition in ?

Table: Arguments of section.transition

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `mode` | string | Yes |  |  |  |
| `steps` | list | No |  |  |  |
| `source` | string | No |  |  |  |

See also: [`section.scene`](cmd-arrange.md#section-scene), [`section.select`](cmd-arrange.md#section-select), [`section.txLen`](cmd-arrange.md#section-txlen), [`section.unlink`](cmd-arrange.md#section-unlink).

## section.txLen

```text
section.txLen k=WHOLE [value=WHOLE] [beat=WHOLE] [beats=WHOLE]
```

Set the duration of this transition.

Table: Arguments of section.txLen

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `value` | whole number | No |  |  |  |
| `beat` | whole number | No |  |  |  |
| `beats` | whole number | No |  |  |  |

See also: [`section.select`](cmd-arrange.md#section-select), [`section.transition`](cmd-arrange.md#section-transition), [`section.unlink`](cmd-arrange.md#section-unlink).

## section.unlink

```text
section.unlink k=WHOLE
```

Choose patterns for this section alone. Use Copy Notes to change the notes too.

Table: Arguments of section.unlink

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |

See also: [`section.transition`](cmd-arrange.md#section-transition), [`section.txLen`](cmd-arrange.md#section-txlen).
