# Sound program nodes

<!-- reference -->

Lists the nodes of a sound design, the boxes you wire together to make an effect or a voice.

Sound runs through some wires and control numbers through others. Controls change once in every 64 samples, and sounds change on every sample. A signal is loud at 1 and -1. In a voice, a frequency is a multiple of the note, so 1 is its pitch.

An input with a control of the same name takes the wire when there is one, and the control when there is none.

## IN

Gives the sound of the track, left and right.

Outputs: `L`, `R`.

See also: [`OUT`](words-dsp.md#out), [`KEY`](words-dsp.md#key).

## OUT

Ends the design. What is wired here goes on to the mixer.

Inputs: `L`, `R`.

See also: [`IN`](words-dsp.md#in), [`MIX`](words-dsp.md#mix).

## KNOB

Gives the value of one of the knobs, spread over a range.

Inputs: `x`. Outputs: `v`.

Table: Parameters of KNOB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `knob` | 0 to 21 | 0 | Sets which knob it reads, counted from 0. |
| `lo` | -100000 to 100000 | 0 | Sets the value with the knob at its lowest. |
| `hi` | -100000 to 100000 | 1 | Sets the value with the knob at its highest. |
| `curve` | 0 to 1 | 0 | Sets the spacing. At 0 it is even, and at 1 it is exponential, which suits frequencies. |

See also: [`NUMBER`](words-dsp.md#number), [`Cx`](words-dsp.md#cx).

## SEND

Sends a sound out of a rack to the NEURON sound that the rack is a slot of.

Inputs: `in`.

Table: Parameters of SEND

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `port` | 0 to 7 | 0 | Picks which of the eight ways out it uses, counted from 0. |

See also: [`RECEIVE`](words-dsp.md#receive), [Modular racks](../racks.md).

## RECEIVE

Brings a sound into a rack from the NEURON sound that the rack is a slot of.

Outputs: `out`.

Table: Parameters of RECEIVE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `port` | 0 to 7 | 0 | Picks which of the eight ways in it uses, counted from 0. |

See also: [`SEND`](words-dsp.md#send), [`slotsin`](lib-euro-cube.md#slotsin).

## AUX OUT

Gives a rack another stereo output, one of four. Each goes to a group that the track chooses, or with the main output of the rack.

Inputs: `L`, `R`.

Table: Parameters of AUX OUT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `n` | 1 to 4 | 1 | Picks which of the four outputs it is. Two nodes with one number are added. |
| `amt` | 0 to 16 | 1 | Multiplies the sound. |

See also: [`track.auxOut`](cmd-track.md#track-auxout), [Modular racks](../racks.md).

## MODEL

Stands for a model of the engine in a rack, such as a bow or a string. The model runs beside the program of the rack.

Table: Parameters of MODEL

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `patch` | 0 to 63 | 0 | Picks the NEURON sound when the model is a whole one, counted from 0. |

See also: [`design.model`](cmd-design.md#design-model), [`MODEL IN`](words-dsp.md#model-in), [`MODEL OUT`](words-dsp.md#model-out).

## MODEL IN

Carries a knob and a cable into one input of a model.

Inputs: `in`.

Table: Parameters of MODEL IN

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `v` | -1000000000000 to 1000000000000 | 0 | Sets the value of the input, in its own unit. |
| `amt` | -16 to 16 | 1 | Sets how far a cable moves the input. |

See also: [`MODEL`](words-dsp.md#model), [`MODEL OUT`](words-dsp.md#model-out).

## MODEL OUT

Gives one output of a model to the rest of the rack.

Outputs: `out`.

See also: [`MODEL`](words-dsp.md#model), [`MODEL IN`](words-dsp.md#model-in).

## JOINT IN

Joins a model to another, so that each feels the other, as a string feels a bow. It takes a cable from a **JOINT OUT**.

Inputs: `joint`.

Table: Parameters of JOINT IN

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `kind` | 0 to 3 | 0 | Sets the type of joint: 0 lets the two ends decide, 1 holds them together, 2 is a spring, and 3 turns movement into force. |
| `amount` | 0 to 1 | 1 | Sets how firmly the two are joined, from apart at 0 to rigid at 1. |
| `ratio` | 0.01 to 100 | 1 | Gives more force for less movement, as a lever does. It matches a light part to a heavy one. |
| `stiff` | 0 to 1 | 0.5 | Sets how stiff the spring is. |
| `loss` | 0 to 1 | 0.1 | Sets how much energy the spring loses. |

See also: [`JOINT OUT`](words-dsp.md#joint-out), [`MODEL`](words-dsp.md#model), [Models of instruments](../models.md).

## JOINT OUT

Offers the place where a model can be joined to another. A cable from it goes to a **JOINT IN**.

Outputs: `joint`.

See also: [`JOINT IN`](words-dsp.md#joint-in), [`MODEL`](words-dsp.md#model).

## NUMBER

Gives a number that does not change.

Outputs: `v`.

Table: Parameters of NUMBER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `v` | -100000 to 100000 | 1 | Sets the number. |

See also: [`KNOB`](words-dsp.md#knob), [`C+`](words-dsp.md#c).

## BEATS

Gives the length of a number of beats in seconds at the tempo of the song. Wire it to a delay to keep the echoes in time.

Outputs: `secs`.

Table: Parameters of BEATS

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `beats` | 0.0625 to 16 | 1 | Sets the number of beats. A quarter note is 1. |

See also: [`DELAY`](words-dsp.md#delay), [`CLOCK`](words-dsp.md#clock).

## C+

Adds two controls.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of C+

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 0 | Sets the first number when nothing is wired to it. |
| `b` | -100000 to 100000 | 0 | Sets the second number when nothing is wired to it. |

See also: [`Cx`](words-dsp.md#cx), [`C/`](words-dsp.md#c).

## Cx

Multiplies two controls.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of Cx

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 1 | Sets the first number when nothing is wired to it. |
| `b` | -100000 to 100000 | 1 | Sets the second number when nothing is wired to it. |

See also: [`C+`](words-dsp.md#c), [`C/`](words-dsp.md#c).

## C/

Divides the first control by the second. A division by 0 gives 0.

Inputs: `a`, `b`. Outputs: `v`.

Table: Parameters of C/

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `a` | -100000 to 100000 | 1 | Sets the number that is divided. |
| `b` | -100000 to 100000 | 1 | Sets the number it is divided by. |

See also: [`C+`](words-dsp.md#c), [`Cx`](words-dsp.md#cx).

## GAIN

Multiplies a sound by a number, which changes its level.

Inputs: `in`, `amt`. Outputs: `out`.

Table: Parameters of GAIN

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `amt` | -16 to 16 | 1 | Sets the number. At 1 the level stays, and below 0 the wave is turned over. |

See also: [`MIX`](words-dsp.md#mix), [`VELOCITY`](words-dsp.md#velocity).

## ADD

Adds two sounds.

Inputs: `a`, `b`. Outputs: `out`.

See also: [`MIX`](words-dsp.md#mix), [`MULT`](words-dsp.md#mult).

## MULT

Multiplies two sounds. Two tones give ring modulation, and an envelope gives a change of level.

Inputs: `a`, `b`. Outputs: `out`.

See also: [`GAIN`](words-dsp.md#gain), [`FUNC`](words-dsp.md#func), [`SINE`](words-dsp.md#sine).

## PAIR

Sets the levels of two sounds. With a cable in one input alone, that sound comes out of both outputs.

Inputs: `in1`, `in2`, `amt1`, `amt2`. Outputs: `1`, `2`.

Table: Parameters of PAIR

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `amt1` | -16 to 16 | 0.6 | Sets the level of the first sound. |
| `amt2` | -16 to 16 | 0.6 | Sets the level of the second sound. |

See also: [`GAIN`](words-dsp.md#gain), [`PAN`](words-dsp.md#pan).

## PAN

Places a sound between left and right, equally loud all the way.

Inputs: `in`, `pan`, `cv`. Outputs: `L`, `R`.

Table: Parameters of PAN

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `pan` | -1 to 1 | 0 | Sets the place, from -1 at the left to 1 at the right. A signal at **cv** adds to it. |

See also: [`PAIR`](words-dsp.md#pair), [`GAIN`](words-dsp.md#gain).

## MIX

Fades from one sound to another.

Inputs: `a`, `b`, `x`. Outputs: `out`.

Table: Parameters of MIX

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `x` | 0 to 1 | 0.5 | Sets the balance, from only **a** at 0 to only **b** at 1. |

See also: [`ADD`](words-dsp.md#add), [`GAIN`](words-dsp.md#gain).

## LOWPASS

Removes the sound above a frequency.

Inputs: `in`, `hz`. Outputs: `out`.

Table: Parameters of LOWPASS

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 10 to 20000 | 2000 | Sets the frequency, in hertz. |
| `q` | 0.1 to 40 | 0.707 | Sets how narrow or how sharp the filter is. |

See also: [`HIGHPASS`](words-dsp.md#highpass), [`LADDER`](words-dsp.md#ladder), [`SVF`](words-dsp.md#svf).

## HIGHPASS

Removes the sound below a frequency.

Inputs: `in`, `hz`. Outputs: `out`.

Table: Parameters of HIGHPASS

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 10 to 20000 | 200 | Sets the frequency, in hertz. |
| `q` | 0.1 to 40 | 0.707 | Sets how narrow or how sharp the filter is. |

See also: [`LOWPASS`](words-dsp.md#lowpass), [`BANDPASS`](words-dsp.md#bandpass).

## ALLPASS

Turns the phase around a frequency and keeps the level. Mixed with the original it cuts a notch, as a phaser does.

Inputs: `in`, `hz`. Outputs: `out`.

Table: Parameters of ALLPASS

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 10 to 20000 | 1000 | Sets the frequency, in hertz. |
| `q` | 0.1 to 40 | 0.707 | Sets how narrow or how sharp the filter is. |

See also: [`MIX`](words-dsp.md#mix), [`LFO`](words-dsp.md#lfo).

## BANDPASS

Keeps the band around a frequency.

Inputs: `in`, `hz`. Outputs: `out`.

Table: Parameters of BANDPASS

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 10 to 20000 | 1000 | Sets the frequency, in hertz. |
| `q` | 0.1 to 40 | 2 | Sets how narrow or how sharp the filter is. |

See also: [`BANK`](words-dsp.md#bank), [`SVF`](words-dsp.md#svf).

## BUTTER

Removes the sound past a frequency, with a flat response before it. The sound is 3 dB down at the frequency.

Inputs: `in`, `hz`. Outputs: `out`.

Table: Parameters of BUTTER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 10 to 20000 | 1000 | Sets the frequency, in hertz. |
| `order` | 1 to 8 | 4 | Sets the steepness. Each one adds 6 dB an octave. |
| `high` | 0 to 1 | 0 | Turns it into a high-pass filter at 1. |

See also: [`ELLIPTIC`](words-dsp.md#elliptic), [`XOVER`](words-dsp.md#xover).

## ELLIPTIC

Removes the sound past a frequency with a sharper corner than **BUTTER** at the same order.

Inputs: `in`, `hz`. Outputs: `out`.

Table: Parameters of ELLIPTIC

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 10 to 20000 | 1000 | Sets the frequency, in hertz. |
| `order` | 2 to 8 | 4 | Sets the steepness, from 2 to 8. |
| `ripple` | 0.05 to 3 | 0.5 | Sets the ripple in the part that passes, in dB. |
| `stop` | 20 to 100 | 60 | Sets how far down the rest goes, in dB. |
| `high` | 0 to 1 | 0 | Turns it into a high-pass filter at 1. |

See also: [`BUTTER`](words-dsp.md#butter), [`XOVER`](words-dsp.md#xover).

## XOVER

Splits the sound at a frequency into a low part and a high part that add up to a flat response.

Inputs: `in`, `hz`. Outputs: `low`, `high`.

Table: Parameters of XOVER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 10 to 20000 | 1000 | Sets the frequency, in hertz. |
| `slope` | 0 to 2 | 1 | Sets the steepness: 0 is 12 dB an octave, 1 is 24 and 2 is 48. |

See also: [`BANK`](words-dsp.md#bank), [`BUTTER`](words-dsp.md#butter).

## DELAY

Plays the sound again a time later. A loop of wires must pass through one, or through **Z1**, **TAPE** or **FEEDBACK**.

Inputs: `in`, `secs`. Outputs: `out`.

Table: Parameters of DELAY

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `secs` | 0.0015 to 6.4 | 0.25 | Sets the delay, in seconds. |
| `max` | 0.01 to 6.4 | 1 | Sets the longest time the line can hold, in seconds. |

See also: [`BEATS`](words-dsp.md#beats), [`FEEDBACK`](words-dsp.md#feedback), [`TAPE`](words-dsp.md#tape).

## LFO

Gives a slow sine that goes both ways from 0.

Inputs: `hz`, `depth`. Outputs: `out`.

Table: Parameters of LFO

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 0 to 2000 | 1 | Sets how many times a second it goes round. |
| `depth` | -16 to 16 | 1 | Sets how far it goes each way. |

See also: [`FUNC`](words-dsp.md#func), [`DRIFT`](words-dsp.md#drift), [`RAMP`](words-dsp.md#ramp).

## NOISE

Gives white noise.

Outputs: `out`.

See also: [`SH`](words-dsp.md#sh), [`BANDPASS`](words-dsp.md#bandpass).

## KEY

Gives the sound of the key track of the insert as one channel. Its second output is 1 while there is a key track and 0 without one.

Outputs: `key`, `on`.

See also: [`FOLLOW`](words-dsp.md#follow), [`VOCODE`](words-dsp.md#vocode).

## DRIVE

Pushes the sound into a smooth curve that rounds its peaks and adds harmonics.

Inputs: `in`, `drive`. Outputs: `out`.

Table: Parameters of DRIVE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `drive` | 0 to 100 | 2 | Sets how hard the sound is driven in. |

See also: [`SATURATE`](words-dsp.md#saturate), [`CLIP`](words-dsp.md#clip), [`UP`](words-dsp.md#up).

## SATURATE

Rounds the peaks with a gentle curve, the one the echo effect uses in its loop.

Inputs: `in`. Outputs: `out`.

See also: [`DRIVE`](words-dsp.md#drive), [`DELAY`](words-dsp.md#delay).

## MIN

Gives the smaller of two signals.

Inputs: `a`, `b`. Outputs: `out`.

See also: [`MAX`](words-dsp.md#max), [`CLIP`](words-dsp.md#clip).

## MAX

Gives the larger of two signals.

Inputs: `a`, `b`. Outputs: `out`.

See also: [`MIN`](words-dsp.md#min), [`CLIP`](words-dsp.md#clip).

## ROUND

Gives the nearest whole number.

Inputs: `in`. Outputs: `out`.

See also: [`FLOOR`](words-dsp.md#floor), [`QUANT`](words-dsp.md#quant).

## PICK

Gives A while the third input is over a half, and B if not.

Inputs: `a`, `b`, `on`. Outputs: `out`.

See also: [`GREATER`](words-dsp.md#greater), [`MIX`](words-dsp.md#mix).

## CLIP

Cuts the peaks off flat at a level, for a hard distortion.

Inputs: `in`. Outputs: `out`.

Table: Parameters of CLIP

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `level` | 0 to 16 | 1 | Sets the level. |

See also: [`DRIVE`](words-dsp.md#drive), [`UP`](words-dsp.md#up).

## SINE

Turns a signal into a sine, one full wave for each rise of 1. With **RAMP** in front it is an oscillator.

Inputs: `in`. Outputs: `out`.

See also: [`RAMP`](words-dsp.md#ramp), [`TABLE`](words-dsp.md#table), [`FOLD`](words-dsp.md#fold).

## RECTIFY

Turns the lower half of the wave up, which gives the size of the signal.

Inputs: `in`. Outputs: `out`.

See also: [`FOLLOW`](words-dsp.md#follow), [`SMOOTH`](words-dsp.md#smooth).

## FLOOR

Rounds a signal down to a whole number, which makes steps from a slope.

Inputs: `in`. Outputs: `out`.

See also: [`QUANT`](words-dsp.md#quant), [`STEPS`](words-dsp.md#steps).

## FOLLOW

Gives the loudness of the sound as a smooth curve.

Inputs: `in`. Outputs: `out`.

Table: Parameters of FOLLOW

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `ms` | 0.1 to 2000 | 10 | Sets how slowly it follows, in milliseconds. |

See also: [`CONTROL`](words-dsp.md#control), [`RECTIFY`](words-dsp.md#rectify), [`KEY`](words-dsp.md#key).

## CONTROL

Turns a sound into a control, read once in every 64 samples. An envelope can then move an input that takes controls.

Inputs: `in`. Outputs: `v`.

See also: [`FOLLOW`](words-dsp.md#follow), [`LFO`](words-dsp.md#lfo).

## SMOOTH

Slows the changes of a signal.

Inputs: `in`. Outputs: `out`.

Table: Parameters of SMOOTH

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `ms` | 0.1 to 2000 | 10 | Sets how slowly it moves, in milliseconds. |

See also: [`SLEW`](words-dsp.md#slew), [`FOLLOW`](words-dsp.md#follow).

## ENCODE

Places a sound in a sound field of four channels, which can be turned and then heard in stereo.

Inputs: `in`, `az`, `el`. Outputs: `w`, `x`, `y`, `z`.

Table: Parameters of ENCODE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `az` | -180 to 180 | 0 | Sets the direction in degrees. 90 is left, -90 is right and 180 is behind. |
| `el` | -90 to 90 | 0 | Sets the height in degrees, with 90 for straight up. |

See also: [`ROTATE`](words-dsp.md#rotate), [`DECODE`](words-dsp.md#decode).

## ROTATE

Turns the whole sound field.

Inputs: `w`, `x`, `y`, `z`, `yaw`, `tilt`. Outputs: `w`, `x`, `y`, `z`.

Table: Parameters of ROTATE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `yaw` | -360 to 360 | 0 | Sets the turn to the left, in degrees. |
| `tilt` | -180 to 180 | 0 | Sets how far the front goes up, in degrees. |

See also: [`ENCODE`](words-dsp.md#encode), [`DECODE`](words-dsp.md#decode).

## DECODE

Plays the sound field in stereo, as two microphones in it would hear it.

Inputs: `w`, `x`, `y`, `z`. Outputs: `l`, `r`.

Table: Parameters of DECODE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `width` | 0 to 90 | 60 | Sets how far each microphone points to its side, in degrees. |
| `shape` | 0 to 1 | 0.5 | Sets what the microphones hear: all round at 0, the front at 0.5 and front and back at 1. |

See also: [`ENCODE`](words-dsp.md#encode), [`ROTATE`](words-dsp.md#rotate).

## VCO

Plays a saw, a pulse and a triangle at one pitch, each at its own output, without the false tones of a digital wave.

Inputs: `hz`, `pitch`, `fm`, `sync`, `width`. Outputs: `saw`, `pulse`, `tri`.

Table: Parameters of VCO

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 0 to 20000 | 110 | Sets the frequency, in hertz. |
| `width` | 0.02 to 0.98 | 0.5 | Sets the width of the pulse. |
| `fmamt` | 0 to 16 | 1 | Sets how strongly the **fm** input bends the frequency. |
| `steady` | 0 to 1 | 0 | At 1 it starts each note at the beginning of its wave and never drifts, as a counter must. |

> **Note:** The **sync** input starts the wave again each time its signal rises through 0.

See also: [`LADDER`](words-dsp.md#ladder), [`HERTZ`](words-dsp.md#hertz), [`DRIFT`](words-dsp.md#drift), [`SINE`](words-dsp.md#sine).

## LADDER

Removes the sound above a frequency at 24 dB an octave, with a resonance that is softly clipped.

Inputs: `in`, `hz`, `res`. Outputs: `out`.

Table: Parameters of LADDER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 0.1 to 20000 | 1000 | Sets the frequency, in hertz. |
| `res` | 0 to 1.2 | 0.5 | Sets the resonance. From 1 the filter plays a tone of its own. |
| `drive` | 0.1 to 16 | 1 | Sets how hard the sound is driven in. |

See also: [`DIODE`](words-dsp.md#diode), [`SVF`](words-dsp.md#svf), [`FUNC`](words-dsp.md#func).

## SVF

Filters at 12 dB an octave as a low-pass, a band-pass, a high-pass or a notch.

Inputs: `in`, `hz`, `res`. Outputs: `out`.

Table: Parameters of SVF

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 0.1 to 20000 | 1000 | Sets the frequency, in hertz. |
| `res` | 0 to 1 | 0.3 | Sets the resonance. |
| `mode` | 0 to 4 | 0 | Sets the type: 0 low-pass, 1 band-pass, 2 high-pass, 3 notch, and 4 a move from low to high. |
| `morph` | 0 to 1 | 0.5 | Sets the place between low-pass and high-pass in mode 4. |

See also: [`LADDER`](words-dsp.md#ladder), [`LOWPASS`](words-dsp.md#lowpass).

## DIODE

Removes the sound above a frequency with four stages that load each other, for a squelching resonance.

Inputs: `in`, `hz`, `res`. Outputs: `out`.

Table: Parameters of DIODE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 0.1 to 20000 | 1000 | Sets the frequency, in hertz. |
| `res` | 0 to 1 | 0.5 | Sets the resonance. |
| `drive` | 0.1 to 16 | 1 | Sets how hard the sound is driven in. |
| `thin` | 0 to 1 | 0 | Sets how much bass is taken out of the resonance. |

See also: [`LADDER`](words-dsp.md#ladder), [`SVF`](words-dsp.md#svf).

## POLES

Runs a ladder filter and mixes its stages, which gives sixteen kinds of filter from one.

Inputs: `in`, `hz`, `res`, `morph`. Outputs: `out`.

Table: Parameters of POLES

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 0.1 to 20000 | 1000 | Sets the frequency, in hertz. |
| `res` | 0 to 1.2 | 0.5 | Sets the resonance. |
| `morph` | 0 to 1 | 0 | Moves from the first kind to the second. |
| `drive` | 0.1 to 16 | 1 | Sets how hard the sound is driven in. |
| `one` | 0 to 7 | 0 | Picks the first kind, from 0 to 7: lows, bands and mixtures. |
| `two` | 0 to 7 | 0 | Picks the second kind, from 0 to 7: highs, notches and phase. |

See also: [`LADDER`](words-dsp.md#ladder), [`SVF`](words-dsp.md#svf).

## PHASER

Turns the phase of a sound in stages that sweep together, with feedback round them. Mix it with the dry sound to hear the notches.

Inputs: `in`, `hz`, `fb`. Outputs: `out`.

Table: Parameters of PHASER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 0.1 to 20000 | 700 | Sets the frequency, in hertz. |
| `fb` | -0.98 to 0.98 | 0 | Sets how much goes round again. Below 0 it goes round upside down. |
| `stages` | 0 to 3 | 1 | Picks how many stages there are: 0 for 4, 1 for 6, 2 for 8 and 3 for 12. |
| `spread` | 0 to 3 | 0 | Sets how far apart the stages are, in octaves. |

See also: [`ALLPASS`](words-dsp.md#allpass), [`LFO`](words-dsp.md#lfo).

## RING

Delays a sound by up to 85 milliseconds. A frequency sets the time, so with feedback it rings at that pitch. It is the one delay a voice can hold.

Inputs: `in`, `hz`, `fb`. Outputs: `out`, `taps`.

Table: Parameters of RING

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 0.1 to 20000 | 200 | Sets the frequency, in hertz. |
| `fb` | -1.1 to 1.1 | 0 | Sets how much goes round again. Below 0 it goes round upside down. |
| `tone` | 200 to 20000 | 8000 | Sets how bright each repeat is, in hertz. |
| `tap1` | -1 to 1 | 0 | Sets the level of the first of six places along the line. |
| `tap2` | -1 to 1 | 0 | Sets the level of the second place along the line. |
| `tap3` | -1 to 1 | 0 | Sets the level of the third place along the line. |
| `tap4` | -1 to 1 | 0 | Sets the level of the fourth place along the line. |
| `tap5` | -1 to 1 | 0 | Sets the level of the fifth place along the line. |
| `tap6` | -1 to 1 | 0 | Sets the level of the sixth place along the line. |

See also: [`COMB`](words-dsp.md#comb), [`DELAY`](words-dsp.md#delay).

## CHASE

Plays an oscillator that follows the pitch of the sound going in, a little late.

Inputs: `in`, `hz`. Outputs: `saw`, `square`, `error`.

Table: Parameters of CHASE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 0.0001 to 20000 | 1 | Sets the frequency, in hertz. |
| `lag` | 0.1 to 5000 | 20 | Sets how slowly it follows, in milliseconds. |
| `range` | 0 to 6 | 2 | Sets how far it can be pulled, in octaves. |
| `times` | 1 to 32 | 1 | Sets how many times the pitch it plays. |
| `type` | 0 to 2 | 0 | Picks how the two are compared: 0 for the waves, 1 for their edges, 2 for a switch that the edges turn. |

See also: [`VCO`](words-dsp.md#vco), [`FOLLOW`](words-dsp.md#follow).

## COMB

Adds the sound to itself one cycle later, so it rings at a pitch.

Inputs: `in`, `hz`. Outputs: `out`.

Table: Parameters of COMB

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 20 to 20000 | 220 | Sets the frequency, in hertz. |
| `res` | 0 to 1 | 0.7 | Sets how long it rings. |
| `mode` | 0 to 2 | 0 | Sets the type: 0 rings on all harmonics, 1 on the odd ones, and 2 is a flanger. |
| `damp` | 0 to 1 | 0 | Darkens the ring. In mode 2 it sets the mix. |

See also: [`FEEDBACK`](words-dsp.md#feedback), [`DELAY`](words-dsp.md#delay).

## FOLD

Turns the wave back each time it passes 1 or -1, which adds harmonics.

Inputs: `in`, `fold`. Outputs: `out`.

Table: Parameters of FOLD

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `fold` | 0 to 16 | 2 | Sets how far the wave is pushed, and so how many folds it has. |
| `bias` | -1 to 1 | 0 | Moves the wave off center, which adds even harmonics. |

See also: [`DRIVE`](words-dsp.md#drive), [`SINE`](words-dsp.md#sine), [`UP`](words-dsp.md#up).

## LPG

Opens a filter and the level together when **ctl** rises and closes them slowly after it. A short pulse gives a pluck.

Inputs: `in`, `ctl`. Outputs: `out`.

Table: Parameters of LPG

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `mode` | 0 to 2 | 0 | Sets what it moves: 0 both, 1 the level alone, 2 the filter alone. |
| `attack` | 0.1 to 200 | 2 | Sets the time to open, in milliseconds. |
| `fall` | 5 to 5000 | 250 | Sets the time to close, in milliseconds. |
| `hz` | 1 to 20000 | 12000 | Sets the frequency of the filter when it is open. |
| `range` | 0 to 12 | 9 | Sets how many octaves the filter closes. |

See also: [`FUNC`](words-dsp.md#func), [`GATE`](words-dsp.md#gate), [`STAGE`](words-dsp.md#stage).

## FUNC

Gives a curve that rises and falls between 0 and 1, as an envelope or as a repeating wave.

Inputs: `trig`, `rise`, `fall`. Outputs: `out`.

Table: Parameters of FUNC

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `mode` | 0 to 2 | 0 | Sets how it starts: 0 once for each trigger, 1 over and over, 2 as an envelope that holds while the trigger is high. |
| `rise` | 0.0002 to 60 | 0.01 | Sets the time to rise, in seconds. |
| `fall` | 0.0002 to 60 | 0.3 | Sets the time to fall, in seconds. |
| `shape` | -1 to 1 | 0 | Bends the curve, from slow at first at -1 to quick at first at 1. |

See also: [`GATE`](words-dsp.md#gate), [`LFO`](words-dsp.md#lfo), [`LPG`](words-dsp.md#lpg).

## SH

Holds the signal as it was when the trigger last rose. With noise in, each trigger gives a new random value.

Inputs: `in`, `trig`. Outputs: `out`.

See also: [`NOISE`](words-dsp.md#noise), [`STEPS`](words-dsp.md#steps), [`QUANT`](words-dsp.md#quant).

## SLEW

Follows a signal no faster than a set speed, for a glide between notes.

Inputs: `in`, `up`, `down`. Outputs: `out`.

Table: Parameters of SLEW

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `up` | 0 to 60 | 0.05 | Sets the seconds it takes to rise by 1. |
| `down` | 0 to 60 | 0.05 | Sets the seconds it takes to fall by 1. |

See also: [`SMOOTH`](words-dsp.md#smooth), [`STEPS`](words-dsp.md#steps).

## STEPS

Runs through up to sixteen stages, each with a value of its own, as a sequencer does.

Inputs: `hz`, `pulse`, `reset`, `count`. Outputs: `at`, `v`.

Table: Parameters of STEPS

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 0 to 1000 | 4 | Sets the speed in stages. In a voice it counts stages for each cycle of the note, unless **HERTZ** is wired in. |
| `stages` | 1 to 16 | 8 | Sets how many stages there are, from 1 to 16. |
| `count` | 1 to 16 | 16 | Sets how many of its stages it plays. It takes a wire. |
| `once` | 0 to 1 | 0 | Stops at the last stage at 1, and repeats at 0. |
| `timing` | -4 to 4 | 0 | Sets how much the value of a stage changes its speed, in octaves. |
| `play1` | 0 to 1 | 1 | Plays stage 1 at 1 and skips it at 0. |
| `play2` | 0 to 1 | 1 | Plays stage 2 at 1 and skips it at 0. |
| `play3` | 0 to 1 | 1 | Plays stage 3 at 1 and skips it at 0. |
| `play4` | 0 to 1 | 1 | Plays stage 4 at 1 and skips it at 0. |
| `play5` | 0 to 1 | 1 | Plays stage 5 at 1 and skips it at 0. |
| `play6` | 0 to 1 | 1 | Plays stage 6 at 1 and skips it at 0. |
| `play7` | 0 to 1 | 1 | Plays stage 7 at 1 and skips it at 0. |
| `play8` | 0 to 1 | 1 | Plays stage 8 at 1 and skips it at 0. |
| `play9` | 0 to 1 | 1 | Plays stage 9 at 1 and skips it at 0. |
| `play10` | 0 to 1 | 1 | Plays stage 10 at 1 and skips it at 0. |
| `play11` | 0 to 1 | 1 | Plays stage 11 at 1 and skips it at 0. |
| `play12` | 0 to 1 | 1 | Plays stage 12 at 1 and skips it at 0. |
| `play13` | 0 to 1 | 1 | Plays stage 13 at 1 and skips it at 0. |
| `play14` | 0 to 1 | 1 | Plays stage 14 at 1 and skips it at 0. |
| `play15` | 0 to 1 | 1 | Plays stage 15 at 1 and skips it at 0. |
| `play16` | 0 to 1 | 1 | Plays stage 16 at 1 and skips it at 0. |
| `v1` | -5 to 5 | 0 | Sets the value of stage 1. |
| `v2` | -5 to 5 | 0 | Sets the value of stage 2. |
| `v3` | -5 to 5 | 0 | Sets the value of stage 3. |
| `v4` | -5 to 5 | 0 | Sets the value of stage 4. |
| `v5` | -5 to 5 | 0 | Sets the value of stage 5. |
| `v6` | -5 to 5 | 0 | Sets the value of stage 6. |
| `v7` | -5 to 5 | 0 | Sets the value of stage 7. |
| `v8` | -5 to 5 | 0 | Sets the value of stage 8. |
| `v9` | -5 to 5 | 0 | Sets the value of stage 9. |
| `v10` | -5 to 5 | 0 | Sets the value of stage 10. |
| `v11` | -5 to 5 | 0 | Sets the value of stage 11. |
| `v12` | -5 to 5 | 0 | Sets the value of stage 12. |
| `v13` | -5 to 5 | 0 | Sets the value of stage 13. |
| `v14` | -5 to 5 | 0 | Sets the value of stage 14. |
| `v15` | -5 to 5 | 0 | Sets the value of stage 15. |
| `v16` | -5 to 5 | 0 | Sets the value of stage 16. |

> **Note:** A signal at **pulse** moves to the next stage each time it rises, and one at **reset** goes back to the first.

See also: [`ROW`](words-dsp.md#row), [`STAGE`](words-dsp.md#stage), [`QUANT`](words-dsp.md#quant), [`HERTZ`](words-dsp.md#hertz).

## ROW

Adds another row of values to a sequencer. Wire **at** from **STEPS** to it.

Inputs: `at`. Outputs: `v`, `glide`.

Table: Parameters of ROW

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `stages` | 1 to 16 | 8 | Sets how many stages there are, from 1 to 16. |
| `v1` | -5 to 5 | 0 | Sets the value of stage 1. |
| `v2` | -5 to 5 | 0 | Sets the value of stage 2. |
| `v3` | -5 to 5 | 0 | Sets the value of stage 3. |
| `v4` | -5 to 5 | 0 | Sets the value of stage 4. |
| `v5` | -5 to 5 | 0 | Sets the value of stage 5. |
| `v6` | -5 to 5 | 0 | Sets the value of stage 6. |
| `v7` | -5 to 5 | 0 | Sets the value of stage 7. |
| `v8` | -5 to 5 | 0 | Sets the value of stage 8. |
| `v9` | -5 to 5 | 0 | Sets the value of stage 9. |
| `v10` | -5 to 5 | 0 | Sets the value of stage 10. |
| `v11` | -5 to 5 | 0 | Sets the value of stage 11. |
| `v12` | -5 to 5 | 0 | Sets the value of stage 12. |
| `v13` | -5 to 5 | 0 | Sets the value of stage 13. |
| `v14` | -5 to 5 | 0 | Sets the value of stage 14. |
| `v15` | -5 to 5 | 0 | Sets the value of stage 15. |
| `v16` | -5 to 5 | 0 | Sets the value of stage 16. |

> **Note:** The **glide** output slopes from each value to the next.

See also: [`STEPS`](words-dsp.md#steps), [`STAGE`](words-dsp.md#stage).

## GATES

Gives a gate from a row of sixteen switches: 1 while a stage that is on plays. Wire **at** from **STEPS** to it.

Inputs: `at`. Outputs: `out`.

Table: Parameters of GATES

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `v1` | 0 to 1 | 0 | Switches stage 1 on at 1. |
| `v2` | 0 to 1 | 0 | Switches stage 2 on at 1. |
| `v3` | 0 to 1 | 0 | Switches stage 3 on at 1. |
| `v4` | 0 to 1 | 0 | Switches stage 4 on at 1. |
| `v5` | 0 to 1 | 0 | Switches stage 5 on at 1. |
| `v6` | 0 to 1 | 0 | Switches stage 6 on at 1. |
| `v7` | 0 to 1 | 0 | Switches stage 7 on at 1. |
| `v8` | 0 to 1 | 0 | Switches stage 8 on at 1. |
| `v9` | 0 to 1 | 0 | Switches stage 9 on at 1. |
| `v10` | 0 to 1 | 0 | Switches stage 10 on at 1. |
| `v11` | 0 to 1 | 0 | Switches stage 11 on at 1. |
| `v12` | 0 to 1 | 0 | Switches stage 12 on at 1. |
| `v13` | 0 to 1 | 0 | Switches stage 13 on at 1. |
| `v14` | 0 to 1 | 0 | Switches stage 14 on at 1. |
| `v15` | 0 to 1 | 0 | Switches stage 15 on at 1. |
| `v16` | 0 to 1 | 0 | Switches stage 16 on at 1. |

See also: [`STEPS`](words-dsp.md#steps), [`ROW`](words-dsp.md#row).

## STAGE

Gives 1 while one stage of a sequencer plays and 0 for the rest.

Inputs: `at`. Outputs: `out`.

Table: Parameters of STAGE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `stage` | 0 to 16 | 0 | Sets the stage. At 0 it gives a clock that is 1 for the first half of every stage. |

See also: [`STEPS`](words-dsp.md#steps), [`FUNC`](words-dsp.md#func), [`LPG`](words-dsp.md#lpg).

## QUANT

Moves a pitch to the nearest note of a scale. The pitch is counted in octaves.

Inputs: `in`. Outputs: `out`.

Table: Parameters of QUANT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `scale` | 0 to 4095 | 0 | Sets the scale. At 0 it is the scale of the song. Any other number adds 1, 2, 4 and so on for each semitone it holds, so major is 2741. |
| `key` | 0 to 11 | 0 | Sets the root of a scale of your own, from 0 for C to 11 for B. |
| `grid` | 0 to 7 | 0 | Picks a scale by number: 1 octaves, 2 fifths, 3 a major chord, 4 a minor chord, 5 major, 6 minor, 7 all twelve. At 0 the scale setting is used. |

See also: [`STEPS`](words-dsp.md#steps), [`SH`](words-dsp.md#sh), [`VCO`](words-dsp.md#vco).

## AND

Gives 1 while both signals are over a half, and 0 if not.

Inputs: `a`, `b`. Outputs: `out`.

See also: [`OR`](words-dsp.md#or), [`GREATER`](words-dsp.md#greater).

## OR

Gives 1 while either signal is over a half, and 0 if not.

Inputs: `a`, `b`. Outputs: `out`.

See also: [`AND`](words-dsp.md#and), [`GREATER`](words-dsp.md#greater).

## GREATER

Gives 1 while the first signal is above the second, and 0 if not. A wave against a level gives a pulse.

Inputs: `a`, `b`. Outputs: `out`.

See also: [`AND`](words-dsp.md#and), [`FOLLOW`](words-dsp.md#follow).

## DRIFT

Gives a slow random movement that differs in every note. On the pitch of an oscillator it puts each note a little out of tune.

Outputs: `out`.

Table: Parameters of DRIFT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `rate` | 0.01 to 20 | 0.5 | Sets how often it picks a new aim, in times a second. |
| `depth` | 0 to 1 | 0.02 | Sets how far it goes each way. |
| `mode` | 0 to 1 | 0 | Sets the kind. At 1 it also starts out of tune and moves more slowly. |

See also: [`VCO`](words-dsp.md#vco), [`LFO`](words-dsp.md#lfo).

## GATE

Gives 1 while the key is held and 0 after it. It starts and ends an envelope.

Outputs: `v`.

See also: [`FUNC`](words-dsp.md#func), [`VELOCITY`](words-dsp.md#velocity).

## VELOCITY

Gives how hard the key was struck, from 0 to 1.

Outputs: `v`.

See also: [`GATE`](words-dsp.md#gate), [`GAIN`](words-dsp.md#gain).

## HERTZ

Gives a frequency in real hertz. In a voice it keeps an LFO at one speed for every note.

Inputs: `hz`. Outputs: `v`.

Table: Parameters of HERTZ

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 0 to 20000 | 1 | Sets the frequency, in hertz. |

See also: [`LFO`](words-dsp.md#lfo), [`VCO`](words-dsp.md#vco), [`STEPS`](words-dsp.md#steps).

## NATIVE

Runs one of the built-in inserts inside the design.

Inputs: `L`, `R`, `p1`, `p2`, `p3`, `p4`. Outputs: `L`, `R`.

Table: Parameters of NATIVE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `fx` | 0 to 65 | 0 | Sets which insert it is, by number. |
| `mode` | 0 to 9 | 0 | Sets its mode, by number. |
| `p1` | 0 to 100 | 50 | Sets the first control of the insert. |
| `p2` | 0 to 100 | 50 | Sets the second control of the insert. |
| `p3` | 0 to 100 | 50 | Sets the third control of the insert. |
| `p4` | 0 to 100 | 50 | Sets the fourth control of the insert. |

See also: [Insert effects](ref-inserts.md), [`BLOCK`](words-dsp.md#block).

## BLOCK

Runs another design of yours as one node.

Inputs: `L`, `R`, `K1`, `K2`, `K3`, `K4`. Outputs: `L`, `R`.

Table: Parameters of BLOCK

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `K1` | 0 to 1 | 0.5 | Sets the first knob of that design. |
| `K2` | 0 to 1 | 0.5 | Sets the second knob of that design. |
| `K3` | 0 to 1 | 0.5 | Sets the third knob of that design. |
| `K4` | 0 to 1 | 0.5 | Sets the fourth knob of that design. |

See also: [`NATIVE`](words-dsp.md#native), [`EXPR`](words-dsp.md#expr).

## EXPR

Calculates a formula of its two inputs and the first four knobs, such as `a * (1 + lfo(5) * k1)`.

Inputs: `a`, `b`. Outputs: `out`.

See also: [Words in an effect block](words-effect.md), [`BLOCK`](words-dsp.md#block).

## RAMP

Gives a line that rises from 0 to 1 and starts again. It drives a **SINE**, a **TABLE** or the head of a **TAPE**.

Inputs: `hz`. Outputs: `out`.

Table: Parameters of RAMP

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hz` | 0 to 20000 | 1 | Sets how many times a second it rises. |
| `phase` | 0 to 1 | 0 | Sets the place where it starts. |

See also: [`SINE`](words-dsp.md#sine), [`TABLE`](words-dsp.md#table), [`CLOCK`](words-dsp.md#clock).

## Z1

Plays the sound one sample later, so that a loop of wires can be as short as one sample.

Inputs: `in`. Outputs: `out`.

See also: [`FEEDBACK`](words-dsp.md#feedback), [`DELAY`](words-dsp.md#delay).

## TAPE

Records the sound and plays it back at four places at once. The places can move, which bends the pitch.

Inputs: `in`, `t1`, `t2`, `t3`, `t4`. Outputs: `h1`, `h2`, `h3`, `h4`.

Table: Parameters of TAPE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `t1` | 0.0015 to 6.4 | 0.25 | Sets how far back the first head reads, in seconds. |
| `t2` | 0.0015 to 6.4 | 0.5 | Sets how far back the second head reads, in seconds. |
| `t3` | 0.0015 to 6.4 | 0.75 | Sets how far back the third head reads, in seconds. |
| `t4` | 0.0015 to 6.4 | 1 | Sets how far back the fourth head reads, in seconds. |
| `max` | 0.01 to 6.4 | 1 | Sets the longest time the line can hold, in seconds. |

See also: [`DELAY`](words-dsp.md#delay), [`RAMP`](words-dsp.md#ramp).

## FFT

Splits the sound into a spectrum, the level and the phase of many narrow bands called bins. The spectral nodes work on it.

Inputs: `in`. Outputs: `spec`.

Table: Parameters of FFT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `size` | 256 to 2048 | 1024 | Sets the number of points: 256, 512, 1024 or 2048. More points tell pitches apart better and blur time. |

See also: [`IFFT`](words-dsp.md#ifft), [`FREEZE`](words-dsp.md#freeze), [`BLUR`](words-dsp.md#blur).

## IFFT

Turns a spectrum back into sound.

Inputs: `spec`. Outputs: `out`.

See also: [`FFT`](words-dsp.md#fft).

## FREEZE

Holds the spectrum, so the sound of a moment goes on.

Inputs: `spec`, `hold`. Outputs: `spec`.

Table: Parameters of FREEZE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `hold` | 0 to 1 | 0 | Holds it when over a half. |

See also: [`BLUR`](words-dsp.md#blur), [`FFT`](words-dsp.md#fft).

## BLUR

Slows the change of level in every bin, which smears the sound in time.

Inputs: `spec`, `amt`, `ms`. Outputs: `spec`.

Table: Parameters of BLUR

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `amt` | 0 to 0.999 | 0.9 | Sets how much of the last level stays each time. |
| `ms` | 0 to 10000 | 0 | Sets the time of the smear, in milliseconds. The longer of the two controls counts. |

See also: [`FREEZE`](words-dsp.md#freeze), [`FFT`](words-dsp.md#fft).

## SHIFT

Moves the whole spectrum up or down by the same number of hertz, so harmonics no longer line up.

Inputs: `spec`, `bins`, `hz`. Outputs: `spec`.

Table: Parameters of SHIFT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `bins` | -512 to 512 | 4 | Sets the move in bins. |
| `hz` | -8000 to 8000 | 0 | Sets a further move in hertz. |

See also: [`BINS`](words-dsp.md#bins), [`FFT`](words-dsp.md#fft).

## MORPH

Mixes two spectra. With nothing at **b** it takes the key track.

Inputs: `a`, `b`, `mag`, `phase`. Outputs: `spec`.

Table: Parameters of MORPH

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `mag` | 0 to 1 | 0.5 | Sets how far the levels go from **a** to **b**. |
| `phase` | 0 to 1 | 0.5 | Sets how far the phases go from **a** to **b**. |

See also: [`VOCODE`](words-dsp.md#vocode), [`KEY`](words-dsp.md#key).

## KEEP

Keeps the loudest bins and silences the rest, which leaves a few pure tones.

Inputs: `spec`, `n`. Outputs: `spec`.

Table: Parameters of KEEP

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `n` | 0 to 1025 | 16 | Sets how many bins stay. |

See also: [`BINS`](words-dsp.md#bins), [`FFT`](words-dsp.md#fft).

## ROBOT

Sets every phase to 0, which gives a voice one flat, buzzing pitch.

Inputs: `spec`. Outputs: `spec`.

Table: Parameters of ROBOT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `whisper` | 0 to 1 | 0 | Gives every bin a random phase at 1, which turns a voice into a whisper. |

See also: [`VOCODE`](words-dsp.md#vocode), [`FFT`](words-dsp.md#fft).

## VOCODE

Puts the shape of one spectrum on another, so a voice can speak through a synthesizer. With nothing at **mod** it takes the key track.

Inputs: `carrier`, `mod`, `width`. Outputs: `spec`.

Table: Parameters of VOCODE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `width` | 1 to 64 | 8 | Sets over how many bins the shape is smoothed. A small number is clearer. |

See also: [`MORPH`](words-dsp.md#morph), [`TIMES`](words-dsp.md#times), [`KEY`](words-dsp.md#key).

## BINS

Changes the level of the part of the spectrum between two frequencies.

Inputs: `spec`, `lo`, `hi`, `pass`, `stop`. Outputs: `spec`.

Table: Parameters of BINS

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `lo` | 0 to 24000 | 200 | Sets the lower frequency, in hertz. |
| `hi` | 0 to 24000 | 2000 | Sets the upper frequency, in hertz. |
| `pass` | 0 to 16 | 1 | Sets the level between them. |
| `stop` | 0 to 16 | 0 | Sets the level outside them. |

See also: [`KEEP`](words-dsp.md#keep), [`CURVE`](words-dsp.md#curve).

## CURVE

Multiplies the spectrum by a curve, spread from the lowest bin to the highest.

Inputs: `spec`, `curve`. Outputs: `spec`.

See also: [`BINS`](words-dsp.md#bins), [`FFT`](words-dsp.md#fft).

## CONV

Plays the sound through the recorded response of a space or a speaker, with no delay.

Inputs: `in`. Outputs: `out`.

Table: Parameters of CONV

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `ir` | 0 to 4 | 3 | Sets the response: 0 room, 1 sheet, 2 coil, 3 small box, 4 large box. |
| `ms` | 1 to 50 | 20 | Sets how much of the start of it is used, in milliseconds. |

See also: [`CONVOLVER`](ref-inserts.md#convolver), [`DELAY`](words-dsp.md#delay).

## CLOCK

Gives a line that rises from 0 to 1 over a number of beats, in time with the bar.

Inputs: `beats`. Outputs: `phase`.

Table: Parameters of CLOCK

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `beats` | 0.0625 to 64 | 4 | Sets the length in beats. |
| `hold` | 0 to 1 | 0 | Stops the line when the song stops at 1. |

See also: [`RAMP`](words-dsp.md#ramp), [`BEATS`](words-dsp.md#beats).

## FEEDBACK

Adds the sound to its own output from a short time ago, one sample at a time, as a comb or a flanger does.

Inputs: `in`, `secs`, `fb`, `damp`. Outputs: `out`.

Table: Parameters of FEEDBACK

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `secs` | 0.00005 to 1 | 0.005 | Sets the time, in seconds. |
| `fb` | -0.999 to 0.999 | 0.5 | Sets how much comes back. A number below 0 comes back turned over. |
| `damp` | 0 to 0.99 | 0 | Darkens what comes back. |
| `max` | 0.01 to 1 | 0.1 | Sets the longest time the line can hold, in seconds. |
| `tap` | 0 to 1 | 0 | Gives the echo alone at 1. |

See also: [`COMB`](words-dsp.md#comb), [`DELAY`](words-dsp.md#delay), [`Z1`](words-dsp.md#z1).

## UP

Starts a part of the design that runs at another speed. A distortion inside it makes fewer false tones at a higher speed.

Inputs: `in`. Outputs: `out`.

Table: Parameters of UP

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `rate` | 0 to 4 | 0 | Sets the speed: 0 twice, 1 four times, 2 eight times, 3 half, 4 a quarter. Twice the speed costs twice as much. |

See also: [`DOWN`](words-dsp.md#down), [`CLIP`](words-dsp.md#clip), [`FOLD`](words-dsp.md#fold).

## DOWN

Ends the part of the design that **UP** started.

Inputs: `in`. Outputs: `out`.

See also: [`UP`](words-dsp.md#up).

## TABLE

Reads a stored curve, as a wave played by a phase or as a shape the sound goes through.

Inputs: `in`. Outputs: `out`.

Table: Parameters of TABLE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `wave` | 0 to 5 | 0 | Sets which curve it is. |
| `mode` | 0 to 1 | 0 | Sets the use. At 0 a phase plays a wave, and at 1 the sound goes through a curve. |

> **Note:** The waves of mode 0 are sine, triangle, saw, square, half sine and pulse. The curves of mode 1 are sine, rounded, fold, cube, steps and third harmonic.

See also: [`RAMP`](words-dsp.md#ramp), [`SINE`](words-dsp.md#sine), [`DRIVE`](words-dsp.md#drive).

## BANK

Splits the sound into bands of equal width in octaves.

Inputs: `in`, `lo`, `hi`. Outputs: `bands`.

Table: Parameters of BANK

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `bands` | 1 to 32 | 16 | Sets the number of bands. |
| `lo` | 20 to 20000 | 100 | Sets the frequency of the lowest band, in hertz. |
| `hi` | 20 to 20000 | 8000 | Sets the frequency of the highest band, in hertz. |
| `q` | 0.5 to 40 | 4 | Sets how narrow or how sharp the filter is. |
| `steep` | 0 to 1 | 0 | Filters each band twice at 1. |

See also: [`SUM`](words-dsp.md#sum), [`ENVS`](words-dsp.md#envs), [`XOVER`](words-dsp.md#xover).

## ENVS

Gives the loudness of each band.

Inputs: `bands`, `fall`. Outputs: `bands`.

Table: Parameters of ENVS

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `rise` | 0.1 to 1000 | 2 | Sets how slowly it rises, in milliseconds. |
| `fall` | 0.1 to 5000 | 50 | Sets how slowly it falls, in milliseconds. |

See also: [`BANK`](words-dsp.md#bank), [`TIMES`](words-dsp.md#times).

## TIMES

Multiplies two sets of bands one by one. The loudness of one on the sound of the other makes a vocoder.

Inputs: `a`, `b`. Outputs: `bands`.

See also: [`ENVS`](words-dsp.md#envs), [`SUM`](words-dsp.md#sum), [`VOCODE`](words-dsp.md#vocode).

## TURN

Moves the bands round, so each one plays at the place of another.

Inputs: `bands`, `by`. Outputs: `bands`.

Table: Parameters of TURN

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `by` | -32 to 32 | 1 | Sets how many places they move. |

See also: [`BANK`](words-dsp.md#bank), [`SUM`](words-dsp.md#sum).

## SUM

Adds the bands back into one sound.

Inputs: `bands`. Outputs: `out`.

See also: [`BANK`](words-dsp.md#bank), [`SPREAD`](words-dsp.md#spread).

## SPREAD

Adds the bands back into a stereo sound, with every other band to the left or the right.

Inputs: `bands`, `width`. Outputs: `L`, `R`.

Table: Parameters of SPREAD

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `width` | 0 to 1 | 0.5 | Sets how far apart they are. |

See also: [`SUM`](words-dsp.md#sum), [`BANK`](words-dsp.md#bank).

## BAND

Gives one band alone.

Inputs: `bands`. Outputs: `out`.

Table: Parameters of BAND

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| `band` | 0 to 31 | 0 | Sets which band it is, with 0 for the lowest. |

See also: [`BANK`](words-dsp.md#bank), [`SUM`](words-dsp.md#sum).

## Related topics

- [The effects rack](../effects-rack.md)
- [The effect block](../effects.md)
- [The sound of a track](../sound.md)
- [Filters](../filters.md)
