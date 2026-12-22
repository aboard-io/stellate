# Follow along: One picture

<!-- Follow along 3 -->

The companion to the [ONE PICTURE tutorial](#/open/tutorial/mirror). There you paint a mark and let its reflection answer from across the screen. Here the mark is drawn by a script, and you choose how long the answer waits.

## One mark

A mark on the left, and nothing on the right yet.

```spl
use "neon"
def stroke(x, flip, ink)
  for i in range(7)
    disc(x + flip * i * 9, 130 - i * 10, 22 - i * 2, 22 - i * 2, ink)
    outline()
  end
end
```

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

## Its reflection, later

The mirror of a place X on a picture 320 wide is 320 less X. The reflection is off the screen until its time comes.

```spl
use "widgets"
let wait = slider("wait", "Beats to wait", 1, 7, 4)
```

```spl
use "songs"
song.init
song.name value="ONE PICTURE"
song.bpm value=100
preset.load for="fx" slot=2 name="LONG HALL"
setup(2, 0, "MARK", 66, [0, 0, 45])
preset.load for="patch" name="FM6 GLASS BELL" t=2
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

A bell sounds with each mark, the second one higher. Does a quick answer feel like an echo or a surprise?

## The other way to get it

In the tutorial you use MANGLE and MIRROR on a clip, which reflects anything you paint. A script can also read the picture and turn it round, pixel by pixel: see [the mirror](#/source/pictures/mirror).
