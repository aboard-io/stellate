# Filters

<!-- reference -->

Lists the filter models, what each one lets through and what its SHAPE control sets.

Every filter has a **CUTOFF**, the pitch where it starts to work, and a **RESONANCE**, which raises the sound at the cutoff. **SHAPE** does a different thing in each model, and the table names it. A slope of 12 dB an octave halves the level of a sound twice for each octave past the cutoff.

**Cost** compares how much of the processor each model takes. The filter sits after the operators of a sound, and each note has its own.

Table: filters

| Name | Cost | SHAPE sets | Description |
| --- | --- | --- | --- |
| **OFF** | 0 | nothing | Lets the sound through with no filter. |

## Classic

Table: Classic: filters

| Name | Cost | SHAPE sets | Description |
| --- | --- | --- | --- |
| **LOW 12** | 1 | nothing | Removes the sound above the cutoff at 12 dB an octave. |
| **LOW 24** | 1 | nothing | Removes the sound above the cutoff at 24 dB an octave, for a darker result than LOW 12 at the same cutoff. |
| **BAND** | 1 | nothing | Keeps the sound around the cutoff and removes both the bass and the treble. Resonance narrows the band. |
| **HIGH** | 1 | nothing | Removes the sound below the cutoff at 12 dB an octave. |
| **NOTCH** | 1 | nothing | Removes a narrow band at the cutoff and keeps the rest. A moving cutoff gives a hollow sweep. |
| **LOW 6** | 1 | nothing | Removes the treble gently, at 6 dB an octave. |
| **HIGH 24** | 3 | nothing | Removes the sound below the cutoff at 24 dB an octave. |
| **BAND 24** | 3 | nothing | Keeps a narrower band around the cutoff than BAND does, with steeper sides. |
| **PEAK** | 1 | gain | Raises or lowers a band around the cutoff and leaves the rest alone. SHAPE sets the change, up to 18 dB each way. |
| **TILT** | 1 | tilt | Raises the sound on one side of the cutoff and lowers the other, up to 6 dB each. SHAPE sets which side rises. |

## Ladders

Table: Ladders: filters

| Name | Cost | SHAPE sets | Description |
| --- | --- | --- | --- |
| **ACID 24** | 6 | nothing | Removes the sound above the cutoff with a four-stage ladder at 24 dB an octave. High resonance squelches as the cutoff moves. |
| **LADDER 24** | 4 | poles | Removes the sound above the cutoff with four stages that each distort when driven. SHAPE takes the output from an earlier stage, from 24 down to 6 dB an octave. |
| **DIODE 24** | 3 | thin | Removes the sound above the cutoff with four stages that load each other. SHAPE takes bass out of the resonance loop, up to 0.6 of the cutoff. |
| **OTA 24** | 3 | bass | Removes the sound above the cutoff at 24 dB an octave. SHAPE returns the bass that resonance takes away. |
| **POLE MIX** | 3 | mode | Mixes the outputs of four stages. SHAPE moves from a 24 dB low-pass through band-pass and notch to a 24 dB high-pass. |

## State var

Table: State var: filters

| Name | Cost | SHAPE sets | Description |
| --- | --- | --- | --- |
| **SVF MORPH** | 2 | morph | Moves between types at 12 dB an octave. SHAPE goes from low-pass through notch to high-pass. |
| **SVF 24** | 3 | morph | Moves between types at 24 dB an octave. SHAPE goes from low-pass through band-pass to high-pass. |
| **MULTI 12** | 1 | morph | Filters with two stages whose diodes clip hard, for a rough resonance. SHAPE goes from low-pass through band-pass to high-pass. |
| **CLIP 12** | 2 | clip | Removes the sound above the cutoff at 12 dB an octave with a clipped resonance. SHAPE drives the clipping. |
| **DUAL 12** | 3 | high | Runs a high-pass filter into a low-pass filter with a clipped resonance. SHAPE sets the high-pass cutoff, from 20 Hz to 10 kHz. |

## Character

Table: Character: filters

| Name | Cost | SHAPE sets | Description |
| --- | --- | --- | --- |
| **LPG** | 2 | vca | Lowers the brightness and the level together, as a low-pass gate does. It opens in about 4 ms and closes over 50 to 700 ms, more slowly as it darkens. SHAPE sets how much the level follows. |
| **PHASER** | 3 | stages | Shifts the phase in several stages and mixes the result with the sound, which cuts notches. SHAPE sets the number of stages, from 2 to 12, and resonance feeds them back. |
| **SLOPE** | 3 | slope | Removes the sound above the cutoff at the slope you choose. SHAPE sets it from 0 to 24 dB an octave. |
| **SCREAM 12** | 2 | scream | Removes the sound above the cutoff at 12 dB an octave, with diodes in the resonance that distort. SHAPE drives them harder. |

## Vocal

Table: Vocal: filters

| Name | Cost | SHAPE sets | Description |
| --- | --- | --- | --- |
| **VOWEL** | 2 | vowel | Gives the sound the three resonances of a vowel. SHAPE moves through "A E I O U", and the cutoff moves all three up or down. |
| **THROAT** | 3 | vowel | Gives the sound four resonances in a row, as a mouth does. SHAPE moves through "U O I E A". |

## Comb/reson

Table: Comb/reson: filters

| Name | Cost | SHAPE sets | Description |
| --- | --- | --- | --- |
| **COMB +** | 1 | damp | Adds a short delay tuned to the cutoff, which rings at that pitch and its harmonics. Resonance makes it ring longer, and SHAPE darkens the ring. |
| **COMB -** | 1 | damp | Rings as COMB + does but on the odd harmonics alone, for a hollow tone. SHAPE darkens the ring. |
| **FLANGE** | 1 | mix | Mixes the sound with a copy a very short time later. SHAPE sets how much of the copy, added or subtracted. |
| **RESONATOR** | 2 | ratios | Sends the sound through four tuned resonators. SHAPE changes the pitches between them, from harmonic through odd, bar and bell to drum skin. |

## Experimental

Table: Experimental: filters

| Name | Cost | SHAPE sets | Description |
| --- | --- | --- | --- |
| **FOLD 24** | 6 | fold | Removes the sound above the cutoff and folds the resonance back on itself, which adds harmonics. SHAPE folds it harder. |
| **RING 24** | 3 | ratio | Removes the sound above the cutoff and multiplies the resonance by a tone. SHAPE sets that tone from 1/8 to 8 times the cutoff. |
| **CHAOS** | 3 | ratio | Runs two filters that move the cutoff of each other. High resonance makes them unstable, and SHAPE sets the second cutoff from 1/4 to 4 times the first. |
| **FM CUT** | 1 | depth | Moves the cutoff with the sound itself, at the speed of the sound. SHAPE sets how far, which adds rough side tones. |
| **CRUSH 24** | 3 | crush | Removes the sound above the cutoff with stages of low resolution. SHAPE lowers it from 4096 steps to 4, for more noise and grit. |

## Chips

Table: Chips: filters

| Name | Cost | SHAPE sets | Description |
| --- | --- | --- | --- |
| **CHIP 12** | 2 | mode | Works as the filter of an 8-bit sound chip. The cutoff moves in steps from 30 Hz to 12 kHz, and resonance lowers the rest of the sound. SHAPE picks low, band or high and their mixtures. |
| **LED 12** | 1 | led | Works as the fixed output filter of a 16-bit computer, a soft roll-off from 4.4 kHz. SHAPE over half adds a steeper one at 3.3 kHz. CUTOFF and RESONANCE do nothing. |

## Steep

Table: Steep: filters

| Name | Cost | SHAPE sets | Description |
| --- | --- | --- | --- |
| **BUTTER** | 4 | poles | Removes the sound above the cutoff with a flat response below it. SHAPE sets 2, 4, 6 or 8 poles, and each pole adds 6 dB an octave. |
| **RIPPLE** | 3 | ripple | Removes the sound above the cutoff with a sharper corner than BUTTER. It leaves a ripple in the level below it, which SHAPE sets from 0.1 to 3 dB. |
| **ELLIPTIC** | 4 | stop | Removes the sound above the cutoff with the sharpest corner of the models. SHAPE sets how far down the rest goes, from 38 to 84 dB. |

## Related topics

- [The filters, one by one](../filters.md)
- [A sound from four operators](../sound.md)
- [Modulation](../modulation.md)
