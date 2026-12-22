# The cabinet library

<!-- reference -->

THE CABINET modules: the big East Coast modular of 1967 to 1973, the one of numbered panels in walnut cabinets, a.

```text
use "cabinet"
```

It brings in [`east`](lib-east.md), [`cabinet-filters`](lib-cabinet-filters.md), [`cabinet-control`](lib-cabinet-control.md), [`cabinet-sequence`](lib-cabinet-sequence.md), and their functions work too.

Table: Functions of cabinet

| Function | What it does |
| --- | --- |
| [`drift921`](#drift921) | An oscillator's drift, as an old one's: its own offset each note and a slow wander while the note holds, CENTS at most either way (a knob of the module, DRIFT, or a cable from its driver's). |
| [`vco921`](#vco921) | @module CABINET 921 VCO 1 The 921 oscillator: sine, triangle, sawtooth and rectangular at RANGE times the key (1 is 8 feet, 0.5 16 feet, 2 4 feet). |
| [`driver921a`](#driver921a) | @module CABINET 921A DRIVER The 921A oscillator driver: one FREQUENCY and one WIDTH for a bank of 921B oscillators, so the bank moves as one. |
| [`osc921b`](#osc921b) | @module CABINET 921B OSC 1 A 921B oscillator of a bank. |
| [`bank921b`](#bank921b) | A bank: a 921B made and cabled to its driver D in one line. |
| [`lfo901`](#lfo901) | @module CABINET 901 LFO 5 An oscillator in its low range, as the 901 and 921 were switched to sweep a filter or wobble a pitch: RATE cycles a second, the same at every key. |
| [`noise903a`](#noise903a) | @module CABINET 903A NOISE The 903A random signal generator: white noise, and pink (3 dB less an octave up, as the ear hears it even) made by three one-pole filters summed (Paul Kellet's economy pinking). |
| [`keyboard951`](#keyboard951) | @module CABINET 951 KEYBOARD The 951 keyboard's jacks. |
| [`ribbon956`](#ribbon956) | @module CABINET 956 RIBBON 0 The 956 ribbon controller: a finger along the ribbon is a pitch. |
| [`envelope911`](#envelope911) | @module CABINET 911 ENVELOPE 5 300 0.6 400 The 911 envelope generator: up over T1 when triggered, down over T2 to the sustain level E SUS while the trigger is held, down to nothing over T3 once it lets go. |
| [`trigdelay911a`](#trigdelay911a) | @module CABINET 911A DELAY 0.25 0.5 The 911A dual trigger delay: each trigger in comes out DELAY seconds later and lasts as long as it is held (an envelope that waits before it opens). |
| [`follower912`](#follower912) | @module CABINET 912 FOLLOWER 20 0.1 The 912 envelope follower: the size of a signal, smoothed over RESPONSE ms, as a control (an external voice opening a filter), and a gate while it is louder than THRESHOLD. |

## drift921

```text
drift921(m, cents)
```

An oscillator's drift, as an old one's: its own offset each note and a slow wander while the note holds, CENTS at most either way (a knob of the module, DRIFT, or a cable from its driver's). A DRIFT of its own in each oscillator, so three at unison beat slowly against each other, a little differently each note; the wander moves a fraction of a cent a second at a few cents, and the same notes drift the same way each time a song plays. CENTS -1 leaves the amount to a cable (bank921b). Returns the drift's node, in octaves, to add to the pitch.

Table: Parameters of drift921

| Parameter | Type | Description |
| --- | --- | --- |
| `m` |  |  |
| `cents` |  |  |

## vco921

```text
vco921(r, name, tune)
```

@module CABINET 921 VCO 1 The 921 oscillator: sine, triangle, sawtooth and rectangular at RANGE times the key (1 is 8 feet, 0.5 16 feet, 2 4 feet). FREQUENCY tunes it in octaves. Jacks in: FREQ 1, FREQ 2 (octaves, summed), LIN FM (linear, through zero, FM DEPTH deep), SYNC (hard), WIDTH (added to the pulse's width). Knobs: RANGE, FREQUENCY, WIDTH, FM DEPTH, DRIFT (cents, how far it wanders as an old one does; 0 none).

Table: Parameters of vco921

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `tune` |  |  |

## driver921a

```text
driver921a(r, name)
```

@module CABINET 921A DRIVER The 921A oscillator driver: one FREQUENCY and one WIDTH for a bank of 921B oscillators, so the bank moves as one. Jacks in: FREQ 1, FREQ 2 (octaves), WIDTH. Out: FREQ OUT, WIDTH OUT (each 921B made with it is cabled to them). Knobs: FREQUENCY, WIDTH, DRIFT (cents: how far each oscillator of the bank wanders, each its own way; 0 none, 2 a little, as the cabinet left the factory; more on an older one). The drift reaches the bank behind the panel.

Table: Parameters of driver921a

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## osc921b

```text
osc921b(r, name, tune)
```

@module CABINET 921B OSC 1 A 921B oscillator of a bank. Its pitch and width come from the driver it is cabled to (FREQ IN, WIDTH IN); RANGE and FREQUENCY set it against the others (1.5 a fifth up). Jacks in: FREQ IN, WIDTH IN, LIN FM, SYNC. Out: SINE, TRIANGLE, SAWTOOTH, PULSE. Knobs: RANGE, FREQUENCY, FM DEPTH. It drifts as its driver's DRIFT says.

Table: Parameters of osc921b

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `tune` |  |  |

## bank921b

```text
bank921b(r, name, d, tune)
```

A bank: a 921B made and cabled to its driver D in one line.

Table: Parameters of bank921b

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `d` |  |  |
| `tune` |  |  |

## lfo901

```text
lfo901(r, name, rate)
```

@module CABINET 901 LFO 5 An oscillator in its low range, as the 901 and 921 were switched to sweep a filter or wobble a pitch: RATE cycles a second, the same at every key. Jacks in: RATE CV (octaves), RESET (starts the cycle again). Out: SINE, TRIANGLE, SAWTOOTH, SQUARE. Knobs: RATE (Hz).

Table: Parameters of lfo901

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `rate` |  |  |

## noise903a

```text
noise903a(r, name)
```

@module CABINET 903A NOISE The 903A random signal generator: white noise, and pink (3 dB less an octave up, as the ear hears it even) made by three one-pole filters summed (Paul Kellet's economy pinking). Jacks: WHITE, PINK. Knobs: LEVEL.

Table: Parameters of noise903a

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## keyboard951

```text
keyboard951(r, name)
```

@module CABINET 951 KEYBOARD The 951 keyboard's jacks. Every oscillator already plays the key, so PITCH carries TRANSPOSE alone (octaves): into a filter's CV it opens it further up the keyboard. GATE is the key's S-trigger, held while the key is. Jacks: PITCH, GATE. Knobs: TRANSPOSE.

Table: Parameters of keyboard951

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |

## ribbon956

```text
ribbon956(r, name, k)
```

@module CABINET 956 RIBBON 0 The 956 ribbon controller: a finger along the ribbon is a pitch. Here the ribbon is panel knob K (0 is SHAPE, which lanes and modulation move while the note sounds), from no change at its bottom to RANGE octaves up at its top. Jacks: PITCH, GATE (the key's). Knobs: RANGE.

Table: Parameters of ribbon956

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `k` |  |  |

## envelope911

```text
envelope911(r, name, t1, t2, esus, t3)
```

@module CABINET 911 ENVELOPE 5 300 0.6 400 The 911 envelope generator: up over T1 when triggered, down over T2 to the sustain level E SUS while the trigger is held, down to nothing over T3 once it lets go. Made with times in ms; its knobs turn them in seconds (E SUS 0 to 1). TRIGGER is cabled from the key; any gate patched there fires it instead (a sequencer's clock or its stages). Jacks: TRIGGER; OUT. Knobs: T1, T2, E SUS, T3.

Table: Parameters of envelope911

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `t1` |  |  |
| `t2` |  |  |
| `esus` |  |  |
| `t3` |  |  |

## trigdelay911a

```text
trigdelay911a(r, name, d1, d2)
```

@module CABINET 911A DELAY 0.25 0.5 The 911A dual trigger delay: each trigger in comes out DELAY seconds later and lasts as long as it is held (an envelope that waits before it opens). Both are fired by the key until another trigger is cabled. Two switches couple them: PARALLEL at 1 fires the second from the first's trigger, SERIES at 1 as the first comes out, so its delay follows on. Jacks in: TRIG 1, TRIG 2. Out: OUT 1, OUT 2. Knobs: DELAY 1, DELAY 2, PARALLEL, SERIES.

Table: Parameters of trigdelay911a

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `d1` |  |  |
| `d2` |  |  |

## follower912

```text
follower912(r, name, response, threshold)
```

@module CABINET 912 FOLLOWER 20 0.1 The 912 envelope follower: the size of a signal, smoothed over RESPONSE ms, as a control (an external voice opening a filter), and a gate while it is louder than THRESHOLD. Jacks: IN; ENVELOPE, TRIGGER. Knobs: RESPONSE, GAIN, THRESHOLD.

Table: Parameters of follower912

| Parameter | Type | Description |
| --- | --- | --- |
| `r` |  |  |
| `name` |  |  |
| `response` |  |  |
| `threshold` |  |  |
