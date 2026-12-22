# Music that writes itself

<!-- Writing 8 -->

Give a script some rules and some dice and it will play all day. The dice here start from the same number every time a box runs, so a piece you like is a piece you can keep.

## A walk

Each step goes up or down a little. That is all. `randint(a, b)` is a whole number from a to b, and `rand()` is a number from 0 to 1.

```spl
def walk(steps, stride)
  let out = []
  let at = 0
  for i in range(steps)
    push(out, at)
    at = clamp(at + randint(-stride, stride), -5, 9)
  end
  return out
end
walk(64, 2)
```

## Give it a scale and a band

```spl
use "widgets"
let stride = slider("stride", "Biggest step", 1, 5, 2)
let gaps = slider("gaps", "Silence", 0, 90, 35)
let dice = slider("dice", "Which dice", 0, 60, 8)
```

```spl
use "songs"
use "theory"
song.init
song.name value="WALKER"
song.bpm value=96
song.key value=4
song.scale value="PENTA MINOR"
seed(1 + dice.value)
preset.load for="fx" slot=0 name="ECHO 1/8 DOT"
preset.load for="fx" slot=2 name="BIG HALL"
setup(2, 0, "WALKER", 70, [35, 0, 40])
preset.load for="patch" name="FM PLUCK" t=2
pattern.len value=64
let steps_ = walk(64, stride.value)
let notes = []
for d in steps_ as i
  if rand() * 100 >= gaps.value
    push(notes, {s: i, n: degree("E4", "PENTA MINOR", d), l: randint(1, 3), v: randint(60, 110)})
  end
end
note.add notes=notes
setup(3, 0, "GROUND", 60, [0, 0, 50])
preset.load for="patch" name="GLASS PAD" t=3
phrase.put t=3 bar=1 bars=4 text="[e2,b2,g3]@16 | [e2,b2,a3]@16 | [d2,a2,g3]@16 | [e2,b2,d4]@16"
```

`seed` starts the dice somewhere else. Change **Which dice** and you get another walk with the same manners.

## A row of cells

A line of cells is on or off. Each new line is made from the one above: a cell looks at itself and its two neighbours, and a rule says what comes next. The rules are numbered 0 to 255, and rule 30 has never been seen to repeat.

```spl
def grow(rule, width, rows)
  let row = []
  for i in range(width)
    push(row, i == floor(width / 2) ? 1 : 0)
  end
  let out = []
  repeat rows
    push(out, row)
    let next = []
    for i in range(width)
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

Turn it on its side and each line is a moment. Where a cell is on, a key sounds.

```spl
let rule = choice("rule", "Rule", ["30", "54", "60", "90", "110", "150"], 3)
let grain = choice("grain", "Sound", ["KALIMBA", "FM6 VIBRAPHONE", "TABLE BELLS", "KS PLUCK"], 0)
```

```spl
song.init
song.name value="CELLS"
song.bpm value=116
preset.load for="fx" slot=2 name="BIG HALL"
setup(2, 0, "CELLS", 54, [20, 0, 40])
preset.load for="patch" name=["KALIMBA", "FM6 VIBRAPHONE", "TABLE BELLS", "KS PLUCK"][grain.value] t=2
pattern.len value=64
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

## Phasing

Two players repeat the same twelve notes. One of them slips a step ahead now and then. No note is ever changed, yet new tunes keep falling out of the gap between them.

```spl
song.init
song.name value="SLIPPING"
song.bpm value=132
let figure = [64, 66, 71, 73, 74, 66, 64, 73, 71, 66, 74, 73]
let one = []
let two = []
for bar in range(16)
  for n in figure as i
    push(one, {s: bar * 12 + i, n: n, l: 1, v: i == 0 ? 100 : 80})
    push(two, {s: bar * 12 + i, n: figure[(i + floor(bar / 2)) % 12], l: 1, v: 80})
  end
end
for x in [[2, one, -60], [3, two, 60]]
  setup(x[0], 0, x[0] == 2 ? "STEADY" : "SLIPPING", 66, [0, 0, 20])
  preset.load for="patch" name="WOOD BAR" t=x[0]
  track.pan t=x[0] value=x[2]
  pattern.len value=192
  note.add notes=x[1]
end
preset.load for="fx" slot=2 name="SMALL HALL"
section.bars k=0 bars=12
```

## Mangles: dice inside the pattern

Everything above worked its notes out once. A mangle works them out as the pattern plays, so the written part stays simple. Here four held notes go through two of them.

```spl
song.init
song.name value="FOUR NOTES, MANGLED"
song.bpm value=120
song.key value=0
song.scale value="DORIAN"
setup(2, 0, "ARP", 64, [30, 0, 35])
preset.load for="patch" name="SYNTH PLUCK" t=2
preset.load for="fx" slot=0 name="PING-PONG 1/8"
preset.load for="fx" slot=2 name="BIG HALL"
phrase.put t=2 bar=1 bars=1 text="[c3,eb3,g3,d4]@16"
mangle.add type="ARP"
mangle.param i=0 k="oct" value=2
mangle.param i=0 k="rate" value=1
mangle.add type="HUMANIZE"
```
