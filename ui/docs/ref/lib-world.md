# The world library

<!-- reference -->

The `world` library has the drums and the spoken strokes that the rhythms of the shelf are written with.

```text
use "world"
```

A file of the shelf is one rhythm, scale or tuning. A rhythm names a kit and says which drums each spoken stroke plays.

Table: Functions of world

| Function | What it does |
| --- | --- |
| [`drum`](#drum) | Returns one drum of a kit. |
| [`tuned_drum`](#tuned-drum) | Returns one drum of a kit at another pitch. |
| [`tabla`](#tabla) | Returns the two drums of the tabla. |
| [`tabla_strokes`](#tabla-strokes) | Returns the strokes of the tabla, such as `dha` and `tin`. |
| [`pakhawaj`](#pakhawaj) | Returns the strokes of the pakhawaj, the barrel drum of dhrupad. |
| [`pakhawaj_strokes`](#pakhawaj-strokes) | Returns the syllables of the pakhawaj, such as `dha` and `din`. |
| [`mridangam`](#mridangam) | Returns the strokes of the mridangam, the barrel drum of South India. |
| [`mridangam_strokes`](#mridangam-strokes) | Returns the syllables that the shelf writes the talas of South India with. |
| [`goblet_drum`](#goblet-drum) | Returns a hand drum with a low stroke in the middle and a high one at the edge. |
| [`goblet_strokes`](#goblet-strokes) | Returns the strokes `dum`, `tak` and `ka`, and their Turkish names. |
| [`timeline_drums`](#timeline-drums) | Returns a bell, a rattle and a drum for the beat. |
| [`clave_drums`](#clave-drums) | Returns a pair of claves, a shaker and a drum for the beat. |
| [`gamelan_drums`](#gamelan-drums) | Returns the instruments that mark a Javanese cycle. |
| [`palmas`](#palmas) | Returns a loud clap, a soft clap and a foot. |
| [`drum_kit`](#drum-kit) | Returns the parts of a drum kit. |
| [`two_hands`](#two-hands) | Returns two drums, one for each hand. |
| [`tapan`](#tapan) | Returns the two sides of the tapan, a Balkan drum. |
| [`tapan_strokes`](#tapan-strokes) | Returns the strokes of the tapan. |

## drum

```text
drum(name, from, level)
```

Returns one drum of a kit.

Table: Parameters of drum

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | What its row is called. |
| `from` | string | The pad it comes from, as the kit and the pad with a slash between them. |
| `level` | number | Its level, from 0 to 127. |

Returns: a map.

```spl alone
use "world"
say tabla()[0]
```

```result
{name: "NA", from: "World kit, model/DAYAN", level: 104}
```

## tuned_drum

```text
tuned_drum(name, from, level, by)
```

Returns one drum of a kit at another pitch.

Table: Parameters of tuned_drum

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | What its row is called. |
| `from` | string | The pad it comes from. |
| `level` | number | Its level, from 0 to 127. |
| `by` | number | Semitones above the pitch of the pad. |

Returns: a map.

```spl alone
use "world"
say tuned_drum("LOW", "World kit, model/DJEMBE", 90, -5)
```

```result
{name: "LOW", from: "World kit, model/DJEMBE", level: 90, by: -5}
```

## tabla

```text
tabla()
```

Returns the two drums of the tabla.

Returns: a list of drums for the field `kit` of a rhythm.

```spl alone
use "world"
say len(tabla())
```

```result
4
```

## tabla_strokes

```text
tabla_strokes()
```

Returns the strokes of the tabla, such as `dha` and `tin`.

Returns: a map from each spoken stroke to the drums that play it.

```spl alone
use "world"
say keys(tabla_strokes())
```

```result
["dha", "dhin", "dhi", "na", "ta", "tin", "ti", "tu", "ge", "ga", "dhage", "ka", "ki", "ke", "kat", "ra"]
```

## pakhawaj

```text
pakhawaj()
```

Returns the strokes of the pakhawaj, the barrel drum of dhrupad.

Returns: a list of drums for the field `kit` of a rhythm.

```spl alone
use "world"
say len(pakhawaj())
```

```result
5
```

## pakhawaj_strokes

```text
pakhawaj_strokes()
```

Returns the syllables of the pakhawaj, such as `dha` and `din`.

Returns: a map from each spoken stroke to the drums that play it.

```spl alone
use "world"
say keys(pakhawaj_strokes())
```

```result
["dha", "dhi", "din", "ta", "ne", "ti", "te", "kit", "ka", "ga", "ge", "di"]
```

## mridangam

```text
mridangam()
```

Returns the strokes of the mridangam, the barrel drum of South India.

Returns: a list of drums for the field `kit` of a rhythm.

```spl alone
use "world"
say len(mridangam())
```

```result
4
```

## mridangam_strokes

```text
mridangam_strokes()
```

Returns the syllables that the shelf writes the talas of South India with.

Returns: a map from each spoken stroke to the drums that play it.

```spl alone
use "world"
say keys(mridangam_strokes())
```

```result
["dha", "na", "tin", "ta", "ka"]
```

## goblet_drum

```text
goblet_drum()
```

Returns a hand drum with a low stroke in the middle and a high one at the edge.

Returns: a list of drums for the field `kit` of a rhythm.

```spl alone
use "world"
say len(goblet_drum())
```

```result
3
```

## goblet_strokes

```text
goblet_strokes()
```

Returns the strokes `dum`, `tak` and `ka`, and their Turkish names.

Returns: a map from each spoken stroke to the drums that play it.

```spl alone
use "world"
say keys(goblet_strokes())
```

```result
["dum", "tak", "ka", "düm", "tek", "te", "ke"]
```

## timeline_drums

```text
timeline_drums()
```

Returns a bell, a rattle and a drum for the beat.

Returns: a list of drums for the field `kit` of a rhythm.

```spl alone
use "world"
say len(timeline_drums())
```

```result
3
```

## clave_drums

```text
clave_drums()
```

Returns a pair of claves, a shaker and a drum for the beat.

Returns: a list of drums for the field `kit` of a rhythm.

```spl alone
use "world"
say len(clave_drums())
```

```result
3
```

## gamelan_drums

```text
gamelan_drums()
```

Returns the instruments that mark a Javanese cycle.

Returns: a list of drums for the field `kit` of a rhythm.

```spl alone
use "world"
say len(gamelan_drums())
```

```result
5
```

## palmas

```text
palmas()
```

Returns a loud clap, a soft clap and a foot.

Returns: a list of drums for the field `kit` of a rhythm.

```spl alone
use "world"
say len(palmas())
```

```result
3
```

## drum_kit

```text
drum_kit()
```

Returns the parts of a drum kit.

Returns: a list of drums for the field `kit` of a rhythm.

```spl alone
use "world"
say len(drum_kit())
```

```result
4
```

## two_hands

```text
two_hands()
```

Returns two drums, one for each hand.

Returns: a list of drums for the field `kit` of a rhythm.

```spl alone
use "world"
say len(two_hands())
```

```result
2
```

## tapan

```text
tapan()
```

Returns the two sides of the tapan, a Balkan drum.

Returns: a list of drums for the field `kit` of a rhythm.

```spl alone
use "world"
say len(tapan())
```

```result
2
```

## tapan_strokes

```text
tapan_strokes()
```

Returns the strokes of the tapan.

Returns: a map from each spoken stroke to the drums that play it.

```spl alone
use "world"
say keys(tapan_strokes())
```

```result
["dum", "tak", "ka"]
```

## Related topics

- [Music of the world](../theory.md)
- [Drum kits](../drum-kits.md)
