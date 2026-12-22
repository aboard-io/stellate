# The euro-voices library

<!-- reference -->

EURORACK modules: whole voices behind one panel, patched inside and open to a cord. A library (use "euro-systems" brings them.

```text
use "euro-voices"
```

It brings in [`euro`](lib-euro.md), and their functions work too.

Table: Functions of euro-voices

| Function | What it does |
| --- | --- |
| [`filtered`](#filtered) | A cutoff with an envelope and an input inside it: CUTOFF times the key, ENV AMT and CV octaves. |
| [`mono32`](#mono32) | @module EURO MONO32 A voice complete: saw or pulse mixed with noise or a cord, the ladder, an envelope for the filter and the level, and a slow wave to MOD the pitch. |
| [`acidbox`](#acidbox) | @module EURO ACID BOX One oscillator, the diode filter, a short envelope. |
| [`polysub`](#polysub) | @module EURO POLY SUB Two oscillators, each with two more a whole number of times slower under it, so every chord is a set of undertones; and two rows of four steps, moved on by four counters that divide one clock by different numbers. |
| [`drum88`](#drum88) | @module EURO DRUM88 Two oscillators whose pitch falls with the blow, one bending the other, noise, the ladder, and eight steps of pitch and strength on the song's beat. |
| [`kick`](#kick) | @module EURO KICK A sine that falls to TUNE as fast as BEND lets it, with a click. |
| [`snare`](#snare) | @module EURO SNARE Two tones for the drum and a burst of noise for the wires; SNAP is how much of the second. |
| [`hats`](#hats) | @module EURO HATS Four square waves out of tune with each other and noise, above TONE. |

## filtered

```text
filtered(m, src, env, start, amt, kind, res, drive)
```

A cutoff with an envelope and an input inside it: CUTOFF times the key, ENV AMT and CV octaves.

Table: Parameters of filtered

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `src` |  |  |
| `env` |  |  |
| `start` |  |  |
| `amt` |  |  |
| `kind` |  |  |
| `res` |  |  |
| `drive` |  |  |

## mono32

```text
mono32(r, name)
```

@module EURO MONO32 A voice complete: saw or pulse mixed with noise or a cord, the ladder, an envelope for the filter and the level, and a slow wave to MOD the pitch. In: V/OCT, GATE, CUTOFF, EXT. Out: VCO, VCF, ENV, LFO, OUT.

Table: Parameters of mono32

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## acidbox

```text
acidbox(r, name)
```

@module EURO ACID BOX One oscillator, the diode filter, a short envelope. A hard key is an accent: it opens the filter and is louder.

Table: Parameters of acidbox

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## polysub

```text
polysub(r, name)
```

@module EURO POLY SUB Two oscillators, each with two more a whole number of times slower under it, so every chord is a set of undertones; and two rows of four steps, moved on by four counters that divide one clock by different numbers. SUB: the divisor, 1 to 16. EVERY 1 and EVERY 2 move the first row, 3 and 4 the second.

Table: Parameters of polysub

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## drum88

```text
drum88(r, name)
```

@module EURO DRUM88 Two oscillators whose pitch falls with the blow, one bending the other, noise, the ladder, and eight steps of pitch and strength on the song's beat. TRIG plays it by hand in place of the steps.

Table: Parameters of drum88

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## kick

```text
kick(r, name)
```

@module EURO KICK A sine that falls to TUNE as fast as BEND lets it, with a click. TUNE is in Hz, whatever the key.

Table: Parameters of kick

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## snare

```text
snare(r, name)
```

@module EURO SNARE Two tones for the drum and a burst of noise for the wires; SNAP is how much of the second.

Table: Parameters of snare

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## hats

```text
hats(r, name)
```

@module EURO HATS Four square waves out of tune with each other and noise, above TONE. SHUT is short, OPEN long; a shut hat cuts an open one.

Table: Parameters of hats

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
