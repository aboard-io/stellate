# Chord and progression commands

<!-- reference -->

A chord sequence is a list of chords with a length for each one. These commands write sequences, change their chords, and choose which scenes play them. Tracks that follow the chords change their notes with the sequence.

A song holds up to 64 sequences, and a sequence holds up to 512 chords. Both are counted from 0. A new song has one sequence, `p=0`, with four chords of 8 beats: `i VI III VII`.

A chord is a map with these keys:

| Key | Meaning |
| --- | --- |
| `deg` | The step of the scale as a Roman numeral, from `"I"` to `"VII"`. The chord follows the key of the song. |
| `root` | The name of a note, such as `"F"`. Give it in place of `deg` for a chord that does not follow the key. |
| `q` | The quality, such as `"MIN"` or `"MAJ7"`. |
| `inv` | The inversion, from 0 to 3. |
| `bass` | The name of a separate bass note, such as `"C"`. |
| `beats` | The length in beats, from 1 to 64. |
| `pedal` | The name of a bass note that is held under the chord. |

A scene plays one sequence. Use `prog.toArrange` or `scene.prog` to choose it. How a track follows the chords is set by the track, not here.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`chord.add`](#chord-add) | Adds a chord after another one in the sequence. |
| [`chord.addBass`](#chord-addbass) | Adds the root of a chord below it as a bass note, or takes the bass note out. |
| [`chord.bass`](#chord-bass) | Puts a different note in the bass of a chord, as in C/G. |
| [`chord.beats`](#chord-beats) | Sets how long a chord lasts. |
| [`chord.deg`](#chord-deg) | Sets a chord to a step of the scale, from `I` to `VII`. |
| [`chord.duplicate`](#chord-duplicate) | Copies a chord and puts the copy after it. |
| [`chord.fifth`](#chord-fifth) | Moves one chord a step round the circle of fifths. |
| [`chord.inv`](#chord-inv) | Sets the inversion of a chord: which of its notes is the lowest. |
| [`chord.invert`](#chord-invert) | Turns a chord to its next inversion up or down, in the order of the lowest note, as it lies after the chord before it. |
| [`chord.kind`](#chord-kind) | Make the chord any kind there is: by its symbol, or by its notes over the root. |
| [`chord.line`](#chord-line) | Moves the change between a chord and the next one. |
| [`chord.move`](#chord-move) | Moves a chord to another place in the sequence. |
| [`chord.pedal`](#chord-pedal) | Holds one bass note under a chord and the chords after it. |
| [`chord.q`](#chord-q) | Sets the quality of a chord: major, minor, a seventh and so on. |
| [`chord.remove`](#chord-remove) | Takes a chord out of the sequence. |
| [`chord.root`](#chord-root) | Sets the root of a chord to a fixed note. |
| [`chord.semitone`](#chord-semitone) | Moves one chord up or down a semitone. |
| [`chord.split`](#chord-split) | Splits a chord into two of the same. |
| [`chord.suggest`](#chord-suggest) | Adds a chord after another one, as a click on a suggested chord does. |
| [`chord.triad`](#chord-triad) | Makes a chord of a sequence a triad on a root: major, or minor with `minor`. |
| [`chord.voicing`](#chord-voicing) | Sets the exact notes of a chord. |
| [`chord.walk`](#chord-walk) | Adds a chord that shares notes with the one it follows, so the change is smooth. |
| [`prog.chords`](#prog-chords) | Replaces all the chords of a sequence. |
| [`prog.duplicate`](#prog-duplicate) | Copies a sequence and adds the copy to the song. |
| [`prog.fifth`](#prog-fifth) | Moves every chord of a sequence a step round the circle of fifths. |
| [`prog.find`](#prog-find) | Replace the chords of each scene from the notes in the song. For an unpadded pickup, give its length in quarter notes. |
| [`prog.keep`](#prog-keep) | Saves the chords of a sequence as a path in the song. |
| [`prog.lay`](#prog-lay) | Replaces the chords of a sequence with a path that the song keeps. |
| [`prog.library`](#prog-library) | Adds a sequence from the list of common ones. |
| [`prog.loop`](#prog-loop) | Plays a sequence in a loop on a keyboard sound, or stops it. |
| [`prog.new`](#prog-new) | Adds a sequence with the chords `I IV V I`, 4 beats each. |
| [`prog.parallel`](#prog-parallel) | Changes each major chord to minor and each minor chord to major, on the same root. |
| [`prog.path`](#prog-path) | Writes the sequence from a path through the cube of chords. |
| [`prog.record`](#prog-record) | Writes the sequence from a movement recorded in the cube of chords. |
| [`prog.relative`](#prog-relative) | Changes each major chord to its relative minor, and each minor chord to its relative major. |
| [`prog.remove`](#prog-remove) | Deletes a sequence. |
| [`prog.rename`](#prog-rename) | Names a sequence. |
| [`prog.reverse`](#prog-reverse) | Puts the chords of a sequence in the opposite order. |
| [`prog.rotate`](#prog-rotate) | Moves the chord at one end of a sequence to the other end. |
| [`prog.semitone`](#prog-semitone) | Moves every chord of a sequence up or down a semitone. |
| [`prog.set.add`](#prog-set-add) | Adds a sequence from a set to the song. |
| [`prog.set.keep`](#prog-set-keep) | Saves a sequence in a set of your own, for use in other songs. |
| [`prog.set.remove`](#prog-set-remove) | Deletes a sequence from a set of your own, or the whole set. |
| [`prog.set.rename`](#prog-set-rename) | Names a sequence in a set of your own, or names the set. |
| [`prog.smooth`](#prog-smooth) | Turns the chords of a sequence so that the bass moves as little as it can. |
| [`prog.time`](#prog-time) | Makes a sequence play twice as fast or twice as slow by changing the length of every chord. |
| [`prog.toArrange`](#prog-toarrange) | Makes one scene, or every scene, play a sequence. |
| [`prog.transpose`](#prog-transpose) | Moves every chord of a sequence up or down the scale. |
| [`prog.wander`](#prog-wander) | Writes four chords by a random walk from the home chord, each sharing notes with the last. |
| [`prog.write`](#prog-write) | Type a chord progression, one chord a bar. Put bar lines between bars to fit more in one. |

## chord.add

```text
chord.add after=WHOLE progression=WHOLE [chord=MAP]
```

Adds a chord after another one in the sequence.

Table: Arguments of chord.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `after` | whole number | Yes |  |  | The chord to add after, counted from 0. The value -1 adds at the start. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |
| `chord` | map | No |  |  | The chord to add, as a map with the keys in the table above. Without it, the command adds a chord that suits this place. |

```spl alone
prog.write text="C Am F G"
chord.add progression=0 after=3 chord={deg: "V", q: "7", beats: 4}
```

```result
song.prog.text: was "C Am F G", now "C Am F G V7"
song.progs[0].chords length: was 4, now 5
```

See also: [`chord.suggest`](cmd-chord.md#chord-suggest), [`chord.duplicate`](cmd-chord.md#chord-duplicate), [`chord.remove`](cmd-chord.md#chord-remove), [`prog.chords`](cmd-chord.md#prog-chords).

## chord.addBass

```text
chord.addBass chord=WHOLE progression=WHOLE [on=TRUE]
```

Adds the root of a chord below it as a bass note, or takes the bass note out.

Table: Arguments of chord.addBass

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `chord` | whole number | Yes |  |  | The chord in the sequence, counted from 0. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |
| `on` | true or false | No |  |  | Whether the chord has the bass note. Without it, the command changes from one to the other. |

```spl alone
prog.write text="C Am F G"
chord.addBass progression=0 chord=0 on=true
```

```result
song.progs[0].chords[0].addBass: added 1
```

See also: [`chord.bass`](cmd-chord.md#chord-bass), [`chord.pedal`](cmd-chord.md#chord-pedal).

## chord.bass

```text
chord.bass chord=WHOLE progression=WHOLE value=WHOLE
```

Puts a different note in the bass of a chord, as in C/G.

Table: Arguments of chord.bass

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `chord` | whole number | Yes |  |  | The chord in the sequence, counted from 0. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |
| `value` | whole number | Yes |  |  | The bass note in semitones above C, or -1 for no separate bass note. |

```spl alone
prog.write text="C Am F G"
chord.bass progression=0 chord=1 value=7
```

```result
song.prog.text: was "C Am F G", now "C Am/G F G"
song.progs[0].chords[1].bass: added "G"
```

See also: [`chord.addBass`](cmd-chord.md#chord-addbass), [`chord.pedal`](cmd-chord.md#chord-pedal), [`chord.inv`](cmd-chord.md#chord-inv).

## chord.beats

```text
chord.beats [beats=NUMBER] chord=WHOLE progression=WHOLE [value=NUMBER]
```

Sets how long a chord lasts. The sequence gets longer or shorter, because the other chords keep their lengths.

Table: Arguments of chord.beats

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `beats` | number | No |  |  | The length in beats, from 1 to 64. Use this or `value`. |
| `chord` | whole number | Yes |  |  | The chord in the sequence, counted from 0. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |
| `value` | number | No |  |  | The same length in beats. If both are given, `value` is used. |

```spl alone
prog.write text="C Am F G"
chord.beats progression=0 chord=0 beats=4
chord.beats progression=0 chord=1 beats=4
```

The song does not change.

See also: [`prog.time`](cmd-chord.md#prog-time), [`chord.add`](cmd-chord.md#chord-add).

## chord.deg

```text
chord.deg chord=WHOLE progression=WHOLE value=WHOLE
```

Sets a chord to a step of the scale, from `I` to `VII`. The chord then follows the key of the song.

Table: Arguments of chord.deg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `chord` | whole number | Yes |  |  | The chord in the sequence, counted from 0. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |
| `value` | whole number | Yes |  |  | The step: 0 is `I` and 6 is `VII`. The value 7 is ROOT, which keeps the root as it sounds now and stops it following the key. |

```spl alone
prog.write text="C Am F G"
chord.deg progression=0 chord=1 value=3
say song.progs[0].chords[1].deg
```

```result
IV
```

See also: [`chord.root`](cmd-chord.md#chord-root), [`chord.q`](cmd-chord.md#chord-q), [`prog.transpose`](cmd-chord.md#prog-transpose).

## chord.duplicate

```text
chord.duplicate chord=WHOLE progression=WHOLE
```

Copies a chord and puts the copy after it.

Table: Arguments of chord.duplicate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `chord` | whole number | Yes |  |  | The chord in the sequence, counted from 0. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

```spl alone
prog.write text="C Am F G"
chord.duplicate progression=0 chord=0
```

```result
song.prog.text: was "C Am F G", now "C C Am F G"
song.progs[0].chords length: was 4, now 5
```

See also: [`chord.add`](cmd-chord.md#chord-add), [`chord.move`](cmd-chord.md#chord-move), [`prog.duplicate`](cmd-chord.md#prog-duplicate).

## chord.fifth

```text
chord.fifth by=WHOLE chord=WHOLE progression=WHOLE
```

Moves one chord a step round the circle of fifths.

Table: Arguments of chord.fifth

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  | The direction: a negative number is down a fifth, and any other is up a fifth. |
| `chord` | whole number | Yes |  |  | The chord in the sequence, counted from 0. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

```spl alone
prog.write text="C Am F G"
chord.fifth progression=0 chord=2 by=1
```

```result
song.prog.text: was "C Am F G", now "C Am C G"
song.progs[0].chords[2].root: was "F", now "C"
```

See also: [`prog.fifth`](cmd-chord.md#prog-fifth), [`chord.semitone`](cmd-chord.md#chord-semitone), [`chord.walk`](cmd-chord.md#chord-walk).

## chord.inv

```text
chord.inv chord=WHOLE progression=WHOLE value=WHOLE
```

Sets the inversion of a chord: which of its notes is the lowest.

Table: Arguments of chord.inv

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `chord` | whole number | Yes |  |  | The chord in the sequence, counted from 0. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |
| `value` | whole number | Yes |  |  | The inversion. 0 has the root at the bottom, 1 the third, 2 the fifth and 3 the seventh. |

```spl alone
prog.write text="C Am F G"
chord.inv progression=0 chord=1 value=1
```

```result
song.progs[0].chords[1].inv: was 0, now 1
```

See also: [`chord.bass`](cmd-chord.md#chord-bass), [`chord.voicing`](cmd-chord.md#chord-voicing), [`chord.q`](cmd-chord.md#chord-q).

## chord.invert

```text
chord.invert by=WHOLE chord=WHOLE progression=WHOLE
```

Turns a chord to its next inversion up or down, in the order of the lowest note, as it lies after the chord before it. At the end of the row it does nothing.

Table: Arguments of chord.invert

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  | 1 is up and -1 is down. |
| `chord` | whole number | Yes |  |  | The chord in the sequence, counted from 0. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

```spl alone
prog.write text="C Am F G"
chord.inv progression=0 chord=1 value=0
chord.invert progression=0 chord=1 by=1
```

```result
song.progs[0].chords[1].inv: was 0, now 1
```

See also: [`chord.inv`](cmd-chord.md#chord-inv), [`prog.smooth`](cmd-chord.md#prog-smooth).

## chord.kind

```text
chord.kind chord=WHOLE progression=WHOLE kind=TEXT
```

Make the chord any kind there is: by its symbol, or by its notes over the root.

Table: Arguments of chord.kind

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `chord` | whole number | Yes |  |  | The chord in the sequence, counted from 0. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |
| `kind` | string | Yes |  |  |  |

See also: [`chord.inv`](cmd-chord.md#chord-inv), [`chord.invert`](cmd-chord.md#chord-invert), [`chord.line`](cmd-chord.md#chord-line), [`chord.move`](cmd-chord.md#chord-move).

## chord.line

```text
chord.line at=NUMBER chord=WHOLE progression=WHOLE
```

Moves the change between a chord and the next one. One gets longer, the other gets shorter, and the rest stay on their bars. After the last chord, it sets where the sequence ends.

Table: Arguments of chord.line

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `at` | number | Yes |  |  | Where the change goes, in beats from the start of the sequence. Thirds of a beat are kept exactly. At the far end of either chord, that chord is removed. |
| `chord` | whole number | Yes |  |  | The chord before the change, counted from 0. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

```spl alone
prog.write progression=0 text="C Am F G"
chord.line progression=0 chord=1 at=6.667
```

```result
song.progs[0].chords[1].beats: was 4, now 2.6667
song.progs[0].chords[2].beats: was 4, now 5.3333
```

See also: [`chord.beats`](cmd-chord.md#chord-beats), [`chord.split`](cmd-chord.md#chord-split).

## chord.move

```text
chord.move chord=WHOLE progression=WHOLE to=WHOLE
```

Moves a chord to another place in the sequence.

Table: Arguments of chord.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `chord` | whole number | Yes |  |  | The chord in the sequence, counted from 0. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |
| `to` | whole number | Yes |  |  | The new place, counted from 0. It must not be the place the chord is in now. |

```spl alone
prog.write text="C Am F G"
chord.move progression=0 chord=3 to=1
```

```result
song.prog.text: was "C Am F G", now "C G Am F"
song.progs[0].chords[1].root: was "A", now "G"
song.progs[0].chords[1].q: was "MIN", now "MAJ"
song.progs[0].chords[2].root: was "F", now "A"
and 2 more changes
```

See also: [`prog.reverse`](cmd-chord.md#prog-reverse), [`prog.rotate`](cmd-chord.md#prog-rotate), [`chord.duplicate`](cmd-chord.md#chord-duplicate).

## chord.pedal

```text
chord.pedal chord=WHOLE progression=WHOLE note=TEXT|WHOLE|NULL [span=WHOLE]
```

Holds one bass note under a chord and the chords after it.

Table: Arguments of chord.pedal

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `chord` | whole number | Yes |  |  | The chord in the sequence, counted from 0. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |
| `note` | string or whole number or `none` | Yes |  |  | The note, by name such as `"C"` or in semitones above C from 0 to 11. The value `none` takes the pedal out. |
| `span` | whole number | No |  |  | The number of chords that the note lasts for. Without it, a pedal that is already there keeps its length, and a new one lasts 1 chord. |

```spl alone
prog.write text="C Am F G"
chord.pedal progression=0 chord=0 note="C" span=4
```

```result
song.progs[0].chords[0].pedal: added {"note":"C","span":4}
```

See also: [`chord.bass`](cmd-chord.md#chord-bass), [`chord.addBass`](cmd-chord.md#chord-addbass).

## chord.q

```text
chord.q chord=WHOLE progression=WHOLE value=WHOLE
```

Sets the quality of a chord: major, minor, a seventh and so on.

Table: Arguments of chord.q

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `chord` | whole number | Yes |  |  | The chord in the sequence, counted from 0. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |
| `value` | whole number | Yes |  |  | The quality, by name or by its place in the list. |

```spl alone
prog.write text="C Am F G"
chord.q progression=0 chord=0 value="MIN9"
chord.q progression=0 chord=1 value="MAJ7"
```

```result
song.prog.text: was "Cm9 Am F G", now "Cm9 Amaj7 F G"
song.progs[0].chords[1].q: was "MIN", now "MAJ7"
```

See also: [`chord.deg`](cmd-chord.md#chord-deg), [`chord.inv`](cmd-chord.md#chord-inv), [`chords`](lib-classics.md#chords).

## chord.remove

```text
chord.remove [fill=TRUE] chord=WHOLE progression=WHOLE
```

Takes a chord out of the sequence. The chords after it move earlier, unless `fill` is on.

Table: Arguments of chord.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `fill` | true or false | No |  |  | When on, the chord before it lasts longer, so the rest stay on their bars. If it is the first chord, the next one begins earlier. |
| `chord` | whole number | Yes |  |  | The chord in the sequence, counted from 0. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

```spl alone
prog.write text="C Am F G"
chord.remove progression=0 chord=1 fill=true
```

```result
song.prog.text: was "C Am F G", now "C F G"
song.prog.bars: was 1, now 2
song.progs[0].chords length: was 4, now 3
```

See also: [`chord.add`](cmd-chord.md#chord-add), [`prog.remove`](cmd-chord.md#prog-remove).

## chord.root

```text
chord.root chord=WHOLE progression=WHOLE value=WHOLE
```

Sets the root of a chord to a fixed note. The chord no longer follows the key of the song.

Table: Arguments of chord.root

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `chord` | whole number | Yes |  |  | The chord in the sequence, counted from 0. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |
| `value` | whole number | Yes |  |  | The note, in semitones above C or by name, such as `"F"`. |

```spl alone
prog.write text="C Am F G"
chord.root progression=0 chord=3 value="F"
```

```result
song.prog.text: was "C Am F G", now "C Am F F"
song.progs[0].chords[3].root: was "G", now "F"
```

See also: [`chord.deg`](cmd-chord.md#chord-deg), [`chord.bass`](cmd-chord.md#chord-bass), [`chord.semitone`](cmd-chord.md#chord-semitone).

## chord.semitone

```text
chord.semitone by=WHOLE chord=WHOLE progression=WHOLE
```

Moves one chord up or down a semitone.

Table: Arguments of chord.semitone

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  | The direction: a negative number is down, and any other is up. The chord moves 1 semitone each time. |
| `chord` | whole number | Yes |  |  | The chord in the sequence, counted from 0. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

```spl alone
prog.write text="C Am F G"
chord.semitone progression=0 chord=1 by=1
```

```result
song.prog.text: was "C Am F G", now "C Bbm F G"
song.progs[0].chords[1].root: was "A", now "Bb"
```

See also: [`prog.semitone`](cmd-chord.md#prog-semitone), [`chord.fifth`](cmd-chord.md#chord-fifth), [`chord.root`](cmd-chord.md#chord-root).

## chord.split

```text
chord.split [at=NUMBER] chord=WHOLE progression=WHOLE
```

Splits a chord into two of the same. The sequence stays the same length.

Table: Arguments of chord.split

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `at` | number | No |  |  | Where the second one begins, in beats from the start of the sequence. Without it, the split is at the beat nearest the middle. |
| `chord` | whole number | Yes |  |  | The chord to split, counted from 0. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

```spl alone
prog.write progression=0 text="C Am F G"
chord.split progression=0 chord=2 at=11
```

```result
song.prog.text: was "C Am F G", now "C Am F F G"
song.progs[0].chords length: was 4, now 5
```

See also: [`chord.line`](cmd-chord.md#chord-line), [`chord.duplicate`](cmd-chord.md#chord-duplicate).

## chord.suggest

```text
chord.suggest chord=MAP after=WHOLE progression=WHOLE
```

Adds a chord after another one, as a click on a suggested chord does. A script can give any chord.

Table: Arguments of chord.suggest

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `chord` | map | Yes |  |  | The chord to add, as a map with the keys in the table above. |
| `after` | whole number | Yes |  |  | The chord to add after, counted from 0. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

```spl alone
prog.write text="C Am F G"
chord.suggest progression=0 after=0 chord={deg: "IV", q: "MIN", beats: 4}
```

```result
song.prog.text: was "C Am F G", now "C iv Am F G"
song.progs[0].chords length: was 4, now 5
```

See also: [`chord.add`](cmd-chord.md#chord-add), [`chord.walk`](cmd-chord.md#chord-walk).

## chord.triad

```text
chord.triad chord=WHOLE [minor=TRUE] progression=WHOLE root=WHOLE
```

Makes a chord of a sequence a triad on a root: major, or minor with `minor`. The length of the chord stays.

Table: Arguments of chord.triad

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `chord` | whole number | Yes |  |  | The chord in the sequence, counted from 0. |
| `minor` | true or false | No |  |  | `true` makes a minor triad. Without it, a major one. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |
| `root` | whole number | Yes | 0 to 11 |  | The root, in semitones above C: 0 is C and 11 is B. |

Needs: a chord of a sequence. Changes: the chord in the sequence.

Errors: `chord.triad REFUSED` when `pc` is not 0 to 11.

> **Note:** The chord is set against the key of the song, so it follows when the key changes. A pedal and an added bass that the chord had stay.

```spl alone
prog.write text="C Am F G"
chord.triad progression=0 chord=0 root=3 minor=true
say song.progs[0].chords[0]
```

```result
{deg: "III", q: "MIN", inv: 0, beats: 4}
```

See also: [`chord.add`](cmd-chord.md#chord-add), [`chord.deg`](cmd-chord.md#chord-deg).

## chord.voicing

```text
chord.voicing chord=WHOLE progression=WHOLE notes=LIST|NULL
```

Sets the exact notes of a chord. They are stored as distances from the root, so they move with the chord.

Table: Arguments of chord.voicing

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `chord` | whole number | Yes |  |  | The chord in the sequence, counted from 0. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |
| `notes` | list or `none` | Yes |  |  | A list of 1 to 8 key numbers from 0 to 127, where 60 is middle C. The value `none` goes back to the usual notes of the chord. |

```spl alone
prog.write text="C Am F G"
chord.voicing progression=0 chord=0 notes=[48, 55, 63, 70]
```

```result
song.progs[0].chords[0].voicing: added [-12,-5,3,10]
```

See also: [`chord.inv`](cmd-chord.md#chord-inv), [`chord.q`](cmd-chord.md#chord-q).

## chord.walk

```text
chord.walk chord=WHOLE move=TEXT progression=WHOLE
```

Adds a chord that shares notes with the one it follows, so the change is smooth. The new chord lasts 4 beats.

Table: Arguments of chord.walk

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `chord` | whole number | Yes |  |  | The chord to start from, counted from 0. The new chord goes after it. |
| `move` | string | Yes |  |  | The change: `"P"`, `"L"` and `"R"` keep two notes, and `"UP"` and `"DOWN"` move by a fifth and keep one. P changes major to minor on the same root, L goes to the chord a major third away, and R goes to the relative chord. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

```spl alone
prog.write text="C Am F G"
chord.walk progression=0 chord=3 move="R"
chord.walk progression=0 chord=4 move="L"
```

```result
song.prog.text: was "C Am F G Em", now "C Am F G Em C"
song.progs[0].chords length: was 5, now 6
```

See also: [`prog.wander`](cmd-chord.md#prog-wander), [`prog.path`](cmd-chord.md#prog-path), [Wave cubes](../cubes.md).

## prog.chords

```text
prog.chords progression=WHOLE chords=LIST
```

Replaces all the chords of a sequence.

Table: Arguments of prog.chords

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |
| `chords` | list | Yes |  |  | A list of chords, each a map with the keys in the table above. |

```spl alone
prog.chords progression=0 chords=[{deg: "II", q: "M7", beats: 4}, {deg: "V", q: "7", beats: 4}, {deg: "I", q: "MAJ7", beats: 8}]
```

```result
song.prog.text: was "", now "ii7 V7 Imaj7"
song.prog.bars: was 2, now 1
song.progs[0].chords length: was 0, now 3
```

See also: [`chord.add`](cmd-chord.md#chord-add), [`prog.path`](cmd-chord.md#prog-path), [`chords`](lib-classics.md#chords).

## prog.duplicate

```text
prog.duplicate progression=WHOLE
```

Copies a sequence and adds the copy to the song.

Table: Arguments of prog.duplicate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

```spl alone
prog.write text="C Am F G"
prog.duplicate progression=0
prog.reverse progression=1
```

```result
song.progs[1].chords[0].root: was "C", now "G"
song.progs[1].chords[1].root: was "A", now "F"
song.progs[1].chords[1].q: was "MIN", now "MAJ"
song.progs[1].chords[2].root: was "F", now "A"
and 2 more changes
```

See also: [`prog.new`](cmd-chord.md#prog-new), [`prog.remove`](cmd-chord.md#prog-remove), [`chord.duplicate`](cmd-chord.md#chord-duplicate).

## prog.fifth

```text
prog.fifth by=WHOLE progression=WHOLE
```

Moves every chord of a sequence a step round the circle of fifths.

Table: Arguments of prog.fifth

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  | The direction: a negative number is down a fifth, and any other is up a fifth. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

```spl alone
prog.write text="C Am F G"
prog.fifth progression=0 by=-1
```

```result
song.prog.text: was "C Am F G", now "F Dm Bb C"
song.progs[0].chords[0].root: was "C", now "F"
song.progs[0].chords[1].root: was "A", now "D"
song.progs[0].chords[2].root: was "F", now "Bb"
and 1 more changes
```

See also: [`prog.semitone`](cmd-chord.md#prog-semitone), [`chord.fifth`](cmd-chord.md#chord-fifth).

## prog.find

```text
prog.find [pickup=NUMBER]
```

Replace the chords of each scene from the notes in the song. For an unpadded pickup, give its length in quarter notes.

Table: Arguments of prog.find

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pickup` | number | No |  |  |  |

See also: [`prog.duplicate`](cmd-chord.md#prog-duplicate), [`prog.fifth`](cmd-chord.md#prog-fifth), [`prog.keep`](cmd-chord.md#prog-keep), [`prog.lay`](cmd-chord.md#prog-lay).

## prog.keep

```text
prog.keep progression=WHOLE
```

Saves the chords of a sequence as a path in the song. The path has the name of the sequence, and `prog.lay` puts it on another one.

Table: Arguments of prog.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

Changes: the song's list of paths.

Errors: The song has 32 paths, which is the most it holds.

```spl alone
prog.write text="C Am F G"
prog.keep progression=0
say song.paths[0].name
```

```result
CHORDS
```

See also: [`prog.lay`](cmd-chord.md#prog-lay), [`prog.path`](cmd-chord.md#prog-path), [Wave cubes](../cubes.md).

## prog.lay

```text
prog.lay progression=WHOLE path=WHOLE
```

Replaces the chords of a sequence with a path that the song keeps.

Table: Arguments of prog.lay

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |
| `path` | whole number | Yes |  |  | The path in the song's list, counted from 0. |

Needs: a path in the song. Save one with `prog.keep`.

```spl alone
prog.write text="C Am F G"
prog.keep progression=0
prog.new
prog.lay progression=1 path=0
```

```result
song.progs[1].chords[1].deg: was "IV", now "bVII"
song.progs[1].chords[1].q: was "MAJ", now "MIN"
song.progs[1].chords[2].deg: was "V", now "IV"
song.progs[1].chords[3].deg: was "I", now "V"
```

See also: [`prog.keep`](cmd-chord.md#prog-keep), [`prog.path`](cmd-chord.md#prog-path).

## prog.library

```text
prog.library sequence=WHOLE
```

Adds a sequence from the list of common ones. In a song made from a genre, the sequences of that genre come first in the list.

Table: Arguments of prog.library

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sequence` | whole number | Yes |  |  | The place in the list, counted from 0. In a new song, 2 is `ii V I`. |

```spl alone
prog.library sequence=2
say song.progs[1].name
```

```result
ii V I
```

See also: [`prog.set.add`](cmd-chord.md#prog-set-add), [`prog.new`](cmd-chord.md#prog-new), [Genres and the composer](../genres.md).

## prog.loop

```text
prog.loop progression=WHOLE
```

Plays a sequence in a loop on a keyboard sound, or stops it. The song stays as it is.

Table: Arguments of prog.loop

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

```spl alone
prog.write text="C Am F G"
prog.loop progression=0
```

The song does not change.

See also: [`transport.play`](cmd-transport.md#transport-play).

## prog.new

```text
prog.new
```

Adds a sequence with the chords `I IV V I`, 4 beats each.

Errors: The song has 64 sequences, which is the most it holds.

```spl alone
prog.new
say len(song.progs)
```

```result
2
```

See also: [`prog.library`](cmd-chord.md#prog-library), [`prog.duplicate`](cmd-chord.md#prog-duplicate), [`prog.chords`](cmd-chord.md#prog-chords), [`prog.toArrange`](cmd-chord.md#prog-toarrange).

## prog.parallel

```text
prog.parallel progression=WHOLE
```

Changes each major chord to minor and each minor chord to major, on the same root. C major becomes C minor.

Table: Arguments of prog.parallel

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

```spl alone
prog.write text="C Am F G"
prog.parallel progression=0
```

```result
song.prog.text: was "C Am F G", now "Cm A Fm Gm"
song.progs[0].chords[0].q: was "MAJ", now "MIN"
song.progs[0].chords[1].q: was "MIN", now "MAJ"
song.progs[0].chords[2].q: was "MAJ", now "MIN"
and 1 more changes
```

See also: [`prog.relative`](cmd-chord.md#prog-relative), [`chord.q`](cmd-chord.md#chord-q).

## prog.path

```text
prog.path progression=WHOLE path=LIST
```

Writes the sequence from a path through the cube of chords. Each place on the path is one major or minor chord.

Table: Arguments of prog.path

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |
| `path` | list | Yes |  |  | A list of 1 to 512 places. A place is `{at: [x, y, z], beats: 4}` or `[x, y, z]`, which lasts 4 beats. The `x` is 0 to 2, `y` is 0 to 3, and `z` is 0 for major or 1 for minor. |

Changes: all the chords of the sequence.

```spl alone
prog.path progression=0 path=[[0, 0, 0], [1, 0, 0], [1, 1, 1], {at: [0, 1, 0], beats: 8}]
```

```result
song.prog.text: was "", now "I BIV v III"
song.prog.bars: was 2, now 1
song.progs[0].chords length: was 0, now 4
```

See also: [`prog.wander`](cmd-chord.md#prog-wander), [`prog.record`](cmd-chord.md#prog-record), [`prog.lay`](cmd-chord.md#prog-lay), [Wave cubes](../cubes.md).

## prog.record

```text
prog.record progression=WHOLE places=LIST
```

Writes the sequence from a movement recorded in the cube of chords. The times become whole numbers of beats at the tempo of the song.

Table: Arguments of prog.record

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |
| `places` | list | Yes |  |  | A list of at least 2 places, `{x, y, z, t}`. The `x`, `y` and `z` are 0 to 127, and `t` is the time in milliseconds. |

Changes: all the chords of the sequence.

> **Note:** A chord gets 1 to 16 beats, and the last one gets 4. The command writes at most 64 chords.

```spl alone
prog.record progression=0 places=[{x: 0, y: 0, z: 0, t: 0}, {x: 64, y: 0, z: 127, t: 2000}, {x: 64, y: 40, z: 0, t: 4000}]
```

```result
song.prog.text: was "", now "I vi BI"
song.prog.bars: was 2, now 1
song.progs[0].chords length: was 0, now 3
```

See also: [`prog.path`](cmd-chord.md#prog-path), [`prog.wander`](cmd-chord.md#prog-wander), [Wave cubes](../cubes.md).

## prog.relative

```text
prog.relative progression=WHOLE
```

Changes each major chord to its relative minor, and each minor chord to its relative major. C major becomes A minor.

Table: Arguments of prog.relative

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

```spl alone
prog.write text="C Am F G"
prog.relative progression=0
```

```result
song.prog.text: was "C Am F G", now "Am C Dm Em"
song.progs[0].chords[0].root: was "C", now "A"
song.progs[0].chords[0].q: was "MAJ", now "MIN"
song.progs[0].chords[1].root: was "A", now "C"
and 5 more changes
```

See also: [`prog.parallel`](cmd-chord.md#prog-parallel), [`chord.walk`](cmd-chord.md#chord-walk).

## prog.remove

```text
prog.remove progression=WHOLE
```

Deletes a sequence. Scenes that played it play the first sequence.

Table: Arguments of prog.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

Needs: at least 2 sequences. The last one cannot be deleted.

```spl alone
prog.new
prog.remove progression=1
```

```result
song.progs length: was 2, now 1
```

See also: [`chord.remove`](cmd-chord.md#chord-remove), [`prog.new`](cmd-chord.md#prog-new).

## prog.rename

```text
prog.rename progression=WHOLE value=TEXT
```

Names a sequence.

Table: Arguments of prog.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |
| `value` | string | Yes |  |  | The name, up to 24 characters. |

```spl alone
prog.rename progression=0 value="BRIDGE"
```

```result
song.progs[0].name: was "CHORDS", now "BRIDGE"
```

See also: [`prog.set.keep`](cmd-chord.md#prog-set-keep), [`prog.new`](cmd-chord.md#prog-new).

## prog.reverse

```text
prog.reverse progression=WHOLE
```

Puts the chords of a sequence in the opposite order. Each chord keeps its length.

Table: Arguments of prog.reverse

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

```spl alone
prog.write text="C Am F G"
prog.reverse progression=0
```

```result
song.prog.text: was "C Am F G", now "G F Am C"
song.progs[0].chords[0].root: was "C", now "G"
song.progs[0].chords[1].root: was "A", now "F"
song.progs[0].chords[1].q: was "MIN", now "MAJ"
and 3 more changes
```

See also: [`prog.rotate`](cmd-chord.md#prog-rotate), [`chord.move`](cmd-chord.md#chord-move).

## prog.rotate

```text
prog.rotate by=WHOLE progression=WHOLE
```

Moves the chord at one end of a sequence to the other end.

Table: Arguments of prog.rotate

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  | The direction: a positive number moves the first chord to the end, and a negative one moves the last chord to the start. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

```spl alone
prog.write text="C Am F G"
prog.rotate progression=0 by=1
```

```result
song.prog.text: was "C Am F G", now "Am F G C"
song.progs[0].chords[0].root: was "C", now "A"
song.progs[0].chords[0].q: was "MAJ", now "MIN"
song.progs[0].chords[1].root: was "A", now "F"
and 3 more changes
```

See also: [`prog.reverse`](cmd-chord.md#prog-reverse), [`chord.move`](cmd-chord.md#chord-move).

## prog.semitone

```text
prog.semitone by=WHOLE progression=WHOLE
```

Moves every chord of a sequence up or down a semitone.

Table: Arguments of prog.semitone

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  | The direction: a negative number is down, and any other is up. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

```spl alone
prog.write text="C Am F G"
prog.semitone progression=0 by=1
```

```result
song.prog.text: was "C Am F G", now "C# Bbm F# Ab"
song.progs[0].chords[0].root: was "C", now "C#"
song.progs[0].chords[1].root: was "A", now "Bb"
song.progs[0].chords[2].root: was "F", now "F#"
and 1 more changes
```

See also: [`prog.fifth`](cmd-chord.md#prog-fifth), [`prog.transpose`](cmd-chord.md#prog-transpose), [`chord.semitone`](cmd-chord.md#chord-semitone).

## prog.set.add

```text
prog.set.add sequence=WHOLE set=TEXT [scene=WHOLE]
```

Adds a sequence from a set to the song. A set is a named list of sequences: the general one, those of the genres, and the ones you keep.

Table: Arguments of prog.set.add

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sequence` | whole number | Yes |  |  | The sequence in the set, counted from 0. |
| `set` | string | Yes |  |  | The name of the set, such as `"GENERAL"`. |
| `scene` | whole number | No |  |  | A scene to play the new sequence, counted from 0. Without it, no scene changes. |

```spl alone
prog.set.add set="GENERAL" sequence=2 scene=0
```

```result
song.scenes[0].prog: added "p2"
song.progs length: was 1, now 2
```

See also: [`prog.set.keep`](cmd-chord.md#prog-set-keep), [`prog.library`](cmd-chord.md#prog-library), [`prog.toArrange`](cmd-chord.md#prog-toarrange).

## prog.set.keep

```text
prog.set.keep progression=WHOLE [set=TEXT]
```

Saves a sequence in a set of your own, for use in other songs. A sequence of the same name in the set is replaced.

Table: Arguments of prog.set.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |
| `set` | string | No |  |  | The name of the set, which is stored in capitals. A new name makes a new set. Without it, the screen asks for one. |

Changes: the sets on this computer, not the song.

```spl alone
prog.write text="C Am F G"
prog.rename progression=0 value="VERSE"
prog.set.keep progression=0 set="MY SONGS"
```

The song does not change.

See also: [`prog.set.add`](cmd-chord.md#prog-set-add), [`prog.set.remove`](cmd-chord.md#prog-set-remove), [`prog.set.rename`](cmd-chord.md#prog-set-rename).

## prog.set.remove

```text
prog.set.remove [sequence=WHOLE] set=TEXT
```

Deletes a sequence from a set of your own, or the whole set.

Table: Arguments of prog.set.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sequence` | whole number | No |  |  | The sequence in the set, counted from 0. Without it, the whole set is deleted. |
| `set` | string | Yes |  |  | The name of the set. |

Needs: a set that you made. The other sets cannot change. Changes: the sets on this computer, not the song.

> **Note:** On the screen this command asks before it acts. In a script it acts at once.

```spl alone
prog.write text="C Am F G"
prog.set.keep progression=0 set="MY SONGS"
prog.set.remove set="MY SONGS" sequence=0
```

The song does not change.

See also: [`prog.set.keep`](cmd-chord.md#prog-set-keep), [`prog.set.rename`](cmd-chord.md#prog-set-rename).

## prog.set.rename

```text
prog.set.rename [sequence=WHOLE] set=TEXT value=TEXT
```

Names a sequence in a set of your own, or names the set.

Table: Arguments of prog.set.rename

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sequence` | whole number | No |  |  | The sequence in the set, counted from 0. Without it, the set gets the new name. |
| `set` | string | Yes |  |  | The name of the set now. |
| `value` | string | Yes |  |  | The new name. |

Needs: a set that you made. The other sets cannot change. Changes: the sets on this computer, not the song.

```spl alone
prog.write text="C Am F G"
prog.set.keep progression=0 set="MY SONGS"
prog.set.rename set="MY SONGS" sequence=0 value="SLOW ONE"
```

The song does not change.

See also: [`prog.set.keep`](cmd-chord.md#prog-set-keep), [`prog.set.remove`](cmd-chord.md#prog-set-remove).

## prog.smooth

```text
prog.smooth progression=WHOLE
```

Turns the chords of a sequence so that the bass moves as little as it can. The first chord stays as it is, and so does a chord with a bass or notes of its own.

Table: Arguments of prog.smooth

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

```spl alone
prog.write text="C Am F G"
prog.smooth progression=0
```

```result
song.progs[0].chords[2].inv: was 0, now 1
```

See also: [`chord.invert`](cmd-chord.md#chord-invert), [`chord.inv`](cmd-chord.md#chord-inv).

## prog.time

```text
prog.time how=TEXT progression=WHOLE
```

Makes a sequence play twice as fast or twice as slow by changing the length of every chord.

Table: Arguments of prog.time

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `how` | string | Yes |  |  | The change of speed: `"double"` halves the lengths, and `"half"` doubles them. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

```spl alone
prog.write text="C Am F G"
prog.time progression=0 how="double"
```

```result
song.progs[0].chords[0].beats: was 4, now 2
song.progs[0].chords[1].beats: was 4, now 2
song.progs[0].chords[2].beats: was 4, now 2
song.progs[0].chords[3].beats: was 4, now 2
```

See also: [`chord.beats`](cmd-chord.md#chord-beats), [`song.bpm`](cmd-song.md#song-bpm).

## prog.toArrange

```text
prog.toArrange scene=WHOLE progression=WHOLE
```

Makes one scene, or every scene, play a sequence.

Table: Arguments of prog.toArrange

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `scene` | whole number | Yes |  |  | The scene, counted from 0. The value -1 is every scene. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

```spl alone
prog.new
prog.toArrange progression=1 scene=-1
```

```result
song.scenes[0].prog: added "p2"
```

See also: [`scene.prog`](cmd-arrange.md#scene-prog), [`scene.newProg`](cmd-arrange.md#scene-newprog), [`prog.new`](cmd-chord.md#prog-new).

## prog.transpose

```text
prog.transpose by=WHOLE progression=WHOLE
```

Moves every chord of a sequence up or down the scale. Chords that follow the key move by steps of the scale, and chords with a fixed root move by semitones.

Table: Arguments of prog.transpose

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  | The number of steps. A negative number is down. |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |

```spl alone
prog.write text="C Am F G"
prog.transpose progression=0 by=2
```

```result
song.prog.text: was "C Am F G", now "D Bm G A"
song.progs[0].chords[0].root: was "C", now "D"
song.progs[0].chords[1].root: was "A", now "B"
song.progs[0].chords[2].root: was "F", now "G"
and 1 more changes
```

See also: [`prog.semitone`](cmd-chord.md#prog-semitone), [`prog.fifth`](cmd-chord.md#prog-fifth), [`chord.deg`](cmd-chord.md#chord-deg).

## prog.wander

```text
prog.wander progression=WHOLE [seed=WHOLE]
```

Writes four chords by a random walk from the home chord, each sharing notes with the last. Each chord lasts 4 beats.

Table: Arguments of prog.wander

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `progression` | whole number | Yes |  |  | The sequence, counted from 0. |
| `seed` | whole number | No |  |  | A number that chooses the walk. The same seed gives the same chords, and without it each call gives a new walk. |

Changes: all the chords of the sequence.

```spl alone
prog.wander progression=0 seed=7
```

```result
song.prog.text: was "", now "i I IV bvii"
song.prog.bars: was 2, now 1
song.progs[0].chords length: was 0, now 4
```

See also: [`chord.walk`](cmd-chord.md#chord-walk), [`prog.path`](cmd-chord.md#prog-path), [`prog.keep`](cmd-chord.md#prog-keep).

## prog.write

```text
prog.write text=TEXT [progression=WHOLE]
```

Type a chord progression, one chord a bar. Put bar lines between bars to fit more in one.

Table: Arguments of prog.write

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `text` | string | Yes |  |  | The chords, for example C Am F G, C / Am F / G or ii7 V7 I. @ gives a chord more of its bar, * repeats it, % repeats the bar before, and / names the lowest note. |
| `progression` | whole number | No |  |  | The sequence, counted from 0. |

See also: [`prog.transpose`](cmd-chord.md#prog-transpose), [`prog.wander`](cmd-chord.md#prog-wander).

## Related topics

- [Chords and voices](../chords.md)
- [Wave cubes](../cubes.md)
- [Counterpoint](../counterpoint.md)
