# The presets library

<!-- reference -->

THE PRESETS: the factory's sounds, kits, spaces, inserts, chains, mangle chains and grooves, written as SPL.

```text
use "presets"
```

Table: Functions of presets

| Function | What it does |
| --- | --- |
| [`operator`](#operator) | ---- a voice (spec 1, 3 and 4): INIT, four operators, two LFOs, six routes. |
| [`lfo`](#lfo) |  |
| [`route`](#route) |  |
| [`voice`](#voice) |  |
| [`patch`](#patch) | ---- a patch: {name, cat, patch: the voice (its name the patch's), and anything more: lyric, note, card, flat}. |
| [`op`](#op) | ---- an operator alone (an OPERATOR SOUND): its kind's settings, loaded into one operator of a patch. |
| [`pad`](#pad) | ---- a kit: eight pads in the band's lane order (kick, snare, clap, hat, open hat, tom, rim, bell), each a voice that plays its General MIDI note with no filter, the two hats choking each other. |
| [`hat_choke`](#hat-choke) |  |
| [`kit`](#kit) |  |
| [`fx`](#fx) | ---- a send slot's space (DSP-88): its kind, four knobs, the return, and (synced) the division. |
| [`insert`](#insert) | ---- a track's insert: its kind, four knobs, the sixteen steps it plays on (steps("x.x.")), the mix. |
| [`steps`](#steps) | Sixteen steps as a number, the first step the lowest bit: x plays, anything else rests. |
| [`chain`](#chain) | ---- a big sound's chain (spec 3.1): a sound, its inserts, its sends and spaces, a phrase to hear it by. |
| [`mangles`](#mangles) | ---- a mangle chain: the tracks it is for (MONO, POLY, DRUMS, ALL) and its mangles, each on unless it says not. |
| [`groove`](#groove) | ---- a groove: a feel, a tempo and swing, a bar of drums on the band's lanes and a bass in C. |
| [`lanes`](#lanes) | The drums as lanes, a letter each (K S C H O T R B: the pads), a step a character: x a hit (the hats softer), X an accent, anything else a rest. |
| [`bass_line`](#bass-line) | The bass as [step, semitones above C2, steps long (1 if left out), glide, accent], in a bar of 16. |
| [`macro`](#macro) | ---- a sound's chip (spec 63): the tick rate, the four chip voices, the period register, the console mix, the buzzer, the wave RAM (a 4-bit sine to start) and five tables. |
| [`chip_of`](#chip-of) |  |

## operator

```text
operator()
```

---- a voice (spec 1, 3 and 4): INIT, four operators, two LFOs, six routes.

## lfo

```text
lfo(shape, rate)
```

Table: Parameters of lfo

| Parameter | Type | Description |
| --- | --- | --- |
| `shape` |  |  |
| `rate` |  |  |

## route

```text
route()
```

## voice

```text
voice(name)
```

Table: Parameters of voice

| Parameter | Type | Description |
| --- | --- | --- |
| `name` |  |  |

## patch

```text
patch(p)
```

---- a patch: {name, cat, patch: the voice (its name the patch's), and anything more: lyric, note, card, flat}.

Table: Parameters of patch

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |

## op

```text
op(p)
```

---- an operator alone (an OPERATOR SOUND): its kind's settings, loaded into one operator of a patch.

Table: Parameters of op

| Parameter | Type | Description |
| --- | --- | --- |
| `p` |  |  |

## pad

```text
pad(i)
```

---- a kit: eight pads in the band's lane order (kick, snare, clap, hat, open hat, tom, rim, bell), each a voice that plays its General MIDI note with no filter, the two hats choking each other.

Table: Parameters of pad

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |

## hat_choke

```text
hat_choke(i)
```

Table: Parameters of hat_choke

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |

## kit

```text
kit(k)
```

Table: Parameters of kit

| Parameter | Type | Description |
| --- | --- | --- |
| `k` |  |  |

## fx

```text
fx(f)
```

---- a send slot's space (DSP-88): its kind, four knobs, the return, and (synced) the division.

Table: Parameters of fx

| Parameter | Type | Description |
| --- | --- | --- |
| `f` |  |  |

## insert

```text
insert(i)
```

---- a track's insert: its kind, four knobs, the sixteen steps it plays on (steps("x.x.")), the mix.

Table: Parameters of insert

| Parameter | Type | Description |
| --- | --- | --- |
| `i` |  |  |

## steps

```text
steps(s)
```

Sixteen steps as a number, the first step the lowest bit: x plays, anything else rests.

Table: Parameters of steps

| Parameter | Type | Description |
| --- | --- | --- |
| `s` |  |  |

## chain

```text
chain(c)
```

---- a big sound's chain (spec 3.1): a sound, its inserts, its sends and spaces, a phrase to hear it by.

Table: Parameters of chain

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |

## mangles

```text
mangles(m)
```

---- a mangle chain: the tracks it is for (MONO, POLY, DRUMS, ALL) and its mangles, each on unless it says not.

Table: Parameters of mangles

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |

## groove

```text
groove(g)
```

---- a groove: a feel, a tempo and swing, a bar of drums on the band's lanes and a bass in C.

Table: Parameters of groove

| Parameter | Type | Description |
| --- | --- | --- |
| `g` |  |  |

## lanes

```text
lanes(m)
```

The drums as lanes, a letter each (K S C H O T R B: the pads), a step a character: x a hit (the hats softer), X an accent, anything else a rest. The notes step by step, a step's lanes in pad order.

Table: Parameters of lanes

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |

## bass_line

```text
bass_line(spec)
```

The bass as [step, semitones above C2, steps long (1 if left out), glide, accent], in a bar of 16.

Table: Parameters of bass_line

| Parameter | Type | Description |
| --- | --- | --- |
| `spec` |  |  |

## macro

```text
macro(v, loop, rel)
```

---- a sound's chip (spec 63): the tick rate, the four chip voices, the period register, the console mix, the buzzer, the wave RAM (a 4-bit sine to start) and five tables. A table: macro(values, loop, release), -1 for none.

Table: Parameters of macro

| Parameter | Type | Description |
| --- | --- | --- |
| `v` |  |  |
| `loop` |  |  |
| `rel` |  |  |

## chip_of

```text
chip_of(c)
```

Table: Parameters of chip_of

| Parameter | Type | Description |
| --- | --- | --- |
| `c` |  |  |
