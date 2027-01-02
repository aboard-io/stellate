# Fever

<!-- guide -->

Fever is a digital synthesizer with twelve voices. Each voice has three oscillators and two filters. One knob changes the tuning of the saws, the shape of the sound and the way a note changes as you hold it.

## Purpose

Use Fever for chords, a bass, a lead or an arpeggio. It is a [rack](racks.md) with a fixed panel. It has a chorus, a phaser, a delay in time with the song and a room of its own.

## Making a sound

To make a sound with Fever:

1. Choose a track.
2. Click **Racks** in the browser.
3. Click *Fever*.
   The panel opens. The two oscillators play groups of saws an octave apart.
4. Play a chord.
   A line in the display lights up for each voice that sounds.
5. Drag the tab **1** above the lines to the left.
   The first filter takes away more of the high part of the sound.
6. Drag the ring beside the coil up.
   The saws move further apart in pitch and the filters open.
7. Turn up **SWEAT**.
8. Hold a chord.
   The same changes now take place as you hold the keys.

## The oscillators

**ONE** and **TWO** each have three kinds of oscillator. The same two knobs do different things according to the kind you choose.

Table: The three kinds of oscillator

| Kind | **WAVE** | **WIDTH** |
| --- | --- | --- |
| **SAW** | Changes a saw to a pulse. | Sets the width of the pulse. |
| **SWARM** | Sets how loud the saws on either side of the middle one are. | Sets how far apart they are in pitch. |
| **DRAWN** | Moves along a table of waves. | Squeezes the wave toward the start or the end of each cycle. |

A drawn wave is made from 64 partials, the separate tones that make up the wave. **DRAWING** chooses one of sixteen tables. In **VOWEL**, for example, turning **WAVE** changes the vowel sound.

## The two filters

The twelve lines in the display show low frequencies at the left and high ones at the right. Each line rises and brightens where its voice has more sound. The tabs above and below the lines set the two cutoffs.

Table: Ways of joining the filters with **ROUTE**

| Setting | What passes through each filter |
| --- | --- |
| **ROW** | The sound goes through the first filter, then **SHAPE**, then the second filter. |
| **SIDE** | Both filters take the same sound. Their outputs are mixed. |
| **SPLIT** | The first oscillator goes through the first filter and the rest through the second. |
| **EARS** | The first filter takes the left side and the second takes the right. |

With **SIDE**, **SPLIT** and **EARS**, **SHAPE** comes after the filters.

## Temperature

**HEAT** changes five things at once. The ring beside the coil moves the same setting. Each of the five amounts under **TEMPERATURE** can be positive or negative. At zero that part of the sound stays as it is.

Table: The amounts under **TEMPERATURE**

| Control | What a positive amount does as **HEAT** rises |
| --- | --- |
| **SPREAD** | Moves the saws of a **SWARM** further apart in pitch. |
| **DRIVE** | Increases the effect of **SHAPE**. |
| **SHORTEN** | Shortens the attack, decay and release of all three envelopes. |
| **REACH** | Increases the amount of movement on the routes. |
| **OPEN** | Raises both filter cutoffs. |

**SWEAT** adds to **HEAT** as you hold a note. Each voice starts from the setting of **HEAT**, so a note that you have held can sound different from a new one.

## Making a route

A route lets one thing move another. **WHAT MOVES WHAT** shows all sixteen routes together. A brighter lamp means more movement. A hollow lamp means movement in the opposite direction.

To make the first filter open and close at a regular rate:

1. Find the crossing of **LFO 1** and **CUT 1** under **WHAT MOVES WHAT**.
2. Drag the crossing up.
   A lamp appears. The first filter cutoff now follows the low frequency oscillator, or LFO.
3. Turn **RATE** under **LFO 1** to change the speed.
4. Click **BEAT**.
   The speed changes to the nearest one that fits the bar.

Double-click a lamp to take the route out. On a phone the rows and columns change places.

## Playing an arpeggio

An arpeggio plays the notes of a chord in turn. The steps along the foot of the display set the rhythm. The height of each mark shows how hard the note is played and its length shows how long it lasts.

To give a chord a rhythm:

1. Under **ARPEGGIO**, set **WAY** to **UP**.
2. Set **STEPS** to 8.
   The last eight steps go dim.
3. Hold a chord.
   The notes play from low to high. The step that is playing lights up.
4. Drag a step up to give it an accent.
5. Click a step to change its length.
   Each click advances from a rest to a quarter, half, three quarters or all of a step, then back to a rest.

A full step ties the note to the next step. In **WHAT MOVES WHAT**, **STEP** gives the force of each step to a route.

## Settings

Table: The sound of a voice

| Control | Function |
| --- | --- |
| **SAWS** | Sets the number of saws in a **SWARM**, from 1 to 9. |
| **TUNE**, **FINE**, **LEVEL** | Set the pitch, the fine tuning and the loudness of an oscillator. |
| **SYNC** | Starts the second oscillator again each time the first starts a cycle. |
| **FM**, **RING** | Let the first oscillator move the phase of the second, or multiply the two waves together. |
| **KIND** under **THREE** | Chooses **SAW**, **SQR**, **SINE** or **COPY**, a copy of the second oscillator. |
| **ROUND** under **SUB** | Changes the square wave an octave below the first oscillator to a triangle. |
| **COLOR** under **NOISE** | Changes the noise from low to high. |
| **KIND** under **FILTER 1** and **FILTER 2** | Chooses **LOW**, **HIGH**, **BAND** or **NOTCH**. These pass low frequencies, high frequencies or a band, or take a band away. |
| **CUTOFF**, **PEAK** | Set the frequency of the filter, from 20 to 20000 Hz, and how much it brings out the sound there. |
| **ENV 2**, **KEYS** | Set how far the second envelope moves the cutoff and how far the cutoff follows the keys. |
| **24 DB** | Makes the filter slope 24 dB an octave in place of 12. |
| **BALANCE** | Gives more of the first filter or more of the second. |
| **BEND**, **DRIVE** under **SHAPE** | Choose how to change the wave and by how much. **BITS** reduces the number of bits and **RATE** lowers the sample rate. |

Table: The arpeggio

| Control | Function |
| --- | --- |
| **WAY** | Chooses **OFF**, **UP**, **DOWN**, **BOTH**, **PLAYED** for the order you played, **ANY** for a random order, or **CHORD** for all the notes together. |
| **STEP** | Sets the time of a step, from a quarter note to a thirty-second note. |
| **OCTAVES** | Sets how many octaves the notes cover, from 1 to 4. |
| **GATE**, **SWING** | Set the length of the notes and the swing of the rhythm. |
| **STEPS** | Sets how many steps repeat, from 1 to 16. |
| **HOLD** | Keeps the arpeggio playing when you let go of the keys. |

## Presets

Table: Some presets of Fever

| Preset | What to listen for |
| --- | --- |
| Fever Fathom | One voice with a square wave an octave below it. |
| Fever Parley | Vowels that change in time with the song. |
| Fever Icework | A struck glass sound with a bell beside it. |
| Fever Slow Thaw | A held chord with a different filter on each side. |
| Fever Long Road | An ascending arpeggio with accents and an echo. |
| Fever Gatehouse | A whole chord repeated in a rhythm of sixteen steps. |

## Related topics

- [Modular racks](racks.md) explains how to choose and save a preset.
- [Filters](filters.md) describes the filter of the track.
- [Modulation](modulation.md) explains how to move a control from outside the rack.
