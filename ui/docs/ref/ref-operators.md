# Operators

<!-- reference -->

Lists the operators, the sound sources that a sound is built from, with the models and the controls of each one.

A sound has four operators, A to D. Each one is of one type from this page, and the algorithm of the sound decides which ones are heard. **Cost** counts how much of the shared pool a single note of the operator takes, so a high cost leaves fewer notes at once.

A control with model names after it belongs to those models alone. The basic sources use the common controls of the operator editor, so their entries list no controls here.

## OSC

Plays one repeating wave or a noise. It is the usual source for a sound that a filter shapes. When you choose it, the program puts a TABLE operator with the set BASICS there.

Models: SINE, TRIANGLE, SAW, PULSE, TRI&SAW, PULSE&SAW, WHITE NOISE, METAL, PULSE&TRI, PULSE&TRI&SAW, HALF SINE, ABS SINE, TRI TO SAW, PARABOLIC, EXPO, LOG, STEPS 4, STEPS 8, STEPS 16, ORGAN, FORMANT, BITWISE, ALU, FOLDED SINE, SUPERSAW, ADDITIVE, PINK NOISE, BROWN NOISE, BLUE NOISE, VIOLET NOISE, GREY NOISE, VELVET NOISE, CRACKLE, DIGITAL NOISE, LOOP NOISE, S&H NOISE.

```spl alone
track.select track=2
op.kind operator=1 type="OSC"
```

```result
song.tracks[2].patch.ops[1].type: was "OFF", now "TABLE"
song.tracks[2].patch.ops[1].pos: was 0, now 85
song.tracks[2].patch.ops[1].table: was "SAW", now "BASICS"
song.tracks[2].patch.ops[1].posY: was 0, now 64
and 2 more changes
```

See also: [`op.shape`](cmd-op.md#op-shape), [Oscillator waves](ref-waves.md), [Filters](ref-filters.md), [`sound`](lib-matrix.md#sound).

## FM

Plays a sine that can feed back into itself, which adds harmonics up to a rough saw. It is the operator to use for changing another one, since a pure wave gives a clear result.

```spl alone
track.select track=2
op.kind operator=0 type="FM"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "FM"
```

See also: [`op.kind`](cmd-op.md#op-kind), [Operator algorithms](ref-algorithms.md), [`FM6`](ref-operators.md#fm6), [`sound`](lib-matrix.md#sound).

## TABLE

Plays a wave cube and moves through its frames as the note sounds.

```spl alone
track.select track=2
op.kind operator=1 type="TABLE"
```

```result
song.tracks[2].patch.ops[1].type: was "OFF", now "TABLE"
```

See also: [`op.table`](cmd-op.md#op-table), [Wave cubes](ref-wavetables.md), [Wave cubes](../cubes.md).

## PD

Plays a sine read at an uneven speed, which bends it toward brighter waves. The three RESO models add a peak that sounds like a filter.

Models: SAW, SQUARE, PULSE, DOUBLE SINE, SAW-PULSE, RESO 1, RESO 2, RESO 3.

```spl alone
track.select track=2
op.kind operator=0 type="PD"
```

```result
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].table: was "BASICS", now "PD"
song.tracks[2].patch.ops[0].posY: was 64, now 85
```

See also: [`op.kind`](cmd-op.md#op-kind), [`OSC`](ref-operators.md#osc), [`sound`](lib-matrix.md#sound).

## PLUCK

Plays a string started by a burst of noise, a soft push, a pick or a bow, which then dies away.

Models: NOISE, SOFT, PICK, BOWED.

```spl alone
track.select track=2
op.kind operator=0 type="PLUCK"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "PLUCK"
```

See also: [`op.kind`](cmd-op.md#op-kind), [`GUITAR`](ref-operators.md#guitar), [Models of instruments](../models.md).

## SAMPLE

Plays a recording from the library or one of your own at the pitch of the note.

```spl alone
track.select track=2
op.kind operator=0 type="SAMPLE"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "SAMPLE"
```

See also: [`op.sample`](cmd-op.md#op-sample), [`op.slice`](cmd-op.md#op-slice), [Samples](../samples.md).

## VOICE

Sings the words of the track with one to four singers.

```spl alone
track.select track=2
op.kind operator=0 type="VOICE"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "VOICE"
song.tracks[2].patch.ops[0].cons: was 100, now 50
song.tracks[2].patch.ops[0].breath: was 0, now 50
song.tracks[2].patch.ops[0].voiceType: was 1, now 2
and 3 more changes
```

See also: [`voice.say`](cmd-voice.md#voice-say), [`voice.type`](cmd-voice.md#voice-type), [Singing voices](ref-voices.md), [`voices`](lib-course.md#voices).

## DRUM

Plays one of twelve synthesized drums.

Models: BOOM KICK, CLUB KICK, BOOM SNARE, CLUB SNARE, TOM, CONGA, RIM, CLAP, CLOSED HAT, OPEN HAT, CYMBAL, COWBELL, CLAVES, MARACAS, CLUB TOM, CLUB RIM, CLUB CLAP, CLUB CLOSED, CLUB OPEN, CRASH, RIDE, MAYFLY KICK, MAYFLY SNARE, MAYFLY TOM, MAYFLY CLOSED, MAYFLY OPEN, MAYFLY CYMBAL, SIDEBOARD KICK, SIDEBOARD SNARE, SIDEBOARD RIM, SIDEBOARD HAT, SIDEBOARD CYMBAL, SIDEBOARD MARACAS, SIDEBOARD CLAVES, SIDEBOARD COWBELL, SIDEBOARD BONGO, SIDEBOARD TAMBOURINE, SIDEBOARD GUIRO, SIDEBOARD METAL, JACQUARD KICK, JACQUARD SNARE, JACQUARD TOM, JACQUARD WOOD, JACQUARD SHAKER, JACQUARD CYMBAL, JACQUARD BELL, GLASS KICK, GLASS SNARE, GLASS CLAP, GLASS CLOSED, GLASS OPEN, GLASS TOM, GLASS STICK, GLASS COWBELL, GLASS CONGA, GLASS CABASA, GLASS TAMBOURINE, GLASS CRASH, GLASS RIDE, CASCADE KICK, CASCADE SNARE, CASCADE TOM, CASCADE CLOSED, CASCADE OPEN, CASCADE CYMBAL.

```spl alone
track.select track=2
op.kind operator=0 type="DRUM"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "DRUM"
song.tracks[2].patch.ops[0].env.a: was 2, now 0
song.tracks[2].patch.ops[0].env.s: was 80, now 0
```

See also: [`drum.sound`](cmd-drum.md#drum-sound), [Drum models](ref-drums.md), [Drum kits](../drum-kits.md).

## PHYS

Computes an instrument that is blown, bowed or struck: strings, reeds, bars, skins, organs and more. A held note keeps sounding as long as the player feeds it.

Models: REED, JET, BOWED, BELL, BAR, MALLET, DISC, TUBE, SCANNED, VIOLIN, VIOLA, CELLO, ARCO BASS, ACCORDION, HARMONICA, REED ORGAN, CONGA, BONGO, DAYAN, BAYAN, DJEMBE, FRAME DRUM, SHAKER, TAMBOURINE, MATERIAL, TIMPANI, DARBUKA, CAJON, CLAVES, WOODBLOCK, COWBELL, TRIANGLE, MELODICA, TONEWHEEL, PIPE ORGAN, VIOLINS, VIOLAS, CELLOS, BASSES, PIZZ VIOLINS, PIZZ VIOLAS, PIZZ CELLOS, PIZZ BASSES, AGOGO, TAIKO, TOM, VIOL, SARANGI, JINGHU, ERHU, SHO, KHAEN.

Table: Controls of PHYS

| Control | Range | Function |
| --- | --- | --- |
| **DRAWBARS** (TONEWHEEL) | 0 to 127 | Moves through settings of the drawbars, from a soft ballad to all of them out. |
| **PERC** (TONEWHEEL) | 0 to 127 | Sets the level of the percussion at the start of a note. |
| **ROTARY** (TONEWHEEL) | 0 to 127 | Sets the speed of the turning speaker: still, slow or fast. |
| **CLICK** (TONEWHEEL) | 0 to 127 | Sets how much click the key contacts make. |
| **DRIVE** (TONEWHEEL) | 0 to 127 | Sets how hard the valve amplifier distorts. |
| **HARMONIC** (TONEWHEEL) | 0 to 127 | Picks the harmonic of the percussion, the third or the second, and a short or a long fade. |
| **SCANNER** (TONEWHEEL) | 0 to 127 | Sets the vibrato of the organ, then its chorus at higher values. |
| **STOPS** (PIPE ORGAN) | 0 to 127 | Adds stops, from one soft flute to the full organ. |
| **WIND** (PIPE ORGAN) | 0 to 127 | Sets the air pressure in the chest under the pipes. |
| **SHAKE** (PIPE ORGAN) | 0 to 127 | Sets the depth of the tremulant, which shakes the wind. |
| **VOICING** (PIPE ORGAN) | 0 to 127 | Sets the cut of the pipe mouths, from dull to bright. |
| **CHIP** (PIPE ORGAN) | 0 to 127 | Sets the burst of air as each pipe starts to speak. |
| **AIR** (PIPE ORGAN) | 0 to 127 | Sets how much wind is heard in the held tone. |
| **TEMPER** (PIPE ORGAN) | 0 to 127 | Puts each pipe a little out of tune with the rest. |
| **PRESSURE** (6 models) | 0 to 127 | Sets the air pressure on the reeds. More air is louder and brighter. |
| **GAP** (6 models) | 0 to 127 | Sets the space between each reed and its frame, which changes how the pitch bends with pressure. |
| **BANK** (ACCORDION, HARMONICA, REED ORGAN, MELODICA) | 0 to 127 | Sets the direction of the air, which moves between the two banks of reeds. |
| **PIPE** (SHO, KHAEN) | 0 to 127 | Sets how near each bamboo pipe is tuned to its reed. At 0 the tone is thin, and at the top it is round and loud. |
| **STRIKE** (18 models) | 0 to 127 | Sets how hard the hand hits and how firm it is. |
| **PLACE** (10 models) | 0 to 127 | Sets where the hand lands, from the rim to the center. |
| **PRESS** (16 models) | 0 to 127 | Sets how hard the other hand presses the skin. |
| **ROLL** (16 models) | 0 to 127 | Repeats the stroke while the note is held. |
| **SHAKE** (SHAKER, TAMBOURINE) | 0 to 127 | Keeps the instrument shaking while the note is held. |
| **SPEED** (8 models) | 0 to 127 | Sets the direction and the speed of the bow. The middle stops it. |
| **BODY** (16 models) | 0 to 127 | Sets how much of the wooden body is heard: none at 0, the instrument itself in the middle, and more than it has above that. |
| **OPEN** (16 models) | 0 to 127 | Sets how much the open strings ring with what is played. |
| **PLAYERS** (8 models) | 0 to 127 | Sets how many play the note, from one to eight. A plucked section has four at most. |
| **APART** (8 models) | 0 to 127 | Sets how far the players are from one another in time and in tuning. At 0 they play as one. |
| **SCORE** (8 models) | 0 to 127 | From 50 up the section plays every key. Under 50 it plays only its own part of the keyboard, for a patch that holds all four sections. |
| **BOW** (VIOLINS, VIOLAS, CELLOS, BASSES) | 0 to 127 | Sets how hard the bow presses on the string. |
| **PLACE** (VIOLINS, VIOLAS, CELLOS, BASSES) | 0 to 127 | Sets where the bows sit. Near the bridge the sound is bright, and further up the string it is soft. |
| **VIBRATO** (VIOLINS, VIOLAS, CELLOS, BASSES) | 0 to 127 | Sets how far the players rock their fingers. Each has a speed of their own. |
| **TREMOLO** (VIOLINS, VIOLAS, CELLOS, BASSES) | 0 to 127 | Up to 50 the players draw one long bow. Above 50 the bows turn many times a second, each player alone. |
| **FINGER** (PIZZ VIOLINS, PIZZ VIOLAS, PIZZ CELLOS, PIZZ BASSES) | 0 to 127 | Sets which part of the finger plucks, from its soft side to its tip. The tip is brighter. |
| **PLACE** (PIZZ VIOLINS, PIZZ VIOLAS, PIZZ CELLOS, PIZZ BASSES) | 0 to 127 | Sets where the string is plucked, from its end to its middle. |
| **DAMP** (PIZZ VIOLINS, PIZZ VIOLAS, PIZZ CELLOS, PIZZ BASSES) | 0 to 127 | Sets how fast the sound dies away. |
| **BREATH** (REED, JET) | 0 to 127 | Sets how hard the player blows. |
| **BOW** (9 models) | 0 to 127 | Sets how hard the bow presses on the string. |
| **HARD** (6 models) | 0 to 127 | Sets the hardness of the mallet, from soft felt to hard wood. A harder one is brighter. |
| **REED** (REED, JET) | 0 to 127 | Sets the stiffness of the reed. For JET it sets the distance of the lip. |
| **PLACE** (9 models) | 0 to 127 | Sets the place of the bow, from the bridge up the string. |
| **PLACE** (6 models) | 0 to 127 | Sets where the object is struck, from the edge to the middle. |
| **SPEED** (SCANNED) | 0 to 127 | Sets how fast the string moves while it is read as a wave. |
| **DAMP** (28 models) | 0 to 127 | Sets how fast the sound dies away. |
| **NOISE** (REED, JET) | 0 to 127 | Sets how much breath is in the tone. |

```spl alone
track.select track=2
op.kind operator=0 type="PHYS"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "PHYS"
song.tracks[2].patch.ops[0].pos: was 85, now 64
song.tracks[2].patch.ops[0].posY: was 64, now 40
```

See also: [`lane.add`](cmd-automation.md#lane-add), [Articulations](ref-articulations.md), [`WIND`](ref-operators.md#wind), [Models of instruments](../models.md).

## ADD

Builds a tone from partials, each with its own level and its own fade. RESYNTH takes the partials from a recording.

Models: DRAWN, RESYNTH.

Table: Controls of ADD

| Control | Range | Function |
| --- | --- | --- |
| **PARTIALS** | 0 to 127 | Sets the level of each of the sixteen partials. |
| **TILT** | 0 to 127 | Sets how the partials fade over time. On the left the high ones arrive late, and on the right they die first. |
| **STRETCH** | 0 to 127 | Moves the partials apart, as those of a stiff string or a bell are. |
| **MORPH** (RESYNTH) | 0 to 127 | Moves from the partials you drew to the ones found in the sample. |
| **SAMPLE** (RESYNTH) | 0 to 127 | Picks the recording that is analyzed. |
| **SPEED** (RESYNTH) | 0 to 127 | Sets how fast the sound moves through the recording. At 0 it holds one moment. |

```spl alone
track.select track=2
op.kind operator=0 type="ADD"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "ADD"
song.tracks[2].patch.ops[0].pos: was 85, now 64
```

See also: [`op.partial`](cmd-op.md#op-partial), [`op.resynth`](cmd-op.md#op-resynth), [`SPECTRA`](ref-operators.md#spectra), [`sound`](lib-matrix.md#sound).

## SPECTRA

Splits a recording into frequency bands or short grains, so that its time and its pitch move apart. It can stretch, hold, blur or scatter the sound.

Models: STRETCH, FREEZE, SMEAR, GRAINS, HOLD, CROSS, PARTICLES, WAVE PARTICLES.

Table: Controls of SPECTRA

| Control | Range | Function |
| --- | --- | --- |
| **SAMPLE** (7 models) | 0 to 127 | Picks the recording it reads. |
| **SET** (CROSS, WAVE PARTICLES) | 0 to 127 | Picks the wave cube that the grains are cut from, or the tone that CROSS shapes. |
| **PLACE** (6 models) | 0 to 127 | Sets the place in the recording. Move it to scrub through the sound. |
| **HOLD AT** (HOLD) | 0 to 127 | Sets how far the recording plays before it holds. |
| **SHAPE** (WAVE PARTICLES) | 0 to 127 | Picks the wave of the set that the grains are cut from. |
| **SPEED** (STRETCH, SMEAR, CROSS) | 0 to 127 | Sets how fast time moves through the recording, without a change of pitch. At 0 it stands still, and the middle is the recorded speed. |
| **DRIFT** (HOLD) | 0 to 127 | Sets how far the held moment wanders through the recording. |
| **BLUR** (5 models) | 0 to 127 | Slows the change of each band, which smears the sound in time. |
| **SIZE** (GRAINS) | 0 to 127 | Sets the length of each grain, from 5 to 400 ms. |
| **DENSITY** (GRAINS) | 0 to 127 | Sets how many grains start each second, from 2 to 200. |
| **SPRAY** (GRAINS) | 0 to 127 | Scatters the place and the start of each grain. |
| **SPRD** (GRAINS) | 0 to 127 | Scatters the pitch of each grain by up to this many cents. |
| **SIZE** (PARTICLES, WAVE PARTICLES) | 0 to 127 | Sets the length of each grain, from 1 to 400 ms. |
| **RATE** (PARTICLES, WAVE PARTICLES) | 0 to 127 | Sets how often grains come, from one a second up to the pitch of the key. |
| **SCATTER** (PARTICLES, WAVE PARTICLES) | 0 to 127 | Sets when the grains come, from evenly at 0 to at random at 100. |
| **SPRD** (PARTICLES, WAVE PARTICLES) | 0 to 127 | Scatters the pitch of each grain by up to an octave. |
| **WINDOW** (GRAINS, PARTICLES, WAVE PARTICLES) | 0 to 127 | Sets the outline of each grain: square, smooth or struck. |
| **WIDTH** (PARTICLES, WAVE PARTICLES) | 0 to 127 | Gives each grain its own place from left to right. |
| **VARY** (PARTICLES, WAVE PARTICLES) | 0 to 127 | Gives each grain its own place in the source, length, outline and level. |
| **WAVE** (CROSS) | 0 to 127 | Picks the wave of the set that is the tone. |
| **DETAIL** (CROSS) | 0 to 127 | Sets how closely the tone follows the shape of the recording. |
| **AMOUNT** (CROSS) | 0 to 127 | Moves from the plain tone to the tone with the shape of the recording on it. |

```spl alone
track.select track=2
op.kind operator=0 type="SPECTRA"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "SPECTRA"
```

See also: [`op.sample`](cmd-op.md#op-sample), [`op.table`](cmd-op.md#op-table), [`ADD`](ref-operators.md#add), [Samples](../samples.md).

## VECTOR

Mixes four waves of a set by a point you move, or plays the waves of the set one after another.

Models: JOYSTICK, SEQUENCE, SHUFFLE.

Table: Controls of VECTOR

| Control | Range | Function |
| --- | --- | --- |
| **SET** | 0 to 127 | Picks the wave cube whose frames are the sources. |
| **X** (JOYSTICK) | 0 to 127 | Moves the point left and right between the waves. |
| **Y** (JOYSTICK) | 0 to 127 | Moves the point down and up between the waves. |
| **SPRD** (JOYSTICK) | 0 to 127 | Puts the four waves out of tune with each other. |
| **STEP** (SEQUENCE, SHUFFLE) | 0 to 127 | Sets how long each wave lasts, in time with the song. |
| **BLEND** (SEQUENCE, SHUFFLE) | 0 to 127 | Sets how the steps change, from a hard cut to a smooth blend. |

```spl alone
track.select track=2
op.kind operator=0 type="VECTOR"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "VECTOR"
song.tracks[2].patch.ops[0].pos: was 85, now 64
```

See also: [`op.table`](cmd-op.md#op-table), [Wave cubes](ref-wavetables.md), [`TABLE`](ref-operators.md#table), [Wave cubes](../cubes.md).

## SPLICE

Plays the start of a recording and then continues with a synthesized wave. The held note lasts as long as the key is down.

Models: SAW, SQUARE, PULSE, TRIANGLE, SINE.

Table: Controls of SPLICE

| Control | Range | Function |
| --- | --- | --- |
| **ATTACK** | 0 to 127 | Picks the recording for the attack. |
| **JOIN** | 0 to 127 | Sets how long the recording plays before the wave takes over. |
| **TONE** | 0 to 127 | Sets the brightness of the held wave. |
| **MIX** | 0 to 127 | Sets the level of the attack against the held wave. |
| **PW** (PULSE) | 0 to 127 | Sets the width of the pulse. |
| **START** | 0 to 127 | Sets the place in the recording where the attack starts. |

```spl alone
track.select track=2
op.kind operator=0 type="SPLICE"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "SPLICE"
song.tracks[2].patch.ops[0].pos: was 85, now 40
song.tracks[2].patch.ops[0].posY: was 64, now 90
```

See also: [`op.sample`](cmd-op.md#op-sample), [`SAMPLE`](ref-operators.md#sample), [`OSC`](ref-operators.md#osc), [Samples](../samples.md).

## SHAPER

Sends a sine through a curve, which adds harmonics as it gets louder. COMPLEX folds a wave that a second oscillator bends.

Models: HARMONIC, CURVE, COMPLEX.

Table: Controls of SHAPER

| Control | Range | Function |
| --- | --- | --- |
| **CURVE** (HARMONIC, CURVE) | 0 to 127 | Sets the level of each harmonic in HARMONIC, or the curve itself in CURVE. |
| **DRIVE** (HARMONIC, CURVE) | 0 to 127 | Sets how far the sine is pushed into the curve. |
| **FOLD** (COMPLEX) | 0 to 127 | Sets how far the wave is folded back on itself. |
| **ENV** | 0 to 127 | Lets the envelope push the wave further, so loud parts are brighter. |
| **BIAS** (HARMONIC, CURVE) | 0 to 127 | Moves the sine off center, which adds even harmonics. |
| **SYMMETRY** (COMPLEX) | 0 to 127 | Moves the folds off center, which adds even harmonics. |
| **FM** (COMPLEX) | 0 to 127 | Sets how strongly the second oscillator bends the wave. |
| **RATIO** (COMPLEX) | 0 to 127 | Sets the pitch of the second oscillator, from a quarter to eight times the note. |
| **TIMBRE** (COMPLEX) | 0 to 127 | Sets the wave before the folder, from sine through triangle to square. |

```spl alone
track.select track=2
op.kind operator=0 type="SHAPER"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "SHAPER"
song.tracks[2].patch.ops[0].pos: was 85, now 100
```

See also: [`op.partial`](cmd-op.md#op-partial), [`FM`](ref-operators.md#fm), [`OSC`](ref-operators.md#osc), [`sound`](lib-matrix.md#sound).

## FORMANT

Plays a buzz with the resonances of a mouth, for tones like vowels. LPC SAMPLE follows the speech of a recording. CHOIR is up to eight singers, each with their own pitch, throat and timing.

Models: FOF, VOSIM, LPC, LPC SAMPLE, CHOIR.

Table: Controls of FORMANT

| Control | Range | Function |
| --- | --- | --- |
| **VOWEL** (FOF, LPC, CHOIR) | 0 to 127 | Moves through the vowels "A E I O U". |
| **FORMANT** (VOSIM) | 0 to 127 | Sets the pitch of the resonance. |
| **PLACE** (LPC SAMPLE) | 0 to 127 | Sets the place in the recording. Move it to scrub through the speech. |
| **SIZE** (FOF, LPC, CHOIR) | 0 to 127 | Sets the size of the throat, from big to small. |
| **PULSES** (VOSIM) | 0 to 127 | Sets how many pulses are in each cycle, from 1 to 8. |
| **SPEED** (LPC SAMPLE) | 0 to 127 | Sets how fast the speech moves. At 0 it holds one moment. |
| **EDGE** (FOF, VOSIM) | 0 to 127 | Sets the edge of the tone, from soft to buzzing. |
| **BREATH** (LPC, LPC SAMPLE) | 0 to 127 | Moves from a buzz to a whisper. |
| **SPREAD** (CHOIR) | 0 to 127 | Sets how far apart the singers are, in pitch and in time. |
| **SINGERS** (CHOIR) | 0 to 127 | Sets how many people sing, from 1 to 8. |
| **VIBRATO** (CHOIR) | 0 to 127 | Sets how deep the vibrato of each singer is. |
| **SOFT** (CHOIR) | 0 to 127 | Sets the voice, from bright to gentle. |
| **BREATH** (CHOIR) | 0 to 127 | Moves from a buzz to a whisper. |
| **SAMPLE** (LPC SAMPLE) | 0 to 127 | Picks the speech it follows. |

```spl alone
track.select track=2
op.kind operator=0 type="FORMANT"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "FORMANT"
song.tracks[2].patch.ops[0].posZ: was 0, now 64
```

See also: [`op.sample`](cmd-op.md#op-sample), [`VOICE`](ref-operators.md#voice), [Filters](ref-filters.md), [`voices`](lib-course.md#voices).

## CHAOS

Plays equations that never quite repeat. A low **CHAOS** gives a steady tone, and a high one turns it into noise.

Models: BUTTERFLY, SPIRAL, LOGISTIC, BOOMERANG.

Table: Controls of CHAOS

| Control | Range | Function |
| --- | --- | --- |
| **CHAOS** | 0 to 127 | Moves from a steady cycle to an unstable one. |
| **SMOOTH** (LOGISTIC, BOOMERANG) | 0 to 127 | Glides between the steps, which darkens the tone. |

```spl alone
track.select track=2
op.kind operator=0 type="CHAOS"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "CHAOS"
song.tracks[2].patch.ops[0].pos: was 85, now 30
```

See also: [`op.kind`](cmd-op.md#op-kind), [`OSC`](ref-operators.md#osc), [Filters](ref-filters.md), [`sound`](lib-matrix.md#sound).

## FM6

Plays a complete voice of six sines that change each other, with 32 ways to connect them. It reads the voice banks of six-operator FM synthesizers.

Models: CLEAN, VINTAGE.

Table: Controls of FM6

| Control | Range | Function |
| --- | --- | --- |
| **VOICE** | 0 to 127 | Opens the six sines: how they connect, their envelopes, pitches and levels. |
| **BRIGHT** | 0 to 127 | Raises or lowers the modulators, which makes the voice brighter or darker. |
| **TIME** | 0 to 127 | Makes every envelope of the voice slower or faster. |

```spl alone
track.select track=2
op.kind operator=0 type="FM6"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "FM6"
song.tracks[2].patch.ops[0].pos: was 85, now 64
song.tracks[2].patch.ops[0].fm: added a list of 155
```

See also: [`fm.import`](cmd-op.md#fm-import), [`FM4`](ref-operators.md#fm4), [`sound`](lib-matrix.md#sound).

## FM4

Plays a complete voice of four operators with eight waves to choose from. It reads the voice banks of four-operator FM synthesizers.

Models: CLEAN, VINTAGE.

Table: Controls of FM4

| Control | Range | Function |
| --- | --- | --- |
| **VOICE** | 0 to 127 | Opens the four operators: their waves, envelopes, pitches and levels. |
| **BRIGHT** | 0 to 127 | Raises or lowers the modulators, which makes the voice brighter or darker. |
| **TIME** | 0 to 127 | Makes every envelope of the voice slower or faster. |

```spl alone
track.select track=2
op.kind operator=0 type="FM4"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "FM4"
song.tracks[2].patch.ops[0].pos: was 85, now 64
song.tracks[2].patch.ops[0].fm: added a list of 116
```

See also: [`fm.import`](cmd-op.md#fm-import), [`FM6`](ref-operators.md#fm6), [`sound`](lib-matrix.md#sound).

## PIANO

Computes a grand piano from its hammers, strings and soundboard, with no recordings.

Models: GRAND 3.

Table: Controls of PIANO

| Control | Range | Function |
| --- | --- | --- |
| **HAMMER** | 0 to 127 | Sets the hardness of the felt. A harder hammer is brighter. |
| **STRIKE** | 0 to 127 | Sets where the hammer meets the string, from near the end to further in. |
| **STIFF** | 0 to 127 | Sets the stiffness of the strings, which pulls their partials sharp. |
| **DETUNE** | 0 to 127 | Sets how far apart the strings of one key are tuned. A value of 12 is as the measured piano. |
| **DECAY** | 0 to 127 | Sets how long the strings ring. |
| **BODY** | 0 to 127 | Sets how much the soundboard rings and the case knocks. |
| **LID** | 0 to 127 | Sets the lid, from open at 0 to shut at 100. A shut lid is darker. |

```spl alone
track.select track=2
op.kind operator=0 type="PIANO"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "PIANO"
song.tracks[2].patch.ops[0].pos: was 85, now 58
song.tracks[2].patch.ops[0].posY: was 64, now 66
song.tracks[2].patch.ops[0].posZ: was 0, now 60
and 2 more changes
```

See also: [`lane.add`](cmd-automation.md#lane-add), [Articulations](ref-articulations.md), [`STRUCK`](ref-operators.md#struck), [Models of instruments](../models.md).

## WIND

Computes a saxophone, a woodwind, a flute, a bagpipe, a blown bottle or a whistler from the reed or air jet, the tube and the player. DRONES stand on the key of the song.

Models: SOPRANO, ALTO, TENOR, BARITONE, OBOE, ENGLISH HORN, BASSOON, CONTRABASSOON, CLARINET, BASS CLARINET, FLUTE, PICCOLO, RECORDER, PAN PIPES, SHAKUHACHI, OCARINA, BAGPIPE, SHEHNAI, DRONES, BOTTLE, WHISTLE, NEY, KAVAL, QUENA, TIN WHISTLE, UILLEANN.

Table: Controls of WIND

| Control | Range | Function |
| --- | --- | --- |
| **BREATH** | 0 to 127 | Sets how hard the player blows. Too little gives air with no note. |
| **LIP** (13 models) | 0 to 127 | Sets how tight the lips are on the reed, from loose and dark to tight and thin. |
| **LIP** (12 models) | 0 to 127 | Sets where the air meets the edge, from hollow to full. |
| **REED** (14 models) | 0 to 127 | Sets the hardness of the reed. |
| **JET** (12 models) | 0 to 127 | Sets how far the air travels to the edge, from near and bright to far and dark. |
| **TONGUE** (25 models) | 0 to 127 | Sets how each note starts, from breath alone to a hard tongue. |
| **NOISE** | 0 to 127 | Sets how much air is in the tone. |
| **GROWL** (13 models) | 0 to 127 | Adds the hum of the player to the tone. |
| **FLUTTER** (12 models) | 0 to 127 | Adds a roll of the tongue. |
| **THROAT** (13 models) | 0 to 127 | Tunes the throat of the player to the note, which helps the highest notes speak. |
| **PULSE** (12 models) | 0 to 127 | Sets the depth of a vibrato made by the breath. |

```spl alone
track.select track=2
op.kind operator=0 type="WIND"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "WIND"
song.tracks[2].patch.ops[0].wave: was 0, now 2
song.tracks[2].patch.ops[0].pos: was 85, now 80
song.tracks[2].patch.ops[0].cons: was 100, now 60
and 5 more changes
```

See also: [`lane.add`](cmd-automation.md#lane-add), [Articulations](ref-articulations.md), [`BRASS`](ref-operators.md#brass), [Models of instruments](../models.md).

## BRASS

Computes a brass instrument from the lips of the player, the mouthpiece, the tube and the bell.

Models: TRUMPET, FLUGEL, TROMBONE, HORN, TUBA, CORNETT.

Table: Controls of BRASS

| Control | Range | Function |
| --- | --- | --- |
| **BREATH** | 0 to 127 | Sets how hard the player blows. Too little gives a buzz of the lips with no note. |
| **LIP** | 0 to 127 | Sets the tension of the lips. The middle plays the note, and the ends jump to the next tone of the tube. |
| **VALVE** (5 models) | 0 to 127 | Presses the valves part way, for a choked, nasal tone. |
| **SLIDE** (TROMBONE) | 0 to 127 | Sets how the slide moves between notes, from quick to a long smear. |
| **BRASS** | 0 to 127 | Sets how much the tone blares when it is loud. At 0 it never does. |
| **MUTE** (TRUMPET, FLUGEL, TROMBONE, TUBA) | 0 to 127 | Moves from no mute through straight, cup and harmon mutes to a plunger, which opens as each note speaks. |
| **HAND** (HORN) | 0 to 127 | Moves the hand in the bell from out to in and then to fully stopped. |
| **TONGUE** | 0 to 127 | Sets how each note starts, from breath alone to a hard tongue. |
| **FLUTTER** | 0 to 127 | Adds a roll of the tongue. |
| **PLAYERS** | 0 to 127 | Sets how many players share the line, from one to four. Each comes in and drifts a little apart. |

```spl alone
track.select track=2
op.kind operator=0 type="BRASS"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "BRASS"
song.tracks[2].patch.ops[0].pos: was 85, now 90
song.tracks[2].patch.ops[0].cons: was 100, now 70
song.tracks[2].patch.ops[0].damp: was 40, now 50
and 1 more changes
```

See also: [`lane.add`](cmd-automation.md#lane-add), [Articulations](ref-articulations.md), [`WIND`](ref-operators.md#wind), [Models of instruments](../models.md).

## BUILT

Computes instruments joined from parts of others, such as a hammer that strikes a string which sings through a mouth. You can also describe one of your own.

Models: STRUCK, PLUCKED, CLAVI, BOWED BAR, REED PIPE, FLUTEPIANO, HAMMER VOX, TROMBORGAN, SAXOFLUTE, KETTLE, PICKUP, SLAP TUBE, BOWED PLATE, WIND HARP, PREPARED.

Table: Controls of BUILT

| Control | Range | Function |
| --- | --- | --- |
| **HAMMER** (STRUCK) | 0 to 127 | Sets the hardness of the felt. A harder hammer is brighter. |
| **QUILL** (PLUCKED) | 0 to 127 | Sets the hardness of the quill that plucks, from leather to hard. |
| **TANGENT** (CLAVI) | 0 to 127 | Sets the hardness of the metal blade that hits the string. |
| **BOW** (BOWED BAR, BOWED PLATE) | 0 to 127 | Sets how hard the bow presses. |
| **BITE** (REED PIPE) | 0 to 127 | Sets the lip on the reed, from open and loud to pinched and thin. |
| **AIR** (FLUTEPIANO) | 0 to 127 | Sets how far the air travels before it meets the edge. |
| **VOWEL** (HAMMER VOX) | 0 to 127 | Moves through the vowels "A I U E O" that the string sings. |
| **LIP** (TROMBORGAN) | 0 to 127 | Sets the tension of the lips, from loose and dark to tight and bright. |
| **REED** (SAXOFLUTE) | 0 to 127 | Sets the stiffness of the reed. |
| **MALLET** (KETTLE) | 0 to 127 | Sets the hardness of the mallet, from felt to wood. |
| **HAMMER** (PICKUP) | 0 to 127 | Sets the hardness of the hammer. |
| **SLAP** (SLAP TUBE) | 0 to 127 | Sets how fast the paddle comes down on the pipe. |
| **WIND** (WIND HARP) | 0 to 127 | Sets the strength of the wind. |
| **HAMMER** (PREPARED) | 0 to 127 | Sets how fast the hammer flies at the string. |
| **STRIKE** (STRUCK) | 0 to 127 | Sets where the hammer meets the strings, from near the end to further in. |
| **PLACE** (PLUCKED) | 0 to 127 | Sets where the string is plucked, from near the bridge toward the middle. |
| **PRESS** (CLAVI) | 0 to 127 | Sets how far the key pushes the blade into the string. |
| **SPEED** (BOWED BAR, BOWED PLATE) | 0 to 127 | Sets how fast the bow moves. |
| **REED** (REED PIPE) | 0 to 127 | Sets the stiffness of the reed. |
| **RING** (FLUTEPIANO) | 0 to 127 | Sets how long the strings ring after the breath stops. |
| **HAMMER** (HAMMER VOX) | 0 to 127 | Sets the hardness of the hammer. |
| **BUZZ** (TROMBORGAN) | 0 to 127 | Sets how hard the lips close, from smooth to brassy. |
| **JET** (SAXOFLUTE) | 0 to 127 | Sets how strongly the air jet drives the tube beside the reed. |
| **STRIKE** (KETTLE) | 0 to 127 | Sets where the mallet meets the skin, from the middle to near the rim. |
| **PLACE** (PICKUP) | 0 to 127 | Sets where the string is struck, from near the bridge toward the middle. |
| **FOAM** (SLAP TUBE) | 0 to 127 | Sets the hardness of the paddle, which changes how long it stays on the pipe. |
| **SPREAD** (WIND HARP) | 0 to 127 | Sets how many partials of the string the wind stirs. |
| **SCREW** (PREPARED) | 0 to 127 | Sets the weight of the screw on the string. A heavy one sounds more like a bell. |
| **DETUNE** (STRUCK) | 0 to 127 | Sets how far apart the three strings of a key are tuned. |
| **DECAY** (PLUCKED, HAMMER VOX) | 0 to 127 | Sets how long the string rings. |
| **DAMP** (CLAVI) | 0 to 127 | Sets how fast the yarn on the strings stops a note. |
| **PLACE** (BOWED BAR) | 0 to 127 | Sets where the bow meets the bar, from the end to further in. |
| **MOUTH** (REED PIPE) | 0 to 127 | Sets the size of the mouth of the player. |
| **EDGE** (FLUTEPIANO) | 0 to 127 | Sets where the air meets the edge, from breathy to hollow. |
| **BITE** (SAXOFLUTE) | 0 to 127 | Sets the lip on the reed, from open and loud to pinched and thin. |
| **KETTLE** (KETTLE) | 0 to 127 | Sets how much air the kettle holds. |
| **STIFF** (PICKUP) | 0 to 127 | Sets the stiffness of the string, which pulls its partials sharp. |
| **WIDTH** (SLAP TUBE) | 0 to 127 | Sets the width of the pipe. A wide one is mellower. |
| **GRAIN** (BOWED PLATE) | 0 to 127 | Sets how rough the hair of the bow is. |
| **GUST** (WIND HARP) | 0 to 127 | Sets how far the wind rises and falls. |
| **NUT** (PREPARED) | 0 to 127 | Sets how loose the nut on the string is, from tight to barely touching. |
| **DECAY** (STRUCK, PREPARED) | 0 to 127 | Sets how long the strings ring. |
| **BRIGHT** (PLUCKED, CLAVI) | 0 to 127 | Sets how much treble the bridge lets through. |
| **RING** (BOWED BAR) | 0 to 127 | Sets how long the bar rings after the bow lifts. |
| **BORE** (REED PIPE) | 0 to 127 | Sets the width of the tube, from narrow and reedy to wide and dark. |
| **GLIDE** (HAMMER VOX) | 0 to 127 | Sets how fast the mouth moves between vowels. |
| **EDGE** (SAXOFLUTE) | 0 to 127 | Sets how far the air travels before it meets the edge. |
| **DECAY** (KETTLE) | 0 to 127 | Sets how long the skin rings. |
| **DECAY** (PICKUP) | 0 to 127 | Sets how long the string rings. |
| **WALLS** (SLAP TUBE) | 0 to 127 | Sets the material of the pipe, from cardboard to glass. |
| **RING** (BOWED PLATE) | 0 to 127 | Sets how long the plate rings after the bow lifts. |
| **HISS** (WIND HARP) | 0 to 127 | Sets how much of the wind itself is heard. |
| **BRIDGE** (STRUCK) | 0 to 127 | Sets how much the bridge moves, which passes the ring from string to string. |
| **ROOM** (SLAP TUBE, BOWED PLATE, WIND HARP, PREPARED) | 0 to 127 | Sets how much of the room is heard. |

```spl alone
track.select track=2
op.kind operator=0 type="BUILT"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "BUILT"
song.tracks[2].patch.ops[0].pos: was 85, now 64
song.tracks[2].patch.ops[0].cons: was 100, now 50
song.tracks[2].patch.ops[0].breath: was 0, now 50
and 2 more changes
```

See also: [`sound.edit`](cmd-sound.md#sound-edit), [`PHYS`](ref-operators.md#phys), [`STRUCK`](ref-operators.md#struck), [Models of instruments](../models.md).

## GUITAR

Computes guitars, basses, a harp and other plucked strings, each with its own body or pickup.

Models: NYLON, STEEL, ELECTRIC, BASS, PICKED BASS, UPRIGHT, HARP, UKULELE, BANJO, SITAR, MANDOLIN, OUD, KOTO, DULCIMER, MUTED, HARMONICS, FRETLESS, SLAP, POP, SHAMISEN, PIPA, BIWA, GUQIN, GUZHENG, QANUN, BOUZOUKI, TRES, CAVAQUINHO, CHARANGO, SAZ, THEORBO, CELLO, DOBRO, PEDAL STEEL, TUMBI.

Table: Controls of GUITAR

| Control | Range | Function |
| --- | --- | --- |
| **PICK** | 0 to 127 | Sets what plucks the string, from flesh through a nail to a hard pick. |
| **PLUCK** | 0 to 127 | Sets where the string is plucked, from near the bridge to over the neck. |
| **NECK** (28 models) | 0 to 127 | Sets where on the neck the hand plays the notes. |
| **DECAY** | 0 to 127 | Sets how long the strings ring. A low value is muted. |
| **BODY** (27 models) | 0 to 127 | Sets how much the body rings and knocks. |
| **PICKUP** (8 models) | 0 to 127 | Sets the place of the pickup, from thin at the bridge to full at the neck. |
| **SYMPATHY** | 0 to 127 | Sets how much the other open strings ring along. |

```spl alone
track.select track=2
op.kind operator=0 type="GUITAR"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "GUITAR"
song.tracks[2].patch.ops[0].pos: was 85, now 64
song.tracks[2].patch.ops[0].cons: was 100, now 50
song.tracks[2].patch.ops[0].damp: was 40, now 50
```

See also: [`lane.add`](cmd-automation.md#lane-add), [Articulations](ref-articulations.md), [`PLUCK`](ref-operators.md#pluck), [Models of instruments](../models.md).

## STRUCK

Computes electric pianos, a harpsichord, mallet instruments and bells from the way each one vibrates.

Models: TINE, REED, PIANET, CLAVINET, HARPSICHORD, STAGE GRAND, MARIMBA, VIBES, XYLOPHONE, GLOCK, CELESTA, CROTALES, CHIMES, MUSIC BOX, KALIMBA, STEEL PAN, UPRIGHT, GRAND.

Table: Controls of STRUCK

| Control | Range | Function |
| --- | --- | --- |
| **HAMMER** (7 models) | 0 to 127 | Sets the hardness of the hammer. The middle is as measured. |
| **PLECTRUM** (HARPSICHORD) | 0 to 127 | Sets the hardness of the quill that plucks the string. |
| **MALLET** (10 models) | 0 to 127 | Sets the hardness of the mallet, from soft yarn to hard plastic. |
| **PLACE** | 0 to 127 | Sets where the instrument is struck or plucked. |
| **PICKUP** (TINE, REED, PIANET) | 0 to 127 | Sets the place of the pickup, from mellow in line with the tine or reed to barking beside it. |
| **STIFF** (5 models) | 0 to 127 | Sets the stiffness of the strings, which pulls their partials sharp. |
| **TUBE** (MARIMBA, VIBES, XYLOPHONE, CELESTA) | 0 to 127 | Opens the resonator tubes under the bars, from shut to open. |
| **DECAY** | 0 to 127 | Sets how long the instrument rings. A value of 50 is as measured. |
| **NOISE** (16 models) | 0 to 127 | Sets how much of the knock of the blow and of the frame is heard. |
| **MOTOR** (VIBES) | 0 to 127 | Sets the speed of the fans in the tubes, which gives the vibrato of a vibraphone. At 0 they stand still. |
| **TREMOLO** (TINE, REED) | 0 to 127 | Sets the depth of the built-in tremolo. At 0 it is off. |
| **4 FOOT** (HARPSICHORD) | 0 to 127 | Adds a second set of strings an octave higher. |
| **OUT OF TUNE** (UPRIGHT, GRAND) | 0 to 127 | Sets how far the strings of each piano key have slipped apart, from tuned to honky-tonk. |
| **PICKUPS** (CLAVINET) | 0 to 127 | Chooses the pickups of a clavinet: 0 the one under the strings, 25 the one over them, 50 both, 75 one against the other. |
| **ROCKERS** (CLAVINET) | 0 to 127 | Chooses which of the four tone switches of a clavinet are down. At 0 all four are, and nothing is taken away. At 100 none is, and it is silent. |
| **MUTE** (CLAVINET) | 0 to 127 | Slides the mute against the strings of a clavinet, from free to a dry knock. |
| **TIP** (CLAVINET) | 0 to 127 | Sets the age of the rubber tip under each key of a clavinet. New rubber is hard and bright. Old rubber is soft, and sticks to the string as the key goes up. |

```spl alone
track.select track=2
op.kind operator=0 type="STRUCK"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "STRUCK"
song.tracks[2].patch.ops[0].pos: was 85, now 64
song.tracks[2].patch.ops[0].cons: was 100, now 0
song.tracks[2].patch.ops[0].posZ: was 0, now 64
and 1 more changes
```

See also: [`lane.add`](cmd-automation.md#lane-add), [Articulations](ref-articulations.md), [`PIANO`](ref-operators.md#piano), [Models of instruments](../models.md).

## NET

Plays a patch of joined parts, such as a bow, a string and a body, in which each part acts on the others.

Models: BOWED STRING, REED CELLO, CROWD PIANO, GROWING DRUM, DOUBLE VOICE, GONG LION, EIGHT CORNERS, PLAIN, CELLO IN WOOD.

Table: Controls of NET

| Control | Range | Function |
| --- | --- | --- |
| **X** | 0 to 127 | Turns the first knob of the patch, wherever its cables go. |
| **Y** | 0 to 127 | Turns the second knob of the patch. |
| **Z** (8 models) | 0 to 127 | Turns the third knob of the patch. |

```spl alone
track.select track=2
op.kind operator=0 type="NET"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "NET"
song.tracks[2].patch.ops[0].pos: was 85, now 0
song.tracks[2].patch.ops[0].posY: was 64, now 0
```

See also: [`design.net`](cmd-design.md#design-net), [`BUILT`](ref-operators.md#built).

## WILD

Computes people who shout, birds, machines, insects, ice and strange bodies, and things that happen: a sea, a helicopter, a shot, applause, a telephone, a hand on a string, a breath and a cymbal backwards.

Models: SHOUT, CROWD, ANSWER, SYRINX, GEARS, PRESS, STEAM, BRAKE, SWARM, SCRAPE, ICE, WHISTLER, BODY, SEA, HELICOPTER, SHOT, CLAPS, TELEPHONE, FRET, BREATH, SWELL, TUTTI.

Table: Controls of WILD

| Control | Range | Function |
| --- | --- | --- |
| **EFFORT** (SHOUT, CROWD, ANSWER) | 0 to 127 | Sets how hard they shout, from a murmur to a yell. |
| **SIZE** (SHOUT, CROWD, ANSWER) | 0 to 127 | Sets the size of the throat, from a giant to a child. |
| **ROUGH** (SHOUT, CROWD, ANSWER) | 0 to 127 | Sets how rough the voice is. High up, it breaks into the octave below and then into noise. |
| **WORD** (SHOUT, ANSWER) | 0 to 127 | Sets the word: AH, YEAH, HEY, GO, HO, WOO, OI, YO, HUH, NO, WHOA or UP. |
| **WORD** (CROWD) | 0 to 127 | Sets the word of the crowd. At 0, each person shouts what they like. |
| **PEOPLE** (SHOUT) | 0 to 127 | Sets how many people shout, from one to twelve. |
| **PEOPLE** (CROWD) | 0 to 127 | Sets how large the crowd is, from three people to thousands. |
| **EARS** (ANSWER) | 0 to 127 | Sets how little of a note the people need to hear before they take it up. |
| **APART** (SHOUT, ANSWER) | 0 to 127 | Sets how far apart the people are in pitch, time and place. |
| **TOGETHER** (CROWD) | 0 to 127 | Sets how much the crowd shouts on the beat. |
| **FAR** (SHOUT, CROWD) | 0 to 127 | Sets how far away they are. |
| **HOLD** (ANSWER) | 0 to 127 | Sets how long the people hold a note after it stops. |
| **AGE** (SHOUT, CROWD, ANSWER) | 0 to 127 | Sets how old the voices are, from clear to shaking. |
| **TAPE** (SHOUT) | 0 to 127 | Moves the throat and the speed with the key, as a recording played faster does. |
| **PRESSURE** (SYRINX) | 0 to 127 | Sets how hard the bird blows. |
| **SHAPE** (SYRINX) | 0 to 127 | Sets the line of a syllable: a dip, a rise, an arch or a fall. |
| **SWEEP** (SYRINX) | 0 to 127 | Sets how far the pitch of a syllable moves. |
| **SPEED** (SYRINX) | 0 to 127 | Sets how many syllables it sings a second. |
| **PHRASE** (SYRINX) | 0 to 127 | Sets the phrase that the bird repeats. At 0 a key holds one syllable. |
| **SECOND** (SYRINX) | 0 to 127 | Adds the other side of the throat, at an interval above the first. |
| **TONE** (SYRINX) | 0 to 127 | Sets the tone, from a whistle to a rasp. |
| **SIZE** (SYRINX) | 0 to 127 | Sets the length of the windpipe, from a small bird to a crane. |
| **BREATH** (SYRINX) | 0 to 127 | Sets how much breath is heard. |
| **LOAD** (GEARS, PRESS, STEAM) | 0 to 127 | Sets how hard the machine works. |
| **SIZE** (GEARS, STEAM) | 0 to 127 | Sets the size of the machine. |
| **METAL** (PRESS) | 0 to 127 | Sets what the press strikes: a rail, a bar or a plate. |
| **WEAR** (GEARS, PRESS) | 0 to 127 | Sets how worn the parts are. |
| **WHISTLE** (STEAM) | 0 to 127 | Adds the steam whistle, at the pitch of the key. |
| **SPEED** (GEARS, PRESS, STEAM, BRAKE) | 0 to 127 | Sets how fast the machine turns, in steps of the tempo. |
| **BEARING** (GEARS) | 0 to 127 | Adds a damaged bearing, which clicks as it turns. |
| **BELT** (GEARS) | 0 to 127 | Adds the slap of a belt. |
| **CHORD** (STEAM) | 0 to 127 | Sets the notes of the whistle. |
| **RING** (GEARS, PRESS) | 0 to 127 | Sets how long the metal rings. |
| **SPIN UP** (GEARS) | 0 to 127 | Sets how long the machine takes to reach the note, and to stop. |
| **AIR** (PRESS, STEAM) | 0 to 127 | Sets how much air or steam escapes. |
| **PRESS** (BRAKE) | 0 to 127 | Sets how hard the brake is pressed. |
| **MODE** (BRAKE) | 0 to 127 | Sets which of the notes of the disc sings. |
| **WARP** (BRAKE) | 0 to 127 | Sets how uneven the disc is. |
| **GRIT** (BRAKE) | 0 to 127 | Sets how much grit is on the disc. |
| **GROAN** (BRAKE) | 0 to 127 | Adds the low groan of a slow wheel. |
| **STOP** (BRAKE) | 0 to 127 | Sets how soon the wheel slows to a stop. At 0 it does not stop. |
| **STIR** (SWARM) | 0 to 127 | Sets how restless the insects are. |
| **WIDE** (SWARM) | 0 to 127 | Sets how wide the swarm is, from left to right. |
| **WING** (SWARM) | 0 to 127 | Sets the sound of the wings, from a hum to a rasp. |
| **COUNT** (SWARM) | 0 to 127 | Sets how many insects there are, up to sixteen. |
| **APART** (SWARM) | 0 to 127 | Sets how far apart the insects are in pitch. |
| **TOGETHER** (SWARM) | 0 to 127 | Sets how much the insects fall into step. |
| **CHIRP** (SWARM) | 0 to 127 | Sets how fast the insects chirp. At 0 they drone. |
| **PRESS** (SCRAPE) | 0 to 127 | Sets how hard the point is pressed. |
| **STUFF** (SCRAPE) | 0 to 127 | Sets what is scraped, from wood to steel. |
| **ROUGH** (SCRAPE) | 0 to 127 | Sets how rough the surface is, from even ridges to broken stone. |
| **SPEED** (SCRAPE) | 0 to 127 | Sets how fast the point moves. |
| **ROLL** (SCRAPE) | 0 to 127 | Changes the point that slides to a ball that rolls. |
| **RING** (SCRAPE) | 0 to 127 | Sets how long the object rings. |
| **BLOW** (ICE, WHISTLER) | 0 to 127 | Sets how hard the ice is struck, or how strong the lightning is. |
| **FAR** (ICE, WHISTLER) | 0 to 127 | Sets how far away it is. A longer way spreads the high and low notes further apart. |
| **HOPS** (ICE, WHISTLER) | 0 to 127 | Sets how many times the sound returns. |
| **RING** (ICE) | 0 to 127 | Sets how long the ice rings. |
| **LAST** (WHISTLER) | 0 to 127 | Sets how much of the whistle is left each time it returns. |
| **AIR** (ICE, WHISTLER) | 0 to 127 | Sets how much noise is behind it. |
| **STRIKE** (BODY) | 0 to 127 | Sets how hard the body is struck. |
| **SHAPE** (BODY) | 0 to 127 | Changes the body from a string to a bar, a drum, a plate and a bell. |
| **SIZE** (BODY) | 0 to 127 | Sets the size of the body. |
| **STUFF** (BODY) | 0 to 127 | Sets what the body is made of, from rubber to glass. |
| **RING** (BODY) | 0 to 127 | Sets how long the body rings. |
| **MELT** (BODY) | 0 to 127 | Sets how fast the body changes its shape while it rings. |
| **SWELL** (SEA) | 0 to 127 | Sets the size of the waves, from ripples to breakers. |
| **SHORE** (SEA) | 0 to 127 | Sets the shore, from flat sand to steep stones that knock together. |
| **OFTEN** (SEA) | 0 to 127 | Sets how often a wave comes, from one in eleven seconds to one in two or three. |
| **DRAG** (SEA) | 0 to 127 | Sets how much of the water is heard running back, with the stones. |
| **WIND** (SEA) | 0 to 127 | Adds the wind over the water. |
| **GULLS** (SEA) | 0 to 127 | Adds a gull, now and then. |
| **SLAP** (HELICOPTER) | 0 to 127 | Sets how hard each blade cuts the air that the last one stirred. |
| **FLY** (HELICOPTER) | 0 to 127 | Moves the helicopter round you in a circle. At 0 it stays where it is. |
| **ENGINE** (HELICOPTER) | 0 to 127 | Changes the engine from pistons to a turbine that whines. |
| **BLADES** (HELICOPTER) | 0 to 127 | Sets the number of blades, from two to five. |
| **TAIL** (HELICOPTER) | 0 to 127 | Adds the small rotor at the back, at the pitch of the key. |
| **WASH** (HELICOPTER) | 0 to 127 | Adds the air that the blades throw down. |
| **SPIN UP** (HELICOPTER) | 0 to 127 | Sets how long the blades take to reach their speed, and to stop. |
| **POWER** (SHOT) | 0 to 127 | Sets how large the charge is. |
| **PLACE** (SHOT) | 0 to 127 | Sets where the shot is fired: an open range, a room, a street or a valley. |
| **AGAIN** (SHOT) | 0 to 127 | Fires again while a note is held, up to several times a beat. At 0 a note is one shot. |
| **CRACK** (SHOT) | 0 to 127 | Adds the sharp crack of the bullet, which arrives before the blast. |
| **GLANCE** (SHOT) | 0 to 127 | Sets how often the bullet strikes a stone and whines away. |
| **ECHO** (SHOT) | 0 to 127 | Sets how much the place answers. |
| **CASE** (SHOT) | 0 to 127 | Adds the empty case as it lands. |
| **FAR** (HELICOPTER) | 0 to 127 | Sets how far away the helicopter is. |
| **FAR** (SEA, SHOT) | 0 to 127 | Sets how far away it is. |
| **KEEN** (CLAPS) | 0 to 127 | Sets how fast the people clap, and how soon they all join in. |
| **SOFT** (CLAPS) | 0 to 127 | Changes bare hands to gloves. |
| **PEOPLE** (CLAPS) | 0 to 127 | Sets how many people clap, from one to nine hundred. Lower keys have more people. |
| **TOGETHER** (CLAPS) | 0 to 127 | Moves the claps from each person's own pace to the beat. |
| **HALL** (CLAPS) | 0 to 127 | Sets how much of the hall is heard. |
| **WHISTLES** (CLAPS) | 0 to 127 | Adds people who whistle through their fingers. |
| **WHOOPS** (CLAPS) | 0 to 127 | Sets how often someone in the crowd calls out. |
| **HARD** (TELEPHONE) | 0 to 127 | Sets how hard the clapper strikes the bells. |
| **APART** (TELEPHONE) | 0 to 127 | Sets the interval between the two bells, from nearly the same note to an octave. |
| **LOOSE** (TELEPHONE) | 0 to 127 | Makes the receiver rattle on its hook. |
| **SPEED** (TELEPHONE) | 0 to 127 | Sets how many times a second the clapper goes to and fro, from 14 to 32. |
| **PATTERN** (TELEPHONE) | 0 to 127 | Sets the pattern of the rings: without a stop, American, British, French, Japanese, every half beat or every other beat. |
| **RING** (TELEPHONE) | 0 to 127 | Sets how long the bells ring. |
| **BOX** (TELEPHONE) | 0 to 127 | Sets how much of the case is heard. |
| **SPEED** (FRET) | 0 to 127 | Sets how fast the hand slides. |
| **REACH** (FRET) | 0 to 127 | Sets how far along the neck the hand goes. |
| **WOUND** (FRET) | 0 to 127 | Changes old, dull strings to new, bright ones. |
| **AGAIN** (FRET) | 0 to 127 | Slides again and again while a note is held. At 0 a note is one slide. |
| **LAND** (FRET) | 0 to 127 | Sets how much of the finger is heard as it comes down. |
| **STRING** (FRET) | 0 to 127 | Sets the level of the note that the finger lands on. |
| **RING** (FRET) | 0 to 127 | Sets how long that note rings. |
| **SKIN** (FRET) | 0 to 127 | Makes the fingers drier, with more rub and less squeak. |
| **EFFORT** (BREATH) | 0 to 127 | Sets how hard the person breathes, from asleep to out of breath. |
| **MOUTH** (BREATH) | 0 to 127 | Sets the shape of the mouth, through five vowels from ah to oo. |
| **KEY** (BREATH) | 0 to 127 | Draws the lips round until the air sings the pitch of the key. |
| **AGAIN** (BREATH) | 0 to 127 | Breathes in and out in time with the song while a note is held. At 0 the note breathes in as it starts and out as it stops. |
| **SHIVER** (BREATH) | 0 to 127 | Makes the breath shake, as from cold. |
| **LUNGS** (BREATH) | 0 to 127 | Sets how long a breath is. |
| **LIPS** (BREATH) | 0 to 127 | Adds the small sound of the lips as they part. |
| **OUT** (BREATH) | 0 to 127 | Sets how much breath is let go when the note stops. |
| **STEEP** (SWELL) | 0 to 127 | Sets how late the sound arrives, from an even rise to a sudden one. |
| **BRIGHT** (SWELL) | 0 to 127 | Sets the metal of the cymbal, from dark to bright. |
| **LANDS** (SWELL) | 0 to 127 | Sets how many beats pass before the cymbal arrives: none, 1/2, 1, 1 1/2, 2, 3, 4, 6 or 8. With none it is struck at once. |
| **AFTER** (SWELL) | 0 to 127 | Sets how long the cymbal rings after it arrives. At 0 it stops dead. |
| **WASH** (SWELL) | 0 to 127 | Sets the hiss of the cymbal against its notes. |
| **FORCE** (TUTTI) | 0 to 127 | Sets how the chord lands, from played together to thrown. Turned up, the brass and the drums come forward and the sound opens. |
| **SEATS** (TUTTI) | 0 to 127 | Sets who plays. At the bottom, strings and winds alone. In the middle, everybody. At the top, brass alone. |
| **GRIT** (TUTTI) | 0 to 127 | Sets how coarse the sampler's steps are, and how slow it runs. |
| **CHORD** (TUTTI) | 0 to 127 | Chooses the chord: octaves, a fifth, major, minor, a fourth, diminished, two fourths, or the great minor stroke. |
| **WEIGHT** (TUTTI) | 0 to 127 | Sets how much basses, tuba, kettledrums and big drum stand under the chord. |
| **LENGTH** (TUTTI) | 0 to 127 | Sets the length, from a stab to the whole hall. Low keys are longer. |
| **AIR** (TUTTI) | 0 to 127 | Sets how much cymbal is over the chord. |
| **AGE** (TUTTI) | 0 to 127 | Goes from a clean hall to an old record in an old sampler, which is flat, loud and nearly in one ear. |

```spl alone
track.select track=2
op.kind operator=0 type="WILD"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "WILD"
song.tracks[2].patch.ops[0].pos: was 85, now 90
song.tracks[2].patch.ops[0].detune: was 12, now 40
song.tracks[2].patch.ops[0].cons: was 100, now 9
and 6 more changes
```

See also: [The birdsong library](lib-birdsong.md), [`STRUCK`](ref-operators.md#struck), [Modulation sources](ref-sources.md).

## HAND

Computes what is struck, scraped, shaken and rubbed by hand: claps, snaps, tap shoes, a guiro, a washboard, sleigh bells, drums of Brazil, Cuba, India and Java, gongs, a cuica and a jaw harp. On most of them each of the twelve keys of an octave is one stroke, the same in all octaves.

Models: CLAPS, SNAPS, TAP SHOES, GUIRO, WASHBOARD, SLEIGH BELLS, SURDO, TIMBALES, DHOL, TABLA, PAKHAWAJ, MRIDANGAM, KENDANG, SARON, KENONG, GONG, CUICA, JAW HARP.

Table: Controls of HAND

| Control | Range | Function |
| --- | --- | --- |
| **STRIKE** (16 models) | 0 to 127 | Sets what lands, from soft and round to hard and bright. |
| **RUB** (CUICA) | 0 to 127 | Sets how hard the wet cloth holds the stick of the cuica. |
| **PLUCK** (JAW HARP) | 0 to 127 | Sets how hard the finger leaves the tongue of the jaw harp, which gives the clang at the start. |
| **STROKE** (13 models) | 0 to 127 | At 0, each key of an octave is a stroke. From 1, it holds one stroke, and the key tunes the instrument. Middle C is its own pitch. |
| **TONGUE** (JAW HARP) | 0 to 127 | At 0, the tongue of the jaw harp stands on the key of the song, and the key you play chooses one of its overtones. Over 50, each key is a harp of its own. |
| **PEOPLE** (CLAPS, SNAPS) | 0 to 127 | Sets how many people clap or snap, from one to six. |
| **APART** (CLAPS, SNAPS) | 0 to 127 | Sets how far apart in time their hands land. |
| **ROOM** (CLAPS, SNAPS, TAP SHOES) | 0 to 127 | Sets the room around the claps, the snaps and the shoes, from none, through a small room at 64, to a large live one. |
| **SPEED** (GUIRO, WASHBOARD, SLEIGH BELLS) | 0 to 127 | Sets how fast the stick moves along the ridges, or how fast the arm shakes the bells. |
| **PLACE** (7 models) | 0 to 127 | Moves each stroke from where it is usually played: nearer the rim below 64, nearer the middle above. |
| **PLACE** (GONG) | 0 to 127 | Sets where the club lands: on the boss at 64, off it to either side. |
| **WET** (CUICA) | 0 to 127 | Sets how wet the cloth of the cuica is, from damp, which squeals, to wet, which slides. |
| **MOUTH** (JAW HARP) | 0 to 127 | Sets the shape of the mouth, which decides the overtone that you hear. |
| **PRESS** (7 models) | 0 to 127 | Sets how hard a hand leans on the skin, which makes it higher and shorter. |
| **BREATH** (JAW HARP) | 0 to 127 | Sets the breath drawn through the jaw harp, which makes it louder and longer and puts air in it. |
| **DAMP** (17 models) | 0 to 127 | Sets how soon the sound dies. A value of 50 is the instrument as it is. |
| **ROLL** (10 models) | 0 to 127 | Repeats the stroke while you hold the key, from slow to fast. At 0 it is off. |
| **TO AND FRO** (CUICA) | 0 to 127 | At 0, the hand rubs once. Above it, the hand rubs back and forth, faster and faster. |
| **SONG KEY** (TABLA, PAKHAWAJ, MRIDANGAM) | 0 to 127 | Over 50, the drum is tuned to the key of the song. |

```spl alone
track.select track=2
op.kind operator=0 type="HAND"
```

```result
song.tracks[2].patch.ops[0].type: was "TABLE", now "HAND"
song.tracks[2].patch.ops[0].pos: was 85, now 64
song.tracks[2].patch.ops[0].cons: was 100, now 0
song.tracks[2].patch.ops[0].damp: was 40, now 50
and 2 more changes
```

See also: [`lane.add`](cmd-automation.md#lane-add), [Articulations](ref-articulations.md).

## Related topics

- [The sound of a track](../sound.md)
- [Models of instruments](../models.md)
- [Filters](../filters.md)
