# Two tunes at once

<!-- Writing 5 -->

Counterpoint is writing a second tune that goes with the first and is still a tune by itself. It has rules, and rules can be checked by a machine.

## A tune to answer

A cantus firmus is a plain tune in long notes. This one is in D dorian: only white keys, starting and ending on D.

```spl
use "songs"
use "theory"
let cantus = [62, 65, 64, 62, 67, 65, 69, 67, 65, 64, 62]
def held(line_, from, level)
  let out = []
  for n in line_ as i
    push(out, {s: from + i * 8, n: n, l: 8, v: level})
  end
  return out
end
held(cantus, 0, 90)
```

## Rules as a function

The intervals that count as sweet are the unison, thirds, fifth, sixths and octave. Two fifths or two octaves in a row are forbidden, because the voices melt into one. This function reads two lines and says what it objects to.

```spl
def judge(low, high)
  let wrong = []
  let sweet = [0, 3, 4, 7, 8, 9]
  for n in low as i
    let gap = (high[i] - n) % 12
    if index(sweet, gap) < 0
      push(wrong, "note " + (i + 1) + ": " + gap + " semitones is not sweet")
    end
    if i > 0
      let was = (high[i - 1] - low[i - 1]) % 12
      if gap == was and (gap == 7 or gap == 0) and high[i] != high[i - 1]
        push(wrong, "note " + (i + 1) + ": two " + (gap == 7 ? "fifths" : "octaves") + " in a row")
      end
    end
  end
  return wrong
end
```

A first try, moving in step with the tune the whole way:

```spl
let lazy = []
for n in cantus
  push(lazy, n + 7)
end
judge(cantus, lazy)
```

It objects to nearly every note.

## Let it search

Now try every scale note a third to a tenth above, note by note. Keep the ones that pass, and prefer small steps and voices that move in opposite directions. The search is greedy: it never goes back.

```spl
def answer(low)
  let out = []
  for n in low as i
    let best = -1
    let least = 999
    for up in [3, 4, 7, 8, 9, 12, 15, 16]
      let k = n + up
      if in_scale(k, 62, "DORIAN")
        let cost = 0
        if i == 0 or i == len(low) - 1
          cost = up == 12 ? 0 : 60
        end
        if i > 0
          let mine = k - out[i - 1]
          let theirs = n - low[i - 1]
          cost = cost + abs(mine) * 2 + (mine == 0 ? 6 : 0)
          if mine * theirs > 0
            cost = cost + 5
          end
          if len(judge([low[i - 1], n], [out[i - 1], k])) > 0
            cost = cost + 200
          end
        end
        if cost < least
          least = cost
          best = k
        end
      end
    end
    push(out, best)
  end
  return out
end
let over = answer(cantus)
say over
say len(judge(cantus, over)) == 0 ? "Nothing to object to." : judge(cantus, over)
```

```spl
song.init
song.name value="FIRST SPECIES"
song.bpm value=112
song.key value=2
song.scale value="DORIAN"
preset.load for="fx" slot=2 name="SMALL HALL"
setup(2, 0, "ANSWER", 74, [0, 0, 30])
preset.load for="patch" name="JET FLUTE" t=2
pattern.len value=96
note.add notes=held(over, 0, 88)
setup(3, 0, "CANTUS", 74, [0, 0, 30])
preset.load for="patch" name="REED PIPE" t=3
pattern.len value=96
note.add notes=held(cantus, 0, 88)
section.bars k=0 bars=6
```

Change a note of the cantus in box 1 and run this one. The answer is worked out again.

## A round

A round is one tune that fits itself. Each voice waits, then starts the same thing. The wait is the whole trick, so it has a control.

```spl
use "widgets"
let wait = slider("wait", "Steps to wait", 4, 32, 16)
```

```spl
song.init
song.name value="ROUND"
song.bpm value=96
song.key value=7
let tune_ = [[0, 67, 4], [4, 69, 2], [6, 71, 2], [8, 74, 8], [16, 71, 4], [20, 72, 2], [22, 74, 2], [24, 79, 8], [32, 74, 4], [36, 76, 4], [40, 74, 2], [42, 71, 2], [44, 67, 4], [48, 74, 6], [54, 72, 2], [56, 71, 4], [60, 67, 4]]
let parts = [[2, "KS PLUCK", -40], [3, "FM PLUCK", 0], [7, "KALIMBA", 40]]
preset.load for="fx" slot=2 name="BRIGHT PLATE"
for p in parts as v
  setup(p[0], 0, "VOICE " + (v + 1), 66, [0, 0, 25])
  preset.load for="patch" name=p[1] t=p[0]
  track.pan t=p[0] value=p[2]
  pattern.len value=64
  let mine = []
  for x in tune_
    push(mine, {s: (x[0] + v * wait.value) % 64, n: x[1] - (v == 2 ? 12 : 0), l: min(x[2], 64 - (x[0] + v * wait.value) % 64), v: 90})
  end
  note.add notes=mine
end
```

At 16 steps it was written to work. At 8 it nearly does. At 6 it is a crowd.

## A fugue from a subject

`phrase.fugue` takes one bar or two of tune and writes the rest: the answer a fifth up, a countersubject, an episode, voices that crowd in on each other, and an ending.

```spl
song.init
song.name value="FUGUE"
song.bpm value=80
song.key value=9
song.scale value="MINOR"
preset.load for="fx" slot=2 name="SMALL HALL"
let order = []
for v in [[2, "HARPSICHORD"], [5, "HARPSICHORD"], [1, "HARPSICHORD"], [3, "HARPSICHORD"]] as i
  preset.load for="patch" name=v[1] t=v[0]
  track.rename t=v[0] value="VOICE " + (i + 1)
  track.send t=v[0] k=2 value=20
  push(order, v[0])
end
phrase.put t=2 bar=1 bars=2 text="a4@2 b4@2 c5@2 a4@2 e5@4 d5@2 c5@2 | b4@2 e4@2 g#4@2 b4@2 a4@8"
phrase.fugue tracks=order bar=1 bars=2 develop=true
section.select k=0
say len(song.sections) + " sections from two bars"
```

Only the first two bars were given. Rewrite them and you have another fugue. The course in the Library, [Counterpoint](#/open/course/counterpoint), teaches the same rules by ear.
