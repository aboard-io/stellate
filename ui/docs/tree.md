# A tree in four seasons

<!-- tutorial -->

A tree in four seasons is a piece in which one rule makes both the music and the picture. The rule grows a tree, and every branch is also a note: the higher its tip, the higher the note. The piece has sixteen bars, four for each season.

## What you make

You make a song with a part for each season and a picture of a tree that grows, gets leaves and loses them. By the end you can write a function that calls itself, and use the same data for notes and for shapes.

## Before you start

- Run the cells in order.
- Read [Functions](spl-functions.md) for `def`, and [Pictures](pictures.md) for scenes and paths.

## Set the tree

This cell makes five controls. The one named "Which tree" is the seed of the chance numbers. The same number grows the same tree.

```spl
use "songs"
use "neon"
use "theory"
use "widgets"
let spread = slider("spread", "How far branches lean", 8, 50, 25)
let shorter = slider("shorter", "How long each half is, percent", 55, 82, 74)
let uneven = slider("uneven", "Uneven", 0, 100, 45)
let which = slider("which", "Which tree", 1, 40, 11)
let wind = slider("wind", "Wind", 0, 12, 4)
```

Leave the controls as they are for the first time through.

## Grow the tree

A branch has two smaller branches at its tip. Each is shorter than the first and leans to one side. `grow` makes a branch. Then it calls itself for the two that follow, until there are five levels. `branches` puts the whole tree in one list, level by level.

```spl
# a branch from X, Y at angle A (0 is up), length L, with the two that grow from it
def grow(x, y, a, l, level, spread, shorter, uneven)
  let r = a / 180 * 3.14159
  let b = {x: x, y: y, a: a, l: l, level: level, tx: x + sin(r) * l, ty: y - cos(r) * l, kids: []}
  if level < 5
    for side in [-1, 1]
      let lean = side * spread * (1 + (rand() - 0.5) * uneven / 60)
      let long = l * shorter / 100 * (1 + (rand() - 0.5) * uneven / 200)
      push(b.kids, grow(b.tx, b.ty, a + lean, long, level + 1, spread, shorter, uneven))
    end
  end
  return b
end
# every branch in a list, a level at a time, from the trunk
def branches(tree)
  let out = [tree]
  let i = 0
  while i < len(out)
    for k in out[i].kids
      push(out, k)
    end
    i = i + 1
  end
  return out
end
seed(which.value)
let tree = grow(160, 178, 0, 44, 1, spread.value, shorter.value, uneven.value)
let all_ = branches(tree)
say f"{len(all_)} branches"
```

The cell prints the number of branches: 31, which is 1 + 2 + 4 + 8 + 16.

## Turn a branch into a note

`tone` takes the height of the tip of a branch and chooses a note from five octaves of a major pentatonic scale.

```spl
def tone(b)
  let k = floor((178 - b.ty) / 7)
  return scale_run("D2", "PENTA MAJOR", 26)[clamp(k, 0, 25)]
end
let heights = []
for b in all_ as i
  push(heights, {s: i * 2, n: tone(b), l: 2, v: 90})
end
heights
```

The plot shows the notes of all branches. They rise with each level. Change how far the branches lean, and watch the plot.

## Write spring

In spring the tree grows, one level after another. The trunk has the longest note, and the first four levels each play faster than the one before.

```spl
let starts = [0, 16, 32, 40, 48]
def growing(all_, starts)
  let out = []
  let n = [0, 0, 0, 0, 0]
  for b in all_
    let k = b.level - 1
    let gap = [16, 8, 2, 1, 1][k]
    push(out, {s: starts[k] + n[k] * gap, n: tone(b), l: max(2, round(b.l / 3)), v: 100 - k * 8})
    n[k] = n[k] + 1
  end
  return out
end
growing(all_, starts)
```

Listen for the five levels, from one slow note to a run of sixteenth notes.

## Write summer

`ways` returns every path from the trunk to a tip. Each path has five branches, so it is a run of five notes. The first note of each run is louder.

```spl
def ways(b)
  if len(b.kids) == 0
    return [[b]]
  end
  let out = []
  for k in b.kids
    for way in ways(k)
      let whole = [b]
      for x in way
        push(whole, x)
      end
      push(out, whole)
    end
  end
  return out
end
def climbing(tree, at)
  let out = []
  let s = 0
  for way in ways(tree)
    for b in way as i
      if s < 62
        push(out, {s: at + s, n: tone(b), l: 1, v: i == 0 ? 104 : 74})
        s = s + 1
      end
    end
  end
  return out
end
climbing(tree, 0)
```

Listen for the accent. It moves against the beat, because a run has five steps and a beat has four.

## Write autumn

A leaf leaves the tip of a branch and falls through the scale to the ground. A leaf from a higher branch falls for longer, so several fall at the same time.

```spl
def falling(all_, at)
  let out = []
  let k = 0
  for b in all_
    if b.level == 5 and k < 8
      let steps_ = clamp(floor((178 - b.ty) / 14), 3, 9)
      push(out, {from: at + k * 6, steps: steps_, x: b.tx, y: b.ty})
      k = k + 1
    end
  end
  return out
end
def fall_notes(leaves)
  let run_ = scale_run("D2", "PENTA MAJOR", 26)
  let out = []
  for f in leaves
    for i in 0..f.steps
      push(out, {s: f.from + i * 2, n: run_[clamp((f.steps - i) * 2, 0, 25)] + 12, l: 2, v: round(96 - i * 5)})
    end
  end
  return out
end
let leaves = falling(all_, 0)
fall_notes(leaves)
```

Listen for the falling lines and for the places where they overlap.

## Draw the tree

A scene holds at most 16 shapes, and the tree has 31 branches. So the trunk, its two limbs and the four boughs above them are seven shapes. Everything above a bough is part of the outline of that bough. These functions make the outlines and the leaves, and say when each shape grows and how the wind moves it.

```spl
def side_(b, d)
  let r = b.a / 180 * 3.14159
  return [cos(r) * d, sin(r) * d]
end
# the outline of a branch and all that grows from it, measured from X, Y. DEEP: how many levels to draw
def outline_(b, x, y, deep)
  let w = [6, 4.2, 2.8, 1.8, 1.1][b.level - 1]
  let s = side_(b, w)
  let out = [[round(b.x - x - s[0]), round(b.y - y - s[1])]]
  if deep > 1 and len(b.kids) > 0
    for k in b.kids
      for p in outline_(k, x, y, deep - 1)
        push(out, p)
      end
    end
  else
    let t = side_(b, w * 0.7)
    push(out, [round(b.tx - x - t[0]), round(b.ty - y - t[1])])
    push(out, [round(b.tx - x + t[0]), round(b.ty - y + t[1])])
  end
  push(out, [round(b.x - x + s[0]), round(b.y - y + s[1])])
  return out
end
# ten leaves about the tips of a bough, in one shape
def leafy(b, size)
  let tips = []
  for x in branches(b)
    if x.level > 3
      push(tips, x)
    end
  end
  let out = []
  let hub = [round(tips[0].tx - b.x), round(tips[0].ty - b.y)]
  for i in 0..10
    let t = tips[i % len(tips)]
    let cx = t.tx - b.x + randint(-9, 9)
    let cy = t.ty - b.y + randint(-9, 9)
    push(out, hub)
    for c in [[-1, 0], [0, -1.2], [1, 0], [0, 1.2], [-1, 0]]
      push(out, [round(cx + c[0] * size), round(cy + c[1] * size)])
    end
  end
  return out
end
# it grows from nothing at step T, then the wind has it
def stand_(b, t, wind, last)
  let x = round(b.x)
  let y = round(b.y)
  if t > 0
    pose(0, x, y, 0, 0)
    pose(t, x, y, 0, 0)
  end
  pose(t + 8, x, y, 100, 0)
  if wind > 0
    for i in 1..floor((last - t - 8) / 10)
      pose(t + 8 + i * 10, x, y, 100, round(sin(i * 1.7 + b.x) * wind))
    end
  end
end
```

These functions make the three scenes: the sky with the ground, the tree, and the leaves.

```spl
def sky(inks)
  motion.scene value=0
  motion.new slot=0 bars=16 palette=inks
  motion.bg value=1
  for i in 0..3
    let at = 64 + i * 64
    box(480, 100, 320, 200, 2 + i)
    glide(at - 6, 480, 100)
    glide(at + 2, 160, 100)
  end
  disc(30, 120, 30, 30, 9)
  for i in 0..9
    glide(i * 32, 20 + i * 35, 120 - round(sin(i / 8 * 3.14159) * 88))
  end
  for i in 0..4
    let at = i * 64
    paper(i == 0 ? 160 : 510, 190, [[-170, 16], [-170, -6], [-90, -11], [0, -14], [80, -12], [170, -4], [170, 16]], 5 + i)
    if i > 0
      glide(at - 6, 510, 190)
      glide(at + 2, 160, 190)
    end
  end
  motion.at value=0
  video.track action="add" name="Drawing 0"
  let layer = song.videoLab.next - 1
  video.clip action="add" track=layer source="drawing:0" length=64
end
def wood(tree, starts, wind, inks)
  motion.scene value=1
  motion.new slot=1 bars=16 palette=inks
  motion.bg value=0
  paper(160, 178, outline_(tree, 160, 178, 1), 10)
  pose(0, 160, 178, 5, 0)
  pose(8, 160, 178, 100, 0)
  for limb in tree.kids as i
    paper(round(limb.x), round(limb.y), outline_(limb, limb.x, limb.y, 1), 10)
    stand_(limb, starts[1] + i * 8, 0, 256)
    for bough in limb.kids as j
      paper(round(bough.x), round(bough.y), outline_(bough, bough.x, bough.y, 3), 10)
      stand_(bough, starts[2] + (i * 2 + j) * 2, wind, 256)
    end
  end
  motion.at value=0
  video.track action="add" name="Drawing 1"
  let layer = song.videoLab.next - 1
  video.clip action="add" track=layer source="drawing:1" length=64
  video.set address=f"vid.lab.{layer}.blend" value="screen"
end
def foliage(tree, leaves, wind, inks)
  motion.scene value=2
  motion.new slot=2 bars=16 palette=inks
  motion.bg value=0
  for season in 0..2
    let k = 0
    for limb in tree.kids
      for bough in limb.kids
        let x = round(bough.x)
        let y = round(bough.y)
        let from = [52, 116][season] + k * 2
        let to = [124, 172][season] + k * 3
        paper(x, y, leafy(bough, 8), [11, 12][season] + k % 2 * 2)
        pose(0, x, y, 0, 0)
        pose(from, x, y, 0, 0)
        pose(from + 10, x, y, 100, 0)
        for i in 1..floor((to - from - 10) / 10)
          pose(from + 10 + i * 10, x, y, 100, round(sin(i * 1.7 + bough.x) * wind))
        end
        pose(to, x, y, season == 0 ? 100 : 60, 0)
        pose(to + 6, x, y, 0, 0)
        k = k + 1
      end
    end
  end
  for f in leaves as i
    paper(round(f.x), round(f.y), [[-6, 0], [0, -4], [6, 0], [0, 4]], 12 + i % 2 * 2)
    pose(0, round(f.x), round(f.y), 0, 0)
    pose(f.from - 1, round(f.x), round(f.y), 0, 0)
    for j in 0..f.steps + 1
      pose(f.from + j * 2, round(f.x + sin(j * 1.6) * (6 + wind) + j * wind * 0.8), round(f.y + (182 - f.y) * j / f.steps), 100, j * 50)
    end
    pose(204 + i, round(f.x + sin(f.steps * 1.6) * (6 + wind) + f.steps * wind * 0.8), 182, 0, 0)
  end
  motion.at value=0
  video.track action="add" name="Drawing 2"
  let layer = song.videoLab.next - 1
  video.clip action="add" track=layer source="drawing:2" length=64
  video.set address=f"vid.lab.{layer}.blend" value="screen"
end
```

The two cells make functions. The next one uses them.

## Put the year together

This cell writes the song and the picture. In winter, a bell plays the trunk and its limbs only. A cello and a pad hold long notes under all four seasons.

```spl
song.init
song.name value="A TREE IN FOUR SEASONS"
song.bpm value=104
song.key value=2
song.scale value="MAJOR"
usual()
preset.load for="fx" slot=0 name="Eighth ping-pong"
preset.load for="fx" slot=2 name="Long hall"
section.bars section=0 bars=16
let fell = falling(all_, 130)
def give(t, name, sound, level, sends, notes)
  setup(t, 0, name, level, sends)
  preset.load for="patch" name=sound track=t
  track.select track=t
  pattern.length value=256
  note.add notes=notes
end
give(2, "SPRING", "Kalimba, sampled", 80, [18, 0, 30], growing(all_, starts))
give(4, "SUMMER", "SYNTH PLUCK", 62, [14, 0, 22], climbing(tree, 64))
give(5, "AUTUMN", "Music box, sampled", 70, [22, 0, 34], fall_notes(fell))
let bare = []
for b in [tree, tree.kids[0], tree.kids[1], tree, tree.kids[1]] as i
  push(bare, {s: 196 + i * 10, n: tone(b) + 12, l: 10, v: 88 - i * 8})
end
give(6, "WINTER", "Tubular bells, sampled", 58, [0, 0, 60], bare)
let floor_ = []
for r in [[0, 38, 32], [32, 43, 32], [64, 43, 32], [96, 45, 32], [128, 47, 32], [160, 43, 32], [192, 40, 32], [224, 38, 32]]
  push(floor_, {s: r[0], n: r[1], l: r[2], v: 78})
end
give(1, "ROOTS", "Cello, sampled", 58, [0, 0, 26], floor_)
let air = []
for r in [[0, [57, 62, 66]], [32, [59, 62, 66]], [64, [59, 62, 66, 69]], [96, [57, 61, 64, 69]], [128, [57, 62, 66]], [160, [59, 62, 66]], [192, [55, 59, 66]], [224, [57, 62, 64]]]
  for n in r[1]
    push(air, {s: r[0], n: n, l: 32, v: 70})
  end
end
give(3, "AIR", "Warm pad, sampled", 48, [0, 24, 44], air)
drums(0, "RAIN AND FEET", "Brush kit, sampled", 50, [0, 0, 20])
let feet = []
for s in 64..176
  if s % 16 == 0 or s % 16 == 10
    push(feet, {s: s, n: 0, l: 1, v: 84})
  end
  if s % 4 == 2
    push(feet, {s: s, n: 3, l: 1, v: 60})
  end
end
track.select track=0
pattern.length value=256
note.add notes=feet
let inks = [[1, 9, 13, 15], [2, 5, 10, 15], [3, 15, 10, 6], [4, 9, 10, 13], [5, 6, 11, 5], [6, 4, 9, 3], [7, 10, 7, 3], [8, 14, 15, 15], [9, 15, 14, 7], [10, 5, 3, 2], [11, 3, 10, 3], [12, 14, 6, 1], [13, 5, 12, 4], [14, 15, 10, 1]]
sky(inks)
wood(tree, starts, wind.value, inks)
seed(which.value)
foliage(tree, fell, wind.value, inks)
video.stage action="add" track=1 kind="analog"
```

Listen for spring from bar 1, summer from bar 5, autumn from bar 9 and winter from bar 13. In the picture the sky changes at the same bars, and the snow begins with the winter.

Try a lean of 45 and a length of 60. The tree is small and round, and its notes stay low. With a lean of 12 and a length of 80 the tree is tall, and its notes go higher.

## Where to go next

- [Functions](spl-functions.md): functions that call themselves.
- [Generative music](generative.md): more rules that make notes.
- [Picture programs](spl-pictures.md): the commands for shapes and paths.
- [The clock shop](clocks.md) and [Night train](night-train.md): two more pieces with pictures.
