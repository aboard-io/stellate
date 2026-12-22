# Pictures that hear the music

<!-- Pictures 1 -->

The machine has a video chip. It draws 320 by 200 pixels in 256 colours, thirty times a second, and it runs from the same clock as the sound. A box that makes a picture shows it here. If the song has notes too, RUN plays both.

## A thing that moves on the beat

`motion.new` makes a scene a number of bars long, with its own colours. Then you add shapes and say where they are at which sixteenth. Everything between is worked out.

```spl
use "songs"
use "neon"
song.init
song.name value="FOUR LAMPS"
song.bpm value=112
drums(0, "KIT", "CLUB", 76, [0, 0, 14])
beat("FLOOR", {K: "x...x...x...x...", C: "....x.......x...", H: "..x...x...x...x."}, 104, 70, 118, 0)

motion.new bars=1 palette=[
  [1, 1, 1, 3],
  [2, 15, 4, 5],
  [3, 15, 11, 3],
  [4, 4, 13, 9],
  [5, 5, 8, 15]
]
motion.bg value=1
for i in range(4)
  disc(56 + i * 70, 100, 44, 44, 2 + i)
  outline()
  pose(0, 56 + i * 70, 100, i == 0 ? 160 : 60, 0)
  if i > 0
    pose(i * 4 - 1, 56 + i * 70, 100, 60, 0)
    pose(i * 4, 56 + i * 70, 100, 160, 0)
  end
  pose(min(16, i * 4 + 4), 56 + i * 70, 100, 60, 0)
end
motion.at value=0
motion.air ch=0
```

Each number in a colour is red, green or blue from 0 to 15.

## The notes themselves

A script knows its own notes, so the picture can be made of them. Here a tune is written once, played, and drawn as a comet that is where the note is.

```spl
let tune = [
  [0, 62, 3], [4, 69, 3], [8, 67, 2], [10, 65, 2], [12, 64, 4],
  [16, 65, 3], [20, 60, 3], [24, 62, 6],
  [32, 69, 3], [36, 74, 3], [40, 72, 2], [42, 69, 2], [44, 67, 4],
  [48, 65, 3], [52, 64, 3], [56, 62, 8]
]
```

```spl
song.init
song.name value="COMET"
song.bpm value=96
song.key value=2
preset.load for="fx" slot=0 name="PING-PONG 1/8"
preset.load for="fx" slot=2 name="LONG HALL"
setup(2, 0, "BELL", 66, [30, 0, 40])
preset.load for="patch" name="FM6 GLASS BELL" t=2
pattern.len value=64
note.add notes=line(tune, 92)
setup(3, 0, "PAD", 62, [0, 20, 50])
preset.load for="patch" name="HALO PAD" t=3
phrase.put t=3 bar=1 bars=4 text="[d3,a3,f4]@16 | [bb2,f3,d4]@16 | [f2,c4,a4]@16 | [g2,d3,b3]@8 [a2,e3,c#4]@8"

motion.new bars=4 palette=[
  [1, 0, 0, 2],
  [2, 15, 15, 12],
  [3, 15, 11, 4],
  [4, 14, 5, 5],
  [5, 9, 2, 9],
  [6, 5, 1, 9],
  [7, 2, 1, 6]
]
motion.bg value=1
for tail in range(6)
  let j = 5 - tail
  disc(20, 100, 26 - j * 3, 26 - j * 3, 2 + j)
  outline()
  for x in tune
    let t = min(64, x[0] + j)
    pose(t, 20 + round(x[0] * 4.6), 190 - (x[1] - 58) * 10, 100, 0)
  end
end
motion.at value=0
motion.air ch=0
```

## A picture from arithmetic

A pixel program is run for every pixel of every frame. X is where the pixel is across and Y is where it is down. XOR those two numbers together, add the time, and look what falls out.

```spl
use "widgets"
let paints = choice("paints", "Colours", ["RAINBOW", "FIRE", "ICE"], 0)
let zoom = slider("zoom", "Zoom", 0, 3, 1)
```

```spl
song.init
song.name value="MUNCHING SQUARES"
song.bpm value=126
drums(0, "KIT", "CHIP VOICE KIT", 70, [0, 0, 0])
beat("CHIP", {K: "x..x..x.x..x..x.", S: "....x.......x..x", H: "x.x.x.x.x.x.x.x."}, 104, 60, 118, 0)
setup(5, 1, "CHIP", 44, [25, 0, 0])
preset.load for="patch" name="CHIP DUTY SWEEP" t=5
phrase.put t=5 bar=1 bars=1 text="a3@1 e4@1 a4@1 c5@1 e5@1 c5@1 a4@1 e4@1 g3@1 d4@1 g4@1 b4@1 d5@1 b4@1 g4@1 d4@1"
design.pixel name="MUNCHING" palette=["RAINBOW", "FIRE", "ICE"][paints.value] nodes=[
  ["x", "X", 30, 20],
  ["y", "Y", 30, 80],
  ["xz", "SHIFT", 90, 20, {"a": "x", "n": zoom.value}],
  ["yz", "SHIFT", 90, 80, {"a": "y", "n": zoom.value}],
  ["xo", "XOR", 150, 50, {"a": "xz", "b": "yz"}],
  ["t", "TIME", 30, 150],
  ["t2", "MULT", 90, 150, {"a": "t", "b": 3}],
  ["ad", "ADD", 270, 90, {"a": "xo", "b": "t2"}],
  ["out", "OUT", 390, 90, {"v": "ad"}]
]
vid.sel ch=0
design.use
```

People found this one on a machine with a round screen in the early 1960s. It is still the best picture you can get from one line of arithmetic.

## Rings, wherever the finger is

```spl
let centre = xypad("centre", "Across", "Up", 50, 50)
let tight = knob("tight", "Rings", 1, 12, 5)
```

```spl
design.pixel name="RIPPLE" palette="FIRE" nodes=[
  ["x", "X", 30, 20],
  ["y", "Y", 30, 80],
  ["dx", "SUB", 120, 20, {"a": "x", "b": round(centre.x * 3.2)}],
  ["dy", "SUB", 120, 80, {"a": "y", "b": 200 - centre.y * 2}],
  ["d", "DIST", 210, 50, {"dx": "dx", "dy": "dy"}],
  ["m", "MULT", 300, 50, {"a": "d", "b": tight.value}],
  ["t", "TIME", 210, 140],
  ["fast", "MULT", 300, 140, {"a": "t", "b": 6}],
  ["go", "SUB", 390, 90, {"a": "m", "b": "fast"}],
  ["s", "SIN", 480, 90, {"phase": "go"}],
  ["up", "ADD", 570, 90, {"a": "s", "b": 128}],
  ["out", "OUT", 660, 90, {"v": "up"}]
]
vid.sel ch=0
design.use
```

More of these are in the Library under VIDEO SCENES, every one a script: [the pendulum](#/source/pictures/pendulum), [plasma](#/source/pictures/plasma), [a tunnel](#/source/pictures/80-tunnel).
