# The west200-cabinet library

<!-- reference -->

THE WEST 200 CABINET: a full cabinet of the cream numbered panels, built whole by one word and left unpatched, to.

```text
use "west200-cabinet"
```

It brings in [`west200`](lib-west200.md), and their functions work too.

Table: Functions of west200-cabinet

| Function | What it does |
| --- | --- |
| [`cabinet200`](#cabinet200) | THE 200 CABINET, four rows. |
| [`suitcase208`](#suitcase208) | THE SUITCASE: the whole of the 200 folded into one case, played from its touch keys. |
| [`norepeats`](#norepeats) | The 277's repeats taken off the rack's track, for a patch that leaves the 277 without cables: the cabinet put its BBD insert there when it made the 277, and an insert sounds whether a cable reaches it or not. |

## cabinet200

```text
cabinet200(r)
```

THE 200 CABINET, four rows. Controllers: the 218 touch keys, two 281 quad function generators, the 248 arbitrary function generator, the 230 detectors and the 280 envelope. Voltages: the 245 and 246 sequencers, the 266 source of uncertainty, the 257 processor and the 256 CV mixer, with the 285 shifter and the 277 delay at the end. Sources: two 259 complex oscillators, the 261, two 258 dual oscillators, the 295 comb filter and the 212 dodecamodule. Shapers: two 292 quad gates, the 291 (one filter, and the pair), the 296 spectral processor, the 207 mixer and the 227 interface.

Table: Parameters of cabinet200

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |

## suitcase208

```text
suitcase208(r, period)
```

THE SUITCASE: the whole of the 200 folded into one case, played from its touch keys. The keys, the pulser, the sequencer and the envelope over the random voltages, the complex oscillator, the pair of gates, the preamplifier with its detector, and the mixer with its springs. The pulser runs at PERIOD seconds.

Table: Parameters of suitcase208

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `period` |  |  |

## norepeats

```text
norepeats()
```

The 277's repeats taken off the rack's track, for a patch that leaves the 277 without cables: the cabinet put its BBD insert there when it made the 277, and an insert sounds whether a cable reaches it or not.
