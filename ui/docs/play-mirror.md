# Follow along: One picture

<!-- tutorial -->

Draw a mark on the left. Show its reflection a few beats later.

## What you make

Make a two-bar drawing. Ring a bell as each mark appears.

## Before you start

- Press the button under each cell in order. A cell that makes a sound has **Hear**, and the others have **Run**.
- Look for the picture under the cell that makes it.
- Count time in sixteenth notes.

## Draw one mark

`stroke` draws seven circles in a row, each smaller than the one before.

```spl
use "neon"
def stroke(x, flip, ink)
  for i in 0..7
    disc(x + flip * i * 9, 130 - i * 10, 22 - i * 2, 22 - i * 2, ink)
    outline()
  end
end
```

This cell draws the mark in a scene.

```spl
song.init
song.name value="ONE MARK"
song.bpm value=100
motion.new slot=0 bars=2 palette=[[1, 15, 14, 11], [2, 2, 3, 6], [3, 14, 4, 3]]
motion.bg value=1
stroke(50, 1, 2)
motion.at value=0
video.track action="add" name="Drawing"
video.clip action="add" track=1 source="drawing:0" length=8
```

The mark is on the left, and the right side is empty.

## Draw the reflection later

The drawing grid is 320 units wide. Reflect `x` at `320 - x`, whatever the size of the video.

```spl
use "widgets"
let wait = slider("wait", "Beats to wait", 1, 7, 4)
```

The seven circles of the reflection start at 500, which is outside the picture. At the chosen beat they move to their places. A bell plays with each mark.

```spl
use "songs"
song.init
song.name value="ONE PICTURE"
song.bpm value=100
buses(["Dotted-eighth echo", "Ensemble chorus", "Long hall"])
setup(2, 0, "MARK", 66, [0, 0, 45])
preset.load for="patch" name="Glass bell, 6-op" track=2
pattern.length value=32
note.add notes=line([[0, 67, 8]], 96) + line([[wait.value * 4, 74, 8]], 80)

motion.new slot=0 bars=2 palette=[[1, 15, 14, 11], [2, 2, 3, 6], [3, 14, 4, 3]]
motion.bg value=1
stroke(50, 1, 2)
for i in 0..7
  disc(500, 130 - i * 10, 22 - i * 2, 22 - i * 2, 3)
  outline()
  pose(0, 500, 130 - i * 10, 100, 0)
  pose(wait.value * 4 - 1, 500, 130 - i * 10, 100, 0)
  pose(wait.value * 4, 270 - i * 9, 130 - i * 10, 100, 0)
  pose(32, 270 - i * 9, 130 - i * 10, 100, 0)
end
motion.at value=0
video.track action="add" name="Drawing"
video.clip action="add" track=1 source="drawing:0" length=8
```

Listen for the second bell, which is higher and comes with the reflection. Set the wait to 1, and the second bell follows the first closely. Set it to 7, and the two marks are heard as separate events.

## Reflect a finished picture

Try [Kaleidoscope](spl-pictures.md#change-one-clip) to reflect a whole clip.

## Where to go next

- [Pictures](pictures.md): scenes, shapes and pixel pictures.
- [Picture programs](spl-pictures.md#change-one-clip): every change that a clip can have.
