# Follow along: Minuet

<!-- Follow along 2 -->

The companion to the [MINUET tutorial](#/open/tutorial/minuet). A court dance counts in three, and the ruler counts in four. This page is about how they fit.

## A turn of twelve steps

A beat is four steps, so three beats are twelve. The harpsichord's pattern is twelve steps long and simply comes round again.

```spl
use "songs"
song.init
song.name value="MINUET"
song.bpm value=96
song.key value=7
song.scale value="MAJOR"
track.select t=2
preset.load for="patch" name="HARPSICHORD" t=2
pattern.len value=12
note.add notes=line([[0, 74, 4], [4, 71, 4], [8, 79, 4]], 88)
```

Count ONE two three. The pulse stays even wherever the bar lines fall.

## Strings and a cello

One held note under all three beats, and one low note to each beat.

```spl
track.select t=3
preset.load for="patch" name="STRING SECTION" t=3
pattern.len value=12
note.add notes=line([[0, 67, 12], [0, 71, 12]], 64)
track.select t=1
preset.load for="patch" name="CELLO" t=1
pattern.len value=12
note.add notes=line([[0, 43, 4], [4, 50, 4], [8, 50, 4]], 84)
```

## Three bars hold four turns

Three bars of the ruler are 48 steps. Four turns of the dance are also 48. So a section three bars long ends exactly where the dance does.

```spl
say "3 bars are " + 3 * 16 + " steps, and 4 turns are " + 4 * 12
section.bars k=0 bars=3
```

Try `bars=4`. The dance breaks off after a beat, and the count stumbles at the join.

## A dance with a middle

Real minuets change their minds. This version gives the harpsichord a second pattern and puts it in the middle.

```spl
track.select t=2
pattern.new
pattern.len value=12
note.add notes=line([[0, 76, 2], [2, 74, 2], [4, 72, 2], [6, 71, 2], [8, 69, 4]], 88)
part(0, "TURN", 3, [-1, 0, 0, 0, -1, -1, -1, -1])
part(1, "ANSWER", 3, [-1, 0, 1, 0, -1, -1, -1, -1])
part(2, "TURN AGAIN", 3, [-1, 0, 0, 0, -1, -1, -1, -1])
section.select k=0
```

Count three across the joins. Does the dance keep moving?
