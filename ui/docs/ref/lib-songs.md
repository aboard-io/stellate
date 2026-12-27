# The songs library

<!-- reference -->

The `songs` library holds the words that the demo songs are written in: tracks, chord sequences, sections, lanes, and notes from short lists. A script that defines one of these names for itself uses its own.

```text
use "songs"
```

It brings in [`notes`](lib-notes.md), and their functions work too.

Some functions change the song, such as `setup` and `part`. The others, such as `line`, `comp` and `bassline`, return notes for `pattern` or for `note.add`.

Table: Functions of songs

| Function | What it does |
| --- | --- |
| [`setup`](#setup) | Selects a track and sets its kind, its name, its level and its sends. |
| [`usual`](#usual) | Adds the buses that most songs have, those of them that this song has not: an echo, an ensemble and a hall. |
| [`buses`](#buses) | Gives the song one bus for each effect in a list, and takes away those that it had. |
| [`tracks`](#tracks) | Removes the last tracks until a number of them is left. |
| [`sequence`](#sequence) | Writes the chords of a chord sequence, each 4 beats long. |
| [`beat`](#beat) | Names the drum pattern shown, makes it 16 steps long and adds the drums of one bar. |
| [`part`](#part) | Makes a section of the song and says which pattern each track plays in it. |
| [`again`](#again) | Plays a scene once more, as a section of its own. |
| [`lane`](#lane) | Adds an automation lane to the pattern shown and draws it. |
| [`sub`](#sub) | Adds a SUB to the pattern shown: a part of it that plays something else on later passes. |
| [`fade`](#fade) | Adds an automation lane that plays once and then holds its last value. |
| [`ramp`](#ramp) | Returns values that go evenly from one number to another, rounded to whole ones. |
| [`n`](#n) | Returns one note. |
| [`slide`](#slide) | Returns one note that slides from the note before it. |
| [`line`](#line) | Returns the notes of a melody that all have one velocity. |
| [`kit`](#kit) | Returns the drums of one bar. |
| [`drumbars`](#drumbars) | Returns a drum part, bar after bar. |
| [`bassline`](#bassline) | Returns a bass that plays one figure in each bar, from the root of that bar. |
| [`comp`](#comp) | Returns chords, one for each bar, struck in a rhythm. |
| [`four`](#four) | Returns four bars out of a longer part, with their steps counted from 0. |
| [`pattern`](#pattern) | Names the pattern shown, sets its length and adds notes to it. |
| [`sing`](#sing) | Adds a sung line to the pattern shown, with a syllable for each note. |
| [`arp`](#arp) | Adds an ARP mangle to the pattern shown and sets it to go up and down in eighths. |
| [`drums`](#drums) | Makes a track a drum track and gives it a kit. |
| [`singer`](#singer) | Makes a track a singer, with the patch VOX LEAD. |
| [`changes`](#changes) | Sets the chord sequence that a section plays. |
| [`cue`](#cue) | Adds a cue to the picture, a cut or a wipe on one of its layers. |
| [`lane_levels`](#lane-levels) | Returns the values of a LEVEL lane from fractions of the level of a track. |
| [`progression`](#progression) | Writes the chord sequence that has a name. |
| [`progression_named`](#progression-named) | Returns the number of the chord sequence that has a name. |
| [`changes_named`](#changes-named) | Sets the chord sequence that a section plays, by its name. |
| [`keep_progression`](#keep-progression) | Keeps a chord sequence in a set of your library, for use in any song. |

## setup

```text
setup(t, mode, name, level, sends)
```

Selects a track and sets its kind, its name, its level and its sends. A song that has too few buses for them gets those of `usual` first.

Table: Parameters of setup

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | number | The track, counted from 0. |
| `mode` | number | The kind of track: 0 POLY, 1 MONO, 2 DRUMS, 3 AUDIO. |
| `name` | string | The name. |
| `level` | number | The level, from 0 to 100. |
| `sends` | list | Amounts from 0 to 100, one for each bus from the first. |

Returns: `none`.

Errors: track.select REFUSED for a track that is not there.

```spl alone
use "songs"
setup(2, 0, "PIANO", 70, [0, 10, 30])
```

```result
song.tracks[2].name: was "KEYS", now "PIANO"
song.tracks[2].level: was 80, now 70
song.tracks[2].sends[1]: was 0, now 10
song.tracks[2].sends[2]: was 0, now 30
```

See also: [`drums`](lib-genres.md#drums), [`singer`](lib-songs.md#singer), [`track.mode`](cmd-track.md#track-mode), [`usual`](lib-songs.md#usual), [`buses`](lib-songs.md#buses).

## usual

```text
usual()
```

Adds the buses that most songs have, those of them that this song has not: an echo, an ensemble and a hall.

Returns: `none`.

```spl alone
use "songs"
usual()
for b in song.buses
  say b.name
end
```

```result
Echo
Ensemble
Hall
```

See also: [`buses`](lib-songs.md#buses), [`setup`](lib-songs.md#setup), [`bus.add`](cmd-track.md#bus-add).

## buses

```text
buses(names)
```

Gives the song one bus for each effect in a list, and takes away those that it had.

Table: Parameters of buses

| Parameter | Type | Description |
| --- | --- | --- |
| `names` | list | The names of presets of an effect to share, such as `"Small hall"`. |

Returns: `none`.

Errors: preset.load REFUSED for a name that no preset has.

```spl alone
use "songs"
buses(["Dotted-eighth echo", "Small hall"])
for b in song.buses
  say b.name
end
```

```result
Dotted-eighth echo
Small hall
```

See also: [`usual`](lib-songs.md#usual), [`setup`](lib-songs.md#setup), [`preset.load`](cmd-sound.md#preset-load).

## tracks

```text
tracks(n)
```

Removes the last tracks until a number of them is left. It adds none.

Table: Parameters of tracks

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | number | How many tracks to keep, 1 or more. |

Returns: `none`.

Errors: track.remove REFUSED: A SONG KEEPS AT LEAST ONE TRACK, when `n` is 0.

```spl alone
use "songs"
tracks(4)
say len(song.tracks)
tracks(9)
say len(song.tracks)
```

```result
4
4
```

See also: [`setup`](lib-songs.md#setup), [`track.remove`](cmd-track.md#track-remove).

## sequence

```text
sequence(p, chords)
```

Writes the chords of a chord sequence, each 4 beats long.

Table: Parameters of sequence

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | number | The sequence, counted from 0. It has to be there. |
| `chords` | list | The chords, each `[numeral, quality]`, such as `["vi", "MIN"]`. |

Returns: `none`.

```spl alone
use "songs"
sequence(0, [["I", "MAJ"], ["vi", "MIN"], ["IV", "MAJ"], ["V", "7"]])
say song.prog.text
```

```result
I vi IV V7
```

See also: [`progression`](lib-room.md#progression), [`changes`](lib-genres.md#changes), [`prog.chords`](cmd-chord.md#prog-chords).

## beat

```text
beat(name, lines, level, hat, loud, accent)
```

Names the drum pattern shown, makes it 16 steps long and adds the drums of one bar.

Table: Parameters of beat

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name of the pattern. |
| `lines` | map | A line for each pad by its letter: K kick, S snare, C clap, H hat, O open hat, T tom, R rim, B bell. `x` is a hit, `X` a loud one and `.` a rest. |
| `level` | number | The velocity, from 1 to 127. It is for `x`. |
| `hat` | number | The velocity, from 1 to 127. It is for `x` on the closed hat. |
| `loud` | number | The velocity, from 1 to 127. It is for `X`. |
| `accent` | true or false | True to give `X` an accent as well. |

Returns: `none`.

Errors: note.add REFUSED when the lines hold no hit.

```spl alone
use "songs"
track.select track=0
beat("MAIN", {K: "x...x...x...x...", S: "....X.......X...", H: "..x...x...x...x."}, 104, 78, 122, true)
```

```result
song.tracks[0].patterns[0].name: was "A", now "MAIN"
song.tracks[0].patterns[0].notes length: was 0, now 10
```

See also: [`kit`](lib-instrument.md#kit), [`drumbars`](lib-songs.md#drumbars), [`drum_grid`](lib-notes.md#drum-grid).

## part

```text
part(k, name, bars, pats)
```

Makes a section of the song and says which pattern each track plays in it. Write the sections in order, from 0.

Table: Parameters of part

| Parameter | Type | Description |
| --- | --- | --- |
| `k` | number | The section, counted from 0. |
| `name` | string | The name of its scene. |
| `bars` | number | How many bars. |
| `pats` | list | The pattern of each track, counted from 0. With -1 the track is silent. |

Returns: `none`.

```spl alone
use "songs"
part(0, "INTRO", 4, [0, -1, 0, -1, -1, -1, -1, -1])
part(1, "VERSE", 8, [0, 0, 0, -1, -1, -1, -1, -1])
say song.sections
```

```result
[{scene: "s1", bars: 4}, {scene: "s2", bars: 8}]
```

See also: [`again`](lib-songs.md#again), [`changes`](lib-genres.md#changes), [`section.add`](cmd-arrange.md#section-add).

## again

```text
again(k, i, bars)
```

Plays a scene once more, as a section of its own.

Table: Parameters of again

| Parameter | Type | Description |
| --- | --- | --- |
| `k` | number | The place of the new section, counted from 0. |
| `i` | number | The scene to repeat, counted from 0. |
| `bars` | number | How many bars. |

Returns: `none`.

```spl alone
use "songs"
part(0, "VERSE", 8, [0, 0, 0, -1, -1, -1, -1, -1])
part(1, "CHORUS", 8, [0, 0, 0, 0, -1, -1, -1, -1])
again(2, 0, 4)
say song.sections
```

```result
[{scene: "s1", bars: 8}, {scene: "s2", bars: 8}, {scene: "s1", bars: 4}]
```

See also: [`part`](lib-instrument.md#part), [`section.append`](cmd-arrange.md#section-append).

## lane

```text
lane(dst, vals)
```

Adds an automation lane to the pattern shown and draws it.

Table: Parameters of lane

| Parameter | Type | Description |
| --- | --- | --- |
| `dst` | string | What the lane moves, such as `"CUTOFF"` or `"LEVEL"`. |
| `vals` | list | The values, from 0 to 127, one for each step. |

Returns: `none`.

Errors: lane.add REFUSED: A PATTERN HOLDS 32 LANES AT MOST. A name that is not known gives the same text.

```spl alone
use "songs"
track.select track=1
lane("CUTOFF", 0..128 by 8)
```

```result
song.tracks[1].patterns[0].lanes length: was 0, now 1
```

See also: [`fade`](lib-songs.md#fade), [`ramp`](lib-songs.md#ramp), [`lane.add`](cmd-automation.md#lane-add).

## sub

```text
sub(s, steps, lo, hi, rep, vars)
```

Adds a SUB to the pattern shown: a part of it that plays something else on later passes.

Table: Parameters of sub

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | number | The first step. |
| `steps` | number | The length in steps. |
| `lo` | number | The lowest key it covers. |
| `hi` | number | The highest key it covers. |
| `rep` | number | How many times the notes already there play before the first variant, from 1 to 16. |
| `vars` | list | The variants, each a list of notes. Their steps count from the start of the SUB, and each plays once. |

Returns: `none`.

```spl alone
use "songs"
track.select track=2
note.add notes=line([[0, 60, 4], [8, 64, 4]], 96)
sub(8, 8, 60, 72, 3, [line([[0, 67, 2], [4, 72, 4]], 100)])
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 2
song.tracks[2].patterns[0].subs: added a list of 1
```

See also: [`line`](lib-room.md#line), [`sub.add`](cmd-select.md#sub-add), [`sub.addVar`](cmd-select.md#sub-addvar).

## fade

```text
fade(dst, vals)
```

Adds an automation lane that plays once and then holds its last value.

Table: Parameters of fade

| Parameter | Type | Description |
| --- | --- | --- |
| `dst` | string | What the lane moves, such as `"CUTOFF"` or `"LEVEL"`. |
| `vals` | list | The values, from 0 to 127, one for each step. |

Returns: `none`.

```spl alone
use "songs"
track.select track=2
fade("LEVEL", ramp(16, 100, 0))
say song.tracks[2].patterns[0].lanes[0].play
```

```result
ONCE
```

See also: [`lane`](lib-genre-room.md#lane), [`ramp`](lib-songs.md#ramp), [`lane.play`](cmd-automation.md#lane-play).

## ramp

```text
ramp(n, a, b)
```

Returns values that go evenly from one number to another, rounded to whole ones.

Table: Parameters of ramp

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | number | How many values, 2 or more. |
| `a` | number | The first value. |
| `b` | number | The last value. |

Returns: a list of `n` numbers.

Errors: DIVIDED BY 0 when `n` is 1.

```spl alone
use "songs"
say ramp(5, 0, 100)
say ramp(3, 127, 0)
```

```result
[0, 25, 50, 75, 100]
[127, 64, 0]
```

See also: [`lane`](lib-genre-room.md#lane), [`fade`](lib-songs.md#fade), [`lane_levels`](lib-songs.md#lane-levels).

## n

```text
n(s, p, l, v)
```

Returns one note.

Table: Parameters of n

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | number | The step it starts at. |
| `p` | number | The pitch as a MIDI key, 60 for middle C. |
| `l` | number | The length in steps. |
| `v` | number | The velocity, from 1 to 127. |

Returns: a note for `note.add`.

```spl alone
use "songs"
track.select track=2
note.add notes=[n(0, 60, 4, 96), n(4, 64, 4, 80)]
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 2
```

See also: [`slide`](lib-songs.md#slide), [`line`](lib-room.md#line), [`note.add`](cmd-pattern.md#note-add).

## slide

```text
slide(s, p, l, v)
```

Returns one note that slides from the note before it.

Table: Parameters of slide

| Parameter | Type | Description |
| --- | --- | --- |
| `s` | number | The step it starts at. |
| `p` | number | The pitch as a MIDI key. |
| `l` | number | The length in steps. |
| `v` | number | The velocity, from 1 to 127. |

Returns: a note with `g: 1`.

```spl alone
use "songs"
track.select track=1
note.add notes=[n(0, 36, 4, 110), slide(4, 48, 2, 96)]
```

```result
song.tracks[1].patterns[0].notes length: was 0, now 2
```

See also: [`n`](lib-songs.md#n), [`line`](lib-room.md#line).

## line

```text
line(notes, v)
```

Returns the notes of a melody that all have one velocity.

Table: Parameters of line

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` | list | The notes, each `[step, pitch, length]`. |
| `v` | number | The velocity, from 1 to 127. |

Returns: a list of notes.

```spl alone
use "songs"
track.select track=2
note.add notes=line([[0, 60, 4], [4, 64, 4], [8, 67, 8]], 96)
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 3
```

See also: [`pattern`](lib-songs.md#pattern), [`four`](lib-genres.md#four), [`n`](lib-songs.md#n).

## kit

```text
kit(bar, lines)
```

Returns the drums of one bar.

Table: Parameters of kit

| Parameter | Type | Description |
| --- | --- | --- |
| `bar` | number | The bar, counted from 0. |
| `lines` | map | A line for each pad by its letter: K kick, S snare, C clap, H hat, O open hat, T tom, R rim, B bell. `x` is a hit, `X` a loud one and `.` a rest. They sound at the velocities 104 and 120, and at 74 for `x` on the closed hat. |

Returns: a list of notes, their steps counted from the start of the pattern.

```spl alone
use "songs"
track.select track=0
pattern.length value=32
note.add notes=kit(0, {K: "x...x..."}) + kit(1, {K: "x...x...", S: "............X.XX"})
```

```result
song.tracks[0].patterns[0].notes length: was 0, now 7
```

See also: [`drumbars`](lib-songs.md#drumbars), [`beat`](lib-songs.md#beat).

## drumbars

```text
drumbars(bars)
```

Returns a drum part, bar after bar.

Table: Parameters of drumbars

| Parameter | Type | Description |
| --- | --- | --- |
| `bars` | list | The bars, each a map of lines as `kit` takes it. |

Returns: a list of notes.

```spl alone
use "songs"
let main = {K: "x...x...x...x...", H: "..x...x...x...x."}
let turn = {K: "x...x...x...x...", S: "........x.x.XXXX"}
track.select track=0
pattern("DRUMS", 64, drumbars([main, main, main, turn]))
```

```result
song.tracks[0].patterns[0].name: was "A", now "DRUMS"
song.tracks[0].patterns[0].len: was 16, now 64
song.tracks[0].patterns[0].notes length: was 0, now 34
```

See also: [`kit`](lib-instrument.md#kit), [`beat`](lib-songs.md#beat), [`pattern`](lib-songs.md#pattern).

## bassline

```text
bassline(roots, figure)
```

Returns a bass that plays one figure in each bar, from the root of that bar.

Table: Parameters of bassline

| Parameter | Type | Description |
| --- | --- | --- |
| `roots` | list | The root of each bar as a MIDI key. |
| `figure` | list | The figure: `[step, length, velocity, semitones]` for each note, with the semitones counted from the root. |

Returns: a list of notes.

```spl alone
use "songs"
track.select track=1
pattern("BASS", 32, bassline([36, 41], [[0, 4, 100, 0], [8, 4, 90, 12]]))
```

```result
song.tracks[1].patterns[0].name: was "A", now "BASS"
song.tracks[1].patterns[0].len: was 16, now 32
song.tracks[1].patterns[0].notes length: was 0, now 4
```

See also: [`comp`](lib-genres.md#comp), [`bassline`](lib-writing.md#bassline).

## comp

```text
comp(chords, hits, up)
```

Returns chords, one for each bar, struck in a rhythm.

Table: Parameters of comp

| Parameter | Type | Description |
| --- | --- | --- |
| `chords` | list | The chords, each a list of MIDI keys. |
| `hits` | list | The rhythm: `[step, length, velocity]` for each strike. |
| `up` | number | Semitones to add to every note. |

Returns: a list of notes.

```spl alone
use "songs"
let chords = [[60, 64, 67], [57, 60, 64]]
track.select track=2
pattern("KEYS", 32, comp(chords, [[0, 2, 90], [6, 2, 70], [10, 4, 80]], 0))
```

```result
song.tracks[2].patterns[0].name: was "A", now "KEYS"
song.tracks[2].patterns[0].len: was 16, now 32
song.tracks[2].patterns[0].notes length: was 0, now 18
```

See also: [`bassline`](lib-genres.md#bassline), [`voice_lead`](lib-theory.md#voice-lead).

## four

```text
four(notes, from)
```

Returns four bars out of a longer part, with their steps counted from 0.

Table: Parameters of four

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` | list | The notes of the whole part. |
| `from` | number | The first bar to take, counted from 0. |

Returns: a list of notes.

```spl alone
use "songs"
let tune = line([[0, 60, 4], [64, 64, 4], [130, 67, 4]], 96)
say four(tune, 0)
say four(tune, 4)
```

```result
[{s: 0, n: 60, l: 4, v: 96}]
[{s: 0, n: 64, l: 4, v: 96}]
```

See also: [`pattern`](lib-songs.md#pattern), [`notes_between`](lib-notes.md#notes-between).

## pattern

```text
pattern(name, steps, notes)
```

Names the pattern shown, sets its length and adds notes to it.

Table: Parameters of pattern

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name. |
| `steps` | number | The length in steps, from 1 to 256. |
| `notes` | list | The notes, at least one. |

Returns: `none`.

Errors: note.add REFUSED when there are no notes.

```spl alone
use "songs"
track.select track=2
pattern("THEME", 32, line([[0, 60, 4], [16, 64, 4]], 96))
```

```result
song.tracks[2].patterns[0].name: was "A", now "THEME"
song.tracks[2].patterns[0].len: was 16, now 32
song.tracks[2].patterns[0].notes length: was 0, now 2
```

See also: [`line`](lib-room.md#line), [`four`](lib-genres.md#four), [`pattern.length`](cmd-pattern.md#pattern-length).

## sing

```text
sing(notes, words)
```

Adds a sung line to the pattern shown, with a syllable for each note.

Table: Parameters of sing

| Parameter | Type | Description |
| --- | --- | --- |
| `notes` | list | The notes. |
| `words` | string | The syllables with spaces between them. A hyphen at the end of one joins it to the next. |

Returns: `none`.

```spl alone
use "songs"
track.select track=6
sing(line([[0, 60, 4], [4, 64, 4], [8, 62, 8]], 96), "wea- ther man")
for note in song.tracks[6].patterns[0].notes
  say note.w
end
```

```result
wea-
ther
man
```

See also: [`singer`](lib-songs.md#singer), [`note.add`](cmd-pattern.md#note-add).

## arp

```text
arp()
```

Adds an ARP mangle to the pattern shown and sets it to go up and down in eighths.

Returns: `none`.

> **Note:** It sets the first mangle of the pattern, so use it before you add others.

```spl alone
use "songs"
track.select track=2
note.add notes=[n(0, 60, 16, 96), n(0, 64, 16, 96), n(0, 67, 16, 96)]
arp()
```

```result
song.tracks[2].patterns[0].notes length: was 0, now 3
song.tracks[2].patterns[0].mangles length: was 0, now 1
```

See also: [`mangle.add`](cmd-mangle.md#mangle-add), [`mangle.param`](cmd-mangle.md#mangle-param).

## drums

```text
drums(t, name, kit, level, sends)
```

Makes a track a drum track and gives it a kit.

Table: Parameters of drums

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | number | The track, counted from 0. |
| `name` | string | The name of the track. |
| `kit` | string | The name of a kit preset, such as `"Boom kit"`. |
| `level` | number | The level, from 0 to 100. |
| `sends` | list | Amounts from 0 to 100, one for each bus from the first. |

Returns: `none`.

Errors: preset.load REFUSED for a kit that is not there.

```spl alone
use "songs"
drums(0, "KIT", "Boom kit", 80, [0, 0, 20])
say song.tracks[0].kit[0].name
```

```result
BOOM KICK
```

See also: [`setup`](lib-songs.md#setup), [`beat`](lib-songs.md#beat), [`preset.load`](cmd-sound.md#preset-load).

## singer

```text
singer(t, name, who, level, pan, sends)
```

Makes a track a singer, with the patch VOX LEAD.

Table: Parameters of singer

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | number | The track, counted from 0. |
| `name` | string | The name of the track. |
| `who` | number | The voice, as `voice.type` counts it, such as 0 BASS, 1 TENOR, 2 ALTO and 3 SOPRANO. |
| `level` | number | The level, from 0 to 100. |
| `pan` | number | The place from left to right, -100 to 100. |
| `sends` | list | Amounts from 0 to 100, one for each bus from the first. |

Returns: `none`.

```spl alone
use "songs"
singer(6, "ANNA", 3, 80, -20, [0, 0, 30])
say song.tracks[6].patch.name
```

```result
Lead singer, sung
```

See also: [`sing`](lib-songs.md#sing), [`voice.type`](cmd-voice.md#voice-type).

## changes

```text
changes(k, p)
```

Sets the chord sequence that a section plays.

Table: Parameters of changes

| Parameter | Type | Description |
| --- | --- | --- |
| `k` | number | The section, counted from 0. |
| `p` | number | The sequence, counted from 0. |

Returns: `none`.

Errors: scene.prog REFUSED for a sequence that is not there.

```spl alone
use "songs"
let p = progression("CHORUS", [{deg: "IV", beats: 4}, {deg: "V", beats: 4}])
changes(0, p)
```

```result
song.scenes[0].prog: added "p2"
song.progs length: was 1, now 2
```

See also: [`changes_named`](lib-songs.md#changes-named), [`progression`](lib-room.md#progression), [`scene.prog`](cmd-arrange.md#scene-prog).

## cue

```text
cue(bar, ch, what, wipe, beats)
```

Adds a cue to the picture, a cut or a wipe on one of its layers.

Table: Parameters of cue

| Parameter | Type | Description |
| --- | --- | --- |
| `bar` | number | The bar it starts on, counted from 0. |
| `ch` | number | The layer, counted from 0. |
| `what` | number | 0 cuts the layer in, 1 cuts it out, 2 wipes it in and 3 wipes it out. |
| `wipe` | number | The number of the wipe, counted from 0. |
| `beats` | number | How many beats a wipe takes. |

Returns: `none`.

```spl alone
use "songs"
cue(4, 0, 2, 5, 4)
say song.video.cues
```

```result
[{bar: 4, ch: 0, do: "WIPE IN", wipe: 5, beats: 4}]
```

See also: [`vid.cueAdd`](cmd-video.md#vid-cueadd), [`vid.cueWipe`](cmd-video.md#vid-cuewipe).

## lane_levels

```text
lane_levels(vals, level)
```

Returns the values of a LEVEL lane from fractions of the level of a track.

Table: Parameters of lane_levels

| Parameter | Type | Description |
| --- | --- | --- |
| `vals` | list | The fractions, in per cent. |
| `level` | number | The level of the track, from 0 to 100. |

Returns: a list of whole numbers, 127 at most.

```spl alone
use "songs"
track.select track=2
say lane_levels([0, 50, 100], 80)
fade("LEVEL", lane_levels(ramp(16, 0, 100), song.tracks[2].level))
```

```result
[0, 51, 102]
```

See also: [`fade`](lib-songs.md#fade), [`ramp`](lib-songs.md#ramp).

## progression

```text
progression(name, chords)
```

Writes the chord sequence that has a name. When the song has none of that name it makes one.

Table: Parameters of progression

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name. |
| `chords` | list | The chords, each a map. `deg` is a numeral and `root` a note name, and a chord needs one of the two. The others can be left out: `q`, `beats`, `inv`, `bass`, `add_bass`, `pedal`, `span` and `voicing`. |

Returns: the number of the sequence, counted from 0.

```spl alone
use "songs"
let p = progression("VERSE", [{deg: "I", beats: 4}, {deg: "vi", q: "M7", beats: 4}])
say p
say song.progs[p].chords
```

```result
1
[{deg: "I", q: "MAJ", beats: 4, inv: 0}, {deg: "VI", q: "M7", beats: 4, inv: 0}]
```

See also: [`changes_named`](lib-songs.md#changes-named), [`progression_named`](lib-songs.md#progression-named), [`prog.chords`](cmd-chord.md#prog-chords).

## progression_named

```text
progression_named(name)
```

Returns the number of the chord sequence that has a name.

Table: Parameters of progression_named

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name. |

Returns: a number counted from 0, or -1 when there is none.

```spl alone
use "songs"
progression("VERSE", [{deg: "I", beats: 4}])
say progression_named("VERSE")
say progression_named("BRIDGE")
```

```result
1
-1
```

See also: [`progression`](lib-room.md#progression), [`changes_named`](lib-songs.md#changes-named).

## changes_named

```text
changes_named(k, name)
```

Sets the chord sequence that a section plays, by its name.

Table: Parameters of changes_named

| Parameter | Type | Description |
| --- | --- | --- |
| `k` | number | The section, counted from 0. |
| `name` | string | The name of the sequence. |

Returns: `none`.

Errors: scene.prog REFUSED when no sequence has that name.

```spl alone
use "songs"
progression("VERSE", [{deg: "ii"}, {deg: "V"}])
changes_named(0, "VERSE")
```

```result
song.scenes[0].prog: added "p2"
song.progs length: was 1, now 2
```

See also: [`changes`](lib-genres.md#changes), [`progression`](lib-room.md#progression).

## keep_progression

```text
keep_progression(name, set)
```

Keeps a chord sequence in a set of your library, for use in any song.

Table: Parameters of keep_progression

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name of the sequence. |
| `set` | string | The name of the set. A new name makes a new set. |

Returns: `none`.

```spl alone
use "songs"
progression("VERSE", [{deg: "I"}, {deg: "V"}])
keep_progression("VERSE", "MY CHANGES")
```

```result
song.progs length: was 1, now 2
```

See also: [`progression`](lib-room.md#progression), [`prog.set.keep`](cmd-chord.md#prog-set-keep).

## Related topics

- [A first song](../first-song.md)
- [Arranging a song](../timeline.md)
- [SPL, a tour](../spl.md)
- [The grand tour](../grand-tour.md)
