# Write an effect and hear it

<!-- Sounds 7 -->

An effect is a small program the engine runs for every sample, 48,000 times a second or so. You can write one in SPL and hear it a moment later. This page writes three.

## Something to put it on

```spl
use "songs"
song.init
song.name value="EFFECTS BENCH"
song.bpm value=104
song.key value=2
song.scale value="MINOR"
setup(2, 0, "KEYS", 66, [0, 0, 12])
preset.load for="patch" name="FM EP" t=2
preset.load for="fx" slot=2 name="SMALL HALL"
phrase.put t=2 bar=1 bars=2 text="[d3,f3,a3]@3 ~@3 [d3,f3,a3]@2 ~@4 c4@2 a3@2 | [bb2,d3,f3]@3 ~@3 [bb2,d3,f3]@2 ~@4 [c3,e3,g3]@4"
```

## An echo

The block starts `effect` and ends `end`. `left` and `right` are the sound: what they hold at the start came in, and what they hold at the end goes out. A knob reads from 0 to 1.

`line` is a length of tape, here one second of it. `tap` reads some way back along it and `write` puts a sample on. Writing back some of what you read is what makes an echo repeat.

```spl
effect "PORCH ECHO"
  about "Two heads on one tape, the right a little later than the left."
  knob TIME = 45
  knob REPEATS = 55
  knob ECHO = 60
  control TIME "Time" linear 60 600 "ms" "How long until the first repeat."
  control REPEATS "Repeats" linear 0 90 "%" "How much of each repeat goes round again."
  control ECHO "Echo" linear 0 100 "%" "How loud the repeats are."
  line tape = 1.0

  let distance = glide((0.06 + TIME * 0.54) * sr, 0.0005)
  let near = tap(tape, distance)
  let far = tap(tape, distance * 1.5)
  write(tape, (left + right) * 0.5 + near * REPEATS * 0.9)

  left = left + near * ECHO
  right = right + far * ECHO
end
```

The picture shows what feeds what. The dashed line is the one that goes backwards: that is the repeat.

The script made the program. This box puts it on the track.

```spl
track.select t=2
design.use
```

## Hands on it

`turn` moves an effect's control by its name, from 0 to 100.

```spl
use "widgets"
use "effects"
let time = knob("time", "Time", 0, 100, 45)
let again = knob("again", "Repeats", 0, 100, 55)
let loud = knob("loud", "Echo", 0, 100, 60)
```

```spl
track.select t=2
turn("TIME", time.value)
turn("REPEATS", again.value)
turn("ECHO", loud.value)
```

Drag TIME while it plays. The pitch bends, as it does when you lean on a real tape, because `glide` moves the head instead of jumping it.

## A wavefolder

A distortion that turns back on itself. When the wave reaches the limit it reverses, so louder means more corners and more overtones.

```spl
effect "PAPER FOLD"
  about "Fold the wave back each time it meets the edge."
  knob DRIVE = 35
  knob MIX = 80
  control DRIVE "Drive" linear 1 10 "x" "Push the wave past its limits."
  control MIX "Mix" linear 0 100 "%" "Blend the folded wave with the original."
  let gain = 1 + 9 * DRIVE
  left = left + MIX * (fold(left * gain) - left)
  right = right + MIX * (fold(right * gain) - right)
  def fold(x)
    let t = (x + 1) % 4
    if t > 2
      t = 4 - t
    end
    return t - 1
  end
end
```

Give it a bass line to chew. An effect and the song that uses it can sit in one box, so this is a whole piece you could send to somebody.

```spl
song.init
song.name value="FOLDED BASS"
song.bpm value=118
effect "PAPER FOLD"
  knob DRIVE = 35
  let gain = 1 + 9 * DRIVE
  left = fold(left * gain)
  right = fold(right * gain)
  def fold(x)
    let t = (x + 1) % 4
    if t > 2
      t = 4 - t
    end
    return (t - 1) * 0.6
  end
end
setup(1, 1, "BASS", 60, [0, 0, 6])
preset.load for="patch" name="SUB BASS" t=1
design.use
phrase.put t=1 bar=1 bars=1 text="d2@3 d2@1 ~@2 d2@2 f2@2 ~@2 c2@2 d2@2"
drums(0, "KIT", "ELECTRO", 70, [0, 0, 8])
beat("BROKEN", {K: "x.....x...x.....", S: "....x.......x..x", H: "x.x.x.xxx.x.x.x."}, 100, 64, 118, 0)
```

## The ones that ship

Every effect in the machine's list is a script like these. Read [the tape](#/source/effects/tape), [the ring modulator](#/source/effects/ring-mod) or [three combs](#/source/effects/three-combs) in the Library, and change them.
