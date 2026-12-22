# Notes and the note editor

<!-- Writing 1 -->

A note is five numbers, and a pattern is a list of them. This page writes notes as numbers, as text and as steps, then changes them all at once with a few lines.

The [note editor](#/?section=3&track=3&over=notes/3/3/1) opens when you double-click a pattern on the timeline. Everything here can be done there by hand.

## One note

`s` is the step it starts on, `n` its key, `l` its length in steps and `v` how hard it is played, from 1 to 127. Middle C is key 60. A bar of 4/4 is 16 steps.

```spl staff
use "songs"
song.init
song.name value="NOTES"
song.bpm value=96
song.key value=7
song.scale value="MAJOR"
setup(2, 0, "KEYS", 70, [0, 0, 22])
preset.load for="patch" name="FELT PIANO" t=2
pattern.len value=32
note.add notes=[
  {s: 0, n: 67, l: 4, v: 90},
  {s: 4, n: 71, l: 4, v: 80},
  {s: 8, n: 74, l: 8, v: 100},
  {s: 16, n: 72, l: 4, v: 84},
  {s: 20, n: 69, l: 4, v: 76},
  {s: 24, n: 67, l: 8, v: 88}
]
```

## Under it, as text

`phrase.put` reads note names. `@` gives a length in steps, `~` is a rest, and square brackets make a chord. A bar line is only there to help you read.

```spl staff
setup(3, 0, "LEFT HAND", 58, [0, 0, 22])
preset.load for="patch" name="FELT PIANO" t=3
phrase.put t=3 bar=1 bars=2 text="g2@4 [d3,g3,b3]@4 [d3,g3,b3]@8 | c3@4 [e3,g3,c4]@4 d3@2 [f#3,a3,c4]@6"
```

## Changing the notes you have

Read a pattern's notes and you have a list. Change the list, put it back, and the tune is changed. `trail` here is what is added to a later note; `shape` is how the loudness moves through the bar.

```spl
use "widgets"
use "theory"
let up = slider("up", "Move by scale steps", -7, 7, 0)
let flip = toggle("flip", "Upside down", false)
let back = toggle("back", "Backwards", false)
let lean = slider("lean", "Get louder through the bar", -60, 60, 0)
```

```spl staff
track.select t=2
let was = song.tracks[2].patterns[0].notes
let out = []
for x in was
  let n = x.n
  if flip.value
    n = 142 - n
  end
  n = step_scale(snap(n, "G4", "MAJOR"), "G4", "MAJOR", up.value)
  let s = back.value ? 32 - x.s - x.l : x.s
  push(out, {s: s, n: n, l: x.l, v: clamp(round(x.v + lean.value * (s % 16 / 16 - 0.5)), 1, 127)})
end
pattern.clear
note.add notes=out
let keys_ = sort(map(out, key_of))
say str(len(out)) + " notes, from " + notename(keys_[0]) + " to " + notename(keys_[len(keys_) - 1])
def key_of(x)
  return x.n
end
```

Upside down turns each note over around the B in the middle: what went up by three now goes down by three. `snap` then puts it back in the key.

## Things a note can carry

A note has a few more fields. Leave them out and they have no effect.

| Field | What it does |
| --- | --- |
| `a` | 1 is an accent. |
| `g` | 1 slides into this note from the last, on a track in MONO. |
| `p` | The chance it plays, from 0 to 100. |
| `r` | How many times it is struck inside its length. |
| `o` | How early or late it is, in hundredths of a step. |
| `c` | When it plays: 0 is every time round. |

Here are some of them in one bass line. The `x` marks which steps have a note, so you can draw your own.

```spl
let on = steps("on", "Where a note falls", [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0])
let chance = slider("chance", "Chance of the quiet ones", 0, 100, 60)
let late = slider("late", "Lay back", 0, 40, 12)
```

```spl
setup(1, 1, "BASS", 74, [0, 0, 0])
preset.load for="patch" name="FAT BASS" t=1
pattern.len value=16
let line_ = [43, 43, 50, 43, 55, 50, 41, 42]
let k = 0
for hit in on.value as s
  if hit == 1 or hit == true
    let strong = s % 4 == 0
    note.add notes=[{s: s, n: line_[k % len(line_)], l: strong ? 3 : 1, v: strong ? 112 : 84, a: strong ? 1 : 0, g: k % 4 == 3 ? 1 : 0, p: strong ? 100 : chance.value, o: strong ? 0 : late.value, r: s == 14 ? 2 : 1}]
    k = k + 1
  end
end
say str(k) + " notes in the bar"
```

## In the editor

DRAW puts a note where you click and drags out its length. SEL draws a box around some, and then the buttons in the second row work on those: a semitone or an octave up and down, half as long, joined, repeated, put on the grid, or loosened off it. CHORD stamps a triad. FOLD hides the rows that are not in the scale. STAFF shows the same notes on five lines.

SUB draws a box around part of a pattern and lets that part have other versions, which take turns. In SPL that is `sub`, from the `songs` library: a starting step, a length, a lowest and a highest key, how many times the first version plays, then the others.

```spl
track.select t=2
pattern.clear
pattern.len value=32
note.add notes=was
sub(24, 8, 48, 96, 3, [[n(0, 67, 2, 90), n(2, 69, 2, 92), n(4, 71, 2, 96), n(6, 74, 2, 104)]])
say "The last half bar plays as written three times. The fourth time it runs up to D."
```

## Try this

Go back to [Changing the notes you have](#changing-the-notes-you-have) and add a rule of your own. Make every note after step 16 an octave higher, or make each note half as long as the one before it.

- [Mangles](mangles.md) change notes while they play and leave the pattern as it was.
- [How the REPL thinks](repl.md) is the quickest way to type a line.
- [Rhythm from numbers](rhythm.md) and [Chords and voices](chords.md) write notes by rule.
