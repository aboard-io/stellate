# Wave sets

<!-- reference -->

Lists the wave sets that a table operator reads, by family, with the number of frames in each.

A wave set is a series of short waves, called frames. The operator reads the set at a place, and moving the place changes the tone as the note sounds. A set with one number is a row and moves along **TABLE X**. A set with two or three numbers is a cube and moves along X, Y and Z.

## Basic

Holds plain waves that go from few harmonics to many, for a sweep that opens as a filter does.

Table: Basic sets

| Name | Frames |
| --- | --- |
| SAW | 8 |
| SQUARE | 8 |
| BASIC SHAPES | 8 |
| OCTAVES | 8 |
| DRAWN | 8 |

See also: [`op.table`](cmd-op.md#op-table), [`PWM`](ref-wavetables.md#pwm), [`Additive`](ref-wavetables.md#additive).

## PWM

Holds pulses that go from wide to narrow, for the moving, hollow tone of pulse width.

Table: PWM sets

| Name | Frames |
| --- | --- |
| PWM | 8 |
| PULSE TRAIN | 8 |

See also: [`op.table`](cmd-op.md#op-table), [`Basic`](ref-wavetables.md#basic), [`Sync`](ref-wavetables.md#sync).

## Sync

Holds a wave restarted by another one, with the ratio between them rising along the row. A sweep gives the tearing lead tone of oscillator sync.

Table: Sync sets

| Name | Frames |
| --- | --- |
| SYNC SWEEP | 8 |
| SYNC SQUARE | 8 |
| SYNC SINE | 8 |

See also: [`op.table`](cmd-op.md#op-table), [`PWM`](ref-wavetables.md#pwm), [`Cube`](ref-wavetables.md#cube).

## Additive

Holds sums of sines: odd, even and full series, bell partials and organ drawbars.

Table: Additive sets

| Name | Frames |
| --- | --- |
| ODD HARMONICS | 8 |
| EVEN HARMONICS | 8 |
| HARMONIC SERIES | 8 |
| BELL PARTIALS | 8 |
| DRAWBARS | 8 |
| ADDITIVE SWEEP | 8 |

See also: [`op.table`](cmd-op.md#op-table), [Oscillator waves](ref-waves.md), [`Basic`](ref-wavetables.md#basic).

## Vocal

Holds tones with the resonances of vowels, for sounds that seem to speak.

Table: Vocal sets

| Name | Frames |
| --- | --- |
| VOWELS | 5 |
| FORMANT SWEEP | 8 |
| CHOIR | 8 |

See also: [`op.table`](cmd-op.md#op-table), [`Voices`](ref-wavetables.md#voices), [Filters](../filters.md).

## FM

Holds pairs of sines that modulate each other. A move along the row makes the modulation stronger.

Table: FM sets

| Name | Frames |
| --- | --- |
| FM BELL | 8 |
| FM BRASS | 8 |
| FM METAL | 8 |
| FM BASS | 8 |
| FM EP | 8 |

See also: [`op.table`](cmd-op.md#op-table), [`Digital`](ref-wavetables.md#digital), [`Cube`](ref-wavetables.md#cube).

## Digital

Holds rough waves of low resolution that differ from frame to frame, so a sweep steps through changes of tone. The two RESO sets sweep a resonance.

Table: Digital sets

| Name | Frames |
| --- | --- |
| DIGITAL 1 | 8 |
| DIGITAL 2 | 8 |
| DIGITAL 3 | 8 |
| DIGITAL 4 | 8 |
| DIGITAL 5 | 8 |
| DIGITAL 6 | 8 |
| DIGITAL 7 | 8 |
| DIGITAL 8 | 8 |
| RESO SWEEP | 8 |
| RESO SQUARE | 8 |
| FOLD | 8 |

See also: [`op.table`](cmd-op.md#op-table), [`FM`](ref-wavetables.md#fm), [`Noise`](ref-wavetables.md#noise).

## Noise

Holds short loops of noise in different bands, which have a pitch and a rough edge.

Table: Noise sets

| Name | Frames |
| --- | --- |
| NOISE BANDS | 8 |
| GRIT | 8 |

See also: [`op.table`](cmd-op.md#op-table), [Oscillator waves](ref-waves.md), [`Digital`](ref-wavetables.md#digital).

## Cube

Holds cubes made by formula, with a different change on each axis. In VOWEL CUBE, X is the vowel, Y is darker and Z is higher in the head.

Table: Cube sets

| Name | Frames |
| --- | --- |
| VOWEL CUBE | 4 x 2 x 2 |
| ANALOG CUBE | 3 x 3 x 3 |
| DIGITAL CUBE | 4 x 4 x 4 |
| FM CUBE | 4 x 4 x 4 |
| ORGAN CUBE | 3 x 3 x 3 |
| FORMANT CUBE | 3 x 3 x 3 |
| SYNC CUBE | 4 x 4 x 2 |
| SAMPLED CUBE | 4 x 2 x 2 |

> **Note:** The axes of the others: ANALOG CUBE has shape, darker, width. DIGITAL CUBE has harmonics, grit, spread. FM CUBE has ratio, brighter, grit.

> **Note:** ORGAN CUBE has low, middle and high drawbars. FORMANT CUBE has the three resonances of the mouth. SYNC CUBE has ratio, shape, softness. SAMPLED CUBE has instrument, sustain, register.

See also: [`op.table`](cmd-op.md#op-table), [`cube.make`](cmd-op.md#cube-make), [`Voices`](ref-wavetables.md#voices), [Cubes](../cubes.md).

## Sampled

Holds single waves taken from recordings of instruments, in order from the attack into the held note.

Table: Sampled sets

| Name | Frames |
| --- | --- |
| ORGAN | 8 |
| PIANO | 8 |
| EP | 8 |
| STRINGS | 8 |
| BRASS | 8 |
| REED | 8 |
| FLUTE | 8 |
| GUITAR | 8 |
| BASS | 8 |
| BELLS | 8 |
| HARPSICHORD | 8 |
| ACCORDION | 6 |
| SYNTH | 8 |
| PLUCKED | 8 |

See also: [`op.table`](cmd-op.md#op-table), [`Piano`](ref-wavetables.md#piano), [`Strings`](ref-wavetables.md#strings).

## Piano

Holds cubes measured from pianos, electric pianos, harpsichord and clavinet. X is the register, Y is how hard the key is struck, and Z is time from the strike to the decay.

Table: Piano sets

| Name | Frames |
| --- | --- |
| GRAND CUBE | 8 x 4 x 8 |
| BRIGHT CUBE | 8 x 4 x 8 |
| ELEC GRAND CUBE | 8 x 4 x 8 |
| TINE CUBE | 8 x 4 x 8 |
| REED EP CUBE | 8 x 4 x 8 |
| HARPSI CUBE | 8 x 4 x 8 |
| CLAV CUBE | 8 x 4 x 8 |

See also: [`op.table`](cmd-op.md#op-table), [`Guitars`](ref-wavetables.md#guitars), [Models of instruments](../models.md).

## Guitars

Holds cubes measured from guitars and basses. X is the register, Y is how hard the string is played, and Z is time from the pluck to the decay.

Table: Guitars sets

| Name | Frames |
| --- | --- |
| NYLON CUBE | 8 x 4 x 8 |
| STEEL CUBE | 8 x 4 x 8 |
| CLEAN GTR CUBE | 8 x 4 x 8 |
| MUTED GTR CUBE | 8 x 4 x 8 |
| DRIVE GTR CUBE | 8 x 4 x 8 |
| FINGER BASS CUBE | 8 x 4 x 8 |
| PICK BASS CUBE | 8 x 4 x 8 |
| FRETLESS CUBE | 8 x 4 x 8 |
| SLAP BASS CUBE | 8 x 4 x 8 |

See also: [`op.table`](cmd-op.md#op-table), [`Piano`](ref-wavetables.md#piano), [Models of instruments](../models.md).

## Winds

Holds cubes measured from saxophones and woodwinds. X is the register, Y is how hard the note is played, and Z is breath, from soft and dark to pushed.

Table: Winds sets

| Name | Frames |
| --- | --- |
| TENOR SAX CUBE | 8 x 4 x 8 |
| ALTO SAX CUBE | 8 x 4 x 8 |
| BARI SAX CUBE | 8 x 4 x 8 |
| FLUTE CUBE | 8 x 4 x 8 |
| CLARINET CUBE | 8 x 4 x 8 |
| OBOE CUBE | 8 x 4 x 8 |

See also: [`op.table`](cmd-op.md#op-table), [`Brass`](ref-wavetables.md#brass), [Models of instruments](../models.md).

## Brass

Holds cubes measured from brass instruments. X is the register, Y is how hard the note is played, and Z is breath, from soft and dark to pushed.

Table: Brass sets

| Name | Frames |
| --- | --- |
| TRUMPET CUBE | 8 x 4 x 8 |
| TROMBONE CUBE | 8 x 4 x 8 |
| HORN CUBE | 8 x 4 x 8 |
| TUBA CUBE | 8 x 4 x 8 |
| MUTED TPT CUBE | 8 x 4 x 8 |
| BRASS SEC CUBE | 8 x 4 x 8 |

See also: [`op.table`](cmd-op.md#op-table), [`Winds`](ref-wavetables.md#winds), [Models of instruments](../models.md).

## Strings

Holds cubes measured from bowed strings. X is the register, Y is how hard the note is played, and Z is the push of the bow. In PIZZ CUBE, Z is time from the pluck.

Table: Strings sets

| Name | Frames |
| --- | --- |
| VIOLIN CUBE | 8 x 4 x 8 |
| CELLO CUBE | 8 x 4 x 8 |
| STRING SEC CUBE | 8 x 4 x 8 |
| PIZZ CUBE | 8 x 4 x 8 |

See also: [`op.table`](cmd-op.md#op-table), [`Voices`](ref-wavetables.md#voices), [Models of instruments](../models.md).

## Voices

Holds cubes measured from singers. In SUNG VOWEL CUBE, X is the register, Y goes through the vowels and Z is the effort, from breathy to belted.

Table: Voices sets

| Name | Frames |
| --- | --- |
| CHOIR AAH CUBE | 8 x 4 x 8 |
| VOICE OOH CUBE | 8 x 4 x 8 |
| SUNG VOWEL CUBE | 8 x 5 x 5 |

See also: [`op.table`](cmd-op.md#op-table), [`Vocal`](ref-wavetables.md#vocal), [`voices`](lib-course.md#voices).

## OSC

Holds the plain waves of the oscillator as sets, so that an operator can move between them. In NOISE, X goes from noise to a wave, Y is the color of the noise and Z picks the wave.

Table: OSC sets

| Name | Frames |
| --- | --- |
| BASICS | 4 x 2 |
| COMBINED | 4 x 2 |
| PD | 8 x 2 |
| NOISE | 2 x 4 x 4 |

See also: [`op.table`](cmd-op.md#op-table), [Oscillator waves](ref-waves.md), [`Basic`](ref-wavetables.md#basic).

## LFO

Holds the nine regular shapes of an LFO as frames, so that an LFO can move from one shape to another.

Table: LFO sets

| Name | Frames |
| --- | --- |
| LFO SHAPES | 9 |
| LFO SWELLS | 3 x 3 x 3 |
| LFO RAMPS | 3 x 3 x 3 |
| LFO STEPS | 3 x 3 x 3 |
| LFO GATES | 3 x 3 x 3 |
| LFO WALKS | 3 x 3 x 3 |

See also: [`lfo.table`](cmd-modulation.md#lfo-table), [LFO shapes and rates](ref-lfo.md), [Modulation](../modulation.md).

## Related topics

- [Cubes](../cubes.md)
- [The sound of a track](../sound.md)
