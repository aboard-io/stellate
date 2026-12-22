# Follow along: One picture

<!-- tutorial -->

This page makes a picture like the one of the [ONE PICTURE tutorial](#/open/tutorial/mirror) with scripts. A mark appears on the left, and its reflection appears later on the right. In the tutorial you paint the mark by hand.

## What you make

You make a scene of two bars with a mark, its reflection, and a bell for each. By the end you can work out the reflection of a place, and make a shape appear at a chosen time.

## Before you start

- Run the cells in order. The picture appears under the cell that makes it.
- Know that the picture is 320 pixels wide and that a scene counts time in sixteenth notes.

## Draw one mark

`stroke` draws seven circles in a row, each smaller than the one before.

```spl
use "neon"
def stroke(x, flip, ink)
  for i in range(7)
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
motion.new bars=2 palette=[[1, 15, 14, 11], [2, 2, 3, 6], [3, 14, 4, 3]]
motion.bg value=1
stroke(50, 1, 2)
motion.at value=0
motion.air ch=0
```

The mark is on the left, and the right side is empty.

## Draw the reflection later

A place that is `x` pixels from the left has its reflection at 320 minus `x`. This cell makes a slider for the wait.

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
preset.load for="fx" slot=2 name="Long hall"
setup(2, 0, "MARK", 66, [0, 0, 45])
preset.load for="patch" name="Glass bell, 6-op" t=2
pattern.len value=32
note.add notes=line([[0, 67, 8]], 96) + line([[wait.value * 4, 74, 8]], 80)

motion.new bars=2 palette=[[1, 15, 14, 11], [2, 2, 3, 6], [3, 14, 4, 3]]
motion.bg value=1
stroke(50, 1, 2)
for i in range(7)
  disc(500, 130 - i * 10, 22 - i * 2, 22 - i * 2, 3)
  outline()
  pose(0, 500, 130 - i * 10, 100, 0)
  pose(wait.value * 4 - 1, 500, 130 - i * 10, 100, 0)
  pose(wait.value * 4, 270 - i * 9, 130 - i * 10, 100, 0)
  pose(32, 270 - i * 9, 130 - i * 10, 100, 0)
end
motion.at value=0
motion.air ch=0
```

Listen for the second bell, which is higher and comes with the reflection. Set the wait to 1, and the second bell follows the first closely. Set it to 7, and the two marks are heard as separate events.

## Reflect a finished picture

The tutorial does not calculate the reflection. It shows the same painting a second time and changes that clip with **MANGLE** and **MIRROR**. A pixel program can also reflect a picture: read [Mirror](#/source/pictures/mirror).

Run [the FOLD example](spl-pictures.md#changing-the-picture-that-is-there) to see a picture whose right half is the reflection of the left.

## Where to go next

- [ONE PICTURE](#/open/tutorial/mirror): the tutorial, by hand.
- [Pictures](pictures.md): scenes, shapes and pixel pictures.
- [Picture programs](spl-pictures.md#change-one-clip): every change that a clip can have.
