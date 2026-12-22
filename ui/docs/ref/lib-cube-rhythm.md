# The cube-rhythm library

<!-- reference -->

The cube-rhythm library treats the hits of a bar as a place in a cube. The three axes are the number of hits, how syncopated they are, and how far the bar is turned. The same place gives the same bar every time.

```text
use "cube-rhythm"
```

It brings in [`euclid`](lib-euclid.md), and their functions work too.

A place is `[density, syncopation, turn]`, each from 0 to 127. Density sets the number of hits, and 127 plays every step. Syncopation mixes two orders of the steps, called corners. Turn moves the bar later round its circle.

Each step of a bar has a rank, and a bar with five hits plays the steps of rank 0 to 4. A denser bar keeps the hits of a thinner one, so a rhythm grows by a hit at a time. A corner is a ranking given by name: "METRIC" takes the strong beats first, "SYNC" the 3-3-2 pattern first, "EUCLID 5" five hits spread evenly, and "EUCLID 5 2" the same turned by two steps. A list of steps is a corner too.

Steps count from 0. The functions that write notes use the selected track and its pattern. The [cube](lib-cube.md) library brings this library in.

Table: Functions of cube-rhythm

| Function | What it does |
| --- | --- |
| [`rank_metric`](#rank-metric) | Returns a ranking that takes the strong beats first. |
| [`rank_sync`](#rank-sync) | Returns a ranking that takes the 3-3-2 pattern first and then fills the gaps, the weak steps before the strong ones. |
| [`rank_hits`](#rank-hits) | Returns a ranking that takes the steps of a list first, and then the others in the order of `rank_metric`. |
| [`rank_euclid`](#rank-euclid) | Returns a ranking that first takes hits spread as evenly as the bar allows. |
| [`rhythm_corner`](#rhythm-corner) | Returns the ranking of a corner. |
| [`rank_mix`](#rank-mix) | Returns a ranking between two others. |
| [`rank_turn`](#rank-turn) | Returns a ranking with every step moved later. |
| [`rhythm_read`](#rhythm-read) | Returns the steps that a place plays, without writing them. |
| [`rhythm_place`](#rhythm-place) | Returns the place nearest to a rhythm. |
| [`bar_place`](#bar-place) | Returns the place nearest to one row of a pattern, between the corners "METRIC" and "SYNC". |
| [`rhythm_make`](#rhythm-make) | Writes one row of the selected pattern from a place, between the corners "METRIC" and "SYNC". |
| [`rhythm_make_from`](#rhythm-make-from) | Writes one row of the selected pattern from a place, between two corners of your choice. |
| [`sweep_density`](#sweep-density) | Adds or removes one hit in a row of the selected pattern. |
| [`feel_mix`](#feel-mix) | Sets the timing and velocity of every note in the selected pattern from a mix of two feels. |
| [`part_clock`](#part-clock) | Sets what the patterns of the selected track do when a new section starts. |

## rank_metric

```text
rank_metric(n)
```

Returns a ranking that takes the strong beats first. In a bar of 16 steps the order is 0, 8, 4, 12, 2 and so on.

Table: Parameters of rank_metric

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | whole number | The number of steps in the bar. |

Returns: a list with the rank of each step.

```spl alone
use "cube-rhythm"
say rank_metric(16)
```

```result
[0, 8, 4, 12, 2, 10, 6, 14, 1, 9, 5, 13, 3, 11, 7, 15]
```

See also: [`rank_sync`](lib-cube-rhythm.md#rank-sync), [`rank_euclid`](lib-cube-rhythm.md#rank-euclid).

## rank_sync

```text
rank_sync(n)
```

Returns a ranking that takes the 3-3-2 pattern first and then fills the gaps, the weak steps before the strong ones.

Table: Parameters of rank_sync

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | whole number | The number of steps in the bar. |

Returns: a list with the rank of each step.

```spl alone
use "cube-rhythm"
say rank_sync(16)
```

```result
[0, 11, 13, 3, 14, 10, 1, 7, 15, 4, 12, 8, 2, 9, 5, 6]
```

See also: [`rank_metric`](lib-cube-rhythm.md#rank-metric), [`rhythm_read`](lib-cube-rhythm.md#rhythm-read).

## rank_hits

```text
rank_hits(hits, n)
```

Returns a ranking that takes the steps of a list first, and then the others in the order of `rank_metric`.

Table: Parameters of rank_hits

| Parameter | Type | Description |
| --- | --- | --- |
| `hits` | list | The steps of a rhythm of your own, counted from 0. |
| `n` | whole number | The number of steps in the bar. |

Returns: a list with the rank of each step.

```spl alone
use "cube-rhythm"
say rank_hits([0, 3, 7, 10], 16)
```

```result
[0, 10, 7, 2, 5, 12, 8, 3, 4, 11, 1, 14, 6, 13, 9, 15]
```

See also: [`rank_euclid`](lib-cube-rhythm.md#rank-euclid), [`rhythm_corner`](lib-cube-rhythm.md#rhythm-corner).

## rank_euclid

```text
rank_euclid(n, k, t)
```

Returns a ranking that first takes hits spread as evenly as the bar allows.

Table: Parameters of rank_euclid

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | whole number | The number of steps in the bar. |
| `k` | whole number | The number of hits. |
| `t` | whole number | How many steps to turn the hits by. 0 leaves them. |

Returns: a list with the rank of each step.

```spl alone
use "cube-rhythm"
say rank_euclid(8, 3, 0)
```

```result
[0, 5, 4, 2, 3, 6, 1, 7]
```

See also: [`onsets`](lib-euclid.md#onsets), [`rank_hits`](lib-cube-rhythm.md#rank-hits).

## rhythm_corner

```text
rhythm_corner(spec, n)
```

Returns the ranking of a corner.

Table: Parameters of rhythm_corner

| Parameter | Type | Description |
| --- | --- | --- |
| `spec` | string or list | "METRIC", "SYNC", "EUCLID k", "EUCLID k t" with numbers for k and t, or a list of steps. |
| `n` | whole number | The number of steps in the bar. |

Returns: a list with the rank of each step.

Errors: `A corner is METRIC, SYNC, "EUCLID k", "EUCLID k t" or a list of steps` for anything else.

```spl alone
use "cube-rhythm"
say rhythm_corner("EUCLID 3", 8)
say rhythm_corner([0, 3, 5], 8)
```

```result
[0, 5, 4, 2, 3, 6, 1, 7]
[0, 6, 4, 2, 3, 1, 5, 7]
```

See also: [`rhythm_read`](lib-cube-rhythm.md#rhythm-read), [`rank_mix`](lib-cube-rhythm.md#rank-mix).

## rank_mix

```text
rank_mix(a, b, f)
```

Returns a ranking between two others.

Table: Parameters of rank_mix

| Parameter | Type | Description |
| --- | --- | --- |
| `a` | list | The first ranking. |
| `b` | list | The second ranking, for a bar of the same length. |
| `f` | number | How far from the first to the second, 0 to 1. |

Returns: a list with the rank of each step.

```spl alone
use "cube-rhythm"
say rank_mix(rank_metric(8), rank_sync(8), 0.5)
```

```result
[0, 4, 2, 6, 1, 5, 3, 7]
```

See also: [`rhythm_corner`](lib-cube-rhythm.md#rhythm-corner), [`rank_turn`](lib-cube-rhythm.md#rank-turn).

## rank_turn

```text
rank_turn(rank, t)
```

Returns a ranking with every step moved later. Steps that pass the end of the bar come round to its start.

Table: Parameters of rank_turn

| Parameter | Type | Description |
| --- | --- | --- |
| `rank` | list | A ranking: the rank of each step, 0 for the first to play. |
| `t` | whole number | How many steps later. |

Returns: a list with the rank of each step.

```spl alone
use "cube-rhythm"
say rank_metric(8)
say rank_turn(rank_metric(8), 1)
```

```result
[0, 4, 2, 6, 1, 5, 3, 7]
[7, 0, 4, 2, 6, 1, 5, 3]
```

See also: [`rank_mix`](lib-cube-rhythm.md#rank-mix), [`rhythm_read`](lib-cube-rhythm.md#rhythm-read).

## rhythm_read

```text
rhythm_read(n, place, a, b)
```

Returns the steps that a place plays, without writing them.

Table: Parameters of rhythm_read

| Parameter | Type | Description |
| --- | --- | --- |
| `n` | whole number | The number of steps in the bar. |
| `place` | list | The place, `[density, syncopation, turn]`, each 0 to 127. |
| `a` | string or list | The corner at syncopation 0. |
| `b` | string or list | The corner at syncopation 127. |

Returns: a list of steps, counted from 0.

```spl alone
use "cube-rhythm"
say rhythm_read(16, [32, 0, 0], "METRIC", "SYNC")
say rhythm_read(16, [40, 127, 0], "METRIC", "SYNC")
say rhythm_read(16, [40, 0, 0], "EUCLID 5", "SYNC")
```

```result
[0, 4, 8, 12]
[0, 3, 6, 9, 12]
[0, 4, 7, 10, 13]
```

See also: [`rhythm_place`](lib-cube-rhythm.md#rhythm-place), [`rhythm_make`](lib-cube-rhythm.md#rhythm-make).

## rhythm_place

```text
rhythm_place(hits, n, a, b)
```

Returns the place nearest to a rhythm. The number of hits is always right, and the syncopation and turn are those that miss the fewest hits.

Table: Parameters of rhythm_place

| Parameter | Type | Description |
| --- | --- | --- |
| `hits` | list | The steps of the rhythm, counted from 0. |
| `n` | whole number | The number of steps in the bar. |
| `a` | string or list | The corner at syncopation 0. |
| `b` | string or list | The corner at syncopation 127. |

Returns: a map with `at`, the place, and `miss`, how many hits of the place fall on other steps.

```spl alone
use "cube-rhythm"
say rhythm_place([0, 4, 8, 12], 16, "METRIC", "SYNC")
say rhythm_place([0, 3, 6, 10, 12], 16, "METRIC", "SYNC")
```

```result
{at: [32, 0, 0], miss: 0}
{at: [40, 92, 0], miss: 1}
```

See also: [`rhythm_read`](lib-cube-rhythm.md#rhythm-read), [`bar_place`](lib-cube-rhythm.md#bar-place).

## bar_place

```text
bar_place(t, k, row)
```

Returns the place nearest to one row of a pattern, between the corners "METRIC" and "SYNC".

Table: Parameters of bar_place

| Parameter | Type | Description |
| --- | --- | --- |
| `t` | whole number | The track, counted from 0. |
| `k` | whole number | The pattern of the track, counted from 0. |
| `row` | whole number | The pad on a drum track, 0 to 7. On another track, the key number. |

Returns: a map with `at`, the place, and `miss`, how many hits of the place fall on other steps.

```spl alone
use "cube-rhythm"
track.select t=0
note.add notes=[{s: 0, n: 0}, {s: 6, n: 0}, {s: 10, n: 0}]
say bar_place(0, here.pattern, 0)
```

```result
{at: [24, 36, 80], miss: 0}
```

See also: [`rhythm_place`](lib-cube-rhythm.md#rhythm-place), [`rhythm_make`](lib-cube-rhythm.md#rhythm-make).

## rhythm_make

```text
rhythm_make(row, place)
```

Writes one row of the selected pattern from a place, between the corners "METRIC" and "SYNC". The hits that the row had are replaced.

Table: Parameters of rhythm_make

| Parameter | Type | Description |
| --- | --- | --- |
| `row` | whole number | The pad on a drum track, 0 to 7. On another track, the key number. |
| `place` | list | The place, `[density, syncopation, turn]`, each 0 to 127. |

```spl alone
use "cube-rhythm"
track.select t=0
rhythm_make(0, [32, 0, 0])
for note in song.tracks[0].patterns[here.pattern].notes
  say "Kick on step " + note.s
end
```

```result
Kick on step 0
Kick on step 4
Kick on step 8
Kick on step 12
```

See also: [`rhythm_make_from`](lib-cube-rhythm.md#rhythm-make-from), [`sweep_density`](lib-cube-rhythm.md#sweep-density), [`rhythm.make`](cmd-pattern.md#rhythm-make).

## rhythm_make_from

```text
rhythm_make_from(row, place, a, b)
```

Writes one row of the selected pattern from a place, between two corners of your choice. The hits that the row had are replaced.

Table: Parameters of rhythm_make_from

| Parameter | Type | Description |
| --- | --- | --- |
| `row` | whole number | The pad on a drum track, 0 to 7. On another track, the key number. |
| `place` | list | The place, `[density, syncopation, turn]`, each 0 to 127. |
| `a` | string | The corner at syncopation 0: "METRIC", "SYNC", "EUCLID k t" with numbers for k and t, or "PATTERN name" for the hits of a pattern. |
| `b` | string | The corner at syncopation 127, in the same form. |

```spl alone
use "cube-rhythm"
track.select t=0
rhythm_make_from(3, [56, 0, 0], "EUCLID 7", "SYNC")
say "" + len(song.tracks[0].patterns[here.pattern].notes) + " hats"
```

```result
7 hats
```

See also: [`rhythm_make`](lib-cube-rhythm.md#rhythm-make), [`rhythm.make`](cmd-pattern.md#rhythm-make).

## sweep_density

```text
sweep_density(row, d)
```

Adds or removes one hit in a row of the selected pattern. The row is written again from the place nearest to it, so hits that do not fit that place can move.

Table: Parameters of sweep_density

| Parameter | Type | Description |
| --- | --- | --- |
| `row` | whole number | The pad on a drum track, 0 to 7. On another track, the key number. |
| `d` | whole number | 1 adds a hit and -1 removes one. |

Errors: `rhythm.density REFUSED` when every step of the row plays, or when there is no hit to remove.

```spl alone
use "cube-rhythm"
track.select t=0
rhythm_make(0, [32, 0, 0])
sweep_density(0, 1)
say "" + len(song.tracks[0].patterns[here.pattern].notes) + " kicks"
```

```result
5 kicks
```

See also: [`rhythm_make`](lib-cube-rhythm.md#rhythm-make), [`rhythm.density`](cmd-pattern.md#rhythm-density).

## feel_mix

```text
feel_mix(a, b, f)
```

Sets the timing and velocity of every note in the selected pattern from a mix of two feels. The old velocities are replaced, and the swing of the song is added when the pattern plays.

Table: Parameters of feel_mix

| Parameter | Type | Description |
| --- | --- | --- |
| `a` | string | The first feel: "STRAIGHT", "SWING", "PUSH", "LAID BACK" or "ACCENT". |
| `b` | string | The second feel, one of the same names. |
| `f` | whole number | How far from the first to the second, in percent. |

Errors: `rhythm.feel REFUSED` when the pattern has no notes or a feel has another name.

```spl alone
use "cube-rhythm"
track.select t=0
rhythm_make(3, [127, 0, 0])
feel_mix("STRAIGHT", "SWING", 60)
let notes = song.tracks[0].patterns[here.pattern].notes
say "Step 1 is " + notes[1].o + " hundredths of a step late, velocity " + notes[1].v
```

```result
Step 1 is 20 hundredths of a step late, velocity 81
```

See also: [`rhythm.feel`](cmd-pattern.md#rhythm-feel), [`song.swing`](cmd-song.md#song-swing).

## part_clock

```text
part_clock(mode)
```

Sets what the patterns of the selected track do when a new section starts.

Table: Parameters of part_clock

| Parameter | Type | Description |
| --- | --- | --- |
| `mode` | string | "FREE" lets the patterns go on counting from the start of the song. Any other word counts as "RESET", and the patterns start again. |

```spl alone
use "cube-rhythm"
track.select t=1
part_clock("FREE")
say song.tracks[1].clock
```

```result
FREE
```

See also: [`track.clock`](cmd-track.md#track-clock).

## Functions the library uses itself

These do the arithmetic of the rankings.

Table: Functions the library uses itself

| Function | What it does |
| --- | --- |
| `rank_mod(a, n)` | Returns the whole number `a` counted round a circle of `n`, from 0 to `n` minus 1. |
| `rank_digits(n)` | Returns the order of the steps of a bar by its divisions, which breaks ties in the other rankings. |
| `rank_take(rank, dist, i, k)` | Gives the step `i` the rank `k` and updates the distance of every other step to the nearest one taken. |
| `rank_far(n, first, prefer)` | Returns a ranking that starts from the steps in `first` and then always takes the step farthest from those taken. `prefer` breaks ties. |
| `rank_play(rank, d)` | Returns the steps whose rank is below `d`. |

```spl alone
use "cube-rhythm"
say rank_play(rank_metric(8), 3)
```

```result
[0, 2, 4]
```

## Related topics

- [Rhythm from numbers](../rhythm.md)
- [A sound with three directions](../cubes.md)
