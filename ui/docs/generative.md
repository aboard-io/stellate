# Generative music

<!-- guide -->

Generative music comes from a set of rules. You write the rules, and a script works out the notes. Many rules use chance, and a seed makes the same chances come out again.

## Purpose

Use these methods to find material that you would not write by hand, or to make long pieces from a few numbers. The result is an ordinary pattern, so you can keep a good one and change it in [the note editor](notes.md).

To get a whole song in a style, use [the composer](genres.md). To vary a pattern from bar to bar, use [mangles](mangles.md), which work while the song plays.

Table: The methods on this page

| Method | Where the notes come from | Character |
| --- | --- | --- |
| Random walk | Each note is a small step from the last | A wandering tune |
| Weighted choice | A table says which note may follow which | A tune with habits |
| Cellular automaton | A row of cells grows by a rule | Textures that repeat and break |
| LifeLab | A grid of cells lives by a rule you choose | Parts that change on every pass |
| Phasing | Two copies of a figure move apart | Slow change with no new notes |
| Mangles with chance | The program decides as the pattern plays | Small variation |

## Chance and seeds

`randint(a, b)` gives a whole number from a to b, and `rand()` gives a number from 0 to 1. [`seed`](ref/functions.md#seed) sets where the numbers start. A cell starts from the same numbers each time it runs, so a piece that you like comes out the same again.

To look for a version that you like:

1. Press **Run** on a cell with a slider named **Seed**.
   The slider appears.
2. Press **Hear** on the cell below it.
   The piece plays.
3. Drag the slider to another number.
   The piece changes.
4. Write the number down when you hear a version to keep.

## LifeLab

LifeLab plays a grid of cells round and round, and makes a new picture each time. In the [Library](library.md), open **Studios** and look under **Experiments** · **Generate patterns**.

To play the grid:

1. Press B to show the browser. On a phone, tap **Browser**.
2. Type `lifelab` in the field, and click the studio.
   The grid opens.
3. Click **Play grid**.
4. Click cells in the grid to make them or to take them away.
   The picture goes on from there.
5. Click another moving picture under **Rule**.
6. Click **Keep as sub**.
   A pattern with [a SUB of cells](notes.md#growing-notes-in-a-sub) is on a track, and it goes on changing as the song plays.

**Keep notes** makes a pattern of the one picture that shows. **Grow** makes the next picture by hand. With **Every time round** off, one picture repeats until you do.

The tab **Clip** has the same cells, inside a pattern of your own. See [Growing notes in a SUB](notes.md#growing-notes-in-a-sub).

## In SPL

This function makes a random walk. Each step goes up or down by at most `stride`. `clamp` keeps the line inside a range of 14 scale steps. The cell shows the walk as a list of numbers.

```spl
def walk(steps, stride)
  let out = []
  let at = 0
  for i in 0..steps
    push(out, at)
    at = clamp(at + randint(-stride, stride), -5, 9)
  end
  return out
end
walk(64, 2)
```

### A walk in a scale

[`degree`](ref/lib-theory.md#degree) turns a scale step into a key, so the walk never leaves the scale. The sliders set the size of the steps, the share of silence and the seed.

```spl
use "widgets"
let stride = slider("stride", "Biggest step", 1, 5, 2)
let gaps = slider("gaps", "Silence, percent", 0, 90, 35)
let dice = slider("dice", "Seed", 0, 60, 8)
```

Listen to how small steps give a tune, and large steps give scattered notes.

```spl staff
use "songs"
use "theory"
song.init
song.name value="WALKER"
song.bpm value=96
song.key value=4
song.scale value="PENTA MINOR"
seed(1 + dice.value)
setup(2, 0, "WALKER", 70, [35, 0, 40])
pattern.length value=64
let steps_ = walk(64, stride.value)
let notes = []
for d in steps_ as i
  if rand() * 100 >= gaps.value
    push(notes, {s: i, n: degree("E4", "PENTA MINOR", d), l: randint(1, 3), v: randint(60, 110)})
  end
end
note.add notes=notes
setup(3, 0, "GROUND", 60, [0, 0, 50])
phrase.put track=3 bar=1 bars=4 text="[e2,b2,g3]@16 | [e2,b2,a3]@16 | [d2,a2,g3]@16 | [e2,b2,d4]@16"
```

### A table of what follows

In a table of weights, each scale step has a list of steps that may follow it. A step that appears twice in a list is twice as likely. This is a Markov chain: the next note depends only on the present one. The slider sets the seed.

```spl
let chain = slider("chain", "Seed", 1, 99, 5)
```

```spl staff
song.init
song.name value="HABITS"
song.bpm value=104
song.key value=0
seed(chain.value)
let follows = [[2, 4, 4, 1], [0, 2, 2], [1, 3, 4, 0], [2, 2, 4], [5, 3, 2, 0], [4, 4, 6], [7, 5], [4, 5, 4]]
let now = 0
let tune_ = []
for i in 0..32
  push(tune_, {s: i * 2, n: degree("C4", "MAJOR", now), l: 2, v: i % 4 == 0 ? 100 : 78})
  let next_ = follows[now]
  now = next_[randint(0, len(next_) - 1)]
end
setup(2, 0, "HABITS", 70, [0, 0, 20])
pattern.length value=64
note.add notes=tune_
```

Step 1 often goes to step 5, and step 7 goes to the octave. Listen for these two moves, which return again and again. Change a list in the table to give the tune other habits.

### A row of cells

In a cellular automaton, each cell in a row is on or off. The next row comes from the one above it: a cell looks at itself and its two neighbors, and a rule gives its new state. There are 256 rules, numbered 0 to 255. This cell draws rule 30 as text.

```spl
def grow(rule, width, rows)
  let row = []
  for i in 0..width
    push(row, i == floor(width / 2) ? 1 : 0)
  end
  let out = []
  repeat rows
    push(out, row)
    let next = []
    for i in 0..width
      let k = row[(i + width - 1) % width] * 4 + row[i] * 2 + row[(i + 1) % width]
      push(next, floor(rule / pow(2, k)) % 2)
    end
    row = next
  end
  return out
end
for row in grow(30, 31, 14)
  let line_ = ""
  for c in row
    line_ = line_ + (c == 1 ? "#" : ".")
  end
  say line_
end
```

The next cell turns each row into a moment of time. Where a cell is on, a key of the scale plays. Choose another rule in the first cell, and listen for the point where the pattern starts to repeat.

```spl
let rule = choice("rule", "Rule", ["30", "54", "60", "90", "110", "150"], 3)
let speed_ = slider("speed_", "Tempo", 60, 160, 116)
```

```spl
song.init
song.name value="CELLS"
song.bpm value=speed_.value
setup(2, 0, "CELLS", 54, [20, 0, 40])
pattern.length value=64
let cells = []
for row in grow([30, 54, 60, 90, 110, 150][rule.value], 13, 32) as i
  for c in row as k
    if c == 1 and (i + k) % 2 == 0
      push(cells, {s: i * 2, n: degree("C3", "PENTA MAJOR", k), l: 2, v: 64 + (k * 7) % 40})
    end
  end
end
note.add notes=cells
```

### Two players who move apart

Two tracks repeat the same twelve notes. After every second time through, the second track starts one step later in the figure. No note changes, but the pairs of notes do. Listen for tunes that neither track plays alone.

```spl
song.init
song.name value="SLIPPING"
song.bpm value=132
let figure = [64, 66, 71, 73, 74, 66, 64, 73, 71, 66, 74, 73]
let one = []
let two = []
for bar in 0..16
  for n in figure as i
    push(one, {s: bar * 12 + i, n: n, l: 1, v: i == 0 ? 100 : 80})
    push(two, {s: bar * 12 + i, n: figure[(i + floor(bar / 2)) % 12], l: 1, v: 80})
  end
end
for x in [[2, one, -60], [3, two, 60]]
  setup(x[0], 0, x[0] == 2 ? "STEADY" : "SLIPPING", 66, [0, 0, 20])
  track.pan track=x[0] value=x[2]
  pattern.length value=192
  note.add notes=x[1]
end
section.bars section=0 bars=12
```

### Chance inside a pattern

The methods above work out the notes once. A mangle works them out while the pattern plays, so the written part stays plain. Here a held chord goes through an arpeggio and a change of timing.

```spl
song.init
song.name value="FOUR NOTES, MANGLED"
song.bpm value=120
song.key value=0
song.scale value="DORIAN"
setup(2, 0, "ARP", 64, [30, 0, 35])
phrase.put track=2 bar=1 bars=1 text="[c3,eb3,g3,d4]@16"
mangle.add type="ARP"
mangle.param slot=0 setting="oct" value=2
mangle.param slot=0 setting="rate" value=1
mangle.add type="HUMANIZE"
```

A single note can also have a chance to play, from 0 to 100%. It is the field `p` of [a note](notes.md#in-spl), and the slider **Chance** in the tab **Clip**.

## Notes

- A pattern holds up to 256 steps. For a longer piece, write several patterns and give each one a section.
- A script with no `seed` still gives the same result each time, because every run starts from the same number.
- A mangle uses the seed of the song, and its chances are the same each time you play the same bar.

## Related topics

- [Mangles and transform lanes](mangles.md): variation that happens as the song plays.
- [Rhythm from numbers](rhythm.md): Euclidean rhythms and patterns of different lengths.
- [Counterpoint](counterpoint.md): how to search for notes that obey rules.
- [SPL](spl.md): the language of the cells.
