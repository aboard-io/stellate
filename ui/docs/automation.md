# Automation

<!-- Arranging and mixing 4 -->

Automation is a setting that moves by itself as the song plays. There are two kinds here: a lane, which belongs to a pattern and goes round with it, and a point lane, which runs the length of the song.

## Something to move

```spl
use "songs"
use "widgets"
song.init
song.name value="MOVING"
song.bpm value=122
song.key value=5
song.scale value="MINOR"
drums(0, "DRUMS", "CLUB", 74, [0, 0, 6])
beat("BEAT", {K: "x...x...x...x...", C: "....x.......x...", H: "..x...x...x...x."}, 104, 70, 118, 0)
setup(1, 1, "RIFF", 72, [15, 0, 10])
preset.load for="patch" name="ACID SQUELCH" t=1
phrase.put t=1 bar=1 bars=1 text="f1@1 f1@1 f2@1 ~@1 f1@1 ab1@1 ~@1 f1@1 c2@1 f1@1 ~@1 eb2@1 f1@1 ~@1 ab1@1 c2@1"
```

## A lane

A lane has a value for each step, from 0 to 127. It says what it moves by name. `lane` in the `songs` library makes one from a list, so a lane can be a sum.

```spl
let low = slider("low", "Lowest", 0, 127, 20)
let high = slider("high", "Highest", 0, 127, 105)
let bumps = slider("bumps", "Bumps in the pattern", 1, 8, 2)
let moved = []
for i in range(16)
  push(moved, round(low.value + (high.value - low.value) * (0.5 - 0.5 * cos(i / 16 * 6.2832 * bumps.value))))
end
moved
```

```spl
track.select t=1
lane("CUTOFF", moved)
say song.tracks[1].patterns[0].lanes[0]
```

## Between the steps

A lane can jump from one value to the next, or glide. `lane.shape` sets which.

```spl
let how = choice("how", "Between steps", ["STEP", "LINEAR", "S-CURVE", "EXPO", "LOG"], 1)
let few = steps("few", "Which steps say something", [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1])
```

```spl
track.select t=1
lane.remove j=0
let vals = []
for x in few.value as i
  push(vals, x == 1 or x == true ? [110, 30, 90, 15][len(filter(vals, spoken)) % 4] : -1)
end
lane("CUTOFF", vals)
lane.shape j=0 value=how.value
say vals
def spoken(v)
  return v >= 0
end
```

-1 is a step that says nothing. At STEP the sound's own setting is heard there. The other shapes hold the value before it, then glide to the next.

## Two lanes of two lengths

Lanes need not be as long as the pattern. This riff is 16 steps, its filter goes round in 12 and its delay send in 20. They all start together again after fifteen bars.

```spl
track.select t=1
while len(song.tracks[1].patterns[0].lanes) > 0
  lane.remove j=0
end
let a = []
for i in range(12)
  push(a, 25 + i * 8)
end
let b = []
for i in range(20)
  push(b, i % 5 == 4 ? 110 : 0)
end
lane("CUTOFF", a)
lane.length j=0 value=12
lane.add dst="SEND A"
lane.length j=1 value=20
for v in b as i
  lane.set j=1 s=i v=v
end
for x in song.tracks[1].patterns[0].lanes
  say x.dst + ": " + len(x.vals) + " steps"
end
```

## Once through, and stay

A lane can play once and hold its last value. That is a fade. `fade` in the `songs` library makes one, and `ramp` gives evenly spaced values.

Here the pad comes up over four bars and then stays.

```spl
setup(3, 0, "PAD", 58, [0, 30, 40])
preset.load for="patch" name="HALO PAD" t=3
phrase.put t=3 bar=1 bars=4 text="[f3,c4,ab4]@16 | [f3,db4,ab4]@16 | [ab3,eb4,c5]@16 | [g3,eb4,bb4]@16"
fade("LEVEL", ramp(64, 0, 110))
fade("CUTOFF", ramp(64, 20, 100))
```

## The length of the song

A point lane has points at bars, with a value from 0 to 1 and a curve to the next point. The timeline plays these, so you do not hear them on this page. Run the box, press OPEN IN THE TIMELINE, and look at track 2 in its automation view.

```spl
part(0, "START", 8, [0, 0, -1, -1, -1, -1, -1, -1])
part(1, "MIDDLE", 8, [0, 0, -1, 0, -1, -1, -1, -1])
part(2, "END", 8, [0, 0, -1, 0, -1, -1, -1, -1])
auto.add track=1 param="cutoff" label="FILTER"
let id_ = song.automation[0].id
auto.preset id=id_ kind="SWELL"
auto.point id=id_ bar=16 val=0.15 curve="step"
auto.point id=id_ bar=20 val=1 curve="exp"
for p in song.automation[0].points
  say "bar " + (p.bar + 1) + ": " + round(p.val * 100) + "%, then " + p.curve
end
```

The shapes that come ready are RISE, FALL, SWELL, DROP and WAVE. The curves are linear, exp, log, smooth and step.

On the timeline, the third button under [a track's name](#/?rows=2.lanes) shows its lanes. Click to add a point, and drag to move one.

## Which to use

Use a pattern's lane for something that is part of the riff. Use a point lane for something that is part of the song. Use an [LFO](modulation.md) for something that is part of the sound, and should be there whatever the notes are.

## Try this

In [A lane](#a-lane), change `"CUTOFF"` to `"PAN"`, then to `"TABLE X"`, `"DRIVE"` or `"BEND"`. Then write your own sum: `rand() * 127` is a fine place to begin.

- [Modulation](modulation.md) moves a sound from inside.
- [Mixing](mixing.md) has the settings worth moving.
