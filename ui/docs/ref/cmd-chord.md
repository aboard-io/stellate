# Chord and progression commands

<!-- reference -->

Chord and progression commands.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`chord.add`](#chord-add) | Add a chord after this one. |
| [`chord.addBass`](#chord-addbass) | Double the root an octave below the chord. |
| [`chord.bass`](#chord-bass) | A bass note under the chord (a slash chord), or none. |
| [`chord.beats`](#chord-beats) | How many beats the chord lasts. |
| [`chord.close`](#chord-close) | Close the chord editor. |
| [`chord.deg`](#chord-deg) | The chord's degree in the song's key, or a fixed ROOT. |
| [`chord.dup`](#chord-dup) | The same chord again, after it. |
| [`chord.fifth`](#chord-fifth) | Move this chord a fifth up, a step clockwise. |
| [`chord.inv`](#chord-inv) | Which tone is lowest: root position, first, second, third inversion. |
| [`chord.move`](#chord-move) | Drag a chord to another place in the sequence. |
| [`chord.pedal`](#chord-pedal) | Take the held bass away from under this chord. |
| [`chord.q`](#chord-q) | The chord's quality: major, minor, sevenths, suspended ... |
| [`chord.remove`](#chord-remove) | Take the chord out of the sequence. |
| [`chord.root`](#chord-root) | A fixed root note (it does not follow the key). |
| [`chord.select`](#chord-select) | A chord. |
| [`chord.semitone`](#chord-semitone) | Move this chord up a semitone, its voicing with it. |
| [`chord.suggest`](#chord-suggest) | What comes next. |
| [`chord.voicing`](#chord-voicing) | Back to the voice leading: AUTO. |
| [`chord.walk`](#chord-walk) | One step on the lattice from this chord, added after it. |
| [`chords.inspect`](#chords-inspect) | Compare this key signature with the song. The song stays as it is. |
| [`chords.pick`](#chords-pick) | The sequence to edit. |
| [`chords.view`](#chords-view) | A view. |
| [`pop.close`](#pop-close) | Close. |
| [`pop.open`](#pop-open) | Open. |
| [`prog.chords`](#prog-chords) | Write every chord of the sequence at once. |
| [`prog.dup`](#prog-dup) | Copy this sequence. |
| [`prog.fifth`](#prog-fifth) | Move every chord a fifth up round the circle. |
| [`prog.keep`](#prog-keep) | The sequence as a path in the library, each chord a place, for any cube. |
| [`prog.lay`](#prog-lay) | The chords from a path: each place the nearest triad, its time the beats. |
| [`prog.library`](#prog-library) | A sequence. |
| [`prog.loop`](#prog-loop) | Hear the sequence round and round on keys. The song is not changed. |
| [`prog.new`](#prog-new) | A new chord sequence (I IV V I to start). |
| [`prog.parallel`](#prog-parallel) | Each chord major for minor and minor for major on its root. |
| [`prog.path`](#prog-path) | Set the chords from a path through the harmony cube, a chord a place. |
| [`prog.record`](#prog-record) | The triads the point passed, each held as long as the point stayed. |
| [`prog.relative`](#prog-relative) | Each chord to its relative: C to A minor, D minor to F. |
| [`prog.remove`](#prog-remove) | Delete the sequence. |
| [`prog.rename`](#prog-rename) | Rename the sequence. |
| [`prog.reverse`](#prog-reverse) | The chords in the opposite order. |
| [`prog.rotate`](#prog-rotate) | The first chord moves to the end. |
| [`prog.semitone`](#prog-semitone) | Move every chord up a semitone, pedals too. |
| [`prog.set.add`](#prog-set-add) | A sequence. |
| [`prog.set.keep`](#prog-set-keep) | Keep this sequence in a set of yours, for any song. |
| [`prog.set.remove`](#prog-set-remove) | Delete this set of yours from the library. |
| [`prog.set.rename`](#prog-set-rename) | Give this set of yours a new name. |
| [`prog.time`](#prog-time) | Every chord half as long. |
| [`prog.toArrange`](#prog-toarrange) | The scene plays this sequence. |
| [`prog.transpose`](#prog-transpose) | Every chord of the sequence a step up. |
| [`prog.wander`](#prog-wander) | Four chords walked from home by P, L, R or fifths, a new walk each press. |

## chord.add

```text
chord.add i=WHOLE p=WHOLE [chord=MAP]
```

Add a chord after this one.

Table: Arguments of chord.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |
| `chord` | map | No |  |  |  |

See also: [`chord.addBass`](cmd-chord.md#chord-addbass), [`chord.bass`](cmd-chord.md#chord-bass).

## chord.addBass

```text
chord.addBass i=WHOLE p=WHOLE [on=TRUE]
```

Double the root an octave below the chord.

Table: Arguments of chord.addBass

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |
| `on` | true or false | No |  |  |  |

See also: [`chord.add`](cmd-chord.md#chord-add), [`chord.bass`](cmd-chord.md#chord-bass), [`chord.beats`](cmd-chord.md#chord-beats).

## chord.bass

```text
chord.bass i=WHOLE p=WHOLE value=WHOLE
```

A bass note under the chord (a slash chord), or none.

Table: Arguments of chord.bass

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`chord.add`](cmd-chord.md#chord-add), [`chord.addBass`](cmd-chord.md#chord-addbass), [`chord.beats`](cmd-chord.md#chord-beats), [`chord.close`](cmd-chord.md#chord-close).

## chord.beats

```text
chord.beats [beats=WHOLE] i=WHOLE p=WHOLE [value=WHOLE]
```

How many beats the chord lasts.

Table: Arguments of chord.beats

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `beats` | whole number | No |  |  |  |
| `i` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |
| `value` | whole number | No |  |  |  |

See also: [`chord.addBass`](cmd-chord.md#chord-addbass), [`chord.bass`](cmd-chord.md#chord-bass), [`chord.close`](cmd-chord.md#chord-close), [`chord.deg`](cmd-chord.md#chord-deg).

## chord.close

```text
chord.close
```

Close the chord editor.

See also: [`chord.bass`](cmd-chord.md#chord-bass), [`chord.beats`](cmd-chord.md#chord-beats), [`chord.deg`](cmd-chord.md#chord-deg), [`chord.dup`](cmd-chord.md#chord-dup).

## chord.deg

```text
chord.deg i=WHOLE p=WHOLE value=WHOLE
```

The chord's degree in the song's key, or a fixed ROOT.

Table: Arguments of chord.deg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`chord.beats`](cmd-chord.md#chord-beats), [`chord.close`](cmd-chord.md#chord-close), [`chord.dup`](cmd-chord.md#chord-dup), [`chord.fifth`](cmd-chord.md#chord-fifth).

## chord.dup

```text
chord.dup i=WHOLE p=WHOLE
```

The same chord again, after it.

Table: Arguments of chord.dup

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |

See also: [`chord.close`](cmd-chord.md#chord-close), [`chord.deg`](cmd-chord.md#chord-deg), [`chord.fifth`](cmd-chord.md#chord-fifth), [`chord.inv`](cmd-chord.md#chord-inv).

## chord.fifth

```text
chord.fifth d=WHOLE i=WHOLE p=WHOLE
```

Move this chord a fifth up, a step clockwise.

Table: Arguments of chord.fifth

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  |  |
| `i` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |

See also: [`chord.deg`](cmd-chord.md#chord-deg), [`chord.dup`](cmd-chord.md#chord-dup), [`chord.inv`](cmd-chord.md#chord-inv), [`chord.move`](cmd-chord.md#chord-move).

## chord.inv

```text
chord.inv i=WHOLE p=WHOLE value=WHOLE
```

Which tone is lowest: root position, first, second, third inversion.

Table: Arguments of chord.inv

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`chord.dup`](cmd-chord.md#chord-dup), [`chord.fifth`](cmd-chord.md#chord-fifth), [`chord.move`](cmd-chord.md#chord-move), [`chord.pedal`](cmd-chord.md#chord-pedal).

## chord.move

```text
chord.move i=WHOLE p=WHOLE to=WHOLE
```

Drag a chord to another place in the sequence.

Table: Arguments of chord.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |
| `to` | whole number | Yes |  |  |  |

See also: [`chord.fifth`](cmd-chord.md#chord-fifth), [`chord.inv`](cmd-chord.md#chord-inv), [`chord.pedal`](cmd-chord.md#chord-pedal), [`chord.q`](cmd-chord.md#chord-q).

## chord.pedal

```text
chord.pedal i=WHOLE p=WHOLE note=TEXT|WHOLE|NULL [span=WHOLE]
```

Take the held bass away from under this chord.

Table: Arguments of chord.pedal

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |
| `note` | string or whole number or `none` | Yes |  |  |  |
| `span` | whole number | No |  |  |  |

See also: [`chord.inv`](cmd-chord.md#chord-inv), [`chord.move`](cmd-chord.md#chord-move), [`chord.q`](cmd-chord.md#chord-q), [`chord.remove`](cmd-chord.md#chord-remove).

## chord.q

```text
chord.q i=WHOLE p=WHOLE value=WHOLE
```

The chord's quality: major, minor, sevenths, suspended ...

Table: Arguments of chord.q

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`chord.move`](cmd-chord.md#chord-move), [`chord.pedal`](cmd-chord.md#chord-pedal), [`chord.remove`](cmd-chord.md#chord-remove), [`chord.root`](cmd-chord.md#chord-root).

## chord.remove

```text
chord.remove i=WHOLE p=WHOLE
```

Take the chord out of the sequence.

Table: Arguments of chord.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |

See also: [`chord.pedal`](cmd-chord.md#chord-pedal), [`chord.q`](cmd-chord.md#chord-q), [`chord.root`](cmd-chord.md#chord-root), [`chord.select`](cmd-chord.md#chord-select).

## chord.root

```text
chord.root i=WHOLE p=WHOLE value=WHOLE
```

A fixed root note (it does not follow the key).

Table: Arguments of chord.root

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |
| `value` | whole number | Yes |  |  |  |

See also: [`chord.q`](cmd-chord.md#chord-q), [`chord.remove`](cmd-chord.md#chord-remove), [`chord.select`](cmd-chord.md#chord-select), [`chord.semitone`](cmd-chord.md#chord-semitone).

## chord.select

```text
chord.select i=WHOLE p=WHOLE
```

A chord.

Table: Arguments of chord.select

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |

See also: [`chord.remove`](cmd-chord.md#chord-remove), [`chord.root`](cmd-chord.md#chord-root), [`chord.semitone`](cmd-chord.md#chord-semitone), [`chord.suggest`](cmd-chord.md#chord-suggest).

## chord.semitone

```text
chord.semitone d=WHOLE i=WHOLE p=WHOLE
```

Move this chord up a semitone, its voicing with it.

Table: Arguments of chord.semitone

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  |  |
| `i` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |

See also: [`chord.root`](cmd-chord.md#chord-root), [`chord.select`](cmd-chord.md#chord-select), [`chord.suggest`](cmd-chord.md#chord-suggest), [`chord.voicing`](cmd-chord.md#chord-voicing).

## chord.suggest

```text
chord.suggest chord=MAP i=WHOLE p=WHOLE
```

What comes next.

Table: Arguments of chord.suggest

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `chord` | map | Yes |  |  |  |
| `i` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |

See also: [`chord.select`](cmd-chord.md#chord-select), [`chord.semitone`](cmd-chord.md#chord-semitone), [`chord.voicing`](cmd-chord.md#chord-voicing), [`chord.walk`](cmd-chord.md#chord-walk).

## chord.voicing

```text
chord.voicing i=WHOLE p=WHOLE notes=LIST|NULL
```

Back to the voice leading: AUTO.

Table: Arguments of chord.voicing

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |
| `notes` | list or `none` | Yes |  |  |  |

See also: [`chord.semitone`](cmd-chord.md#chord-semitone), [`chord.suggest`](cmd-chord.md#chord-suggest), [`chord.walk`](cmd-chord.md#chord-walk).

## chord.walk

```text
chord.walk i=WHOLE move=TEXT p=WHOLE
```

One step on the lattice from this chord, added after it.

Table: Arguments of chord.walk

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `move` | string | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |

See also: [`chord.suggest`](cmd-chord.md#chord-suggest), [`chord.voicing`](cmd-chord.md#chord-voicing).

## chords.inspect

```text
chords.inspect step=WHOLE
```

Compare this key signature with the song. The song stays as it is.

Table: Arguments of chords.inspect

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes |  |  |  |

See also: [`chords.pick`](cmd-chord.md#chords-pick), [`chords.view`](cmd-chord.md#chords-view).

## chords.pick

```text
chords.pick value=WHOLE
```

The sequence to edit.

Table: Arguments of chords.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  |  |

See also: [`chords.inspect`](cmd-chord.md#chords-inspect), [`chords.view`](cmd-chord.md#chords-view).

## chords.view

```text
chords.view v=WHOLE
```

A view.

Table: Arguments of chords.view

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `v` | whole number | Yes |  |  |  |

See also: [`chords.inspect`](cmd-chord.md#chords-inspect), [`chords.pick`](cmd-chord.md#chords-pick).

## pop.close

```text
pop.close
```

Close.

See also: [`pop.open`](cmd-chord.md#pop-open).

## pop.open

```text
pop.open id=TEXT
```

Open.

Table: Arguments of pop.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  |  |

See also: [`pop.close`](cmd-chord.md#pop-close).

## prog.chords

```text
prog.chords p=WHOLE chords=LIST
```

Write every chord of the sequence at once.

Table: Arguments of prog.chords

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |
| `chords` | list | Yes |  |  |  |

See also: [`prog.dup`](cmd-chord.md#prog-dup), [`prog.fifth`](cmd-chord.md#prog-fifth).

## prog.dup

```text
prog.dup p=WHOLE
```

Copy this sequence.

Table: Arguments of prog.dup

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |

See also: [`prog.chords`](cmd-chord.md#prog-chords), [`prog.fifth`](cmd-chord.md#prog-fifth), [`prog.keep`](cmd-chord.md#prog-keep).

## prog.fifth

```text
prog.fifth d=WHOLE p=WHOLE
```

Move every chord a fifth up round the circle.

Table: Arguments of prog.fifth

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |

See also: [`prog.chords`](cmd-chord.md#prog-chords), [`prog.dup`](cmd-chord.md#prog-dup), [`prog.keep`](cmd-chord.md#prog-keep), [`prog.lay`](cmd-chord.md#prog-lay).

## prog.keep

```text
prog.keep p=WHOLE
```

The sequence as a path in the library, each chord a place, for any cube.

Table: Arguments of prog.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |

See also: [`prog.dup`](cmd-chord.md#prog-dup), [`prog.fifth`](cmd-chord.md#prog-fifth), [`prog.lay`](cmd-chord.md#prog-lay), [`prog.library`](cmd-chord.md#prog-library).

## prog.lay

```text
prog.lay p=WHOLE i=WHOLE
```

The chords from a path: each place the nearest triad, its time the beats.

Table: Arguments of prog.lay

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |
| `i` | whole number | Yes |  |  |  |

See also: [`prog.fifth`](cmd-chord.md#prog-fifth), [`prog.keep`](cmd-chord.md#prog-keep), [`prog.library`](cmd-chord.md#prog-library), [`prog.loop`](cmd-chord.md#prog-loop).

## prog.library

```text
prog.library lib=WHOLE
```

A sequence.

Table: Arguments of prog.library

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lib` | whole number | Yes |  |  |  |

See also: [`prog.keep`](cmd-chord.md#prog-keep), [`prog.lay`](cmd-chord.md#prog-lay), [`prog.loop`](cmd-chord.md#prog-loop), [`prog.new`](cmd-chord.md#prog-new).

## prog.loop

```text
prog.loop p=WHOLE
```

Hear the sequence round and round on keys. The song is not changed.

Table: Arguments of prog.loop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |

See also: [`prog.lay`](cmd-chord.md#prog-lay), [`prog.library`](cmd-chord.md#prog-library), [`prog.new`](cmd-chord.md#prog-new), [`prog.parallel`](cmd-chord.md#prog-parallel).

## prog.new

```text
prog.new
```

A new chord sequence (I IV V I to start).

See also: [`prog.library`](cmd-chord.md#prog-library), [`prog.loop`](cmd-chord.md#prog-loop), [`prog.parallel`](cmd-chord.md#prog-parallel), [`prog.path`](cmd-chord.md#prog-path).

## prog.parallel

```text
prog.parallel p=WHOLE
```

Each chord major for minor and minor for major on its root.

Table: Arguments of prog.parallel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |

See also: [`prog.loop`](cmd-chord.md#prog-loop), [`prog.new`](cmd-chord.md#prog-new), [`prog.path`](cmd-chord.md#prog-path), [`prog.record`](cmd-chord.md#prog-record).

## prog.path

```text
prog.path p=WHOLE path=LIST
```

Set the chords from a path through the harmony cube, a chord a place.

Table: Arguments of prog.path

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |
| `path` | list | Yes |  |  |  |

See also: [`prog.new`](cmd-chord.md#prog-new), [`prog.parallel`](cmd-chord.md#prog-parallel), [`prog.record`](cmd-chord.md#prog-record), [`prog.relative`](cmd-chord.md#prog-relative).

## prog.record

```text
prog.record p=WHOLE places=LIST
```

The triads the point passed, each held as long as the point stayed.

Table: Arguments of prog.record

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |
| `places` | list | Yes |  |  |  |

See also: [`prog.parallel`](cmd-chord.md#prog-parallel), [`prog.path`](cmd-chord.md#prog-path), [`prog.relative`](cmd-chord.md#prog-relative), [`prog.remove`](cmd-chord.md#prog-remove).

## prog.relative

```text
prog.relative p=WHOLE
```

Each chord to its relative: C to A minor, D minor to F.

Table: Arguments of prog.relative

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |

See also: [`prog.path`](cmd-chord.md#prog-path), [`prog.record`](cmd-chord.md#prog-record), [`prog.remove`](cmd-chord.md#prog-remove), [`prog.rename`](cmd-chord.md#prog-rename).

## prog.remove

```text
prog.remove p=WHOLE
```

Delete the sequence.

Table: Arguments of prog.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |

See also: [`prog.record`](cmd-chord.md#prog-record), [`prog.relative`](cmd-chord.md#prog-relative), [`prog.rename`](cmd-chord.md#prog-rename), [`prog.reverse`](cmd-chord.md#prog-reverse).

## prog.rename

```text
prog.rename p=WHOLE value=TEXT
```

Rename the sequence.

Table: Arguments of prog.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`prog.relative`](cmd-chord.md#prog-relative), [`prog.remove`](cmd-chord.md#prog-remove), [`prog.reverse`](cmd-chord.md#prog-reverse), [`prog.rotate`](cmd-chord.md#prog-rotate).

## prog.reverse

```text
prog.reverse p=WHOLE
```

The chords in the opposite order.

Table: Arguments of prog.reverse

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |

See also: [`prog.remove`](cmd-chord.md#prog-remove), [`prog.rename`](cmd-chord.md#prog-rename), [`prog.rotate`](cmd-chord.md#prog-rotate), [`prog.semitone`](cmd-chord.md#prog-semitone).

## prog.rotate

```text
prog.rotate d=WHOLE p=WHOLE
```

The first chord moves to the end.

Table: Arguments of prog.rotate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |

See also: [`prog.rename`](cmd-chord.md#prog-rename), [`prog.reverse`](cmd-chord.md#prog-reverse), [`prog.semitone`](cmd-chord.md#prog-semitone), [`prog.set.add`](cmd-chord.md#prog-set-add).

## prog.semitone

```text
prog.semitone d=WHOLE p=WHOLE
```

Move every chord up a semitone, pedals too.

Table: Arguments of prog.semitone

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |

See also: [`prog.reverse`](cmd-chord.md#prog-reverse), [`prog.rotate`](cmd-chord.md#prog-rotate), [`prog.set.add`](cmd-chord.md#prog-set-add), [`prog.set.keep`](cmd-chord.md#prog-set-keep).

## prog.set.add

```text
prog.set.add i=WHOLE set=TEXT [scene=WHOLE]
```

A sequence.

Table: Arguments of prog.set.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | Yes |  |  |  |
| `set` | string | Yes |  |  |  |
| `scene` | whole number | No |  |  |  |

See also: [`prog.set.keep`](cmd-chord.md#prog-set-keep), [`prog.set.remove`](cmd-chord.md#prog-set-remove).

## prog.set.keep

```text
prog.set.keep p=WHOLE [set=TEXT]
```

Keep this sequence in a set of yours, for any song.

Table: Arguments of prog.set.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |
| `set` | string | No |  |  |  |

See also: [`prog.set.add`](cmd-chord.md#prog-set-add), [`prog.set.remove`](cmd-chord.md#prog-set-remove), [`prog.set.rename`](cmd-chord.md#prog-set-rename).

## prog.set.remove

```text
prog.set.remove [i=WHOLE] set=TEXT
```

Delete this set of yours from the library.

Table: Arguments of prog.set.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | No |  |  |  |
| `set` | string | Yes |  |  |  |

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

See also: [`prog.set.add`](cmd-chord.md#prog-set-add), [`prog.set.keep`](cmd-chord.md#prog-set-keep), [`prog.set.rename`](cmd-chord.md#prog-set-rename).

## prog.set.rename

```text
prog.set.rename [i=WHOLE] set=TEXT value=TEXT
```

Give this set of yours a new name.

Table: Arguments of prog.set.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `i` | whole number | No |  |  |  |
| `set` | string | Yes |  |  |  |
| `value` | string | Yes |  |  |  |

See also: [`prog.set.keep`](cmd-chord.md#prog-set-keep), [`prog.set.remove`](cmd-chord.md#prog-set-remove).

## prog.time

```text
prog.time how=TEXT p=WHOLE
```

Every chord half as long.

Table: Arguments of prog.time

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `how` | string | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |

See also: [`prog.set.remove`](cmd-chord.md#prog-set-remove), [`prog.set.rename`](cmd-chord.md#prog-set-rename), [`prog.toArrange`](cmd-chord.md#prog-toarrange), [`prog.transpose`](cmd-chord.md#prog-transpose).

## prog.toArrange

```text
prog.toArrange k=WHOLE p=WHOLE
```

The scene plays this sequence.

Table: Arguments of prog.toArrange

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `k` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |

See also: [`prog.set.rename`](cmd-chord.md#prog-set-rename), [`prog.time`](cmd-chord.md#prog-time), [`prog.transpose`](cmd-chord.md#prog-transpose), [`prog.wander`](cmd-chord.md#prog-wander).

## prog.transpose

```text
prog.transpose d=WHOLE p=WHOLE
```

Every chord of the sequence a step up.

Table: Arguments of prog.transpose

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `d` | whole number | Yes |  |  |  |
| `p` | whole number | Yes |  |  |  |

See also: [`prog.time`](cmd-chord.md#prog-time), [`prog.toArrange`](cmd-chord.md#prog-toarrange), [`prog.wander`](cmd-chord.md#prog-wander).

## prog.wander

```text
prog.wander p=WHOLE [seed=WHOLE]
```

Four chords walked from home by P, L, R or fifths, a new walk each press.

Table: Arguments of prog.wander

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `p` | whole number | Yes |  |  |  |
| `seed` | whole number | No |  |  |  |

See also: [`prog.toArrange`](cmd-chord.md#prog-toarrange), [`prog.transpose`](cmd-chord.md#prog-transpose).
