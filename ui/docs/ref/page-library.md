# The library effects

<!-- reference -->

Nine inserts and four filters that need more processing than the others. The inserts are two reverbs, an echo, two processors of level, a frequency shifter, two kinds of distortion and a player of grains. The filters are steep or resonant.

The inserts are on MIX, in the list of types of a slot. The filters are in the FILTER list of SOUND, and in the insert MULTIMODE. The same effects are blocks of a script on DESIGN.

Each insert has four settings and a MIX, except AMP, which has six, and GRANULAR, which has seven. A setting without a unit runs from 0 to 100. The first three are also the axes of the small graphs at the left of the panel.

STELLATE loads the code of an effect the first time a song uses it. The slot passes the sound unchanged for that moment.

These effects cost more of the processing budget than most. The DSP figure at the top right of MIX shows the total for the song. HALL 16 and GRANULAR cost the most, and LIMITER the least.

## Limiting the level of a track

To make a track louder without peaks:

1. Open MIX.
2. Click the + under INSERTS on the strip of the track.
3. Click the name TRANCE GATE at the bottom left.
   The list of types opens.
4. Choose LIMITER, under DYNAMICS.
5. Raise INPUT until the track is loud enough.
6. Set CEILING to the highest level you allow.
   No peak goes over it.

## Compressing a drum track in three bands

To even out a kit without losing the cymbals:

1. Add MULTIBAND to the track of the drums.
2. Lower THRESHOLD until the level falls on the loud hits.
3. Raise RATIO for a stronger effect.
4. Set SPLIT so that the kick is in the low band.
   The cymbals keep their level when the kick plays.
5. Raise SPEED for a faster return.

## Turning a chord into bells

To make the partials of a sound inharmonic:

1. Add FREQ SHIFT to a track that plays chords.
2. Set SHIFT a little above 50.
   The chord starts to drift.
3. Raise SHIFT further.
   The notes turn into bells.
4. Set CARRIER to NOTE to keep the same sound on every key.

## Holding a moment of a track

To make a drone from what a track played:

1. Add GRANULAR to the track.
2. Start playback.
3. Set FREEZE to ON after the part you want.
   The grains go on from the recording.
4. Drag POSITION to move through it.
5. Set FREEZE to OFF.
   The recording starts again.

## Choosing a steep filter for a voice

To give a sound one of these filters:

1. Select the track.
2. Open SOUND.
3. Open the FILTER list in the VOICE panel.
4. Choose BUTTER, RIPPLE or ELLIPTIC under STEEP.
   The next note uses it.
5. Drag SHAPE to set the poles, the ripple or the depth.

## The parts of the page

### Hall 16

Place: MIX, the list of types of an insert.

A large and dense hall. SIZE, 70 by default, is the size of the hall. TIME, 50, is the length of the tail, 0.3 to 30 seconds. LOW, 45, is the length of the lows against the rest, a quarter to 4 times, equal at 50. HIGH, 55, is the length of the highs, which are equal to the rest at 100. MIX is 30% by default.

### Tank

Place: MIX, the list of types of an insert.

The reverb of a metal plate. DECAY, 55 by default, is the length of the tail, very long at 100. DAMPING, 40, makes the highs end sooner. SIZE, 50, is the size of the plate, 0.6 to 1.4 times. PRE-DELAY, 10, is the time before the reverb starts, 0 to 150 ms.

### Cloud

Place: MIX, the list of types of an insert.

An echo in time with the song whose repeats blur into a reverb. TIME is the gap, 1/16 to 1 BAR, 1/4 by default, and at most 2 seconds. FEEDBACK, 50, is how much of each repeat comes back. DIFFUSE, 60, is the blur, and at 0 the echo is clear. MOD, 30, adds a slow chorus.

### Multiband

Place: MIX, the list of types of an insert.

Three compressors, for the lows, the middle and the highs, so that a loud bass does not turn down the rest. THRESHOLD, 60 by default, is -50 to 0 dB. RATIO, 40, is 1:1 to 20:1. SPEED, 50, is slow at 0 and fast at 100. SPLIT, 50, is where the bands divide: the low point is 60 to 480 Hz, and the high point is 14 times as high.

### Limiter

Place: MIX, the list of types of an insert.

Keeps every peak under a ceiling. INPUT, 25 by default, raises the track by 0 to 24 dB. CEILING, 96, is the highest level, -24 to 0 dB. RELEASE, 40, is the time the level takes to return, 10 to 1000 ms. LOOK, 50, is how far ahead it looks, 0.5 to 5 ms. The track is late by the same time.

### Freq shift

Place: MIX, the list of types of an insert.

Moves every partial of the sound by the same number of hertz, so that notes turn into bells. SHIFT, 60 by default, is about 2 kHz down at 0, none at 50 and 2 kHz up at 100. FEEDBACK, 0, shifts the result again. SPREAD, 0, shifts the right side the other way. CARRIER is HZ, or NOTE, which follows the note played.

### Diode clip

Place: MIX, the list of types of an insert.

A soft and warm distortion, modelled on a circuit with two diodes. DRIVE, 50 by default, is 0 to 36 dB. TONE, 60, is how bright it is, 800 Hz to 12 kHz. ASYM, 0, clips the two halves of the wave unequally, which adds even harmonics. LEVEL, 67, is the output, -12 to 6 dB.

### Granular

Place: MIX, the list of types of an insert.

Plays the last seconds of the track again as short grains. POSITION, 30 by default, is how far back, 0 to 3 seconds. SIZE, 55, is 10 to 600 ms. DENSITY, 65, is 1 to 200 grains a second. PITCH, 50, is two octaves down to two up. SPREAD, 30, scatters them. FEEDBACK, 0, records them again. FREEZE keeps the recording as it is.

### Amp

Place: MIX, the list of types of an insert.

A guitar amplifier and its speaker. It makes the track mono. GAIN, 40 by default, is the distortion of the first valves. BASS, MIDDLE and TREBLE, 50, affect each other as in the circuit. MASTER, 50, drives the output stage. CABINET is the speaker: 1X12, the default, 4X12, 1X15 for a bass, or OFF.

### The steep filters

Place: SOUND, the FILTER list, under STEEP.

Three low-pass filters with a sharp edge. BUTTER is flat up to the cutoff, and SHAPE sets 2 to 8 poles. RIPPLE has six poles and a steeper edge, with a ripple below the cutoff that SHAPE sets. ELLIPTIC has the steepest edge, with three notches above the cutoff, and SHAPE sets how much it removes there.

### Scream 12

Place: SOUND, the FILTER list, under CHARACTER.

A low-pass filter of two poles with diodes in its feedback. RESONANCE raises the feedback until the filter distorts, and then sounds a note of its own. SHAPE sets how hard the diodes are driven.

## Related topics

- [Mixing](../mixing.md)
- [The effects rack, one by one](../effects-rack.md)
- [The effect block](../effects.md)
- [The filters, one by one](../filters.md)
