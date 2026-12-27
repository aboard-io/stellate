# Wave cubes

<!-- reference -->

Lists wave cubes by the sounds they hold.

The numbers count waves along each direction. One number means a row, two a plane and three a full cube.

## Analog

Saw, square, pulse width and sync waves. In ANALOG CUBE the directions change the shape, brightness and width.

Table: Analog sets

| Name | Frames |
| --- | --- |
| SAW | 8 |
| SQUARE | 8 |
| BASIC SHAPES | 8 |
| OCTAVES | 8 |
| PWM | 8 |
| PULSE TRAIN | 8 |
| SYNC SWEEP | 8 |
| SYNC SQUARE | 8 |
| SYNC SINE | 8 |
| ANALOG CUBE | 3 x 3 x 3 |
| SYNC CUBE | 4 x 4 x 2 |
| SYNTH | 8 |
| DRAWN | 8 |
| BASICS | 4 x 2 |
| COMBINED | 4 x 2 |

See also: [`op.shape`](cmd-op.md#op-shape), [Wave cubes](../cubes.md).

## Harmonics

Sums of sines, from odd or even harmonics to the full series.

Table: Harmonics sets

| Name | Frames |
| --- | --- |
| ODD HARMONICS | 8 |
| EVEN HARMONICS | 8 |
| HARMONIC SERIES | 8 |
| ADDITIVE SWEEP | 8 |

See also: [`op.shape`](cmd-op.md#op-shape), [Wave cubes](../cubes.md).

## Bells

Bell partials and waves from recorded bells.

Table: Bells sets

| Name | Frames |
| --- | --- |
| BELL PARTIALS | 8 |
| BELLS | 8 |

See also: [`op.shape`](cmd-op.md#op-shape), [Wave cubes](../cubes.md).

## Organ

Drawbars in a row or in three groups, low, middle and high.

Table: Organ sets

| Name | Frames |
| --- | --- |
| DRAWBARS | 8 |
| ORGAN CUBE | 3 x 3 x 3 |
| ORGAN | 8 |

See also: [`op.shape`](cmd-op.md#op-shape), [Wave cubes](../cubes.md).

## Vowels

Vowels, formants and choir voices. In SUNG VOWEL CUBE the directions change the register, vowel and effort.

Table: Vowels sets

| Name | Frames |
| --- | --- |
| VOWELS | 5 |
| FORMANT SWEEP | 8 |
| VOWEL CUBE | 4 x 2 x 2 |
| FORMANT CUBE | 3 x 3 x 3 |
| CHOIR | 8 |
| CHOIR AAH CUBE | 8 x 4 x 8 |
| VOICE OOH CUBE | 8 x 4 x 8 |
| SUNG VOWEL CUBE | 8 x 5 x 5 |

See also: [`op.shape`](cmd-op.md#op-shape), [Wave cubes](../cubes.md).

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
| FM CUBE | 4 x 4 x 4 |

See also: [`op.table`](cmd-op.md#op-table).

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
| DIGITAL CUBE | 4 x 4 x 4 |
| PD | 8 x 2 |

See also: [`op.table`](cmd-op.md#op-table).

## Noise

Holds short loops of noise in different bands, which have a pitch and a rough edge.

Table: Noise sets

| Name | Frames |
| --- | --- |
| NOISE BANDS | 8 |
| GRIT | 8 |
| NOISE | 2 x 4 x 4 |

See also: [`op.table`](cmd-op.md#op-table), [Oscillator waves](ref-waves.md).

## Piano

Holds cubes measured from pianos, electric pianos, harpsichord and clavinet. X is the register, Y is how hard the key is struck, and Z is time from the strike to the decay.

Table: Piano sets

| Name | Frames |
| --- | --- |
| PIANO | 8 |
| EP | 8 |
| HARPSICHORD | 8 |
| GRAND CUBE | 8 x 4 x 8 |
| BRIGHT CUBE | 8 x 4 x 8 |
| ELEC GRAND CUBE | 8 x 4 x 8 |
| TINE CUBE | 8 x 4 x 8 |
| REED EP CUBE | 8 x 4 x 8 |
| HARPSI CUBE | 8 x 4 x 8 |
| CLAV CUBE | 8 x 4 x 8 |

See also: [`op.table`](cmd-op.md#op-table), [Models of instruments](../models.md).

## Strings

Holds cubes measured from bowed strings. X is the register, Y is how hard the note is played, and Z is the push of the bow. In PIZZ CUBE, Z is time from the pluck.

Table: Strings sets

| Name | Frames |
| --- | --- |
| STRINGS | 8 |
| VIOLIN CUBE | 8 x 4 x 8 |
| CELLO CUBE | 8 x 4 x 8 |
| STRING SEC CUBE | 8 x 4 x 8 |
| PIZZ CUBE | 8 x 4 x 8 |

See also: [`op.table`](cmd-op.md#op-table), [Models of instruments](../models.md).

## Brass

Holds cubes measured from brass instruments. X is the register, Y is how hard the note is played, and Z is breath, from soft and dark to pushed.

Table: Brass sets

| Name | Frames |
| --- | --- |
| BRASS | 8 |
| TRUMPET CUBE | 8 x 4 x 8 |
| TROMBONE CUBE | 8 x 4 x 8 |
| HORN CUBE | 8 x 4 x 8 |
| TUBA CUBE | 8 x 4 x 8 |
| MUTED TPT CUBE | 8 x 4 x 8 |
| BRASS SEC CUBE | 8 x 4 x 8 |

See also: [`op.table`](cmd-op.md#op-table), [Models of instruments](../models.md).

## Winds

Holds cubes measured from saxophones and woodwinds. X is the register, Y is how hard the note is played, and Z is breath, from soft and dark to pushed.

Table: Winds sets

| Name | Frames |
| --- | --- |
| REED | 8 |
| FLUTE | 8 |
| ACCORDION | 6 |
| TENOR SAX CUBE | 8 x 4 x 8 |
| ALTO SAX CUBE | 8 x 4 x 8 |
| BARI SAX CUBE | 8 x 4 x 8 |
| FLUTE CUBE | 8 x 4 x 8 |
| CLARINET CUBE | 8 x 4 x 8 |
| OBOE CUBE | 8 x 4 x 8 |

See also: [`op.table`](cmd-op.md#op-table), [Models of instruments](../models.md).

## Guitar

Holds cubes measured from guitars and basses. X is the register, Y is how hard the string is played, and Z is time from the pluck to the decay.

Table: Guitar sets

| Name | Frames |
| --- | --- |
| GUITAR | 8 |
| NYLON CUBE | 8 x 4 x 8 |
| STEEL CUBE | 8 x 4 x 8 |
| CLEAN GTR CUBE | 8 x 4 x 8 |
| MUTED GTR CUBE | 8 x 4 x 8 |
| DRIVE GTR CUBE | 8 x 4 x 8 |

See also: [`op.table`](cmd-op.md#op-table), [Models of instruments](../models.md).

## Bass

Plucked, picked and slapped bass strings.

Table: Bass sets

| Name | Frames |
| --- | --- |
| BASS | 8 |
| FINGER BASS CUBE | 8 x 4 x 8 |
| PICK BASS CUBE | 8 x 4 x 8 |
| FRETLESS CUBE | 8 x 4 x 8 |
| SLAP BASS CUBE | 8 x 4 x 8 |

See also: [`op.shape`](cmd-op.md#op-shape), [Wave cubes](../cubes.md).

## Recordings

Holds single waves taken from recordings of instruments, in order from the attack into the held note.

Table: Recordings sets

| Name | Frames |
| --- | --- |
| PLUCKED | 8 |
| SAMPLED CUBE | 4 x 2 x 2 |

See also: [`op.table`](cmd-op.md#op-table).

## LFO

Slow waves, from a row of shapes to swells, ramps, steps, gates and walks.

Table: LFO sets

| Name | Frames |
| --- | --- |
| LFO SHAPES | 9 |
| LFO SWELLS | 3 x 3 x 3 |
| LFO RAMPS | 3 x 3 x 3 |
| LFO STEPS | 3 x 3 x 3 |
| LFO GATES | 3 x 3 x 3 |
| LFO WALKS | 3 x 3 x 3 |

See also: [`op.shape`](cmd-op.md#op-shape), [Wave cubes](../cubes.md).

## Related topics

- [Wave cubes](../cubes.md)
- [The sound of a track](../sound.md)
