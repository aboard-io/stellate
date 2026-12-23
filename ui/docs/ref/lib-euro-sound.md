# The euro-sound library

<!-- reference -->

EURORACK modules: more sources, filters and shapers. A library (use "euro-systems" brings them all).

```text
use "euro-sound"
```

It brings in [`euro-tools`](lib-euro-tools.md), and their functions work too.

Table: Functions of euro-sound

| Function | What it does |
| --- | --- |
| [`endless`](#endless) | @module EURO ENDLESS A tone that climbs for ever and never gets higher: six voices an equal way apart, each silent when it starts again. |
| [`mixture`](#mixture) | @module EURO MIXTURE Four oscillators under the key: each is the key divided by a whole number, 1 to 24, the notes of a chord no keyboard has. |
| [`suboctaves`](#suboctaves) | @module EURO SUB OCTAVES Squares one, two, three and four octaves under any sound that goes in, counted from its own waves, and DRY beside them. |
| [`chaser`](#chaser) | @module EURO CHASER An oscillator that chases whatever goes in and never quite sits on it. |
| [`digitalnoise`](#digitalnoise) | @module EURO DIGITAL NOISE STEPS: noise caught RATE times a second, from a rumble to a hiss. |
| [`polemixer`](#polemixer) | @module EURO POLE MIXER One ladder, sixteen filters. |
| [`threepeaks`](#threepeaks) | @module EURO THREE PEAKS Three resonant filters on one sound, each with a slow wave of its own: vowels, and bodies that move. |
| [`buckets`](#buckets) | @module EURO BUCKETS A delay short enough to play: the sound passed down a line of buckets, up to 85 ms. |
| [`fourfades`](#fourfades) | @module EURO FOUR FADES Four sounds under one knob: PLACE goes from the first to the fourth and fades each into the next. |
| [`wavecloud`](#wavecloud) | @module EURO WAVE CLOUD Any saw or triangle made into five: four copies of it, each moved along its own cycle and drifting there. |
| [`topbottom`](#topbottom) | @module EURO TOP AND BOTTOM A sound's upper half and lower half taken apart. |

## endless

```text
endless(r, name)
```

@module EURO ENDLESS A tone that climbs for ever and never gets higher: six voices an equal way apart, each silent when it starts again. SPAN is how far each goes. PHASE 1 to 4 are where the first four are, 0 to 1, to sweep anything else the same way.

Table: Parameters of endless

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## mixture

```text
mixture(r, name)
```

@module EURO MIXTURE Four oscillators under the key: each is the key divided by a whole number, 1 to 24, the notes of a chord no keyboard has. There are four rows of numbers, A to D. ROW and its CV choose the one that sounds.

Table: Parameters of mixture

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## suboctaves

```text
suboctaves(r, name)
```

@module EURO SUB OCTAVES Squares one, two, three and four octaves under any sound that goes in, counted from its own waves, and DRY beside them.

Table: Parameters of suboctaves

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## chaser

```text
chaser(r, name)
```

@module EURO CHASER An oscillator that chases whatever goes in and never quite sits on it. LAG is how slow it is to learn the pitch: a slow one swoops and warbles. TIMES keeps it that many times the pitch. BY is how the two are compared. PULL is how far it is dragged.

Table: Parameters of chaser

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## digitalnoise

```text
digitalnoise(r, name)
```

@module EURO DIGITAL NOISE STEPS: noise caught RATE times a second, from a rumble to a hiss. BITS is the same with nothing between up and down. METAL is six square waves that share no pitch, a cymbal's.

Table: Parameters of digitalnoise

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## polemixer

```text
polemixer(r, name)
```

@module EURO POLE MIXER One ladder, sixteen filters. FROM and TO are what it is at either end of MORPH: lows, bands, highs, a notch, or the phase turned. MORPH CV sweeps between them as CUTOFF sweeps either.

Table: Parameters of polemixer

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## threepeaks

```text
threepeaks(r, name)
```

@module EURO THREE PEAKS Three resonant filters on one sound, each with a slow wave of its own: vowels, and bodies that move. A cord in CV takes the wave's place. FREQ stays where it is whatever the key.

Table: Parameters of threepeaks

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## buckets

```text
buckets(r, name)
```

@module EURO BUCKETS A delay short enough to play: the sound passed down a line of buckets, up to 85 ms. Swept by RATE and DEPTH it is a chorus or a flanger. With KEYS on and FEEDBACK up it is a string at TUNE times the key, plucked by what goes in. TAPS is six places along the line at their own levels.

Table: Parameters of buckets

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## fourfades

```text
fourfades(r, name)
```

@module EURO FOUR FADES Four sounds under one knob: PLACE goes from the first to the fourth and fades each into the next. PLACE CV moves it. ALL opens the four at once, a mixer with an input for each level. FADE 1 to 4 are how far open each is.

Table: Parameters of fourfades

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## wavecloud

```text
wavecloud(r, name)
```

@module EURO WAVE CLOUD Any saw or triangle made into five: four copies of it, each moved along its own cycle and drifting there. RATE and DEPTH are the drift; CV 1 to 4 move a copy each. COPIES is the four without the wave that went in.

Table: Parameters of wavecloud

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## topbottom

```text
topbottom(r, name)
```

@module EURO TOP AND BOTTOM A sound's upper half and lower half taken apart. Each is clipped where its CLIP says and turned up, or upside down, by its LEVEL. Then they are put back together with the ORIGINAL. LEAN moves the line between them. CV clips each harder.

Table: Parameters of topbottom

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
