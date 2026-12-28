# Mangles and transform lanes

<!-- guide -->

A mangle changes the notes of a pattern while it plays. A transform lane does the same from drawn values, a cell at a time. Both leave the notes that you wrote as they are.

## Purpose

Use a mangle for a change that follows a rule: an arpeggio, an echo, a second voice, or random variation. Use the transform lanes to draw a development over the bars of a pattern, such as a rise by an octave or a loss of density.

To change the written notes, use [the tab Clip](notes.md). To change the sound and not the notes, use [effects](effects-rack.md).

Table: Mangles and transform lanes compared

| | Mangle | Transform lane |
| --- | --- | --- |
| What it is | A rule with settings | Values that you draw, one for each cell |
| Can write notes of its own | Yes | No |
| Where it is | **As it plays**, in the tab **Clip** | **Transforms**, in the tab **Clip** |

## How mangles work

A pattern can hold a list of mangles. They work in order, and each one receives the notes that the one before it made. The first receives the notes of the pattern. On the screen a mangle is called a rule.

The program works out one bar at a time. A mangle that uses chance draws the same numbers for the same song, track, bar and note. The result is random in character, and it is the same each time you play that bar.

[The list of mangles](ref/ref-mangles.md) has every mangle, with all of its settings and their ranges. They fall into three groups:

- Makers ignore the notes and write their own, such as EUCLID, ACID and PROGRESSION.
- Shapers of pitch add or move notes, such as ARP, CHORD, HARMONY and OCTAVE.
- Shapers of time and force change when and how hard notes play, such as ECHO, ROLL, THIN and VELOCITY.

## Adding a mangle in the tab Notes

To add a mangle to a pattern:

1. Click the name of the track.
2. Click a part of the song in which the track has notes.
3. Click the tab **Clip**.
4. Click **Rules**.
5. Click **Add a rule**.
   A menu shows the rules in two groups, those that make notes and those that change them.
6. Choose **Arpeggio**.
   A box with its settings appears, and what plays is drawn over the notes that you wrote.
7. Turn its settings, such as **Rate** and **Octaves**, while the song plays.

Each rule has a button in the row above, with its number. **On** turns the chosen rule off and on again, **Earlier** and **Later** change its place, and **Remove** takes it out.

## Adding a mangle on the command line

The [command line](repl.md) has every mangle, also those that the menu does not list.

To add a mangle by typing:

1. Click the line for commands of the [Script room](#room:script/in).
2. Type `in b s 3` for the bass track in section 3, and press Return.
3. Type `mangle acid seed 7 density 80`, and press Return.
   The answer shows the number of the mangle and all of its settings.

Table: The commands for mangles

| Command | Function |
| --- | --- |
| `mangle` | Lists the mangles of the pattern, and the names of those you can add. |
| `mangle NAME SETTING VALUE` | Adds a mangle. You can give several settings. |
| `mangle 1 density 40` | Changes a setting of the first mangle. |
| `mangle 1 off` | Turns the first mangle off and keeps its settings. |
| `mangle 1 del` | Removes the first mangle. |

## The transform lanes

![The transforms of a pattern: 1 the lane under the notes, 2 a note as you wrote it, 3 the lanes to choose from, 4 the settings of the chosen lane](img/mangles-transforms.png)

A lane stands under the notes and has a value for each cell. A cell with the middle value changes nothing. The notes that play are solid, and the notes that you wrote are outlines.

Table: The transform lanes

| Group | Lane | Function |
| --- | --- | --- |
| Pitch | **Scale steps** | Moves the notes along the scale. |
| Pitch | **Semitones** | Moves the notes by semitones. |
| Pitch | **Octave** | Moves the notes by octaves. |
| Pitch | **Width** | Makes the leaps wider or narrower, or turns them over. |
| Pitch | **Harmony** | Adds notes above or below. |
| Time | **Length** | Makes the notes shorter or longer. |
| Time | **Early or late** | Moves the notes in time. |
| Time | **Swing** | Delays every second step. |
| Time | **Speed** | Plays the bar slower or faster. |
| Time | **Echo** | Repeats each note later and softer. |
| Cut up | **Chop** | Cuts each note into equal parts. |
| Cut up | **More or fewer** | Adds or removes notes. |
| Cut up | **On and off** | Silences the cell. |
| Cut up | **Repeats** | Strikes each note several times. |
| Touch | **Loudness** | Changes how hard the notes are. |
| Touch | **Chance** | Sets how many of the notes play. |
| Touch | **Loose** | Moves notes a little in time and force. |
| Touch | **Accent** | Accents the notes. |
| Touch | **Slide** | Slides from one note to the next. |

The lanes for pitch do not work on drums. [Controls](ref/ref-controls.md) lists the rest of the buttons.

## Drawing a change over the bars

To raise one beat by an octave:

1. Click the name of the track.
2. Click a part of the song in which the track has notes.
3. Click the tab **Clip**.
4. Click **More**.
5. Click **Transforms**.
6. Click **Octave**.
   A lane appears under the notes, with four cells for each bar.
7. Drag a cell up.
   The notes over it move up, and the written ones stay as outlines.
8. Double-click the cell to put it back.

**Cells a bar** sets how fine the lane is, and **Repeats every** lets a short lane go round. **Clear this lane** takes it off.

To put a change on the whole pattern and keep the result:

1. Click **Time** under **Put on whole**.
2. Click **Legato**.
   Each note lasts until the next one. **Legato** stands beside **On now**, and a click there takes it off.
3. Click **Keep**.
   The notes that play become the written notes, and the lanes are empty.

**Take off** does the opposite: it removes the lanes and leaves the notes that you wrote. **Surprise me** fills some lanes by chance. A bar chosen beside **Leave alone** plays as you wrote it.

## In SPL

[`mangle.add`](ref/cmd-mangle.md#mangle-add) adds a mangle to the pattern of the selected track, and [`mangle.param`](ref/cmd-mangle.md#mangle-param) sets one value. This cell writes a plain line, some chords and a beat. It also defines `put`, which lays them out again with one mangle.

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
  phrase.put track=1 bar=1 bars=1 text="a2@4 e3@2 a2@2 c3@4 b2@4"
  setup(2, 0, "CHORDS", 66, [15, 0, 25])
  phrase.put track=2 bar=1 bars=1 text="[a3,c4,e4]@8 [g3,b3,d4]@8"
  drums(0, "DRUMS", "Club kit", 66, [0, 0, 8])
  beat("BEAT", {K: "x...x...x...x...", S: "....x.......x...", H: "x.x.x.x.x.x.x.x."}, 100, 72, 116, 0)
end
def put(t, kind, settings)
  plain()
  track.select track=t
  mangle.add type=kind
  let i = len(song.tracks[t].patterns[0].mangles) - 1
  for k in keys(settings)
    mangle.param slot=i setting=k value=settings[k]
  end
  for other in 0..3
    if other != t
      track.level track=other value=other == 0 ? 40 : 0
    end
  end
  say song.tracks[t].patterns[0].mangles[i]
end
song.init
plain()
```

### Mangles for chords

Choose a mangle and move its first two settings. Listen to the chords, which are the only part at full level.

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

### Mangles for a line

These work on the single notes of the bass line.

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

### Mangles that write notes

ACID needs no notes. Each number gives another line, and the same number always gives the same one.

```spl
let seed_ = slider("seed_", "The number", 1, 999, 88)
let full = slider("full", "How full", 0, 100, 65)
```

```spl
song.init
put(1, "ACID", {seed: seed_.value, density: full.value, slide: 40})
```

EUCLID spreads hits evenly over a number of steps. This cell puts three of them on one drum track, over 16, 12 and 10 steps. Listen for the rim and the bell as they move against the kick.

```spl
let e1 = slider("e1", "Kick hits in 16", 0, 16, 5)
let e2 = slider("e2", "Rim hits in 12", 0, 12, 5)
let e3 = slider("e3", "Bell hits in 10", 0, 10, 3)
```

```spl
use "euclid"
song.init
plain()
track.level track=1 value=0
track.level track=2 value=0
drums(0, "THREE WHEELS", "Rhythm box kit", 80, [0, 0, 20])
pattern.clear
let wheels = [[e1.value, 16, 36], [e2.value, 12, 42], [e3.value, 10, 41]]
for w in wheels as i
  mangle.add type="EUCLID"
  mangle.param slot=i setting="steps" value=w[1]
  mangle.param slot=i setting="hits" value=w[0]
  mangle.param slot=i setting="note" value=[0, 6, 5][i]
  say f"{w[0]} in {w[1]}: {picture(w[1], w[0], 0)}"
end
```

### Changing the order

Each mangle works on the result of the one before it. An arpeggio with echoes is not an echo with arpeggios. Turn the switch on to exchange them.

```spl
let order = toggle("order", "Echo first", false)
let drop = slider("drop", "Drop some at the end", 0, 100, 25)
```

```spl
song.init
plain()
track.level track=1 value=0
track.select track=2
mangle.add type="ARP"
mangle.param slot=0 setting="oct" value=2
mangle.add type="DELAYLAB"
mangle.param slot=1 setting="time" value=3
mangle.param slot=1 setting="repeats" value=3
mangle.param slot=1 setting="pitch" value=12
if order.value
  mangle.left slot=1
end
mangle.add type="THIN"
mangle.param slot=2 setting="chance" value=drop.value
for m in song.tracks[2].patterns[0].mangles as i
  say f"{i + 1}. {m.type}"
end
```

### Following the chords

FOLLOW moves a line to the chord that plays. This line lasts one bar and was written over the first chord. PROGRESSION plays the chords of the song on the other track.

```spl
song.init
put(1, "FOLLOW", {how: 0})
section.bars section=0 bars=4
track.level track=2 value=60
track.select track=2
pattern.clear
mangle.add type="PROGRESSION"
mangle.param slot=0 setting="style" value=2
```

### Writing a mangle

A mangle in SPL looks at one note at a time. It can read and change `note`, `vel`, `len` and `shift`, and what it leaves in them plays. There are 12 units of `shift` in a step. `dice` gives a number from 0 to 100 that is the same each time the bar plays.

This one sends some notes up the scale and later.

```spl
let how_often = slider("how_often", "How often", 0, 100, 50)
let how_far = slider("how_far", "How far up", 0, 14, 4)
let how_late = slider("how_late", "How late, in steps", 0, 8, 1)
```

```spl
song.init
plain()
track.level track=2 value=0
track.select track=1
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
say f"The song carries {len(song.micro)} program, {song.micro[0].name}."
```

The song carries the program with it. [Mangles in SPL](spl-mangles.md) describes the language in full.

## Notes

- A mangle that does not fit the kind of track does nothing. An arpeggio on a drum track is an example.
- A bar on one track can have at most 384 notes after the mangles.
- The score shows the pattern, not the result of its mangles.
- A pattern can play in several parts of the song. A lane or a mangle then works in all of them. **Make unique** gives the part a pattern of its own.

## Related topics

- [The list of mangles](ref/ref-mangles.md): every mangle and every setting.
- [Mangle commands](ref/cmd-mangle.md): the commands with their arguments.
- [Mangles in SPL](spl-mangles.md): how to write your own.
- [Rhythm from numbers](rhythm.md): more about Euclidean rhythms.
- [Generative music](generative.md): pieces made from rules and chance.
