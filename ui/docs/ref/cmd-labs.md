# Lab commands

<!-- reference -->

These commands work the labs: instruments of the Studio that have an engine or a picture of their own.

Each lab has its own commands, and each keeps its work in the song. A script can do all that a hand can do in the lab.

Every lab has the same four commands to begin with. `set` puts a control at a number, and `choose` gives a control one of its kinds by name. Both take the name of the control, such as `v1.level`. `put` replaces the whole state, and `clear` takes the lab out of the song.

- `copier`: [Third Copy](../studios.md#third-copy), an office copier for a bar of a track.
- `drone`: [the Drone Lab](../studios.md#drone-lab). Its voices are `v1` to `v4`, its feedback modules `f1` to `f8`, its LFOs `lfo1` to `lfo12`, and its effects `i1` to `i16`.
- `west`: the West Distributor, four channels that four slow dials send round five outputs. The rack that `west.keep` puts on a track has the master, the levels, the rates, and the fold and the FM of channel 1. The other controls belong to the drawing and to the native plug-in.
- `videotape`: the Videotape Lab, a scene of the film on the tape of the Tape Table. The tape and its heads are worked by the `tapeTable` commands.
- `filmLab`: the Film Lab, two loops of film printed through each other and drawn on by hand.
- `glitchLab`: the Glitch Lab, one scene damaged, or wiped into the next by the damage.
- `newSchool`: New School, cables from the notes of a track to a thing in the film.
- `synthbook`: the Synthbook, 22 drawn instruments. Each plays a rack. The controls of a page belong to its drawing, except the first row of steps on a drum page. The mono synth has no commands of its own yet, and the West Distributor has `west`.
- `radiophonic`: the Radiophonic Bench, three tape decks cut and laid over each other.
- `chordHarp`: the Chord Harp, a chord on sixteen strings.
- `graphical`: the Graphical Sound bench, a picture of 32 steps by 16 rows that is heard.
- `life`: Life Lab, cells that live by a rule and play as notes.
- `hand`: [Handwriting](../studios.md#handwriting), strokes on a board that play as chalk, pencil or marker.
- `fork`: [the Fork](../studios.md#fork), and the scale that suits a sound.
- `stoats`: [Stoats](../studios.md#stoats), a drum pattern as paths across a hill. `game.make` gives it levels.

The undo of the song takes back each command.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`ants.keep`](#ants-keep) | Writes the plan into a pattern, in place of the notes that were there. |
| [`ants.plan`](#ants-plan) | Chooses the plan of the Ant Farm, or asks for the next one. |
| [`chalk.change`](#chalk-change) | Moves, stretches, turns over or copies marks. |
| [`chalk.draw`](#chalk-draw) | Adds marks to the sheet of a track. |
| [`chalk.new`](#chalk-new) | Adds a track to draw on, with a sound, a colour and a lock of its own. |
| [`chalk.remove`](#chalk-remove) | Takes whole marks off the sheet. |
| [`chalk.rub`](#chalk-rub) | Rubs out what is under a path. |
| [`chalk.save`](#chalk-save) | Writes the drawing as notes in clips of its track. |
| [`chalk.set`](#chalk-set) | Says how a chalk plays a line, and hides or shows its sheet. |
| [`chalk.straighten`](#chalk-straighten) | Eases marks to the lines and the grid. |
| [`chordHarp.choose`](#chordharp-choose) | Gives one control of the Chord Harp one of its kinds. |
| [`chordHarp.clear`](#chordharp-clear) | Takes the Chord Harp out of the song. |
| [`chordHarp.erase`](#chordharp-erase) | Clears the take. |
| [`chordHarp.keep`](#chordharp-keep) | Puts the take on a track, as a new pattern. |
| [`chordHarp.pluck`](#chordharp-pluck) | Plucks one string. |
| [`chordHarp.put`](#chordharp-put) | Sets everything about the Chord Harp at once. |
| [`chordHarp.strum`](#chordharp-strum) | Plays the chord. |
| [`chordHarp.sweep`](#chordharp-sweep) | Plucks each string from one to another, in order. |
| [`controls.back`](#controls-back) | Goes up one place in the tree. |
| [`controls.bar`](#controls-bar) | Shows the next bar of steps, or the one before. |
| [`controls.enter`](#controls-enter) | Goes into the place in a row of the menu, or does what the row says. |
| [`controls.menu`](#controls-menu) | Shows the places that can be entered from here, or the knobs again. |
| [`controls.move`](#controls-move) | Goes down or up a row of the menu. |
| [`controls.octave`](#controls-octave) | Moves the notes of the pads by octaves. |
| [`controls.open`](#controls-open) | Goes to a place in the tree by its name. |
| [`controls.pad`](#controls-pad) | Presses a pad, or lets go of it. |
| [`controls.pads`](#controls-pads) | Chooses what the pads do. |
| [`controls.page`](#controls-page) | Shows the next page of knobs, or the one before. |
| [`controls.set`](#controls-set) | Puts a knob at a place in its reach. |
| [`controls.step`](#controls-step) | Adds the hit or the note at a step of the pattern, or removes it. |
| [`controls.touch`](#controls-touch) | Touches a knob, or lets go of it. |
| [`controls.track`](#controls-track) | Puts a track in front. |
| [`controls.turn`](#controls-turn) | Turns a knob by clicks. |
| [`controls.use`](#controls-use) | Chooses how many knobs, pads and steps the panel Controls has. |
| [`controls.where`](#controls-where) | Says the track, the pattern, the place and the page. |
| [`copier.bin`](#copier-bin) | Throws a sheet away. |
| [`copier.copy`](#copier-copy) | Copies a sheet with the settings of the machine, and lays the copy on the glass. |
| [`copier.glass`](#copier-glass) | Prints some bars of a track and lays them on the glass of [the copier](#lab:third-copy) as the original. |
| [`copier.hear`](#copier-hear) | Plays a sheet round and round, apart from the song. |
| [`copier.keep`](#copier-keep) | Keeps a sheet as a recording, and puts it on an audio track as a clip. |
| [`copier.lamp`](#copier-lamp) | Copies a sheet in several sizes under one lamp. |
| [`copier.lay`](#copier-lay) | Lays one of the sheets on the glass. |
| [`copier.set`](#copier-set) | Changes one setting of the machine. |
| [`copier.stop`](#copier-stop) | Stops the sheet that is playing. |
| [`copier.use`](#copier-use) | Changes the settings to those of a machine you may have met. |
| [`drone.back`](#drone-back) | Goes back to where the move began. |
| [`drone.carry`](#drone-carry) | Moves an effect to another voice, or to those for all. |
| [`drone.choose`](#drone-choose) | Gives one control of the drone one of its kinds. |
| [`drone.clear`](#drone-clear) | Takes the drone out of the song. |
| [`drone.connect`](#drone-connect) | Puts an LFO on a control. |
| [`drone.disconnect`](#drone-disconnect) | Takes an LFO off a control. |
| [`drone.example`](#drone-example) | Puts the four voices on one of the examples of the tuning. |
| [`drone.forget`](#drone-forget) | Deletes a sound that you saved by name. |
| [`drone.go`](#drone-go) | Starts a slow move to a stored sound. |
| [`drone.hold`](#drone-hold) | Holds the move where it is, or lets it go on. |
| [`drone.insert`](#drone-insert) | Adds an effect to one voice, or to all of them. |
| [`drone.keep`](#drone-keep) | Adds the drone to the song as a track, with the lab as its instrument. |
| [`drone.load`](#drone-load) | Opens a sound that you saved by name. |
| [`drone.out`](#drone-out) | Sets how much of a thing goes straight out. |
| [`drone.peg`](#drone-peg) | Puts a peg in a hole of the wheel of a voice, or takes it out. |
| [`drone.play`](#drone-play) | Plays the drone on an engine of its own. |
| [`drone.put`](#drone-put) | Sets everything about the drone at once. |
| [`drone.remove`](#drone-remove) | Takes an effect out. |
| [`drone.save`](#drone-save) | Saves the sound of the drone by name in this browser. |
| [`drone.set`](#drone-set) | Puts one control of the drone at a value. |
| [`drone.song`](#drone-song) | Opens a new song that has only the drone. |
| [`drone.stay`](#drone-stay) | Ends the move and keeps the sound as it is now. |
| [`drone.stop`](#drone-stop) | Lets the drone go silent. |
| [`drone.store`](#drone-store) | Stores the sound as it is now in one of four places. |
| [`drone.tie`](#drone-tie) | Draws a line in the feedback circle, from one voice or module to another. |
| [`drone.tuning`](#drone-tuning) | Chooses the pitches that the voices can stand on. |
| [`drone.untie`](#drone-untie) | Takes a feedback line away, and the LFOs that moved it. |
| [`drone.unwire`](#drone-unwire) | Takes a cord away. |
| [`drone.use`](#drone-use) | Starts from one of the drones in the list. |
| [`drone.wire`](#drone-wire) | Draws a cord from a voice, an effect or the filter bank to another place. |
| [`filmLab.choose`](#filmlab-choose) | Gives one control of the Film Lab one of its kinds. |
| [`filmLab.clear`](#filmlab-clear) | Takes the Film Lab out of the song. |
| [`filmLab.keep`](#filmlab-keep) | Prints the 64 frames as a clip, and puts the clip in the scene that `to` says. |
| [`filmLab.mark`](#filmlab-mark) | Draws on one frame of a strip. |
| [`filmLab.movie`](#filmlab-movie) | Prints the frames once over the soundtrack, as a film file. |
| [`filmLab.open`](#filmlab-open) | Sets the Film Lab as it was when a print was made. |
| [`filmLab.put`](#filmlab-put) | Sets everything about the Film Lab at once. |
| [`filmLab.set`](#filmlab-set) | Puts one control of the Film Lab at a value. |
| [`filmLab.sheet`](#filmlab-sheet) | Prints the 64 frames as one PNG picture file, eight across. |
| [`filmLab.source`](#filmlab-source) | Puts a picture on a strip of the Film Lab. |
| [`filmLab.unmark`](#filmlab-unmark) | Takes the last mark off a strip. |
| [`fork.chord`](#fork-chord) | Writes a chord at the start of the pattern of one track or several. |
| [`fork.scale`](#fork-scale) | Writes the notes that suit a sound as the tuning of the song or of one track. |
| [`fork.set`](#fork-set) | Changes one setting of a fork. |
| [`fork.use`](#fork-use) | Puts a fork on a track of its own, tuned to the notes that suit it, or changes the fork there is. |
| [`game.make`](#game-make) | Gives Stoats the levels of a [game block](../spl-games.md). |
| [`glitchLab.choose`](#glitchlab-choose) | Gives one control of the Glitch Lab one of its kinds. |
| [`glitchLab.clear`](#glitchlab-clear) | Takes the Glitch Lab out of the song. |
| [`glitchLab.keep`](#glitchlab-keep) | Prints the 64 frames as a clip, and puts the clip in the scene that `to` says. |
| [`glitchLab.movie`](#glitchlab-movie) | Prints the frames once over the soundtrack, as a film file. |
| [`glitchLab.open`](#glitchlab-open) | Sets the Glitch Lab as it was when a print was made. |
| [`glitchLab.put`](#glitchlab-put) | Sets everything about the Glitch Lab at once. |
| [`glitchLab.set`](#glitchlab-set) | Puts one control of the Glitch Lab at a value. |
| [`glitchLab.setWipe`](#glitchlab-setwipe) | Makes the damage the change that the scene on strip b comes in with. |
| [`glitchLab.sheet`](#glitchlab-sheet) | Prints the 64 frames as one PNG picture file, eight across. |
| [`glitchLab.source`](#glitchlab-source) | Puts a picture on a strip of the Glitch Lab. |
| [`graphical.cell`](#graphical-cell) | Draws a mark on the picture, or takes one off. |
| [`graphical.choose`](#graphical-choose) | Gives one control of the Graphical Sound bench one of its kinds. |
| [`graphical.clear`](#graphical-clear) | Takes the Graphical Sound bench out of the song. |
| [`graphical.discs`](#graphical-discs) | Puts sixteen turning discs in the film, one for each row of the picture. |
| [`graphical.keep`](#graphical-keep) | Puts the picture on a track, as a new pattern of two bars. |
| [`graphical.play`](#graphical-play) | Plays the picture round and round at the tempo of the song. |
| [`graphical.put`](#graphical-put) | Sets everything about the Graphical Sound bench at once. |
| [`graphical.rhythmicon`](#graphical-rhythmicon) | Draws eight harmonics. |
| [`graphical.stop`](#graphical-stop) | Stops the picture. |
| [`graphical.wipe`](#graphical-wipe) | Takes every mark off the picture. |
| [`hand.lane`](#hand-lane) | Writes the stroke as an automation lane that goes round in the board's own length. |
| [`hand.notes`](#hand-notes) | Writes the places where the chalk lands as notes of a drum track, each as early or late as it was. |
| [`hand.set`](#hand-set) | Changes one setting of a board. |
| [`hand.use`](#hand-use) | Puts up a board on a track of its own, or gives the one there is another chalk. |
| [`hand.wipe`](#hand-wipe) | Wipes the board. |
| [`hand.write`](#hand-write) | Writes strokes on the board, after those that are there. |
| [`life.cell`](#life-cell) | Makes one cell of the first picture, or takes it away. |
| [`life.cells`](#life-cells) | Sets each cell of the first picture. |
| [`life.choose`](#life-choose) | Gives one control of the Life Lab one of its kinds. |
| [`life.clear`](#life-clear) | Takes the Life Lab out of the song. |
| [`life.grow`](#life-grow) | Goes on to the next picture. |
| [`life.keep`](#life-keep) | Puts the picture on a track, in a new pattern. |
| [`life.play`](#life-play) | Plays the picture round and round on a track. |
| [`life.put`](#life-put) | Sets everything about the Life Lab at once. |
| [`life.rule`](#life-rule) | Sets the rule that the cells live by, and a first picture that suits it. |
| [`life.set`](#life-set) | Puts one control of the Life Lab at a value. |
| [`life.shape`](#life-shape) | Sets the first picture to a shape. |
| [`life.stop`](#life-stop) | Stops the picture. |
| [`mishear.again`](#mishear-again) | Asks everybody in the Bad Translator to say it again. |
| [`mishear.how`](#mishear-how) | Sets how the room plays the line: one after another, or over each other. |
| [`mishear.keep`](#mishear-keep) | Writes one player's version into the pattern, in place of the notes that were there. |
| [`mishear.keepAll`](#mishear-keepall) | Adds every player's version to the track as a new pattern, in the order of the line. |
| [`mishear.line`](#mishear-line) | Chooses who passes the tune along in the Bad Translator, and in what order. |
| [`mishear.move`](#mishear-move) | Gives somebody another place in the line, asks them back, or sends them home. |
| [`newSchool.move`](#newschool-move) | Changes one cable: its track, its signal, its socket or its amount. |
| [`newSchool.plug`](#newschool-plug) | Joins a signal of a track to a socket of a thing in the film. |
| [`newSchool.unplug`](#newschool-unplug) | Takes one cable off a thing, or all of them. |
| [`radiophonic.choose`](#radiophonic-choose) | Gives one control of the Radiophonic Bench one of its kinds. |
| [`radiophonic.clear`](#radiophonic-clear) | Takes the Radiophonic Bench out of the song. |
| [`radiophonic.keep`](#radiophonic-keep) | Keeps the mix as a take. |
| [`radiophonic.play`](#radiophonic-play) | Plays the mix, or one deck alone. |
| [`radiophonic.put`](#radiophonic-put) | Sets everything about the Radiophonic Bench at once. |
| [`radiophonic.set`](#radiophonic-set) | Puts one control of the Radiophonic Bench at a value. |
| [`radiophonic.stop`](#radiophonic-stop) | Stops the mix. |
| [`radiophonic.wav`](#radiophonic-wav) | Prints the mix as a WAV file. |
| [`stoats.keep`](#stoats-keep) | Gives the beat of the open level a drum track of its own, and plays it in one part of the song. |
| [`stoats.level`](#stoats-level) | Opens a level of Stoats, or your own beat. |
| [`stoats.put`](#stoats-put) | Changes hits on the paths of a drum pattern. |
| [`stoats.row`](#stoats-row) | Writes the whole path of one drum. |
| [`stoats.shuffle`](#stoats-shuffle) | Sets how late every second sixteenth of the drum track is. |
| [`synthbook.clear`](#synthbook-clear) | Takes the Synthbook out of the song. |
| [`synthbook.hear`](#synthbook-hear) | Plays the tune of the open record, round and round, beside the song. |
| [`synthbook.hold`](#synthbook-hold) | Takes away one of the three things that define the open record. |
| [`synthbook.hush`](#synthbook-hush) | Stops the tune of the open record. |
| [`synthbook.keep`](#synthbook-keep) | Puts the rack of the open page on a track, and its riff in a pattern there when you ask for it. |
| [`synthbook.note`](#synthbook-note) | Holds a key of the page in place of the last one. |
| [`synthbook.open`](#synthbook-open) | Turns to a page of the Synthbook. |
| [`synthbook.play`](#synthbook-play) | Switches the open page on. |
| [`synthbook.put`](#synthbook-put) | Sets everything about the Synthbook at once. |
| [`synthbook.record`](#synthbook-record) | Opens the Synth Book at the record of a sound: what it is made of, and the three things that define it. |
| [`synthbook.reset`](#synthbook-reset) | Puts the controls of the open page back as the drawing begins. |
| [`synthbook.set`](#synthbook-set) | Puts one control of the Synthbook at a value. |
| [`synthbook.stop`](#synthbook-stop) | Switches the page off. |
| [`synthbook.strange`](#synthbook-strange) | Puts the open record into one of its strange states, which no player would choose, and plays it. |
| [`synthbook.whole`](#synthbook-whole) | Lets go of the pin or the strange state. |
| [`videotape.clear`](#videotape-clear) | Takes the Videotape Lab out of the song. |
| [`videotape.keep`](#videotape-keep) | Prints one lap of the tape as a clip of 64 frames, and puts the clip in the film. |
| [`videotape.put`](#videotape-put) | Sets everything about the Videotape Lab at once. |
| [`videotape.set`](#videotape-set) | Puts one control of the Videotape Lab at a value. |
| [`west.choose`](#west-choose) | Gives one control of the West Distributor one of its kinds. |
| [`west.clear`](#west-clear) | Takes the West Distributor out of the song. |
| [`west.keep`](#west-keep) | Puts the rack of the lab on a track, set as the lab is. |
| [`west.lead`](#west-lead) | Moves a control lead. |
| [`west.note`](#west-note) | Holds another note in place of the last one. |
| [`west.pin`](#west-pin) | Presses a pin of the distributor. |
| [`west.play`](#west-play) | Switches the lab on. |
| [`west.put`](#west-put) | Sets everything about the West Distributor at once. |
| [`west.resetLeads`](#west-resetleads) | Takes all twenty leads back to the pins of their own names. |
| [`west.set`](#west-set) | Puts one control of the West Distributor at a value. |
| [`west.stop`](#west-stop) | Switches the lab off. |
| [`west.strike`](#west-strike) | Strikes the four gates: the same note again, hard. |
| [`west.use`](#west-use) | Starts from one of the five patches. |

## ants.keep

```text
ants.keep [track=WHOLE] [pattern=WHOLE] [seed=WHOLE] [preset=TEXT]
```

Writes the plan into a pattern, in place of the notes that were there. One undo brings them back.

Table: Arguments of ants.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |
| `pattern` | whole number | No |  |  | The pattern of the track, counted from 0. Without it, the open one. |
| `seed` | whole number | No |  |  | The number of the plan, 0 to 65535. The same number gives the same notes. Without it, the plan of the song. |
| `preset` | string | No |  |  | How the ants work: `stores` repeats a good phrase, `short` keeps to small steps, and `tea` leaves rests. |

Needs: a track with pitched notes. Changes: the notes of the pattern.

Errors: Refused for drums, recordings, empty patterns, and patterns with a mangle or a sub-pattern.

```spl alone
track.select track=2
note.add notes=[[0, "C4", 4], [4, "G4", 4]]
ants.keep track=2 seed=7 preset="short"
```

The song does not change.

See also: [`ants.plan`](cmd-labs.md#ants-plan).

## ants.plan

```text
ants.plan [seed=WHOLE] [preset=TEXT]
```

Chooses the plan of the Ant Farm, or asks for the next one. The room plays it, and the song's notes stay as they are.

Table: Arguments of ants.plan

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `seed` | whole number | No |  |  | The number of the plan, 0 to 65535. The same number gives the same notes. Without it, the next plan. |
| `preset` | string | No |  |  | How the ants work: `stores` repeats a good phrase, `short` keeps to small steps, and `tea` leaves rests. |

Changes: the plan kept with the song.

```spl alone
ants.plan seed=7 preset="tea"
```

```result
song.labs: added {"ants":{"seed":7,"preset":"tea"}}
```

See also: [`ants.keep`](cmd-labs.md#ants-keep).

## chalk.change

```text
chalk.change [list=LIST] [by=NUMBER] [up=NUMBER] [wide=NUMBER] [flip=TRUE] [back=TRUE] [copy=TRUE] [track=WHOLE]
```

Moves, stretches, turns over or copies marks. They go to the lines of the place they come to.

Table: Arguments of chalk.change

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `list` | list | No |  |  | The marks, by their numbers from 0. Without it, all of them. |
| `by` | number | No |  |  | How far to move them in time, in sixteenths. |
| `up` | number | No |  |  | How far to move them up, in cents. |
| `wide` | number | No |  |  | How many times as long they become. |
| `flip` | true or false | No |  |  | `true` turns them upside down. |
| `back` | true or false | No |  |  | `true` plays them from the end. |
| `copy` | true or false | No |  |  | `true` leaves the marks and changes a copy. |
| `track` | whole number | No |  |  | The track that is drawn on, counted from 0. Without it, the selected one. |

Needs: a drawing on the track. Changes: the drawing of the track.

```spl alone
chalk.draw strokes=[{k: 0, m: [0, 6000, 80, 256, 6700, 100, 512, 6400, 60]}]
chalk.change by=32 up=500 copy=true
```

```result
song.tracks[0].chalk.strokes length: was 1, now 2
```

See also: [`chalk.straighten`](cmd-labs.md#chalk-straighten).

## chalk.draw

```text
chalk.draw strokes=LIST [track=WHOLE]
```

Adds marks to the sheet of a track. The lock and the chords say which notes they are.

Table: Arguments of chalk.draw

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `strokes` | list | Yes |  |  | A list of marks. In each, `k` is 0 for a line, 1 for dots, 2 for shade and 3 for a scribble, and `m` is a flat list, three numbers for a point: the time in 1/32 of a sixteenth from the start of the song, the pitch in cents (6000 is C4, and on drums 100 is one line of the kit), and how hard, 1 to 127. |
| `track` | whole number | No |  |  | The track that is drawn on, counted from 0. Without it, the selected one. |

Changes: the drawing of the track.

```spl alone
chalk.draw strokes=[{k: 0, m: [0, 6000, 80, 256, 6700, 100, 512, 6400, 60]}]
```

```result
song.tracks[0].chalk: added a map
```

See also: [`chalk.save`](cmd-labs.md#chalk-save), [`chalk.rub`](cmd-labs.md#chalk-rub).

## chalk.new

```text
chalk.new kind=TEXT [name=TEXT] [lock=TEXT]
```

Adds a track to draw on, with a sound, a colour and a lock of its own. It plays nowhere until it is saved to the grid.

Table: Arguments of chalk.new

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `kind` | string | Yes |  |  | `melody`, `voice`, `flute`, `keys`, `bells`, `chords`, `bass` or `drums`. |
| `name` | string | No |  |  | The name of the track. Without it, the name of the chalk. |
| `lock` | string | No |  |  | The lines that its marks are drawn to, as `track.lock` has them in `to`. |

Needs: room for a track. Changes: the tracks and the scenes.

```spl alone
chalk.new kind="melody" lock="chord"
```

```result
song.tracks length: was 8, now 9
song.scenes[0].pats length: was 8, now 9
```

See also: [`track.lock`](cmd-track.md#track-lock), [`chalk.draw`](cmd-labs.md#chalk-draw).

## chalk.remove

```text
chalk.remove [list=LIST] [track=WHOLE]
```

Takes whole marks off the sheet.

Table: Arguments of chalk.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `list` | list | No |  |  | The marks, by their numbers from 0. Without it, all of them. |
| `track` | whole number | No |  |  | The track that is drawn on, counted from 0. Without it, the selected one. |

Needs: a drawing on the track. Changes: the drawing of the track.

```spl alone
chalk.draw strokes=[{k: 0, m: [0, 6000, 80, 256, 6700, 100, 512, 6400, 60]}]
chalk.remove list=[0]
```

```result
song.tracks[0].chalk.strokes length: was 1, now 0
```

See also: [`chalk.rub`](cmd-labs.md#chalk-rub).

## chalk.rub

```text
chalk.rub path=LIST wide=NUMBER high=NUMBER [track=WHOLE]
```

Rubs out what is under a path. What is left on either side stays.

Table: Arguments of chalk.rub

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `path` | list | Yes |  |  | A list of points, each `[sixteenth, cents]`. |
| `wide` | number | Yes |  |  | How far it reaches to each side, in sixteenths. |
| `high` | number | Yes |  |  | How far it reaches up and down, in cents. |
| `track` | whole number | No |  |  | The track that is drawn on, counted from 0. Without it, the selected one. |

Needs: a drawing on the track. Changes: the drawing of the track.

```spl alone
chalk.draw strokes=[{k: 0, m: [0, 6000, 80, 256, 6700, 100, 512, 6400, 60]}]
chalk.rub path=[[7, 6600], [9, 6700]] wide=0.5 high=300
```

```result
song.tracks[0].chalk.strokes length: was 1, now 2
```

See also: [`chalk.remove`](cmd-labs.md#chalk-remove).

## chalk.save

```text
chalk.save [track=WHOLE]
```

Writes the drawing as notes in clips of its track. The drawing stays, and saving again replaces only the notes that came from it.

Table: Arguments of chalk.save

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, every track with a drawing. |

Needs: a drawing that is not saved yet. Changes: the clips of the track.

```spl alone
chalk.draw strokes=[{k: 0, m: [0, 6000, 80, 256, 6700, 100, 512, 6400, 60]}]
chalk.save
```

```result
song.tracks[0].patterns length: was 1, now 2
song.tracks[0].chalk.put length: was 0, now 2
song.tracks[0].chalk.sum: was 0, now 528043444
song.scenes[0].pats[0]: was 0, now 1
```

See also: [`chalk.draw`](cmd-labs.md#chalk-draw).

## chalk.set

```text
chalk.set [how=TEXT] [hide=TRUE] [track=WHOLE]
```

Says how a chalk plays a line, and hides or shows its sheet.

Table: Arguments of chalk.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `how` | string | No |  |  | `slide` bends one note along the line, as on a violin. `keys` strikes a note for each line of the paper it crosses, as on a piano. |
| `hide` | true or false | No |  |  | `true` hides the sheet. The track is still heard. |
| `track` | whole number | No |  |  | The track that is drawn on, counted from 0. Without it, the selected one. |

Changes: the drawing of the track.

```spl alone
chalk.set how="keys"
```

```result
song.tracks[0].chalk: added {"how":"keys","hide":0,"strokes":[],"put":[],"sum":0}
```

See also: [`chalk.draw`](cmd-labs.md#chalk-draw).

## chalk.straighten

```text
chalk.straighten value=NUMBER [list=LIST] [track=WHOLE]
```

Eases marks to the lines and the grid. Loudness, vibrato and glides stay as they were drawn, and 0 gives the drawing back.

Table: Arguments of chalk.straighten

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | number | Yes |  |  | How far, 0 to 100. |
| `list` | list | No |  |  | The marks, by their numbers from 0. Without it, all of them. |
| `track` | whole number | No |  |  | The track that is drawn on, counted from 0. Without it, the selected one. |

Needs: a drawing on the track. Changes: the drawing of the track.

```spl alone
chalk.draw strokes=[{k: 0, m: [0, 6000, 80, 256, 6700, 100, 512, 6400, 60]}]
chalk.straighten value=60
```

```result
song.tracks[0].chalk.strokes[0].q: added 60
```

See also: [`track.lock`](cmd-track.md#track-lock).

## chordHarp.choose

```text
chordHarp.choose control=TEXT [value=TEXT]
```

Gives one control of the Chord Harp one of its kinds.

Table: Arguments of chordHarp.choose

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `control` | string | Yes |  |  | `"chord"` or `"grid"`. |
| `value` | string | No |  |  | The name of the kind. Without it, the command shows the list. |

Changes: the song's Chord Harp.

```spl alone
chordHarp.choose control="chord" value="Am"
```

```result
song.labs: added {"chordHarp":{"chord":"Am","grid":1,"take":[]}}
```

See also: [`chordHarp.put`](cmd-labs.md#chordharp-put).

## chordHarp.clear

```text
chordHarp.clear
```

Takes the Chord Harp out of the song. It starts new next time.

Needs: the Chord Harp in the song. Changes: the song's Chord Harp.

```spl alone
chordHarp.pluck value=1
chordHarp.clear
```

```result
song.labs: added {}
```

See also: [`chordHarp.put`](cmd-labs.md#chordharp-put).

## chordHarp.erase

```text
chordHarp.erase
```

Clears the take.

Needs: a note in the take. Changes: the song's Chord Harp.

```spl alone
chordHarp.sweep from=1 to=8
chordHarp.erase
```

```result
song.labs: added {"chordHarp":{"chord":"C","grid":1,"take":[]}}
```

See also: [`chordHarp.clear`](cmd-labs.md#chordharp-clear).

## chordHarp.keep

```text
chordHarp.keep [track=WHOLE]
```

Puts the take on a track, as a new pattern.

Table: Arguments of chordHarp.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the track in hand. |

Needs: a note in the take. Changes: the patterns of the track.

```spl alone
chordHarp.sweep from=1 to=8
chordHarp.keep track=1
```

```result
song.tracks[1].patterns length: was 1, now 2
song.tracks[1].cur: was 0, now 1
song.labs: added a map
```

See also: [`chordHarp.sweep`](cmd-labs.md#chordharp-sweep), [`graphical.keep`](cmd-labs.md#graphical-keep).

## chordHarp.pluck

```text
chordHarp.pluck value=WHOLE
```

Plucks one string. The note is heard, and written in the take.

Table: Arguments of chordHarp.pluck

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The string, 1 to 16. The lowest is 1. |

Changes: the song's Chord Harp.

```spl alone
chordHarp.choose control="chord" value="F"
chordHarp.pluck value=3
```

```result
song.labs: added {"chordHarp":{"chord":"F","grid":1,"take":[60]}}
```

See also: [`chordHarp.sweep`](cmd-labs.md#chordharp-sweep), [`chordHarp.keep`](cmd-labs.md#chordharp-keep).

## chordHarp.put

```text
chordHarp.put value=MAP
```

Sets everything about the Chord Harp at once.

Table: Arguments of chordHarp.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | map | Yes |  |  | The state, as a map. What is not in it starts at its usual value. |

Changes: the song's Chord Harp.

```spl alone
chordHarp.put value={"chord": "F", "take": [53, 57, 60]}
```

```result
song.labs: added {"chordHarp":{"chord":"F","grid":1,"take":[53,57,60]}}
```

See also: [`chordHarp.clear`](cmd-labs.md#chordharp-clear).

## chordHarp.strum

```text
chordHarp.strum
```

Plays the chord. Nothing is written.

Needs: a track that can have an instrument.

```spl alone
chordHarp.strum
```

The song does not change.

See also: [`chordHarp.pluck`](cmd-labs.md#chordharp-pluck).

## chordHarp.sweep

```text
chordHarp.sweep from=WHOLE to=WHOLE
```

Plucks each string from one to another, in order.

Table: Arguments of chordHarp.sweep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | whole number | Yes |  |  | The first string, 1 to 16. |
| `to` | whole number | Yes |  |  | The last string, 1 to 16. |

Changes: the song's Chord Harp.

> **Note:** A take holds four bars. After that the strings sound, and nothing is written.

```spl alone
chordHarp.sweep from=1 to=8
```

```result
song.labs: added a map
```

See also: [`chordHarp.pluck`](cmd-labs.md#chordharp-pluck), [`chordHarp.keep`](cmd-labs.md#chordharp-keep).

## controls.back

```text
controls.back
```

Goes up one place in the tree.

```spl alone
controls.open path="Track > Sound"
controls.back
```

The song does not change.

See also: [`controls.open`](cmd-labs.md#controls-open).

## controls.bar

```text
controls.bar by=WHOLE
```

Shows the next bar of steps, or the one before.

Table: Arguments of controls.bar

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  | How many bars. Less than 0 is back. |

```spl alone
controls.bar by=1
```

The song does not change.

See also: [`controls.step`](cmd-labs.md#controls-step).

## controls.enter

```text
controls.enter [row=WHOLE]
```

Goes into the place in a row of the menu, or does what the row says.

Table: Arguments of controls.enter

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `row` | whole number | No |  |  | The row, counted from 0. Without it, the row that is chosen. |

```spl alone
controls.menu
controls.enter row=0
```

The song does not change.

See also: [`controls.back`](cmd-labs.md#controls-back).

## controls.menu

```text
controls.menu
```

Shows the places that can be entered from here, or the knobs again.

```spl alone
controls.menu
```

The song does not change.

See also: [`controls.move`](cmd-labs.md#controls-move), [`controls.enter`](cmd-labs.md#controls-enter).

## controls.move

```text
controls.move by=WHOLE
```

Goes down or up a row of the menu.

Table: Arguments of controls.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  | How many rows. Less than 0 is up. |

```spl alone
controls.menu
controls.move by=1
```

The song does not change.

See also: [`controls.enter`](cmd-labs.md#controls-enter).

## controls.octave

```text
controls.octave by=WHOLE
```

Moves the notes of the pads by octaves.

Table: Arguments of controls.octave

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  | How many octaves. Less than 0 is down. |

```spl alone
controls.octave by=1
```

The song does not change.

See also: [`controls.pad`](cmd-labs.md#controls-pad).

## controls.open

```text
controls.open path=TEXT
```

Goes to a place in the tree by its name.

Table: Arguments of controls.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `path` | string | Yes |  |  | The place, with `>` between its parts. |

```spl alone
controls.open path="Track > Sound"
```

The song does not change.

See also: [`controls.back`](cmd-labs.md#controls-back), [`controls.enter`](cmd-labs.md#controls-enter).

## controls.pad

```text
controls.pad pad=WHOLE [on=TRUE] [tap=TRUE] [velocity=WHOLE]
```

Presses a pad, or lets go of it. It plays its note or drum, or does what it says.

Table: Arguments of controls.pad

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, counted from 0 at the bottom left. |
| `on` | true or false | No |  |  | `false` lets go of the pad. |
| `tap` | true or false | No |  |  | `true` lets the pad go at once. |
| `velocity` | whole number | No |  |  | How hard the pad is hit, 1 to 127. |

```spl alone
controls.pad pad=0 tap=true
```

The song does not change.

See also: [`controls.pads`](cmd-labs.md#controls-pads), [`controls.octave`](cmd-labs.md#controls-octave).

## controls.pads

```text
controls.pads mode=TEXT
```

Chooses what the pads do.

Table: Arguments of controls.pads

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `mode` | string | Yes |  |  | `play` plays notes and drums. `actions` does the things of the place in front. |

```spl alone
controls.pads mode="play"
```

The song does not change.

See also: [`controls.pad`](cmd-labs.md#controls-pad).

## controls.page

```text
controls.page by=WHOLE
```

Shows the next page of knobs, or the one before.

Table: Arguments of controls.page

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `by` | whole number | Yes |  |  | How many pages. Less than 0 is back. |

```spl alone
controls.page by=1
```

The song does not change.

See also: [`controls.turn`](cmd-labs.md#controls-turn).

## controls.set

```text
controls.set knob=WHOLE to=NUMBER
```

Puts a knob at a place in its reach.

Table: Arguments of controls.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `knob` | whole number | Yes |  |  | The knob, counted from 0. |
| `to` | number | Yes |  |  | The place, where 0 is one end and 1 is the other. |

```spl alone
controls.set knob=0 to=0.5
```

```result
song.tracks[0].kit[0].cut: was 110, now 64
```

See also: [`controls.turn`](cmd-labs.md#controls-turn).

## controls.step

```text
controls.step step=WHOLE
```

Adds the hit or the note at a step of the pattern, or removes it.

Table: Arguments of controls.step

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes |  |  | The step, counted from 0. |

```spl alone
controls.track track=0
controls.step step=2
```

```result
song.tracks[0].patterns[0].notes length: was 0, now 1
```

See also: [`controls.bar`](cmd-labs.md#controls-bar).

## controls.touch

```text
controls.touch knob=WHOLE on=TRUE
```

Touches a knob, or lets go of it. All the turns between the two are one step of undo.

Table: Arguments of controls.touch

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `knob` | whole number | Yes |  |  | The knob, counted from 0. |
| `on` | true or false | Yes |  |  | `true` touches the knob. `false` lets go of it. |

```spl alone
controls.touch knob=0 on=true
controls.turn knob=0 by=5
controls.touch knob=0 on=false
```

The song does not change.

See also: [`controls.turn`](cmd-labs.md#controls-turn).

## controls.track

```text
controls.track track=WHOLE
```

Puts a track in front. The knobs, the steps and the pads are then of that track.

Table: Arguments of controls.track

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | Yes |  |  | The track, counted from 0. |

```spl alone
controls.track track=2
```

The song does not change.

See also: [`controls.open`](cmd-labs.md#controls-open).

## controls.turn

```text
controls.turn knob=WHOLE by=NUMBER
```

Turns a knob by clicks. The whole way is 100 clicks.

Table: Arguments of controls.turn

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `knob` | whole number | Yes |  |  | The knob, counted from 0. |
| `by` | number | Yes |  |  | How many clicks. Less than 0 is down. |

```spl alone
controls.turn knob=0 by=-10
```

```result
song.tracks[0].kit[0].cut: was 110, now 97
```

See also: [`controls.set`](cmd-labs.md#controls-set), [`controls.touch`](cmd-labs.md#controls-touch).

## controls.use

```text
controls.use knobs=WHOLE [pads=WHOLE] [steps=WHOLE]
```

Chooses how many knobs, pads and steps the panel Controls has. The places are cut into pages to fit.

Table: Arguments of controls.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `knobs` | whole number | Yes |  |  | How many knobs. |
| `pads` | whole number | No |  |  | How many pads. |
| `steps` | whole number | No |  |  | How many steps in a row. |

```spl alone
controls.use knobs=4 pads=0 steps=0
```

The song does not change.

See also: [`controls.page`](cmd-labs.md#controls-page).

## controls.where

```text
controls.where
```

Says the track, the pattern, the place and the page.

```spl alone
controls.where
```

The song does not change.

See also: [`controls.open`](cmd-labs.md#controls-open).

## copier.bin

```text
copier.bin [sheet=WHOLE]
```

Throws a sheet away. A clip that was kept from it stays in the song.

Table: Arguments of copier.bin

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sheet` | whole number | No |  |  | The number of the sheet. Leave it out for the one on the glass. |

Needs: a sheet on the glass.

This command has no example here. The sound of a track is worked out by the page, with the song open.

See also: [`copier.lay`](cmd-labs.md#copier-lay).

## copier.copy

```text
copier.copy [sheet=WHOLE] [size=NUMBER] [times=WHOLE]
```

Copies a sheet with the settings of the machine, and lays the copy on the glass. The next copy is then a copy of the copy.

Table: Arguments of copier.copy

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sheet` | whole number | No |  |  | The number of the sheet. Leave it out for the one on the glass. |
| `size` | number | No |  |  | The size in percent, 50 to 200. At 141 it is 1.41 times as long and a tritone higher. Leave it out for the size that is set. |
| `times` | whole number | No |  |  | How many copies to make, each of the one before. Leave it out for one. |

Needs: a sheet on the glass.

This command has no example here. The sound of a track is worked out by the page, with the song open.

See also: [`copier.set`](cmd-labs.md#copier-set), [`copier.lamp`](cmd-labs.md#copier-lamp), [`copier.keep`](cmd-labs.md#copier-keep).

## copier.glass

```text
copier.glass [track=WHOLE] [bar=WHOLE] [bars=WHOLE]
```

Prints some bars of a track and lays them on the glass of [the copier](#lab:third-copy) as the original. The song stays as it is. The sheets that lie there stay too.

Table: Arguments of copier.glass

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Leave it out for the selected track. |
| `bar` | whole number | No |  |  | The first bar of the song to take, counted from 1. Leave it out for bar 1. |
| `bars` | whole number | No |  |  | How many bars, 1 to 4. Leave it out for one. |

Needs: a track that plays in those bars.

This command has no example here. The sound of a track is worked out by the page, with the song open.

See also: [`copier.copy`](cmd-labs.md#copier-copy), [`copier.lay`](cmd-labs.md#copier-lay).

## copier.hear

```text
copier.hear [sheet=WHOLE]
```

Plays a sheet round and round, apart from the song.

Table: Arguments of copier.hear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sheet` | whole number | No |  |  | The number of the sheet. Leave it out for the one on the glass. |

Needs: a sheet on the glass.

This command has no example here. The sound of a track is worked out by the page, with the song open.

See also: [`copier.stop`](cmd-labs.md#copier-stop).

## copier.keep

```text
copier.keep [sheet=WHOLE] [track=WHOLE] [bar=WHOLE]
```

Keeps a sheet as a recording, and puts it on an audio track as a clip.

Table: Arguments of copier.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sheet` | whole number | No |  |  | The number of the sheet. Leave it out for the one on the glass. |
| `track` | whole number | No |  |  | An audio track for the clip, counted from 0. Leave it out for a new track. |
| `bar` | whole number | No |  |  | The bar where the clip begins, counted from 1. Leave it out for the bar the original came from. |

Needs: a sheet on the glass. Changes: the tracks of the song.

This command has no example here. The sound of a track is worked out by the page, with the song open.

See also: [`copier.copy`](cmd-labs.md#copier-copy).

## copier.lamp

```text
copier.lamp [sizes=TEXT] [sheet=WHOLE]
```

Copies a sheet in several sizes under one lamp. They set off together and play as one sheet, a canon whose voices keep their own time and their own key.

Table: Arguments of copier.lamp

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sizes` | string | No |  |  | The sizes in percent with a space between them. Leave it out for `"71 100 141"`. |
| `sheet` | whole number | No |  |  | The number of the sheet. Leave it out for the one on the glass. |

Needs: a sheet on the glass.

This command has no example here. The sound of a track is worked out by the page, with the song open.

See also: [`copier.copy`](cmd-labs.md#copier-copy), [`copier.keep`](cmd-labs.md#copier-keep).

## copier.lay

```text
copier.lay sheet=WHOLE
```

Lays one of the sheets on the glass.

Table: Arguments of copier.lay

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `sheet` | whole number | Yes |  |  | The number of the sheet. The original is the first. |

Needs: a sheet with that number.

This command has no example here. The sound of a track is worked out by the page, with the song open.

See also: [`copier.hear`](cmd-labs.md#copier-hear), [`copier.bin`](cmd-labs.md#copier-bin).

## copier.set

```text
copier.set key=TEXT value=NUMBER
```

Changes one setting of the machine. The next copy is made with it.

Table: Arguments of copier.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  | Choose `size`, `contrast`, `crooked`, `wear`, `dirt`, `line`, `jam`, `jamAt` or `seed`. |
| `value` | number | Yes |  |  | A number. `size` is 50 to 200 percent, `crooked` 0 to 12 degrees, `line` the pitch of the whistle in Hz, `seed` which of 999 machines it is, and the others 0 to 100. |

Changes: the copier's settings in the song.

```spl alone
copier.set key="contrast" value=70
```

```result
song.labs: added a map
```

See also: [`copier.use`](cmd-labs.md#copier-use), [`copier.copy`](cmd-labs.md#copier-copy).

## copier.stop

```text
copier.stop
```

Stops the sheet that is playing.

```spl alone
copier.stop
```

The song does not change.

See also: [`copier.hear`](cmd-labs.md#copier-hear).

## copier.use

```text
copier.use preset=TEXT
```

Changes the settings to those of a machine you may have met.

Table: Arguments of copier.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `preset` | string | Yes |  |  | Choose `best`, `toner`, `drum`, `hurry`, `jam` or `perfect`. `perfect` changes nothing. |

Changes: the copier's settings in the song.

```spl alone
copier.use preset="toner"
```

```result
song.labs: added a map
```

See also: [`copier.set`](cmd-labs.md#copier-set).

## drone.back

```text
drone.back [track=WHOLE]
```

Goes back to where the move began.

Table: Arguments of drone.back

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track that has the lab as its instrument, counted from 0. Without it, the command works on the lab in the song. |

Needs: a move that is going on. Changes: the song's drone, or the one on track `t`.

This command has no example here. The move has to be on its way first, and the machine that makes this page does not play it.

See also: [`drone.go`](cmd-labs.md#drone-go), [`drone.stay`](cmd-labs.md#drone-stay).

## drone.carry

```text
drone.carry effect=WHOLE [voice=WHOLE] [track=WHOLE]
```

Moves an effect to another voice, or to those for all.

Table: Arguments of drone.carry

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `effect` | whole number | Yes |  |  | The effect, 1 to 16. |
| `voice` | whole number | No |  |  | The voice, 1 to 4. Without it, the effect is for all the voices. |
| `track` | whole number | No |  |  | The track that has the lab as its instrument, counted from 0. Without it, the command works on the lab in the song. |

Needs: an effect at that number. Changes: the song's drone, or the one on track `t`.

```spl alone
drone.insert type="PHASER" voice=1
drone.carry effect=1 voice=3
```

```result
song.labs.drone.inserts[0].gear: was 1, now 3
song.labs.drone.wires length: was 2, now 3
```

See also: [`drone.insert`](cmd-labs.md#drone-insert), [`drone.remove`](cmd-labs.md#drone-remove).

## drone.choose

```text
drone.choose control=TEXT [value=TEXT] [track=WHOLE]
```

Gives one control of the drone one of its kinds. Choosing a division for `lfo2.div` releases the wheel and keeps song time, or choose FREE to use its rate.

Table: Arguments of drone.choose

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `control` | string | Yes |  |  | The control by name, such as `"v1.cube"`, `"f3.kind"`, `"lfo2.shape"` or `"delay.div"`. |
| `value` | string | No |  |  | The name of the kind. Without it, the command shows the list. |
| `track` | whole number | No |  |  | The track that has the lab as its instrument, counted from 0. Without it, the command works on the lab in the song. |

Changes: the song's drone, or the one on track `t`.

```spl alone
drone.choose control="f3.kind" value="STRING"
```

```result
song.labs: added a map
```

See also: [`drone.set`](cmd-labs.md#drone-set), [`drone.use`](cmd-labs.md#drone-use).

## drone.clear

```text
drone.clear
```

Takes the drone out of the song. It starts new next time.

Needs: a drone in the song. Changes: the song's drone.

```spl alone
drone.use value="glass"
drone.clear
```

```result
song.labs.drone: removed
```

See also: [`drone.use`](cmd-labs.md#drone-use).

## drone.connect

```text
drone.connect lfo=WHOLE to=TEXT [amount=NUMBER] [track=WHOLE]
```

Puts an LFO on a control.

Table: Arguments of drone.connect

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, 1 to 12. |
| `to` | string | Yes |  |  | The control, by the name that `drone.set` uses. |
| `amount` | number | No |  |  | How much, -100 to 100, as a share of the range of the control. |
| `track` | whole number | No |  |  | The track that has the lab as its instrument, counted from 0. Without it, the command works on the lab in the song. |

Changes: the song's drone, or the one on track `t`.

```spl alone
drone.connect lfo=6 to="v2.ratio" amount=20
```

```result
song.labs: added a map
```

See also: [`drone.disconnect`](cmd-labs.md#drone-disconnect), [`drone.set`](cmd-labs.md#drone-set).

## drone.disconnect

```text
drone.disconnect lfo=WHOLE to=TEXT [track=WHOLE]
```

Takes an LFO off a control.

Table: Arguments of drone.disconnect

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `lfo` | whole number | Yes |  |  | The LFO, 1 to 12. |
| `to` | string | Yes |  |  | The control that it moves. |
| `track` | whole number | No |  |  | The track that has the lab as its instrument, counted from 0. Without it, the command works on the lab in the song. |

Needs: an LFO on that control. Changes: the song's drone, or the one on track `t`.

```spl alone
drone.connect lfo=6 to="space"
drone.disconnect lfo=6 to="space"
```

```result
song.labs.drone.routes length: was 9, now 8
```

See also: [`drone.connect`](cmd-labs.md#drone-connect).

## drone.example

```text
drone.example [value=TEXT|WHOLE] [track=WHOLE]
```

Puts the four voices on one of the examples of the tuning.

Table: Arguments of drone.example

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string or whole number | No |  |  | The example, by its name or its number, counted from 1. |
| `track` | whole number | No |  |  | The track that has the lab as its instrument, counted from 0. Without it, the command works on the lab in the song. |

Changes: the song's drone, or the one on track `t`.

```spl alone
drone.tuning value="just"
drone.example value=1
```

```result
song.labs.drone.voices[0].fine: was -2, now 0
song.labs.drone.voices[1].fine: was 5, now 0
song.labs.drone.voices[2].fine: was 3, now 0
song.labs.drone.voices[3].ratio: was 19, now 16
and 1 more changes
```

See also: [`drone.tuning`](cmd-labs.md#drone-tuning).

## drone.forget

```text
drone.forget value=TEXT
```

Deletes a sound that you saved by name.

Table: Arguments of drone.forget

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The name of the sound. |

Needs: a sound saved by that name.

This command has no example here. It needs a sound that you saved in this browser, and the machine that makes this page has none.

See also: [`drone.save`](cmd-labs.md#drone-save).

## drone.go

```text
drone.go [value=TEXT] [track=WHOLE]
```

Starts a slow move to a stored sound.

Table: Arguments of drone.go

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | The place that has the sound: `"A"`, `"B"`, `"C"` or `"D"`. |
| `track` | whole number | No |  |  | The track that has the lab as its instrument, counted from 0. Without it, the command works on the lab in the song. |

Needs: a sound stored there. Changes: the song's drone, or the one on track `t`.

> **Note:** The control `travel.time` sets how long the move takes.

```spl alone
drone.store value="A"
drone.use value="bronze"
drone.set control="travel.time" value="20 s"
drone.go value="A"
```

```result
song.labs.drone.preset: was "bronze", now "cab55"
song.labs.drone.root: was 1, now 2
song.labs.drone.oct: was 3, now 2
song.labs.drone.tuning: was "pelog", now "just"
and 87 more changes
```

See also: [`drone.store`](cmd-labs.md#drone-store), [`drone.hold`](cmd-labs.md#drone-hold), [`drone.back`](cmd-labs.md#drone-back), [`drone.stay`](cmd-labs.md#drone-stay).

## drone.hold

```text
drone.hold [track=WHOLE]
```

Holds the move where it is, or lets it go on.

Table: Arguments of drone.hold

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track that has the lab as its instrument, counted from 0. Without it, the command works on the lab in the song. |

Needs: a move that is going on. Changes: the song's drone, or the one on track `t`.

```spl alone
drone.store value="A"
drone.use value="bronze"
drone.go value="A"
drone.hold
```

```result
song.labs.drone.travel.hold: was 0, now 1
```

See also: [`drone.go`](cmd-labs.md#drone-go).

## drone.insert

```text
drone.insert type=TEXT [voice=WHOLE] [track=WHOLE]
```

Adds an effect to one voice, or to all of them.

Table: Arguments of drone.insert

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `type` | string | Yes |  |  | The effect, such as `"ENSEMBLE"` or `"PHASER"`. |
| `voice` | whole number | No |  |  | The voice, 1 to 4. Without it, the effect is for all the voices. |
| `track` | whole number | No |  |  | The track that has the lab as its instrument, counted from 0. Without it, the command works on the lab in the song. |

Changes: the song's drone, or the one on track `t`.

> **Note:** There is room for eight effects of the voices, and for eight for all.

```spl alone
drone.insert type="ENSEMBLE" voice=2
```

```result
song.labs: added a map
```

See also: [`drone.remove`](cmd-labs.md#drone-remove), [`drone.carry`](cmd-labs.md#drone-carry), [`drone.wire`](cmd-labs.md#drone-wire).

## drone.keep

```text
drone.keep
```

Adds the drone to the song as a track, with the lab as its instrument.

Needs: a free track. Changes: the tracks and scenes of the song.

```spl alone
song.init
drone.use value="glass"
drone.keep
```

```result
song.tracks length: was 8, now 9
song.scenes[0].pats length: was 8, now 9
```

See also: [`drone.song`](cmd-labs.md#drone-song), [`drone.play`](cmd-labs.md#drone-play).

## drone.load

```text
drone.load [value=TEXT]
```

Opens a sound that you saved by name.

Table: Arguments of drone.load

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | The name of the sound. |

Needs: a sound saved by that name. Changes: the song's drone, or the one on track `t`.

This command has no example here. It needs a sound that you saved in this browser, and the machine that makes this page has none.

See also: [`drone.save`](cmd-labs.md#drone-save), [`drone.use`](cmd-labs.md#drone-use).

## drone.out

```text
drone.out from=TEXT amount=NUMBER [track=WHOLE]
```

Sets how much of a thing goes straight out. The rest of its way stays.

Table: Arguments of drone.out

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | string | Yes |  |  | A voice, the feedback, an effect, a place or the bank. |
| `amount` | number | Yes |  |  | How much, 0 to 100. |
| `track` | whole number | No |  |  | The track that has the lab as its instrument, counted from 0. Without it, the command works on the lab in the song. |

Changes: the song's drone, or the one on track `t`.

```spl alone
drone.out from="fb" amount=30
```

```result
song.labs: added a map
```

See also: [`drone.wire`](cmd-labs.md#drone-wire).

## drone.peg

```text
drone.peg voice=WHOLE hole=WHOLE [high=NUMBER] [track=WHOLE]
```

Puts a peg in a hole of the wheel of a voice, or takes it out.

Table: Arguments of drone.peg

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `voice` | whole number | Yes |  |  | The voice, 1 to 4. |
| `hole` | whole number | Yes |  |  | The hole, counted from 1. |
| `high` | number | No |  |  | The height of the peg, 0 to 100. With damper weight at 0 this sets how far the voice opens. Without it, the peg goes in or comes out. |
| `track` | whole number | No |  |  | The track that has the lab as its instrument, counted from 0. Without it, the command works on the lab in the song. |

Changes: the song's drone, or the one on track `t`.

```spl alone
drone.peg voice=1 hole=1
drone.peg voice=1 hole=3 high=60
```

```result
song.labs.drone.voices[0].pegs[2]: was 0, now 60
```

See also: [`drone.set`](cmd-labs.md#drone-set).

## drone.play

```text
drone.play
```

Plays the drone on an engine of its own. The song does not stop.

Needs: a browser that can play sound.

This command has no example here. It needs sound from a browser, and the machine that makes this page has none.

See also: [`drone.stop`](cmd-labs.md#drone-stop), [`drone.keep`](cmd-labs.md#drone-keep).

## drone.put

```text
drone.put value=MAP [track=WHOLE]
```

Sets everything about the drone at once.

Table: Arguments of drone.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | map | Yes |  |  | The state, as a map. What is not in it starts at its usual value. |
| `track` | whole number | No |  |  | The track that has the lab as its instrument, counted from 0. Without it, the command works on the lab in the song. |

Changes: the song's drone, or the one on track `t`.

```spl alone
drone.put value={"root": 2, "space": 60}
```

```result
song.labs: added a map
```

See also: [`drone.use`](cmd-labs.md#drone-use), [`drone.clear`](cmd-labs.md#drone-clear).

## drone.remove

```text
drone.remove effect=WHOLE [track=WHOLE]
```

Takes an effect out. The sound that went to it goes to the next place.

Table: Arguments of drone.remove

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `effect` | whole number | Yes |  |  | The effect: 1 to 8 belong to the voices, and 9 to 16 are for all. |
| `track` | whole number | No |  |  | The track that has the lab as its instrument, counted from 0. Without it, the command works on the lab in the song. |

Needs: an effect at that number. Changes: the song's drone, or the one on track `t`.

```spl alone
drone.insert type="PHASER" voice=1
drone.remove effect=1
```

```result
song.labs.drone.inserts length: was 1, now 0
song.labs.drone.wires length: was 2, now 1
```

See also: [`drone.insert`](cmd-labs.md#drone-insert).

## drone.save

```text
drone.save value=TEXT
```

Saves the sound of the drone by name in this browser.

Table: Arguments of drone.save

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The name, up to 24 letters. |

Needs: a browser that keeps files. Changes: the song's drone, or the one on track `t`.

This command has no example here. It writes to the storage of the browser, and the machine that makes this page has none.

See also: [`drone.load`](cmd-labs.md#drone-load), [`drone.forget`](cmd-labs.md#drone-forget).

## drone.set

```text
drone.set control=TEXT [track=WHOLE] value=NUMBER
```

Puts one control of the drone at a value. For LFOs 1 to 12, `lfo2.wheel` selects peg wheel 1 to 4. The value 0 lets go of the wheel. The value of `lfo2.over` sets the number of LFO cycles from 1 to 8. `lfo2.under` sets how many wheel turns they take, from 1 to 8. For example, 5 over 7 brings the two back together every seven turns. Setting `lfo2.rate` frees it from both clocks. `pulse.follower` sets the weight of the four dampers from 0 to 100. At 0 each peg opens its voice directly. A heavy damper can fly off a high peg and land late. With two or more dampers down, `pulse.bar` goes from −100 to 100. At a positive value each peg lifts all engaged dampers, its own included. At a negative value it closes them. At 0 the dampers move independently.

Table: Arguments of drone.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `control` | string | Yes |  |  | The control by name, such as `"v1.level"`, `"f3.tune"`, `"lfo2.rate"`, `"space"` or `"travel.time"`. A feedback line is `"v1>f3"`, and a cord is `"v1:i9"`. |
| `track` | whole number | No |  |  | The track that has the lab as its instrument, counted from 0. Without it, the command works on the lab in the song. |
| `value` | number | Yes |  |  | The value, as a number or as the text that the control shows. It stays in the range of the control. |

Changes: the song's drone, or the one on track `t`.

```spl alone
drone.set control="v1.level" value=80
drone.set control="delay.time" value="3 s"
```

```result
song.labs.drone.delay.time: was 62, now 87.8476
```

See also: [`drone.choose`](cmd-labs.md#drone-choose), [`drone.put`](cmd-labs.md#drone-put), [`drone.use`](cmd-labs.md#drone-use).

## drone.song

```text
drone.song
```

Opens a new song that has only the drone.

Changes: the whole song. Undo brings the old one back.

```spl alone
drone.use value="glass"
drone.song
say len(song.tracks)
```

```result
1
```

See also: [`drone.keep`](cmd-labs.md#drone-keep).

## drone.stay

```text
drone.stay [track=WHOLE]
```

Ends the move and keeps the sound as it is now.

Table: Arguments of drone.stay

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track that has the lab as its instrument, counted from 0. Without it, the command works on the lab in the song. |

Needs: a move that is going on. Changes: the song's drone, or the one on track `t`.

```spl alone
drone.store value="A"
drone.use value="bronze"
drone.go value="A"
drone.stay
```

```result
song.labs.drone.preset: was "cab55", now "bronze"
song.labs.drone.root: was 2, now 1
song.labs.drone.oct: was 2, now 3
song.labs.drone.tuning: was "just", now "pelog"
and 71 more changes
```

See also: [`drone.go`](cmd-labs.md#drone-go).

## drone.stop

```text
drone.stop
```

Lets the drone go silent.

Needs: the drone playing.

This command has no example here. It needs a drone that plays, and the machine that makes this page has no sound.

See also: [`drone.play`](cmd-labs.md#drone-play).

## drone.store

```text
drone.store [value=TEXT] [track=WHOLE]
```

Stores the sound as it is now in one of four places.

Table: Arguments of drone.store

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | The place: `"A"`, `"B"`, `"C"` or `"D"`. |
| `track` | whole number | No |  |  | The track that has the lab as its instrument, counted from 0. Without it, the command works on the lab in the song. |

Changes: the song's drone, or the one on track `t`.

```spl alone
drone.store value="A"
```

```result
song.labs: added a map
```

See also: [`drone.go`](cmd-labs.md#drone-go).

## drone.tie

```text
drone.tie from=TEXT to=TEXT [amount=NUMBER] [track=WHOLE]
```

Draws a line in the feedback circle, from one voice or module to another.

Table: Arguments of drone.tie

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | string | Yes |  |  | Where the sound comes from: `"v1"` to `"v4"` or `"f1"` to `"f8"`. |
| `to` | string | Yes |  |  | Where the sound goes. It can be the same one. |
| `amount` | number | No |  |  | How much, 0 to 100. |
| `track` | whole number | No |  |  | The track that has the lab as its instrument, counted from 0. Without it, the command works on the lab in the song. |

Changes: the song's drone, or the one on track `t`.

```spl alone
drone.tie from="v1" to="f3" amount=40
```

```result
song.labs: added a map
```

See also: [`drone.untie`](cmd-labs.md#drone-untie), [`drone.wire`](cmd-labs.md#drone-wire).

## drone.tuning

```text
drone.tuning [value=TEXT] [track=WHOLE]
```

Chooses the pitches that the voices can stand on. Each voice goes to the nearest one.

Table: Arguments of drone.tuning

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | The tuning, such as `"just"`, `"et12"`, `"slendro"` or `"welltuned"`. |
| `track` | whole number | No |  |  | The track that has the lab as its instrument, counted from 0. Without it, the command works on the lab in the song. |

Changes: the song's drone, or the one on track `t`.

```spl alone
drone.tuning value="slendro"
```

```result
song.labs: added a map
```

See also: [`drone.example`](cmd-labs.md#drone-example), [`drone.set`](cmd-labs.md#drone-set).

## drone.untie

```text
drone.untie from=TEXT to=TEXT [track=WHOLE]
```

Takes a feedback line away, and the LFOs that moved it.

Table: Arguments of drone.untie

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | string | Yes |  |  | Where the line starts. |
| `to` | string | Yes |  |  | Where the line ends. |
| `track` | whole number | No |  |  | The track that has the lab as its instrument, counted from 0. Without it, the command works on the lab in the song. |

Needs: a line between the two. Changes: the song's drone, or the one on track `t`.

```spl alone
drone.tie from="v1" to="f3"
drone.untie from="v1" to="f3"
```

```result
song.labs.drone.ties length: was 7, now 6
```

See also: [`drone.tie`](cmd-labs.md#drone-tie).

## drone.unwire

```text
drone.unwire from=TEXT to=TEXT [track=WHOLE]
```

Takes a cord away. A thing with no cord goes to its usual place.

Table: Arguments of drone.unwire

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | string | Yes |  |  | Where the cord starts. |
| `to` | string | Yes |  |  | Where the cord ends. |
| `track` | whole number | No |  |  | The track that has the lab as its instrument, counted from 0. Without it, the command works on the lab in the song. |

Needs: a cord between the two. Changes: the song's drone, or the one on track `t`.

```spl alone
drone.wire from="fb" to="bank"
drone.unwire from="fb" to="bank"
```

```result
song.labs.drone.wires length: was 1, now 0
```

See also: [`drone.wire`](cmd-labs.md#drone-wire).

## drone.use

```text
drone.use [value=TEXT] [track=WHOLE]
```

Starts from one of the drones in the list. The sounds stored as A to D stay.

Table: Arguments of drone.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | The name of the drone, such as `"tanpura"`, `"glass"` or `"hurdy"`. Without it, the command shows the list. |
| `track` | whole number | No |  |  | The track that has the lab as its instrument, counted from 0. Without it, the command works on the lab in the song. |

Changes: the song's drone, or the one on track `t`.

```spl alone
drone.use value="tanpura"
```

```result
song.labs: added a map
```

See also: [`drone.set`](cmd-labs.md#drone-set), [`drone.tuning`](cmd-labs.md#drone-tuning), [`drone.load`](cmd-labs.md#drone-load).

## drone.wire

```text
drone.wire from=TEXT to=TEXT [amount=NUMBER] [track=WHOLE]
```

Draws a cord from a voice, an effect or the filter bank to another place.

Table: Arguments of drone.wire

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | string | Yes |  |  | A voice (`"v1"`), the feedback (`"fb"`), an effect (`"i9"`), a voice in its place (`"p1"`) or `"bank"`. |
| `to` | string | Yes |  |  | An effect, a place, `"bank"` or `"out"`. |
| `amount` | number | No |  |  | How much, 0 to 100. |
| `track` | whole number | No |  |  | The track that has the lab as its instrument, counted from 0. Without it, the command works on the lab in the song. |

Changes: the song's drone, or the one on track `t`.

```spl alone
drone.wire from="fb" to="bank" amount=50
```

```result
song.labs: added a map
```

See also: [`drone.unwire`](cmd-labs.md#drone-unwire), [`drone.out`](cmd-labs.md#drone-out), [`drone.insert`](cmd-labs.md#drone-insert).

## filmLab.choose

```text
filmLab.choose control=TEXT [value=TEXT]
```

Gives one control of the Film Lab one of its kinds.

Table: Arguments of filmLab.choose

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `control` | string | Yes |  |  | The control: `"blend"`, or `"soundtrack"` when a mix is kept. |
| `value` | string | No |  |  | The name of the kind. Without it, the command shows the list. |

Changes: the song's Film Lab.

```spl alone
filmLab.choose control="blend" value="CONTACT"
```

```result
song.labs: added a map
```

See also: [`filmLab.put`](cmd-labs.md#filmlab-put).

## filmLab.clear

```text
filmLab.clear
```

Takes the Film Lab out of the song. It starts new next time.

Needs: the Film Lab in the song. Changes: the song's Film Lab.

```spl alone
filmLab.set control="weave" value=4
filmLab.clear
```

```result
song.labs: added {}
```

See also: [`filmLab.put`](cmd-labs.md#filmlab-put).

## filmLab.keep

```text
filmLab.keep
```

Prints the 64 frames as a clip, and puts the clip in the scene that `to` says.

Needs: the source of each strip in the film, and a browser. Changes: the film.

This command has no example here. The pictures are made in a browser, and the machine that makes this page is not one.

See also: [`filmLab.open`](cmd-labs.md#filmlab-open), [`filmLab.sheet`](cmd-labs.md#filmlab-sheet).

## filmLab.mark

```text
filmLab.mark strip=TEXT frame=WHOLE points=LIST [tool=TEXT] [width=NUMBER]
```

Draws on one frame of a strip. The mark comes back each time that its frame does.

Table: Arguments of filmLab.mark

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `strip` | string | Yes |  |  | The strip, `"a"` or `"b"`. |
| `frame` | whole number | Yes |  |  | The frame of the strip. 1 is the first. |
| `points` | list | Yes |  |  | The places that the mark goes through, each `[across, down]`. The picture is 384 by 216. |
| `tool` | string | No |  |  | `"SCRATCH"`, `"INK"`, `"CARMINE"` or `"PUNCH"`. `SCRATCH` if left out. |
| `width` | number | No |  |  | How wide, 1 to 16. 3 if left out. A punched hole is four times as wide. |

Changes: the song's Film Lab.

```spl alone
filmLab.mark strip="a" frame=3 tool="INK" width=4 points=[[40, 20], [300, 180]]
```

```result
song.labs: added a map
```

See also: [`filmLab.unmark`](cmd-labs.md#filmlab-unmark).

## filmLab.movie

```text
filmLab.movie
```

Prints the frames once over the soundtrack, as a film file.

Needs: a soundtrack, which is a mix kept on the Radiophonic Bench, and a browser. Changes: nothing in the song.

This command has no example here. The pictures are made in a browser, and the machine that makes this page is not one.

See also: [`filmLab.sheet`](cmd-labs.md#filmlab-sheet).

## filmLab.open

```text
filmLab.open [value=TEXT]
```

Sets the Film Lab as it was when a print was made.

Table: Arguments of filmLab.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | The id of the print. Without it, the command shows the list. |

Needs: a print of this lab in the film. Changes: the song's Film Lab.

This command has no example here. The pictures are made in a browser, and the machine that makes this page is not one.

See also: [`filmLab.keep`](cmd-labs.md#filmlab-keep).

## filmLab.put

```text
filmLab.put value=MAP
```

Sets everything about the Film Lab at once.

Table: Arguments of filmLab.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | map | Yes |  |  | The state, as a map. What is not in it starts at its usual value. |

Changes: the song's Film Lab.

```spl alone
filmLab.put value={"weave": 5, "fps": 8}
```

```result
song.labs: added a map
```

See also: [`filmLab.clear`](cmd-labs.md#filmlab-clear).

## filmLab.set

```text
filmLab.set control=TEXT value=NUMBER
```

Puts one control of the Film Lab at a value.

Table: Arguments of filmLab.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `control` | string | Yes |  |  | The control by name: `"a.length"`, `"a.shift"`, `"a.exposure"`, `"a.x"`, the same for strip `b`, `"weave"`, `"fps"` or `"to"`. |
| `value` | number | Yes |  |  | The value, as a number or as the text that the control shows. It stays in the range of the control. |

Changes: the song's Film Lab.

```spl alone
filmLab.set control="b.length" value=15
```

```result
song.labs: added a map
```

See also: [`filmLab.put`](cmd-labs.md#filmlab-put), [`filmLab.choose`](cmd-labs.md#filmlab-choose).

## filmLab.sheet

```text
filmLab.sheet
```

Prints the 64 frames as one PNG picture file, eight across.

Needs: the source of each strip in the film, and a browser. Changes: nothing in the song.

This command has no example here. The pictures are made in a browser, and the machine that makes this page is not one.

See also: [`filmLab.keep`](cmd-labs.md#filmlab-keep), [`filmLab.movie`](cmd-labs.md#filmlab-movie).

## filmLab.source

```text
filmLab.source strip=TEXT [value=TEXT]
```

Puts a picture on a strip of the Film Lab.

Table: Arguments of filmLab.source

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `strip` | string | Yes |  |  | The strip, `"a"` or `"b"`. |
| `value` | string | No |  |  | A scene of the film by its number (`"1"` is the first), or a print by its id, or `"black"` or `"clear"` for leader. Without it, the command shows the list. |

Changes: the song's Film Lab.

```spl alone
filmLab.source strip="b" value="black"
```

```result
song.labs: added a map
```

See also: [`filmLab.set`](cmd-labs.md#filmlab-set), [`filmLab.keep`](cmd-labs.md#filmlab-keep).

## filmLab.unmark

```text
filmLab.unmark strip=TEXT
```

Takes the last mark off a strip.

Table: Arguments of filmLab.unmark

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `strip` | string | Yes |  |  | The strip, `"a"` or `"b"`. |

Needs: a mark on that strip. Changes: the song's Film Lab.

```spl alone
filmLab.mark strip="a" frame=1 points=[[20, 20], [200, 100]]
filmLab.unmark strip="a"
```

```result
song.labs: added a map
```

See also: [`filmLab.mark`](cmd-labs.md#filmlab-mark).

## fork.chord

```text
fork.chord cents=LIST [to=LIST] [length=NUMBER]
```

Writes a chord at the start of the pattern of one track or several. Each note takes the nearest key and bends to its exact place.

Table: Arguments of fork.chord

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `cents` | list | Yes |  |  | The notes, in cents above middle C. 0 is middle C itself. |
| `to` | list | No |  |  | A list of tracks, counted from 0. Without it, the selected one. |
| `length` | number | No |  |  | How long the notes are, in steps. Without it, the whole pattern. |

Needs: a track with pitched notes. Changes: the notes at the pattern's first step.

```spl alone
fork.chord cents=[0, 435, 884] to=[2]
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 3
```

See also: [`fork.scale`](cmd-labs.md#fork-scale).

## fork.scale

```text
fork.scale [cents=LIST] [period=NUMBER] [where=TEXT] [track=WHOLE] [part=TEXT] [weak=TRUE] [name=TEXT]
```

Writes the notes that suit a sound as the tuning of the song or of one track. Without `cents` they are a fork's own.

Table: Arguments of fork.scale

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `cents` | list | No |  |  | Rising distances from the first note, in cents. The first note, 0, is left out. |
| `period` | number | No |  |  | Where the scale begins again, in cents. Without it, 1200. |
| `where` | string | No |  |  | `song` or `track`. Without it, the song. |
| `track` | whole number | No |  |  | The track to tune, counted from 0. Without it, the selected one. With no `cents`, also the fork that is measured. |
| `part` | string | No |  |  | `tap` or `ring`: which part of a fork's sound the notes suit. Without it, the ring. |
| `weak` | true or false | No |  |  | `true` takes a fork's weak notes too. |
| `name` | string | No |  |  | A word for the tuning's name, after FORK. |

Needs: a fork, or `cents`. Changes: the tuning.

```spl alone
fork.scale cents=[316, 386, 498, 702, 884] where="song"
```

```result
song.tuning: added a map
```

See also: [`fork.chord`](cmd-labs.md#fork-chord), [`tuning.set`](cmd-track.md#tuning-set).

## fork.set

```text
fork.set key=TEXT value=NUMBER [track=WHOLE]
```

Changes one setting of a fork. The tuning of its track follows, unless somebody put another tuning there.

Table: Arguments of fork.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  | `tine1` to `tine4` (millimetres, 36 to 70), `ring` (seconds, 0.2 to 8) or `hard` (percent). |
| `value` | number | Yes |  |  | The value, in the setting's own unit. |
| `track` | whole number | No |  |  | The fork's track, counted from 0. Without it, the selected track if it has a fork, else the first fork. |

Needs: a fork. Changes: the fork's sound and the tuning of its track.

```spl alone
fork.use
fork.set key="tine3" value=41
```

```result
song.tracks[8].patch.ops[2].fine: was 442.62, now 687.13
song.tracks[8].patch.ops[2].env.d: was 2323, now 2017
song.tracks[8].patch.ops[2].env.r: was 697, now 605
song.tracks[8].tuning.scale length: was 4, now 2
```

See also: [`fork.use`](cmd-labs.md#fork-use).

## fork.use

```text
fork.use [preset=TEXT] [track=WHOLE] [fresh=TRUE]
```

Puts a fork on a track of its own, tuned to the notes that suit it, or changes the fork there is.

Table: Arguments of fork.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `preset` | string | No |  |  | `dinner`, `salad`, `carving`, `bent` or `toy`. |
| `track` | whole number | No |  |  | The fork's track, counted from 0. Without it, the selected track if it has a fork, else the first fork. |
| `fresh` | true or false | No |  |  | `true` adds another fork. |

Needs: room for a track, for a new fork. Changes: the fork's sound and the tuning of its track.

```spl alone
fork.use preset="carving"
```

```result
song.tracks length: was 8, now 9
song.scenes[0].pats length: was 8, now 9
```

See also: [`fork.set`](cmd-labs.md#fork-set), [`fork.scale`](cmd-labs.md#fork-scale).

## game.make

```text
game.make text=TEXT
```

Gives Stoats the levels of a [game block](../spl-games.md). The block calls this command, so a script seldom does.

Table: Arguments of game.make

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `text` | string | Yes | up to 20,000 characters |  | The game, from its first line to its `end`. |

Changes: the levels kept with the song.

Errors: Refused for an actor or a tile that Stoats does not have.

This command has no example here. A game block does it. See [The game block](../spl-games.md).

See also: [`stoats.level`](cmd-labs.md#stoats-level).

## glitchLab.choose

```text
glitchLab.choose control=TEXT [value=TEXT]
```

Gives one control of the Glitch Lab one of its kinds.

Table: Arguments of glitchLab.choose

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `control` | string | Yes |  |  | The control: `"mode"`, `"way"`, or `"soundtrack"` when a mix is kept. |
| `value` | string | No |  |  | The name of the kind. Without it, the command shows the list. |

Changes: the song's Glitch Lab.

```spl alone
glitchLab.choose control="mode" value="BLOCK HOLD"
```

```result
song.labs: added a map
```

See also: [`glitchLab.put`](cmd-labs.md#glitchlab-put).

## glitchLab.clear

```text
glitchLab.clear
```

Takes the Glitch Lab out of the song. It starts new next time.

Needs: the Glitch Lab in the song. Changes: the song's Glitch Lab.

```spl alone
glitchLab.set control="beats" value=1
glitchLab.clear
```

```result
song.labs: added {}
```

See also: [`glitchLab.put`](cmd-labs.md#glitchlab-put).

## glitchLab.keep

```text
glitchLab.keep
```

Prints the 64 frames as a clip, and puts the clip in the scene that `to` says.

Needs: the source of each strip in the film, and a browser. Changes: the film.

This command has no example here. The pictures are made in a browser, and the machine that makes this page is not one.

See also: [`glitchLab.open`](cmd-labs.md#glitchlab-open), [`glitchLab.sheet`](cmd-labs.md#glitchlab-sheet).

## glitchLab.movie

```text
glitchLab.movie
```

Prints the frames once over the soundtrack, as a film file.

Needs: a soundtrack, which is a mix kept on the Radiophonic Bench, and a browser. Changes: nothing in the song.

This command has no example here. The pictures are made in a browser, and the machine that makes this page is not one.

See also: [`glitchLab.sheet`](cmd-labs.md#glitchlab-sheet).

## glitchLab.open

```text
glitchLab.open [value=TEXT]
```

Sets the Glitch Lab as it was when a print was made.

Table: Arguments of glitchLab.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | The id of the print. Without it, the command shows the list. |

Needs: a print of this lab in the film. Changes: the song's Glitch Lab.

This command has no example here. The pictures are made in a browser, and the machine that makes this page is not one.

See also: [`glitchLab.keep`](cmd-labs.md#glitchlab-keep).

## glitchLab.put

```text
glitchLab.put value=MAP
```

Sets everything about the Glitch Lab at once.

Table: Arguments of glitchLab.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | map | Yes |  |  | The state, as a map. What is not in it starts at its usual value. |

Changes: the song's Glitch Lab.

```spl alone
glitchLab.put value={"mode": "SIGNAL SMEAR", "depth": 50}
```

```result
song.labs: added a map
```

See also: [`glitchLab.clear`](cmd-labs.md#glitchlab-clear).

## glitchLab.set

```text
glitchLab.set control=TEXT value=NUMBER
```

Puts one control of the Glitch Lab at a value.

Table: Arguments of glitchLab.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `control` | string | Yes |  |  | The control: `"depth"`, `"beats"`, `"fps"` or `"to"`. |
| `value` | number | Yes |  |  | The value, as a number or as the text that the control shows. It stays in the range of the control. |

Changes: the song's Glitch Lab.

```spl alone
glitchLab.set control="depth" value="40%"
```

```result
song.labs: added a map
```

See also: [`glitchLab.put`](cmd-labs.md#glitchlab-put), [`glitchLab.choose`](cmd-labs.md#glitchlab-choose).

## glitchLab.setWipe

```text
glitchLab.setWipe
```

Makes the damage the change that the scene on strip b comes in with.

Needs: `way` at `WIPE A INTO B`, and two scenes of the film, one after the other. Changes: the film.

This command has no example here. It needs a film with two scenes, and a new song has none until a browser shows one.

See also: [`glitchLab.choose`](cmd-labs.md#glitchlab-choose), [`glitchLab.source`](cmd-labs.md#glitchlab-source).

## glitchLab.sheet

```text
glitchLab.sheet
```

Prints the 64 frames as one PNG picture file, eight across.

Needs: the source of each strip in the film, and a browser. Changes: nothing in the song.

This command has no example here. The pictures are made in a browser, and the machine that makes this page is not one.

See also: [`glitchLab.keep`](cmd-labs.md#glitchlab-keep), [`glitchLab.movie`](cmd-labs.md#glitchlab-movie).

## glitchLab.source

```text
glitchLab.source strip=TEXT [value=TEXT]
```

Puts a picture on a strip of the Glitch Lab.

Table: Arguments of glitchLab.source

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `strip` | string | Yes |  |  | The strip, `"a"` or `"b"`. |
| `value` | string | No |  |  | A scene of the film by its number (`"1"` is the first), or a print by its id. Without it, the command shows the list. |

Changes: the song's Glitch Lab.

```spl alone
glitchLab.source strip="b" value="1"
```

```result
song.labs: added a map
```

See also: [`glitchLab.set`](cmd-labs.md#glitchlab-set), [`glitchLab.keep`](cmd-labs.md#glitchlab-keep).

## graphical.cell

```text
graphical.cell step=WHOLE row=WHOLE [on=TRUE]
```

Draws a mark on the picture, or takes one off.

Table: Arguments of graphical.cell

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes |  |  | The step, 1 to 32. |
| `row` | whole number | Yes |  |  | The row, 1 to 16. The lowest is 1. |
| `on` | true or false | No |  |  | `true` for a mark, `false` for none. Without it, the mark goes on if it is off, and off if it is on. |

Changes: the song's Graphical Sound bench.

```spl alone
graphical.cell step=1 row=4 on=true
```

```result
song.labs: added a map
```

See also: [`graphical.wipe`](cmd-labs.md#graphical-wipe), [`graphical.keep`](cmd-labs.md#graphical-keep).

## graphical.choose

```text
graphical.choose control=TEXT [value=TEXT]
```

Gives one control of the Graphical Sound bench one of its kinds.

Table: Arguments of graphical.choose

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `control` | string | Yes |  |  | `"tuning"`. |
| `value` | string | No |  |  | The name of the kind. Without it, the command shows the list. |

Changes: the song's Graphical Sound bench.

```spl alone
graphical.choose control="tuning" value="HARMONIC SERIES"
```

```result
song.labs: added a map
```

See also: [`graphical.put`](cmd-labs.md#graphical-put).

## graphical.clear

```text
graphical.clear
```

Takes the Graphical Sound bench out of the song. It starts new next time.

Needs: the Graphical Sound bench in the song. Changes: the song's Graphical Sound bench.

```spl alone
graphical.rhythmicon
graphical.clear
```

```result
song.labs.graphical: removed
```

See also: [`graphical.put`](cmd-labs.md#graphical-put).

## graphical.discs

```text
graphical.discs [to=WHOLE] [track=WHOLE]
```

Puts sixteen turning discs in the film, one for each row of the picture.

Table: Arguments of graphical.discs

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `to` | whole number | No |  |  | The scene that gets the clip, counted from 1. 1 if left out. |
| `track` | whole number | No |  |  | The track whose notes make the discs glow, counted from 0. |

Needs: a browser. Changes: the film.

This command has no example here. The pictures are made in a browser, and the machine that makes this page is not one.

See also: [`newSchool.plug`](cmd-labs.md#newschool-plug).

## graphical.keep

```text
graphical.keep [track=WHOLE]
```

Puts the picture on a track, as a new pattern of two bars. A harmonic goes to the nearest key.

Table: Arguments of graphical.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the track in hand. |

Needs: a mark on the picture. Changes: the patterns of the track.

```spl alone
graphical.keep track=2
```

```result
song.tracks[2].patterns length: was 1, now 2
song.tracks[2].cur: was 0, now 1
```

See also: [`graphical.discs`](cmd-labs.md#graphical-discs), [`chordHarp.keep`](cmd-labs.md#chordharp-keep).

## graphical.play

```text
graphical.play
```

Plays the picture round and round at the tempo of the song.

Needs: a browser.

This command has no example here. It needs a browser's sound, and the machine that makes this page is not a browser.

See also: [`graphical.stop`](cmd-labs.md#graphical-stop).

## graphical.put

```text
graphical.put value=MAP
```

Sets everything about the Graphical Sound bench at once.

Table: Arguments of graphical.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | map | Yes |  |  | The state, as a map. What is not in it starts at its usual value. |

Changes: the song's Graphical Sound bench.

> **Note:** `columns` has a number for each step. It is the sum of 1 for the lowest row, 2 for the next, 4 for the next, up to 32768.

```spl alone
graphical.put value={"columns": [1, 2, 4, 8, 16, 8, 4, 2]}
```

```result
song.labs: added a map
```

See also: [`graphical.clear`](cmd-labs.md#graphical-clear).

## graphical.rhythmicon

```text
graphical.rhythmicon
```

Draws eight harmonics. Each beats as many times in the picture as its number.

Changes: the song's Graphical Sound bench.

```spl alone
graphical.rhythmicon
```

```result
song.labs: added a map
```

See also: [`graphical.choose`](cmd-labs.md#graphical-choose).

## graphical.stop

```text
graphical.stop
```

Stops the picture.

Needs: the picture playing.

This command has no example here. It needs a browser's sound, and the machine that makes this page is not a browser.

See also: [`graphical.play`](cmd-labs.md#graphical-play).

## graphical.wipe

```text
graphical.wipe
```

Takes every mark off the picture.

Needs: a mark on the picture. Changes: the song's Graphical Sound bench.

```spl alone
graphical.wipe
```

```result
song.labs: added a map
```

See also: [`graphical.cell`](cmd-labs.md#graphical-cell).

## hand.lane

```text
hand.lane [target=TEXT] [what=TEXT] [to=WHOLE] [pattern=WHOLE] [track=WHOLE]
```

Writes the stroke as an automation lane that goes round in the board's own length.

Table: Arguments of hand.lane

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `target` | string | No |  |  | What the lane moves, such as `CUTOFF` or `LEVEL`. Without it, `CUTOFF`. |
| `what` | string | No |  |  | `height`, `press`, `speed` or `place`. Without it, `height`. |
| `to` | whole number | No |  |  | The track that gets the lane, counted from 0. Without it, the selected one. |
| `pattern` | whole number | No |  |  | The pattern of the track, counted from 0. Without it, the open one. |
| `track` | whole number | No |  |  | The board's track, counted from 0. Without it, the selected track if it has a board, else the first board. |

Needs: a board with something on it. Changes: one lane of the pattern.

```spl alone
hand.write strokes=[[200, 500, 60, 0, 500, 420, 70, 220], [600, 300, 60, 480, 610, 300, 60, 510]]
hand.lane to=2 target="CUTOFF" what="height"
```

```result
song.tracks[2].patterns[0].lanes length: was 0, now 1
```

See also: [`hand.notes`](cmd-labs.md#hand-notes).

## hand.notes

```text
hand.notes [to=WHOLE] [pad=WHOLE] [pattern=WHOLE] [track=WHOLE]
```

Writes the places where the chalk lands as notes of a drum track, each as early or late as it was.

Table: Arguments of hand.notes

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `to` | whole number | No |  |  | The drum track, counted from 0. Without it, the selected track if it is one, else the first. |
| `pad` | whole number | No |  |  | The pad, counted from 0. Without it, the first hat or shaker. |
| `pattern` | whole number | No |  |  | The pattern of the track, counted from 0. Without it, the open one. |
| `track` | whole number | No |  |  | The board's track, counted from 0. Without it, the selected track if it has a board, else the first board. |

Needs: a board with something on it, and a drum track. Changes: the pad's notes in the pattern. A pattern shorter than the writing is repeated until it is as long.

```spl alone
hand.write strokes=[[200, 500, 60, 0, 500, 420, 70, 220], [600, 300, 60, 480, 610, 300, 60, 510]]
hand.notes
```

```result
song.tracks[0].patterns[0].notes length: was 0, now 8
```

See also: [`hand.lane`](cmd-labs.md#hand-lane).

## hand.set

```text
hand.set key=TEXT value=NUMBER [track=WHOLE]
```

Changes one setting of a board.

Table: Arguments of hand.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `key` | string | Yes |  |  | `tool` (0 chalk, 1 pencil, 2 marker), `board` (0 slate, 1 paper, 2 glass), `angle` (degrees), `weight`, `squeal`, `taps` and `ruler` (percent), `size` (times), `level` (dB), `dots` (0 by hand, then 1 to 5 for more in a beat) or `beats`. |
| `value` | number | Yes |  |  | The value, in the setting's own unit. |
| `track` | whole number | No |  |  | The board's track, counted from 0. Without it, the selected track if it has a board, else the first board. |

Needs: a board. Changes: the settings of the board's insert.

```spl alone
hand.write strokes=[[200, 500, 60, 0, 500, 420, 70, 220], [600, 300, 60, 480, 610, 300, 60, 510]]
hand.set key="angle" value=72
```

```result
song.tracks[8].inserts[0].p[2]: was 40, now 80
```

See also: [`hand.use`](cmd-labs.md#hand-use).

## hand.use

```text
hand.use [preset=TEXT] [track=WHOLE] [fresh=TRUE]
```

Puts up a board on a track of its own, or gives the one there is another chalk.

Table: Arguments of hand.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `preset` | string | No |  |  | `chalk`, `shaker`, `tops`, `dotted` or `bird`. What is written stays. An empty board gets an example. |
| `track` | whole number | No |  |  | The board's track, counted from 0. Without it, the selected track if it has a board, else the first board. |
| `fresh` | true or false | No |  |  | `true` puts up another board. |

Needs: room for a track, for a new board. Changes: the tracks, and the board's program and settings.

```spl alone
hand.use preset="shaker"
```

```result
song.tracks length: was 8, now 9
song.scenes[0].pats length: was 8, now 9
song.micro: added a list of 1
```

See also: [`hand.write`](cmd-labs.md#hand-write), [`hand.set`](cmd-labs.md#hand-set).

## hand.wipe

```text
hand.wipe [track=WHOLE]
```

Wipes the board. An empty board is off and costs nothing.

Table: Arguments of hand.wipe

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The board's track, counted from 0. Without it, the selected track if it has a board, else the first board. |

Needs: a board with something on it. Changes: the board's drawing.

```spl alone
hand.write strokes=[[200, 500, 60, 0, 500, 420, 70, 220], [600, 300, 60, 480, 610, 300, 60, 510]]
hand.wipe
```

```result
song.tracks[8].inserts[0].on: was 1, now 0
song.micro[0].tables[0].data length: was 4096, now 8
song.micro[0].hand.strokes length: was 2, now 0
```

See also: [`hand.write`](cmd-labs.md#hand-write).

## hand.write

```text
hand.write strokes=LIST [beats=WHOLE] [fresh=TRUE] [track=WHOLE]
```

Writes strokes on the board, after those that are there. The board goes round in whole beats.

Table: Arguments of hand.write

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `strokes` | list | Yes |  |  | A list of strokes. Each is a flat list of whole numbers, four for a point: across (0 to 1000), down (0 to 1600), pressure (0 to 100) and time in milliseconds. |
| `beats` | whole number | No |  |  | How many beats it takes to go round, 1 to 32. Without it, the nearest of 1, 2, 4, 8, 16 and 32. |
| `fresh` | true or false | No |  |  | `true` writes on another board. |
| `track` | whole number | No |  |  | The board's track, counted from 0. Without it, the selected track if it has a board, else the first board. |

Needs: room for a track, for a new board. Changes: the board's drawing and its length.

Errors: Refused when a stroke has fewer than two points, when its times go back, or when the board is full (400 strokes, 6000 points).

```spl alone
hand.write strokes=[[200, 500, 60, 0, 500, 420, 70, 220], [600, 300, 60, 480, 610, 300, 60, 510]] beats=2
```

```result
song.tracks length: was 8, now 9
song.scenes[0].pats length: was 8, now 9
song.micro: added a list of 1
```

See also: [`hand.wipe`](cmd-labs.md#hand-wipe), [`hand.notes`](cmd-labs.md#hand-notes).

## life.cell

```text
life.cell step=WHOLE row=WHOLE [on=TRUE]
```

Makes one cell of the first picture, or takes it away.

Table: Arguments of life.cell

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `step` | whole number | Yes |  |  | The step, counted from 1. |
| `row` | whole number | Yes |  |  | The row, counted from 1. The lowest key is 1. |
| `on` | true or false | No |  |  | `true` for a cell, `false` for none. Without it, a live cell goes and an empty one lives. |

Changes: the song's Life Lab.

```spl alone
life.shape value="EMPTY"
life.cell step=3 row=2 on=true
```

```result
song.labs.life.life.cells length: was 0, now 1
```

See also: [`life.cells`](cmd-labs.md#life-cells), [`life.shape`](cmd-labs.md#life-shape).

## life.cells

```text
life.cells [cells=LIST]
```

Sets each cell of the first picture.

Table: Arguments of life.cells

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `cells` | list | No |  |  | A number for each live cell: the step plus 256 for each row up, both counted from 0. Without it, the random number makes the picture. |

Changes: the song's Life Lab.

```spl alone
life.cells cells=[258, 259, 260]
```

```result
song.labs: added a map
```

See also: [`life.cell`](cmd-labs.md#life-cell), [`life.shape`](cmd-labs.md#life-shape).

## life.choose

```text
life.choose control=TEXT [value=TEXT]
```

Gives one control of the Life Lab one of its kinds.

Table: Arguments of life.choose

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `control` | string | Yes |  |  | `"rows"`, `"len"`, `"end"`, `"wrap"`, `"keys"`, `"join"`, `"fresh"` or `"flat"`. |
| `value` | string | No |  |  | The name of the kind. Without it, the command shows the list. |

Changes: the song's Life Lab.

```spl alone
life.choose control="keys" value="SCALE"
```

```result
song.labs: added a map
```

See also: [`life.put`](cmd-labs.md#life-put).

## life.clear

```text
life.clear
```

Takes the Life Lab out of the song. It starts new next time.

Needs: the Life Lab in the song. Changes: the song's Life Lab.

```spl alone
life.grow
life.clear
```

```result
song.labs.life: removed
```

See also: [`life.put`](cmd-labs.md#life-put).

## life.grow

```text
life.grow
```

Goes on to the next picture.

Changes: the song's Life Lab.

```spl alone
life.grow
```

```result
song.labs: added a map
```

See also: [`life.set`](cmd-labs.md#life-set), [`life.play`](cmd-labs.md#life-play).

## life.keep

```text
life.keep [track=WHOLE] [as=TEXT]
```

Puts the picture on a track, in a new pattern.

Table: Arguments of life.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the track in hand. |
| `as` | string | No |  |  | `"SUB"` for a LIFE Sub that goes on growing as the song plays, or `"NOTES"` for this picture as notes. `"SUB"` if left out. |

Needs: a track that can have an instrument. Changes: the patterns of the track.

```spl alone
life.shape value="GLIDER"
life.keep track=2
```

```result
song.tracks[2].patterns length: was 1, now 2
song.tracks[2].cur: was 0, now 1
```

See also: [`sub.life`](cmd-select.md#sub-life), [`graphical.keep`](cmd-labs.md#graphical-keep).

## life.play

```text
life.play [track=WHOLE]
```

Plays the picture round and round on a track.

Table: Arguments of life.play

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the track in hand. |

Needs: a track that can have an instrument.

> **Note:** If `auto` is on, a new picture comes each time round.

```spl alone
life.play track=2
life.stop
```

The song does not change.

See also: [`life.stop`](cmd-labs.md#life-stop).

## life.put

```text
life.put value=MAP
```

Sets everything about the Life Lab at once.

Table: Arguments of life.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | map | Yes |  |  | The state, as a map. What is not in it starts at its usual value. |

Changes: the song's Life Lab.

```spl alone
life.put value={"rows": 12, "len": 32}
```

```result
song.labs: added a map
```

See also: [`life.clear`](cmd-labs.md#life-clear).

## life.rule

```text
life.rule [value=TEXT]
```

Sets the rule that the cells live by, and a first picture that suits it.

Table: Arguments of life.rule

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | The name of a rule, such as `"CONWAY"`, or the rule as text, such as `"B3/S23"` or `"W30"`. |

Changes: the song's Life Lab.

```spl alone
life.rule value="HIGHLIFE"
```

```result
song.labs: added a map
```

See also: [`life.shape`](cmd-labs.md#life-shape), [`sub.life`](cmd-select.md#sub-life).

## life.set

```text
life.set control=TEXT value=NUMBER
```

Puts one control of the Life Lab at a value.

Table: Arguments of life.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `control` | string | Yes |  |  | `"picture"`, `"auto"`, `"seed"`, `"fill"`, `"every"`, `"step"`, `"most"` or `"v"`. |
| `value` | number | Yes |  |  | The value, as a number or as the text that the control shows. It stays in the range of the control. |

Changes: the song's Life Lab.

```spl alone
life.set control="most" value=3
```

```result
song.labs: added a map
```

See also: [`life.put`](cmd-labs.md#life-put), [`life.choose`](cmd-labs.md#life-choose).

## life.shape

```text
life.shape [value=TEXT]
```

Sets the first picture to a shape.

Table: Arguments of life.shape

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | The name of the shape, such as `"GLIDER"`, `"RANDOM"` or `"EMPTY"`. |

Changes: the song's Life Lab.

```spl alone
life.shape value="ACORN"
```

```result
song.labs: added a map
```

See also: [`life.cell`](cmd-labs.md#life-cell), [`life.rule`](cmd-labs.md#life-rule).

## life.stop

```text
life.stop
```

Stops the picture.

Needs: the picture playing. Changes: the picture of Life Lab: it stays at the one it came to.

```spl alone
life.play track=2
life.stop
```

The song does not change.

See also: [`life.play`](cmd-labs.md#life-play).

## mishear.again

```text
mishear.again [seed=WHOLE]
```

Asks everybody in the Bad Translator to say it again. The details change, and the habits stay.

Table: Arguments of mishear.again

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `seed` | whole number | No |  |  | The number of the hearing, 0 to 65535. The same number and the same line give the same notes. Without it, the next number. |

Changes: the hearing kept with the song.

```spl alone
mishear.again seed=7
```

```result
song.labs: added a map
```

See also: [`mishear.keep`](cmd-labs.md#mishear-keep).

## mishear.how

```text
mishear.how how=TEXT
```

Sets how the room plays the line: one after another, or over each other.

Table: Arguments of mishear.how

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `how` | string | Yes |  |  | `turn` for one after another, `round` for a bar apart. |

Changes: how the room plays the line.

```spl alone
mishear.how how="round"
```

```result
song.labs: added a map
```

See also: [`mishear.line`](cmd-labs.md#mishear-line).

## mishear.keep

```text
mishear.keep who=TEXT [track=WHOLE] [pattern=WHOLE] [line=TEXT] [seed=WHOLE]
```

Writes one player's version into the pattern, in place of the notes that were there. One undo brings them back.

Table: Arguments of mishear.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `who` | string | Yes |  |  | The player: `pell`, `moss`, `abbott`, `fitch` or `colin`. They have to be in the line. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |
| `pattern` | whole number | No |  |  | The pattern of the track, counted from 0. Without it, the open one. |
| `line` | string | No |  |  | Who hears the tune, in order: `pell`, `moss`, `abbott`, `fitch` and `colin`, each once at most, or `usual`, `word`, `late`, `dance` or `short`. Without it, the line of the song. |
| `seed` | whole number | No |  |  | The number of the hearing, 0 to 65535. The same number and the same line give the same notes. Without it, the hearing of the song. |

Needs: a track with pitched notes. Changes: the notes of the pattern.

Errors: Refused for drums, recordings, empty patterns, and patterns with a mangle or a sub-pattern.

```spl alone
track.select track=2
note.add notes=[[0, "C4", 4], [4, "G4", 4]]
mishear.keep track=2 who="pell" line="usual" seed=7
```

```result
song.tracks[2].patterns[0].notes[1].n: was 67, now 62
```

See also: [`mishear.keepAll`](cmd-labs.md#mishear-keepall).

## mishear.keepAll

```text
mishear.keepAll [track=WHOLE] [pattern=WHOLE] [line=TEXT] [seed=WHOLE]
```

Adds every player's version to the track as a new pattern, in the order of the line. One undo removes them all.

Table: Arguments of mishear.keepAll

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |
| `pattern` | whole number | No |  |  | The pattern of the track, counted from 0. Without it, the open one. |
| `line` | string | No |  |  | Who hears the tune, in order: `pell`, `moss`, `abbott`, `fitch` and `colin`, each once at most, or `usual`, `word`, `late`, `dance` or `short`. Without it, the line of the song. |
| `seed` | whole number | No |  |  | The number of the hearing, 0 to 65535. The same number and the same line give the same notes. Without it, the hearing of the song. |

Needs: a track with pitched notes, and room for the new patterns. Changes: the patterns of the track.

Errors: Refused for drums, recordings, empty patterns, and patterns with a mangle or a sub-pattern.

```spl alone
track.select track=2
note.add notes=[[0, "C4", 4], [4, "G4", 4]]
mishear.keepAll track=2 line="word" seed=7
```

```result
song.tracks[2].patterns length: was 1, now 3
```

See also: [`mishear.keep`](cmd-labs.md#mishear-keep).

## mishear.line

```text
mishear.line line=TEXT
```

Chooses who passes the tune along in the Bad Translator, and in what order.

Table: Arguments of mishear.line

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `line` | string | Yes |  |  | Who hears the tune, in order: `pell`, `moss`, `abbott`, `fitch` and `colin`, each once at most, or `usual`, `word`, `late`, `dance` or `short`. |

Changes: the line kept with the song.

```spl alone
mishear.line line="moss colin pell"
```

```result
song.labs: added a map
```

See also: [`mishear.move`](cmd-labs.md#mishear-move), [`mishear.keepAll`](cmd-labs.md#mishear-keepall).

## mishear.move

```text
mishear.move who=TEXT to=WHOLE
```

Gives somebody another place in the line, asks them back, or sends them home. The last one stays.

Table: Arguments of mishear.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `who` | string | Yes |  |  | One of `pell`, `moss`, `abbott`, `fitch` and `colin`. |
| `to` | whole number | Yes |  |  | The place in the line, counted from 0. -1 sends them home. |

Changes: the line kept with the song.

```spl alone
mishear.move who="fitch" to=0
```

```result
song.labs: added a map
```

See also: [`mishear.line`](cmd-labs.md#mishear-line).

## newSchool.move

```text
newSchool.move slot=WHOLE id=ANY cable=WHOLE [track=WHOLE] [signal=TEXT] [port=TEXT] [amount=WHOLE]
```

Changes one cable: its track, its signal, its socket or its amount.

Table: Arguments of newSchool.move

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `id` | any value | Yes |  |  | The thing in the scene: its id, or its place from the back, counted from 0. |
| `cable` | whole number | Yes |  |  | The cable, counted from 0. |
| `track` | whole number | No |  |  | The track, counted from 0. |
| `signal` | string | No |  |  | `"GATE"`, `"PITCH"`, `"VELOCITY"`, `"FALL"` (the decay of a note) or `"LFO"` (a sine on the beat). |
| `port` | string | No |  |  | `"GATE"`, `"SCALE"`, `"TURN"`, `"GLOW"`, `"SCAN"`, or `"RATE"` for the frame of a clip. |
| `amount` | whole number | No |  |  | How much, -100 to 100. |

Needs: a cable on the thing. Changes: the film.

```spl alone
let ring = {id: "ring", kind: "RING", name: "Ring", layer: 0}
song.edit ops=[{op: "set", path: ["film"], value: {scenes: [{id: "s1", name: "RING", bars: 4, bg: "#050914", objects: [ring]}]}}]
newSchool.plug slot=0 id="ring" track=1 signal="PITCH" port="SCALE" amount=80
newSchool.move slot=0 id="ring" cable=0 port="GLOW" amount=40
```

```result
song.film: added a map
```

See also: [`newSchool.plug`](cmd-labs.md#newschool-plug).

## newSchool.plug

```text
newSchool.plug slot=WHOLE id=ANY track=WHOLE signal=TEXT port=TEXT [amount=WHOLE]
```

Joins a signal of a track to a socket of a thing in the film. The notes of the track then move the picture.

Table: Arguments of newSchool.plug

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `id` | any value | Yes |  |  | The thing in the scene: its id, or its place from the back, counted from 0. |
| `track` | whole number | Yes |  |  | The track, counted from 0. |
| `signal` | string | Yes |  |  | `"GATE"`, `"PITCH"`, `"VELOCITY"`, `"FALL"` (the decay of a note) or `"LFO"` (a sine on the beat). |
| `port` | string | Yes |  |  | `"GATE"`, `"SCALE"`, `"TURN"`, `"GLOW"`, `"SCAN"`, or `"RATE"` for the frame of a clip. |
| `amount` | whole number | No |  |  | How much, -100 to 100. |

Needs: a thing in the film with fewer than six cables. Changes: the film.

```spl alone
let ring = {id: "ring", kind: "RING", name: "Ring", layer: 0}
song.edit ops=[{op: "set", path: ["film"], value: {scenes: [{id: "s1", name: "RING", bars: 4, bg: "#050914", objects: [ring]}]}}]
newSchool.plug slot=0 id="ring" track=1 signal="PITCH" port="SCALE" amount=80
```

```result
song.film: added a map
```

See also: [`newSchool.move`](cmd-labs.md#newschool-move), [`newSchool.unplug`](cmd-labs.md#newschool-unplug).

## newSchool.unplug

```text
newSchool.unplug slot=WHOLE id=ANY [cable=WHOLE]
```

Takes one cable off a thing, or all of them.

Table: Arguments of newSchool.unplug

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `slot` | whole number | Yes |  |  | The scene of the film, counted from 0. |
| `id` | any value | Yes |  |  | The thing in the scene: its id, or its place from the back, counted from 0. |
| `cable` | whole number | No |  |  | The cable, counted from 0. Without it, all of them. |

Needs: a cable on the thing. Changes: the film.

```spl alone
let ring = {id: "ring", kind: "RING", name: "Ring", layer: 0}
song.edit ops=[{op: "set", path: ["film"], value: {scenes: [{id: "s1", name: "RING", bars: 4, bg: "#050914", objects: [ring]}]}}]
newSchool.plug slot=0 id="ring" track=1 signal="PITCH" port="SCALE" amount=80
newSchool.unplug slot=0 id="ring"
```

```result
song.film: added a map
```

See also: [`newSchool.plug`](cmd-labs.md#newschool-plug).

## radiophonic.choose

```text
radiophonic.choose control=TEXT [value=TEXT]
```

Gives one control of the Radiophonic Bench one of its kinds.

Table: Arguments of radiophonic.choose

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `control` | string | Yes |  |  | A deck and its sound: `"1.source"`, `"2.source"` or `"3.source"`. |
| `value` | string | No |  |  | The name of the kind. Without it, the command shows the list. |

Changes: the song's Radiophonic Bench.

```spl alone
radiophonic.choose control="1.source" value="NOISE PULSES"
```

```result
song.labs: added a map
```

See also: [`radiophonic.put`](cmd-labs.md#radiophonic-put).

## radiophonic.clear

```text
radiophonic.clear
```

Takes the Radiophonic Bench out of the song. It starts new next time.

Needs: the Radiophonic Bench in the song. Changes: the song's Radiophonic Bench.

```spl alone
radiophonic.set control="1.speed" value=2
radiophonic.clear
```

```result
song.labs.radiophonic: removed
```

See also: [`radiophonic.put`](cmd-labs.md#radiophonic-put).

## radiophonic.keep

```text
radiophonic.keep [name=TEXT]
```

Keeps the mix as a take. A take can be the sound of a deck, or the soundtrack of the Film Lab or the Glitch Lab.

Table: Arguments of radiophonic.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `name` | string | No |  |  | A name for the take, 36 letters at most. |

Needs: an out point after the in point on each deck, and a mix of two minutes at most. Changes: nothing in the song. A take lasts as long as the window is open.

```spl alone
radiophonic.keep name="Lift"
```

The song does not change.

See also: [`filmLab.choose`](cmd-labs.md#filmlab-choose), [`radiophonic.wav`](cmd-labs.md#radiophonic-wav).

## radiophonic.play

```text
radiophonic.play [deck=WHOLE]
```

Plays the mix, or one deck alone.

Table: Arguments of radiophonic.play

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `deck` | whole number | No |  |  | The deck, 1 to 3. Without it, all three. |

Needs: a browser, and an out point after the in point on each deck, and a mix of two minutes at most.

This command has no example here. It needs a browser's sound, and the machine that makes this page is not a browser.

See also: [`radiophonic.stop`](cmd-labs.md#radiophonic-stop), [`radiophonic.keep`](cmd-labs.md#radiophonic-keep).

## radiophonic.put

```text
radiophonic.put value=MAP
```

Sets everything about the Radiophonic Bench at once.

Table: Arguments of radiophonic.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | map | Yes |  |  | The state, as a map. What is not in it starts at its usual value. |

Changes: the song's Radiophonic Bench.

```spl alone
radiophonic.put value={"decks": [{"speed": 0.25, "count": 4}]}
```

```result
song.labs: added a map
```

See also: [`radiophonic.clear`](cmd-labs.md#radiophonic-clear).

## radiophonic.set

```text
radiophonic.set control=TEXT value=NUMBER
```

Puts one control of the Radiophonic Bench at a value.

Table: Arguments of radiophonic.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `control` | string | Yes |  |  | A deck, 1 to 3, and its control: `"1.in"`, `"1.out"`, `"1.speed"`, `"1.start"`, `"1.copies"`, `"1.level"` or `"1.reverse"`. |
| `value` | number | Yes |  |  | The value, as a number or as the text that the control shows. It stays in the range of the control. |

Changes: the song's Radiophonic Bench.

```spl alone
radiophonic.set control="1.speed" value=0.5
```

```result
song.labs: added a map
```

See also: [`radiophonic.put`](cmd-labs.md#radiophonic-put), [`radiophonic.choose`](cmd-labs.md#radiophonic-choose).

## radiophonic.stop

```text
radiophonic.stop
```

Stops the mix.

Needs: the mix playing.

This command has no example here. It needs a browser's sound, and the machine that makes this page is not a browser.

See also: [`radiophonic.play`](cmd-labs.md#radiophonic-play).

## radiophonic.wav

```text
radiophonic.wav
```

Prints the mix as a WAV file.

Needs: a browser, and an out point after the in point on each deck, and a mix of two minutes at most.

This command has no example here. A browser makes the file, and the machine that makes this page is not one.

See also: [`radiophonic.keep`](cmd-labs.md#radiophonic-keep).

## stoats.keep

```text
stoats.keep [scene=WHOLE]
```

Gives the beat of the open level a drum track of its own, and plays it in one part of the song. A beat that is kept already becomes one more pattern of that track.

Table: Arguments of stoats.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `scene` | whole number | No |  |  | The scene, counted from 0. Without it, the one that is open or playing. |

Needs: an open level. Changes: the tracks and the scene.

```spl alone
stoats.level id="clave"
stoats.keep scene=0
```

```result
song.tracks length: was 9, now 10
song.scenes[0].pats length: was 9, now 10
```

See also: [`stoats.level`](cmd-labs.md#stoats-level).

## stoats.level

```text
stoats.level id=TEXT [again=TRUE]
```

Opens a level of Stoats, or your own beat. The first level adds a drum track called STOATS, which rests in every part of the song.

Table: Arguments of stoats.level

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | Yes |  |  | The level, such as `"four"` or `"clave"`. `"own"` leaves the levels. |
| `again` | true or false | No |  |  | Whether to begin the level again. What you did in it is replaced. |

Changes: the level that is open, and the pattern and kit of its track.

Errors: Refused for a name that is not a level, with the list of those that are.

```spl alone
stoats.level id="clave"
```

```result
song.tracks length: was 8, now 9
song.scenes[0].pats length: was 8, now 9
song.labs: added {"stoats":{"level":"clave","shuffles":{"clave":0}}}
```

See also: [`stoats.keep`](cmd-labs.md#stoats-keep), [`game.make`](cmd-labs.md#game-make).

## stoats.put

```text
stoats.put cells=LIST [track=WHOLE] [pattern=WHOLE]
```

Changes hits on the paths of a drum pattern. What a note has that a path cannot show stays on the note.

Table: Arguments of stoats.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `cells` | list | Yes |  |  | The changes: a list of `[pad, step, mark]`. The marks are those of [a path](../spl-games.md#paths): `"x"`, `"X"`, `"o"`, `"x3"`, `"x?50"`, `"."` for nothing and `"/"` to end the path there. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |
| `pattern` | whole number | No |  |  | The pattern of the track, counted from 0. Without it, the open one. |

Needs: a drum track. Changes: the notes of the pattern and the lengths of its pads.

Errors: Refused past the end of a path.

```spl alone
track.select track=0
stoats.put cells=[[0, 0, "X"], [0, 4, "x"], [2, 6, "o3"]]
```

```result
song.tracks[0].patterns[0].notes length: was 0, now 3
```

See also: [`stoats.row`](cmd-labs.md#stoats-row), [`drum.hit`](cmd-drum.md#drum-hit).

## stoats.row

```text
stoats.row pad=WHOLE row=TEXT [track=WHOLE] [pattern=WHOLE]
```

Writes the whole path of one drum. A path shorter than the pattern goes round, or has its own length when it ends in a burrow.

Table: Arguments of stoats.row

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `pad` | whole number | Yes |  |  | The pad, counted from 0. |
| `row` | string | Yes |  |  | The path, such as `"x...x..."`. A `/` at the end makes the path that long. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |
| `pattern` | whole number | No |  |  | The pattern of the track, counted from 0. Without it, the open one. |

Needs: a drum track. Changes: the notes of the pad and its length.

```spl alone
track.select track=0
stoats.row pad=2 row="x.o|"
```

```result
song.tracks[0].patterns[0].notes length: was 0, now 2
song.tracks[0].patterns[0].padSteps: added [0,0,3,0,0,0,0,0]
```

See also: [`stoats.put`](cmd-labs.md#stoats-put), [`drum.length`](cmd-drum.md#drum-length).

## stoats.shuffle

```text
stoats.shuffle value=WHOLE [track=WHOLE]
```

Sets how late every second sixteenth of the drum track is.

Table: Arguments of stoats.shuffle

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes | 0 to 100 |  | The shuffle. |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: a drum track. Changes: the track's shuffle.

```spl alone
track.select track=0
stoats.shuffle value=40
```

```result
song.tracks[0].shuffle: was 0, now 40
```

See also: [`track.shuffle`](cmd-track.md#track-shuffle).

## synthbook.clear

```text
synthbook.clear
```

Takes the Synthbook out of the song. It starts new next time.

Needs: the Synthbook in the song. Changes: the song's Synthbook.

```spl alone
synthbook.open value="dx7"
synthbook.clear
```

```result
song.labs.synthbook: removed
```

See also: [`synthbook.put`](cmd-labs.md#synthbook-put).

## synthbook.hear

```text
synthbook.hear
```

Plays the tune of the open record, round and round, beside the song.

Needs: an open record.

This command has no example here. It is heard by a browser's engine, and the machine that makes this page has none.

See also: [`synthbook.hush`](cmd-labs.md#synthbook-hush), [`synthbook.hold`](cmd-labs.md#synthbook-hold).

## synthbook.hold

```text
synthbook.hold value=WHOLE
```

Takes away one of the three things that define the open record. The tune goes on without it, at the same loudness.

Table: Arguments of synthbook.hold

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | Which of the three, 1 to 3. |

Needs: an open record. Changes: nothing in the song.

```spl alone
synthbook.record value="clarinet" stay=true
synthbook.hold value=1
```

The song does not change.

See also: [`synthbook.whole`](cmd-labs.md#synthbook-whole), [`synthbook.strange`](cmd-labs.md#synthbook-strange).

## synthbook.hush

```text
synthbook.hush
```

Stops the tune of the open record.

Needs: the tune playing.

This command has no example here. It is heard by a browser's engine, and the machine that makes this page has none.

See also: [`synthbook.hear`](cmd-labs.md#synthbook-hear).

## synthbook.keep

```text
synthbook.keep [track=WHOLE] [riff=TRUE]
```

Puts the rack of the open page on a track, and its riff in a pattern there when you ask for it.

Table: Arguments of synthbook.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the rack takes the place of the last page, or goes on the second track. |
| `riff` | true or false | No |  |  | `true`: the riff of the page, or its steps, as a new pattern. |

Needs: a track that can have an instrument. Changes: the instrument of the track, and its patterns.

```spl alone
synthbook.open value="solina"
synthbook.keep track=1 riff=true
```

```result
song.bpm: was 120, now 92
song.tracks[1].mode: was 1, now 0
song.tracks[1].patch.name: was "INIT", now "STRING ENSEMBLE"
song.tracks[1].patch.filter: was 1, now 0
and 16 more changes
```

See also: [`synthbook.open`](cmd-labs.md#synthbook-open), [`synthbook.play`](cmd-labs.md#synthbook-play).

## synthbook.note

```text
synthbook.note value=WHOLE [velocity=WHOLE]
```

Holds a key of the page in place of the last one.

Table: Arguments of synthbook.note

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The note, 0 to 127. 60 is middle C. |
| `velocity` | whole number | No |  |  | How hard, 1 to 127. |

Needs: a track that can have an instrument. Changes: the instrument of a track, when the rack is on none.

This command has no example here. It needs the sound of the rack, and the machine that makes this page has none.

See also: [`synthbook.play`](cmd-labs.md#synthbook-play).

## synthbook.open

```text
synthbook.open [value=ANY]
```

Turns to a page of the Synthbook.

Table: Arguments of synthbook.open

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | any value | No |  |  | The page: its name, its number or its id. Without it, the command shows the list. |

Changes: the song's Synthbook.

```spl alone
synthbook.open value="THEREMIN"
```

```result
song.labs: added a map
```

See also: [`synthbook.set`](cmd-labs.md#synthbook-set), [`synthbook.keep`](cmd-labs.md#synthbook-keep).

## synthbook.play

```text
synthbook.play
```

Switches the open page on. It plays its riff, or its steps, round and round.

Needs: a track that can have an instrument. Changes: the instrument of a track, when the rack is on none.

This command has no example here. It needs the sound of the rack, and the machine that makes this page has none.

See also: [`synthbook.stop`](cmd-labs.md#synthbook-stop), [`synthbook.note`](cmd-labs.md#synthbook-note).

## synthbook.put

```text
synthbook.put value=MAP
```

Sets everything about the Synthbook at once.

Table: Arguments of synthbook.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | map | Yes |  |  | The state, as a map. What is not in it starts at its usual value. |

Changes: the song's Synthbook.

```spl alone
synthbook.put value={"page": "dx7", "riff": 0}
```

```result
song.labs: added a map
```

See also: [`synthbook.clear`](cmd-labs.md#synthbook-clear).

## synthbook.record

```text
synthbook.record value=TEXT [stay=TRUE]
```

Opens the Synth Book at the record of a sound: what it is made of, and the three things that define it.

Table: Arguments of synthbook.record

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | Yes |  |  | The record: its title, its id, or a sound of the library that it speaks for. |
| `stay` | true or false | No |  |  | Yes to open it without turning the page. |

Changes: nothing in the song.

```spl alone
synthbook.record value="clarinet" stay=true
```

The song does not change.

See also: [`synthbook.hear`](cmd-labs.md#synthbook-hear), [`synthbook.hold`](cmd-labs.md#synthbook-hold).

## synthbook.reset

```text
synthbook.reset
```

Puts the controls of the open page back as the drawing begins.

Changes: the song's Synthbook.

```spl alone
synthbook.open value="solina"
synthbook.set control="brass" value=1
synthbook.reset
```

```result
song.labs.synthbook.sheets.solina.brass: was 1, now 0
```

See also: [`synthbook.set`](cmd-labs.md#synthbook-set).

## synthbook.set

```text
synthbook.set control=TEXT value=NUMBER
```

Puts one control of the Synthbook at a value.

Table: Arguments of synthbook.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `control` | string | Yes |  |  | The control of the open page by name, such as `"cutoff"`, `"brass"`, `"field.x"`, `"pins.3.4"` (row, column) or `"bd.1"` (a step), or `"riff"`. |
| `value` | number | Yes |  |  | The value, as a number or as the text that the control shows. It stays in the range of the control. |

Changes: the song's Synthbook.

```spl alone
synthbook.open value="vcs3"
synthbook.set control="pins.3.4" value=1
```

```result
song.labs.synthbook.sheets.vcs3.pins.3.4: was 0, now 1
```

See also: [`synthbook.open`](cmd-labs.md#synthbook-open), [`synthbook.reset`](cmd-labs.md#synthbook-reset).

## synthbook.stop

```text
synthbook.stop
```

Switches the page off.

Needs: the page switched on.

This command has no example here. It needs the sound of the rack, and the machine that makes this page has none.

See also: [`synthbook.play`](cmd-labs.md#synthbook-play).

## synthbook.strange

```text
synthbook.strange value=WHOLE
```

Puts the open record into one of its strange states, which no player would choose, and plays it.

Table: Arguments of synthbook.strange

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | Which state, counted from 1. |

Needs: an open record.

This command has no example here. It is heard by a browser's engine, and the machine that makes this page has none.

See also: [`synthbook.whole`](cmd-labs.md#synthbook-whole), [`synthbook.hold`](cmd-labs.md#synthbook-hold).

## synthbook.whole

```text
synthbook.whole
```

Lets go of the pin or the strange state. The sound is whole again.

Needs: a pin or a strange state held. Changes: nothing in the song.

```spl alone
synthbook.record value="clarinet" stay=true
synthbook.hold value=1
synthbook.whole
```

The song does not change.

See also: [`synthbook.hold`](cmd-labs.md#synthbook-hold).

## videotape.clear

```text
videotape.clear
```

Takes the Videotape Lab out of the song. It starts new next time.

Needs: the Videotape Lab in the song. Changes: the song's Videotape Lab.

```spl alone
videotape.set control="mix" value=60
videotape.clear
```

```result
song.labs.videotape: removed
```

See also: [`videotape.put`](cmd-labs.md#videotape-put).

## videotape.keep

```text
videotape.keep [to=WHOLE]
```

Prints one lap of the tape as a clip of 64 frames, and puts the clip in the film.

Table: Arguments of videotape.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `to` | whole number | No |  |  | The scene that gets the clip, counted from 1. Without it, the scene that the tape reads. |

Needs: a tape that plays on the Tape Table, and a browser. Changes: the film.

This command has no example here. The pictures are made in a browser, and the machine that makes this page is not one.

See also: [`videotape.set`](cmd-labs.md#videotape-set), [`tapeTable.use`](cmd-loop.md#tapetable-use).

## videotape.put

```text
videotape.put value=MAP
```

Sets everything about the Videotape Lab at once.

Table: Arguments of videotape.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | map | Yes |  |  | The state, as a map. What is not in it starts at its usual value. |

Changes: the song's Videotape Lab.

```spl alone
videotape.put value={"scene": 1, "a": 2, "b": 3, "mix": 50}
```

```result
song.labs: added {"videotape":{"scene":1,"a":2,"b":3,"mix":50}}
```

See also: [`videotape.clear`](cmd-labs.md#videotape-clear).

## videotape.set

```text
videotape.set control=TEXT value=NUMBER
```

Puts one control of the Videotape Lab at a value.

Table: Arguments of videotape.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `control` | string | Yes |  |  | The control: `"scene"`, `"a"`, `"b"` or `"mix"`. `a` and `b` are the heads of the two monitors, 1 to 4. |
| `value` | number | Yes |  |  | The value, as a number or as the text that the control shows. It stays in the range of the control. |

Changes: the song's Videotape Lab.

```spl alone
videotape.set control="b" value=4
```

```result
song.labs: added {"videotape":{"scene":1,"a":1,"b":4,"mix":35}}
```

See also: [`videotape.keep`](cmd-labs.md#videotape-keep), [`tapeTable.use`](cmd-loop.md#tapetable-use).

## west.choose

```text
west.choose control=TEXT [value=TEXT]
```

Gives one control of the West Distributor one of its kinds.

Table: Arguments of west.choose

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `control` | string | Yes |  |  | The control: `"scale"`. |
| `value` | string | No |  |  | The name of the kind. Without it, the command shows the list. |

Changes: the song's West Distributor.

```spl alone
west.choose control="scale" value="LYD"
```

```result
song.labs: added a map
```

See also: [`west.put`](cmd-labs.md#west-put).

## west.clear

```text
west.clear
```

Takes the West Distributor out of the song. It starts new next time.

Needs: the West Distributor in the song. Changes: the song's West Distributor.

```spl alone
west.use value="tides"
west.clear
```

```result
song.labs.west: removed
```

See also: [`west.put`](cmd-labs.md#west-put).

## west.keep

```text
west.keep [track=WHOLE]
```

Puts the rack of the lab on a track, set as the lab is. From then on the lab turns the knobs of the rack.

Table: Arguments of west.keep

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `track` | whole number | No |  |  | The track, counted from 0. Without it, the rack stays on the track that it has, or goes on the third one. |

Needs: a track that can have an instrument. Changes: the instrument of the track.

```spl alone
west.use value="uncertain"
west.keep track=2
```

```result
song.tracks[2].patch.name: was "INIT", now "WEST DISTRIBUTOR"
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.gain: was 0, now 7
song.tracks[2].patch.ops[0].wave: was 0, now 2
and 12 more changes
```

See also: [`west.play`](cmd-labs.md#west-play), [`west.set`](cmd-labs.md#west-set).

## west.lead

```text
west.lead from=TEXT to=TEXT
```

Moves a control lead. It takes a voltage to a pin of the distributor, or to an input of the mixer.

Table: Arguments of west.lead

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `from` | string | Yes |  |  | The voltage: a dial and an output, `"1a"` to `"4e"`. |
| `to` | string | Yes |  |  | A pin of the distributor, `"1a"` to `"4e"`, or an input of the mixer, `"mix1.1"` to `"mix4.3"`. |

Changes: the song's West Distributor.

```spl alone
west.lead from="1e" to="mix2.2"
```

```result
song.labs: added a map
```

See also: [`west.resetLeads`](cmd-labs.md#west-resetleads), [`west.pin`](cmd-labs.md#west-pin).

## west.note

```text
west.note value=WHOLE [velocity=WHOLE]
```

Holds another note in place of the last one.

Table: Arguments of west.note

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | whole number | Yes |  |  | The note, 24 to 96. 60 is middle C. |
| `velocity` | whole number | No |  |  | How hard, 1 to 127. |

Needs: a track that can have an instrument. Changes: the instrument of a track, when the rack is on none.

This command has no example here. It needs the sound of the rack, and the machine that makes this page has none.

See also: [`west.play`](cmd-labs.md#west-play), [`west.strike`](cmd-labs.md#west-strike).

## west.pin

```text
west.pin to=TEXT
```

Presses a pin of the distributor. It goes in a little, then a lot, and then out.

Table: Arguments of west.pin

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `to` | string | Yes |  |  | The pin: a channel and an output, `"1a"` to `"4e"`. |

Changes: the song's West Distributor.

```spl alone
west.pin to="3e"
```

```result
song.labs: added a map
```

See also: [`west.set`](cmd-labs.md#west-set), [`west.lead`](cmd-labs.md#west-lead).

## west.play

```text
west.play
```

Switches the lab on. It holds one note, and the rack plays by itself.

Needs: a track that can have an instrument. Changes: the instrument of a track, when the rack is on none.

This command has no example here. It needs the sound of the rack, and the machine that makes this page has none.

See also: [`west.stop`](cmd-labs.md#west-stop), [`west.note`](cmd-labs.md#west-note), [`west.keep`](cmd-labs.md#west-keep).

## west.put

```text
west.put value=MAP
```

Sets everything about the West Distributor at once.

Table: Arguments of west.put

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | map | Yes |  |  | The state, as a map. What is not in it starts at its usual value. |

Changes: the song's West Distributor.

```spl alone
west.put value={"master": 0.6, "rootMidi": 45}
```

```result
song.labs: added a map
```

See also: [`west.clear`](cmd-labs.md#west-clear).

## west.resetLeads

```text
west.resetLeads
```

Takes all twenty leads back to the pins of their own names.

Changes: the song's West Distributor.

```spl alone
west.lead from="1e" to="mix2.2"
west.resetLeads
```

```result
song.labs.west.leads[4].toKind: was "mix", now "dist"
song.labs.west.leads[4].toCh: was 1, now 0
song.labs.west.leads[4].toIdx: was 1, now 4
```

See also: [`west.lead`](cmd-labs.md#west-lead).

## west.set

```text
west.set control=TEXT value=NUMBER
```

Puts one control of the West Distributor at a value.

Table: Arguments of west.set

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `control` | string | Yes |  |  | The control by name, such as `"master"`, `"mix2.3"`, `"level1"`, `"rate4"`, `"pin2.c"`, `"vs1.e"` or `"compass3.x"`. |
| `value` | number | Yes |  |  | The value, as a number or as the text that the control shows. It stays in the range of the control. |

Changes: the song's West Distributor, and its rack where it is on a track.

```spl alone
west.set control="level1" value="60%"
```

```result
song.labs: added a map
```

See also: [`west.put`](cmd-labs.md#west-put), [`west.choose`](cmd-labs.md#west-choose).

## west.stop

```text
west.stop
```

Switches the lab off.

Needs: the lab switched on.

This command has no example here. It needs the sound of the rack, and the machine that makes this page has none.

See also: [`west.play`](cmd-labs.md#west-play).

## west.strike

```text
west.strike
```

Strikes the four gates: the same note again, hard.

Needs: a track that can have an instrument. Changes: the instrument of a track, when the rack is on none.

This command has no example here. It needs the sound of the rack, and the machine that makes this page has none.

See also: [`west.note`](cmd-labs.md#west-note).

## west.use

```text
west.use [value=TEXT]
```

Starts from one of the five patches. The control leads stay where they are.

Table: Arguments of west.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `value` | string | No |  |  | The patch: `"sf1966"`, `"tides"`, `"bongos"`, `"uncertain"` or `"manual"`. Without it, the command shows the list. |

Changes: the song's West Distributor, and its rack where it is on a track.

```spl alone
west.use value="tides"
```

```result
song.labs: added a map
```

See also: [`west.set`](cmd-labs.md#west-set), [`west.lead`](cmd-labs.md#west-lead).

## Related topics

- [Studios and rooms](../studios.md)
- [Generative music](../generative.md)
- [Playing live](../live.md)
