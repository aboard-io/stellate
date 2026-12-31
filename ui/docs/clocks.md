# The clock shop

<!-- tutorial -->

The clock shop is a piece of sixteen bars for eight clocks, a music box, bells and a cuckoo. You choose the hour that the clocks strike and how far they disagree, and the sound and the picture follow. This tutorial builds the piece one part at a time.

## What you make

You make a song with six tracks and a picture of eight clocks whose pendulums swing in time. By the end you can keep the data of a piece in one list, and write functions that turn the list into notes and into shapes.

## Before you start

- Run the cells in order. A cell also runs the cells above it that it needs.
- To hear the finished piece first, click **Run** on the last cell.
- Read [Rhythm](rhythm.md) for patterns of different lengths, and [Pictures](pictures.md) for scenes.

## Describe the clocks

Each clock is a map: its name, how many steps pass between two ticks, the pitch of its tick, and its size in the picture. This cell makes the list and five controls.

```spl
use "songs"
use "neon"
use "theory"
use "notes"
use "widgets"
let clocks = [
  {name: "Tower", every: 16, note: 48, size: 34},
  {name: "Hall", every: 12, note: 55, size: 31},
  {name: "Kitchen", every: 8, note: 60, size: 28},
  {name: "Cuckoo", every: 6, note: 67, size: 27},
  {name: "Mantel", every: 6, note: 64, size: 26},
  {name: "Ship's", every: 4, note: 72, size: 24},
  {name: "Travel", every: 3, note: 79, size: 21},
  {name: "Watch", every: 2, note: 88, size: 17}
]
let hour = slider("hour", "The hour", 1, 12, 5)
let wrong = slider("wrong", "How wrong they are, in minutes", 0, 9, 3)
let many = slider("many", "How many clocks", 1, 8, 8)
```

A clock can be fast or slow. This cell works out the mistake of each clock from the second control. The first clock is always right.

```spl
let errors = map([0, 1, -1, 2, -2, 0.5, 3, -0.5], round)
for c in slice(clocks, 0, many.value) as i
  let off = i == 0 ? 0 : round([0, 1, -1, 1, -1, 0.5, 1, -0.5][i] * wrong.value)
  errors[i] = off
  say c.name + (off == 0 ? " is right" : off > 0 ? f" is {off} fast" : f" is {0 - off} slow")
end
```

Move the control named "How wrong they are, in minutes" and read the lines under the cell.

## Make the clocks tick

`ticking` goes through the list. Each clock starts half a bar after the one before. Every second tick is a fourth lower. The steps between the ticks are 16, 12, 8, 6, 4, 3 and 2, so the whole pattern repeats every 48 steps, which is three bars.

```spl
def ticking(clocks, many, to)
  let out = []
  for c in slice(clocks, 0, many) as i
    let k = 0
    for s in i * 8..to by c.every
      push(out, {s: s, n: c.note - (k % 2) * 5, l: 1, v: 46 + c.size + (k % 2 == 0 ? 8 : 0)})
      k = k + 1
    end
  end
  return out
end
```

This cell writes only the clocks in a song.

```spl
song.init
song.name value="ONLY THE CLOCKS"
song.bpm value=120
setup(2, 0, "CLOCKS", 74, [0, 0, 22])
preset.load for="patch" name="Marimba, model" track=2
track.select track=2
pattern.length value=192
note.add notes=ticking(clocks, many.value, 192)
section.bars section=0 bars=12
```

Listen for the clocks as they come in, from the slowest to the fastest. Set the number of clocks to 1 or 2 to hear a clock by itself.

## Add the music box and the cello

`wound` reads a line of notation and returns notes. `shop` writes the clocks, a melody for a music box and a bass line for a cello. The melody uses the five notes of a pentatonic scale.

```spl
def wound(text, from, v)
  let out = []
  for w in parse_line(text, 1)
    if not w.rest
      push(out, {s: from + w.s, n: note_number(w.names[0]), l: w.l, v: v})
    end
  end
  return out
end
def shop(clocks, many)
  song.bpm value=120
  song.key value=0
  song.scale value="MAJOR"
  usual()
  preset.load for="fx" slot=2 name="Long hall"
  setup(2, 0, "CLOCKS", 66, [0, 0, 22])
  preset.load for="patch" name="Marimba, model" track=2
  track.pan track=2 value=-8
  track.select track=2
  pattern.length value=256
  note.add notes=ticking(clocks, many, 246)
  setup(3, 0, "MUSIC BOX", 76, [16, 0, 34])
  preset.load for="patch" name="Music box, sampled" track=3
  track.pan track=3 value=14
  track.select track=3
  pattern.length value=256
  note.add notes=wound("~@12 g5@4 e5@4 g5@2 a5@6 g5@4 e5@4 d5@2 c5@6 d5@4 e5@4 g5@2 e5@2 d5@4 c5@4 a4@10 c5@2 d5@4 e5@4 g5@2 a5@6 c6@4 a5@4 g5@2 e5@6 d5@4 c5@12 ~@4", 32, 92)
  setup(4, 0, "CELLO", 60, [0, 0, 30])
  preset.load for="patch" name="Cello, sampled" track=4
  track.select track=4
  pattern.length value=256
  note.add notes=wound("c3@16 a2@16 f2@16 c3@16 f2@8 g2@8 a2@16 f2@8 g2@8 c2@16", 32, 84)
end
song.init
song.name value="THE MUSIC BOX"
shop(clocks, many.value)
section.bars section=0 bars=10
```

Listen for the music box, which enters in the third bar.

## Strike the hour

The bells first play four short phrases of four notes. They are the Westminster Quarters, which the clock of the Palace of Westminster plays on the hour. Then each clock strikes. A fast clock strikes early and a slow one strikes late. The cuckoo sings a falling third for each hour.

```spl
def striking(hour, errors, many)
  let bells = []
  let bird = []
  let at = 160
  for four_ in ["e4 d4 c4 g3", "c4 e4 d4 g3", "c4 d4 e4 c4", "e4 c4 d4 g3"]
    for name in split(four_, " ") as k
      push(bells, {s: at, n: note_number(name), l: 8, v: 92})
      at = at + (k == 3 ? 4 : 2)
    end
  end
  for i in 0..many
    let start = 204 - errors[i]
    for h in 0..hour
      if i == 3
        push(bird, {s: start + h * 4, n: 79, l: 1, v: 100})
        push(bird, {s: start + h * 4 + 2, n: 76, l: 2, v: 88})
      else
        push(bells, {s: start + h * 4, n: [36, 48, 60, 0, 64, 72, 79, 84][i], l: 4, v: [118, 100, 84, 0, 80, 74, 66, 60][i]})
      end
    end
  end
  return {bells: bells, bird: bird}
end
let struck = striking(hour.value, errors, many.value)
say f"{len(struck.bells)} bells and {len(struck.bird)} notes for the cuckoo"
```

This cell writes no music. It prints how many notes the bells and the cuckoo have.

## Draw the clocks

These functions draw three scenes: the faces with their hands, the pendulums, and the bird. The hands show the hour that you chose and the mistake of each clock. Each pendulum has a key on every tick of its clock.

```spl
def place(i)
  return [44 + i % 4 * 77, i < 4 ? 46 : 140]
end
def hands(size, hour, off)
  let out = []
  for h in [[(hour % 12 + off / 60) * 30, size * 0.5, 3], [off * 6, size * 0.8, 2]]
    let a = h[0] / 180 * 3.14159
    push(out, [round(cos(a) * h[2]), round(sin(a) * h[2])])
    push(out, [round(sin(a) * h[1]), round(0 - cos(a) * h[1])])
    push(out, [round(0 - cos(a) * h[2]), round(0 - sin(a) * h[2])])
  end
  return out
end
def picture_(clocks, many, hour, errors)
  let inks = [[1, 3, 2, 2], [2, 15, 14, 11], [3, 3, 2, 2], [4, 12, 8, 3], [5, 6, 3, 2], [6, 14, 4, 3], [7, 4, 5, 5]]
  # the faces, over everything
  motion.scene value=0
  motion.new slot=0 bars=1 palette=inks
  motion.bg value=0
  for c in slice(clocks, 0, many) as i
    let p = place(i)
    disc(p[0], p[1], c.size * 2, c.size * 2, 2)
    paper(p[0], p[1], hands(c.size, hour, errors[i]), 3)
  end
  motion.at value=0
  video.track action="add" name="Drawing 0"
  let layer = song.videoLab.next - 1
  video.clip action="add" track=layer source="drawing:0" length=64
  # the pendulums behind, three bars round
  motion.scene value=1
  motion.new slot=1 bars=3 palette=inks
  motion.bg value=1
  for c in slice(clocks, 0, many) as i
    let p = place(i)
    let wide_ = c.size + 5
    paper(p[0], p[1], i % 3 == 0 ? [[0 - wide_, wide_], [wide_, wide_], [wide_, 0 - wide_], [0, 0 - wide_ - 12], [0 - wide_, 0 - wide_]] : [[0 - wide_, wide_], [wide_, wide_], [wide_, 0 - wide_], [0 - wide_, 0 - wide_]], [5, 7][i % 2])
    let long = c.size + 14
    paper(p[0], p[1], [[-1, 0], [1, 0], [1, long], [5, long + 3], [5, long + 8], [0, long + 12], [-5, long + 8], [-5, long + 3], [-1, long]], 4)
    let k = 0
    for s in 0..49 by max(c.every, 2)
      pose(s, p[0], p[1], 100, k % 2 == 0 ? 16 : -16)
      k = k + 1
    end
  end
  motion.at value=0
  video.track action="add" name="Drawing 1"
  let layer = song.videoLab.next - 1
  video.clip action="add" track=layer source="drawing:1" length=64
  video.set address=f"vid.lab.{layer}.blend" value="screen"
end
def bird_(many, hour, errors)
  motion.scene value=2
  motion.new slot=2 bars=16 palette=[[6, 14, 4, 3], [7, 15, 12, 3]]
  motion.bg value=0
  if many > 3
    let p = place(3)
    paper(p[0], p[1], [[-9, 4], [-4, -5], [4, -7], [9, -3], [16, -1], [9, 2], [5, 6], [-4, 7]], 6)
    pose(0, p[0], p[1] - 26, 0, 0)
    pose(203 - errors[3], p[0], p[1] - 26, 0, 0)
    for h in 0..hour
      let s = 204 - errors[3] + h * 4
      pose(s, p[0], p[1] - 34, 130, h % 2 * 12 - 6)
      pose(s + 3, p[0], p[1] - 26, 0, 0)
    end
  end
  motion.at value=0
  video.track action="add" name="Drawing 2"
  let layer = song.videoLab.next - 1
  video.clip action="add" track=layer source="drawing:2" length=64
  video.set address=f"vid.lab.{layer}.blend" value="screen"
end
```

The cell makes the functions and draws nothing yet. The next cell uses them.

## Put the piece together

This cell writes the whole song and the picture.

```spl
song.init
song.name value="THE CLOCK SHOP"
shop(clocks, many.value)
section.bars section=0 bars=16
setup(5, 0, "THE HOUR", 74, [0, 0, 44])
preset.load for="patch" name="Tubular bells, sampled" track=5
track.select track=5
pattern.length value=256
note.add notes=striking(hour.value, errors, many.value).bells
if many.value > 3
  setup(6, 0, "CUCKOO", 70, [0, 0, 26])
  preset.load for="patch" name="Clarinet, model" track=6
  track.pan track=6 value=26
  track.select track=6
  pattern.length value=256
  note.add notes=striking(hour.value, errors, many.value).bird
end
picture_(clocks, many.value, hour.value, errors)
bird_(many.value, hour.value, errors)
```

Listen for the bells at bar 11 and for the strikes at the end of bar 13. Set the mistake to 0, and all clocks strike together. Set it to 9, and the strikes are spread over more than a bar. In the picture the bird comes out on each call.

## Where to go next

- [Rhythm](rhythm.md): more patterns whose lengths differ.
- [Generative music](generative.md): other ways to make notes from rules.
- [Pictures](pictures.md): how scenes and shapes work.
- [Night train](night-train.md) and [A tree in four seasons](tree.md): two more pieces with pictures.
