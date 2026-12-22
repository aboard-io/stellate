# Mangles and transform lanes

<!-- guide -->

A mangle changes the notes of a pattern while it plays. The pattern itself stays as you wrote it. A transform lane makes a similar change bar by bar, but it writes the result into a new pattern.

## Purpose

Use a mangle for changes that you may want to remove or adjust later: an arpeggio, an echo, a second voice, or random variation. Use the transform lanes to draw a development over the bars of a section, such as a rise by an octave or a loss of density.

To change notes by hand, use [the note editor](notes.md). To change the sound and not the notes, use [effects](effects-rack.md).

Table: Mangles and transform lanes compared

| | Mangle | Transform lane |
| --- | --- | --- |
| Changes the pattern | No | Yes, in a copy for this section |
| Works on | Every pass of the pattern | Each bar of the section |
| Where you set it | [The command line](repl.md) and SPL | The timeline and the transform window |

## How mangles work

A pattern can hold a list of mangles. They work in order, and each one receives the notes that the one before it made. The first receives the notes of the pattern.

The program works out one bar at a time. A mangle that uses chance draws the same numbers for the same song, track, bar and note. The result is random in character, and it is the same each time you play that bar.

[The list of mangles](ref/ref-mangles.md) has every mangle, with all of its settings and their ranges. They fall into three groups:

- Makers ignore the notes and write their own, such as EUCLID, ACID and PROGRESSION.
- Shapers of pitch add or move notes, such as ARP, CHORD, HARMONY and OCTAVE.
- Shapers of time and force change when and how hard notes play, such as ECHO, ROLL, THIN and VELOCITY.

## Adding a mangle on the command line

To add a mangle to a pattern:

1. Click the line beside **RUN** in the REPL row of the timeline.
2. Type `in b s 3` for the bass track in section 3.
3. Press Return.
4. Type `mangle acid seed 7 density 80`.
5. Press Return.
   The log shows the number of the mangle and all of its settings.

Table: The commands for mangles

| Command | Function |
| --- | --- |
| `mangle` | Lists the mangles of the pattern, and the names of those you can add. |
| `mangle NAME SETTING VALUE` | Adds a mangle. You can give several settings. |
| `mangle 1 density 40` | Changes a setting of the first mangle. |
| `mangle 1 off` | Turns the first mangle off and keeps its settings. |
| `mangle 1 del` | Removes the first mangle. |

## The transform window

![The transform window: 1 the track, 2 the commands for the whole track, 3 the bars that stay as they are, 4 a lane, 5 the transforms in use, 6 the groups, 7 the tiles](img/mangles-transforms.png)

A lane has one bar for each bar of the section. A bar in the middle position changes nothing. The first change writes a new pattern for this section, so the other sections keep the original.

Table: The controls of the transform window

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **PLAY** | Button | none | Plays the song, or stops it. |
| The name of the track | Menu | none | Shows the transforms of another track. |
| **FIT CHORDS** | ON, OFF | ON | Keeps the notes on strong beats in the chord. |
| **SURPRISE** | Button | none | Replaces the chain with a set of transforms chosen by chance. |
| **NOTES** | Button | none | Opens the note editor. |
| **RESET** | Button | none | Goes back to the notes before the transforms. |
| **BAKE** | Button | none | Keeps the result as the new starting point. The lanes return to neutral. |
| **LANE** | Menu | none | Adds a lane from the full list. |
| **STEP**, **OCTAVE**, **DENSITY**, **TIME SPEED** | Button | none | Adds one of the common lanes. The buttons show while there is no lane. |
| **KEEP AS IT IS** | A button for each bar | OFF | Keeps a bar as it was before the transforms. |
| **ALL** on a lane | **ALL**, or 2, 4 or 8 bars | **ALL** | Repeats the first bars of the lane through the section. |
| **TIME**, **PITCH**, **ORDER**, **SHAPE** | Button | **TIME** | Shows a group of tiles. A tile adds a transform of the whole section. |
| A transform in use | Button | none | Removes that transform. |

Table: The transform lanes

| Lane | Range | Neutral | Function |
| --- | --- | --- | --- |
| Step | −7 to +7 scale steps | 0 | Moves the notes along the scale. |
| Octave | −2 to +2 | 0 | Moves the notes by octaves. |
| Semitone | −12 to +12 | 0 | Moves the notes by semitones. |
| Width | −2 to 3 | 1 | Makes the leaps wider or narrower, or turns them over. |
| Harmonize | a third below to a seventh chord | off | Adds notes above or below. |
| Shift | −8 to +8 steps | 0 | Moves the notes in time. |
| Swing | 0 to 75% | 0% | Delays every second step. |
| Humanize | 0 to 100% | 0% | Moves notes a little in time and force. |
| Time Speed | ¼ to 4 | 1 | Plays the bar slower or faster. |
| Note Stretch | 0 to 100% | 50% | Makes the notes shorter or longer. |
| Slice / Chop | 1 to 8 | 1 | Cuts each note into equal parts. |
| Density | −2 to +2 | 0 | Removes or adds notes. |
| Gate / Mute | on, off | on | Silences the bar. |
| Ratchet | 1 to 8 | 1 | Strikes each note several times. |
| Velocity | 0 to 200% | 100% | Changes how hard the notes are. |
| Chance | 0 to 100% | 100% | Sets how many notes play. |
| MIDI Echo | 0 to 4 | 0 | Repeats each note later and softer. |
| Accent, Glide | on, off | off | Accents the notes, or slides between them. |

The lanes for pitch do not appear on a drum track.

## Drawing a change over the bars

The timeline can show the lanes under a track. Four small buttons under the volume of each track choose what the row shows. The second one, with two arrows, shows the transform lanes.

To raise one bar by an octave:

1. Click the button with two arrows on the track.
   A row of buttons appears under the track.
2. Click **OCTAVE**.
   A lane appears, with a bar for each bar of every section that has a pattern.
3. Drag the bar up in the lane.
   The notes of that bar move up, and the section now has a pattern of its own.
4. Double-click the bar to put it back to 0.

Table: The controls of the lanes on the timeline

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **LANE** | Menu | none | Adds a lane from the full list. |
| **FIT** | ON, OFF | ON | Keeps the notes on strong beats in the chord. |
| **RND** | Button | none | Applies a set of transforms chosen by chance. |
| **1B** | **1B**, **½B**, **¼B** | **1B** | Sets how much time one bar of the lane covers. |
| **ALL** | **ALL**, **1B**, **2B**, **4B** | **ALL** | Repeats the start of the lane through the section. |
| **DEGREE**, **OFF** | Button | Depends on the track | Sets whether the track [follows the chords](chords.md#how-a-track-follows-the-chords). |

The bin button removes the lanes and returns to the notes from before.

To change a section in the transform window:

1. Open the window with [this address](#/?over=transforms/3/2), which means section 3 and track 2.
   The button **LANES** in the last step of [the composer](genres.md) opens the same window.
2. Click **OCTAVE**.
   A lane appears, with a bar for each bar of the section.
3. Drag the first bar of the lane up.
   The notes of that bar move up.
4. Click **BAR 1** in the row **KEEP AS IT IS**.
   The first bar plays its old notes again, and the other bars still follow the lane.
5. Click **BAR 1** again.
6. Click **Legato** in the group **TIME**.
   The notes of the section last until the next note. The transform stands above the groups, and a click removes it.
7. Click **BAKE**.
   The notes stay, and the lane returns to 0.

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
  phrase.put t=1 bar=1 bars=1 text="a2@4 e3@2 a2@2 c3@4 b2@4"
  setup(2, 0, "CHORDS", 66, [15, 0, 25])
  phrase.put t=2 bar=1 bars=1 text="[a3,c4,e4]@8 [g3,b3,d4]@8"
  drums(0, "DRUMS", "Club kit", 66, [0, 0, 8])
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
track.level t=1 value=0
track.level t=2 value=0
drums(0, "THREE WHEELS", "Rhythm box kit", 80, [0, 0, 20])
pattern.clear
let wheels = [[e1.value, 16, 36], [e2.value, 12, 42], [e3.value, 10, 41]]
for w in wheels as i
  mangle.add type="EUCLID"
  mangle.param i=i k="steps" value=w[1]
  mangle.param i=i k="hits" value=w[0]
  mangle.param i=i k="note" value=[0, 6, 5][i]
  say str(w[0]) + " in " + w[1] + ": " + picture(w[1], w[0], 0)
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

### Following the chords

FOLLOW moves a line to the chord that plays. This line lasts one bar and was written over the first chord. PROGRESSION plays the chords of the song on the other track.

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

The song carries the program with it. [Mangles in SPL](spl-mangles.md) describes the language in full.

## Notes

- A mangle that does not fit the kind of track does nothing. An arpeggio on a drum track is an example.
- A bar on one track can have at most 384 notes after the mangles.
- The staff and the note editor show the pattern, not the result of its mangles.
- Undo gives back the notes from before a transform, but an open transform window can still show the old lane. Close the window and open it again.

## Related topics

- [The list of mangles](ref/ref-mangles.md): every mangle and every setting.
- [Mangle commands](ref/cmd-mangle.md): the commands with their arguments.
- [Mangles in SPL](spl-mangles.md): how to write your own.
- [Rhythm from numbers](rhythm.md): more about Euclidean rhythms.
- [Generative music](generative.md): pieces made from rules and chance.
