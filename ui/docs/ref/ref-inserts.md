# Insert effects

<!-- reference -->

An insert effect is an effect on one track, one drum pad, one group or the master. The whole sound passes through it before the fader and the sends. There can be as many in a chain as the engine has memory for, and each one works on what the one before it gives out.

Every insert has a **MIX** from 0 to 100 besides the controls below. At 0 the original sound passes unchanged, and at 100 only the effect is heard. Reverbs and echoes start with a low **MIX**, and most other effects start at 100.

A control without a list runs from 0 to 100. Its description gives what the ends stand for. A control with a list, such as a note length, stores the number of the choice, counted from 0. `insert.param setting=0` sets the first control, `k=1` the second, and so on.

The effects processor has a fixed budget, and each effect takes a share of it. An insert that does not fit in what is left is bypassed.

## TRANCE GATE

Opens and closes the track in a pattern of 16 steps, in time with the song. A step that is on lets the sound through for about three quarters of its length.

Table: Controls of TRANCE GATE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **RATE** | 1/16, 1/8, 1/32 | 1/16 | Sets the length of one step of the pattern. |
| **DEPTH** | 0 to 100 | 100 | Sets how far the sound drops on a closed step. At 100 it drops to silence. |
| **SMOOTH** | 0 to 100 | 20 | Rounds the edges of each step. At 0 the cuts are hard, and at 100 a step takes about 12 ms to open and 40 ms to close. |
| **SWING** | 0 to 100 | 0 | Delays every second step, by up to a third of a step. |

```spl alone
track.select track=2
insert.add track=2 type="TRANCE GATE"
insert.mix track=2 slot=0 value=80
```

```result
song.tracks[2].inserts[0].mix: was 100, now 80
```

See also: [`CHOPPER`](ref-inserts.md#chopper), [`AUTOPAN`](ref-inserts.md#autopan), [`insert.add`](cmd-insert.md#insert-add).

## CHOPPER

Cuts the track into slices in time with the song and replaces some of them, by chance, with a repeat of a slice that was played a moment before. A repeat can play forwards, backwards or at half speed.

Table: Controls of CHOPPER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SLICE** | 1/32, 1/16, 1/8, 1/4 | 1/16 | Sets the length of a slice. |
| **CHANCE** | 0 to 100 | 40 | Sets how many slices are replaced. At 0 the track passes unchanged, and at 100 every slice is a repeat. |
| **REVERSE** | 0 to 100 | 25 | Sets how many of the repeats play backwards. |
| **PITCH DOWN** | 0 to 100 | 15 | Sets how many of the remaining repeats play at half speed, an octave lower. |

> **Note:** The choices follow the position in the song, so the same bar is cut in the same way each time. The effect works only while the song plays.

```spl alone
track.select track=2
insert.add track=2 type="CHOPPER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`TRANCE GATE`](ref-inserts.md#trance-gate), [Section transitions](ref-transitions.md).

## FILTER

Passes one part of the spectrum and moves its cutoff up and down in time with the song. **LOW** keeps what is under the cutoff, **HIGH** keeps what is over it, and **BAND** keeps a band around it.

Modes: LOW, BAND, HIGH.

Table: Controls of FILTER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **CUTOFF** | 0 to 100 | 55 | Sets the middle of the sweep, from 40 Hz to about 15.5 kHz. |
| **RESONANCE** | 0 to 100 | 50 | Raises the level at the cutoff. High values whistle at the cutoff as it moves. |
| **SWEEP** | 0 to 100 | 40 | Sets how far the cutoff moves, up to four octaves up and four down. At 0 the filter stands still. |
| **RATE** | 4 BARS, 2 BARS, 1 BAR, 1/2, 1/4, 1/8, 1/16, 1/32 | 1 BAR | Sets the time of one full sweep. |

```spl alone
track.select track=2
insert.add track=2 type="FILTER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`MULTIMODE`](ref-inserts.md#multimode), [`WAH`](ref-inserts.md#wah), [Filters](../filters.md).

## DRIVE

Overdrives the track into a soft limit, which adds harmonics and evens out the level.

Table: Controls of DRIVE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **DRIVE** | 0 to 100 | 40 | Sets the gain into the limit, from 1 to 25 times. |
| **TONE** | 0 to 100 | 60 | Sets a low-pass filter after the drive, from 800 Hz to 16.8 kHz. Low values are dark. |
| **BITE** | 0 to 100 | 20 | Moves the wave off its center before the limit, which adds even harmonics. |
| **LEVEL** | 0 to 100 | 60 | Sets the output level, from silence at 0 to 1.6 times at 100. |

```spl alone
track.select track=2
insert.add track=2 type="DRIVE"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`FUZZ`](ref-inserts.md#fuzz), [`DIODE CLIP`](ref-inserts.md#diode-clip), [`AMP`](ref-inserts.md#amp).

## CRUSHER

Lowers the resolution and the sample rate of the track, which adds grit, hiss and false tones.

Table: Controls of CRUSHER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **BITS** | 0 to 100 | 50 | Takes resolution away. At 0 the sound keeps about 16 bits, and at 100 about 2. |
| **RATE** | 0 to 100 | 30 | Holds each sample for longer, from 1 sample at 0 to 32 at 100. High values add tones that are not in tune with the note. |
| **DRIVE** | 0 to 100 | 20 | Sets the gain into the crusher, from 1 to 7 times. |
| **TONE** | 0 to 100 | 70 | Sets a low-pass filter after the crusher, from 1 to 18 kHz. |

```spl alone
track.select track=2
insert.add track=2 type="CRUSHER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`LO-FI`](ref-inserts.md#lo-fi), [`VHS`](ref-inserts.md#vhs).

## AUTOPAN

Moves the track from side to side in time with the song.

Table: Controls of AUTOPAN

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **RATE** | 4 BARS, 2 BARS, 1 BAR, 1/2, 1/4, 1/8, 1/16, 1/32 | 1/4 | Sets the time of one trip from side to side and back. |
| **DEPTH** | 0 to 100 | 70 | Sets how far to the sides the sound goes. |
| **SHAPE** | 0 to 100 | 0 | Changes the movement from a smooth swing at 0 to a jump from side to side at 100. |
| **PHASE** | 0 to 100 | 0 | Sets where in the bar the movement starts. 25 is a quarter of a cycle on. |

```spl alone
track.select track=2
insert.add track=2 type="AUTOPAN"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`TREMOLO`](ref-inserts.md#tremolo), [`ROTARY`](ref-inserts.md#rotary).

## COMPRESSOR

Turns down the loud parts, so that the level is more even. It raises its output by the amount it takes from a sound at -12.6 dB, so a lower threshold does not make the track quieter. A lower **MIX** blends in the uncompressed sound.

Table: Controls of COMPRESSOR

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **THRESHOLD** | 0 to 100 | 60 | Sets the level over which the compressor works, from -60 dB at 0 to 0 dB at 100. |
| **RATIO** | 0 to 100 | 20 | Sets how much is turned down over the threshold, from 1:1 at 0 to 20:1 at 100. |
| **ATTACK** | 0 to 100 | 50 | Sets how long the level takes to go down, from 0.1 to 100 ms. A long attack lets the start of a hit through. |
| **RELEASE** | 0 to 100 | 50 | Sets how long the level takes to come back, from 10 to 1000 ms. |

> **Note:** A key track can control the compressor in place of the track itself. The track then ducks each time the key track plays, and the compressor does not raise its output.

```spl alone
track.select track=2
insert.add track=2 type="COMPRESSOR"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`insert.key`](cmd-insert.md#insert-key), [`MULTIBAND`](ref-inserts.md#multiband), [`LIMITER`](ref-inserts.md#limiter), [`TRANSIENT`](ref-inserts.md#transient).

## TRANSIENT

Changes the start and the tail of each hit separately, without a threshold. Quiet and loud hits are changed alike, by at most 18 dB.

Table: Controls of TRANSIENT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **ATTACK** | 0 to 100 | 70 | Makes the start of a hit softer under 50 and harder over 50. At 50 it is unchanged. |
| **SUSTAIN** | 0 to 100 | 50 | Makes the tail of a hit shorter under 50 and longer over 50. At 50 it is unchanged. |
| **SPEED** | 0 to 100 | 50 | Sets how fast the effect follows the hits. At 0 its times are half as long, and at 100 twice as long. |
| **OUTPUT** | 0 to 100 | 50 | Sets the output level, from -12 dB at 0 to 12 dB at 100. At 50 it is unchanged. |

```spl alone
track.select track=2
insert.add track=2 type="TRANSIENT"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`COMPRESSOR`](ref-inserts.md#compressor), [`NOISE GATE`](ref-inserts.md#noise-gate).

## FUZZ

Clips the track in two stages, as a two-stage fuzz pedal does. Loud and quiet notes come out at nearly the same level, thick with harmonics.

Table: Controls of FUZZ

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SUSTAIN** | 0 to 100 | 70 | Sets the gain of each stage, from 2 to 60 times. High values hold a note longer and add more harmonics. |
| **TONE** | 0 to 100 | 50 | Blends from the lows at 0 to the highs at 100. In the middle the band between them is thin. |
| **MIDS** | 0 to 100 | 30 | Brings back the band that is thin in the middle of **TONE**. |
| **LEVEL** | 0 to 100 | 60 | Sets the output level. |

```spl alone
track.select track=2
insert.add track=2 type="FUZZ"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`DRIVE`](ref-inserts.md#drive), [`AMP`](ref-inserts.md#amp).

## DOUBLER

Plays the track a second time, a little late and slightly out of tune, as if the part were recorded twice. The original goes to one side and the double to the other.

Table: Controls of DOUBLER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIME** | 0 to 100 | 40 | Sets how late the double is, from 10 to 45 ms. |
| **DEPTH** | 0 to 100 | 50 | Sets how far the pitch of the double wanders, up to about 15 cents. |
| **SPREAD** | 0 to 100 | 80 | Sets how far apart the original and the double are, from both in the middle at 0 to one on each side at 100. |
| **TONE** | 0 to 100 | 60 | Sets how bright the double is, from 2.5 to 17.5 kHz. |

```spl alone
track.select track=2
insert.add track=2 type="DOUBLER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`SPACE`](ref-inserts.md#space), [`HARMONIZER`](ref-inserts.md#harmonizer), [`ENSEMBLE`](ref-inserts.md#ensemble).

## NOISE GATE

Closes the track when its level falls below the threshold, which removes noise and spill between notes. It stays open for 15 ms after the level falls.

Table: Controls of NOISE GATE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **THRESHOLD** | 0 to 100 | 68 | Sets the level that opens the gate, from -80 dB at 0 to 0 dB at 100. It closes 3 dB lower. |
| **RANGE** | 0 to 100 | 100 | Sets how far a closed gate turns the track down, from 0 to 80 dB. A small value lowers the quiet parts without cutting them. |
| **ATTACK** | 0 to 100 | 30 | Sets how long the gate takes to open, from 0.05 to 50 ms. |
| **RELEASE** | 0 to 100 | 45 | Sets how long the gate takes to close, from 5 to 2000 ms. |

> **Note:** A key track can open the gate in place of the track itself. A held chord then sounds in the rhythm of the key track.

```spl alone
track.select track=2
insert.add track=2 type="NOISE GATE"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`insert.key`](cmd-insert.md#insert-key), [`TRANCE GATE`](ref-inserts.md#trance-gate), [`TRANSIENT`](ref-inserts.md#transient).

## HARMONIZER

Shifts the pitch of the track. **SHIFT** moves it by a fixed interval. **HARMONY** chooses the interval that stays in the key of the song and on the chord that is playing. **DETUNE** plays two copies, one a little sharp and one a little flat.

Table: Controls of HARMONIZER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **INTERVAL** | 25 choices: -12 OCTAVE, -11, -10, -9 6TH, -8 and on to +12 OCTAVE | +7 5TH | Sets how far the pitch moves, in semitones. In **HARMONY** it is a step count in the scale. In **DETUNE** it has no effect. |
| **MODE** | SHIFT, HARMONY, DETUNE | SHIFT | Chooses a fixed shift, a harmony in the key or a detuned pair. |
| **DETUNE** | 0 to 100 | 0 | Adds up to 30 cents to the shift. In the **DETUNE** mode it sets the pair from 3 to 33 cents apart from the note. |
| **SPREAD** | 0 to 100 | 30 | Moves the shifted voice to the right. In the **DETUNE** mode it moves the two copies apart. |

> **Note:** The shifted sound is made from both sides as one and is about 20 ms late. Harmony follows the newest note of the track, so it suits a line of single notes.

```spl alone
track.select track=2
insert.add track=2 type="HARMONIZER"
insert.param track=2 slot=0 setting=1 value=1
insert.mix track=2 slot=0 value=50
```

```result
song.tracks[2].inserts[0].mix: was 100, now 50
```

See also: [`DOUBLER`](ref-inserts.md#doubler), [`AUTO-TALENT`](ref-inserts.md#auto-talent).

## VOCODER

Gives the track the articulation of another track, its key track. The key track is divided into 16 bands from 120 Hz to 7.2 kHz, and the level of each band controls the same band of this track. A chord with a voice as its key speaks the words.

It listens to a second track, its key track.

Table: Controls of VOCODER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **RELEASE** | 0 to 100 | 30 | Sets how fast each band closes, from 8 to 250 ms. Long times blur the words. |
| **SIBILANCE** | 0 to 100 | 40 | Lets the highs of the key track over 5 kHz through, so S and T are heard. |
| **UNVOICED** | 0 to 100 | 40 | Adds noise to the track while the key track makes a sound without pitch, such as S or F. |
| **FORMANT** | 0 to 100 | 50 | Moves the bands of this track against those of the key, up to an octave down at 0 and an octave up at 100. At 50 they match. |

> **Note:** Without a key track the vocoder listens to its own track.

```spl alone
track.select track=2
insert.add track=2 type="VOCODER"
insert.key track=2 slot=0 value=3
```

```result
song.tracks[2].inserts[0].key: added 3
song.tracks[2].inserts[0].keyPad: added -1
```

See also: [`insert.key`](cmd-insert.md#insert-key), [`FORMANT`](ref-inserts.md#formant).

## SPRING

Models a spring reverb. Each echo runs through the springs again and arrives as a short falling chirp.

Table: Controls of SPRING

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TANKS** | 1, 2, 3 | 2 | Sets how many springs there are. Two or more give a different sound on each side. |
| **LENGTH** | 0 to 100 | 50 | Sets how long the springs are, from 25 to 70 ms for an echo and from 1.2 to 4.5 seconds for the whole tail. |
| **DRIP** | 0 to 100 | 60 | Sets how much the highs run ahead of the lows. High values give each hit a liquid chirp. |
| **BOING** | 0 to 100 | 30 | Drives the springs harder and adds a ring at 110 Hz, as when the tank is kicked. |

```spl alone
track.select track=2
insert.add track=2 type="SPRING"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`PLATE`](ref-inserts.md#plate), [`ROOM`](ref-inserts.md#room).

## ROTARY

Models a speaker cabinet with a turning horn for the highs and a turning drum for the lows, heard by two microphones. The pitch, the level and the brightness move as they turn.

Table: Controls of ROTARY

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SPEED** | BRAKE, SLOW, FAST | SLOW | Sets the speed. **SLOW** is a little under one turn a second, **FAST** is six to seven, and **BRAKE** stops both. The horn takes about a second to change speed, and the drum about five. |
| **DRIVE** | 0 to 100 | 20 | Overdrives the amplifier of the cabinet. |
| **SPREAD** | 0 to 100 | 60 | Moves the two microphones apart, which widens the sound. |
| **BALANCE** | 0 to 100 | 50 | Sets the balance between the drum at 0 and the horn at 100. |

```spl alone
track.select track=2
insert.add track=2 type="ROTARY"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`TREMOLO`](ref-inserts.md#tremolo).

## WAH

Moves a narrow band across the track, from 250 Hz to 3 kHz. **PEDAL** holds it at **POSITION**. **ENV UP** and **ENV DOWN** move it with the loudness of the playing.

Table: Controls of WAH

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **MODE** | PEDAL, ENV UP, ENV DOWN | ENV UP | Chooses a fixed position, or a movement up or down with each note. |
| **POSITION** | 0 to 100 | 20 | Sets where the band is, or where it starts from when it follows the playing. |
| **RANGE** | 0 to 100 | 70 | Sets how far the playing moves the band. In **PEDAL** it has no effect. |
| **Q** | 0 to 100 | 50 | Sets how narrow the band is. High values sound more like a vowel. |

```spl alone
track.select track=2
insert.add track=2 type="WAH"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`FILTER`](ref-inserts.md#filter), [`FORMANT`](ref-inserts.md#formant).

## TREMOLO

Moves the level or the pitch of the track up and down. **TREMOLO** moves the level, **HARMONIC** moves the lows and the highs against each other, and **VIBRATO** moves the pitch by up to 40 cents.

Table: Controls of TREMOLO

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **MODE** | TREMOLO, HARMONIC, VIBRATO | TREMOLO | Chooses what is moved. |
| **RATE** | 0 to 100 | 45 | Sets the speed, from 0.5 to 12 Hz. It has no effect when **SYNC** is set. |
| **DEPTH** | 0 to 100 | 50 | Sets how far the level or the pitch moves. |
| **SYNC** | FREE, 4 BARS, 2 BARS, 1 BAR, 1/2, 1/4, 1/8, 1/16, 1/32 | FREE | Sets the time of one cycle to a note length. **FREE** uses **RATE**. |

```spl alone
track.select track=2
insert.add track=2 type="TREMOLO"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`AUTOPAN`](ref-inserts.md#autopan), [`ROTARY`](ref-inserts.md#rotary).

## EXCITER

Makes new harmonics from the highs and adds them to the track, which makes it brighter.

Table: Controls of EXCITER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **FREQ** | 0 to 100 | 40 | Sets the frequency above which the effect works, from 1 to 10 kHz. |
| **DRIVE** | 0 to 100 | 40 | Sets how hard the highs are driven, and so how many harmonics there are. |
| **AMOUNT** | 0 to 100 | 40 | Sets how much of the new harmonics is added. |
| **COLOUR** | 0 to 100 | 30 | Changes the harmonics from odd at 0 to even at 100. |

```spl alone
track.select track=2
insert.add track=2 type="EXCITER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`DRIVE`](ref-inserts.md#drive), [`DE-ESSER`](ref-inserts.md#de-esser).

## FORMANT

Filters the track with the three resonances of a singing voice, so that any sound takes on a vowel.

Table: Controls of FORMANT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **VOWEL** | 0 to 100 | 50 | Moves through the vowels, from "ee" at 0 through "eh", "ah" and "aw" to "oo" at 100. |
| **RESONANCE** | 0 to 100 | 50 | Narrows the resonances. High values make the vowel clearer. |
| **SIZE** | 0 to 100 | 50 | Sets the size of the throat, from large and deep at 0 to small and high at 100, half an octave each way. |
| **MOVE** | 0 to 100 | 0 | Sweeps through the vowels once a bar. At 0 the vowel stands still. |

```spl alone
track.select track=2
insert.add track=2 type="FORMANT"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`WAH`](ref-inserts.md#wah), [`VOCODER`](ref-inserts.md#vocoder), [`voices`](lib-course.md#voices).

## DE-ESSER

Turns down the highs only while they are loud, which softens the S sounds of a voice or a harsh hi-hat.

Table: Controls of DE-ESSER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **FREQ** | 0 to 100 | 40 | Sets the frequency above which it listens and works, from 4 to 10 kHz. |
| **THRESHOLD** | 0 to 100 | 45 | Sets how loud the highs are when it starts, from -50 dB at 0 to 0 dB at 100. |
| **RANGE** | 0 to 100 | 50 | Sets the most it turns down, from 0 to 24 dB. |
| **LISTEN** | OFF, ON | OFF | Plays only the band it listens to, which helps to find the right **FREQ**. |

```spl alone
track.select track=2
insert.add track=2 type="DE-ESSER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`MULTIBAND`](ref-inserts.md#multiband), [`EXCITER`](ref-inserts.md#exciter).

## RING MOD

Multiplies the track by a tone. Each partial is replaced by two, one higher and one lower by the frequency of the tone, so the result is bell-like and often not in tune.

Table: Controls of RING MOD

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **MODE** | FIXED, NOTE, KEY | FIXED | Sets the tone. **FIXED** is a frequency, **NOTE** follows the newest note of the track, and **KEY** follows the key of the song. |
| **FREQ** | 0 to 100 | 40 | Sets the frequency of the tone, from 30 Hz to 3 kHz. In **NOTE** and **KEY** it moves the tone by up to two octaves down or up in semitones, with none at 50. |
| **DRIFT** | 0 to 100 | 0 | Makes the tone wander slowly, by up to a semitone. |
| **SHAPE** | 0 to 100 | 0 | Changes the tone from a sine at 0 to nearly a square wave at 100. |

```spl alone
track.select track=2
insert.add track=2 type="RING MOD"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`FREQ SHIFT`](ref-inserts.md#freq-shift), [Filters](../filters.md).

## SPACE

Widens the track with a slow chorus that is added to one side and taken from the other. When the two sides are summed to mono, the chorus cancels and the track is as it was.

Table: Controls of SPACE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **MODE** | 1, 2, 3, 4 | 2 | Chooses one of four movements, from slow and shallow at 1 to fast and deep at 4. |
| **WIDTH** | 0 to 100 | 100 | Sets how much chorus is on the sides. |
| **TONE** | 0 to 100 | 60 | Sets how bright the chorus is, from 3 to 12 kHz. |

```spl alone
track.select track=2
insert.add track=2 type="SPACE"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`DOUBLER`](ref-inserts.md#doubler), [`WIDER`](ref-inserts.md#wider).

## TAPE

Models a tape machine: soft saturation, a small lift in the bass, a loss of highs and an unsteady speed. It can also stop the tape.

Table: Controls of TAPE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **DRIVE** | 0 to 100 | 40 | Sets how loud the tape is recorded. High values saturate it and lose more highs. |
| **WOW** | 0 to 100 | 20 | Sets how unsteady the speed is, which bends the pitch slowly and slightly. |
| **HISS** | 0 to 100 | 0 | Adds tape hiss. At 0 there is none. |
| **STOP** | PLAY, STOP | PLAY | Slows the tape to a halt over one beat, and the pitch falls with it. **PLAY** starts it again in a tenth of a second. |

```spl alone
track.select track=2
insert.add track=2 type="TAPE"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`VINYL`](ref-inserts.md#vinyl), [`TAPE ECHO`](ref-inserts.md#tape-echo), [Section transitions](ref-transitions.md).

## RESONATOR

Rings the track in up to four short delays that are tuned to notes, so drums and noise take on a pitch.

Table: Controls of RESONATOR

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **MODE** | KEY, NOTE, CHORD | KEY | Sets the notes. **KEY** uses the root, the fifth and the octave of the key of the song. **NOTE** uses the note of **NOTE** and its octave. **CHORD** follows the chord that is playing. |
| **NOTE** | C, C#, D, D#, E, F, F#, G, G#, A, A#, B | C | Chooses the note for the **NOTE** mode. In the other modes it has no effect. |
| **FEEDBACK** | 0 to 100 | 70 | Sets how long the notes ring. |
| **DAMPING** | 0 to 100 | 40 | Makes the highs of the ring die away sooner, which is darker. |

```spl alone
track.select track=2
insert.add track=2 type="RESONATOR"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [Filters](../filters.md).

## LO-FI

Limits the track to the band of a small speaker and makes it mono. **PHONE** passes 300 Hz to 3.4 kHz, **RADIO** 220 Hz to 4.8 kHz, and **MEGAPHONE** 480 Hz to 3 kHz with a peak from the horn.

Table: Controls of LO-FI

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **MODE** | PHONE, RADIO, MEGAPHONE | PHONE | Chooses the speaker. |
| **DRIVE** | 0 to 100 | 30 | Overdrives the speaker. |
| **NOISE** | 0 to 100 | 10 | Adds the hiss and crackle of a line. |
| **TONE** | 0 to 100 | 50 | Moves the band down at 0 or up at 100, by half an octave each way. |

```spl alone
track.select track=2
insert.add track=2 type="LO-FI"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`CRUSHER`](ref-inserts.md#crusher), [`VINYL`](ref-inserts.md#vinyl).

## VINYL

Models a record on a turntable, with its surface noise, its lost highs and the wow of an uneven disc. It can also switch the turntable off.

Table: Controls of VINYL

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SPEED** | 33, 45, 78 | 33 | Chooses 33, 45 or 78 turns a minute. **78** is mono, has a narrower band and is noisier. The pitch of the track does not change. |
| **WEAR** | 0 to 100 | 30 | Wears the record: more hiss, ticks and pops, and fewer highs. Over 50 a scratch is heard once a turn. |
| **WARP** | 0 to 100 | 20 | Bends the pitch up and down once a turn, by up to about 0.8 percent. |
| **STOP** | PLAY, STOP | PLAY | Lets the turntable run down over about two beats. **PLAY** starts it again in 0.4 seconds. |

```spl alone
track.select track=2
insert.add track=2 type="VINYL"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`TAPE`](ref-inserts.md#tape), [`LO-FI`](ref-inserts.md#lo-fi).

## HALL

Adds the reverb of a hall to this track alone. It is the same reverb as the send effect.

Table: Controls of HALL

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SIZE** | 0 to 100 | 60 | Sets the size of the hall and the length of its tail, from about 0.5 to 3.2 seconds. |
| **PRE-DELAY** | 0 to 100 | 20 | Sets the time before the reverb starts, from 0 to 200 ms. A longer one keeps the start of a note clear. |
| **DAMPING** | 0 to 100 | 50 | Makes the highs die away sooner than the lows. |
| **WIDTH** | 0 to 100 | 80 | Sets how wide the reverb is. |

```spl alone
track.select track=2
insert.add track=2 type="HALL"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`HALL 16`](ref-inserts.md#hall-16), [`PLATE`](ref-inserts.md#plate).

## PLATE

Adds the dense reverb of a metal plate to this track alone. It is the same reverb as the send effect.

Table: Controls of PLATE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **DECAY** | 0 to 100 | 50 | Sets the length of the tail, from about 0.3 to 2.1 seconds. |
| **DAMPING** | 0 to 100 | 40 | Makes the highs die away sooner than the lows. |
| **PRE-DELAY** | 0 to 100 | 20 | Sets the time before the reverb starts, from 0 to 100 ms. |
| **WIDTH** | 0 to 100 | 80 | Sets how wide the reverb is. |

```spl alone
track.select track=2
insert.add track=2 type="PLATE"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`TANK`](ref-inserts.md#tank).

## ROOM

Adds the short reverb of a small room, with its first reflections, to this track alone. It is the same reverb as the send effect.

Table: Controls of ROOM

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SIZE** | 0 to 100 | 40 | Sets the size of the room and the length of its tail, up to about 0.6 seconds. |
| **DAMPING** | 0 to 100 | 50 | Makes the highs die away sooner than the lows. |
| **EARLY** | 0 to 100 | 40 | Raises the first reflections from the walls and brings the tail closer to the sound. |
| **WIDTH** | 0 to 100 | 70 | Sets how wide the reverb is. |

```spl alone
track.select track=2
insert.add track=2 type="ROOM"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`CONVOLVER`](ref-inserts.md#convolver).

## GATED

Adds a dense reverb that stops short in place of dying away, to this track alone. On a snare drum it is one loud burst.

Table: Controls of GATED

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **GATE TIME** | 0 to 100 | 40 | Sets how long the reverb sounds before it is cut, from about 120 to 620 ms. |
| **DENSITY** | 0 to 100 | 60 | Sets how smooth the burst is. Low values are grainy. |
| **DAMPING** | 0 to 100 | 40 | Makes the reverb darker. |
| **WIDTH** | 0 to 100 | 80 | Sets how wide the reverb is. |

```spl alone
track.select track=2
insert.add track=2 type="GATED"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`REVERSE`](ref-inserts.md#reverse).

## SHIMMER

Adds a hall reverb whose tail is sent back in an octave higher, to this track alone. A held chord grows a high, sustained layer.

Table: Controls of SHIMMER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SIZE** | 0 to 100 | 70 | Sets the size of the hall and the length of its tail. |
| **SHIMMER** | 0 to 100 | 50 | Sets how much of the tail returns an octave up. At 0 it is a plain hall. |
| **DAMPING** | 0 to 100 | 40 | Makes the highs die away sooner than the lows. |
| **WIDTH** | 0 to 100 | 90 | Sets how wide the reverb is. |

```spl alone
track.select track=2
insert.add track=2 type="SHIMMER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`SHOEBOX`](ref-inserts.md#shoebox).

## REVERSE

Adds a reverb that swells up after each note and then stops, to this track alone.

Table: Controls of REVERSE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIME** | 0 to 100 | 40 | Sets how long the swell takes, from 0.15 to 1 second. |
| **DENSITY** | 0 to 100 | 60 | Sets how smooth the swell is. |
| **DAMPING** | 0 to 100 | 40 | Makes the swell darker. |
| **WIDTH** | 0 to 100 | 80 | Sets how wide the swell is. |

```spl alone
track.select track=2
insert.add track=2 type="REVERSE"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`GATED`](ref-inserts.md#gated).

## ECHO

Repeats the sound of this track in time with the song, each repeat quieter and darker.

Table: Controls of ECHO

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIME** | 1/16, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2, 1 BAR | 1/4 | Sets the time between repeats as a note length. |
| **FEEDBACK** | 0 to 100 | 35 | Sets how much of each repeat comes back, from one repeat at 0 to 85 percent at 100. |
| **TONE** | 0 to 100 | 60 | Sets how bright the repeats are, from 1.5 to 15.5 kHz. |
| **WOW** | 0 to 100 | 10 | Bends the pitch of the repeats up and down slowly. |

```spl alone
track.select track=2
insert.add track=2 type="ECHO"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`TAPE ECHO`](ref-inserts.md#tape-echo), [`CLOUD`](ref-inserts.md#cloud).

## PING-PONG

Repeats the sound of this track in time with the song, on the left and the right in turn.

Table: Controls of PING-PONG

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIME** | 1/16, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2, 1 BAR | 1/4 | Sets the time between repeats as a note length. |
| **FEEDBACK** | 0 to 100 | 35 | Sets how much of each repeat comes back, up to 85 percent. |
| **TONE** | 0 to 100 | 60 | Sets how bright the repeats are, from 1.5 to 15.5 kHz. |
| **SPREAD** | 0 to 100 | 80 | Sets how far to the sides the repeats are. At 0 they are all in the middle. |

```spl alone
track.select track=2
insert.add track=2 type="PING-PONG"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`PING-PONG II`](ref-inserts.md#ping-pong-ii).

## TAPE ECHO

Repeats the sound of this track in time with the song through a model of a tape loop. The repeats are darker, saturate as they build up, and waver in pitch.

Table: Controls of TAPE ECHO

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIME** | 1/16, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2, 1 BAR | 1/4 | Sets the time between repeats as a note length. A change of time glides, and the pitch bends while it does. |
| **FEEDBACK** | 0 to 100 | 40 | Sets how much of each repeat comes back, up to 95 percent. |
| **TONE** | 0 to 100 | 40 | Sets how bright the repeats are, from 1.2 to 8.2 kHz. |
| **WOW** | 0 to 100 | 40 | Sets how unsteady the tape is. |

```spl alone
track.select track=2
insert.add track=2 type="TAPE ECHO"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`TAPE`](ref-inserts.md#tape), [`BBD`](ref-inserts.md#bbd).

## ENSEMBLE

Mixes several copies of this track, each with a slightly moving pitch, so that one voice sounds like a group.

Table: Controls of ENSEMBLE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **RATE** | 0 to 100 | 30 | Sets how fast the copies move, from 0.25 to 3 Hz. A faster, shallower movement speeds up with it. |
| **DEPTH** | 0 to 100 | 50 | Sets how far the pitch of the copies moves. |
| **WIDTH** | 0 to 100 | 80 | Sets how far apart the two sides are. At 0 the effect is mono. |
| **TONE** | 0 to 100 | 60 | Sets how bright the copies are, from 2 to 18 kHz. |

```spl alone
track.select track=2
insert.add track=2 type="ENSEMBLE"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`SPACE`](ref-inserts.md#space), [`BBD`](ref-inserts.md#bbd).

## FLANGER

Adds a copy of this track with a very short delay that moves, so that a series of notches sweeps through the sound.

Table: Controls of FLANGER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **RATE** | 0 to 100 | 30 | Sets the speed of the sweep, from 0.05 to 3 Hz. |
| **DEPTH** | 0 to 100 | 50 | Sets how far the delay moves, from 0.5 to 3.5 ms. |
| **FEEDBACK** | 0 to 100 | 40 | Sends the output back in, which makes the sweep sharper and more like a tube. |
| **MANUAL** | 0 to 100 | 50 | Sets the delay the sweep moves around, from 1 to 7 ms. |

```spl alone
track.select track=2
insert.add track=2 type="FLANGER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`PHASER`](ref-inserts.md#phaser), [`BBD`](ref-inserts.md#bbd).

## PHASER

Moves a small number of notches through this track, spaced unevenly, which is softer than a flanger.

Table: Controls of PHASER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **RATE** | 0 to 100 | 30 | Sets the speed of the sweep, from 0.05 to 4 Hz. |
| **DEPTH** | 0 to 100 | 50 | Sets how far the notches move around 700 Hz. |
| **FEEDBACK** | 0 to 100 | 40 | Sends the output back in, which sharpens the peaks between the notches. |
| **STAGES** | 0 to 100 | 50 | Sets the number of stages, from 2 to 10 in steps of 2. Two stages make one notch. |

```spl alone
track.select track=2
insert.add track=2 type="PHASER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`FLANGER`](ref-inserts.md#flanger), [Filters](../filters.md).

## PING-PONG II

Repeats the sound of this track from side to side in one of three patterns that do not keep to a plain echo.

Table: Controls of PING-PONG II

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **BALL** | BOUNCE, CLICK, TABLE TENNIS | BOUNCE | Chooses the pattern. **BOUNCE** plays each repeat sooner than the last, as a dropped ball does. **CLICK** makes each repeat sharper and coarser. **TABLE TENNIS** leaves some repeats out or turns them into a thud. |
| **TIME** | 1/16, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2, 1 BAR | 1/8 DOT | Sets the time to the first repeat as a note length. |
| **DECAY** | 0 to 100 | 60 | Sets how slowly the repeats become quieter. |
| **SPREAD** | 0 to 100 | 80 | Sets how far to the sides the repeats are. |

```spl alone
track.select track=2
insert.add track=2 type="PING-PONG II"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`PING-PONG`](ref-inserts.md#ping-pong), [`MAIL ECHO`](ref-inserts.md#mail-echo).

## MAIL ECHO

Plays six repeats in time with the song, but in a mixed order, so a quiet dark repeat can come before a loud clear one.

Table: Controls of MAIL ECHO

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIME** | 1/16, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2, 1 BAR | 1/8 | Sets the time between repeats as a note length. |
| **FEEDBACK** | 0 to 100 | 60 | Sets how loud the later repeats are. |
| **LOST** | 0 to 100 | 80 | Sets how mixed the order is. At 0 the repeats come in the usual order. |
| **TONE** | 0 to 100 | 60 | Sets how bright the repeats are. |

```spl alone
track.select track=2
insert.add track=2 type="MAIL ECHO"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`ECHO`](ref-inserts.md#echo), [`PING-PONG II`](ref-inserts.md#ping-pong-ii).

## WIDER

Makes the track wide by moving its middle into the sides, a little late.

Table: Controls of WIDER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **WIDTH** | 0 to 100 | 70 | Sets how much of the middle is moved. |
| **TIME** | 0 to 100 | 40 | Sets how late the sides are, from 1 to 30 ms. |
| **MONO** | OFF, ON | OFF | Sums the two sides, to hear what a mono speaker plays. |
| **TONE** | 0 to 100 | 30 | Keeps the bass out of the sides, below 40 Hz at 0 to below 400 Hz at 100. |

> **Note:** The track is up to 13 dB quieter in mono at the highest **WIDTH**. **SPACE** widens without this loss.

```spl alone
track.select track=2
insert.add track=2 type="WIDER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`SPACE`](ref-inserts.md#space), [`DOUBLER`](ref-inserts.md#doubler).

## SPONSOR DUCK

Turns the track down for a moment at the end of every few bars, as if for an announcement. No announcement is heard.

Table: Controls of SPONSOR DUCK

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **EVERY** | 1 BAR, 2 BARS, 4 BARS, 8 BARS | 4 BARS | Sets how many bars there are from one dip to the next. |
| **DEPTH** | 0 to 100 | 60 | Sets how far the track is turned down, from 0 to 30 dB. |
| **LENGTH** | 1/4, 1/2, 1 BAR | 1/2 | Sets how long each dip is. |
| **FADE** | 0 to 100 | 30 | Sets how long the fades take, from 5 to 200 ms. |

> **Note:** It works only while the song plays.

```spl alone
track.select track=2
insert.add track=2 type="SPONSOR DUCK"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`LAUGH TRACK`](ref-inserts.md#laugh-track), [`COMPRESSOR`](ref-inserts.md#compressor).

## LAUGH TRACK

Adds the laughter of an audience, made by the program, to the track.

Table: Controls of LAUGH TRACK

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **ON** | EVERY BAR, 4 BARS, DROPS | 4 BARS | Sets when they laugh. **EVERY BAR** and **4 BARS** are on the first beat, while the song plays. **DROPS** is when the track is loud again after a silence. |
| **CROWD** | 0 to 100 | 50 | Sets how many people laugh, from 1 to 16. |
| **CHANCE** | 0 to 100 | 60 | Sets how often they laugh when they could. |
| **LEVEL** | 0 to 100 | 50 | Sets how loud the laughter is. |

```spl alone
track.select track=2
insert.add track=2 type="LAUGH TRACK"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`SPONSOR DUCK`](ref-inserts.md#sponsor-duck).

## VHS

Models the sound track of a video cassette, with a wavering pitch, ticks and short losses of sound.

Table: Controls of VHS

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TRACKING** | 0 to 100 | 40 | Sets how much the speed wavers. |
| **TICKS** | 0 to 100 | 30 | Sets how loud the regular ticks of the video heads are. They come about 30 times a second. |
| **DROPOUTS** | 0 to 100 | 20 | Sets how often the sound drops into noise for a moment, up to about once in two seconds. |
| **TONE** | 0 to 100 | 40 | Sets how bright the sound is, from 5 to 14 kHz. |

```spl alone
track.select track=2
insert.add track=2 type="VHS"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`TAPE`](ref-inserts.md#tape), [`LO-FI`](ref-inserts.md#lo-fi).

## AUTO-TALENT

Moves the notes of the track to a key of its own, which need not be the key of the song. It follows the newest note of the track.

Table: Controls of AUTO-TALENT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **KEY** | C, C#, D, D#, E, F, F#, G, G#, A, A#, B | C | Sets the root of the key it corrects to. |
| **SCALE** | MAJOR, MINOR, PENTATONIC | MAJOR | Sets the scale it corrects to. |
| **RETUNE** | 0 to 100 | 5 | Sets how long a correction takes, from 1 to 200 ms. Short times jump from note to note. |
| **AMOUNT** | 0 to 100 | 100 | Sets how far a wrong note is moved. At 100 it goes all the way. |

```spl alone
track.select track=2
insert.add track=2 type="AUTO-TALENT"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`HARMONIZER`](ref-inserts.md#harmonizer), [`voices`](lib-course.md#voices).

## SHOEBOX

Adds a large hall whose tail swells up after the note, louder than the note itself.

Table: Controls of SHOEBOX

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SIZE** | 0 to 100 | 60 | Sets the size of the hall. |
| **SWELL** | 0 to 100 | 30 | Sets how long the tail takes to rise, from 0.2 to 3 seconds. |
| **RISE** | 0 to 100 | 60 | Sets how loud the tail gets, from as loud as the note to 12 dB louder. |
| **DAMPING** | 0 to 100 | 40 | Makes the tail darker. |

```spl alone
track.select track=2
insert.add track=2 type="SHOEBOX"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`HALL`](ref-inserts.md#hall), [`SHIMMER`](ref-inserts.md#shimmer), [`REVERSE`](ref-inserts.md#reverse).

## USER

Runs an effect that you designed. The program comes from the song, and its four controls take the names that the program gives them.

It listens to a second track, its key track.

Table: Controls of USER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **P1** | 0 to 100 | 50 | Sets the first control of the program. |
| **P2** | 0 to 100 | 50 | Sets the second control of the program. |
| **P3** | 0 to 100 | 50 | Sets the third control of the program. |
| **P4** | 0 to 100 | 50 | Sets the fourth control of the program. |

> **Note:** Without a design the track passes unchanged.

```spl alone
track.select track=2
insert.add track=2 type="USER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`insert.prog`](cmd-insert.md#insert-prog), [Sound program nodes](words-dsp.md), [Words in an effect block](words-effect.md).

## MULTIMODE

Passes the whole track through any filter of the filter library. The mode is the filter.

Modes: LOW 12, LOW 24, BAND, HIGH, NOTCH, ACID 24, LOW 6, HIGH 24, BAND 24, PEAK, TILT, LADDER 24, DIODE 24, OTA 24, POLE MIX, SVF MORPH, SVF 24, MULTI 12, CLIP 12, DUAL 12, LPG, PHASER, SLOPE, VOWEL, THROAT, COMB +, COMB -, FLANGE, RESONATOR, FOLD 24, RING 24, CHAOS, FM CUT, CRUSH 24, CHIP 12, LED 12, BUTTER, RIPPLE, ELLIPTIC, SCREAM 12.

Table: Controls of MULTIMODE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **CUTOFF** | 0 to 100 | 60 | Sets the cutoff, from 20 Hz to 20 kHz. |
| **RESONANCE** | 0 to 100 | 30 | Sets the resonance. |
| **SHAPE** | 0 to 100 | 50 | Sets what the filter calls its shape, such as a slope, a vowel or a number of stages. The table of filters says which. |
| **DRIVE** | 0 to 100 | 0 | Drives the track into the filter, by up to 8 times. The level is given back, so it adds harmonics more than loudness. |

```spl alone
track.select track=2
insert.add track=2 type="MULTIMODE"
insert.mode track=2 slot=0 value=11
insert.param track=2 slot=0 setting=0 value=45
```

```result
song.tracks[2].inserts[0].p[0]: was 60, now 45
```

See also: [Filters](../filters.md), [`FILTER`](ref-inserts.md#filter).

## CONVOLVER

Plays the track through an impulse, the recorded answer of a room, a plate, a spring or a speaker. The mode is the impulse, and a sample of your own can take its place.

Modes: HOLLOW ROOM, SHEET, COIL, BOX 1X12, BOX 4X12.

Table: Controls of CONVOLVER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **PRE-DELAY** | 0 to 100 | 0 | Sets the time before the effect starts, from 0 to 250 ms. |
| **DECAY** | 0 to 100 | 100 | Shortens the tail. At 100 the impulse is as it was recorded. |
| **LOW CUT** | 0 to 100 | 0 | Takes the lows out of the effect, below 20 Hz at 0 to below 1 kHz at 100. |
| **HIGH CUT** | 0 to 100 | 100 | Takes the highs out of the effect, above 1 kHz at 0 to above 20 kHz at 100. |

```spl alone
track.select track=2
insert.add track=2 type="CONVOLVER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`ROOM`](ref-inserts.md#room), [`SPRING`](ref-inserts.md#spring), [`AMP`](ref-inserts.md#amp).

## FIR ECHO

Models the echo of the sound chip of a 16-bit game console. Each repeat goes through a filter of eight taps, so its tone changes as it repeats. The mode is the filter, and **OWN** uses eight taps that you set.

Modes: CLEAR, DARK, WARM, THIN, HOLLOW, OWN.

Table: Controls of FIR ECHO

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **DELAY** | 15 choices: 16 MS, 32 MS, 48 MS, 64 MS, 80 MS and on to 240 MS | 96 MS | Sets the time between repeats, in steps of 16 ms. |
| **FEEDBACK** | 0 to 100 | 50 | Sets how much of each repeat comes back, up to 99 percent. |
| **LEVEL** | 0 to 100 | 60 | Sets how loud the echo is against the track. |
| **INVERT** | OFF, RIGHT | OFF | Turns the echo on the right upside down, which makes it seem wider. |

```spl alone
track.select track=2
insert.add track=2 type="FIR ECHO"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`ECHO`](ref-inserts.md#echo), [Chip sounds and the music driver](../chips.md).

## BBD

Models a bucket-brigade delay chip, whose sound gets darker as the delay gets longer. The mode is one of three choruses, an echo or a flanger.

Modes: CHORUS I, CHORUS II, I+II, ECHO, FLANGE.

Table: Controls of BBD

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIME** | 0 to 100 | 50 | Sets the delay, from 1.5 to 8 ms for a chorus, 30 to 700 ms for the echo and 0.3 to 10 ms for the flanger. |
| **DEPTH** | 0 to 100 | 50 | Sets how far the delay moves. 50 is the usual depth of the mode. |
| **RATE** | 0 to 100 | 50 | Sets how fast the delay moves. 50 is the usual speed of the mode, 0 is an eighth of it and 100 is eight times as fast. |
| **REGEN** | 0 to 100 | 30 | Sends the output back in, for more repeats or a sharper sweep. |

```spl alone
track.select track=2
insert.add track=2 type="BBD"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`ENSEMBLE`](ref-inserts.md#ensemble), [`FLANGER`](ref-inserts.md#flanger), [`TAPE ECHO`](ref-inserts.md#tape-echo).

## HALL 16

Adds a large, dense reverb in which the lows and the highs have a length of their own.

Table: Controls of HALL 16

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SIZE** | 0 to 100 | 70 | Sets the size of the hall, which spreads its echoes further apart. |
| **TIME** | 0 to 100 | 50 | Sets the length of the tail, from 0.3 to 30 seconds. |
| **LOW** | 0 to 100 | 45 | Sets the length of the lows against the rest, from a quarter to 4 times. At 50 they are equal. |
| **HIGH** | 0 to 100 | 55 | Sets the length of the highs against the rest, from a twentieth at 0 to equal at 100. |

```spl alone
track.select track=2
insert.add track=2 type="HALL 16"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`HALL`](ref-inserts.md#hall), [`TANK`](ref-inserts.md#tank).

## TANK

Adds the reverb of a metal plate, made by two halves that feed each other.

Table: Controls of TANK

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **DECAY** | 0 to 100 | 55 | Sets the length of the tail. At 100 it lasts for a very long time. |
| **DAMPING** | 0 to 100 | 40 | Makes the highs die away sooner than the lows. |
| **SIZE** | 0 to 100 | 50 | Sets the size of the plate, from 0.6 to 1.4 times. |
| **PRE-DELAY** | 0 to 100 | 10 | Sets the time before the reverb starts, from 0 to 150 ms. |

```spl alone
track.select track=2
insert.add track=2 type="TANK"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`PLATE`](ref-inserts.md#plate), [`HALL 16`](ref-inserts.md#hall-16).

## CLOUD

Repeats the track in time with the song and blurs each repeat, so that the echoes run together into a reverb.

Table: Controls of CLOUD

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **TIME** | 1/16, 1/8 T, 1/8, 1/8 DOT, 1/4 T, 1/4, 1/4 DOT, 1/2, 1 BAR | 1/4 | Sets the time between repeats as a note length, at most 2 seconds. |
| **FEEDBACK** | 0 to 100 | 50 | Sets how much of each repeat comes back. |
| **DIFFUSE** | 0 to 100 | 60 | Sets how blurred the repeats are. At 0 they are clear echoes. |
| **MOD** | 0 to 100 | 30 | Moves the delays slowly, which adds a chorus to the tail. |

```spl alone
track.select track=2
insert.add track=2 type="CLOUD"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`ECHO`](ref-inserts.md#echo), [`GRANULAR`](ref-inserts.md#granular).

## MULTIBAND

Compresses the lows, the middle and the highs separately, so that a loud bass does not turn down the rest.

Table: Controls of MULTIBAND

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **THRESHOLD** | 0 to 100 | 60 | Sets the level over which each band is turned down, from -50 dB at 0 to 0 dB at 100. |
| **RATIO** | 0 to 100 | 40 | Sets how much is turned down over the threshold, from 1:1 to 20:1. |
| **SPEED** | 0 to 100 | 50 | Sets the times of the three compressors, from slow at 0 to fast at 100. The low band is slower than the others, and the high band faster. |
| **SPLIT** | 0 to 100 | 50 | Sets where the bands divide. The lower point runs from 60 to 480 Hz, and the upper one is 14 times higher. |

```spl alone
track.select track=2
insert.add track=2 type="MULTIBAND"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`COMPRESSOR`](ref-inserts.md#compressor), [`LIMITER`](ref-inserts.md#limiter).

## LIMITER

Keeps the track from going over a ceiling. It looks ahead, so it turns a peak down before the peak arrives.

Table: Controls of LIMITER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **INPUT** | 0 to 100 | 25 | Raises the track into the limiter, from 0 to 24 dB. A higher value makes it louder and more even. |
| **CEILING** | 0 to 100 | 96 | Sets the highest level, from -24 dB at 0 to 0 dB at 100. |
| **RELEASE** | 0 to 100 | 40 | Sets how long the level takes to come back, from 10 to 1000 ms. |
| **LOOK** | 0 to 100 | 50 | Sets how far it looks ahead, from 0.5 to 5 ms. The track is later by the same time. |

```spl alone
track.select track=2
insert.add track=2 type="LIMITER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`COMPRESSOR`](ref-inserts.md#compressor), [`MULTIBAND`](ref-inserts.md#multiband).

## FREQ SHIFT

Moves every partial of the track by the same number of hertz. The partials are then no longer in tune with each other, and a pitched sound turns into a bell or a slow drift.

Table: Controls of FREQ SHIFT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SHIFT** | 0 to 100 | 60 | Sets how far, from about 2 kHz down at 0 to 2 kHz up at 100. At 50 there is no shift, and near 50 the steps are small. |
| **FEEDBACK** | 0 to 100 | 0 | Sends the output back in, so each pass moves further. |
| **SPREAD** | 0 to 100 | 0 | Moves the right side the other way. At 100 the two sides move by equal amounts in opposite directions. |
| **CARRIER** | HZ, NOTE | HZ | Chooses the unit of **SHIFT**. **HZ** is a fixed frequency, and **NOTE** is a multiple of the newest note, which keeps the same sound on every key. |

```spl alone
track.select track=2
insert.add track=2 type="FREQ SHIFT"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`RING MOD`](ref-inserts.md#ring-mod), [`PHASER`](ref-inserts.md#phaser).

## DIODE CLIP

Clips the track with a model of a circuit that has two diodes. The clipping is soft and starts gradually.

Table: Controls of DIODE CLIP

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **DRIVE** | 0 to 100 | 50 | Sets the gain into the circuit, from 0 to 36 dB. |
| **TONE** | 0 to 100 | 60 | Sets how bright the circuit is, from 800 Hz to 12 kHz. |
| **ASYM** | 0 to 100 | 0 | Makes the two halves of the wave clip at different levels, which adds even harmonics. |
| **LEVEL** | 0 to 100 | 67 | Sets the output level, from -12 to 6 dB. |

```spl alone
track.select track=2
insert.add track=2 type="DIODE CLIP"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`DRIVE`](ref-inserts.md#drive), [`FUZZ`](ref-inserts.md#fuzz).

## GRANULAR

Plays the last seconds of the track again as many short grains. The track itself is heard only as far as **MIX** lets it through.

Table: Controls of GRANULAR

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **POSITION** | 0 to 100 | 30 | Sets how far back the grains are taken from, from 0 to 3 seconds. |
| **SIZE** | 0 to 100 | 55 | Sets how long a grain is, from 10 to 600 ms. |
| **DENSITY** | 0 to 100 | 65 | Sets how many grains start in a second, from 1 to 200. |
| **PITCH** | 0 to 100 | 50 | Sets the pitch of the grains, from 24 semitones down at 0 to 24 up at 100. At 50 it is unchanged. |
| **SPREAD** | 0 to 100 | 30 | Leaves the start, the place and the side of each grain to chance. |
| **FEEDBACK** | 0 to 100 | 0 | Records the grains again, so that they build up. |
| **FREEZE** | OFF, ON | OFF | Stops recording. The grains keep playing the last four seconds for as long as it is on. |

```spl alone
track.select track=2
insert.add track=2 type="GRANULAR"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`CLOUD`](ref-inserts.md#cloud), [`CHOPPER`](ref-inserts.md#chopper).

## AMP

Models a guitar amplifier with two valve stages, tone controls, a power stage and a speaker. It makes the track mono.

Table: Controls of AMP

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **GAIN** | 0 to 100 | 40 | Sets how hard the first valves are driven. |
| **BASS** | 0 to 100 | 50 | Sets the lows. The three tone controls affect each other, as in the circuit. |
| **MIDDLE** | 0 to 100 | 50 | Sets the middle. |
| **TREBLE** | 0 to 100 | 50 | Sets the highs. |
| **MASTER** | 0 to 100 | 50 | Sets how hard the power stage is driven. The level is evened out, so this changes the sound more than the loudness. |
| **CABINET** | OFF, 1X12, 4X12, 1X15 | 1X12 | Chooses the speaker: one open 12-inch, four closed 12-inch or one 15-inch for a bass. **OFF** leaves the speaker out. |

```spl alone
track.select track=2
insert.add track=2 type="AMP"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`DIODE CLIP`](ref-inserts.md#diode-clip), [`FUZZ`](ref-inserts.md#fuzz), [`CONVOLVER`](ref-inserts.md#convolver).

## POST OFFICE

Posts every note and delivers it later, in time with the song. A quiet note comes back sooner than a loud one, a low one from the left and a high one from the right. Some come back more than once. [The post office](#lab:post-office) is the same effect with the people in it.

Table: Controls of POST OFFICE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **ROUND** | 1/2 BAR, 1 BAR, 2 BARS, 4 BARS | 1 BAR | Sets how long a trip along the eight pigeonholes takes, from half a bar to 4 bars. |
| **SORTING** | 0 to 100 | 70 | Sets how much the loudness of a note decides its wait. At 0 every note waits two holes, a quarter of a round. |
| **AGAIN** | 0 to 100 | 50 | Sets how much of a note is left each time it is delivered, and so how often it comes back. |
| **STAMP** | 0 to 100 | 40 | Adds a thud and some grit to a note from the second time it comes back. |
| **WEAR** | 0 to 100 | 40 | Takes some of the highs away each time a note is handled. |
| **MISTAKES** | 0 to 100 | 50 | Sets how readily things go wrong. At 0 nothing does. |
| **NEXT DOOR** | 33 choices: OFF, TRACK 1, TRACK 2, TRACK 3, TRACK 4 and on to TRACK 32 | OFF | Chooses a track whose instrument plays the notes that are left with the wrong neighbour. **OFF** touches no other track. |
| **SAW** | OFF, ON | ON | Lets a note longer than a beat be sawn into four. **OFF** keeps long notes whole. |
| **RETURN** | OFF, ON | ON | Lets a note be sent back when its pigeonhole is taken, so that it plays backwards. |
| **NEIGHBOUR** | OFF, ON | ON | Lets the lightest of three notes due together be left next door. |
| **SNAIL** | OFF, ON | ON | Lets the snail out. It eats the highs of the notes that wait longest. |
| **LAST ROUND** | OFF, ON | ON | Lets everything on the wall go out together after a bar of silence. |
| **LOST** | OFF, ON | ON | Lets one loud note fall behind the wall, to be found 64 bars later. |

```spl alone
track.select track=2
insert.add track=2 type="POST OFFICE"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`MAIL ECHO`](ref-inserts.md#mail-echo), [`TAPE ECHO`](ref-inserts.md#tape-echo), [`CLOUD`](ref-inserts.md#cloud).

## EXT HW

Holds the place of an effect outside the computer. Nothing is sent out to it yet, so the sound passes unchanged.

Table: Controls of EXT HW

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **SEND** | 0 to 100 | 50 | The level that goes out. Not used yet. |
| **RETURN** | 0 to 100 | 50 | The level that comes back. Not used yet. |
| **PHASE** | NORM, INV | NORM | Turns the returned sound upside down. Not used yet. |
| **TRIM** | 0 to 100 | 50 | Evens the level out. Not used yet. |

```spl alone
track.select track=2
insert.add track=2 type="EXT HW"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`io.hwInsert.set`](cmd-song.md#io-hwinsert-set).

## WEATHER

Puts the sound out in the weather. What you play decides the wind, the rain, the fog and the thunder. [Weather](#lab:weather) is the same effect with the forecaster in it.

Table: Controls of WEATHER

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Wind** | 0 to 100 | 26 | Sets how far louder playing pulls the pitch and the place between left and right. At 0 there is no wind. |
| **Rain** | 0 to 100 | 60 | Sets the level of the short pieces of the last half beat that land in time, left or right. |
| **Fog** | 0 to 100 | 42 | Sets how much of the highs is lost while dark notes play. Bright notes clear it. |
| **Thunder** | 0 to 100 | 48 | Sets the level of a loud hit when it comes back at half speed, an octave down. |
| **Distance** | 1 s, 2 s | 2 s | Chooses how long after the lightning the thunder comes: 1 or 2 seconds. |
| **Drops** | 1/4, 1/8, 1/16 | 1/8 | Chooses the notes that the rain lands on: quarters, eighths or sixteenths. |

```spl alone
track.select track=2
insert.add track=2 type="WEATHER"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`POST OFFICE`](ref-inserts.md#post-office), [`CLOUD`](ref-inserts.md#cloud), [`TAPE ECHO`](ref-inserts.md#tape-echo).

## AQUARIUM

Adds sinking echoes and a wash of sound to the original track. In [The aquarium](#lab:aquarium) each note is a fish. Mix sets how much of the tank you hear beside the track.

Table: Controls of AQUARIUM

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Sink** | 0 to 100 | 28 | Turns up the echoes and lowers their pitch as they sink. The first echo comes an eighth note later, between 140 and 500 ms. |
| **Bubbles** | 0 to 100 | 24 | Sets the level of the bright pieces of each note that rise in pitch and pop. |
| **Hunger** | 0 to 100 | 18 | At 0 the fish pass one another. Turn it up and a larger fish can swallow a smaller one nearby. The little echo stops. Its note plays inside the big one with the highs taken off. |
| **Water** | 0 to 100 | 54 | Sets how loud the reverb is and how long it lasts. |

```spl alone
track.select track=2
insert.add track=2 type="AQUARIUM"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`aquarium.use`](cmd-insert.md#aquarium-use), [`aquarium.tap`](cmd-insert.md#aquarium-tap), [`WEATHER`](ref-inserts.md#weather).

## MOTH

[The moth](#lab:moth) circles the brightest partial and chews a narrow hole in the sound. The lamp follows the sound unless you hold it. Old holes stay at their original frequencies and mend on their own.

Table: Controls of MOTH

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Flutter** | 0 to 100 | 46 | Sets how far Kit flies round the lamp and how much the level and pitch flutter in that narrow band. |
| **Appetite** | 0 to 100 | 62 | Sets how deep and how often Kit bites. At zero only the flutter remains. |
| **Fray** | 0 to 100 | 38 | Takes out a little more sound beside each cut, in time with the wings. |
| **Mending** | 0 to 100 | 44 | Sets the time for a hole to close, from about five seconds at 0 to less than half a second at 100. |

```spl alone
track.select track=2
insert.add track=2 type="MOTH"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`moth.use`](cmd-insert.md#moth-use), [`moth.set`](cmd-insert.md#moth-set), [`moth.lamp`](cmd-insert.md#moth-lamp).

## PITCH FIX

Listens to one voice or instrument at a time. Breath and consonants pass through. The mixer allows for the 55 ms delay. To sing through it, set SINGING NOW.

Table: Controls of PITCH FIX

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **KEY** | 13 choices: SONG, C, C#, D, D# and on to B | SONG | Choose the root or keep the song’s key. |
| **SCALE** | SONG, ALL, MAJOR, MINOR, MAJOR PENTATONIC, MINOR PENTATONIC | SONG | Keep the song’s scale, choose another or use ALL for all twelve notes. The tuning follows the song. |
| **FOLLOW** | 33 choices: OFF, TRACK 1, TRACK 2, TRACK 3, TRACK 4 and on to TRACK 32 | OFF | Choose a track to follow its latest played note in place of the scale. A rack uses the scale. |
| **SPEED** | 0 to 100 | 20 | Sets the time to pull a note into tune. Each step adds 4 ms, from instant to 400 ms. |
| **STRENGTH** | 0 to 100 | 85 | Sets how far to pull each note, in percent. |
| **EASE** | 0 to 100 | 30 | Leaves a held note more of its own vibrato. The middle of the note is still tuned. |
| **FORMANT** | 0 to 100 | 50 | Changes the size of the throat. 50 leaves it alone. The ends lower or raise it by an octave. |
| **SINGING NOW** | OFF, HIGH VOICE, MIDDLE VOICE, LOW VOICE | OFF | While you sing: how low the voice goes. HIGH VOICE is 6 ms late and reaches down to 160 Hz, MIDDLE VOICE 10 ms and 100 Hz, LOW VOICE 14 ms and 70 Hz. OFF is for a recording. |

```spl alone
track.select track=2
insert.add track=2 type="PITCH FIX"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`AUTO-TALENT`](ref-inserts.md#auto-talent), [`insert.add`](cmd-insert.md#insert-add).

## ADVANCE NOTICE

Puts a shadow before each hit of the track, as [Advance Notice](#lab:advance-notice) does. It is what a lossy codec gets wrong, let through ahead of the hit and never after it. It has to wait for each hit, and the mixer holds the rest of the song back by as much, up to 1.3 seconds. For a track that is played by hand, print the shadow instead.

Table: Controls of ADVANCE NOTICE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **Early** | 1 to 64 | 8 | How long before a hit its shadow begins, in sixteenths of a beat: 16 is a beat. It stops at the hit before. Where the mixer cannot wait that long, it is halved. |
| **Damage** | 0 to 100 | 55 | How coarsely the sound is written down. At zero there is no shadow. |
| **Water** | 0 to 100 | 35 | The shadow is written down badly a second time, in short pieces. |
| **Tone** | 0 to 100 | 50 | Dark at 0 and bright at 100. |
| **Soft hits** | 0 to 100 | 40 | Which hits have a shadow. At 0 only the loudest so far, at 100 all down to 48 dB under it. |
| **Loud** | 0 to 100 | 50 | How loud the shadow is. |

```spl alone
track.select track=2
insert.add track=2 type="ADVANCE NOTICE"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`notice.live`](cmd-insert.md#notice-live), [`notice.print`](cmd-insert.md#notice-print), [`insert.param`](cmd-insert.md#insert-param).

## SURGICAL EQ

Drag a point sideways for frequency and up for gain. Scroll over it or turn Width. Hold to hear the band alone. Tap twice to flatten it. Select a band by number and open More to set when it moves. Choose a track under Show overlap to see its spectrum. For a loudness match, compare two versions and switch one off.

Table: Controls of SURGICAL EQ

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **FREQUENCY 1** | 0 to 100 | 6 | Place the centre or edge from 20 Hz to 18 kHz. |
| **GAIN 1** | 0 to 100 | 50 | Lift or lower by up to 18 dB. On a cut, 12 dB moves the edge an octave. On a notch, it doubles the Q. |
| **WIDTH 1** | 0 to 100 | 30 | Raise Q from 0.35 to 20 for a narrower band. Shelves level off at 1.5. On cuts Q sets the detector width. |
| **SHAPE 1** | 0 to 100 | 0 | Choose bell, low shelf, high shelf, low cut, high cut, notch or tilt at 0, 17, 33, 50, 67, 83 or 100. |
| **CHANNEL 1** | 0 to 100 | 0 | Choose stereo, middle, side, left or right at 0, 25, 50, 75 or 100. |
| **THRESHOLD 1** | 0 to 100 | 60 | Start moving at this level from −60 to 0 dB. The full range applies 6 dB above it. |
| **RANGE 1** | 0 to 100 | 50 | Set the change from −18 to 18 dB. At 50 the band stays still. |
| **ATTACK 1** | 0 to 100 | 50 | Take 1 to 100 ms to travel 63 percent of the way towards the change. |
| **RELEASE 1** | 0 to 100 | 50 | Take 10 to 1000 ms to travel 63 percent of the way back. |
| **TRIGGER 1** | 0 to 100 | 100 | At 0 follow this band. At 100 follow the track or pad chosen under Hears, or this band if none is selected. |
| **FREQUENCY 2** | 0 to 100 | 18 | Place the centre or edge from 20 Hz to 18 kHz. |
| **GAIN 2** | 0 to 100 | 50 | Lift or lower by up to 18 dB. On a cut, 12 dB moves the edge an octave. On a notch, it doubles the Q. |
| **WIDTH 2** | 0 to 100 | 30 | Raise Q from 0.35 to 20 for a narrower band. Shelves level off at 1.5. On cuts Q sets the detector width. |
| **SHAPE 2** | 0 to 100 | 0 | Choose bell, low shelf, high shelf, low cut, high cut, notch or tilt at 0, 17, 33, 50, 67, 83 or 100. |
| **CHANNEL 2** | 0 to 100 | 0 | Choose stereo, middle, side, left or right at 0, 25, 50, 75 or 100. |
| **THRESHOLD 2** | 0 to 100 | 60 | Start moving at this level from −60 to 0 dB. The full range applies 6 dB above it. |
| **RANGE 2** | 0 to 100 | 50 | Set the change from −18 to 18 dB. At 50 the band stays still. |
| **ATTACK 2** | 0 to 100 | 50 | Take 1 to 100 ms to travel 63 percent of the way towards the change. |
| **RELEASE 2** | 0 to 100 | 50 | Take 10 to 1000 ms to travel 63 percent of the way back. |
| **TRIGGER 2** | 0 to 100 | 100 | At 0 follow this band. At 100 follow the track or pad chosen under Hears, or this band if none is selected. |
| **FREQUENCY 3** | 0 to 100 | 30 | Place the centre or edge from 20 Hz to 18 kHz. |
| **GAIN 3** | 0 to 100 | 50 | Lift or lower by up to 18 dB. On a cut, 12 dB moves the edge an octave. On a notch, it doubles the Q. |
| **WIDTH 3** | 0 to 100 | 30 | Raise Q from 0.35 to 20 for a narrower band. Shelves level off at 1.5. On cuts Q sets the detector width. |
| **SHAPE 3** | 0 to 100 | 0 | Choose bell, low shelf, high shelf, low cut, high cut, notch or tilt at 0, 17, 33, 50, 67, 83 or 100. |
| **CHANNEL 3** | 0 to 100 | 0 | Choose stereo, middle, side, left or right at 0, 25, 50, 75 or 100. |
| **THRESHOLD 3** | 0 to 100 | 60 | Start moving at this level from −60 to 0 dB. The full range applies 6 dB above it. |
| **RANGE 3** | 0 to 100 | 50 | Set the change from −18 to 18 dB. At 50 the band stays still. |
| **ATTACK 3** | 0 to 100 | 50 | Take 1 to 100 ms to travel 63 percent of the way towards the change. |
| **RELEASE 3** | 0 to 100 | 50 | Take 10 to 1000 ms to travel 63 percent of the way back. |
| **TRIGGER 3** | 0 to 100 | 100 | At 0 follow this band. At 100 follow the track or pad chosen under Hears, or this band if none is selected. |
| **FREQUENCY 4** | 0 to 100 | 42 | Place the centre or edge from 20 Hz to 18 kHz. |
| **GAIN 4** | 0 to 100 | 50 | Lift or lower by up to 18 dB. On a cut, 12 dB moves the edge an octave. On a notch, it doubles the Q. |
| **WIDTH 4** | 0 to 100 | 30 | Raise Q from 0.35 to 20 for a narrower band. Shelves level off at 1.5. On cuts Q sets the detector width. |
| **SHAPE 4** | 0 to 100 | 0 | Choose bell, low shelf, high shelf, low cut, high cut, notch or tilt at 0, 17, 33, 50, 67, 83 or 100. |
| **CHANNEL 4** | 0 to 100 | 0 | Choose stereo, middle, side, left or right at 0, 25, 50, 75 or 100. |
| **THRESHOLD 4** | 0 to 100 | 60 | Start moving at this level from −60 to 0 dB. The full range applies 6 dB above it. |
| **RANGE 4** | 0 to 100 | 50 | Set the change from −18 to 18 dB. At 50 the band stays still. |
| **ATTACK 4** | 0 to 100 | 50 | Take 1 to 100 ms to travel 63 percent of the way towards the change. |
| **RELEASE 4** | 0 to 100 | 50 | Take 10 to 1000 ms to travel 63 percent of the way back. |
| **TRIGGER 4** | 0 to 100 | 100 | At 0 follow this band. At 100 follow the track or pad chosen under Hears, or this band if none is selected. |
| **FREQUENCY 5** | 0 to 100 | 54 | Place the centre or edge from 20 Hz to 18 kHz. |
| **GAIN 5** | 0 to 100 | 50 | Lift or lower by up to 18 dB. On a cut, 12 dB moves the edge an octave. On a notch, it doubles the Q. |
| **WIDTH 5** | 0 to 100 | 30 | Raise Q from 0.35 to 20 for a narrower band. Shelves level off at 1.5. On cuts Q sets the detector width. |
| **SHAPE 5** | 0 to 100 | 0 | Choose bell, low shelf, high shelf, low cut, high cut, notch or tilt at 0, 17, 33, 50, 67, 83 or 100. |
| **CHANNEL 5** | 0 to 100 | 0 | Choose stereo, middle, side, left or right at 0, 25, 50, 75 or 100. |
| **THRESHOLD 5** | 0 to 100 | 60 | Start moving at this level from −60 to 0 dB. The full range applies 6 dB above it. |
| **RANGE 5** | 0 to 100 | 50 | Set the change from −18 to 18 dB. At 50 the band stays still. |
| **ATTACK 5** | 0 to 100 | 50 | Take 1 to 100 ms to travel 63 percent of the way towards the change. |
| **RELEASE 5** | 0 to 100 | 50 | Take 10 to 1000 ms to travel 63 percent of the way back. |
| **TRIGGER 5** | 0 to 100 | 100 | At 0 follow this band. At 100 follow the track or pad chosen under Hears, or this band if none is selected. |
| **FREQUENCY 6** | 0 to 100 | 66 | Place the centre or edge from 20 Hz to 18 kHz. |
| **GAIN 6** | 0 to 100 | 50 | Lift or lower by up to 18 dB. On a cut, 12 dB moves the edge an octave. On a notch, it doubles the Q. |
| **WIDTH 6** | 0 to 100 | 30 | Raise Q from 0.35 to 20 for a narrower band. Shelves level off at 1.5. On cuts Q sets the detector width. |
| **SHAPE 6** | 0 to 100 | 0 | Choose bell, low shelf, high shelf, low cut, high cut, notch or tilt at 0, 17, 33, 50, 67, 83 or 100. |
| **CHANNEL 6** | 0 to 100 | 0 | Choose stereo, middle, side, left or right at 0, 25, 50, 75 or 100. |
| **THRESHOLD 6** | 0 to 100 | 60 | Start moving at this level from −60 to 0 dB. The full range applies 6 dB above it. |
| **RANGE 6** | 0 to 100 | 50 | Set the change from −18 to 18 dB. At 50 the band stays still. |
| **ATTACK 6** | 0 to 100 | 50 | Take 1 to 100 ms to travel 63 percent of the way towards the change. |
| **RELEASE 6** | 0 to 100 | 50 | Take 10 to 1000 ms to travel 63 percent of the way back. |
| **TRIGGER 6** | 0 to 100 | 100 | At 0 follow this band. At 100 follow the track or pad chosen under Hears, or this band if none is selected. |
| **FREQUENCY 7** | 0 to 100 | 78 | Place the centre or edge from 20 Hz to 18 kHz. |
| **GAIN 7** | 0 to 100 | 50 | Lift or lower by up to 18 dB. On a cut, 12 dB moves the edge an octave. On a notch, it doubles the Q. |
| **WIDTH 7** | 0 to 100 | 30 | Raise Q from 0.35 to 20 for a narrower band. Shelves level off at 1.5. On cuts Q sets the detector width. |
| **SHAPE 7** | 0 to 100 | 0 | Choose bell, low shelf, high shelf, low cut, high cut, notch or tilt at 0, 17, 33, 50, 67, 83 or 100. |
| **CHANNEL 7** | 0 to 100 | 0 | Choose stereo, middle, side, left or right at 0, 25, 50, 75 or 100. |
| **THRESHOLD 7** | 0 to 100 | 60 | Start moving at this level from −60 to 0 dB. The full range applies 6 dB above it. |
| **RANGE 7** | 0 to 100 | 50 | Set the change from −18 to 18 dB. At 50 the band stays still. |
| **ATTACK 7** | 0 to 100 | 50 | Take 1 to 100 ms to travel 63 percent of the way towards the change. |
| **RELEASE 7** | 0 to 100 | 50 | Take 10 to 1000 ms to travel 63 percent of the way back. |
| **TRIGGER 7** | 0 to 100 | 100 | At 0 follow this band. At 100 follow the track or pad chosen under Hears, or this band if none is selected. |
| **FREQUENCY 8** | 0 to 100 | 90 | Place the centre or edge from 20 Hz to 18 kHz. |
| **GAIN 8** | 0 to 100 | 50 | Lift or lower by up to 18 dB. On a cut, 12 dB moves the edge an octave. On a notch, it doubles the Q. |
| **WIDTH 8** | 0 to 100 | 30 | Raise Q from 0.35 to 20 for a narrower band. Shelves level off at 1.5. On cuts Q sets the detector width. |
| **SHAPE 8** | 0 to 100 | 0 | Choose bell, low shelf, high shelf, low cut, high cut, notch or tilt at 0, 17, 33, 50, 67, 83 or 100. |
| **CHANNEL 8** | 0 to 100 | 0 | Choose stereo, middle, side, left or right at 0, 25, 50, 75 or 100. |
| **THRESHOLD 8** | 0 to 100 | 60 | Start moving at this level from −60 to 0 dB. The full range applies 6 dB above it. |
| **RANGE 8** | 0 to 100 | 50 | Set the change from −18 to 18 dB. At 50 the band stays still. |
| **ATTACK 8** | 0 to 100 | 50 | Take 1 to 100 ms to travel 63 percent of the way towards the change. |
| **RELEASE 8** | 0 to 100 | 50 | Take 10 to 1000 ms to travel 63 percent of the way back. |
| **TRIGGER 8** | 0 to 100 | 100 | At 0 follow this band. At 100 follow the track or pad chosen under Hears, or this band if none is selected. |
| **BYPASS 1** | 0 to 100 | 0 | Set to 100 to bypass the band or 0 to hear it again with its settings intact. |
| **BYPASS 2** | 0 to 100 | 0 | Set to 100 to bypass the band or 0 to hear it again with its settings intact. |
| **BYPASS 3** | 0 to 100 | 0 | Set to 100 to bypass the band or 0 to hear it again with its settings intact. |
| **BYPASS 4** | 0 to 100 | 0 | Set to 100 to bypass the band or 0 to hear it again with its settings intact. |
| **BYPASS 5** | 0 to 100 | 0 | Set to 100 to bypass the band or 0 to hear it again with its settings intact. |
| **BYPASS 6** | 0 to 100 | 0 | Set to 100 to bypass the band or 0 to hear it again with its settings intact. |
| **BYPASS 7** | 0 to 100 | 0 | Set to 100 to bypass the band or 0 to hear it again with its settings intact. |
| **BYPASS 8** | 0 to 100 | 0 | Set to 100 to bypass the band or 0 to hear it again with its settings intact. |
| **OUTPUT TRIM** | 0 to 100 | 50 | Adjust the filtered signal before Mix from −18 to 18 dB. At 50 the level stays the same. |
| **FREEZE** | 0 to 100 | 0 | Set to 100 to pause the spectrum or 0 to resume it. The bands keep working. |
| **PEAK HOLD** | 0 to 100 | 0 | Set to 100 to keep the highest output level at each frequency. Clear peaks starts the trace again. Set to 0 to stop holding peaks. |
| **GAIN SCALE** | 0 to 100 | 67 | Show ±3, ±6, ±12 or ±24 dB at 0, 33, 67 or 100. This changes only the picture. |
| **SLOPE 1** | 0 to 100 | 0 | For a low or high cut, choose 12, 24 or 48 dB per octave at 0, 50 or 100. |
| **SLOPE 2** | 0 to 100 | 0 | For a low or high cut, choose 12, 24 or 48 dB per octave at 0, 50 or 100. |
| **SLOPE 3** | 0 to 100 | 0 | For a low or high cut, choose 12, 24 or 48 dB per octave at 0, 50 or 100. |
| **SLOPE 4** | 0 to 100 | 0 | For a low or high cut, choose 12, 24 or 48 dB per octave at 0, 50 or 100. |
| **SLOPE 5** | 0 to 100 | 0 | For a low or high cut, choose 12, 24 or 48 dB per octave at 0, 50 or 100. |
| **SLOPE 6** | 0 to 100 | 0 | For a low or high cut, choose 12, 24 or 48 dB per octave at 0, 50 or 100. |
| **SLOPE 7** | 0 to 100 | 0 | For a low or high cut, choose 12, 24 or 48 dB per octave at 0, 50 or 100. |
| **SLOPE 8** | 0 to 100 | 0 | For a low or high cut, choose 12, 24 or 48 dB per octave at 0, 50 or 100. |

```spl alone
track.select track=2
insert.add track=2 type="SURGICAL EQ"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`insert.param`](cmd-insert.md#insert-param), [`insert.key`](cmd-insert.md#insert-key).

## FURNACE

Drag up anywhere on a curve to drive it harder, and sideways to make it lopsided. Joined says how the three stages meet: one, in a row, in parallel, by bands, middle and sides, a stage in the feedback, or an echo. Drag a stage's name to put it in another place. The line under the curves is the loop: drag up for more feedback and sideways for its time. Over 100 percent it howls, never louder than Held at. Choose a part by its number or name to see its settings. Even loudness keeps the level while the amount goes up.

Table: Controls of FURNACE

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **DRIVE** | 0 to 100 | 25 | How hard the sound goes in. |
| **TONE** | 0 to 100 | 50 | Tilt it towards the top or the bottom before the curves. |
| **PIVOT** | 0 to 100 | 59 | Where the tilt turns. |
| **TILT BACK** | 0 to 100 | 0 | Undo the tilt after the curves. Off at 0, on at 100. |
| **JOINED** | 0 to 100 | 0 | How the stages are joined. One, In a row, Parallel, Bands, Mid/side, Feedback or Echo at 0, 17, 33, 50, 67, 83 or 100. |
| **ORDER** | 0 to 100 | 0 | Which stage stands first. 1 2 3, 1 3 2, 2 1 3, 2 3 1, 3 1 2 or 3 2 1 at 0, 20, 40, 60, 80 or 100. |
| **BALANCE** | 0 to 100 | 50 | From the first stage to the last. |
| **LOW ENDS** | 0 to 100 | 43 | The crossover from low to mid. |
| **HIGH STARTS** | 0 to 100 | 43 | The crossover from mid to high. |
| **STAGE 1** | 0 to 100 | 100 | Turn the stage on or off. Off at 0, on at 100. |
| **CURVE 1** | 0 to 100 | 8 | What bends the sound. Soft, Tape, Valve, Diode, Hard, Fold, Half rec, Full rec, Poly, Bits, Noise, Glass or Fractal at 0, 8, 17, 25, 33, 42, 50, 58, 67, 75, 83, 92 or 100. |
| **AMOUNT 1** | 0 to 100 | 17 | How hard the curve is driven. |
| **LEAN 1** | 0 to 100 | 50 | Off the middle: even harmonics (bias). |
| **LEVEL 1** | 0 to 100 | 50 | How loud the stage comes out. |
| **FILTER 1** | 0 to 100 | 0 | The filter of the stage. None, Low, Band, High, Notch, Bell, Morph, Comb, Resample or Smear at 0, 11, 22, 33, 44, 56, 67, 78, 89 or 100. |
| **PLACE 1** | 0 to 100 | 0 | The filter before the curve, or after it. Before or After at 0 or 100. |
| **FREQUENCY 1** | 0 to 100 | 70 | Where the filter sits. |
| **RESONANCE 1** | 0 to 100 | 20 | How sharp it is. How long a comb rings. |
| **MORPH 1** | 0 to 100 | 50 | From low, through band, to high. A comb's damping. |
| **BELL 1** | 0 to 100 | 50 | The bell's lift or cut. |
| **STAGE 2** | 0 to 100 | 100 | Turn the stage on or off. Off at 0, on at 100. |
| **CURVE 2** | 0 to 100 | 17 | What bends the sound. Soft, Tape, Valve, Diode, Hard, Fold, Half rec, Full rec, Poly, Bits, Noise, Glass or Fractal at 0, 8, 17, 25, 33, 42, 50, 58, 67, 75, 83, 92 or 100. |
| **AMOUNT 2** | 0 to 100 | 20 | How hard the curve is driven. |
| **LEAN 2** | 0 to 100 | 50 | Off the middle: even harmonics (bias). |
| **LEVEL 2** | 0 to 100 | 50 | How loud the stage comes out. |
| **FILTER 2** | 0 to 100 | 0 | The filter of the stage. None, Low, Band, High, Notch, Bell, Morph, Comb, Resample or Smear at 0, 11, 22, 33, 44, 56, 67, 78, 89 or 100. |
| **PLACE 2** | 0 to 100 | 0 | The filter before the curve, or after it. Before or After at 0 or 100. |
| **FREQUENCY 2** | 0 to 100 | 70 | Where the filter sits. |
| **RESONANCE 2** | 0 to 100 | 20 | How sharp it is. How long a comb rings. |
| **MORPH 2** | 0 to 100 | 50 | From low, through band, to high. A comb's damping. |
| **BELL 2** | 0 to 100 | 50 | The bell's lift or cut. |
| **STAGE 3** | 0 to 100 | 100 | Turn the stage on or off. Off at 0, on at 100. |
| **CURVE 3** | 0 to 100 | 0 | What bends the sound. Soft, Tape, Valve, Diode, Hard, Fold, Half rec, Full rec, Poly, Bits, Noise, Glass or Fractal at 0, 8, 17, 25, 33, 42, 50, 58, 67, 75, 83, 92 or 100. |
| **AMOUNT 3** | 0 to 100 | 20 | How hard the curve is driven. |
| **LEAN 3** | 0 to 100 | 50 | Off the middle: even harmonics (bias). |
| **LEVEL 3** | 0 to 100 | 50 | How loud the stage comes out. |
| **FILTER 3** | 0 to 100 | 0 | The filter of the stage. None, Low, Band, High, Notch, Bell, Morph, Comb, Resample or Smear at 0, 11, 22, 33, 44, 56, 67, 78, 89 or 100. |
| **PLACE 3** | 0 to 100 | 100 | The filter before the curve, or after it. Before or After at 0 or 100. |
| **FREQUENCY 3** | 0 to 100 | 80 | Where the filter sits. |
| **RESONANCE 3** | 0 to 100 | 20 | How sharp it is. How long a comb rings. |
| **MORPH 3** | 0 to 100 | 50 | From low, through band, to high. A comb's damping. |
| **BELL 3** | 0 to 100 | 50 | The bell's lift or cut. |
| **FEEDBACK** | 0 to 100 | 0 | How much comes back round. It howls from 100. |
| **LOOP TIME** | 0 to 100 | 0 | Free, in time with the song, on a note, or on the notes the track plays. Free, In time, A note or Played at 0, 33, 67 or 100. |
| **TIME** | 0 to 100 | 70 | How long it takes to come round. |
| **LENGTH** | 0 to 100 | 54 | How long it takes to come round, in notes. 1/32 T, 1/32, 1/32 dot, 1/16 T, 1/16, 1/16 dot, 1/8 T, 1/8, 1/8 dot, 1/4 T, 1/4, 1/4 dot, 1/2 T or 1/2 at 0, 8, 15, 23, 31, 38, 46, 54, 62, 69, 77, 85, 92 or 100. |
| **NOTE** | 0 to 100 | 50 | The note it rings at. |
| **LOOP FROM** | 0 to 100 | 35 | Takes the low end out of what comes back. |
| **LOOP TO** | 0 to 100 | 70 | Takes the top off what comes back. |
| **TURNED OVER** | 0 to 100 | 0 | What comes back is upside down. Off at 0, on at 100. |
| **DIES AWAY** | 0 to 100 | 100 | The loop closes when the sound stops. Off at 0, on at 100. |
| **CLOSES UNDER** | 0 to 100 | 40 | How quiet the sound must be for the loop to close. |
| **DIES IN** | 0 to 100 | 50 | How long the loop takes to close. |
| **HELD AT** | 0 to 100 | 70 | The loudest a howl can get. |
| **FOLLOW AMOUNT** | 0 to 100 | 50 | How far a loud sound turns every amount up or down. |
| **FOLLOW FILTER** | 0 to 100 | 50 | How far a loud sound moves every filter. |
| **FOLLOW ATTACK** | 0 to 100 | 50 | How fast it follows a sound that grows. |
| **FOLLOW RELEASE** | 0 to 100 | 50 | How fast it lets go. |
| **LISTEN FROM** | 0 to 100 | 0 | It follows only what is above this. |
| **LISTEN TO** | 0 to 100 | 100 | It follows only what is below this. |
| **THRESHOLD** | 0 to 100 | 60 | Where the compressor starts. |
| **RATIO** | 0 to 100 | 0 | How hard it holds. 1:1 is off. |
| **ATTACK** | 0 to 100 | 60 | How fast it holds. |
| **RELEASE** | 0 to 100 | 60 | How fast it lets go. |
| **IGNORE BELOW** | 0 to 100 | 30 | The compressor does not hear below this. |
| **OUTPUT** | 0 to 100 | 50 | How loud it comes out. |
| **SAFE CLIP** | 0 to 100 | 100 | Never over 0 dB. Off at 0, on at 100. |
| **EVEN LOUDNESS** | 0 to 100 | 100 | More amount is not simply louder. Off at 0, on at 100. |

```spl alone
track.select track=2
insert.add track=2 type="FURNACE"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`insert.param`](cmd-insert.md#insert-param).

## MORTAR

For a whole kit or a drum bus. The picture is the last hit that is over: grey as it came in, coloured as it went out, with the low note under it. The faint line is what the settings make of a plain hit, and the points stand on it. Drag its front up or down for Attack and its rest for Sustain. Drag under the line for Under, and the end of the low note for Ring. The low note is struck by the kick itself, whose pitch falls, and leans to the kick's pitch for as long as the two sound together. A snare does not wake it, but a low tom can, and so can a plucked bass, so put it on the kit and not on the whole mix. The small bar shows how much the glue takes, to 12 dB. Drive and Crunch hold the loudness, so more is not simply louder.

Table: Controls of MORTAR

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **KIND** | 0 to 100 | 0 | What bends the sound, from soft to hard. Valve, Tape or Clip at 0, 50 or 100. |
| **DRIVE** | 0 to 100 | 15 | How hard the kit goes in, to 40 dB. It comes out as loud as before. |
| **ATTACK** | 0 to 100 | 54 | The front of every hit, loud or soft, 12.5 dB down or up. |
| **SUSTAIN** | 0 to 100 | 50 | What is left of each hit, 25 dB down or up. Down dries the kit, up opens the room. |
| **CRUNCH** | 0 to 100 | 0 | Grit in the middle and the top. The low end stays clean. |
| **DAMP** | 0 to 100 | 0 | Takes the edge off harsh hats, by up to 10 dB at 10 kHz. |
| **UNDER** | 0 to 100 | 0 | A low note under every kick, as loud as this much of it, to 150 percent. A bass note can wake it too. |
| **NOTE** | 0 to 100 | 38 | The note it falls to, from C1 to C3. |
| **KEY** | 0 to 100 | 0 | Take the song's key, where it is nearest to the note. Note then says both, the one you chose and the one that sounds. Off at 0, on at 100. |
| **RING** | 0 to 100 | 50 | How long the note rings, from 40 ms to 4 s. It is 60 dB down by then. |
| **GLUE** | 0 to 100 | 100 | A light compressor over all of it. Off at 0, on at 100. |
| **THRESHOLD** | 0 to 100 | 60 | The level where the glue takes hold, from −40 to 0 dB. |
| **OUTPUT** | 0 to 100 | 50 | How loud it comes out, 25 dB down or up. |

```spl alone
track.select track=2
insert.add track=2 type="MORTAR"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

See also: [`insert.param`](cmd-insert.md#insert-param).

## SAWMILL

The last bar, cut in time with the song and played again: repeats, or slices in a new order.

Table: Controls of SAWMILL

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **PLAYS** | 0 to 100 | 0 |  |
| **REPEAT NOW** | 0 to 100 | 0 |  |
| **PIECE** | 0 to 100 | 56 |  |
| **CHANGES** | 0 to 100 | 25 |  |
| **AFTER** | 0 to 100 | 0 |  |
| **UNTIL** | 0 to 100 | 39 |  |
| **EVERY** | 0 to 100 | 67 |  |
| **BEATS IN** | 0 to 100 | 11 |  |
| **LASTS** | 0 to 100 | 14 |  |
| **CHANCE** | 0 to 100 | 100 |  |
| **OTHER SIZES** | 0 to 100 | 0 |  |
| **DICE** | 0 to 100 | 0 |  |
| **PITCH** | 0 to 100 | 50 |  |
| **FILTER** | 0 to 100 | 50 |  |
| **FALLS** | 0 to 100 | 0 |  |
| **TAPE STOP** | 0 to 100 | 0 |  |
| **SIDE TO SIDE** | 0 to 100 | 0 |  |
| **GATE** | 0 to 100 | 100 |  |
| **PLAYS IT** | 0 to 100 | 0 |  |
| **HEARD** | 0 to 100 | 0 |  |
| **LEVEL** | 0 to 100 | 50 |  |
| **SEAM** | 0 to 100 | 32 |  |
| **FIND THE HIT** | 0 to 100 | 100 |  |
| **LETS GO** | 0 to 100 | 0 |  |
| **CUTS ON** | 0 to 100 | 0 |  |
| **SLICES** | 0 to 100 | 50 |  |
| **OTHER SLICES** | 0 to 100 | 0 |  |
| **SLICE 1** | 0 to 100 | 52 |  |
| **PITCH 1** | 0 to 100 | 50 |  |
| **LEVEL 1** | 0 to 100 | 100 |  |
| **GATE 1** | 0 to 100 | 100 |  |
| **SLICE 2** | 0 to 100 | 53 |  |
| **PITCH 2** | 0 to 100 | 50 |  |
| **LEVEL 2** | 0 to 100 | 100 |  |
| **GATE 2** | 0 to 100 | 100 |  |
| **SLICE 3** | 0 to 100 | 55 |  |
| **PITCH 3** | 0 to 100 | 50 |  |
| **LEVEL 3** | 0 to 100 | 100 |  |
| **GATE 3** | 0 to 100 | 100 |  |
| **SLICE 4** | 0 to 100 | 56 |  |
| **PITCH 4** | 0 to 100 | 50 |  |
| **LEVEL 4** | 0 to 100 | 100 |  |
| **GATE 4** | 0 to 100 | 100 |  |
| **SLICE 5** | 0 to 100 | 58 |  |
| **PITCH 5** | 0 to 100 | 50 |  |
| **LEVEL 5** | 0 to 100 | 100 |  |
| **GATE 5** | 0 to 100 | 100 |  |
| **SLICE 6** | 0 to 100 | 59 |  |
| **PITCH 6** | 0 to 100 | 50 |  |
| **LEVEL 6** | 0 to 100 | 100 |  |
| **GATE 6** | 0 to 100 | 100 |  |
| **SLICE 7** | 0 to 100 | 61 |  |
| **PITCH 7** | 0 to 100 | 50 |  |
| **LEVEL 7** | 0 to 100 | 100 |  |
| **GATE 7** | 0 to 100 | 100 |  |
| **SLICE 8** | 0 to 100 | 63 |  |
| **PITCH 8** | 0 to 100 | 50 |  |
| **LEVEL 8** | 0 to 100 | 100 |  |
| **GATE 8** | 0 to 100 | 100 |  |
| **SLICE 9** | 0 to 100 | 64 |  |
| **PITCH 9** | 0 to 100 | 50 |  |
| **LEVEL 9** | 0 to 100 | 100 |  |
| **GATE 9** | 0 to 100 | 100 |  |
| **SLICE 10** | 0 to 100 | 66 |  |
| **PITCH 10** | 0 to 100 | 50 |  |
| **LEVEL 10** | 0 to 100 | 100 |  |
| **GATE 10** | 0 to 100 | 100 |  |
| **SLICE 11** | 0 to 100 | 67 |  |
| **PITCH 11** | 0 to 100 | 50 |  |
| **LEVEL 11** | 0 to 100 | 100 |  |
| **GATE 11** | 0 to 100 | 100 |  |
| **SLICE 12** | 0 to 100 | 69 |  |
| **PITCH 12** | 0 to 100 | 50 |  |
| **LEVEL 12** | 0 to 100 | 100 |  |
| **GATE 12** | 0 to 100 | 100 |  |
| **SLICE 13** | 0 to 100 | 70 |  |
| **PITCH 13** | 0 to 100 | 50 |  |
| **LEVEL 13** | 0 to 100 | 100 |  |
| **GATE 13** | 0 to 100 | 100 |  |
| **SLICE 14** | 0 to 100 | 72 |  |
| **PITCH 14** | 0 to 100 | 50 |  |
| **LEVEL 14** | 0 to 100 | 100 |  |
| **GATE 14** | 0 to 100 | 100 |  |
| **SLICE 15** | 0 to 100 | 73 |  |
| **PITCH 15** | 0 to 100 | 50 |  |
| **LEVEL 15** | 0 to 100 | 100 |  |
| **GATE 15** | 0 to 100 | 100 |  |
| **SLICE 16** | 0 to 100 | 75 |  |
| **PITCH 16** | 0 to 100 | 50 |  |
| **LEVEL 16** | 0 to 100 | 100 |  |
| **GATE 16** | 0 to 100 | 100 |  |
| **SLICE 17** | 0 to 100 | 77 |  |
| **PITCH 17** | 0 to 100 | 50 |  |
| **LEVEL 17** | 0 to 100 | 100 |  |
| **GATE 17** | 0 to 100 | 100 |  |
| **SLICE 18** | 0 to 100 | 78 |  |
| **PITCH 18** | 0 to 100 | 50 |  |
| **LEVEL 18** | 0 to 100 | 100 |  |
| **GATE 18** | 0 to 100 | 100 |  |
| **SLICE 19** | 0 to 100 | 80 |  |
| **PITCH 19** | 0 to 100 | 50 |  |
| **LEVEL 19** | 0 to 100 | 100 |  |
| **GATE 19** | 0 to 100 | 100 |  |
| **SLICE 20** | 0 to 100 | 81 |  |
| **PITCH 20** | 0 to 100 | 50 |  |
| **LEVEL 20** | 0 to 100 | 100 |  |
| **GATE 20** | 0 to 100 | 100 |  |
| **SLICE 21** | 0 to 100 | 83 |  |
| **PITCH 21** | 0 to 100 | 50 |  |
| **LEVEL 21** | 0 to 100 | 100 |  |
| **GATE 21** | 0 to 100 | 100 |  |
| **SLICE 22** | 0 to 100 | 84 |  |
| **PITCH 22** | 0 to 100 | 50 |  |
| **LEVEL 22** | 0 to 100 | 100 |  |
| **GATE 22** | 0 to 100 | 100 |  |
| **SLICE 23** | 0 to 100 | 86 |  |
| **PITCH 23** | 0 to 100 | 50 |  |
| **LEVEL 23** | 0 to 100 | 100 |  |
| **GATE 23** | 0 to 100 | 100 |  |
| **SLICE 24** | 0 to 100 | 88 |  |
| **PITCH 24** | 0 to 100 | 50 |  |
| **LEVEL 24** | 0 to 100 | 100 |  |
| **GATE 24** | 0 to 100 | 100 |  |
| **SLICE 25** | 0 to 100 | 89 |  |
| **PITCH 25** | 0 to 100 | 50 |  |
| **LEVEL 25** | 0 to 100 | 100 |  |
| **GATE 25** | 0 to 100 | 100 |  |
| **SLICE 26** | 0 to 100 | 91 |  |
| **PITCH 26** | 0 to 100 | 50 |  |
| **LEVEL 26** | 0 to 100 | 100 |  |
| **GATE 26** | 0 to 100 | 100 |  |
| **SLICE 27** | 0 to 100 | 92 |  |
| **PITCH 27** | 0 to 100 | 50 |  |
| **LEVEL 27** | 0 to 100 | 100 |  |
| **GATE 27** | 0 to 100 | 100 |  |
| **SLICE 28** | 0 to 100 | 94 |  |
| **PITCH 28** | 0 to 100 | 50 |  |
| **LEVEL 28** | 0 to 100 | 100 |  |
| **GATE 28** | 0 to 100 | 100 |  |
| **SLICE 29** | 0 to 100 | 95 |  |
| **PITCH 29** | 0 to 100 | 50 |  |
| **LEVEL 29** | 0 to 100 | 100 |  |
| **GATE 29** | 0 to 100 | 100 |  |
| **SLICE 30** | 0 to 100 | 97 |  |
| **PITCH 30** | 0 to 100 | 50 |  |
| **LEVEL 30** | 0 to 100 | 100 |  |
| **GATE 30** | 0 to 100 | 100 |  |
| **SLICE 31** | 0 to 100 | 98 |  |
| **PITCH 31** | 0 to 100 | 50 |  |
| **LEVEL 31** | 0 to 100 | 100 |  |
| **GATE 31** | 0 to 100 | 100 |  |
| **SLICE 32** | 0 to 100 | 100 |  |
| **PITCH 32** | 0 to 100 | 50 |  |
| **LEVEL 32** | 0 to 100 | 100 |  |
| **GATE 32** | 0 to 100 | 100 |  |

```spl alone
track.select track=2
insert.add track=2 type="SAWMILL"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## CAMSHAFT

Seven lanes of steps on one grid: level, filter, crush, pitch, pan, and throws into an echo and a room of its own. Click a lane's name to open it, and drag over its steps to draw them. Chance, Tie and Glide change what the stroke draws: how likely a step is, whether it holds on into the next, or slides to it. Each lane has its own length, so one of 5 steps turns slowly against one of 16. The dice fall the same every time the song plays; another number under Dice throws them again. Take a pattern takes one lane from a preset and leaves the others.

Table: Controls of CAMSHAFT

| Control | Range | Default | Function |
| --- | --- | --- | --- |
| **GRID** | 0 to 100 | 40 | How long a step is. 1/8, 1/8T, 1/16, 1/16T, 1/32 or 1/32T at 0, 20, 40, 60, 80 or 100. |
| **SWING** | 0 to 100 | 100 | How much of the song's swing the steps take. |
| **DICE** | 0 to 100 | 7 | Another number, another throw of the dice. The same number always falls the same. |
| **AGAIN** | 0 to 100 | 50 | After how long the dice fall the same again. 1 bar, 2 bars, 4 bars, 8 bars or Never at 0, 25, 50, 75 or 100. |
| **LEVEL** | 0 to 100 | 100 | Turn the lane on or off. Off at 0, on at 100. |
| **LEVEL STEPS** | 0 to 100 | 47 | After how many steps the lane begins again. |
| **LEVEL AMOUNT** | 0 to 100 | 80 | How far a rest closes the sound. |
| **FILTER** | 0 to 100 | 100 | Turn the lane on or off. Off at 0, on at 100. |
| **FILTER STEPS** | 0 to 100 | 20 | After how many steps the lane begins again. |
| **FILTER AMOUNT** | 0 to 100 | 50 | How far the steps open the filter. |
| **CRUSH** | 0 to 100 | 100 | Turn the lane on or off. Off at 0, on at 100. |
| **CRUSH STEPS** | 0 to 100 | 47 | After how many steps the lane begins again. |
| **CRUSH AMOUNT** | 0 to 100 | 100 | How much of the crush the steps take. |
| **PITCH** | 0 to 100 | 100 | Turn the lane on or off. Off at 0, on at 100. |
| **PITCH STEPS** | 0 to 100 | 47 | After how many steps the lane begins again. |
| **PITCH AMOUNT** | 0 to 100 | 100 | How much of each step the pitch takes. |
| **PAN** | 0 to 100 | 100 | Turn the lane on or off. Off at 0, on at 100. |
| **PAN STEPS** | 0 to 100 | 20 | After how many steps the lane begins again. |
| **PAN AMOUNT** | 0 to 100 | 60 | How far to the sides. |
| **ECHO** | 0 to 100 | 100 | Turn the lane on or off. Off at 0, on at 100. |
| **ECHO STEPS** | 0 to 100 | 47 | After how many steps the lane begins again. |
| **ECHO AMOUNT** | 0 to 100 | 70 | How much is thrown into the echo. |
| **ROOM** | 0 to 100 | 100 | Turn the lane on or off. Off at 0, on at 100. |
| **ROOM STEPS** | 0 to 100 | 47 | After how many steps the lane begins again. |
| **ROOM AMOUNT** | 0 to 100 | 70 | How much is thrown into the room. |
| **LONG** | 0 to 100 | 79 | How much of a step the level stays open. |
| **RISE** | 0 to 100 | 0 | How softly the level opens. |
| **FALL** | 0 to 100 | 40 | How softly the level closes. |
| **KIND** | 0 to 100 | 0 | What the filter lets through. Low 12, Low 24, Band or High at 0, 33, 67 or 100. |
| **CUTOFF** | 0 to 100 | 50 | Where the filter stands on a rest. The steps open it from here. |
| **EDGE** | 0 to 100 | 25 | How sharp the filter sounds at its cutoff. |
| **SLIDE** | 0 to 100 | 30 | How long the filter takes to the next step. |
| **RATE** | 0 to 100 | 40 | How slowly a full step samples the sound. |
| **BITS** | 0 to 100 | 40 | How coarse a full step makes it. |
| **TUNE** | 0 to 100 | 0 | What a step of pitch counts, or a slow bend to it. In key, Semitone or Bend at 0, 50 or 100. |
| **TIME** | 0 to 100 | 38 | The time between the repeats. 1/16, 1/8 T, 1/8, 1/8 dot, 1/4 T, 1/4, 1/4 dot, 1/2 or 1 bar at 0, 13, 25, 38, 50, 63, 75, 88 or 100. |
| **BACK** | 0 to 100 | 45 | How much of each repeat comes back. |
| **TONE** | 0 to 100 | 45 | How bright the repeats stay. |
| **WIDE** | 0 to 100 | 80 | How far the repeats go from side to side. |
| **SIZE** | 0 to 100 | 50 | How large the room is, and how long it rings. |
| **DAMP** | 0 to 100 | 45 | How soon the room loses its top. |
| **OUTPUT** | 0 to 100 | 47 | Volume out. |

```spl alone
track.select track=2
insert.add track=2 type="CAMSHAFT"
```

```result
song.tracks[2].inserts length: was 0, now 1
```

## Related topics

- [The effects rack](../effects-rack.md)
- [The effect block](../effects.md)
- [Mixing](../mixing.md)
