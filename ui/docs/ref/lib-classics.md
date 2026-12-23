# The classics library

<!-- reference -->

THE CLASSICS: six whole instruments, each one module (docs/CLASSICS.md). A library: functions only (use "classics").

```text
use "classics"
```

It brings in [`racks`](lib-racks.md), and their functions work too.

Table: Functions of classics

| Function | What it does |
| --- | --- |
| [`classic`](#classic) | Instrument KIND alone in rack R, its knobs at SET ({cutoff: 400}), RIDES the knobs on the twelve, in order. |
| [`keys_play`](#keys-play) | How its keys are played, on the shown track. |
| [`silverfish`](#silverfish) | SILVERFISH: one note at a time, sliding only into the notes marked so, 22 ms to two thirds of the way, and one circuit from first note to last. |
| [`walnut`](#walnut) | WALNUT: one note at a time, the lowest key winning, its contours struck again only when every key has been let go, and one circuit from first note to last. |
| [`quintet`](#quintet) | Five voices taken in turn, each keeping what it was doing; with unison all five are on the one key. |
| [`fieldcase`](#fieldcase) | The machine in two cases; CORDS from an output to a jack, by name: [["held", "fm3_noise"]]. |
| [`chords`](#chords) | Chords written the short way, each [step, steps long, [semitones over ROOT]]. |
| [`acid`](#acid) | A line written the short way: a string of steps, each a note's semitones over ROOT, "." a rest, "-" the last note held on; a "!" after it is an accent, a "/" a slide into it: "0 0/ 12! |

## classic

```text
classic(r, kind, title, at, rides, hold)
```

Instrument KIND alone in rack R, its knobs at SET ({cutoff: 400}), RIDES the knobs on the twelve, in order.

Table: Parameters of classic

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `kind` |  |  |
| `title` |  |  |
| `at` |  |  |
| `rides` |  |  |
| `hold` |  |  |

## keys_play

```text
keys_play(values)
```

How its keys are played, on the shown track.

Table: Parameters of keys_play

| Parameter | Type | Description |
| --- | --- | --- |
| `values` |  |  |

## silverfish

```text
silverfish(r, at)
```

SILVERFISH: one note at a time, sliding only into the notes marked so, 22 ms to two thirds of the way, and one circuit from first note to last.

Table: Parameters of silverfish

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `at` |  |  |

## walnut

```text
walnut(r, at)
```

WALNUT: one note at a time, the lowest key winning, its contours struck again only when every key has been let go, and one circuit from first note to last. Its glide is its own knob.

Table: Parameters of walnut

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `at` |  |  |

## quintet

```text
quintet(r, at)
```

Five voices taken in turn, each keeping what it was doing; with unison all five are on the one key.

Table: Parameters of quintet

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `at` |  |  |

## fieldcase

```text
fieldcase(r, at, cords)
```

The machine in two cases; CORDS from an output to a jack, by name: [["held", "fm3_noise"]]. A cord takes the place of what the jack had behind it.

Table: Parameters of fieldcase

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `at` |  |  |
| `cords` |  |  |

## chords

```text
chords(root, rows)
```

Chords written the short way, each [step, steps long, [semitones over ROOT]].

Table: Parameters of chords

| Parameter | Type | Description |
| --- | --- | --- |
| `root` |  |  |
| `rows` |  |  |

## acid

```text
acid(root, text)
```

A line written the short way: a string of steps, each a note's semitones over ROOT, "." a rest, "-" the last note held on; a "!" after it is an accent, a "/" a slide into it: "0 0/ 12! . 3 -". A plain note is held 58% of its step, one slid from until the next.

Table: Parameters of acid

| Parameter | Type | Description |
| --- | --- | --- |
| `root` |  |  |
| `text` |  |  |
