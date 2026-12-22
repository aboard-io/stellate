# The euro-cube library

<!-- reference -->

EURORACK modules: the cube, the key as it is played, and what comes in from outside. docs/RACK-CUBE.md. A library (use.

```text
use "euro-cube"
```

It brings in [`euro`](lib-euro.md), and their functions work too.

Table: Functions of euro-cube

| Function | What it does |
| --- | --- |
| [`cubed`](#cubed) | @module EURO CUBE Where the rack stands in its cube, as three voltages, 0 to 1. |
| [`cubemix`](#cubemix) | @module EURO CUBE MIX Eight inputs at the corners of a cube, and what is heard at the point between them. |
| [`touch`](#touch) | @module EURO TOUCH How the key is played, each voice its own, 0 to 1: PRESSURE as it is leant on, WHEEL the mod wheel, LIFT how fast it was let go. |
| [`trackin`](#trackin) | @module EURO TRACK IN Another track's sound, chosen under Slots, taken before its fader and its mute. |
| [`slotsin`](#slotsin) | @module EURO SLOTS The other three slots of this track's Neural 9, as one signal. |

## cubed

```text
cubed(r, name)
```

@module EURO CUBE Where the rack stands in its cube, as three voltages, 0 to 1. The point is moved on the Cube page, by a path, a lane or an LFO. ORBIT carries it round in a circle every BEATS as well, with Z at half the pace.

Table: Parameters of cubed

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## cubemix

```text
cubemix(r, name)
```

@module EURO CUBE MIX Eight inputs at the corners of a cube, and what is heard at the point between them. X, Y and Z are knobs, each with an input of its own. IN 1 is at 0 0 0, IN 2 across from it, IN 3 above, IN 5 behind.

Table: Parameters of cubemix

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## touch

```text
touch(r, name)
```

@module EURO TOUCH How the key is played, each voice its own, 0 to 1: PRESSURE as it is leant on, WHEEL the mod wheel, LIFT how fast it was let go. SMOOTH takes the steps out.

Table: Parameters of touch

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## trackin

```text
trackin(r, name)
```

@module EURO TRACK IN Another track's sound, chosen under Slots, taken before its fader and its mute. ENV is how loud it is, GATE 1 while it is over SENS. It is heard while a key is held here.

Table: Parameters of trackin

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## slotsin

```text
slotsin(r, name)
```

@module EURO SLOTS The other three slots of this track's Neural 9, as one signal. Slots says what they are and how much of each comes in.

Table: Parameters of slotsin

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
