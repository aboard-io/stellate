# The CHIP page

<!-- reference -->

CHIP makes a sound play as the sound chips of early computers and game consoles did. It has chip voices, such as a pulse or a stepped triangle, and macros, which change the note at a fixed rate.

A chip belongs to one sound: that of the selected track, or of the selected pad on a drum track. Open the page with CHIP in the VOICE panel of SOUND. The button at the left of the title returns to SOUND.

A macro is a list of values, one for each tick. A tick is a fixed time, 20 ms by default. While a note sounds, each macro moves along its list and sets the pitch, the level or another part of the note.

A macro stops at its last value, or goes back to its LOOP point. With a REL point it waits there while the key is down, and goes on to the end when you release the key.

A chip voice takes the place of an oscillator in one of the operators A to D. The macros also work on operators that are not chip voices. REMOVE returns the sound to what it was.

## Playing a chord with one voice

To make a fast arpeggio that sounds as a chord:

1. Select a track.
2. Click CHIP in the VOICE panel of SOUND.
   CHIP opens.
3. Open STARTS.
4. Choose MAJOR ARP.
   The macro ARP shows three bars that loop.
5. Hold AUDITION.
   One voice plays the three notes in turn.
6. Drag the second bar down one semitone.
   The chord becomes minor.

## Making a drum from noise

To make a short snare:

1. Select a pad of a drum track.
2. Open CHIP from SOUND.
3. Choose NOISE SNARE under STARTS.
4. Click NOISE.
   The bars show which ticks are noise and which are tone.
5. Click VOL.
6. Drag the last bars down for a shorter sound.

## Holding a note at a tick

To give a sound a sustained part and a release:

1. Click VOL.
2. Click ADD A TICK until the macro has eight ticks.
3. Drag across the bars to draw a level that falls.
4. Set REL to 4.
5. Hold AUDITION.
   The level stays at that tick.
6. Let go of the button.
   The level falls to the last value.

## Drawing a wave

To play a wave of your own:

1. Set A to WAVE in the VOICES panel.
   WAVE RAM opens under it.
2. Drag across the bars of WAVE RAM to draw one period.
3. Hold AUDITION.
   The note plays the wave.
4. Click + to add a second wave.
5. Click DUTY to choose the wave of each tick.

## Running the macros in time with the song

To make an arpeggio follow the tempo:

1. Click MORE in the VOICES panel.
2. Set RATE to SYNC.
   The field A 16TH appears.
3. Set A 16TH to 1, 2 or 3 ticks.
   Each step of the arpeggio lasts a fixed part of a beat.

## The parts of the page

### The top bar

Place: The top of the page.

AUDITION plays a note for as long as you hold it, and the release when you let go. STARTS has nine ready-made chips: MAJOR ARP, MINOR ARP, DUTY SWEEP, PLUCK FADE, NOISE SNARE, PITCH TOM, BUZZ BASS, WAVE BASS and VIBRATO. REMOVE takes the chip from the sound.

Commands: [`chip.start`](cmd-chip.md#chip-start), [`chip.remove`](cmd-chip.md#chip-remove).

### Add

Place: The page, when the sound has no chip.

Gives the sound a chip with empty macros and no chip voices. STARTS gives it one that is filled in.

Commands: [`chip.add`](cmd-chip.md#chip-add).

### Macros

Place: The large panel on the left.

The buttons choose a macro, with its number of ticks beside the name. ADD A TICK starts an empty one. Drag across the bars to draw the values. The two buttons under the bars remove the last tick or add one, up to 64. CLEAR empties the macro. The console command chip.set writes a whole macro.

Commands: [`chip.mac`](cmd-chip.md#chip-mac), [`chip.bar`](cmd-chip.md#chip-bar), [`chip.tick`](cmd-chip.md#chip-tick), [`chip.clear`](cmd-chip.md#chip-clear), [`chip.set`](cmd-chip.md#chip-set).

### Arp, pitch, vol, duty and noise

Place: The buttons over the bars.

ARP is -24 to 24 semitones. PITCH is -100 to 100 cents. VOL is the level, 0 to 15, in steps of 3 dB. DUTY is 0 to 7: the width of a pulse, the number of a wave or the shape of the buzzer. NOISE is 0 for the tone, 1 for long noise and 2 for the short loop, which has a pitch.

### Cube

Place: The last button over the bars.

The place of the cube oscillators of the sound, tick by tick, as one path through a cube. Click in the cube to add a tick after the chosen one, and drag a place to move it. Delete removes it. REC takes a drag of the point as the path. WANDER makes a path of sixteen ticks. MORE shows three rows of bars.

Commands: [`chip.place`](cmd-chip.md#chip-place), [`chip.unplace`](cmd-chip.md#chip-unplace), [`chip.record`](cmd-chip.md#chip-record), [`chip.wander`](cmd-chip.md#chip-wander).

### Loop, rel and mode

Place: Under the bars.

LOOP is the tick the macro returns to at its end, counted from 0. OFF, the default, holds the last value. REL is the tick where a held note waits. MODE of ARP is REL, semitones above or below the note, or FIXED, one pitch for every key. MODE of PITCH is ADD, which adds the cents of each tick to the last, or SET.

Commands: [`chip.point`](cmd-chip.md#chip-point), [`chip.mode`](cmd-chip.md#chip-mode).

### Voices

Place: The panel on the right.

A, B, C and D choose a voice for each operator. OFF, the default, is the operator as it was. PULSE has four widths, 12, 25, 50 and 75%. TRI is a triangle in steps, WAVE a wave that you draw, NOISE a noise and BUZZ an envelope repeated as a tone. MIX is LINEAR, or CONSOLE, which compresses the voices together.

Commands: [`chip.voice`](cmd-chip.md#chip-voice), [`chip.op`](cmd-chip.md#chip-op), [`chip.value`](cmd-chip.md#chip-value).

### Voices: more

Place: The panel on the right, after MORE.

CLOCK is FREE, or a clock whose high notes are out of tune as on that chip. RATE is the ticks a second: 50 HZ, 60 HZ, 2X, 4X, or SYNC, in time with the song. BLEP smooths the steps of TRI and WAVE. BUS joins the track to one CONSOLE mix with others. CUBE is MIXED, or STEPPED, which stays on the frames of a cube.

Commands: [`chip.bus`](cmd-chip.md#chip-bus).

### Wave ram

Place: The bottom of the page, when a voice is WAVE.

Up to eight waves of 32 steps, each 0 to 15. Drag across the bars to draw. The numbers choose a wave, and + adds a copy of the one shown. The voice plays wave 0, or the wave that DUTY names. The shape CHIP RAM of an oscillator on SOUND plays the same waves as a cube.

Commands: [`chip.wave`](cmd-chip.md#chip-wave), [`chip.wram`](cmd-chip.md#chip-wram).

### Buzzer

Place: The bottom of the page, when a voice is BUZZ.

SHAPE is the envelope that repeats: saws and triangles, or shapes that run once and stop. RATIO, 0.125 to 8 in steps of 0.125, sets its speed against the note, 1 by default. SQUARE, 0 to 100%, switches it on and off with a square wave. SEMI tunes that wave, -24 to 24 semitones from the note.

Commands: [`chip.ratio`](cmd-chip.md#chip-ratio).

## Related topics

- [Chip sounds and the music driver](../chips.md)
- [The sound of a track](../sound.md)
- [Mangles and transform lanes](../mangles.md)
