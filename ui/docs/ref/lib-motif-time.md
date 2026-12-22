# The motif-time library

<!-- reference -->

MOTIF-TIME: pure Time and Order musical transform operations on motif notes ({t, d, st, acc, vel}).

```text
use "motif-time"
```

It brings in [`motif-scale`](lib-motif-scale.md), and their functions work too.

Table: Functions of motif-time

| Function | What it does |
| --- | --- |
| [`op_stretch`](#op-stretch) | Stretch (>1) or squeeze (<1, tiling to fill the bar). |
| [`op_stretch_end`](#op-stretch-end) | Stretch anchored to the end of the bar. |
| [`op_shift`](#op-shift) | Circular time rotation by V steps. |
| [`op_swing`](#op-swing) | Swing odd 16th off-beats using native micro-timing offset (silky groove without step collapse). |
| [`op_warp`](#op-warp) | Power-curve time warp (>1 drag, <1 rush). |
| [`op_dot`](#op-dot) | Turn equal consecutive pairs into dotted-long + short. |
| [`op_quant`](#op-quant) | Snap note starts & durations to grid G (1, 2, 4, 8 steps). |
| [`op_legato`](#op-legato) | Extend each note until the next onset (or bar end). |
| [`op_stacc`](#op-stacc) | Note stretch / gate (0% = 1/64th note, 50% = untouched original, 90% = full legato, 100% = overlapping legato). |
| [`op_slice`](#op-slice) | Nondestructively slice / chop each note into CNT equal subdivisions (using step splits + native ratchets for sub-16th chops). |
| [`op_gate`](#op-gate) | Gate / mute mask (0 = silence, 1 = pass through). |
| [`op_vel`](#op-vel) | Scale note velocity nondestructively (0 = quietest ghost, 1 = original, 2 = slammed). |
| [`op_vel_ramp`](#op-vel-ramp) | Velocity crescendo (v > 0) or decrescendo (v < 0) across bar. |
| [`op_prob`](#op-prob) | Native per-note probability (0..100%). |
| [`op_ratchet`](#op-ratchet) | Native per-note ratchet / retrig (1..16). |
| [`op_accent`](#op-accent) | Native accent toggle + velocity punch. |
| [`op_glide`](#op-glide) | Native portamento / glide toggle. |
| [`op_human`](#op-human) | Deterministic humanize (organic per-bar/per-note micro-timing offset, velocity breath & subtle gate feel). |
| [`op_harm`](#op-harm) | Diatonic harmonize / chord stack (1=+Oct, 2=+5th, 3=+3rd, 4=Triad, 5=7th, -1=-Oct, -2=-3rd). |
| [`op_echo`](#op-echo) | Nondestructive MIDI echo / delay (1..4 decaying repeats). |
| [`op_strum`](#op-strum) | Strum simultaneous chord notes via native micro-timing offset. |
| [`op_fold`](#op-fold) | Fold pitches into a single octave band around the first note. |
| [`op_stutter`](#op-stutter) | Subdivide each note into V rapid repetitions. |
| [`op_tie`](#op-tie) | Merge consecutive notes of identical pitch that touch. |
| [`op_rev`](#op-rev) | Retrograde (reverse note timing inside bar). |
| [`op_revp`](#op-revp) | Reverse pitches while keeping rhythm intact. |
| [`op_rotp`](#op-rotp) | Rotate pitches by K positions while keeping rhythm. |
| [`_sort_pitches`](#sort-pitches) | Sort pitches ascending or descending while keeping rhythm. |
| [`op_sortup`](#op-sortup) |  |
| [`op_sortdn`](#op-sortdn) |  |
| [`op_shuffle`](#op-shuffle) | Deterministically shuffle pitches using seed V. |
| [`op_keepevery`](#op-keepevery) | Keep every V-th note starting at offset O. |
| [`op_dropevery`](#op-dropevery) | Drop every V-th note starting at offset O. |
| [`op_palin`](#op-palin) | Mirror phrase forward + backward inside the bar. |
| [`op_dedupe`](#op-dedupe) | Merge any repeated consecutive scale degrees. |

## op_stretch

```text
op_stretch(ns, v, ctx)
```

Stretch (>1) or squeeze (<1, tiling to fill the bar).

Table: Parameters of op_stretch

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |
| `ctx` |  |  |

## op_stretch_end

```text
op_stretch_end(ns, v, ctx)
```

Stretch anchored to the end of the bar.

Table: Parameters of op_stretch_end

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |
| `ctx` |  |  |

## op_shift

```text
op_shift(ns, v, ctx)
```

Circular time rotation by V steps.

Table: Parameters of op_shift

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |
| `ctx` |  |  |

## op_swing

```text
op_swing(ns, v, ctx)
```

Swing odd 16th off-beats using native micro-timing offset (silky groove without step collapse).

Table: Parameters of op_swing

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |
| `ctx` |  |  |

## op_warp

```text
op_warp(ns, v, ctx)
```

Power-curve time warp (>1 drag, <1 rush).

Table: Parameters of op_warp

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |
| `ctx` |  |  |

## op_dot

```text
op_dot(ns, ctx)
```

Turn equal consecutive pairs into dotted-long + short.

Table: Parameters of op_dot

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `ctx` |  |  |

## op_quant

```text
op_quant(ns, g, ctx)
```

Snap note starts & durations to grid G (1, 2, 4, 8 steps).

Table: Parameters of op_quant

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `g` |  |  |
| `ctx` |  |  |

## op_legato

```text
op_legato(ns, ctx)
```

Extend each note until the next onset (or bar end).

Table: Parameters of op_legato

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `ctx` |  |  |

## op_stacc

```text
op_stacc(ns, v, ctx)
```

Note stretch / gate (0% = 1/64th note, 50% = untouched original, 90% = full legato, 100% = overlapping legato).

Table: Parameters of op_stacc

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |
| `ctx` |  |  |

## op_slice

```text
op_slice(ns, v, ctx)
```

Nondestructively slice / chop each note into CNT equal subdivisions (using step splits + native ratchets for sub-16th chops).

Table: Parameters of op_slice

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |
| `ctx` |  |  |

## op_gate

```text
op_gate(ns, v)
```

Gate / mute mask (0 = silence, 1 = pass through).

Table: Parameters of op_gate

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |

## op_vel

```text
op_vel(ns, v)
```

Scale note velocity nondestructively (0 = quietest ghost, 1 = original, 2 = slammed).

Table: Parameters of op_vel

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |

## op_vel_ramp

```text
op_vel_ramp(ns, v, ctx)
```

Velocity crescendo (v > 0) or decrescendo (v < 0) across bar.

Table: Parameters of op_vel_ramp

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |
| `ctx` |  |  |

## op_prob

```text
op_prob(ns, v)
```

Native per-note probability (0..100%).

Table: Parameters of op_prob

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |

## op_ratchet

```text
op_ratchet(ns, v)
```

Native per-note ratchet / retrig (1..16).

Table: Parameters of op_ratchet

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |

## op_accent

```text
op_accent(ns, v)
```

Native accent toggle + velocity punch.

Table: Parameters of op_accent

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |

## op_glide

```text
op_glide(ns, v)
```

Native portamento / glide toggle.

Table: Parameters of op_glide

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |

## op_human

```text
op_human(ns, v, ctx)
```

Deterministic humanize (organic per-bar/per-note micro-timing offset, velocity breath & subtle gate feel).

Table: Parameters of op_human

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |
| `ctx` |  |  |

## op_harm

```text
op_harm(ns, v, ctx)
```

Diatonic harmonize / chord stack (1=+Oct, 2=+5th, 3=+3rd, 4=Triad, 5=7th, -1=-Oct, -2=-3rd).

Table: Parameters of op_harm

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |
| `ctx` |  |  |

## op_echo

```text
op_echo(ns, v, delay_steps, ctx)
```

Nondestructive MIDI echo / delay (1..4 decaying repeats).

Table: Parameters of op_echo

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |
| `delay_steps` |  |  |
| `ctx` |  |  |

## op_strum

```text
op_strum(ns, v, ctx)
```

Strum simultaneous chord notes via native micro-timing offset.

Table: Parameters of op_strum

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |
| `ctx` |  |  |

## op_fold

```text
op_fold(ns, ctx)
```

Fold pitches into a single octave band around the first note.

Table: Parameters of op_fold

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `ctx` |  |  |

## op_stutter

```text
op_stutter(ns, v, ctx)
```

Subdivide each note into V rapid repetitions.

Table: Parameters of op_stutter

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |
| `ctx` |  |  |

## op_tie

```text
op_tie(ns)
```

Merge consecutive notes of identical pitch that touch.

Table: Parameters of op_tie

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |

## op_rev

```text
op_rev(ns, ctx)
```

Retrograde (reverse note timing inside bar).

Table: Parameters of op_rev

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `ctx` |  |  |

## op_revp

```text
op_revp(ns)
```

Reverse pitches while keeping rhythm intact.

Table: Parameters of op_revp

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |

## op_rotp

```text
op_rotp(ns, v)
```

Rotate pitches by K positions while keeping rhythm.

Table: Parameters of op_rotp

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |

## _sort_pitches

```text
_sort_pitches(ns, desc)
```

Sort pitches ascending or descending while keeping rhythm.

Table: Parameters of _sort_pitches

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `desc` |  |  |

## op_sortup

```text
op_sortup(ns)
```

Table: Parameters of op_sortup

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |

## op_sortdn

```text
op_sortdn(ns)
```

Table: Parameters of op_sortdn

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |

## op_shuffle

```text
op_shuffle(ns, v)
```

Deterministically shuffle pitches using seed V.

Table: Parameters of op_shuffle

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |

## op_keepevery

```text
op_keepevery(ns, v, off)
```

Keep every V-th note starting at offset O.

Table: Parameters of op_keepevery

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |
| `off` |  |  |

## op_dropevery

```text
op_dropevery(ns, v, off)
```

Drop every V-th note starting at offset O.

Table: Parameters of op_dropevery

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `v` |  |  |
| `off` |  |  |

## op_palin

```text
op_palin(ns, ctx)
```

Mirror phrase forward + backward inside the bar.

Table: Parameters of op_palin

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
| `ctx` |  |  |

## op_dedupe

```text
op_dedupe(ns)
```

Merge any repeated consecutive scale degrees.

Table: Parameters of op_dedupe

| Parameter | Type | Description |
| --- | --- | --- |
| `ns` |  |  |
