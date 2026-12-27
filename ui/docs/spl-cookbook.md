# Recipes

<!-- language -->

A recipe is a short script for one task. Each stands under the kind of work it does, with the problem first, then a cell that runs, then a note on how to change it. Every cell begins a song of its own, so each can be used alone.

To use a recipe on the open song, leave out `song.init` and the sounds, and change the track number. Tracks, patterns and steps are counted from 0.

## Notes

### A melody from note names

Write a melody of several bars in one line.

```spl
song.init
song.bpm value=100
preset.load for="patch" name="Kalimba, sampled" track=2
phrase.put track=2 text="e4 g4 [a4 g4] e4 | d4 ~ c4@2 | e4 g4 [a4 c5] b4 | a4@3 ~"
```

A bar line begins a bar, and the words of a bar share its length. The sign `~` is a rest. `@2` makes a word twice as long, and square brackets divide one word. [Phrases](spl-notation.md#phrases) has every sign. A phrase holds at most 64 steps.

### Notes at exact steps

Place notes where a phrase would be hard to write.

```spl
use "notes"
song.init
song.bpm value=100
preset.load for="patch" name="Fat saw bass" track=1
track.select track=1
let rows = [[0, 36, 3], [3, 36, 1], [6, 39, 2], [10, 43, 2], [14, 34, 2]]
note.add notes=note_rows(rows, 100)
```

Each row is a step, a pitch and a length. The second value of [`note_rows`](ref/lib-notes.md#note-rows) is the velocity of all of them.

### A pattern longer than one bar

Repeat a bar four times and change the last one.

```spl
use "notes"
song.init
song.bpm value=110
preset.load for="patch" name="Fat saw bass" track=1
track.select track=1
pattern.length value=64
let bar = note_rows([[0, 33, 2], [4, 33, 2], [7, 36, 1], [10, 40, 4]], 100)
let last = note_rows([[0, 33, 2], [4, 38, 2], [8, 40, 2], [12, 43, 4]], 110)
let line = []
for i in 0..3
  line = line + shift_notes(bar, i * 16)
end
note.add notes=line + shift_notes(last, 48)
```

[`pattern.length`](ref/cmd-pattern.md#pattern-len) comes first. [`shift_notes`](ref/lib-notes.md#shift-notes) returns moved copies, so `bar` stays as it was.

### A scale upwards

Play the notes of a scale from any root, each louder than the one before.

```spl
use "theory"
song.init
preset.load for="patch" name="Synth pluck" track=2
track.select track=2
let run_ = []
for n in scale_run("D4", "DORIAN", 8) as i
  push(run_, {s: i * 2, n: n, l: 2, v: 50 + i * 10})
end
note.add notes=run_
```

Change `"DORIAN"` to another name from the [list of scales](ref/ref-scales.md), in capital letters.

### An echo made of notes

Repeat each note later, softer and an octave higher.

```spl
use "widgets"
let gap = slider("gap", "Steps between", 1, 6, 3)
```

```spl
song.init
song.bpm value=112
preset.load for="patch" name="Kalimba, sampled" track=2
track.select track=2
pattern.length value=32
let tune = [{s: 0, n: 57, l: 2, v: 110}, {s: 8, n: 60, l: 2, v: 110}, {s: 16, n: 64, l: 2, v: 110}, {s: 22, n: 62, l: 2, v: 110}]
let all_ = []
for x in tune
  for i in 0..3
    push(all_, {s: (x.s + i * gap.value) % 32, n: x.n + i * 12, l: 1, v: x.v - i * 35})
  end
end
note.add notes=all_
```

`% 32` brings an echo that would fall after the end back to the start of the pattern. With an odd number of steps between, the echoes fall between the beats.

### A canon

Let a second track play the same tune a bar later.

```spl
use "songs"
song.init
song.bpm value=92
setup(2, 0, "FIRST", 75, [0, 0, 20])
setup(3, 0, "SECOND", 75, [0, 0, 20])
preset.load for="patch" name="Harpsichord, sampled" track=2
preset.load for="patch" name="Jazz organ, synth" track=3
track.pan track=2 value=30
track.pan track=3 value=70
let tune = "c4 d4 e4 c4 | e4 f4 g4@2"
phrase.put track=2 bar=1 text=f"{tune} | c4 d4 e4 c4 | e4 f4 g4@2"
phrase.put track=3 bar=1 text=f"~ | {tune} | c4 d4 e4 c4"
```

The voices are on different sides, so the delay between them can be followed. The word `~` alone in a bar is a bar of rest.

## Harmony

### Chords from symbols

Write a progression as chord symbols and place one chord in each bar.

```spl
use "theory"
song.init
song.bpm value=84
preset.load for="patch" name="Warm pad, sampled" track=3
track.select track=3
pattern.length value=64
let out = []
for word in ["Dm7", "G7", "C", "Am7"] as bar
  let c = chord_symbol(word)
  for n in chord(48 + c.root, c.quality)
    push(out, {s: bar * 16, n: n, l: 16, v: 85})
  end
end
note.add notes=out
```

[`chord_symbol`](ref/lib-theory.md#chord-symbol) gives the root as a number from 0 to 11, and 48 is the C below. [Chord symbols](spl-notation.md#chord-symbols) lists the forms that it reads.

### Chords that move little

Choose the octave of each note so that the voices take small steps.

```spl
use "theory"
song.init
song.bpm value=84
preset.load for="patch" name="Warm pad, sampled" track=3
track.select track=3
pattern.length value=64
let before = none
let out = []
for d in [0, 3, 4, 0] as bar
  let now = triad("D3", "DORIAN", d)
  if before != none
    now = voice_lead(before, now)
  end
  for n in now
    push(out, {s: bar * 16, n: n, l: 16, v: 85})
  end
  before = now
end
note.add notes=out
```

`triad` builds a chord on a degree of the scale, counted from 0. Remove the line with [`voice_lead`](ref/lib-theory.md#voice-lead) and run the cell again: all three voices then jump together.

### Arpeggios

Play the notes of a chord one after another.

```spl
use "theory"
song.init
song.bpm value=120
preset.load for="patch" name="Synth pluck" track=2
track.select track=2
let tones = chord(57, "MIN") + [69]
let order_ = [0, 1, 2, 3, 2, 1]
let out = []
for s in 0..16
  push(out, {s: s, n: tones[order_[s % len(order_)]], l: 1, v: s % 4 == 0 ? 110 : 80})
end
note.add notes=out
```

The order has six places and the accents come every four steps, so the accent falls on another note each time. The [ARP mangle](ref/ref-mangles.md) does this while a held chord plays.

### A bass from the chords

Give each chord a bass line that follows its root.

```spl
use "songs"
song.init
song.bpm value=108
setup(1, 1, "BASS", 80, [0, 0, 0])
preset.load for="patch" name="Fat saw bass" track=1
track.select track=1
pattern.length value=64
let roots = [38, 34, 29, 36]
let figure = [[0, 3, 110, 0], [6, 2, 85, 0], [8, 2, 100, 7], [12, 3, 95, 12]]
note.add notes=bassline(roots, figure)
```

A row of the figure is a step, a length, a velocity and an interval over the root. [`bassline`](ref/lib-songs.md#bassline) plays the figure once for each root.

### Move everything to another key

Transpose the notes of every track that is not a drum track.

```spl
use "notes"
song.init
preset.load for="patch" name="Kalimba, sampled" track=2
phrase.put track=2 text="c4 e4 g4 e4"
for tr in song.tracks as t
  if tr.mode != 2
    track.select track=t
    let notes = copy(song.tracks[t].patterns[0].notes)
    if len(notes) > 0
      pattern.clear
      note.add notes=transpose_notes(notes, 5)
    end
  end
end
say song.tracks[2].patterns[0].notes[0].n
```

```result
65
```

Mode 2 is a drum track, where a pitch chooses a pad. The script changes the first pattern of each track. [`track.select`](ref/cmd-track.md#track-select) also shows the pattern that the track had open.

## Rhythm

### A drum beat from rows

Draw a beat with one row for each pad.

```spl
use "songs"
song.init
song.bpm value=122
drums(0, "DRUMS", "Club kit", 85, [0, 0, 0])
beat("BEAT", {K: "x...x...x...x...", C: "....x.......x...", H: "..x...x...x...x.", R: "......x..x......"}, 100, 75, 120, false)
```

`K`, `S`, `C`, `H`, `O`, `T`, `R` and `B` stand for kick, snare, clap, hat, open hat, tom, rim and bell. `x` is a hit, `X` a loud one and `.` a rest. The three numbers are the levels of a hit, of the hat and of a loud hit.

### A Euclidean rhythm

Spread a number of hits as evenly as possible.

```spl
use "widgets"
use "euclid"
let hits = slider("hits", "Hits in 16 steps", 1, 16, 5)
let turn_ = slider("turn_", "Turn", 0, 15, 0)
```

```spl
song.init
song.bpm value=116
preset.load for="kit" name="Club kit" track=0
track.select track=0
let out = [{s: 0, n: 0, l: 1, v: 110}, {s: 4, n: 0, l: 1, v: 110}, {s: 8, n: 0, l: 1, v: 110}, {s: 12, n: 0, l: 1, v: 110}]
for s in onsets(16, hits.value, turn_.value)
  push(out, {s: s, n: 6, l: 1, v: 95})
end
note.add notes=out
say picture(16, hits.value, turn_.value)
```

The kick plays on each beat, and the rim plays the Euclidean rhythm against it. The second slider turns the rhythm round, so that it begins at another of its steps.

### Two lengths at once

Let patterns of different lengths run against each other.

```spl
song.init
song.bpm value=126
preset.load for="patch" name="Synth pluck" track=2
preset.load for="patch" name="Kalimba, sampled" track=3
track.select track=2
pattern.length value=12
note.add notes=[{s: 0, n: 57, l: 2, v: 100}, {s: 4, n: 60, l: 2, v: 80}, {s: 8, n: 64, l: 2, v: 80}]
track.select track=3
pattern.length value=16
note.add notes=[{s: 0, n: 69, l: 2, v: 100}, {s: 6, n: 72, l: 2, v: 80}, {s: 12, n: 67, l: 2, v: 80}]
```

The patterns start together again after 48 steps, which is three bars. [Patterns of different lengths](spl-time.md#patterns-of-different-lengths) shows how to work out this number.

### Hats that are not all alike

Vary the velocity of a repeated hit.

```spl
song.init
song.bpm value=118
preset.load for="kit" name="Club kit" track=0
track.select track=0
let out = []
for s in 0..16
  let loud = s % 4 == 2 ? 105 : (s % 2 == 0 ? 80 : 55)
  push(out, {s: s, n: 3, l: 1, v: loud + randint(-8, 8)})
end
note.add notes=out
```

The pattern of loud and soft gives the rhythm, and [`randint`](ref/functions.md#randint) changes each hit a little. Lines without `seed` give the same numbers in each run.

### Swing

Play every second step late.

```spl
use "widgets"
let amount = slider("amount", "Swing", 50, 75, 60)
```

```spl
use "songs"
song.init
song.bpm value=96
song.swing value=amount.value
drums(0, "DRUMS", "Club kit", 85, [0, 0, 0])
beat("BEAT", {K: "x.....x.x.......", S: "....x.......x...", H: "xxxxxxxxxxxxxxxx"}, 100, 70, 120, false)
```

At 50 the hats are even. Near 66 each pair has the long and short notes of a triplet.

## Chance and form

### A melody by chance in a scale

Choose notes at random, but only notes of the scale, and only small steps.

```spl
use "widgets"
let which = slider("which", "Seed", 1, 99, 12)
```

```spl
use "theory"
song.init
song.bpm value=104
preset.load for="patch" name="Kalimba, sampled" track=2
track.select track=2
pattern.length value=32
seed(which.value)
let tones = scale_run("A3", "PENTA MINOR", 11)
let at = 5
let out = []
for s in 0..32 by 2
  at = clamp(at + pick([-2, -1, -1, 0, 1, 1, 2]), 0, 10)
  if rand() < 0.75
    push(out, {s: s, n: tones[at], l: 2, v: s % 8 == 0 ? 110 : 80})
  end
end
note.add notes=out
```

Each value of the seed is a melody that can be found again. `clamp` keeps the walk inside the list of tones. A larger number than 0.75 leaves fewer rests.

### A theme and its variation

Keep the rhythm of a tune and replace some of its pitches.

```spl
use "theory"
song.init
song.bpm value=100
preset.load for="patch" name="Synth pluck" track=2
track.select track=2
pattern.length value=32
let theme = [{s: 0, n: 62, l: 3, v: 100}, {s: 3, n: 65, l: 3, v: 85}, {s: 6, n: 69, l: 4, v: 100}, {s: 12, n: 67, l: 4, v: 85}]
let answer = []
for x in theme
  let y = copy(x)
  y.s = x.s + 16
  if rand() < 0.5
    y.n = snap(x.n + pick([-5, -3, 3, 5]), "D3", "DORIAN")
  end
  push(answer, y)
end
note.add notes=theme + answer
```

`copy` is needed, since a change to `x` would change the theme. [`snap`](ref/lib-theory.md#snap) moves a pitch to the nearest one of the scale. Add `seed(2)` to have another variation.

### Two sections

Make a second section that plays other patterns.

```spl
use "songs"
song.init
song.bpm value=110
preset.load for="patch" name="Fat saw bass" track=1
preset.load for="patch" name="Kalimba, sampled" track=2
phrase.put track=1 text="d2 d2 a1 c2"
phrase.put track=2 text="d4 f4 a4 f4"
track.select track=2
pattern.new
phrase.put track=2 text="[a4 c5] d5 c5 a4"
section.bars section=0 bars=4
part(1, "B", 4, [0, 0, 1])
say map(song.scenes, title_of)
def title_of(x)
  return x.name
end
```

```result
["LOOP", "B"]
```

The list in [`part`](ref/lib-songs.md#part) names a pattern for each track, from track 0. The bass goes on with pattern 0, and track 2 changes to pattern 1. `-1` makes a track silent.

### A part that enters later

Leave a track out of the first section.

```spl
use "songs"
song.init
song.bpm value=110
preset.load for="patch" name="Fat saw bass" track=1
preset.load for="kit" name="Club kit" track=0
phrase.put track=1 text="e1 e1 g1 a1"
track.select track=0
note.add notes=kit(0, {K: "x...x...x...x...", H: "..x...x...x...x."})
section.bars section=0 bars=2
part(1, "DRUMS IN", 4, [0, 0])
cell.set section=0 track=0 pattern=-1
```

[`cell.set`](ref/cmd-pattern.md#cell-set) chooses the pattern of one track in one section. The drums are heard from bar 3.

## Sound and mix

### Choose a sound by a slider

Compare sounds on the same notes.

```spl
use "widgets"
let names_ = ["Kalimba, sampled", "Synth pluck", "Harpsichord, sampled", "Tubular bells, sampled"]
let sound_ = choice("sound_", "Sound", names_, 0)
```

```spl
song.init
song.bpm value=100
preset.load for="patch" name=names_[sound_.value] track=2
phrase.put track=2 text="c4 g4 e4 c5 | b4 g4 d4 ~"
```

The value of a choice is the place in its list, from 0. A preset must be named exactly, in capital letters. [The Library](library.md) shows all of them.

### Open a filter through a bar

Move a setting of the sound step by step.

```spl
use "songs"
song.init
song.bpm value=124
preset.load for="patch" name="Fat saw bass" track=1
track.select track=1
let out = []
for s in 0..16
  push(out, {s: s, n: 33, l: 1, v: 100})
end
note.add notes=out
lane("CUTOFF", ramp(16, 20, 110))
```

A lane has a value from 0 to 127 for each step. The bass is dull at the start of the bar and bright at its end. [Lanes](ref/ref-lanes.md) lists what a lane can move.

### Fade a track in

Raise the level of a track over four bars, once.

```spl
use "songs"
song.init
song.bpm value=100
preset.load for="patch" name="Warm pad, sampled" track=3
phrase.put track=3 bar=1 bars=4 text="[d3,a3,f4]@16 | [d3,a3,f4]@16 | [c3,g3,e4]@16 | [c3,g3,e4]@16"
track.select track=3
fade("LEVEL", ramp(64, 0, 100))
```

[`fade`](ref/lib-songs.md#fade) makes a lane that plays through once and keeps its last value. `ramp` gives the values, as many as the pattern has steps.

### Set the levels of all tracks

Write the mix as one map.

```spl
song.init
let levels = {DRUMS: 85, BASS: 80, KEYS: 62, PAD: 50}
for tr in song.tracks as t
  if has(levels, tr.name)
    track.level track=t value=levels[tr.name]
  end
end
for tr in slice(song.tracks, 0, 4)
  say f"{tr.name} {tr.level}"
end
```

```result
DRUMS 85
BASS 80
KEYS 62
PAD 50
```

Tracks are found by their names, so the script works when their order changes. [Finding a track](spl-song.md#finding-a-track) has a function for this.

### Put an effect on several tracks

Add the same insert to a list of tracks and set it.

```spl
use "effects"
song.init
song.bpm value=100
preset.load for="patch" name="Poly synth" track=2
preset.load for="patch" name="Warm pad, sampled" track=3
phrase.put track=2 text="[d4,f4,a4] ~ [c4,e4,g4] ~"
phrase.put track=3 text="[d3,a3]@16"
for t in [2, 3]
  insert.add track=t type="ENSEMBLE"
  insert.param track=t slot=0 setting=0 value=20 + t * 10
end
say song.tracks[3].inserts[0].p
```

A track holds three inserts, and [`insert.add`](ref/cmd-insert.md#insert-add) stops the script when it is full. `k` counts the knobs from 0. [The list of inserts](ref/ref-inserts.md) names them.

### Make room for the kick

Lower the bass each time the kick plays.

```spl
use "songs"
song.init
song.bpm value=124
drums(0, "DRUMS", "Club kit", 85, [0, 0, 0])
beat("KICK", {K: "x...x...x...x..."}, 110, 70, 120, false)
preset.load for="patch" name="Fat saw bass" track=1
phrase.put track=1 text="a1@16"
track.select track=1
lane("LEVEL", [30, 70, 100, 110, 30, 70, 100, 110, 30, 70, 100, 110, 30, 70, 100, 110])
```

The lane draws the dip by hand, so its depth and its return are exact. A [COMPRESSOR](ref/ref-inserts.md#compressor) with the kick as its control sound does it from the sound itself, by [`insert.key`](ref/cmd-insert.md#insert-key).

### Spread copies over the stereo field

Place tracks from left to right in equal distances.

```spl
use "songs"
song.init
song.bpm value=90
let voices_ = [2, 3, 5, 6]
let pans = ramp(len(voices_), 15, 85)
for t in voices_ as i
  preset.load for="patch" name="Kalimba, sampled" track=t
  track.pan track=t value=pans[i]
  track.select track=t
  note.add notes=[{s: i * 4, n: 60 + i * 5, l: 4, v: 100}]
end
say pans
```

```result
[15, 38, 62, 85]
```

The four notes go from left to right. 50 is the middle.

## The song as data

### A list of what a song holds

Print each track with its sound and its number of notes.

```spl
song.init
preset.load for="patch" name="Fat saw bass" track=1
phrase.put track=1 text="c2 c2 g1 c2"
for tr in slice(song.tracks, 0, 3)
  let count = 0
  for p in tr.patterns
    count = count + len(p.notes)
  end
  say f"{tr.name}: {len(tr.patterns)} pattern, {count} notes"
end
```

```result
DRUMS: 1 pattern, 0 notes
BASS: 1 pattern, 4 notes
KEYS: 1 pattern, 0 notes
```

[The song in a script](spl-song.md) lists the parts of a track, a pattern and a section.

### Find the highest and the lowest note

Check the range of a part before it is given to a player.

```spl
use "pitch"
song.init
phrase.put track=2 text="e4 a4 c5 g3"
def pitch_of(x)
  return x.n
end
let pitches_ = sort(map(song.tracks[2].patterns[0].notes, pitch_of))
say f"{notename(pitches_[0])} to {notename(pitches_[len(pitches_) - 1])}"
```

```result
g3 to c5
```

### Count the notes of each pitch

Draw how often each of the twelve pitches occurs.

```spl
song.init
phrase.put track=2 text="d4 f4 a4 d5 | c5 a4 g4 f4 | d4 e4 f4 d4"
let counts = []
repeat 12
  push(counts, 0)
end
for x in song.tracks[2].patterns[0].notes
  counts[x.n % 12] = counts[x.n % 12] + 1
end
for name in ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"] as i
  if counts[i] > 0
    say f"{name} {counts[i]}"
  end
end
```

```result
C 1
D 4
E 1
F 3
G 1
A 2
```

A pitch divided by 12 leaves its place in the octave, with C as 0.

### Remove the soft notes

Keep the notes that are louder than a limit.

```spl
song.init
track.select track=2
note.add notes=[{s: 0, n: 60, l: 2, v: 100}, {s: 4, n: 62, l: 2, v: 40}, {s: 8, n: 64, l: 2, v: 90}]
def loud(x)
  return x.v >= 60
end
let keep = filter(song.tracks[2].patterns[0].notes, loud)
pattern.clear
note.add notes=keep
say len(song.tracks[2].patterns[0].notes)
```

```result
2
```

A note cannot be changed in `song` itself. The script reads the notes, empties the pattern and writes the ones that it keeps.

## Words and pictures

### A sung line

Give a voice words, a syllable for each note.

```spl
use "songs"
song.init
song.bpm value=88
singer(3, "VOICE", "ALTO", 85, 50, [0, 10, 25])
track.select track=3
sing([{s: 0, n: 60, l: 4}, {s: 4, n: 62, l: 4}, {s: 8, n: 64, l: 8}], "riv- er run")
```

A hyphen at the end of a syllable joins it to the next one. [Words to sing](spl-notation.md#words-to-sing) has the other signs.

### A shape on the beat

Draw a disc that grows on each beat.

```spl
use "neon"
song.init
song.bpm value=100
motion.new bars=1 palette=[[1, 1, 1, 3], [2, 15, 4, 5]]
motion.bg value=1
disc(160, 100, 60, 60, 2)
for beat_ in 0..4
  pose(beat_ * 4, 160, 100, 160, 0)
  pose(beat_ * 4 + 3, 160, 100, 80, 0)
end
motion.at value=0
motion.air layer=0
```

Times are in steps. The disc is large at the beat and shrinks until the next one. [Picture programs](spl-pictures.md) has the other shapes.

## Scripts that are safe to run

### Check the input

Stop with a clear message before anything is changed.

```spl
def need_track(t)
  if type(t) != "num" or t < 0 or t >= len(song.tracks)
    fail f"Use a track from 0 to {len(song.tracks) - 1}. Check {t}"
  end
  return t
end
say need_track(2)
```

```result
2
```

Call `need_track(12)` to see the message.

### Run twice without doubling

Write a script that gives the same song when it is run again.

```spl
song.init
def put_notes(t, notes)
  track.select track=t
  pattern.clear
  note.add notes=notes
end
let hits_ = [{s: 0, n: 48, l: 4}, {s: 8, n: 55, l: 4}]
put_notes(2, hits_)
put_notes(2, hits_)
say len(song.tracks[2].patterns[0].notes)
```

```result
2
```

`pattern.clear` takes out the notes of the first run. For an insert, look at `len(song.tracks[t].inserts)` before adding one.

## Related topics

- [SPL, a tour](spl.md)
- [Notation in strings](spl-notation.md)
- [The song in a script](spl-song.md)
- [Music that writes itself](generative.md)
- [Rhythm](rhythm.md)
