# Sound program nodes

<!-- reference -->

## IN

The track, left and right.

Outputs: `L`, `R`.

## OUT

What comes out, left and right.

Inputs: `L`, `R`.

## KNOB

An insert knob (1 to 16: knob 0 to 15), from lo to hi (curve 1 is exponential); x cabled, x (0 to 1) turns it instead.

Inputs: `x`. Outputs: `v`.

Table: Parameters of KNOB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `knob` | 0 to 15 | 0 |  |
| `lo` | -100000 to 100000 | 0 |  |
| `hi` | -100000 to 100000 | 1 |  |
| `curve` | 0 to 1 | 0 |  |

## NUMBER

A number.

Outputs: `v`.

Table: Parameters of NUMBER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `v` | -100000 to 100000 | 1 |  |

## BEATS

A length in beats, in seconds at the song's tempo.

Outputs: `secs`.

Table: Parameters of BEATS

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `beats` | 0.0625 to 16 | 1 |  |

## C+

A + b.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of C+

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 |  |
| `b` | -100000 to 100000 | 0 |  |

## Cx

A x B.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of Cx

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 1 |  |
| `b` | -100000 to 100000 | 1 |  |

## C/

A / b (0 when b is 0): a rate over a count, a frequency over a ratio.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of C/

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 1 |  |
| `b` | -100000 to 100000 | 1 |  |

## GAIN

The signal times amt.

Inputs: `in`, `amt`. Outputs: `out`.

Table: Parameters of GAIN

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `amt` | -16 to 16 | 1 |  |

## ADD

Two signals added.

Inputs: `a`, `b`. Outputs: `out`.

## MULT

Two signals multiplied (a ring modulator).

Inputs: `a`, `b`. Outputs: `out`.

## MIX

A to b by x.

Inputs: `a`, `b`, `x`. Outputs: `out`.

Table: Parameters of MIX

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `x` | 0 to 1 | 0.5 |  |

## LOWPASS

A low-pass filter.

Inputs: `in`, `hz`. Outputs: `out`.

Table: Parameters of LOWPASS

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 10 to 20000 | 2000 |  |
| `q` | 0.1 to 40 | 0.707 |  |

## HIGHPASS

A high-pass filter.

Inputs: `in`, `hz`. Outputs: `out`.

Table: Parameters of HIGHPASS

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 10 to 20000 | 200 |  |
| `q` | 0.1 to 40 | 0.707 |  |

## ALLPASS

An all-pass: the phase turned, the level kept.

Inputs: `in`, `hz`. Outputs: `out`.

Table: Parameters of ALLPASS

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 10 to 20000 | 1000 |  |
| `q` | 0.1 to 40 | 0.707 |  |

## BANDPASS

A band-pass filter: the band round hz kept at its level, q its narrowness.

Inputs: `in`, `hz`. Outputs: `out`.

Table: Parameters of BANDPASS

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 10 to 20000 | 1000 |  |
| `q` | 0.1 to 40 | 2 |  |

## BUTTER

A butterworth filter of any order, 1 to 8 (6 db an octave each): flat, 3 db down at hz. high 1: a high-pass.

Inputs: `in`, `hz`. Outputs: `out`.

Table: Parameters of BUTTER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 10 to 20000 | 1000 |  |
| `order` | 1 to 8 | 4 |  |
| `high` | 0 to 1 | 0 |  |

## ELLIPTIC

The steepest filter of an order, 2 to 8: ripple db in the pass band to hz, the stop band stop db down, notches between. high 1: a high-pass.

Inputs: `in`, `hz`. Outputs: `out`.

Table: Parameters of ELLIPTIC

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 10 to 20000 | 1000 |  |
| `order` | 2 to 8 | 4 |  |
| `ripple` | 0.05 to 3 | 0.5 |  |
| `stop` | 20 to 100 | 60 |  |
| `high` | 0 to 1 | 0 |  |

## XOVER

A crossover: the signal split at hz into low and high that add back flat. slope 0 12 db an octave, 1 24, 2 48 (linkwitz-riley).

Inputs: `in`, `hz`. Outputs: `low`, `high`.

Table: Parameters of XOVER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 10 to 20000 | 1000 |  |
| `slope` | 0 to 2 | 1 |  |

## DELAY

A delay line (max: its memory). a loop must go through one.

Inputs: `in`, `secs`. Outputs: `out`.

Table: Parameters of DELAY

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `secs` | 0.0015 to 6.4 | 0.25 |  |
| `max` | 0.01 to 6.4 | 1 |  |

## LFO

A sine, -depth to depth.

Inputs: `hz`, `depth`. Outputs: `out`.

Table: Parameters of LFO

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 0 to 2000 | 1 |  |
| `depth` | -16 to 16 | 1 |  |

## NOISE

White noise.

Outputs: `out`.

## KEY

The second input: the track the insert's key names, mono (silent with none). on: 1 while it has one, else 0.

Outputs: `key`, `on`.

## DRIVE

Driven into a soft clip (tanh).

Inputs: `in`, `drive`. Outputs: `out`.

Table: Parameters of DRIVE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `drive` | 0 to 100 | 2 |  |

## SATURATE

The echo's gentle cubic.

Inputs: `in`. Outputs: `out`.

## CLIP

Clipped hard at level.

Inputs: `in`. Outputs: `out`.

Table: Parameters of CLIP

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `level` | 0 to 16 | 1 |  |

## SINE

SIN(2 PI x IN): A CYCLE EACH TIME THE SIGNAL CLIMBS 1 (BHASKARA'S, WITHIN 0.2%).

Inputs: `in`. Outputs: `out`.

## RECTIFY

The signal's size (abs).

Inputs: `in`. Outputs: `out`.

## FOLLOW

An envelope: the size, smoothed over ms.

Inputs: `in`. Outputs: `out`.

Table: Parameters of FOLLOW

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `ms` | 0.1 to 2000 | 10 |  |

## CONTROL

A signal read as a control (its last value, every 64 samples): an envelope steering a filter.

Inputs: `in`. Outputs: `v`.

## SMOOTH

A one-pole low-pass over ms.

Inputs: `in`. Outputs: `out`.

Table: Parameters of SMOOTH

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `ms` | 0.1 to 2000 | 10 |  |

## ENCODE

A sound placed in a field: az degrees round (90 left, -90 right, 180 behind), el up. out: w x y z (first-order ambisonics).

Inputs: `in`, `az`, `el`. Outputs: `w`, `x`, `y`, `z`.

Table: Parameters of ENCODE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `az` | -180 to 180 | 0 |  |
| `el` | -90 to 90 | 0 |  |

## ROTATE

The whole field turned: yaw degrees round (to the left), then tilt (the front up).

Inputs: `w`, `x`, `y`, `z`, `yaw`, `tilt`. Outputs: `w`, `x`, `y`, `z`.

Table: Parameters of ROTATE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `yaw` | -360 to 360 | 0 |  |
| `tilt` | -180 to 180 | 0 |  |

## DECODE

The field heard in stereo: two microphones at width degrees left and right. shape 0 all round, 0.5 a cardioid, 1 a figure of eight.

Inputs: `w`, `x`, `y`, `z`. Outputs: `l`, `r`.

Table: Parameters of DECODE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `width` | 0 to 90 | 60 |  |
| `shape` | 0 to 1 | 0.5 |  |

## VCO

AN OSCILLATOR WITHOUT ALIASING: SAW, PULSE (ITS WIDTH) AND TRIANGLE AT HZ, RAISED PITCH OCTAVES. SYNC STARTS ITS CYCLE OVER EACH TIME THAT SIGNAL RISES THROUGH 0; FM x FMAMT BENDS ITS FREQUENCY, THROUGH ZERO AND BACKWARDS.

Inputs: `hz`, `pitch`, `fm`, `sync`, `width`. Outputs: `saw`, `pulse`, `tri`.

Table: Parameters of VCO

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 0 to 20000 | 110 |  |
| `width` | 0.02 to 0.98 | 0.5 |  |
| `fmamt` | 0 to 16 | 1 |  |

## LADDER

THE LADDER FILTER: FOUR POLES, 24 dB AN OCTAVE, THE FEEDBACK SOFTLY CLIPPED. AT RES 1 IT SINGS ON ITS OWN AT HZ. HZ AND RES TAKE SIGNALS: AN ENVELOPE SWEEPS IT.

Inputs: `in`, `hz`, `res`. Outputs: `out`.

Table: Parameters of LADDER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 0.1 to 20000 | 1000 |  |
| `res` | 0 to 1.2 | 0.5 |  |
| `drive` | 0.1 to 16 | 1 |  |

## SVF

THE STATE-VARIABLE FILTER, 12 dB AN OCTAVE, ITS BAND SOFTLY CLIPPED. MODE 0 LOW-PASS, 1 BAND, 2 HIGH, 3 NOTCH, 4 LOW TO HIGH BY MORPH. HZ AND RES TAKE SIGNALS.

Inputs: `in`, `hz`, `res`. Outputs: `out`.

Table: Parameters of SVF

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 0.1 to 20000 | 1000 |  |
| `res` | 0 to 1 | 0.3 |  |
| `mode` | 0 to 4 | 0 |  |
| `morph` | 0 to 1 | 0.5 |  |

## DIODE

The diode ladder: four poles solved together, rubbery and squelchy, the input driven into its diodes. thin takes the bass out of its feedback. hz and res take signals.

Inputs: `in`, `hz`, `res`. Outputs: `out`.

Table: Parameters of DIODE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 0.1 to 20000 | 1000 |  |
| `res` | 0 to 1 | 0.5 |  |
| `drive` | 0.1 to 16 | 1 |  |
| `thin` | 0 to 1 | 0 |  |

## COMB

A comb: the signal and itself 1/hz ago, fed back by res, so it rings at hz. mode 0 plus, 1 minus (hollow, odd harmonics), 2 flange (damp: the mix). damp darkens the ring.

Inputs: `in`, `hz`. Outputs: `out`.

Table: Parameters of COMB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 20 to 20000 | 220 |  |
| `res` | 0 to 1 | 0.7 |  |
| `mode` | 0 to 2 | 0 |  |
| `damp` | 0 to 1 | 0 |  |

## FOLD

The wavefolder: the signal times fold, plus bias, turned back each time it passes 1 or -1. more fold, more harmonics.

Inputs: `in`, `fold`. Outputs: `out`.

Table: Parameters of FOLD

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `fold` | 0 to 16 | 2 |  |
| `bias` | -1 to 1 | 0 |  |

## LPG

The low-pass gate: ctl (0 to 1) opens a filter and the level together, at once (attack ms), and lets go slowly (fall ms), quick from the top and long at the bottom: a pluck from a pulse. hz: fully open, range octaves down when shut. mode 0 both, 1 the level alone, 2 the filter alone.

Inputs: `in`, `ctl`. Outputs: `out`.

Table: Parameters of LPG

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `mode` | 0 to 2 | 0 |  |
| `attack` | 0.1 to 200 | 2 |  |
| `fall` | 5 to 5000 | 250 |  |
| `hz` | 1 to 20000 | 12000 |  |
| `range` | 0 to 12 | 9 |  |

## FUNC

A function generator, 0 to 1: it rises (seconds) and falls. mode 0: fired each time trig rises over a half. mode 1: it cycles, an lfo. mode 2: held at the top while trig is high, a gate's envelope. shape bends it: -1 slow at first, 1 quick at first.

Inputs: `trig`, `rise`, `fall`. Outputs: `out`.

Table: Parameters of FUNC

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `mode` | 0 to 2 | 0 |  |
| `rise` | 0.0002 to 60 | 0.01 |  |
| `fall` | 0.0002 to 60 | 0.3 |  |
| `shape` | -1 to 1 | 0 |  |

## SH

Sample and hold: the signal as it was when trig last rose over a half. noise in: a new random value each time.

Inputs: `in`, `trig`. Outputs: `out`.

## SLEW

A slew: the signal followed no faster than 1 in up seconds rising, down seconds falling. a glide between notes; a gate made an envelope. a knob in starts where the knob is.

Inputs: `in`. Outputs: `out`.

Table: Parameters of SLEW

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `up` | 0 to 60 | 0.05 |  |
| `down` | 0 to 60 | 0.05 |  |

## STEPS

A sequencer's stages, up to sixteen: hz stages a cycle of the note (hertz in: a second), or a stage each time pulse rises over a half; reset back to the first. at: the stage and its place in it, into row and stage. play 0 skips a stage, once stops at the last. v: a knob a stage; timing, octaves of pace a unit of it.

Inputs: `hz`, `pulse`, `reset`. Outputs: `at`, `v`.

Table: Parameters of STEPS

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 0 to 1000 | 4 |  |
| `stages` | 1 to 16 | 8 |  |
| `once` | 0 to 1 | 0 |  |
| `timing` | -4 to 4 | 0 |  |
| `play1` | 0 to 1 | 1 |  |
| `play2` | 0 to 1 | 1 |  |
| `play3` | 0 to 1 | 1 |  |
| `play4` | 0 to 1 | 1 |  |
| `play5` | 0 to 1 | 1 |  |
| `play6` | 0 to 1 | 1 |  |
| `play7` | 0 to 1 | 1 |  |
| `play8` | 0 to 1 | 1 |  |
| `play9` | 0 to 1 | 1 |  |
| `play10` | 0 to 1 | 1 |  |
| `play11` | 0 to 1 | 1 |  |
| `play12` | 0 to 1 | 1 |  |
| `play13` | 0 to 1 | 1 |  |
| `play14` | 0 to 1 | 1 |  |
| `play15` | 0 to 1 | 1 |  |
| `play16` | 0 to 1 | 1 |  |
| `v1` | -5 to 5 | 0 |  |
| `v2` | -5 to 5 | 0 |  |
| `v3` | -5 to 5 | 0 |  |
| `v4` | -5 to 5 | 0 |  |
| `v5` | -5 to 5 | 0 |  |
| `v6` | -5 to 5 | 0 |  |
| `v7` | -5 to 5 | 0 |  |
| `v8` | -5 to 5 | 0 |  |
| `v9` | -5 to 5 | 0 |  |
| `v10` | -5 to 5 | 0 |  |
| `v11` | -5 to 5 | 0 |  |
| `v12` | -5 to 5 | 0 |  |
| `v13` | -5 to 5 | 0 |  |
| `v14` | -5 to 5 | 0 |  |
| `v15` | -5 to 5 | 0 |  |
| `v16` | -5 to 5 | 0 |  |

## ROW

A row of knobs, one a stage of the sequencer cabled to at. v: the stage's. glide: each sloping to the next.

Inputs: `at`. Outputs: `v`, `glide`.

Table: Parameters of ROW

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `stages` | 1 to 16 | 8 |  |
| `v1` | -5 to 5 | 0 |  |
| `v2` | -5 to 5 | 0 |  |
| `v3` | -5 to 5 | 0 |  |
| `v4` | -5 to 5 | 0 |  |
| `v5` | -5 to 5 | 0 |  |
| `v6` | -5 to 5 | 0 |  |
| `v7` | -5 to 5 | 0 |  |
| `v8` | -5 to 5 | 0 |  |
| `v9` | -5 to 5 | 0 |  |
| `v10` | -5 to 5 | 0 |  |
| `v11` | -5 to 5 | 0 |  |
| `v12` | -5 to 5 | 0 |  |
| `v13` | -5 to 5 | 0 |  |
| `v14` | -5 to 5 | 0 |  |
| `v15` | -5 to 5 | 0 |  |
| `v16` | -5 to 5 | 0 |  |

## STAGE

A gate from a sequencer: 1 while stage plays, else 0. stage 0 is its clock, 1 for the first half of every stage.

Inputs: `at`. Outputs: `out`.

Table: Parameters of STAGE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `stage` | 0 to 16 | 0 |  |

## QUANT

A quantiser: a pitch in octaves moved to the nearest note of the song's key and scale (scale 0), or of your own: scale a sum of 1, 2, 4 ... 2048 for each semitone above key (major 2741).

Inputs: `in`. Outputs: `out`.

Table: Parameters of QUANT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `scale` | 0 to 4095 | 0 |  |
| `key` | 0 to 11 | 0 |  |

## AND

1 while a and b are both over a half, else 0.

Inputs: `a`, `b`. Outputs: `out`.

## OR

1 while a or b is over a half, else 0.

Inputs: `a`, `b`. Outputs: `out`.

## GREATER

1 while a is more than b, else 0: a comparator.

Inputs: `a`, `b`. Outputs: `out`.

## DRIFT

A slow random wander, -depth to depth, a new aim rate times a second, different in every note (mode 1: an old oscillator, starting off tune and wandering slower): into a vco's pitch, an oscillator never quite in tune.

Outputs: `out`.

Table: Parameters of DRIFT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `rate` | 0.01 to 20 | 0.5 |  |
| `depth` | 0 to 1 | 0.02 |  |
| `mode` | 0 to 1 | 0 |  |

## GATE

The key: 1 while it is held, 0 once it is let go. into a func's trig (mode 2), an envelope that lets go with the key.

Outputs: `v`.

## VELOCITY

How hard the key was struck, 0 to 1: into a gain, a louder note; into a filter, a brighter one.

Outputs: `v`.

## HERTZ

A frequency in real hz. in a voice, the harmonic that sounds at it: into a vco, an lfo the same at every pitch.

Inputs: `hz`. Outputs: `v`.

Table: Parameters of HERTZ

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 0 to 20000 | 1 |  |

## NATIVE

One of the machine's own inserts, in its c++: p1..p4 its four settings.

Inputs: `L`, `R`, `p1`, `p2`, `p3`, `p4`. Outputs: `L`, `R`.

Table: Parameters of NATIVE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `fx` | 0 to 57 | 0 |  |
| `mode` | 0 to 9 | 0 |  |
| `p1` | 0 to 100 | 50 |  |
| `p2` | 0 to 100 | 50 |  |
| `p3` | 0 to 100 | 50 |  |
| `p4` | 0 to 100 | 50 |  |

## BLOCK

A block of your own: a design saved as one. l and r its in and out, k1 to k4 its knobs.

Inputs: `L`, `R`, `K1`, `K2`, `K3`, `K4`. Outputs: `L`, `R`.

Table: Parameters of BLOCK

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `K1` | 0 to 1 | 0.5 |  |
| `K2` | 0 to 1 | 0.5 |  |
| `K3` | 0 to 1 | 0.5 |  |
| `K4` | 0 to 1 | 0.5 |  |

## EXPR

A formula over a, b and the knobs k1 to k4: a * (1 + lfo(5) * k1).

Inputs: `a`, `b`. Outputs: `out`.

## RAMP

A ramp from 0 to 1, hz times a second, starting at phase: into sine an oscillator, into a head's time a grain.

Inputs: `hz`. Outputs: `out`.

Table: Parameters of RAMP

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 0 to 20000 | 1 |  |
| `phase` | 0 to 1 | 0 |  |

## Z1

One sample late. a loop may go through it: the nodes on the loop run a sample at a time (a hand-made filter, a string).

Inputs: `in`. Outputs: `out`.

## TAPE

A tape with four heads: each plays what went in its t seconds ago, and t may move (max: its memory). a loop may go through it.

Inputs: `in`, `t1`, `t2`, `t3`, `t4`. Outputs: `h1`, `h2`, `h3`, `h4`.

Table: Parameters of TAPE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `t1` | 0.0015 to 6.4 | 0.25 |  |
| `t2` | 0.0015 to 6.4 | 0.5 |  |
| `t3` | 0.0015 to 6.4 | 0.75 |  |
| `t4` | 0.0015 to 6.4 | 1 |  |
| `max` | 0.01 to 6.4 | 1 |  |

## FFT

The signal as a spectrum: size points (256, 512, 1024 or 2048), a new one every quarter.

Inputs: `in`. Outputs: `spec`.

Table: Parameters of FFT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `size` | 256 to 2048 | 1024 |  |

## IFFT

A spectrum heard again, a frame late.

Inputs: `spec`. Outputs: `out`.

## FREEZE

While hold is over a half: the spectrum held, each bin still turning.

Inputs: `spec`, `hold`. Outputs: `spec`.

Table: Parameters of FREEZE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hold` | 0 to 1 | 0 |  |

## BLUR

Each bin's level smeared over time: by amt each hop, or over ms (the longer of the two).

Inputs: `spec`, `amt`, `ms`. Outputs: `spec`.

Table: Parameters of BLUR

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `amt` | 0 to 0.999 | 0.9 |  |
| `ms` | 0 to 10000 | 0 |  |

## SHIFT

The spectrum moved up (or down) by bins plus hz (a bin is the rate over the size).

Inputs: `spec`, `bins`, `hz`. Outputs: `spec`.

Table: Parameters of SHIFT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `bins` | -512 to 512 | 4 |  |
| `hz` | -8000 to 8000 | 0 |  |

## MORPH

A toward b: the levels by mag, the phases by phase. b not cabled: the key's spectrum.

Inputs: `a`, `b`, `mag`, `phase`. Outputs: `spec`.

Table: Parameters of MORPH

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `mag` | 0 to 1 | 0.5 |  |
| `phase` | 0 to 1 | 0.5 |  |

## KEEP

The n loudest bins, the rest silent.

Inputs: `spec`, `n`. Outputs: `spec`.

Table: Parameters of KEEP

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `n` | 0 to 1025 | 16 |  |

## ROBOT

Every phase zero: a robot. whisper 1: every phase at random.

Inputs: `spec`. Outputs: `spec`.

Table: Parameters of ROBOT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `whisper` | 0 to 1 | 0 |  |

## VOCODE

The carrier flattened, then shaped by mod's envelope (smoothed over width bins). mod not cabled: the key's spectrum.

Inputs: `carrier`, `mod`, `width`. Outputs: `spec`.

Table: Parameters of VOCODE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `width` | 1 to 64 | 8 |  |

## BINS

The bins from lo to hi times pass, the rest times stop.

Inputs: `spec`, `lo`, `hi`, `pass`, `stop`. Outputs: `spec`.

Table: Parameters of BINS

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `lo` | 0 to 24000 | 200 |  |
| `hi` | 0 to 24000 | 2000 |  |
| `pass` | 0 to 16 | 1 |  |
| `stop` | 0 to 16 | 0 |  |

## CURVE

Each bin times a curve: curve's 64 samples spread across the bins, low to high.

Inputs: `spec`, `curve`. Outputs: `spec`.

## CONV

Through an impulse (ir: room, sheet, coil, box 1x12, box 4x12), its first ms. none late.

Inputs: `in`. Outputs: `out`.

Table: Parameters of CONV

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `ir` | 0 to 4 | 3 |  |
| `ms` | 1 to 50 | 20 |  |

## CLOCK

The song's clock: a ramp from 0 to 1 every beats, locked to the bar. hold 1: it stops with the song.

Inputs: `beats`. Outputs: `phase`.

Table: Parameters of CLOCK

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `beats` | 0.0625 to 64 | 4 |  |
| `hold` | 0 to 1 | 0 |  |

## FEEDBACK

A loop through a line, a sample at a time: the signal plus what came out secs ago times fb (damp darkens it): a comb, a flanger. secs takes a signal. tap 1: the echo alone.

Inputs: `in`, `secs`, `fb`, `damp`. Outputs: `out`.

Table: Parameters of FEEDBACK

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `secs` | 0.00005 to 1 | 0.005 |  |
| `fb` | -0.999 to 0.999 | 0.5 |  |
| `damp` | 0 to 0.99 | 0 |  |
| `max` | 0.01 to 1 | 0.1 |  |
| `tap` | 0 to 1 | 0 |  |

## UP

Another rate: the nodes from here to its down run at it. rate 0 x2, 1 x4, 2 x8 (a clip or a fold aliases less, at two, four, eight times the price), 3 /2, 4 /4 (a slow part at half or a quarter the price). a one-sample loop inside runs at it.

Inputs: `in`. Outputs: `out`.

Table: Parameters of UP

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `rate` | 0 to 4 | 0 |  |

## DOWN

Back to the song's rate from its up.

Inputs: `in`. Outputs: `out`.

## TABLE

A table read. mode 0: a wave played by a phase (a ramp in): sine, triangle, saw, square, half sine, pulse. mode 1: the signal (-1 to 1) through a curve: sine, tanh, fold, cube, steps, third harmonic.

Inputs: `in`. Outputs: `out`.

Table: Parameters of TABLE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `wave` | 0 to 5 | 0 |  |
| `mode` | 0 to 1 | 0 |  |

## BANK

A bank of band-passes, even in octaves from lo to hi: the signal as bands. steep 1: two a band.

Inputs: `in`, `lo`, `hi`. Outputs: `bands`.

Table: Parameters of BANK

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `bands` | 1 to 32 | 16 |  |
| `lo` | 20 to 20000 | 100 |  |
| `hi` | 20 to 20000 | 8000 |  |
| `q` | 0.5 to 40 | 4 |  |
| `steep` | 0 to 1 | 0 |  |

## ENVS

Each band's level, rising in rise ms and falling in fall ms.

Inputs: `bands`, `fall`. Outputs: `bands`.

Table: Parameters of ENVS

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `rise` | 0.1 to 1000 | 2 |  |
| `fall` | 0.1 to 5000 | 50 |  |

## TIMES

Two banks multiplied band by band: one's levels on the other's bands, a vocoder.

Inputs: `a`, `b`. Outputs: `bands`.

## TURN

The bands moved round: band i takes band i + by.

Inputs: `bands`, `by`. Outputs: `bands`.

Table: Parameters of TURN

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `by` | -32 to 32 | 1 |  |

## SUM

The bands added back into one signal.

Inputs: `bands`. Outputs: `out`.

## SPREAD

The bands panned left and right in turn, by width.

Inputs: `bands`, `width`. Outputs: `L`, `R`.

Table: Parameters of SPREAD

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `width` | 0 to 1 | 0.5 |  |

## BAND

One band alone (0 the lowest).

Inputs: `bands`. Outputs: `out`.

Table: Parameters of BAND

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `band` | 0 to 31 | 0 |  |
