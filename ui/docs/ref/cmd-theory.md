# Music of the world commands

<!-- reference -->

The program has a shelf of rhythms, scales, tunings and short examples from many countries. These commands put one in the song, take it out, and name what the song is made of.

The name of an entry is its folder and its file, such as `rhythm/north-india/tintal`, `scale/arab/rast` or `tuning/java/slendro-manyura`. [The room](#room:theory/in) shows them all.

Table: Commands on this page

| Command | What it does |
| --- | --- |
| [`theory.clear`](#theory-clear) | Lets go of a cycle, a scale or a tuning of the shelf. |
| [`theory.fit`](#theory-fit) | Moves each note of the selected pattern to the nearest note of the scale. |
| [`theory.guide`](#theory-guide) | Shows where the strokes of a timeline fall, behind the steps of the drum editor. |
| [`theory.use`](#theory-use) | Puts a rhythm, a scale, a tuning or an example in the song. |
| [`theory.why`](#theory-why) | Says what the song is made of: its cycle, the timelines in its drums, its scale and its feel. |

## theory.clear

```text
theory.clear [what=TEXT]
```

Lets go of a cycle, a scale or a tuning of the shelf. The notes stay.

Table: Arguments of theory.clear

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `what` | string | No |  |  | What to let go: `"rhythm"`, `"scale"` or `"tuning"`. Without it, all three. |

```spl alone
song.init
theory.use id="scale/arab/rast"
theory.clear what="scale"
```

```result
song.tuning: was a map, now null
song.theory: was {"rhythm":"","scale":"scale/arab/rast","tuning":""}, now null
```

See also: [`theory.use`](cmd-theory.md#theory-use).

## theory.fit

```text
theory.fit [t=WHOLE]
```

Moves each note of the selected pattern to the nearest note of the scale. In a scale with one way up and another way down, a note goes by the direction of the tune.

Table: Arguments of theory.fit

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `t` | whole number | No |  |  | The track, counted from 0. Without it, the selected track. |

Needs: a scale from the shelf.

```spl alone
song.init
track.select t=2
note.add notes=[{s: 0, n: 60, l: 4, v: 100}, {s: 4, n: 61, l: 4, v: 100}]
theory.use id="scale/north-india/bhupali"
theory.fit
```

```result
song.tracks[2].patterns[0].notes[1].n: was 61, now 62
```

See also: [`theory.use`](cmd-theory.md#theory-use).

## theory.guide

```text
theory.guide [id=TEXT]
```

Shows where the strokes of a timeline fall, behind the steps of the drum editor. The guide makes no sound.

Table: Arguments of theory.guide

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | No |  |  | The name of a rhythm on the shelf. Without it, there is no guide. |

```spl alone
song.init
theory.guide id="rhythm/caribbean/son-clave-3-2"
say song.theory.guide
```

```result
rhythm/caribbean/son-clave-3-2
```

See also: [`theory.use`](cmd-theory.md#theory-use), [Music of the world](../theory.md).

## theory.use

```text
theory.use [id=TEXT] [thing=MAP] [play=TRUE] [tempo=TRUE] [notes=LIST] [swing=NUMBER]
```

Puts a rhythm, a scale, a tuning or an example in the song. Each part of an example gets a track. Its optional `tune` shifts the sound by −100 to 100 cents.

Table: Arguments of theory.use

| Argument | Type | Needed | Range | Default | Description |
| --- | --- | --- | --- | --- | --- |
| `id` | string | No |  |  | The name of the entry on the shelf. |
| `thing` | map | No |  |  | An entry of your own, as a map with the same fields. The song keeps it when you save or share it. |
| `play` | true or false | No |  |  | With `true`, the song plays afterwards. |
| `tempo` | true or false | No |  |  | With `true`, the song takes the tempo of the rhythm. Without it, only an empty song does. |
| `notes` | list | No |  |  | Hits of your own for the rhythm, in place of those on the shelf. |
| `swing` | number | No |  |  | The swing of the song, as a percentage. 50 is straight. |

Changes: the metre and a drum track for a rhythm, the scale and the tuning for the others.

```spl alone
song.init
theory.use id="rhythm/north-india/tintal"
say song.meter.cycleName
```

```result
Tintal
```

See also: [`theory.clear`](cmd-theory.md#theory-clear), [`theory.why`](cmd-theory.md#theory-why), [Music of the world](../theory.md).

## theory.why

```text
theory.why
```

Says what the song is made of: its cycle, the timelines in its drums, its scale and its feel. The room shows the same on the tab **This song**.

```spl alone
song.init
theory.use id="rhythm/caribbean/son-clave-3-2"
theory.why
```

The song does not change.

See also: [`theory.use`](cmd-theory.md#theory-use), [Music of the world](../theory.md).

## Related topics

- [Music of the world](../theory.md)
- [Tunings and scales](../tunings.md)
- [Rhythm from numbers](../rhythm.md)
