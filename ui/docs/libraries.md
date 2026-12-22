# Write a library

<!-- Scripting 2 -->

A library is a file of functions that other scripts can use. This page writes one for the patterns that bell-ringers use, tries it, and says how to give it to everybody.

## An idea worth a library

English church bells are rung in changes. Each round, every bell sounds once. From one round to the next, a bell may only change places with its neighbour, because a heavy bell cannot be hurried by more than that. The simplest pattern is the plain hunt.

Write the smallest useful function first: swap neighbours, starting from the first or the second.

```spl
# one round with neighbours swapped in pairs, from place FROM (0 or 1)
def swap(round_, from)
  let out = copy(round_)
  for i in range(from, len(out) - 1, 2)
    out[i] = round_[i + 1]
    out[i + 1] = round_[i]
  end
  return out
end
say swap([1, 2, 3, 4, 5, 6], 0)
say swap([1, 2, 3, 4, 5, 6], 1)
```

## Build on it

Swap from the first place, then from the second, and so on. The bells come home after twice as many rounds as there are bells.

```spl
# the plain hunt on N bells: a list of rounds, from 1 2 3 .. back to it
def hunt(n)
  let row = range(1, n + 1)
  let out = [row]
  repeat n * 2 as i
    row = swap(row, i % 2)
    push(out, row)
  end
  return out
end
for row in hunt(6)
  say join(map(row, str), " ")
end
```

Follow the 1 with your eye. It goes to the back, waits one round and comes home, and so does every other bell.

## From an idea to notes

A library should give lists of notes and not write in the song by itself. Then the person who uses it can still move the notes, double them or turn them round.

```spl
# rounds as notes. TONES the pitch of each bell, EACH a bell's steps, GAP the steps left between two pairs of rounds
def ring(rounds, tones, each, gap)
  let out = []
  let at = 0
  for row in rounds as r
    for b in row as i
      push(out, {s: at, n: tones[b - 1], l: each * 4, v: i == 0 ? 104 : 84})
      at = at + each
    end
    at = at + (r % 2 == 1 ? gap : 0)
  end
  return out
end
```

## Try it with controls

```spl
use "songs"
use "theory"
use "widgets"
let bells = slider("bells", "Bells", 4, 8, 6)
let mode_ = choice("mode_", "Scale", ["MAJOR", "DORIAN", "MINOR", "PENTA MAJOR"], 0)
let pace = slider("pace", "Tempo", 60, 180, 116)
```

```spl
song.init
song.name value="PLAIN HUNT"
song.bpm value=pace.value
song.key value=2
let n = bells.value
let tones = reverse(scale_run("D4", mode_.selected, n))
let peal = ring(hunt(n), tones, 1, 1)
let last_ = peal[len(peal) - 1]
let steps_ = ceil((last_.s + 1) / 16) * 16
setup(2, 0, "BELLS", 80, [0, 0, 45])
preset.load for="patch" name="TUBULAR BELLS" t=2
track.select t=2
pattern.len value=steps_
note.add notes=peal
section.bars k=0 bars=ceil(steps_ / 16)
```

## Check it

A library is used by people who did not write it, so say what must be true and test that. For the plain hunt: every round has every bell once, no bell moves more than one place, and no round comes twice until the end.

```spl
# "" when ROUNDS can be rung, or what is wrong
def fault(rounds)
  for row in rounds as r
    if str(sort(copy(row))) != str(range(1, len(row) + 1))
      return "Round " + str(r + 1) + " has not got every bell once"
    end
    if r > 0
      for b in row as i
        if abs(index(rounds[r - 1], b) - i) > 1
          return "Bell " + str(b) + " jumps in round " + str(r + 1)
        end
      end
    end
  end
  return ""
end
for n in range(4, 13)
  let wrong = fault(hunt(n))
  say str(n) + " bells: " + (wrong == "" ? "can be rung, " + str(len(hunt(n)) - 1) + " changes" : wrong)
end
say fault([[1, 2, 3, 4], [4, 1, 2, 3]])
```

The last line gives it a round that cannot be rung. A test that has never failed has not been tested itself.

## A harder pattern

With the small functions in place, a bigger one is short. In Plain Bob the hunt goes as before, but each time the first bell comes home, the first two stay where they are and the others swap. The peal goes on until everything is back in order.

```spl
def bob(n)
  let row = range(1, n + 1)
  let out = [row]
  repeat 500
    repeat n * 2 as i
      if i == n * 2 - 1
        let kept = copy(row)
        row = swap(row, 0)
        row[0] = kept[0]
        row[1] = kept[1]
      else
        row = swap(row, i % 2)
      end
      push(out, row)
    end
    if str(row) == str(out[0])
      break
    end
  end
  return out
end
let rung = bob(6)
say str(len(rung) - 1) + " changes"
say fault(rung) == "" ? "Can be rung" : fault(rung)
```

```spl
song.init
song.name value="PLAIN BOB"
song.bpm value=132
song.key value=2
let tones = reverse(scale_run("D4", "MAJOR", 6))
let peal = ring(bob(6), tones, 1, 1)
let steps_ = 256
setup(2, 0, "BELLS", 80, [0, 0, 45])
preset.load for="patch" name="TUBULAR BELLS" t=2
track.select t=2
pattern.len value=steps_
def before(x)
  return x.s < 256
end
note.add notes=filter(peal, before)
section.bars k=0 bars=16
setup(3, 0, "VOICES", 54, [0, 20, 40])
preset.load for="patch" name="WARM PAD" t=3
phrase.put t=3 bar=1 bars=4 text="[d3,a3,f#4]@16 | [b2,f#3,d4]@16 | [g2,d3,b3]@16 | [a2,e3,c#4]@16"
```

## Make it a file

1. Put the functions, and nothing else, in `ui/spl/libraries/bells.spl`. A library only says what its functions are. Any line that does something would run for everybody who uses it.
2. Begin with a comment that says what it is for and shows a use of it. Put a comment over each `def`. The Studio shows that comment when somebody types the name.
3. A name that starts with `_` is for the library itself.
4. If it needs another library, write `use` at the top.
5. Run `npm run spl:index` to list it and `npm run spl:check` to read it for mistakes.

Then `use "bells"` works in every script and on every page. [The songs library](#/source/spllib/songs) and [euclid](#/source/spllib/euclid) are good ones to read first.

To try a change to one of the music libraries without a file, open it in [the System](#/source/music/theory), change it and press APPLY LIVE. It lasts until you load the page again.

## Try this

Write `backwards(rounds)`, which rings a peal from its end. Give the result to `fault`. Can every peal be rung backwards?

- [SPL, a tour](spl.md) for the language.
- [Mangles](mangles.md) are functions of another kind: they run while the pattern plays.
- [Rhythm from numbers](rhythm.md) for more patterns with a rule.
