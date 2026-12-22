# The clock shop

<!-- Pieces 1 -->

This is a piece for eight clocks, a music box and a cuckoo, about half a minute long. You choose the hour it strikes and how badly the clocks agree, and both the sound and the picture follow.

Press RUN on the last box to hear all of it first, if you like. It runs the ones above for itself.

## The clocks

Each clock has a name, how many sixteenths it takes to tick, and a note for the tick. A large clock is slow and low. The numbers are chosen so that they all fall together once every three bars, and not before.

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

A clock can be fast or slow. This is by how much, for each: the first is always right, because the others are set by it.

```spl
let errors = map([0, 1, -1, 2, -2, 0.5, 3, -0.5], round)
for c in slice(clocks, 0, many.value) as i
  let off = i == 0 ? 0 : round([0, 1, -1, 1, -1, 0.5, 1, -0.5][i] * wrong.value)
  errors[i] = off
  say c.name + (off == 0 ? " is right" : off > 0 ? " is " + str(off) + " fast" : " is " + str(0 - off) + " slow")
end
```

## The ticking

They start one after another, half a bar apart. A tick goes high, a tock a fourth lower.

```spl
def ticking(clocks, many, to)
  let out = []
  for c in slice(clocks, 0, many) as i
    let k = 0
    for s in range(i * 8, to, c.every)
      push(out, {s: s, n: c.note - (k % 2) * 5, l: 1, v: 46 + c.size + (k % 2 == 0 ? 8 : 0)})
      k = k + 1
    end
  end
  return out
end
```

```spl
song.init
song.name value="ONLY THE CLOCKS"
song.bpm value=120
setup(2, 0, "CLOCKS", 74, [0, 0, 22])
preset.load for="patch" name="WOOD BAR" t=2
track.select t=2
pattern.len value=192
note.add notes=ticking(clocks, many.value, 192)
section.bars k=0 bars=12
```

## The tune inside

Behind the ticking somebody winds up a music box. The tune only uses five notes, so whatever tick falls on it, it does not clash. A cello holds the floor.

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
  preset.load for="fx" slot=2 name="LONG HALL"
  setup(2, 0, "CLOCKS", 66, [0, 0, 22])
  preset.load for="patch" name="WOOD BAR" t=2
  track.pan t=2 value=-8
  track.select t=2
  pattern.len value=256
  note.add notes=ticking(clocks, many, 246)
  setup(3, 0, "MUSIC BOX", 76, [16, 0, 34])
  preset.load for="patch" name="MUSIC BOX" t=3
  track.pan t=3 value=14
  track.select t=3
  pattern.len value=256
  note.add notes=wound("~@12 g5@4 e5@4 g5@2 a5@6 g5@4 e5@4 d5@2 c5@6 d5@4 e5@4 g5@2 e5@2 d5@4 c5@4 a4@10 c5@2 d5@4 e5@4 g5@2 a5@6 c6@4 a5@4 g5@2 e5@6 d5@4 c5@12 ~@4", 32, 92)
  setup(4, 0, "CELLO", 60, [0, 0, 30])
  preset.load for="patch" name="CELLO" t=4
  track.select t=4
  pattern.len value=256
  note.add notes=wound("c3@16 a2@16 f2@16 c3@16 f2@8 g2@8 a2@16 f2@8 g2@8 c2@16", 32, 84)
end
song.init
song.name value="THE MUSIC BOX"
shop(clocks, many.value)
section.bars k=0 bars=10
```

## The hour

First come the four quarters that are rung at Westminster and in half the hall clocks of the world. They are four notes in four orders. Then the hour is struck. A clock that is fast strikes early, so the more wrong they are, the longer the crowd takes to agree. The cuckoo counts too, in thirds.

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
  for i in range(many)
    let start = 204 - errors[i]
    for h in range(hour)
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
say str(len(struck.bells)) + " bells and " + str(len(struck.bird)) + " notes for the cuckoo"
```

## The picture

The hands show the hour you chose, and each clock's own mistake. The pendulums swing at the speed the clocks tick. The bird comes out when it sings.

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
  motion.air ch=1
  vid.blend ch=1 value=4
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
    for s in range(0, 49, max(c.every, 2))
      pose(s, p[0], p[1], 100, k % 2 == 0 ? 16 : -16)
      k = k + 1
    end
  end
  motion.at value=0
  motion.air ch=3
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
    for h in range(hour)
      let s = 204 - errors[3] + h * 4
      pose(s, p[0], p[1] - 34, 130, h % 2 * 12 - 6)
      pose(s + 3, p[0], p[1] - 26, 0, 0)
    end
  end
  motion.at value=0
  motion.air ch=0
  vid.blend ch=0 value=4
end
```

## All of it

```spl
song.init
song.name value="THE CLOCK SHOP"
shop(clocks, many.value)
section.bars k=0 bars=16
setup(5, 0, "THE HOUR", 74, [0, 0, 44])
preset.load for="patch" name="TUBULAR BELLS" t=5
track.select t=5
pattern.len value=256
note.add notes=striking(hour.value, errors, many.value).bells
if many.value > 3
  setup(6, 0, "CUCKOO", 70, [0, 0, 26])
  preset.load for="patch" name="REED PIPE" t=6
  track.pan t=6 value=26
  track.select t=6
  pattern.len value=256
  note.add notes=striking(hour.value, errors, many.value).bird
end
picture_(clocks, many.value, hour.value, errors)
bird_(many.value, hour.value, errors)
```

Set the mistake to 0 and all of them strike as one large clock. Set it to 9 and it is a shop.

## Try this

Add a clock of your own in place of the Watch: give it 5 for `every`. Now they never all meet inside three bars. Listen for the bar where it slips past the Ship's clock.

- [Rhythm from numbers](rhythm.md) has more about counts that go past each other.
- [Night train](night-train.md) and [A tree in four seasons](tree.md) are the other two pieces.
- [Pictures that hear the music](pictures.md) for how the shapes are made.
