# Follow along: The return

<!-- Follow along 4 -->

The companion to [THE RETURN tutorial](#/open/tutorial/return). Three sections from two notes. A voice falls silent, then comes back changed.

## Two voices

One high note, and a lower one halfway across that answers it.

```spl
use "songs"
song.init
song.name value="THE RETURN"
song.bpm value=84
preset.load for="fx" slot=2 name="LONG HALL"
setup(2, 0, "HIGH", 70, [0, 0, 45])
preset.load for="patch" name="FM EP" t=2
note.add notes=line([[0, 76, 6]], 92)
setup(3, 0, "LOW", 70, [0, 0, 45])
preset.load for="patch" name="FM EP" t=3
note.add notes=line([[8, 64, 8]], 84)
section.bars k=0 bars=2
```

## A silence in the middle

`part` writes a section. The high voice rests in the second one: its number is -1.

```spl
part(0, "OPENING", 2, [-1, -1, 0, 0, -1, -1, -1, -1])
part(1, "MIDDLE", 2, [-1, -1, -1, 0, -1, -1, -1, -1])
part(2, "RETURN", 2, [-1, -1, 0, 0, -1, -1, -1, -1])
section.select k=0
```

The return is the same notes as the opening. It does not feel the same, because something was missing.

## A different ending

Copy the high voice's pattern and add one note near the end. Choose where it lands.

```spl
use "widgets"
let ending = choice("ending", "The last note", ["HIGHER", "THE SAME", "LOWER", "HOME"], 3)
```

```spl
section.select k=2
track.select t=2
pattern.new
pattern.name value="CHANGED"
note.add notes=line([[0, 76, 6], [12, [81, 76, 74, 72][ending.value], 4]], 92)
part(2, "RETURN", 2, [-1, -1, 1, 0, -1, -1, -1, -1])
section.select k=0
```

Does the return feel final? Try a middle one bar long: change its `2` in the box above.
