# Follow along: The return

<!-- tutorial -->

This page makes the song of [THE RETURN tutorial](#/open/tutorial/return) with scripts. The song has three sections made from two notes. One voice is silent in the middle section and comes back in the last one with a new ending.

## What you make

You make a song of six bars with two voices. By the end you can write sections, make a track rest in one of them, and give a section a pattern of its own.

## Before you start

- Run the cells in order.
- Know that a section says which pattern each track plays, and for how many bars.

## Write two voices

The first voice has one high note at the start of the bar. The second has a lower note halfway through it.

```spl
use "songs"
song.init
song.name value="THE RETURN"
song.bpm value=84
preset.load for="fx" slot=2 name="Long hall"
setup(2, 0, "HIGH", 70, [0, 0, 45])
preset.load for="patch" name="FM piano, sampled" t=2
note.add notes=line([[0, 76, 6]], 92)
setup(3, 0, "LOW", 70, [0, 0, 45])
preset.load for="patch" name="FM piano, sampled" t=3
note.add notes=line([[8, 64, 8]], 84)
section.bars k=0 bars=2
```

Listen for the low note, which answers the high one.

## Make the first voice rest

`part` writes a section: its number, its name, its bars, and the pattern of each of the eight tracks. −1 is a rest. The high voice is the third track, and it rests in the second section.

```spl
part(0, "OPENING", 2, [-1, -1, 0, 0, -1, -1, -1, -1])
part(1, "MIDDLE", 2, [-1, -1, -1, 0, -1, -1, -1, -1])
part(2, "RETURN", 2, [-1, -1, 0, 0, -1, -1, -1, -1])
section.select k=0
```

Listen to bars 3 and 4, which have the low voice only, and to bar 5, where the high voice comes back.

## Change the ending

This cell makes a menu for the last note.

```spl
use "widgets"
let ending = choice("ending", "The last note", ["HIGHER", "THE SAME", "LOWER", "HOME"], 3)
```

This cell gives the high voice a new pattern with one more note, and uses it in the third section only.

```spl
section.select k=2
track.select t=2
pattern.new
pattern.name value="CHANGED"
note.add notes=line([[0, 76, 6], [12, [81, 76, 74, 72][ending.value], 4]], 92)
part(2, "RETURN", 2, [-1, -1, 1, 0, -1, -1, -1, -1])
section.select k=0
```

Listen for the added note at the end of bars 5 and 6. Choose "HIGHER" and then "HOME", and compare the two endings.

To make the silence shorter, change the `2` after `"MIDDLE"` to `1` in the cell under [Make the first voice rest](#make-the-first-voice-rest).

## Where to go next

- [THE RETURN](#/open/tutorial/return): the tutorial, by hand.
- [Timeline](timeline.md): sections in the Studio.
- [Follow along: Rock](play-rock.md): another song that uses a rest.
