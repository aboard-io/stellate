# Studio commands

<!-- reference -->

A studio is a small place to play, learn or build one thing, with its own controls and its own song. These commands open studios, work inside them, and bring what you made back to your song. They also set how the program looks and starts.

Your song waits while a studio is open. Leave with `studio.leave` and it comes back as it was. The studio keeps your work for the next time.

Open one with `studio.open`. Many studios have a lesson with steps. In each step the studio shows you something, and then it is your turn. [The lesson commands](cmd-lesson.md) are for that.

The `setup` commands change the program, not a song.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`studio.another`](#studio-another) | Makes and plays another song from the same rules of the genre. |
| [`studio.apply`](#studio-apply) | Leaves the studio and puts its sound on the selected track of your song. |
| [`studio.compare`](#studio-compare) | Plays the step as it was before your changes. |
| [`studio.copy`](#studio-copy) | Copies the script of the studio, so that you can change it and run it as a studio of your own. |
| [`studio.edit`](#studio-edit) | Leaves the studio and keeps its song in place of yours, so that you can work on it with every page. |
| [`studio.example`](#studio-example) | Plays a few bars of the song that the band made in the genre, and then brings yours back. |
| [`studio.floppy`](#studio-floppy) | Saves the studio as a picture file that contains it, to give to another person. |
| [`studio.fresh`](#studio-fresh) | Builds the studio again from its start. |
| [`studio.genre`](#studio-genre) | Starts a lesson about a genre in the genres studio. |
| [`studio.keys`](#studio-keys) | Makes the sound of a track from a recording: played at a different speed on each key, or as a cloud of grains. |
| [`studio.leave`](#studio-leave) | Leaves the studio and brings your song back. |
| [`studio.open`](#studio-open) | Opens a studio of lessons or instruments. |
| [`studio.part`](#studio-part) | Chooses which part of the studio you work on, such as the drums or the bass. |
| [`studio.pick`](#studio-pick) | Selects a step of the pattern in a studio, so that the next key sets its pitch. |
| [`studio.play`](#studio-play) | Plays the pattern of the studio in a loop, or stops it. |
| [`studio.put`](#studio-put) | Adds a tool from one of the studios to a track, as a USER insert. |
| [`studio.roll`](#studio-roll) | Writes a new random line for the bass that you chose, in the style of the studio. |

## studio.another

```text
studio.another
```

Makes and plays another song from the same rules of the genre. What you wrote stays.

Needs: the genres studio, from `studio.open name="genres"`. Changes: the example, not what you wrote.

This command has no example here. The example plays for several seconds, so a script cannot run it at once.

See also: [`studio.example`](cmd-studio.md#studio-example), [`band.another`](cmd-band.md#band-another).

## studio.apply

```text
studio.apply
```

Leaves the studio and puts its sound on the selected track of your song.

Needs: a studio that was opened from a song.

```spl alone
track.select track=1
studio.open name="acid-line"
studio.apply
```

```result
song.bpm: was 126, now 120
song.tracks[0].kit[0].name: was "BOOM KICK", now "PAD 1"
song.tracks[0].kit[0].filter: was 0, now 1
song.tracks[0].kit[0].gain: was -0.85, now 0
and 197 more changes
```

See also: [`studio.leave`](cmd-studio.md#studio-leave), [`studio.edit`](cmd-studio.md#studio-edit).

## studio.compare

```text
studio.compare
```

Plays the step as it was before your changes. The second call goes back to your version.

Needs: a change that you made in this step.

```spl alone
studio.open name="acid-line"
studio.part part=1
studio.roll
studio.compare
```

```result
song.tracks[1].patterns[0].notes length: changed
```

See also: [`studio.roll`](cmd-studio.md#studio-roll), [`mix.ab`](cmd-mix.md#mix-ab).

## studio.copy

```text
studio.copy
```

Copies the script of the studio, so that you can change it and run it as a studio of your own. The studio closes and your song comes back.

Needs: a studio that is open. Changes: the script, not the song.

```spl alone
studio.open name="acid-line"
studio.copy
```

```result
song.bpm: was 126, now 120
song.tracks[0].kit[0].name: was "BOOM KICK", now "PAD 1"
song.tracks[0].kit[0].filter: was 0, now 1
song.tracks[0].kit[0].gain: was -0.85, now 0
and 197 more changes
```

See also: [`studio.floppy`](cmd-studio.md#studio-floppy), [SPL, a tour](../spl.md), [The command line](../repl.md).

## studio.edit

```text
studio.edit
```

Leaves the studio and keeps its song in place of yours, so that you can work on it with every page.

Needs: a studio that is open. Changes: the whole song. The old one comes back with undo.

```spl alone
studio.open name="acid-line"
studio.edit
```

The song does not change.

See also: [`studio.leave`](cmd-studio.md#studio-leave), [`studio.apply`](cmd-studio.md#studio-apply).

## studio.example

```text
studio.example
```

Plays a few bars of the song that the band made in the genre, and then brings yours back.

Needs: the genres studio, with no example playing. Changes: what you hear, not the song.

This command has no example here. The studio plays the example when it opens, so the command is refused until that ends.

See also: [`studio.another`](cmd-studio.md#studio-another), [`studio.genre`](cmd-studio.md#studio-genre).

## studio.floppy

```text
studio.floppy
```

Saves the studio as a picture file that contains it, to give to another person.

Needs: a studio that is open. Changes: nothing in the song. The program saves a PNG file.

```spl alone
studio.open name="acid-line"
studio.floppy
```

The song does not change.

See also: [`studio.copy`](cmd-studio.md#studio-copy), [Songs and files](../files.md).

## studio.fresh

```text
studio.fresh
```

Builds the studio again from its start. What you made is kept until you leave.

Needs: a studio with an instrument or a rack, such as `"acid-line"`.

```spl alone
studio.open name="acid-line"
studio.fresh
```

The song does not change.

See also: [`studio.leave`](cmd-studio.md#studio-leave).

## studio.genre

```text
studio.genre name=TEXT
```

Starts a lesson about a genre in the genres studio. The lesson comes from the rules that the band uses.

Table: Arguments of studio.genre

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The name of the genre, such as `"HOUSE"`. |

Needs: the genres studio, from `studio.open name="genres"`.

```spl alone
studio.open name="genres"
studio.genre name="HOUSE"
```

The song does not change.

See also: [`studio.example`](cmd-studio.md#studio-example), [`studio.another`](cmd-studio.md#studio-another), [`band.newSong`](cmd-band.md#band-newsong), [Genres and the composer](../genres.md).

## studio.keys

```text
studio.keys [name=TEXT] [card=WHOLE] [keyboard=WHOLE] [track=WHOLE] [group=TEXT]
```

Makes the sound of a track from a recording: played at a different speed on each key, or as a cloud of grains.

Table: Arguments of studio.keys

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | No |  |  | The sound: `"VARISPEED"` or `"GRAINS"`. |
| `card` | whole number | No |  |  | The studio, in place of `name`: 0 is tape and 2 is grains. |
| `keyboard` | whole number | No |  |  | The sound of that studio, counted from 0, with `card`. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the sound goes on the selected track. |
| `group` | string | No |  |  | The name of the recording. Without it, the command uses the one that `sample.audition` chose. |

```spl alone
studio.keys name="GRAINS" track=3
```

```result
song.tracks[3].patch.cut: was 110, now 127
song.tracks[3].patch.res: was 10, now 0
song.tracks[3].patch.ops[0].type: was "TABLE", now "SPECTRA"
song.tracks[3].patch.ops[0].wave: was 0, now 3
and 9 more changes
```

See also: [`studio.put`](cmd-studio.md#studio-put), [Samples](../samples.md).

## studio.leave

```text
studio.leave
```

Leaves the studio and brings your song back. The studio keeps what you made.

Needs: a studio that is open.

```spl alone
studio.open name="acid-line"
studio.leave
say song.bpm
```

```result
120
```

See also: [`studio.edit`](cmd-studio.md#studio-edit), [`studio.apply`](cmd-studio.md#studio-apply), [`studio.open`](cmd-studio.md#studio-open).

## studio.open

```text
studio.open name=TEXT [genre=TEXT]
```

Opens a studio of lessons or instruments.

Table: Arguments of studio.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | Yes |  |  | The studio, such as `"acid-line"`. The notes list them. |
| `genre` | string | No |  |  | The genre to learn, for the `"genres"` studio. Without it, the studio chooses one. |

Changes: the song in the program, until you leave.

> **Note:** To learn music: `"chords"`, `"melody"`, `"form"`, `"mix"`, `"ear"`, `"genres"`, `"genre-ears"` and `"fux"`, which is counterpoint.

> **Note:** To shape a sound or a beat: `"acid-line"`, `"breaks-resample"`, `"drum-and-bass"`, `"horns"`, `"piano-pedals"` and `"sing-a-line"`.

> **Note:** To play and explore: `"tape"`, `"dj"`, `"chord-compass"`, `"harmony-lab"`, `"tonnetz-lattice"`, `"perform-desk"`, `"synth-drop-lab"` and `"dub-cartridge"`.

```spl alone
studio.open name="acid-line"
say song.bpm
```

```result
126
```

See also: [`studio.leave`](cmd-studio.md#studio-leave), [`studio.edit`](cmd-studio.md#studio-edit), [`lesson.view`](cmd-lesson.md#lesson-view).

## studio.part

```text
studio.part part=WHOLE
```

Chooses which part of the studio you work on, such as the drums or the bass.

Table: Arguments of studio.part

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `part` | whole number | Yes |  |  | The track of the part, counted from 0. In `"acid-line"`, 0 is the drum machine and 1 is the first bass. |

Needs: a studio with parts. Changes: the screen, not the song.

```spl alone
studio.open name="acid-line"
studio.part part=1
```

The song does not change.

See also: [`studio.pick`](cmd-studio.md#studio-pick), [`studio.roll`](cmd-studio.md#studio-roll).

## studio.pick

```text
studio.pick step=WHOLE
```

Selects a step of the pattern in a studio, so that the next key sets its pitch.

Table: Arguments of studio.pick

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes |  |  | The step of the pattern, counted from 0 to 15. |

Needs: a studio that is open. Changes: the screen, not the song.

```spl alone
studio.open name="acid-line"
studio.part part=1
studio.pick step=4
```

The song does not change.

See also: [`studio.part`](cmd-studio.md#studio-part), [`studio.roll`](cmd-studio.md#studio-roll).

## studio.play

```text
studio.play
```

Plays the pattern of the studio in a loop, or stops it.

Needs: a studio that is open. Changes: what you hear, not the song.

```spl alone
studio.open name="acid-line"
studio.play
```

The song does not change.

See also: [`lesson.chords.play`](cmd-lesson.md#lesson-chords-play), [`lesson.form.play`](cmd-lesson.md#lesson-form-play).

## studio.put

```text
studio.put [name=TEXT] [card=WHOLE] [tool=WHOLE] [track=WHOLE]
```

Adds a tool from one of the studios to a track, as a USER insert. If the tool is there, the command takes it off.

Table: Arguments of studio.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | No |  |  | The tool: `"TAPE LOOP"`, `"WOW AND FLUTTER"`, `"GENERATION LOSS"`, `"ECHO CHAMBER"`, `"PLATE"` or `"GRAIN CLOUD"`. |
| `card` | whole number | No |  |  | The studio, in place of `name`: 0 is tape, 1 is oscillators and 2 is grains. |
| `tool` | whole number | No |  |  | The tool of that studio, counted from 0, with `card`. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the tool goes on the selected track. |

Errors: The track has 3 inserts, which is the most it holds. The track is an AUDIO track, which has no inserts. The song has 64 designs, which is the most it holds.

```spl alone
studio.put name="TAPE LOOP" track=2
```

```result
song.tracks[2].inserts length: was 0, now 1
song.micro: added a list of 1
```

See also: [`insert.duration`](cmd-insert.md#insert-duration), [`insert.param`](cmd-insert.md#insert-param), [`studio.keys`](cmd-studio.md#studio-keys).

## studio.roll

```text
studio.roll
```

Writes a new random line for the bass that you chose, in the style of the studio.

Needs: a bass part, chosen with `studio.part`.

```spl alone
studio.open name="acid-line"
studio.part part=1
studio.roll
```

```result
song.tracks[1].patterns[0].notes length: changed
```

See also: [`studio.part`](cmd-studio.md#studio-part), [`studio.compare`](cmd-studio.md#studio-compare), [`lesson.melody.roll`](cmd-lesson.md#lesson-melody-roll).

## Related topics

- [The grand tour](../grand-tour.md)
- [A first song](../first-song.md)
- [An acid line](../acid.md)
- [Counterpoint](../counterpoint.md)
