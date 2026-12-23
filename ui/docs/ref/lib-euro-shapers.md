# The euro-shapers library

<!-- reference -->

EURORACK modules: the filters and what else a sound goes through. A library (use "euro-systems" brings them all).

```text
use "euro-shapers"
```

It brings in [`euro`](lib-euro.md), and their functions work too.

Table: Functions of euro-shapers

| Function | What it does |
| --- | --- |
| [`ladder`](#ladder) | @module EURO LADDER The four-pole ladder. |
| [`statefilter`](#statefilter) | @module EURO STATE FILTER One cutoff, three filters at it: LOW, BAND and HIGH out at once, 12 dB an octave. |
| [`diodefilter`](#diodefilter) | @module EURO DIODE FILTER The diode ladder, the rubbery one. |
| [`lowpassgate`](#lowpassgate) | @module EURO LOW PASS GATE Two gates that open a filter and a level together and let go slowly, as a lamp cools: wood, water, plucked strings. |
| [`amplifiers`](#amplifiers) | @module EURO VCA Two amplifiers. |
| [`wavefolder`](#wavefolder) | @module EURO FOLDER The wavefolder: past the top the wave turns back, and again. |
| [`ring`](#ring) | @module EURO RING Two signals multiplied. |
| [`mixer4`](#mixer4) | @module EURO MIXER Four in, each a slider, and MASTER. |
| [`stereomixer`](#stereomixer) | @module EURO STEREO MIX Four sounds, each with a LEVEL and a PAN, and one MASTER. |
| [`driver`](#driver) | @module EURO DRIVE Pushed into a soft clip, then its highs taken down by TONE. |
| [`crusher`](#crusher) | @module EURO CRUSHER Fewer samples and coarser ones: the sound caught RATE times a second and held, and rounded to BITS. |
| [`phaser`](#phaser) | @module EURO PHASER Four to twelve all-pass stages swept together by a slow sine: notches that move. |
| [`threebands`](#threebands) | @module EURO THREE BANDS LOW, MID and HIGH, each from nothing to twice as loud, split at 250 Hz and 2.5 kHz. |
| [`echo`](#echo) | @module EURO ECHO An echo. |
| [`springs`](#springs) | @module EURO SPRINGS A spring tank. |
| [`scope`](#scope) | @module EURO SCOPE Draws what is at IN, as this patch plays it when a key is struck. |
| [`output2`](#output2) | @module EURO OUTPUT The way out of the case, to the track, in stereo: IN 1 on the left and IN 2 on the right, a LEVEL and a PAN each. |

## ladder

```text
ladder(r, name)
```

@module EURO LADDER The four-pole ladder. CUTOFF is times the key; CV 1 and CV 2 move it in octaves. RES sings on its own past 100.

Table: Parameters of ladder

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## statefilter

```text
statefilter(r, name)
```

@module EURO STATE FILTER One cutoff, three filters at it: LOW, BAND and HIGH out at once, 12 dB an octave.

Table: Parameters of statefilter

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## diodefilter

```text
diodefilter(r, name)
```

@module EURO DIODE FILTER The diode ladder, the rubbery one. THIN takes the bass out as RES comes up; ACCENT opens it and turns it up together.

Table: Parameters of diodefilter

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## lowpassgate

```text
lowpassgate(r, name)
```

@module EURO LOW PASS GATE Two gates that open a filter and a level together and let go slowly, as a lamp cools: wood, water, plucked strings. A short trigger at CV is enough. FALL is how long the lamp takes.

Table: Parameters of lowpassgate

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## amplifiers

```text
amplifiers(r, name)
```

@module EURO VCA Two amplifiers. CV turns each up, by CV AMT; BIAS holds it open. SUM is the two together.

Table: Parameters of amplifiers

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## wavefolder

```text
wavefolder(r, name)
```

@module EURO FOLDER The wavefolder: past the top the wave turns back, and again. LEAN folds one side sooner. CV adds folds.

Table: Parameters of wavefolder

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## ring

```text
ring(r, name)
```

@module EURO RING Two signals multiplied. CARRIER lets A through beside them.

Table: Parameters of ring

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## mixer4

```text
mixer4(r, name)
```

@module EURO MIXER Four in, each a slider, and MASTER. Sounds or voltages.

Table: Parameters of mixer4

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## stereomixer

```text
stereomixer(r, name)
```

@module EURO STEREO MIX Four sounds, each with a LEVEL and a PAN, and one MASTER. A cord in PAN CV moves a sound from where its PAN stands: 1 is from the middle to the right, -1 to the left. Out: LEFT and RIGHT, for the OUTPUT's IN 1 and IN 2 or anywhere else.

Table: Parameters of stereomixer

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## driver

```text
driver(r, name)
```

@module EURO DRIVE Pushed into a soft clip, then its highs taken down by TONE. BLEND keeps some of it clean.

Table: Parameters of driver

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## crusher

```text
crusher(r, name)
```

@module EURO CRUSHER Fewer samples and coarser ones: the sound caught RATE times a second and held, and rounded to BITS. CV moves the rate in octaves; BITS CV takes away or adds eight.

Table: Parameters of crusher

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## phaser

```text
phaser(r, name)
```

@module EURO PHASER Four to twelve all-pass stages swept together by a slow sine: notches that move. FREQ is the middle of the sweep, DEPTH its reach in octaves; CV moves it too. FEEDBACK makes the notches ring, below nothing the other ones. SPREAD parts the stages.

Table: Parameters of phaser

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## threebands

```text
threebands(r, name)
```

@module EURO THREE BANDS LOW, MID and HIGH, each from nothing to twice as loud, split at 250 Hz and 2.5 kHz.

Table: Parameters of threebands

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## echo

```text
echo(r, name)
```

@module EURO ECHO An echo. The repeats are the Studio's BBD insert, which goes on the rack's track after OUTPUT when this is added. Set the time and the feedback on that insert. TONE darkens what goes to it, and SEND turns it up.

Table: Parameters of echo

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## springs

```text
springs(r, name)
```

@module EURO SPRINGS A spring tank. The tail is the machine's SPRING insert, put on the rack's track after OUTPUT when this is added; here are the springs' chirp and its amount.

Table: Parameters of springs

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## scope

```text
scope(r, name)
```

@module EURO SCOPE Draws what is at IN, as this patch plays it when a key is struck. TIME is how much of it. THRU passes it on.

Table: Parameters of scope

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## output2

```text
output2(r, name)
```

@module EURO OUTPUT The way out of the case, to the track, in stereo: IN 1 on the left and IN 2 on the right, a LEVEL and a PAN each. With a cord in one of them only, it is heard in the middle. DRIVE rounds the top off. LEFT and RIGHT are what goes to the track. One case has one.

Table: Parameters of output2

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
