# REPL commands

<!-- reference -->

Lists the commands of the console, the line you type at under the timeline.

The console keeps a current place: a track, and if you say so a section and some bars. Every command works there. Several commands fit on one line with a semicolon between them.

In the column **Write**, a word in angle brackets is a value you give, and a part in square brackets may be left out. The console also runs SPL, so a line that is no command is read as a script.

## Compose

Table: Compose commands

| Command | Write | What it does | Example |
| --- | --- | --- | --- |
| `=` | `= <notes / [chord] / ~ / />` | Writes the phrase into the current place and replaces what is there. The notes share the bar evenly unless a unit is set. | `= c4 e g c5 / b4 g f d` |
| `write` | `write <phrase>` | Does the same as `=`, for those who prefer a word. | `write c4 e g b` |
| `append` | `append <phrase>` | Adds the phrase at the start of the next bar and keeps what is there. | `append a4 g4 e4 c4` |
| `show` | `show` | Prints the notes of the current place as a phrase and puts them in the input line, ready to change. | `show` |
| `rows` | `rows` | Prints the notes as a grid, one row for each pitch and one column for each step. | `rows` |
| `style` | `style <notes/intervals/tracker>` | Chooses how phrases are read and printed: note names, steps from the key or tracker columns. | `style intervals` |
| `hear` | `hear` | Plays the notes of the current place once, without the rest of the song. | `hear` |
| `abc` | `abc [ABC notes]` | Prints the notes in ABC notation. With notes after it, it writes them into the current place. | `abc CDEF / G2E2` |
| `up` | `up <semitones>` | Moves the notes up by this many semitones, or by 1 without a number. | `up 2` |
| `down` | `down <semitones>` | Moves the notes down by this many semitones, or by 1 without a number. | `down 2` |
| `oct` | `oct <octaves>` | Moves the notes by octaves. A number below 0 moves them down. | `oct 1` |
| `unit` | `unit [1/1/1/2/1/4/1/8/1/16/off]` | Gives every note you type this length, over as many bars as they need. `unit off` lets the notes of a bar share it again. | `unit 1/8` |
| `gate` | `gate [5..100]` | Sets how much of its length each note you type from now on sounds, in percent. Notes that are there already stay. | `gate 50` |
| `step` | `step <degrees>` | Moves the notes by steps of the scale, so they stay in the key. | `step 2` |
| `inv` | `inv` | Turns the melody upside down around its first note. | `inv` |
| `rev` | `rev` | Plays the notes from last to first. | `rev` |
| `harm` | `harm [degrees]` | Adds a second voice this many steps of the scale above each note. Without a number it is a third. | `harm 2` |
| `copy` | `copy` | Copies the notes of the current place to the clipboard of the console. | `copy` |
| `paste` | `paste` | Writes the copied notes into the current place. | `paste` |
| `del` | `del` | Removes every note of the current place. | `del` |
| `add` | `add <midi 0..127>` | Adds one note by its MIDI number, where 60 is middle C, and plays it. | `add 60` |
| `chord` | `chord <sym1> <sym2> ...` | Sets the chords of the current section, one bar of four beats each. | `chord C Am F G` |
| `len` | `len [1..256]` | Sets the length of the pattern in steps. A length that differs from the bar makes the pattern move against it. | `len 19` |
| `euclid` | `euclid <hits> [steps=16] [pitch]` | Writes hits spread evenly over the steps. Without a pitch it plays the key note, or the kick on a drum track. | `euclid 5 16` |
| `genre` | `genre <name> / <field> [value] / hear / edit / differs / new <name> / back` | Chooses a genre, changes one field of its script, or plays a song in it. `genre minuet` chooses, `genre dials.trills 60` changes, and `genre hear` plays. | `genre tempo [120, 126]` |
| `cloud` | `cloud [low-high ...] [hits n ...] [vel n ...] [hold n ...] [low/mid/high/even] [bars n] [seed n] [chromatic] / cloud again` | Writes random notes in the key inside the bounds you give. Two values for a setting go from the first to the last, and `again` draws new notes. | `cloud c3-c4 c5-c6 hits 4 12 vel 40 110 low` |
| `vel` | `vel [1..127 ...] [slow/fast]` | Sets how hard the notes are played, on a slope from the first value to the last. | `vel 40 110` |
| `pitch` | `pitch [note ...] [slow/fast] [chromatic]` | Gives the notes new pitches in the key, from the first to the last you name, and keeps the rhythm. | `pitch c3 c5` |
| `hold` | `hold [steps ...] [slow/fast]` | Sets how long the notes sound, on a slope from the first value to the last. | `hold 0.5 4` |
| `cascade` | `cascade <1..32> [step n ...] [up n ...] [every n ...] [fade %] [on steps]` | Makes each note set off a row of later ones, each a step, a time and a level away from the one before. | `cascade 4 step 2 every 3 fade 20` |
| `slide` | `slide [steps] / slide off [steps]` | Makes the notes on these steps glide in from the note before. Steps are counted from 0. Slides need a mono track. | `slide 3 7 10-11` |
| `accent` | `accent [steps] / accent off [steps]` | Accents the notes on these steps. Steps are counted from 0. | `accent 0 6 12` |
| `sub` | `sub <from-to> [low-high] = <phrase> / <phrase> / sub <from-to> [low-high] life <rule> <shape> / sub <n> <a..p/add/dup/rep/del/keep/type/life>` | Makes some steps play something else as the pattern repeats. What is there is the first version, and each phrase adds another. | `sub 12-15 = c5 g4 / ~` |
| `drums` | `drums [kick x... snare ....x... hat x.x.]` | Writes rows of drum hits by the names of the pads: "x" is a hit, "X" a hard one and "." a rest. Pads you do not name stay as they are. | `drums kick x... snare ....x... hat x.x.` |
| `mangle` | `mangle [name] [setting value ...] / mangle <n> <setting value .../on/off/del>` | Adds a mangle to the pattern, or changes the settings of one that is there by its number. | `mangle acid seed 7 density 80` |

## Sound

Table: Sound commands

| Command | Write | What it does | Example |
| --- | --- | --- | --- |
| `kind` | `kind [neuron/cube/sample/audio/studio/voice]` | Shows the kind of sound of the current track, or changes it. The track gets the last sound it had of that kind, and its notes stay. | `kind cube` |
| `preset` | `preset <name>` | Loads the first sound whose name is or contains the text, on the current track. | `preset SPEECH NARRATOR` |
| `cutoff` | `cutoff [0..127 ...] / cutoff off` | Writes a lane that holds the filter cutoff at a value, or sweeps it through several. | `cutoff 20 110` |
| `mono` | `mono` | Makes the current track play one note at a time, so slides can glide. | `mono` |
| `poly` | `poly` | Lets the current track play chords. | `poly` |

## Session

Table: Session commands

| Command | Write | What it does | Example |
| --- | --- | --- | --- |
| `bpm` | `bpm <20..300>` | Sets the tempo in beats per minute. | `bpm 122` |
| `tempo` | `tempo <bar> <bpm> [line/hold/late/early] / tempo swell <-50..50> / tempo off` | Sets the tempo at a bar and how it moves on to the next point. `swell` bends the tempo inside every bar, and `off` removes all changes. | `tempo 5 90` |
| `swing` | `swing <50..75>` | Delays every other step. 50 is straight and 75 is the most. | `swing 58` |
| `bars` | `bars <1..32>` | Sets the length of the current section in bars. | `bars 8` |
| `meter` | `meter [num/den]` | Sets the time signature, or prints it when you type the word alone. | `meter 7/8` |
| `section` | `section [add [bars]/copy/repeat/remove/move <n>]` | Lists the sections of the song, or adds, copies, repeats, moves or removes one. | `section copy` |
| `key` | `key <C..B> [scale]` | Sets the key of the song, and the scale if you name one. The notes that are there do not move. | `key A MINOR` |
| `scale` | `scale <SCALE>` | Sets the scale of the song, which the commands that work in the key follow. | `scale DORIAN` |
| `tuning` | `tuning <name/equal/list>` | Sets the tuning of the song by name. The word alone prints the names. | `tuning just` |
| `play` | `play` | Starts the song. | `play` |
| `stop` | `stop` | Stops the song. | `stop` |
| `clips` | `clips [open <track> / list]` | Opens the Audio clips page on a track, or lists the clips of the active track. | `clips list` |
| `clip` | `clip <n> gain <dB> / pitch <semitones> / rev / mute / mode <beats/tones/texture/full/repitch> / move <bar> / split <bar> / loops <n> / tempo <bpm/find> / straighten / delete` | Changes one audio clip of the active track by its number: its level, pitch, place, tempo or way of stretching. | `clip 1 pitch -5` |
| `export` | `export [mix] [stems] [midi / midi written] [all] [16/24/32f] [44.1/48/96] [section <n> / loop / bars <a>-<b>] [tail <seconds>] / export stop` | Saves the song, or some of its bars, as a sound file, stems or a MIDI file. | `export stems midi 24 48` |
| `undo` | `undo` | Takes back the last change to the song. | `undo` |
| `redo` | `redo` | Makes the change that `undo` took back again. | `redo` |
| `in` | `in <track> [s <n>] [m <from-to>] / in /` | Goes to a track, a section, some bars or all three. The commands after it work there. | `in b s 4 m 1-4` |
| `out` | `out [all]` | Goes back one level, from bars to the track and so on. `out all` goes back to the whole song. | `out` |
| `where` | `where` | Prints the current place, the tempo, the key and the number of notes. | `where` |
| `ls` | `ls [tracks/scenes/presets]` | Prints the tracks with their levels. `ls scenes` and `ls presets` print those instead. | `ls tracks` |
| `help` | `help [compose/mix/spl]` | Prints a summary of the commands, or more about one subject. | `help compose` |
| `alias` | `alias [name=cmd]` | Prints your short names for commands, or makes a new one. The console keeps them between visits. | `alias g=view score` |
| `history` | `history` | Prints the last 15 lines you typed, with their numbers. `!` and a number runs one again. | `history` |
| `stats` | `stats` | Prints how many scripts have run and how many libraries are loaded. | `stats` |
| `clear` | `clear` | Empties the console window. The song does not change. | `clear` |

## Mix

Table: Mix commands

| Command | Write | What it does | Example |
| --- | --- | --- | --- |
| `master` | `master <0..100>` | Sets the level of the whole mix. | `master 85` |
| `track` | `track <n/name> / track add <poly/mono/drums> [name] / track rename <name> / track remove` | Selects a track by its number or its name, and also adds, renames or removes one. Tracks are counted from 1. | `track bass` |
| `mute` | `mute [track]` | Silences a track, or lets it sound again if it is silent. | `mute 1` |
| `solo` | `solo [track]` | Plays a track alone, or ends that if it is on. | `solo lead` |
| `vol` | `vol [track] <0..100>` | Sets the level of a track. | `vol 80` |
| `pan` | `pan [track] <-50..50>` | Sets the place of a track from left to right. 0 is the middle. | `pan -15` |

## View

Table: View commands

| Command | Write | What it does | Example |
| --- | --- | --- | --- |
| `view` | `view <room>` | Opens another window: score, arrange, lanes, ops, sound, mix, learn or repl. | `view sound` |

## Spl

Table: Spl commands

| Command | Write | What it does | Example |
| --- | --- | --- | --- |
| `let` | `let <name> = <expr>` | Gives a value a name that later lines can use. | `let root = 60` |
| `repeat` | `repeat <n> as <i> ... end` | Runs the lines up to `end` this many times. The name after `as` counts from 0. | `repeat 4 as i say i end` |
| `for` | `for <x> in <list> ... end` | Runs the lines up to `end` once for each item of a list. | `for n in [60,64,67] say n end` |
| `def` | `def <name>(args) ... end` | Makes a function of your own for later lines. | `def dbl(x) return x * 2 end` |
| `say` | `say <expr>` | Prints the value of an expression. | `say map([1,2,3], str)` |
| `song.bpm` | `song.bpm value=<20..300>` | Sets the tempo, written as an SPL command. | `song.bpm value=128` |
| `song.key` | `song.key value="<C..B>"` | Sets the key of the song, written as an SPL command. | `song.key value="D"` |
| `song.scale` | `song.scale value="<SCALE>"` | Sets the scale of the song, written as an SPL command. | `song.scale value="DORIAN"` |
| `transport.play` | `transport.play` | Starts the song, written as an SPL command. | `transport.play` |
| `transport.stop` | `transport.stop` | Stops the song, written as an SPL command. | `transport.stop` |
| `song.export` | `song.export what="<as the export command>"` | Exports the song from a script, with the words of `export` as text in `what`. | `song.export what="stems midi 24"` |
| `track.clip` | `track.clip what="<as the clip command>" [t=<idx>]` | Changes an audio clip of the active track from a script, with the words of `clip` as text in `what`. | `track.clip what="1 pitch -5"` |
| `track.select` | `track.select t=<idx> / name="<name>"` | Selects a track by its number, counted from 0, or by its name. | `track.select t=0` |
| `track.mute` | `track.mute t=<idx> value=<true/false>` | Silences a track or lets it sound. Without a value it switches between the two. | `track.mute t=0 value=true` |
| `track.solo` | `track.solo t=<idx> value=<true/false>` | Plays a track alone or ends that. Without a value it switches between the two. | `track.solo t=0 value=true` |
| `track.vol` | `track.vol t=<idx> value=<0..100>` | Sets the level of a track. This name works in the console only, and a script uses `track.level`. | `track.vol t=0 value=75` |
| `note.add` | `note.add step=<s> pitch=<n> len=<l> vel=<v>` | Adds one note at a step, counted from 0, with its pitch, its length in steps and its velocity. | `note.add step=0 pitch=60 len=4 vel=100` |
| `phrase.put` | `phrase.put text="<phrase>" [step=0]` | Writes a phrase into the current place, from the step you give. | `phrase.put text="c4 e g b"` |
| `view.set` | `view.set name="<room>"` | Opens another window by its name. This name works in the console only. | `view.set name="score"` |

## Related topics

- [The command line](../repl.md)
- [SPL, a tour](../spl.md)
- [Commands and the console](../commands.md)
