# Pictures

<!-- guide -->

A picture is a drawing made by a script and shown in time with the song. This chapter covers the pictures of the Library, shapes that move, pictures from a formula, and the pictures on effects.

## Purpose

Use shapes to show an event at an exact step: a lamp for each beat, or a dot for each note. Use a formula for a pattern that fills the screen. The picture on an effect has another use: it shows what the effect does, and you turn its knobs by dragging in it.

All sizes are in pixels. The screen is 320 across and 200 down.

## The pictures in the Library

[VIDEO SCENES](#/library/pictures) lists the pictures that STELLATE has. Each is a script.

Table: Parts of a picture in the Library

| Part | Function |
| --- | --- |
| Large picture | Shows the picture as it moves. |
| **EDIT SPL** | Opens the script in **SOURCE**. |
| **As it plays** | Shows three moments of the picture. |
| Sliders | Names the settings that the script has. |

To look at a picture and copy its script:

1. Click **LIBRARY** in the top bar.
2. Click **Pictures** in the list at the left.
3. Click a group under it, such as **Patterns**.
4. Click **Munching Squares** in the list of pictures.
   The picture moves at the right.
5. Click **EDIT SPL**.
   The script opens in **SOURCE**.
6. Click **COPY**.
   The script can now be pasted into a cell of [a document](documents.md), which draws the picture under it.

## Drawing shapes that move

A scene has a length in bars. A shape in the scene has keys, and each key says where the shape is at one step. STELLATE works out the places between two keys.

To draw a scene:

1. Make the scene with `motion.new`, its length and its colours.
2. Add a shape with a function of [the neon library](ref/lib-neon.md), such as `disc`.
3. Write a `pose` for each step at which the shape changes.
4. Show the scene on a layer with `motion.air`.
5. Run the cell.
   The picture appears under the cell, and the song plays with it.

This cell draws four lamps, and each beat makes one of them larger. Colours are numbers for red, green and blue from 0 to 15.

```spl
use "songs"
use "neon"
song.init
song.name value="FOUR LAMPS"
song.bpm value=112
drums(0, "KIT", "Club kit", 76, [0, 0, 14])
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

Compare the lamps with the four kicks.

### Drawing the notes of a song

A script that writes notes can also draw them. This cell holds a melody. Each item is a step, a pitch and a length.

```spl
let tune = [
  [0, 62, 3], [4, 69, 3], [8, 67, 2], [10, 65, 2], [12, 64, 4],
  [16, 65, 3], [20, 60, 3], [24, 62, 6],
  [32, 69, 3], [36, 74, 3], [40, 72, 2], [42, 69, 2], [44, 67, 4],
  [48, 65, 3], [52, 64, 3], [56, 62, 8]
]
```

The next cell plays the melody and draws it. A row of discs goes to the place of each note when the note starts: to the right for time, and up for pitch.

```spl
song.init
song.name value="COMET"
song.bpm value=96
song.key value=2
preset.load for="fx" slot=0 name="Eighth ping-pong"
preset.load for="fx" slot=2 name="Long hall"
setup(2, 0, "BELL", 66, [30, 0, 40])
preset.load for="patch" name="Glass bell, 6-op" t=2
pattern.len value=64
note.add notes=line(tune, 92)
setup(3, 0, "PAD", 62, [0, 20, 50])
preset.load for="patch" name="Halo pad, sampled" t=3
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

Watch the first disc and listen for the pitch. The other discs follow it one step later each.

## Drawing with a formula

A pixel program runs for every pixel of every frame. It starts from the place of the pixel, calculates a number, and uses the number as a colour.

To make a pixel picture:

1. Write the nodes of the program in `design.pixel`.
2. Select a layer with `vid.sel ch=0`.
3. Write `design.use` to put the picture on the layer.
4. Run the cell.
   The picture appears under the cell.

This picture combines the bits of the two places with `XOR` and adds the time. The first cell makes two controls.

```spl
use "widgets"
let paints = choice("paints", "Colours", ["RAINBOW", "FIRE", "ICE"], 0)
let zoom = slider("zoom", "Zoom", 0, 3, 1)
```

```spl
song.init
song.name value="MUNCHING SQUARES"
song.bpm value=126
drums(0, "KIT", "Chip kit", 70, [0, 0, 0])
beat("CHIP", {K: "x..x..x.x..x..x.", S: "....x.......x..x", H: "x.x.x.x.x.x.x.x."}, 104, 60, 118, 0)
setup(5, 1, "CHIP", 44, [25, 0, 0])
preset.load for="patch" name="Chip duty sweep" t=5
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

Move "Zoom" to make the squares smaller or larger. Then change `"XOR"` to `"OR"` or `"AND"` in the script and run the cell again.

This picture draws rings around a point. `DIST` returns the distance to the point, and `SIN` turns the distance into waves.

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

Drag the point in the pad. The rings follow it. [Picture programs](spl-pictures.md) explains every node.

## The picture on an effect

The card of each effect shows a picture of what the effect does. STELLATE makes it by running the effect on a test sound, so it is correct for an effect that you wrote. The cards are in the Sound & Mix view of a track, in the effects row, in the buses and on the drum pads.

![The compressor of a track: 1 the picture, 2 the square, 3 the two settings that the square turns](img/pictures-effect.png)

To set an effect in its picture:

1. Open [Sound & Mix](#/track/2?rows=2.sound) of a track that has an insert.
2. Drag the square in the picture of the insert.
   Two settings change: one across, and one up and down. Their sliders move with the square, and the picture is drawn again.
3. Click **PLAY**.
   Some pictures show the sound as it goes through the effect.
4. Double-click the picture to put both settings back to their start.
5. Click the undo arrow in the top bar to take back a whole drag.

The arrow keys move the square by a twentieth of the range. With Shift, they move it by one step.

Table: Kinds of picture

| What it shows | Effects |
| --- | --- |
| Each repeat of one click, on the beats | Echoes |
| How long the sound takes to fade, with a thin line for the high notes | Reverbs |
| How much of each frequency gets through | **FILTER**, **WAH**, **FLANGER**, **PHASER**, **LO-FI** and other filters |
| The level that goes out for each level that comes in, and the changed wave | **DRIVE**, **FUZZ**, **CRUSHER**, **TAPE**, **AMP** |
| The level that goes out for each level that comes in, and one bar of hits | **COMPRESSOR**, **LIMITER**, **NOISE GATE**, **MULTIBAND**, **DE-ESSER** |
| One turn of a change that repeats | **TREMOLO**, **AUTOPAN**, **ROTARY**, **TRANCE GATE** |
| The movement of the pitch | **VHS**, **VINYL** |
| The new pitches beside the old one | **HARMONIZER**, **FREQ SHIFT**, **RING MOD** |
| The place between the speakers, and the width | **DOUBLER**, **SPACE**, **WIDER**, **ENSEMBLE** |
| What happens to a few hits | **CHOPPER**, **TRANSIENT**, **GRANULAR**, and an effect of your own without a `picture` line |

### Giving an effect a picture

An effect written in SPL needs a `picture` line and one to three `handle` lines. The square on the card turns the knob with the role `up` and the first of the others, except `shade`. The knob of a handle needs a `control` line and cannot be a switch. Each handle has a role of its own.

Table: Kinds of the picture line

| Kind | What it shows |
| --- | --- |
| `taps` | Each repeat as a line on the beats. |
| `response` | How much of each frequency gets through. |
| `transfer` | The level that goes out for each level that comes in. |
| `cycle` | One turn of a change that repeats. |
| `field` | The place between the speakers, and the width. |

Table: Roles of a handle

| Role | What it moves |
| --- | --- |
| `across` | Left and right. Use it for a time, a frequency or a drive. |
| `up` | Up and down. Use it for a depth, a feedback or a resonance. |
| `width` | The length of a turn in `cycle`, or how wide the sound is in `field`. |
| `shade` | A bar at the side, for brightness. |

```spl
use "songs"
song.init
song.name value="SLAP"
song.bpm value=104
drums(0, "DRUMS", "Club kit", 72, [0, 0, 0])
beat("BEAT", {K: "x.....x...x.....", S: "....x.......x...", H: "x.x.x.x.x.x.x.x."}, 104, 70, 118, 0)
effect "SLAP"
  about "One echo and its repeats."
  knob TIME = 25
  knob FEEDBACK = 40
  control TIME "Delay" linear 20 500 "ms" "The time until the repeat."
  control FEEDBACK "Repeats" linear 0 90 "%" "How much of each echo goes back."
  picture taps
  handle TIME across
  handle FEEDBACK up
  line echo = 1
  let back = tap(echo, scaled(TIME) / 1000)
  write(echo, (left + right) * 0.5 + back * FEEDBACK * 0.9)
  left = left + back * 0.6
  right = right + back * 0.6
end
design.use
```

Listen for the echo behind the snare. Click **OPEN IN THE TIMELINE** under the cell, and open the Sound & Mix view of the first track to see the picture on its card. The lines `picture` and `handle` do not change the sound, and they add nothing to the cost of the effect.

Leave the picture out when no still drawing can show what the effect does. Examples are a gate that opens by chance, noise, and an effect that listens to another track.

### How a picture is measured

Table: The test sound of each kind

| Kind | Test sound | What is measured |
| --- | --- | --- |
| `taps` | One click, over four beats and a quarter | The time, the level and the brightness of each peak. |
| `response` | One click | The gain at 64 frequencies, evenly spaced to the ear. |
| `transfer` | A slow rise from −1 to 1 | The output for each input. An effect that remembers the level is tested with steady tones, 2 dB apart from −60 dB. |
| `cycle` | A steady tone | The level through one turn. |
| `field` | Noise in the middle | Left, right, the place and the width. |

The picture depends on the program, the knobs and the tempo. During a drag the measurement is shorter, and the exact picture appears when you let go.

## Notes

- A script of the Library that you change in **SOURCE** does not change the song. Copy it into a cell of a document to use it.
- A picture made by a cell is part of the song. The [video row](video.md) of the timeline is separate.

## Related topics

- [Picture programs](spl-pictures.md): the rules, the nodes and the limits.
- [Video](video.md): layers, cues, wipes and the video row.
- [The effect block](effects.md): the program behind the picture on an effect.
- [Follow along: One picture](play-mirror.md): a mark and its reflection, step by step.
