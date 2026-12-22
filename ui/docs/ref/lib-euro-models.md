# The euro-models library

<!-- reference -->

EURORACK modules: things that are struck, blown and sung, as a few resonances each. A library (use "euro-systems".

```text
use "euro-models"
```

It brings in [`euro`](lib-euro.md), and their functions work too.

Table: Functions of euro-models

| Function | What it does |
| --- | --- |
| [`struck`](#struck) | A struck body: a short knock into resonances at RATIOS times the note, LOUD each, DULL how much sooner each one dies. |
| [`bar`](#bar) | @module EURO BAR A bar on two cords, struck: wood when DAMPING is up, metal when it is down. |
| [`skin`](#skin) | @module EURO SKIN A drum's skin. |
| [`bell`](#bell) | @module EURO BELL A bell's hum, prime, tierce, quint and nominal, a long ring. |
| [`throat`](#throat) | @module EURO THROAT A voice: folds that open and shut at the key, and a mouth of four resonances. |
| [`pipe`](#pipe) | @module EURO PIPE Breath over the end of a pipe: noise and a tone locked to it, ringing at the pipe's lengths. |

## struck

```text
struck(m, ratios, loud, dull, damp, bend)
```

A struck body: a short knock into resonances at RATIOS times the note, LOUD each, DULL how much sooner each one dies. BEND: the pitch pushed up by the blow, in octaves.

Table: Parameters of struck

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `ratios` |  |  |
| `loud` |  |  |
| `dull` |  |  |
| `damp` |  |  |
| `bend` |  |  |

## bar

```text
bar(r, name)
```

@module EURO BAR A bar on two cords, struck: wood when DAMPING is up, metal when it is down.

Table: Parameters of bar

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## skin

```text
skin(r, name)
```

@module EURO SKIN A drum's skin. The blow stretches it, so it starts sharp and falls; TENSION tunes it.

Table: Parameters of skin

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## bell

```text
bell(r, name)
```

@module EURO BELL A bell's hum, prime, tierce, quint and nominal, a long ring.

Table: Parameters of bell

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## throat

```text
throat(r, name)
```

@module EURO THROAT A voice: folds that open and shut at the key, and a mouth of four resonances. JAW opens it (ee to ah), TONGUE brings it forward (oo to ee). PRESSURE is breath, TENSION tightens the folds, SIZE is how long the throat is.

Table: Parameters of throat

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## pipe

```text
pipe(r, name)
```

@module EURO PIPE Breath over the end of a pipe: noise and a tone locked to it, ringing at the pipe's lengths. PRESSURE is the breath, and past the middle of TENSION it jumps the octave. STOPPED shuts the far end: only the odd harmonics.

Table: Parameters of pipe

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
