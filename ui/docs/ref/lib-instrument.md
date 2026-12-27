# The instrument library

<!-- reference -->

The instrument library describes an acoustic instrument as parts and joins: what starts the sound, what rings, and what sends it out. The description is a map, and `design.instrument` gives it to an operator.

```text
use "instrument"
```

A part has one of three jobs. An exciter starts the sound, such as `"hammer"`, `"reed"` or `"bow"`. A resonator rings, such as `"string.wave"`, `"bar"` or `"tube"`. A radiator sends it out, such as `"body"`, `"bell"` or `"room"`.

Make the map with `instrument`, add parts, join them, say how a key plays them with `play`, and end with `design.instrument instrument=i`. The operator becomes a BUILT operator. Everything here fills in the map and checks nothing. The checks come with `design.instrument`, which refuses an unknown kind or a setting out of range.

The [parts library](lib-parts.md) builds the same map from plain words in fewer lines. Start there, and come here for a join it does not have.

Table: Functions of instrument

| Function | What it does |
| --- | --- |
| [`instrument`](#instrument) | Starts an empty description: no parts, no joins, and a full strike at the highest velocity. |
| [`part`](#part) | Adds a part. |
| [`tuned`](#tuned) | Adds a resonator that sounds at a chosen multiple of the note, or that does not follow the note. |
| [`excite`](#excite) | Joins an exciter to one resonator, so that it strikes, rubs or blows it. |
| [`between`](#between) | Joins a valve to two columns of air, one on each side, as a reed sits between a mouth and a pipe. |
| [`tie`](#tie) | Ties two resonators together, so that each moves the other. |
| [`chest`](#chest) | Joins one exciter to several ports that share its pressure, as pipes share the wind in the chest of an organ. |
| [`unison`](#unison) | Joins one exciter to several ports that move together at the strike, as a piano hammer meets the three strings of a key. |
| [`bridge`](#bridge) | Rests the ends of several strings on one soundboard. |
| [`radiate`](#radiate) | Sends the sound of one part through a radiator, such as a wooden body, a bell or a room. |
| [`play`](#play) | Sets what a key does: which exciters start, how hard they work, and which parts are damped when the key lifts. |
| [`control`](#control) | Adds a knob to the card of the instrument. |
| [`move`](#move) | Describes how a knob moves one setting of one part. |
| [`shape`](#shape) | Describes a knob that travels along the vowels of a lane. |
| [`lane`](#lane) | Moves a vocal tract through vowels as a note sounds. |
| [`shapes`](#shapes) | Lays out vowels for a knob to travel along, evenly spaced from the bottom of the knob to the top. |
| [`chain`](#chain) | Sends the sound through several parts in a row, each into the next. |
| [`kit`](#kit) | Starts a kit: a description that holds a different instrument for each range of keys. |
| [`zone`](#zone) | Puts an instrument on a range of keys in a kit. |
| [`keys_for`](#keys-for) | Sets the range of keys the instrument is made for. |
| [`json`](#json) | Writes a value as JSON text, to keep or to read elsewhere. |

## instrument

```text
instrument(name)
```

Starts an empty description: no parts, no joins, and a full strike at the highest velocity.

Table: Parameters of instrument

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name of the instrument, shown on its card. |

Returns: (map) The description, with the lists `parts`, `joins`, `radiate`, `controls` and `lanes`, and the map `play`.

> **Note:** Set `i.gain` to make the whole instrument louder or softer. It is 1 when left out.

> **Note:** An instrument has at most 32 parts and seven knobs.

```spl alone
use "instrument"
let i = instrument("GLASS BAR")
say keys(i)
```

```result
["instrument", "parts", "joins", "radiate", "play", "controls", "lanes"]
```

See also: [`part`](lib-instrument.md#part), [`build`](lib-parts.md#build), [`design.instrument`](cmd-design.md#design-instrument).

## part

```text
part(i, id, kind, values, fitted)
```

Adds a part. A resonator added this way is tuned to the note played.

Table: Parameters of part

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The description that `instrument` returned. |
| `id` | string | A name of your own for the part, once in an instrument. The joins and the knobs use it. |
| `kind` | string | What the part is. Exciters: "hammer", "mallet", "plectrum", "bow", "reed", "lips", "jet", "slap", "wind". Resonators: "string.modes", "string.wave", "string.bridged", "bar", "tube", "bore", "drum", "plate". Radiators: "body", "bell", "pickup", "air", "room". |
| `values` | map | The settings of the part by name, such as `{speed: 5}`. An empty map keeps every default. |
| `fitted` | list | The names of settings that a fitting program may move to match a recording. An empty list leaves the part as written. |

Returns: (string) The id, so it can be kept and used in the joins.

```spl alone
use "instrument"
let i = instrument("VIBES")
part(i, "mallet", "mallet", {}, [])
part(i, "bar", "bar", {}, [])
excite(i, "mallet", "bar")
play(i, ["mallet"], ["bar"], 0.3, 1, 0.05)
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`tuned`](lib-instrument.md#tuned), [`excite`](lib-instrument.md#excite), [`design.instrument`](cmd-design.md#design-instrument).

## tuned

```text
tuned(i, id, kind, values, ratio)
```

Adds a resonator that sounds at a chosen multiple of the note, or that does not follow the note.

Table: Parameters of tuned

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The description that `instrument` returned. |
| `id` | string | A name of your own for the part, once in an instrument. The joins and the knobs use it. |
| `kind` | string | The kind of resonator, such as "tube", "tract", "duct" or "board". |
| `values` | map | The settings of the part by name, such as `{speed: 5}`. An empty map keeps every default. |
| `ratio` | number | The multiple of the pitch of the note: 1 the note, 2 an octave up, 1.5 a fifth up. 0 leaves the part at its own size, as for a soundboard or a mouth. |

Returns: (string) The id.

```spl alone
use "instrument"
let i = instrument("FIFTH PIPES")
part(i, "reed", "reed", {}, [])
part(i, "low", "tube", {}, [])
tuned(i, "high", "tube", {}, 1.5)
chest(i, "reed", ["low", "high"], [1, 1])
play(i, ["reed"], [], 0.5, 0.9, 0)
say i.parts[2]
```

```result
{id: "high", kind: "tube", set: {}, fit: [], tune: 1.5}
```

See also: [`part`](lib-instrument.md#part), [`chest`](lib-instrument.md#chest).

## excite

```text
excite(i, x, port)
```

Joins an exciter to one resonator, so that it strikes, rubs or blows it.

Table: Parameters of excite

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The description that `instrument` returned. |
| `x` | string | The id of the exciter. |
| `port` | string | The place on the resonator: its id for the first port, or the id, a dot and a number, such as "string.1". |

> **Note:** One port takes one exciter that solves against it, such as a hammer or a reed. A jet can join another exciter there.

```spl alone
use "instrument"
let i = instrument("BOWED BAR")
part(i, "bow", "bow", {}, [])
part(i, "bar", "bar", {}, [])
excite(i, "bow", "bar")
say i.joins
```

```result
[{excite: "bow", on: "bar"}]
```

See also: [`between`](lib-instrument.md#between), [`unison`](lib-instrument.md#unison), [`chest`](lib-instrument.md#chest).

## between

```text
between(i, x, up, down)
```

Joins a valve to two columns of air, one on each side, as a reed sits between a mouth and a pipe.

Table: Parameters of between

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The description that `instrument` returned. |
| `x` | string | The id of the valve: a "reed", "lips", "fold" or "folds" part. |
| `up` | string | The port on the side the breath comes from. |
| `down` | string | The port on the side the breath goes to. |

```spl alone
use "instrument"
let i = instrument("CLARINET")
part(i, "reed", "reed", {}, [])
tuned(i, "mouth", "duct", {radius: 0.012, length: 0.17}, 0)
part(i, "bore", "bore", {radius: 0.0075}, [])
part(i, "bell", "bell", {cutoff: 1500}, [])
between(i, "reed", "mouth", "bore")
radiate(i, "bore", "bell")
play(i, ["reed"], [], 0.5, 0.9, 0)
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`excite`](lib-instrument.md#excite), [`tuned`](lib-instrument.md#tuned).

## tie

```text
tie(i, a, b, area)
```

Ties two resonators together, so that each moves the other. No exciter is needed at the tie.

Table: Parameters of tie

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The description that `instrument` returned. |
| `a` | string | The port on the first resonator, such as "string.1" for the far end of a string. |
| `b` | string | The port on the second resonator. |
| `area` | number | The area of the piston between them, in square metres, such as 0.0015. A larger area ties them more tightly. |

```spl alone
use "instrument"
let i = instrument("SINGING STRING")
part(i, "hammer", "hammer", {}, [])
part(i, "string", "string.wave", {loss: 0.9995}, [])
tuned(i, "tract", "tract", {}, 0)
excite(i, "hammer", "string")
tie(i, "string.1", "tract", 0.0015)
play(i, ["hammer"], ["string"], 0.3, 1, 0.1)
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`bridge`](lib-instrument.md#bridge), [`lane`](lib-instrument.md#lane).

## chest

```text
chest(i, x, ports, areas)
```

Joins one exciter to several ports that share its pressure, as pipes share the wind in the chest of an organ.

Table: Parameters of chest

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The description that `instrument` returned. |
| `x` | string | The id of the exciter. |
| `ports` | list of strings | The ports it feeds. |
| `areas` | list of numbers | One area for each port. 1 suits a pipe. A string takes a small one, in square metres, such as 0.0001. |

```spl alone
use "instrument"
let i = instrument("TWO PIPES")
part(i, "lips", "lips", {}, [])
part(i, "a", "tube", {}, [])
tuned(i, "b", "tube", {}, 2)
chest(i, "lips", ["a", "b"], [1, 1])
play(i, ["lips"], [], 0.6, 0.9, 0)
say i.joins[0].common
```

```result
effort
```

See also: [`unison`](lib-instrument.md#unison), [`excite`](lib-instrument.md#excite).

## unison

```text
unison(i, x, ports)
```

Joins one exciter to several ports that move together at the strike, as a piano hammer meets the three strings of a key.

Table: Parameters of unison

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The description that `instrument` returned. |
| `x` | string | The id of the exciter. |
| `ports` | list of strings | The ports it strikes at once. |

```spl alone
use "instrument"
let i = instrument("TWO STRINGS")
part(i, "hammer", "hammer", {}, [])
part(i, "s1", "string.bridged", {detune: -1}, [])
part(i, "s2", "string.bridged", {detune: 1}, [])
tuned(i, "board", "board", {}, 0)
unison(i, "hammer", ["s1", "s2"])
bridge(i, "board", ["s1.1", "s2.1"])
play(i, ["hammer"], ["s1", "s2"], 0.2, 0.9, 0.05)
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`bridge`](lib-instrument.md#bridge), [`chest`](lib-instrument.md#chest).

## bridge

```text
bridge(i, board, strings)
```

Rests the ends of several strings on one soundboard. The strings pass their ring to each other through it.

Table: Parameters of bridge

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The description that `instrument` returned. |
| `board` | string | The id of a "board" part. |
| `strings` | list of strings | The port at the far end of each string, such as "s1.1". |

> **Note:** Use the kind "string.bridged" for strings that end on a board. A bridge takes at most 16.

```spl alone
use "instrument"
let i = instrument("BRIDGED PAIR")
tuned(i, "board", "board", {}, 0)
part(i, "s1", "string.bridged", {}, [])
part(i, "s2", "string.bridged", {detune: 1}, [])
bridge(i, "board", ["s1.1", "s2.1"])
say i.joins
```

```result
[{bridge: "board", strings: ["s1.1", "s2.1"]}]
```

See also: [`unison`](lib-instrument.md#unison), [`tie`](lib-instrument.md#tie).

## radiate

```text
radiate(i, r, to)
```

Sends the sound of one part through a radiator, such as a wooden body, a bell or a room.

Table: Parameters of radiate

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The description that `instrument` returned. |
| `r` | string | The id of the part that is heard. |
| `to` | string | The id of the radiator. |

```spl alone
use "instrument"
let i = instrument("PLUCKED BOX")
part(i, "pick", "plectrum", {}, [])
part(i, "string", "string.wave", {}, [])
part(i, "body", "body", {}, [])
excite(i, "pick", "string")
radiate(i, "string", "body")
play(i, ["pick"], ["string"], 0.3, 1, 0.05)
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`chain`](lib-instrument.md#chain), [`part`](lib-instrument.md#part).

## play

```text
play(i, exciters, dampers, soft, loud, release)
```

Sets what a key does: which exciters start, how hard they work, and which parts are damped when the key lifts.

Table: Parameters of play

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The description that `instrument` returned. |
| `exciters` | list of strings | The ids of the exciters that a note starts and stops. |
| `dampers` | list of strings | The ids of the resonators to damp after the key lifts. An empty list lets everything ring. |
| `soft` | number | The drive at the lowest velocity, 0 to 1. |
| `loud` | number | The drive at the highest velocity, usually 0.7 to 1. |
| `release` | number | How long after the key lifts the dampers fall, in seconds. |

> **Note:** A second call replaces the first.

```spl alone
use "instrument"
let i = instrument("HARP")
play(i, ["pick"], ["string"], 0.2, 0.9, 0.3)
say i.play
```

```result
{exciters: ["pick"], dampers: ["string"], soft: 0.2, loud: 0.9, release: 0.3}
```

See also: [`part`](lib-instrument.md#part), [`touch`](lib-parts.md#touch), [`damp_after`](lib-parts.md#damp-after).

## control

```text
control(i, name, tip, value, moves)
```

Adds a knob to the card of the instrument. One knob can move several settings at once.

Table: Parameters of control

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The description that `instrument` returned. |
| `name` | string | The name on the knob, up to eight letters. |
| `tip` | string | What the knob does, up to 79 letters. |
| `value` | number | Where the knob stands for the sound as written, 0 to 1. |
| `moves` | list | What it moves: results of `move`, or of `shape`. |

> **Note:** An instrument has at most seven knobs. On the card a knob stands at its middle for the value given here.

```spl alone
use "instrument"
let i = instrument("MARIMBA")
part(i, "mallet", "mallet", {}, [])
part(i, "bar", "bar", {}, [])
excite(i, "mallet", "bar")
play(i, ["mallet"], ["bar"], 0.3, 1, 0.1)
part(i, "room", "room", {}, [])
radiate(i, "bar", "room")
control(i, "ROOM", "How much of the room is heard", 0.3, [move("room", "mix", 0, 0.5, "linear")])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`move`](lib-instrument.md#move), [`shape`](lib-instrument.md#shape), [`knob`](lib-parts.md#knob).

## move

```text
move(p, param, lo, hi, curve)
```

Describes how a knob moves one setting of one part. Put the result in the list given to `control`.

Table: Parameters of move

| Parameter | Type | Description |
| --- | --- | --- |
| `p` | string | The id of the part. |
| `param` | string | The name of the setting, such as "loss" or "speed". |
| `lo` | number | The setting with the knob at the bottom, in its own unit. |
| `hi` | number | The setting with the knob at the top. It may be lower than `lo`. |
| `curve` | string | "linear" for even steps, or "exp" for even ratios, which suits a stiffness or a frequency. |

Returns: (map) The move, with `part`, `param`, `lo`, `hi` and `curve`.

```spl alone
use "instrument"
say move("hammer", "K", 1e8, 1e11, "exp")
```

```result
{part: "hammer", param: "K", lo: 100000000, hi: 100000000000, curve: "exp"}
```

See also: [`control`](lib-instrument.md#control), [`shape`](lib-instrument.md#shape).

## shape

```text
shape(name)
```

Describes a knob that travels along the vowels of a lane. Put the result in the list given to `control`.

Table: Parameters of shape

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name of a lane made with `shapes`. |

Returns: (map) The move, with the name of the lane.

```spl alone
use "instrument"
let i = instrument("TALKER")
shapes(i, "VOWEL", "tract", [[0, "AA", 0], [0, "IY", 0], [0, "UW", 0]])
control(i, "VOWEL", "From AH through EE to OO", 0, [shape("VOWEL")])
say i.controls[0].moves
```

```result
[{lane: "VOWEL"}]
```

See also: [`shapes`](lib-instrument.md#shapes), [`control`](lib-instrument.md#control).

## lane

```text
lane(i, name, p, points)
```

Moves a vocal tract through vowels as a note sounds.

Table: Parameters of lane

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The description that `instrument` returned. |
| `name` | string | A name for the lane. |
| `p` | string | The id of a "tract" part. |
| `points` | list | One list for each point: the time from the start of the note in seconds, the vowel, and how far the passage to the nose is open, in square metres. 0 shuts the nose. |

> **Note:** A vowel is a code: "AA" as in father, "EH" as in bed, "IY" as in see, "OW" as in go, "UW" as in too. A list of two numbers sets a shape between them.

```spl alone
use "instrument"
let i = instrument("REED VOICE")
part(i, "reed", "reed", {}, [])
tuned(i, "tract", "tract", {}, 0)
excite(i, "reed", "tract")
play(i, ["reed"], [], 0.6, 0.9, 0)
lane(i, "VOWEL", "tract", [[0, "UW", 0], [0.4, "AA", 0], [0.8, "IY", 0]])
design.instrument instrument=i
```

```result
song.tracks[0].kit[0].ops[0].type: was "TABLE", now "BUILT"
song.tracks[0].kit[0].ops[0].pos: was 85, now 64
song.tracks[0].kit[0].ops[0].cons: was 100, now 50
song.tracks[0].kit[0].ops[0].breath: was 0, now 50
and 3 more changes
```

See also: [`shapes`](lib-instrument.md#shapes), [`tuned`](lib-instrument.md#tuned).

## shapes

```text
shapes(i, name, p, points)
```

Lays out vowels for a knob to travel along, evenly spaced from the bottom of the knob to the top.

Table: Parameters of shapes

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The description that `instrument` returned. |
| `name` | string | The name of the lane, which `shape` uses. |
| `p` | string | The id of a "tract" part. |
| `points` | list | One list for each vowel: a time that is not used, the vowel, and the opening to the nose in square metres. |

```spl alone
use "instrument"
let i = instrument("VOWEL STRING")
shapes(i, "VOWEL", "tract", [[0, "AA", 0], [0, "EH", 0], [0, "IY", 0]])
say i.lanes[0].by
```

```result
control
```

See also: [`shape`](lib-instrument.md#shape), [`lane`](lib-instrument.md#lane).

## chain

```text
chain(i, ids)
```

Sends the sound through several parts in a row, each into the next.

Table: Parameters of chain

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The description that `instrument` returned. |
| `ids` | list of strings | The ids in order: the part that is heard, then the radiators. A list of one id adds nothing. |

```spl alone
use "instrument"
let i = instrument("BOX IN A ROOM")
chain(i, ["string", "body", "room"])
say i.radiate
```

```result
[{from: "string", to: "body"}, {from: "body", to: "room"}]
```

See also: [`radiate`](lib-instrument.md#radiate).

## kit

```text
kit(name)
```

Starts a kit: a description that holds a different instrument for each range of keys. It covers the drum notes, 35 to 81, at first.

Table: Parameters of kit

| Parameter | Type | Description |
| --- | --- | --- |
| `name` | string | The name of the kit. |

Returns: (map) The kit, with an empty list `zones`. Give it to `design.instrument` when the zones are in.

```spl alone
use "instrument"
let k = kit("TWO DRUMS")
say k.range
```

```result
[35, 81]
```

See also: [`zone`](lib-instrument.md#zone), [`design.instrument`](cmd-design.md#design-instrument).

## zone

```text
zone(k, lo, hi, inst, pitchHz)
```

Puts an instrument on a range of keys in a kit.

Table: Parameters of zone

| Parameter | Type | Description |
| --- | --- | --- |
| `k` | map | The kit that `kit` returned. |
| `lo` | whole number | The lowest key, a MIDI note. |
| `hi` | whole number | The highest key, a MIDI note. |
| `inst` | map | The instrument for those keys. |
| `pitchHz` | number | A fixed pitch in hertz for every key of the zone. 0 lets the instrument follow the keys. |

```spl alone
use "instrument"
let d = instrument("DRUM")
part(d, "mallet", "mallet", {}, [])
part(d, "head", "drum", {}, [])
excite(d, "mallet", "head")
play(d, ["mallet"], [], 0.3, 1, 0)
let k = kit("TWO DRUMS")
zone(k, 35, 40, d, 60)
zone(k, 41, 81, d, 0)
say len(k.zones)
```

```result
2
```

See also: [`kit`](lib-instrument.md#kit).

## keys_for

```text
keys_for(i, lo, hi)
```

Sets the range of keys the instrument is made for.

Table: Parameters of keys_for

| Parameter | Type | Description |
| --- | --- | --- |
| `i` | map | The description that `instrument` returned. |
| `lo` | whole number | The lowest key, a MIDI note. |
| `hi` | whole number | The highest key, a MIDI note. |

```spl alone
use "instrument"
let i = instrument("CELLO")
keys_for(i, 36, 76)
say i.range
```

```result
[36, 76]
```

See also: [`play`](lib-instrument.md#play), [`build`](lib-parts.md#build).

## json

```text
json(x)
```

Writes a value as JSON text, to keep or to read elsewhere.

Table: Parameters of json

| Parameter | Type | Description |
| --- | --- | --- |
| `x` | any value | A map, a list, a string, a number or `none`. |

Returns: (string) The JSON. `none` becomes `null`.

> **Note:** `design.instrument` takes the map itself, not this text.

```spl alone
use "instrument"
let i = instrument("BELL")
say json(i.play)
```

```result
{"exciters": [], "dampers": [], "soft": 0.3, "loud": 1, "release": 0}
```

See also: [`instrument`](lib-instrument.md#instrument), [`design.instrument`](cmd-design.md#design-instrument).

## Related topics

- [Models of instruments](../models.md)
- [The sound of a track](../sound.md)
