# Mangles

<!-- Writing 5 -->

A mangle changes a pattern's notes as they play, and leaves what you wrote alone. This page plays every kind there is, and then writes a new one.

## Something to change

The tune and the chords here are plain on purpose. `put` lays them out again and adds one mangle, with the settings you give it.

```spl
use "songs"
use "widgets"
def plain()
  song.name value="MANGLED"
  song.bpm value=116
  song.key value=9
  song.scale value="MINOR"
  sequence(0, [["i", "MIN"], ["VI", "MAJ"], ["III", "MAJ"], ["VII", "MAJ"]])
  setup(1, 1, "LINE", 72, [20, 0, 12])
  preset.load for="patch" name="SYNTH PLUCK" t=1
  phrase.put t=1 bar=1 bars=1 text="a2@4 e3@2 a2@2 c3@4 b2@4"
  setup(2, 0, "CHORDS", 66, [15, 0, 25])
  preset.load for="patch" name="TINE EP" t=2
  phrase.put t=2 bar=1 bars=1 text="[a3,c4,e4]@8 [g3,b3,d4]@8"
  drums(0, "DRUMS", "CLUB", 66, [0, 0, 8])
  beat("BEAT", {K: "x...x...x...x...", S: "....x.......x...", H: "x.x.x.x.x.x.x.x."}, 100, 72, 116, 0)
end
def put(t, kind, settings)
  plain()
  track.select t=t
  mangle.add type=kind
  let i = len(song.tracks[t].patterns[0].mangles) - 1
  for k in keys(settings)
    mangle.param i=i k=k value=settings[k]
  end
  for other in range(3)
    if other != t
      track.level t=other value=other == 0 ? 40 : 0
    end
  end
  say song.tracks[t].patterns[0].mangles[i]
end
song.init
plain()
```

## All of them

Some make notes of their own and use yours only for their pitch, or not at all. The others change what they are given. On the timeline and in the note editor they are listed under the same names.

| Mangle | What it does |
| --- | --- |
| EUCLID | Spreads so many hits evenly over so many steps. |
| GROOVE | A genre's drums. |
| ARP | Plays a held chord one note at a time. |
| PROGRESSION | Plays the chord row, or chords you type. |
| ACID | A bass line from a number. |
| THEME | A tune written in scale degrees. |
| FOLLOW | Moves the notes to the chord of the moment. |
| SCALE | Keeps the notes in the key. |
| CHORD | Builds a chord on each note. |
| HARMONY | Adds a second voice. |
| STRUM | Spreads a chord like a hand over strings. |
| OCTAVE | Moves some notes by octaves. |
| SLIDE | Adds slides and accents. |
| VELOCITY | Changes how hard notes are played. |
| HUMANIZE | A little early, a little late. |
| THIN | Drops some. |
| ROLL | Repeats some fast. |
| ECHO | Repeats notes later, and softer. |
| DEVELOP | Varies the pattern as it comes round. |
| JOIN | Joins notes that nearly touch. |
| SPLIT | Cuts notes in pieces. |
| USER | One written in SPL, or in the Studio's designer. |

## Ones that take a chord

ARP, STRUM, CHORD and HARMONY work on the chords.

```spl
let what = choice("what", "Mangle", ["ARP", "STRUM", "CHORD", "HARMONY", "OCTAVE", "ECHO"], 0)
let first = slider("first", "First setting", 0, 100, 40)
let second = slider("second", "Second setting", 0, 100, 40)
```

```spl
let kind_ = ["ARP", "STRUM", "CHORD", "HARMONY", "OCTAVE", "ECHO"][what.value]
let a = first.value / 100
let b = second.value / 100
let table_ = {
  ARP: {mode: round(a * 5), oct: 1 + round(b * 3), rate: 1},
  STRUM: {time: round(a * 120), dir: round(b * 2)},
  CHORD: {kind: round(a * 7), inversion: round(b * 3)},
  HARMONY: {interval: round(a * 9), chance: round(b * 100)},
  OCTAVE: {chance: round(a * 100), range: round(b * 4) - 2},
  ECHO: {time: round(a * 8), repeats: 1 + round(b * 7)}
}
song.init
put(2, kind_, table_[kind_])
```

## Ones that take a line

```spl
let what2 = choice("what2", "Mangle", ["SLIDE", "ROLL", "THIN", "VELOCITY", "HUMANIZE", "SPLIT", "JOIN", "ECHO"], 1)
let one_ = slider("one_", "First setting", 0, 100, 60)
let two_ = slider("two_", "Second setting", 0, 100, 50)
```

```spl
let kind2 = ["SLIDE", "ROLL", "THIN", "VELOCITY", "HUMANIZE", "SPLIT", "JOIN", "ECHO"][what2.value]
let c = one_.value / 100
let d = two_.value / 100
let table2 = {
  SLIDE: {slide: round(c * 100), accent: round(d * 100)},
  ROLL: {chance: round(c * 100), count: 2 + round(d * 6)},
  THIN: {chance: round(c * 100), keep: round(d)},
  VELOCITY: {curve: round(c * 200) - 100, every: round(d * 16)},
  HUMANIZE: {time: round(c * 40), vel: round(d * 50)},
  SPLIT: {how: 0, count: 2 + round(c * 6), shape: round(d * 3)},
  JOIN: {gap: round(c * 8), pitch: round(d * 2)},
  ECHO: {time: round(c * 8), repeats: 1 + round(d * 7), pitch: 7}
}
song.init
put(1, kind2, table2[kind2])
```

## Ones that write their own

These need no notes. Each number is a different line, and the same number is always the same one.

```spl
let seed_ = slider("seed_", "The number", 1, 999, 88)
let full = slider("full", "How full", 0, 100, 65)
```

```spl
song.init
put(1, "ACID", {seed: seed_.value, density: full.value, slide: 40})
preset.load for="patch" name="ACID SQUELCH" t=1
```

EUCLID on a drum pad gives a rhythm that need not fit the bar. Here three pads each have their own. One plays over 16 steps, one over 12 and one over 10.

```spl
let e1 = slider("e1", "Kick hits in 16", 0, 16, 5)
let e2 = slider("e2", "Rim hits in 12", 0, 12, 5)
let e3 = slider("e3", "Bell hits in 10", 0, 10, 3)
```

```spl
use "euclid"
song.init
plain()
track.level t=1 value=0
track.level t=2 value=0
drums(0, "THREE WHEELS", "RHYTHM BOX", 80, [0, 0, 20])
pattern.clear
let wheels = [[e1.value, 16, 36], [e2.value, 12, 42], [e3.value, 10, 41]]
for w in wheels as i
  mangle.add type="EUCLID"
  mangle.param i=i k="steps" value=w[1]
  mangle.param i=i k="hits" value=w[0]
  mangle.param i=i k="note" value=[0, 6, 5][i]
  say str(w[0]) + " in " + w[1] + ": " + join(map(euclid(w[0], w[1], 0), mark_), "")
end
def mark_(x)
  return x ? "X " : ". "
end
```

## One after another

Mangles run in a list from the top. Each gets what the one before it made. ARP then ECHO is not ECHO then ARP.

```spl
let order = toggle("order", "Echo first", false)
let drop = slider("drop", "Drop some at the end", 0, 100, 25)
```

```spl
song.init
plain()
track.level t=1 value=0
track.select t=2
mangle.add type="ARP"
mangle.param i=0 k="oct" value=2
mangle.add type="ECHO"
mangle.param i=1 k="time" value=3
mangle.param i=1 k="repeats" value=3
mangle.param i=1 k="pitch" value=12
if order.value
  mangle.left i=1
end
mangle.add type="THIN"
mangle.param i=2 k="chance" value=drop.value
for m in song.tracks[2].patterns[0].mangles as i
  say str(i + 1) + ". " + m.type
end
```

## They follow the chords

FOLLOW moves a line to whatever chord the song is on. The line is one bar long and written over the first chord. The chord row does the rest.

```spl
song.init
put(1, "FOLLOW", {how: 0})
section.bars k=0 bars=4
track.level t=2 value=60
track.select t=2
pattern.clear
mangle.add type="PROGRESSION"
mangle.param i=0 k="style" value=2
```

## Write one

A mangle written in SPL looks at one note at a time. `note`, `vel`, `len` and `shift` are the note it is given; what you leave in them at the end is what plays. `shift` moves a note later, 12 to a step. `degrees` moves it by steps of the scale, and `dice` is a number from 0 to 100 that comes out the same each time the bar is played.

This one sends some notes up and later, and lets the rest through.

```spl
let how_often = slider("how_often", "How often", 0, 100, 50)
let how_far = slider("how_far", "How far up", 0, 14, 4)
let how_late = slider("how_late", "How late, in steps", 0, 8, 1)
```

```spl
song.init
plain()
track.level t=2 value=0
track.select t=1
mangle STRAY
  about "SOME NOTES GO UP THE SCALE AND COME LATE"
  knob OFTEN = 50
  knob UP = 4
  knob LATE = 1
  go = dice(index, 1) < OFTEN
  note = pick(go, degrees(note, UP), note)
  shift = pick(go, LATE * 12, 0)
end
let s = copy(song)
s.tracks[1].patterns[0].mangles = [{type: "USER", on: 1, prog: len(s.micro) - 1, p: {k1: how_often.value, k2: how_far.value, k3: how_late.value}}]
song.put value=s
say "The song carries " + len(song.micro) + " program, " + song.micro[0].name + "."
```

The song keeps the program, so it goes wherever the song goes.

The Studio's own are in [the scripting files](#/source/libraries/mangles). A file with a `mangle` block at its top level appears in the list with the others.

## Try this

Put four mangles on the chords in [One after another](#one-after-another): add HUMANIZE at the end. Then add ROLL to the drums with `track.select t=0`.

- [Rhythm from numbers](rhythm.md) has more to do with EUCLID.
- [Music that writes itself](generative.md) lets rules write the whole piece.
- [Notes and the note editor](notes.md) changes the notes for good.
