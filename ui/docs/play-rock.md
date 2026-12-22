# Follow along: Rock

<!-- Follow along 5 -->

The companion to the [ROCK tutorial](#/open/tutorial/rock). A backbeat, a power chord, and a guitar that waits its turn.

## The backbeat

The snare is on two and four. The last two kicks come closer together and push into the next bar.

```spl
use "songs"
song.init
song.name value="ROCK"
song.bpm value=132
track.select t=0
preset.load for="kit" name="POWER" t=0
note.add notes=kit(0, {K: "x.......x.x.....", S: "....x.......x...", H: "x.x.x.x.x.x.x.x."})
```

Count one, TWO, three, FOUR with the snare.

## A power chord

Two notes a perfect fifth apart, which is seven semitones. It is neither major nor minor, so it survives distortion.

```spl
use "widgets"
let gap = slider("gap", "Semitones apart", 3, 12, 7)
```

```spl
track.select t=2
preset.load for="patch" name="CUBE DRIVE GTR" t=2
track.level t=2 value=52
let riff = [[0, 40, 6], [6, 43, 2], [8, 45, 6], [14, 43, 2]]
note.add notes=line(riff, 100)
for x in riff
  note.add notes=[{s: x[0], n: x[1] + gap.value, l: x[2], v: 100}]
end
```

Move the slider off 7 and listen to the mud.

## Eighths underneath

```spl
track.select t=1
preset.load for="patch" name="FAT BASS" t=1
let pulse_ = []
for s in range(0, 16, 2)
  push(pulse_, {s: s, n: s < 6 ? 28 : s < 8 ? 31 : s < 14 ? 33 : 31, l: 2, v: s % 4 == 0 ? 104 : 88})
end
note.add notes=pulse_
```

## Make it wait

Drums and bass alone for eight bars, then the guitar. The lift comes from having done without it.

```spl
part(0, "WITHOUT", 8, [0, 0, -1, -1, -1, -1, -1, -1])
part(1, "WITH", 8, [0, 0, 0, -1, -1, -1, -1, -1])
section.select k=0
```

Try resting the drums instead of the guitar. Which entrance makes the bigger change?
