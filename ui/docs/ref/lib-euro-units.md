# The euro-units library

<!-- reference -->

The euro-units library holds the models of the engine as modules: a bow, a string, a reed, a wooden body, whole instruments, and a whole NEURON sound.

```text
use "euro-units"
```

It brings in [`euro`](lib-euro.md), and their functions work too.

`use "euro-systems"` brings this library with the others, and the examples here do that.

The jacks HEAD, HAIR, MOUTH, CONTACT, STRIKE, MOUNT, BRIDGE, END and AIR are joints. A cord between two joints is not a signal: each end feels the other, as a string feels a bow. A joint takes only a joint, and it can take several. The other jacks carry a voltage or a sound.

A rack with one of these plays as a NEURON sound. At most eight cords can go from these modules to the others, and eight the other way.

Table: Functions of euro-units

| Function | What it does |
| --- | --- |
| [`model`](#model) | Makes a module that is one of the models of the engine. |
| [`jacks`](#jacks) | Names the jacks of a module that `model` made. |
| [`bow`](#bow) | Hair and rosin on whatever it is joined to: a string, a bar, a bell. |
| [`hammer`](#hammer) | A mass thrown once a note at what HEAD is joined to. |
| [`reed`](#reed) | A reed, blown shut. |
| [`lips`](#lips) | A brass player's lips, blown open. |
| [`fold`](#fold) | One fold of a throat. |
| [`jet`](#jet) | A flute's air on an edge. |
| [`string`](#string) | A string from a thread to a rod. |
| [`body`](#body) | String, tube, bar, skin, plate, bell or room, of any size and material. |
| [`tube`](#tube) | Closed where it is blown, open at the far end. |
| [`wood`](#wood) | A violin's wood: hundreds of modes and the open strings on its bridge. |
| [`openstrings`](#openstrings) | A piano's strings with the pedal down, one set for the track. |
| [`crowd`](#crowd) | Many throats through one mouth. |
| [`doorstop`](#doorstop) | A sprung door stop: it sinks as it swings and climbs as it dies. |
| [`cello`](#cello) | The bowed cello whole. |
| [`anvil`](#anvil) | A bar to be struck or bowed, joined at CONTACT. |
| [`grand`](#grand) | A piano's string and hammer whole, one a note. |
| [`tine`](#tine) | An electric piano's tine whole, one a note. |
| [`clarinet`](#clarinet) | A clarinet whole: its breath, lip and reed are knobs with jacks. |
| [`trumpet`](#trumpet) | A trumpet whole: its breath and lips are knobs with jacks. |
| [`neural9`](#neural9) | A whole NEURON patch as one module. |

## model

```text
model(r, name, kind, depth, plus, minus)
```

Makes a module that is one of the models of the engine. Its knobs and its jacks are those of the model.

Table: Parameters of model

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |
| `kind` | string | The name of the model, such as "bow", "string" or "tube". |
| `depth` | whole number | How deep it is, in millimeters. |
| `plus` | whole number | The current it takes from +12 V, in milliamperes. |
| `minus` | whole number | The current it takes from -12 V, in milliamperes. |

Returns: (map) The module.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = model(r, "MY BOW", "bow", 30, 40, 40)
say m.name
```

```result
MY BOW
```

See also: [`design.model`](cmd-design.md#design-model), [`jacks`](lib-euro-units.md#jacks).

## jacks

```text
jacks(m, parts)
```

Names the jacks of a module that `model` made.

Table: Parameters of jacks

| Parameter | Type | Description |
| --- | --- | --- |
| `m` | map | The module that `module` or `unit` returned. |
| `parts` | map | The node of each jack by the name that you give it. A node is `i_` and an input, `o_` and an output, or `j_` or `k_` and a joint. |

Returns: (map) The jacks, by the same names.

```spl alone
use "euro-systems"
let r = eurorack("CASE", 1, 104)
let m = model(r, "MY BOW", "bow", 30, 40, 40)
say jacks(m, {force: "i_force", hair: "k_hair"})
```

```result
{force: {id: "mybow.i_force", port: 0}, hair: {id: "mybow.k_hair", port: 0}}
```

See also: [`model`](lib-euro-units.md#model), [`jack`](lib-racks.md#jack).

## bow

```text
bow(r, name)
```

Adds the module BOW. Hair and rosin on whatever it is joined to: a string, a bar, a bell. SPEED is the hand, FORCE its weight.

Table: Parameters of bow

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of bow

| In the map | On the panel | Direction |
| --- | --- | --- |
| `speed` | SPEED | In |
| `force` | FORCE | In |
| `rosin` | ROSIN | In |
| `grain` | GRAIN | In |
| `attack` | ATTACK | In |
| `release` | RELEASE | In |
| `touch` | TOUCH | In |
| `force_out` | FORCE | Out |
| `hair` | HAIR | Joint |

Table: Knobs of bow

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| SPEED | `i_speed` `v` | -1.5 to 1.5 | 0.22 | -1.5 to 1.5 |
| FORCE | `i_force` `v` | 0 to 6 | 1 | 0 to 6 N |
| ROSIN | `i_rosin` `v` | 0 to 1 | 0.7 | 0 to 100 % |
| GRAIN | `i_grain` `v` | 0 to 1 | 0.02 | 0 to 100 % |
| ATTACK | `i_attack` `v` | 0.001 to 5 | 0.03 | 0.001 to 5 s |
| RELEASE | `i_release` `v` | 0.002 to 5 | 0.05 | 0.002 to 5 s |
| TOUCH | `i_touch` `v` | 0 to 1 | 0.7 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let b = bow(r, "BOW")
let s = string(r, "STRING")
let w = wood(r, "WOOD")
let way = output2(r, "OUTPUT")
cords([[b.hair, s.contact], [s.bridge, w.bridge], [w.sound, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## hammer

```text
hammer(r, name)
```

Adds the module HAMMER. A mass thrown once a note at what HEAD is joined to. HARDNESS goes from felt to steel.

Table: Parameters of hammer

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of hammer

| In the map | On the panel | Direction |
| --- | --- | --- |
| `speed` | SPEED | In |
| `hardness` | HARDNESS | In |
| `mass` | MASS | In |
| `felt` | FELT | In |
| `force` | FORCE | Out |
| `head` | HEAD | Joint |

Table: Knobs of hammer

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| SPEED | `i_speed` `v` | 0.1 to 12 | 4 | 0.1 to 12 |
| HARDNESS | `i_hardness` `v` | 100000 to 100000000000 | 400000000 | 100000 to 100000000000 |
| MASS | `i_mass` `v` | 0.3 to 300 | 8 | 0.3 to 300 g |
| FELT | `i_felt` `v` | 0 to 1 | 0.2 | 0 to 1 |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let h = hammer(r, "HAMMER")
let b = body(r, "BODY")
let way = output2(r, "OUTPUT")
cords([[h.head, b.strike], [b.sound, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## reed

```text
reed(r, name)
```

Adds the module REED. A reed, blown shut. Join MOUTH to a TUBE, or to a STRING to have a cello blown by a clarinet's reed.

Table: Parameters of reed

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of reed

| In the map | On the panel | Direction |
| --- | --- | --- |
| `breath` | BREATH | In |
| `tune` | TUNE | In |
| `opening` | OPENING | In |
| `grip` | GRIP | In |
| `attack` | ATTACK | In |
| `release` | RELEASE | In |
| `noise` | NOISE | In |
| `touch` | TOUCH | In |
| `flow` | FLOW | Out |
| `gap` | GAP | Out |
| `mouth` | MOUTH | Joint |

Table: Knobs of reed

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| BREATH | `i_breath` `v` | 0 to 1.5 | 0.62 | 0 to 1.5 |
| TUNE | `i_tune` `v` | -48 to 48 | 0 | -48 to 48 st |
| OPENING | `i_opening` `v` | 0.1 to 4 | 1 | 0.1 to 4 x |
| GRIP | `i_grip` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| ATTACK | `i_attack` `v` | 0.001 to 5 | 0.03 | 0.001 to 5 s |
| RELEASE | `i_release` `v` | 0.002 to 5 | 0.06 | 0.002 to 5 s |
| NOISE | `i_noise` `v` | 0 to 1 | 0.05 | 0 to 100 % |
| TOUCH | `i_touch` `v` | 0 to 1 | 0.5 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let p = reed(r, "REED")
let t = tube(r, "TUBE")
let way = output2(r, "OUTPUT")
cords([[p.mouth, t.mouth], [t.bell_out, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## lips

```text
lips(r, name)
```

Adds the module LIPS. A brass player's lips, blown open. TUNE sits them on a partial of what they are joined to.

Table: Parameters of lips

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of lips

| In the map | On the panel | Direction |
| --- | --- | --- |
| `breath` | BREATH | In |
| `tune` | TUNE | In |
| `opening` | OPENING | In |
| `grip` | GRIP | In |
| `attack` | ATTACK | In |
| `release` | RELEASE | In |
| `noise` | NOISE | In |
| `touch` | TOUCH | In |
| `flow` | FLOW | Out |
| `gap` | GAP | Out |
| `mouth` | MOUTH | Joint |

Table: Knobs of lips

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| BREATH | `i_breath` `v` | 0 to 1.5 | 0.55 | 0 to 1.5 |
| TUNE | `i_tune` `v` | -48 to 48 | 0 | -48 to 48 st |
| OPENING | `i_opening` `v` | 0.1 to 4 | 1 | 0.1 to 4 x |
| GRIP | `i_grip` `v` | 0 to 1 | 0.4 | 0 to 100 % |
| ATTACK | `i_attack` `v` | 0.001 to 5 | 0.03 | 0.001 to 5 s |
| RELEASE | `i_release` `v` | 0.002 to 5 | 0.06 | 0.002 to 5 s |
| NOISE | `i_noise` `v` | 0 to 1 | 0.05 | 0 to 100 % |
| TOUCH | `i_touch` `v` | 0 to 1 | 0.5 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let p = lips(r, "LIPS")
let t = tube(r, "TUBE")
let way = output2(r, "OUTPUT")
cords([[p.mouth, t.mouth], [t.bell_out, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## fold

```text
fold(r, name)
```

Adds the module FOLD. One fold of a throat. It sings at its own pitch whatever it is joined to, so two on one TUBE make two voices.

Table: Parameters of fold

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of fold

| In the map | On the panel | Direction |
| --- | --- | --- |
| `breath` | BREATH | In |
| `tune` | TUNE | In |
| `opening` | OPENING | In |
| `grip` | GRIP | In |
| `attack` | ATTACK | In |
| `release` | RELEASE | In |
| `noise` | NOISE | In |
| `touch` | TOUCH | In |
| `flow` | FLOW | Out |
| `gap` | GAP | Out |
| `mouth` | MOUTH | Joint |

Table: Knobs of fold

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| BREATH | `i_breath` `v` | 0 to 1.5 | 0.6 | 0 to 1.5 |
| TUNE | `i_tune` `v` | -48 to 48 | 0 | -48 to 48 st |
| OPENING | `i_opening` `v` | 0.1 to 4 | 1 | 0.1 to 4 x |
| GRIP | `i_grip` `v` | 0 to 1 | 0.3 | 0 to 100 % |
| ATTACK | `i_attack` `v` | 0.001 to 5 | 0.03 | 0.001 to 5 s |
| RELEASE | `i_release` `v` | 0.002 to 5 | 0.06 | 0.002 to 5 s |
| NOISE | `i_noise` `v` | 0 to 1 | 0.05 | 0 to 100 % |
| TOUCH | `i_touch` `v` | 0 to 1 | 0.5 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let p = fold(r, "FOLD")
let t = tube(r, "TUBE")
let way = output2(r, "OUTPUT")
cords([[p.mouth, t.mouth], [t.bell_out, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## jet

```text
jet(r, name)
```

Adds the module JET. A flute's air on an edge. TRAVEL is how long it takes to cross, which picks the register.

Table: Parameters of jet

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of jet

| In the map | On the panel | Direction |
| --- | --- | --- |
| `breath` | BREATH | In |
| `tune` | TUNE | In |
| `travel` | TRAVEL | In |
| `attack` | ATTACK | In |
| `release` | RELEASE | In |
| `noise` | NOISE | In |
| `touch` | TOUCH | In |
| `push` | PUSH | Out |
| `mouth` | MOUTH | Joint |

Table: Knobs of jet

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| BREATH | `i_breath` `v` | 0 to 1.5 | 0.5 | 0 to 1.5 |
| TUNE | `i_tune` `v` | -48 to 48 | 0 | -48 to 48 st |
| TRAVEL | `i_travel` `v` | 0.1 to 1 | 0.6 | 10 to 100 % |
| ATTACK | `i_attack` `v` | 0.001 to 5 | 0.04 | 0.001 to 5 s |
| RELEASE | `i_release` `v` | 0.002 to 5 | 0.05 | 0.002 to 5 s |
| NOISE | `i_noise` `v` | 0 to 1 | 0.1 | 0 to 100 % |
| TOUCH | `i_touch` `v` | 0 to 1 | 0.5 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let p = jet(r, "JET")
let t = tube(r, "TUBE")
let way = output2(r, "OUTPUT")
cords([[p.mouth, t.mouth], [t.bell_out, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## string

```text
string(r, name)
```

Adds the module STRING. A string from a thread to a rod. Join a HAMMER, a BOW or a REED to CONTACT, and BRIDGE OUT to a BODY or WOOD.

Table: Parameters of string

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of string

| In the map | On the panel | Direction |
| --- | --- | --- |
| `push` | PUSH | In |
| `tune` | TUNE | In |
| `decay` | DECAY | In |
| `bright` | BRIGHT | In |
| `stiffness` | STIFFNESS | In |
| `place` | PLACE | In |
| `weight` | WEIGHT | In |
| `damp` | DAMP | In |
| `bridge_out` | BRIDGE OUT | Out |
| `contact_out` | CONTACT | Out |
| `contact` | CONTACT | Joint |
| `bridge` | BRIDGE | Joint |

Table: Knobs of string

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `i_tune` `v` | -48 to 48 | 0 | -48 to 48 st |
| DECAY | `i_decay` `v` | 0.05 to 30 | 4 | 0.05 to 30 s |
| BRIGHT | `i_bright` `v` | 0 to 1 | 0.6 | 0 to 100 % |
| STIFFNESS | `i_stiffness` `v` | 0.000001 to 0.02 | 0.0001 | 0.0001 to 2 % |
| PLACE | `i_place` `v` | 0.02 to 0.98 | 0.13 | 2 to 98 % |
| WEIGHT | `i_weight` `v` | 0.05 to 20 | 0.4 | 0.05 to 20 |
| DAMP | `i_damp` `v` | 0 to 1 | 0.3 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let h = hammer(r, "HAMMER")
let s = string(r, "STRING")
let way = output2(r, "OUTPUT")
cords([[h.head, s.contact], [s.bridge_out, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## body

```text
body(r, name)
```

Adds the module BODY. String, tube, bar, skin, plate, bell or room, of any size and material. STRIKE it, or MOUNT something on it.

Table: Parameters of body

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of body

| In the map | On the panel | Direction |
| --- | --- | --- |
| `push` | PUSH | In |
| `tune` | TUNE | In |
| `follow` | FOLLOW | In |
| `size` | SIZE | In |
| `material` | MATERIAL | In |
| `shape` | SHAPE | In |
| `place` | PLACE | In |
| `decay` | DECAY | In |
| `damp` | DAMP | In |
| `sound` | SOUND | Out |
| `rim` | RIM | Out |
| `strike` | STRIKE | Joint |
| `mount` | MOUNT | Joint |

Table: Knobs of body

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `i_tune` `v` | -48 to 48 | 0 | -48 to 48 st |
| FOLLOW | `i_follow` `v` | 0 to 1 | 1 | 0 to 100 % |
| SIZE | `i_size` `v` | 0.25 to 8 | 1 | 0.25 to 8 x |
| MATERIAL | `i_material` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| SHAPE | `i_shape` `v` | 0 to 6 | 3 | 0 to 6 |
| PLACE | `i_place` `v` | 0 to 1 | 0.35 | 0 to 100 % |
| DECAY | `i_decay` `v` | 0.03 to 30 | 1.5 | 0.03 to 30 s |
| DAMP | `i_damp` `v` | 0 to 1 | 0 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let h = hammer(r, "HAMMER")
let b = body(r, "BODY")
let way = output2(r, "OUTPUT")
cords([[h.head, b.strike], [b.sound, way.in1]])
turn("BODY", "i_decay", "v", 2)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## tube

```text
tube(r, name)
```

Adds the module TUBE. Closed where it is blown, open at the far end. Join a REED, LIPS or a FOLD to MOUTH.

Table: Parameters of tube

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of tube

| In the map | On the panel | Direction |
| --- | --- | --- |
| `blow` | BLOW | In |
| `tune` | TUNE | In |
| `size` | SIZE | In |
| `cone` | CONE | In |
| `loss` | LOSS | In |
| `bell` | BELL | In |
| `bell_out` | BELL | Out |
| `mouth_out` | MOUTH | Out |
| `mouth` | MOUTH | Joint |

Table: Knobs of tube

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| BLOW | `i_blow` `v` | -1 to 1 | 0 | -100 to 100 % |
| TUNE | `i_tune` `v` | -48 to 48 | 0 | -48 to 48 st |
| SIZE | `i_size` `v` | 0.25 to 4 | 1 | 0.25 to 4 x |
| CONE | `i_cone` `v` | 0 to 1 | 0 | 0 to 100 % |
| LOSS | `i_loss` `v` | 0 to 1 | 0.2 | 0 to 100 % |
| BELL | `i_bell` `v` | 0 to 1 | 0.5 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let p = reed(r, "REED")
let t = tube(r, "TUBE")
let way = output2(r, "OUTPUT")
cords([[p.mouth, t.mouth], [t.bell_out, way.in1]])
turn("TUBE", "i_cone", "v", 1)
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## wood

```text
wood(r, name)
```

Adds the module WOOD. A violin's wood: hundreds of modes and the open strings on its bridge. Join a STRING to BRIDGE, or send a sound to PUSH.

Table: Parameters of wood

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of wood

| In the map | On the panel | Direction |
| --- | --- | --- |
| `push` | PUSH | In |
| `amount` | AMOUNT | In |
| `strings` | STRINGS | In |
| `size` | SIZE | In |
| `heard` | HEARD | In |
| `sound` | SOUND | Out |
| `other` | OTHER | Out |
| `bridge` | BRIDGE | Joint |

Table: Knobs of wood

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| AMOUNT | `i_amount` `v` | 0 to 2 | 1 | 0 to 2 |
| STRINGS | `i_strings` `v` | 0 to 1 | 0 | 0 to 100 % |
| SIZE | `i_size` `v` | 0.25 to 4 | 1 | 0.25 to 4 x |
| HEARD | `i_heard` `v` | 0 to 1 | 1 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let w = wood(r, "WOOD")
let way = output2(r, "OUTPUT")
cords([[osc.saw, w.push], [w.sound, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## openstrings

```text
openstrings(r, name)
```

Adds the module OPEN STRINGS. A piano's strings with the pedal down, one set for the track. They ring with whatever comes in at PUSH.

Table: Parameters of openstrings

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of openstrings

| In the map | On the panel | Direction |
| --- | --- | --- |
| `push` | PUSH | In |
| `tune` | TUNE | In |
| `pedal` | PEDAL | In |
| `decay` | DECAY | In |
| `bright` | BRIGHT | In |
| `sound` | SOUND | Out |
| `other` | OTHER | Out |
| `bridge` | BRIDGE | Joint |

Table: Knobs of openstrings

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `i_tune` `v` | -12 to 12 | 0 | -12 to 12 st |
| PEDAL | `i_pedal` `v` | 0 to 1 | 1 | 0 to 100 % |
| DECAY | `i_decay` `v` | 0.2 to 30 | 9 | 0.2 to 30 s |
| BRIGHT | `i_bright` `v` | 0 to 1 | 0.6 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let osc = oscillator(r, "OSC", 1)
let s = openstrings(r, "STRINGS")
let way = output2(r, "OUTPUT")
cords([[osc.saw, s.push], [s.sound, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## crowd

```text
crowd(r, name)
```

Adds the module CROWD. Many throats through one mouth. SHOUT is how loud, so an envelope there makes them cheer.

Table: Parameters of crowd

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of crowd

| In the map | On the panel | Direction |
| --- | --- | --- |
| `shout` | SHOUT | In |
| `people` | PEOPLE | In |
| `spread` | SPREAD | In |
| `vowel` | VOWEL | In |
| `rough` | ROUGH | In |
| `swell` | SWELL | In |
| `sound` | SOUND | Out |
| `air` | AIR | Joint |

Table: Knobs of crowd

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| SHOUT | `i_shout` `v` | 0 to 2 | 1 | 0 to 2 |
| PEOPLE | `i_people` `v` | 1 to 24 | 12 | 1 to 24 |
| SPREAD | `i_spread` `v` | 0 to 1 | 0.4 | 0 to 100 % |
| VOWEL | `i_vowel` `v` | 0 to 1 | 0.1 | 0 to 100 % |
| ROUGH | `i_rough` `v` | 0 to 1 | 0.3 | 0 to 100 % |
| SWELL | `i_swell` `v` | 0.005 to 2 | 0.05 | 0.005 to 2 s |
| SAY | `i_say` `v` | 0 to 12 | 0 | 0 to 12 |
| TOGETHER | `i_together` `v` | 0 to 1 | 0 | 0 to 100 % |
| ROAR | `i_roar` `v` | 0 to 1 | 0.25 | 0 to 100 % |
| HEAVE | `i_heave` `v` | 0 to 1 | 0.4 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let e = envelope(r, "ENV")
let c = crowd(r, "CROWD")
let way = output2(r, "OUTPUT")
cords([[e.out, c.shout], [c.sound, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## doorstop

```text
doorstop(r, name)
```

Adds the module DOOR STOP. A sprung door stop: it sinks as it swings and climbs as it dies. Join a HAMMER to END.

Table: Parameters of doorstop

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of doorstop

| In the map | On the panel | Direction |
| --- | --- | --- |
| `push` | PUSH | In |
| `tune` | TUNE | In |
| `decay` | DECAY | In |
| `sag` | SAG | In |
| `sound` | SOUND | Out |
| `end` | END | Joint |

Table: Knobs of doorstop

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `i_tune` `v` | -48 to 48 | -24 | -48 to 48 st |
| DECAY | `i_decay` `v` | 0.05 to 10 | 1.5 | 0.05 to 10 s |
| SAG | `i_sag` `v` | 0 to 1 | 0.3 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let h = hammer(r, "HAMMER")
let d = doorstop(r, "DOOR STOP")
let way = output2(r, "OUTPUT")
cords([[h.head, d["end"]], [d.sound, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## cello

```text
cello(r, name)
```

Adds the module CELLO. The bowed cello whole. BRIDGE OUT goes to WOOD, CONTACT takes a REED in place of its bow.

Table: Parameters of cello

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of cello

| In the map | On the panel | Direction |
| --- | --- | --- |
| `push` | PUSH | In |
| `tune` | TUNE | In |
| `speed` | SPEED | In |
| `bow` | BOW | In |
| `place` | PLACE | In |
| `damp` | DAMP | In |
| `attack` | ATTACK | In |
| `release` | RELEASE | In |
| `sound` | SOUND | Out |
| `other` | OTHER | Out |
| `contact` | CONTACT | Joint |
| `bridge` | BRIDGE | Joint |

Table: Knobs of cello

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `i_tune` `v` | -48 to 48 | 0 | -48 to 48 st |
| SPEED | `i_speed` `v` | 0 to 1 | 0 | 0 to 100 % |
| BOW | `i_bow` `v` | 0 to 1 | 0.5039 | 0 to 100 % |
| PLACE | `i_place` `v` | 0 to 1 | 0.315 | 0 to 100 % |
| DAMP | `i_damp` `v` | 0 to 1 | 0.4 | 0 to 100 % |
| ATTACK | `i_attack` `v` | 0.0005 to 10 | 0.003 | 0.0005 to 10 s |
| RELEASE | `i_release` `v` | 0.002 to 20 | 0.2 | 0.002 to 20 s |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let c = cello(r, "CELLO")
let way = output2(r, "OUTPUT")
cords([[c.sound, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## anvil

```text
anvil(r, name)
```

Adds the module ANVIL. A bar to be struck or bowed, joined at CONTACT.

Table: Parameters of anvil

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of anvil

| In the map | On the panel | Direction |
| --- | --- | --- |
| `tune` | TUNE | In |
| `mass` | MASS | In |
| `strike` | STRIKE | In |
| `t60` | T60 | In |
| `sound` | SOUND | Out |
| `contact` | CONTACT | Joint |

Table: Knobs of anvil

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `i_tune` `v` | -48 to 48 | 0 | -48 to 48 st |
| MASS | `i_mass` `v` | 0.02 to 2 | 0.15 | 0.02 to 2 kg |
| STRIKE | `i_strike` `v` | 0.05 to 0.5 | 0.4 | 0.05 to 0.5 of L |
| T60 | `i_t60` `v` | 0.1 to 20 | 2.5 | 0.1 to 20 s |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let h = hammer(r, "HAMMER")
let a = anvil(r, "ANVIL")
let way = output2(r, "OUTPUT")
cords([[h.head, a.contact], [a.sound, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## grand

```text
grand(r, name)
```

Adds the module GRAND. A piano's string and hammer whole, one a note.

Table: Parameters of grand

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of grand

| In the map | On the panel | Direction |
| --- | --- | --- |
| `push` | PUSH | In |
| `tune` | TUNE | In |
| `hammer` | HAMMER | In |
| `place` | PLACE | In |
| `stiff` | STIFF | In |
| `decay` | DECAY | In |
| `noise` | NOISE | In |
| `sound` | SOUND | Out |
| `other` | OTHER | Out |

Table: Knobs of grand

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `i_tune` `v` | -48 to 48 | 0 | -48 to 48 st |
| HAMMER | `i_hammer` `v` | 0 to 1 | 0.5039 | 0 to 100 % |
| PLACE | `i_place` `v` | 0 to 1 | 0.5039 | 0 to 100 % |
| STIFF | `i_stiff` `v` | 0 to 1 | 0.5039 | 0 to 100 % |
| DECAY | `i_decay` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| NOISE | `i_noise` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| OUT_OF_TUN | `i_out_of_tune` `v` | 0 to 1 | 0 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let p = grand(r, "GRAND")
let way = output2(r, "OUTPUT")
cords([[p.sound, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## tine

```text
tine(r, name)
```

Adds the module TINE. An electric piano's tine whole, one a note.

Table: Parameters of tine

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of tine

| In the map | On the panel | Direction |
| --- | --- | --- |
| `push` | PUSH | In |
| `tune` | TUNE | In |
| `hammer` | HAMMER | In |
| `place` | PLACE | In |
| `pickup` | PICKUP | In |
| `decay` | DECAY | In |
| `noise` | NOISE | In |
| `tremolo` | TREMOLO | In |
| `sound` | SOUND | Out |
| `other` | OTHER | Out |

Table: Knobs of tine

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `i_tune` `v` | -48 to 48 | 0 | -48 to 48 st |
| HAMMER | `i_hammer` `v` | 0 to 1 | 0.5039 | 0 to 100 % |
| PLACE | `i_place` `v` | 0 to 1 | 0.5039 | 0 to 100 % |
| PICKUP | `i_pickup` `v` | 0 to 1 | 0.5039 | 0 to 100 % |
| DECAY | `i_decay` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| NOISE | `i_noise` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| TREMOLO | `i_tremolo` `v` | 0 to 1 | 0 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let p = tine(r, "TINE")
let way = output2(r, "OUTPUT")
cords([[p.sound, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## clarinet

```text
clarinet(r, name)
```

Adds the module CLARINET. A clarinet whole: its breath, lip and reed are knobs with jacks.

Table: Parameters of clarinet

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of clarinet

| In the map | On the panel | Direction |
| --- | --- | --- |
| `push` | PUSH | In |
| `tune` | TUNE | In |
| `breath` | BREATH | In |
| `lip` | LIP | In |
| `reed` | REED | In |
| `tongue` | TONGUE | In |
| `noise` | NOISE | In |
| `growl` | GROWL | In |
| `throat` | THROAT | In |
| `flutter` | FLUTTER | In |
| `sound` | SOUND | Out |
| `other` | OTHER | Out |

Table: Knobs of clarinet

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `i_tune` `v` | -48 to 48 | 0 | -48 to 48 st |
| BREATH | `i_breath` `v` | 0 to 1 | 0.8189 | 0 to 100 % |
| LIP | `i_lip` `v` | 0 to 1 | 0.315 | 0 to 100 % |
| REED | `i_reed` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| TONGUE | `i_tongue` `v` | 0 to 1 | 0.6 | 0 to 100 % |
| NOISE | `i_noise` `v` | 0 to 1 | 0.08 | 0 to 100 % |
| GROWL | `i_growl` `v` | 0 to 1 | 0 | 0 to 100 % |
| THROAT | `i_throat` `v` | 0 to 1 | 0.315 | 0 to 100 % |
| FLUTTER | `i_flutter` `v` | 0 to 1 | 0 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let p = clarinet(r, "CLARINET")
let way = output2(r, "OUTPUT")
cords([[p.sound, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## trumpet

```text
trumpet(r, name)
```

Adds the module TRUMPET. A trumpet whole: its breath and lips are knobs with jacks.

Table: Parameters of trumpet

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of trumpet

| In the map | On the panel | Direction |
| --- | --- | --- |
| `push` | PUSH | In |
| `tune` | TUNE | In |
| `breath` | BREATH | In |
| `lip` | LIP | In |
| `valve` | VALVE | In |
| `brass` | BRASS | In |
| `mute` | MUTE | In |
| `tongue` | TONGUE | In |
| `flutter` | FLUTTER | In |
| `growl` | GROWL | In |
| `sound` | SOUND | Out |
| `other` | OTHER | Out |

Table: Knobs of trumpet

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| TUNE | `i_tune` `v` | -48 to 48 | 0 | -48 to 48 st |
| BREATH | `i_breath` `v` | 0 to 1 | 0.7087 | 0 to 100 % |
| LIP | `i_lip` `v` | 0 to 1 | 0.5039 | 0 to 100 % |
| VALVE | `i_valve` `v` | 0 to 1 | 0 | 0 to 100 % |
| BRASS | `i_brass` `v` | 0 to 1 | 0.5 | 0 to 100 % |
| MUTE | `i_mute` `v` | 0 to 1 | 0 | 0 to 100 % |
| TONGUE | `i_tongue` `v` | 0 to 1 | 0.7 | 0 to 100 % |
| FLUTTER | `i_flutter` `v` | 0 to 1 | 0 | 0 to 100 % |
| PLAYERS | `i_players` `v` | 0 to 1 | 0 | 0 to 100 % |
| GROWL | `i_growl` `v` | 0 to 1 | 0 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let p = trumpet(r, "TRUMPET")
let way = output2(r, "OUTPUT")
cords([[p.sound, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## neural9

```text
neural9(r, name)
```

Adds the module NEURAL. A whole NEURON patch as one module. PATCH picks it; X, Y and Z are its three knobs, IN what goes into it.

Table: Parameters of neural9

| Parameter | Type | Description |
| --- | --- | --- |
| `r` | map | The rack that `rack` or `eurorack` returned. |
| `name` | string | The name on the faceplate, once in a rack. The names of the nodes start with it. |

Returns: a map of its jacks.

Table: Jacks of neural9

| In the map | On the panel | Direction |
| --- | --- | --- |
| `in` | IN | In |
| `tune` | TUNE | In |
| `x` | X | In |
| `y` | Y | In |
| `z` | Z | In |
| `sound` | SOUND | Out |
| `other` | OTHER | Out |

Table: Knobs of neural9

| Knob | Node and setting | Range | Start | On the panel |
| --- | --- | --- | --- | --- |
| PATCH | `model` `patch` | 0 to 8 | 0 | 0 BOWED STRING, 1 REED CELLO, 2 CROWD PIANO, 3 GROWING DRUM, 4 DOUBLE VOICE, 5 GONG LION, 6 EIGHT CORNERS, 7 PLAIN, 8 CELLO IN WOOD |
| TUNE | `i_tune` `v` | -48 to 48 | 0 | -48 to 48 st |
| X | `i_x` `v` | 0 to 1 | 0 | 0 to 100 % |
| Y | `i_y` `v` | 0 to 1 | 0 | 0 to 100 % |
| Z | `i_z` `v` | 0 to 1 | 0 | 0 to 100 % |

```spl alone
use "euro-systems"
track.select track=2
let r = eurorack("CASE", 1, 104)
let n = neural9(r, "NEURAL")
let way = output2(r, "OUTPUT")
cords([[n.sound, way.in1]])
play(r, 300)
```

```result
song.tracks[2].patch.filter: was 1, now 0
song.tracks[2].patch.ops[0].env.a: was 2, now 1
song.tracks[2].patch.ops[0].env.s: was 80, now 100
song.tracks[2].patch.ops[0].table: was "BASICS", now "CASE"
and 4 more changes
```

## Related topics

- [Modular racks](../racks.md)
- [Models of instruments](../models.md)
