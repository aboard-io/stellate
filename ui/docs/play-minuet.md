# Follow along: Minuet

<!-- tutorial -->

This page makes the song of the [MINUET tutorial](#/open/tutorial/minuet) with scripts. A minuet is a court dance with three beats in a bar. The page shows how a pattern of three beats fits a song whose ruler counts four.

## What you make

You make a short dance for harpsichord, strings and cello, with a middle section. By the end you can set the length of a pattern and work out how many bars it needs to come out even.

## Before you start

- Run the cells in order.
- Know that a beat has four steps. Three beats are 12 steps, and a bar of the ruler is 16.

## Write a turn of twelve steps

This cell gives the harpsichord a pattern of 12 steps with one note on each beat. The pattern starts again after its last step.

```spl
use "songs"
song.init
song.name value="MINUET"
song.bpm value=96
song.key value=7
song.scale value="MAJOR"
track.select t=2
preset.load for="patch" name="Harpsichord, sampled" t=2
pattern.len value=12
note.add notes=line([[0, 74, 4], [4, 71, 4], [8, 79, 4]], 88)
```

Count ONE two three. The highest note is on three.

## Add strings and a cello

The strings hold two notes for all three beats. The cello plays one low note on each beat. Both patterns have 12 steps too.

```spl
track.select t=3
preset.load for="patch" name="String section, sampled" t=3
pattern.len value=12
note.add notes=line([[0, 67, 12], [0, 71, 12]], 64)
track.select t=1
preset.load for="patch" name="Cello, sampled" t=1
pattern.len value=12
note.add notes=line([[0, 43, 4], [4, 50, 4], [8, 50, 4]], 84)
```

Listen for the low G of the cello on ONE.

## Make the section fit

Three bars of the ruler have 48 steps, and so do four turns of the dance. A section of three bars therefore ends where a turn ends.

```spl
say "3 bars are " + 3 * 16 + " steps, and 4 turns are " + 4 * 12
section.bars k=0 bars=3
```

Count through the point where the section starts again. The count of three goes on. Change `bars=3` to `bars=4` and run the cell again. The section now ends one beat into a turn, and the count breaks at the join.

## Add a middle section

This cell gives the harpsichord a second pattern and puts it in a section of its own, between two sections with the first pattern.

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

Listen for the falling line of the middle section, and count three across the joins.

## Where to go next

- [MINUET](#/open/tutorial/minuet): the tutorial, by hand.
- [Timeline](timeline.md): sections and how they repeat.
- [Rhythm](rhythm.md): patterns of other lengths against a bar.
