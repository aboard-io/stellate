# Filters

<!-- reference -->

Table: filters

| Name | Cost | SHAPE sets | Description |
| --- | --- | --- | --- |
| **OFF** | 0 | nothing | No filter. |

## Classic

Table: Classic: filters

| Name | Cost | SHAPE sets | Description |
| --- | --- | --- | --- |
| **LOW 12** | 1 | nothing | A gentle low-pass, 12 dB. |
| **LOW 24** | 1 | nothing | A steep low-pass, 24 dB. |
| **BAND** | 1 | nothing | Band-pass. |
| **HIGH** | 1 | nothing | High-pass. |
| **NOTCH** | 1 | nothing | Notch. |
| **LOW 6** | 1 | nothing | One pole, 6 dB, a soft tone control. |
| **HIGH 24** | 3 | nothing | A steep high-pass, 24 dB. |
| **BAND 24** | 3 | nothing | A narrow band-pass, 24 dB. |
| **PEAK** | 1 | gain | A bell at the cutoff. SHAPE boosts or cuts it. |
| **TILT** | 1 | tilt | Tilts the sound about the cutoff. SHAPE sets which way. |

## Ladders

Table: Ladders: filters

| Name | Cost | SHAPE sets | Description |
| --- | --- | --- | --- |
| **ACID 24** | 6 | nothing | A 24 dB ladder low-pass, 303 style. |
| **LADDER 24** | 4 | poles | Transistor ladder, every stage saturating. SHAPE taps 24 to 6 dB. |
| **DIODE 24** | 3 | thin | Diode ladder, coupled stages that squelch. SHAPE thins the bass. |
| **OTA 24** | 3 | bass | Four OTA stages. SHAPE gives back the bass resonance takes. |
| **POLE MIX** | 3 | mode | Four poles mixed. SHAPE goes low 24, band, notch, high 24. |

## State var

Table: State var: filters

| Name | Cost | SHAPE sets | Description |
| --- | --- | --- | --- |
| **SVF MORPH** | 2 | morph | State variable, 12 dB. SHAPE sweeps low, notch, high. |
| **SVF 24** | 3 | morph | Two state-variable stages, 24 dB. SHAPE sweeps low, band, high. |
| **MULTI 12** | 1 | morph | Two poles, diodes clipping hard. SHAPE sweeps low, band, high. |
| **CLIP 12** | 2 | clip | Two poles, the resonance clipped by diodes. SHAPE drives the clip. |
| **DUAL 12** | 3 | high | A high-pass into a clipped low-pass. SHAPE sets the high-pass. |

## Character

Table: Character: filters

| Name | Cost | SHAPE sets | Description |
| --- | --- | --- | --- |
| **LPG** | 2 | vca | Low-pass gate: a vactrol that opens fast and closes slowly. |
| **PHASER** | 3 | stages | Allpass stages with feedback. SHAPE sets 2 to 12 stages. |
| **SLOPE** | 3 | slope | A low-pass of any steepness. SHAPE sets 0 to 24 dB an octave. |
| **SCREAM 12** | 2 | scream | Two poles, diodes in the feedback that scream. SHAPE drives them. |

## Vocal

Table: Vocal: filters

| Name | Cost | SHAPE sets | Description |
| --- | --- | --- | --- |
| **VOWEL** | 2 | vowel | Three formants. SHAPE sings A E I O U, CUTOFF moves them. |
| **THROAT** | 3 | vowel | Four formant peaks in a row. SHAPE sings U O I E A. |

## Comb/reson

Table: Comb/reson: filters

| Name | Cost | SHAPE sets | Description |
| --- | --- | --- | --- |
| **COMB +** | 1 | damp | A comb tuned to the cutoff. RESONANCE rings, SHAPE darkens. |
| **COMB -** | 1 | damp | A negative comb, odd harmonics, tuned to the cutoff. |
| **FLANGE** | 1 | mix | A short delay mixed in. SHAPE sets how much, either way. |
| **RESONATOR** | 2 | ratios | Four tuned resonators. SHAPE goes harmonic, odd, bar, bell, drum. |

## Experimental

Table: Experimental: filters

| Name | Cost | SHAPE sets | Description |
| --- | --- | --- | --- |
| **FOLD 24** | 6 | fold | A ladder with a wavefolder in its feedback. SHAPE folds harder. |
| **RING 24** | 3 | ratio | A ladder whose feedback is ring-modulated. SHAPE sets the ratio. |
| **CHAOS** | 3 | ratio | Two filters moving each other. RESONANCE brings chaos. |
| **FM CUT** | 1 | depth | The input moves the cutoff at audio rate. SHAPE sets how far. |
| **CRUSH 24** | 3 | crush | A ladder with its states bit-crushed. SHAPE takes bits away. |

## Chips

Table: Chips: filters

| Name | Cost | SHAPE sets | Description |
| --- | --- | --- | --- |
| **CHIP 12** | 2 | mode | An 8-bit chip's filter: stepped cutoff, odd resonance, grit. SHAPE is the mode. |
| **LED 12** | 1 | led | A 16-bit computer's fixed output filter. SHAPE turns its LED stage on. |

## Steep

Table: Steep: filters

| Name | Cost | SHAPE sets | Description |
| --- | --- | --- | --- |
| **BUTTER** | 4 | poles | A clean, flat low-pass. SHAPE sets 2 to 8 poles. |
| **RIPPLE** | 3 | ripple | Six poles, steeper, trading a ripple in the pass band. SHAPE sets how much. |
| **ELLIPTIC** | 4 | stop | Six poles and three notches: the steepest edge. SHAPE sets how deep the stop. |
