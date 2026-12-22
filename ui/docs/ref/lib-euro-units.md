# The euro-units library

<!-- reference -->

EURORACK modules that are the engine's models: a bow, a string, a reed, a wooden body, and a whole Neural 9 patch as one.

```text
use "euro-units"
```

It brings in [`euro`](lib-euro.md), and their functions work too.

Table: Functions of euro-units

| Function | What it does |
| --- | --- |
| [`model`](#model) | A module that is the model KIND, its knobs and jacks the model's own (os/core/rack-net.js). |
| [`jacks`](#jacks) | Its jacks by name: PARTS says which node each one is ({force: "i_force", hair: "k_hair"}). |
| [`bow`](#bow) | @module EURO BOW Hair and rosin on whatever it is joined to: a string, a bar, a bell. |
| [`hammer`](#hammer) | @module EURO HAMMER A mass thrown once a note at what HEAD is joined to. |
| [`reed`](#reed) | @module EURO REED A reed, blown shut. |
| [`lips`](#lips) | @module EURO LIPS A brass player's lips, blown open. |
| [`fold`](#fold) | @module EURO FOLD One fold of a throat. |
| [`jet`](#jet) | @module EURO JET A flute's air on an edge. |
| [`string`](#string) | @module EURO STRING A string from a thread to a rod. |
| [`body`](#body) | @module EURO BODY String, tube, bar, skin, plate, bell or room, of any size and material. |
| [`tube`](#tube) | @module EURO TUBE Closed where it is blown, open at the far end. |
| [`wood`](#wood) | @module EURO WOOD A violin's wood: hundreds of modes and the open strings on its bridge. |
| [`openstrings`](#openstrings) | @module EURO OPEN STRINGS A piano's strings with the pedal down, one set for the track. |
| [`crowd`](#crowd) | @module EURO CROWD Many throats through one mouth. |
| [`doorstop`](#doorstop) | @module EURO DOOR STOP A sprung door stop: it sinks as it swings and climbs as it dies. |
| [`cello`](#cello) | @module EURO CELLO The bowed cello whole. |
| [`anvil`](#anvil) | @module EURO ANVIL A bar to be struck or bowed, joined at CONTACT. |
| [`grand`](#grand) | @module EURO GRAND A piano's string and hammer whole, one a note. |
| [`tine`](#tine) | @module EURO TINE An electric piano's tine whole, one a note. |
| [`clarinet`](#clarinet) | @module EURO CLARINET A clarinet whole: its breath, lip and reed are knobs with jacks. |
| [`trumpet`](#trumpet) | @module EURO TRUMPET A trumpet whole: its breath and lips are knobs with jacks. |
| [`neural9`](#neural9) | @module EURO NEURAL A whole Neural 9 patch as one module. |

## model

```text
model(r, name, kind, depth, plus, minus)
```

A module that is the model KIND, its knobs and jacks the model's own (os/core/rack-net.js).

Table: Parameters of model

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `kind` |  |  |
| `depth` |  |  |
| `plus` |  |  |
| `minus` |  |  |

## jacks

```text
jacks(m, parts)
```

Its jacks by name: PARTS says which node each one is ({force: "i_force", hair: "k_hair"}).

Table: Parameters of jacks

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `parts` |  |  |

## bow

```text
bow(r, name)
```

@module EURO BOW Hair and rosin on whatever it is joined to: a string, a bar, a bell. SPEED is the hand, FORCE its weight.

Table: Parameters of bow

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## hammer

```text
hammer(r, name)
```

@module EURO HAMMER A mass thrown once a note at what HEAD is joined to. HARDNESS goes from felt to steel.

Table: Parameters of hammer

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## reed

```text
reed(r, name)
```

@module EURO REED A reed, blown shut. Join MOUTH to a TUBE, or to a STRING to have a cello blown by a clarinet's reed.

Table: Parameters of reed

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## lips

```text
lips(r, name)
```

@module EURO LIPS A brass player's lips, blown open. TUNE sits them on a partial of what they are joined to.

Table: Parameters of lips

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## fold

```text
fold(r, name)
```

@module EURO FOLD One fold of a throat. It sings at its own pitch whatever it is joined to, so two on one TUBE make two voices.

Table: Parameters of fold

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## jet

```text
jet(r, name)
```

@module EURO JET A flute's air on an edge. TRAVEL is how long it takes to cross, which picks the register.

Table: Parameters of jet

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## string

```text
string(r, name)
```

@module EURO STRING A string from a thread to a rod. Join a HAMMER, a BOW or a REED to CONTACT, and BRIDGE OUT to a BODY or WOOD.

Table: Parameters of string

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## body

```text
body(r, name)
```

@module EURO BODY String, tube, bar, skin, plate, bell or room, of any size and material. STRIKE it, or MOUNT something on it.

Table: Parameters of body

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## tube

```text
tube(r, name)
```

@module EURO TUBE Closed where it is blown, open at the far end. Join a REED, LIPS or a FOLD to MOUTH.

Table: Parameters of tube

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## wood

```text
wood(r, name)
```

@module EURO WOOD A violin's wood: hundreds of modes and the open strings on its bridge. Join a STRING to BRIDGE, or send a sound to PUSH.

Table: Parameters of wood

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## openstrings

```text
openstrings(r, name)
```

@module EURO OPEN STRINGS A piano's strings with the pedal down, one set for the track. They ring with whatever comes in at PUSH.

Table: Parameters of openstrings

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## crowd

```text
crowd(r, name)
```

@module EURO CROWD Many throats through one mouth. SHOUT is how loud, so an envelope there makes them cheer.

Table: Parameters of crowd

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## doorstop

```text
doorstop(r, name)
```

@module EURO DOOR STOP A sprung door stop: it sinks as it swings and climbs as it dies. Join a HAMMER to END.

Table: Parameters of doorstop

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## cello

```text
cello(r, name)
```

@module EURO CELLO The bowed cello whole. BRIDGE OUT goes to WOOD, CONTACT takes a REED in place of its bow.

Table: Parameters of cello

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## anvil

```text
anvil(r, name)
```

@module EURO ANVIL A bar to be struck or bowed, joined at CONTACT.

Table: Parameters of anvil

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## grand

```text
grand(r, name)
```

@module EURO GRAND A piano's string and hammer whole, one a note.

Table: Parameters of grand

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## tine

```text
tine(r, name)
```

@module EURO TINE An electric piano's tine whole, one a note.

Table: Parameters of tine

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## clarinet

```text
clarinet(r, name)
```

@module EURO CLARINET A clarinet whole: its breath, lip and reed are knobs with jacks.

Table: Parameters of clarinet

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## trumpet

```text
trumpet(r, name)
```

@module EURO TRUMPET A trumpet whole: its breath and lips are knobs with jacks.

Table: Parameters of trumpet

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## neural9

```text
neural9(r, name)
```

@module EURO NEURAL A whole Neural 9 patch as one module. PATCH picks it; X, Y and Z are its three knobs, IN what goes into it.

Table: Parameters of neural9

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
