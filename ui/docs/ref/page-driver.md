# The DRIVER page

<!-- reference -->

The DRIVER changes a sound at a fixed rate, 50 times a second or more, from four short tables. It makes one voice sound like a chord, and turns a plain wave into a drum. It works as the music programs of the 8-bit home computers did.

Early sound chips had three voices and no envelopes for pitch or wave. A program, called a driver, wrote new values to the chip on every frame of the picture. The fast arpeggios and the drums of that music come from there.

A tick is one step of the driver. At 50 HZ a tick lasts 20 ms. A table is a list of rows, and each row holds its value for a number of ticks.

There are four tables side by side: ARP for pitch, WAVE for the wave, PULSE for the width of a pulse and FILTER for the cutoff. The settings under them add vibrato, glide and the tricks of the chips.

The page opens from DRIVER on SOUND, and the back arrow returns there. The driver is part of the sound and is saved with it.

## Playing a chord on one voice

To make one voice sound like a chord:

1. Open SOUND and click DRIVER.
2. Open STARTS and choose CHORD ARP.
   The ARP table shows the notes of the chord and a LOOP.
3. Hold AUDITION.
   The notes change so fast that they fuse into a chord.
4. Change the value of a row to change the chord. 0, 3 and 7 make a minor one.

## Building an arpeggio by hand

To write the table yourself:

1. Click ADD A DRIVER.
2. Add three rows to the ARP table and set them to 0, 4 and 7, each 1 tick.
3. Click LOOP.
   The table now goes back to its first row.
4. Hold AUDITION.
   Raise TICKS on each row to hear the notes one at a time.

## Making a drum from waves

To make a drum without a sample:

1. Open STARTS and choose S84 DRUM.
2. Look at the WAVE table.
   A row of noise makes the hit, and a tone follows it.
3. Raise TICKS on the noise row for a longer, rougher hit.
4. Change the ARP rows to move the pitch of the tone.

## Sweeping a pulse

To make the width of a pulse move:

1. Open STARTS and choose PWM SWEEP.
2. Find the row of the PULSE table set to ADD.
   Its value is added on every tick.
3. Lower the value for a slower sweep, or raise TICKS for a wider one.

## Adding vibrato to a lead

To make the pitch waver after a note starts:

1. Give the sound a driver, then set VIBRATO to about 20 cents.
2. Click MORE and set VIB DELAY to 15.
   At 50 HZ the vibrato waits 300 ms.
3. Set VIB SPEED.
   A smaller number is a faster vibrato.

## Locking the driver to the tempo

To keep an arpeggio in time with the song:

1. Set RATE to SYNC.
   A 16TH appears beside it.
2. Set A 16TH to the ticks in a sixteenth note, for example 6.
3. Set the rows of the ARP table to 6 ticks.
   Each note now lasts a sixteenth at any tempo.

## The parts of the page

### The top bar

Place: across the top, after the page's name.

The back arrow returns to SOUND. STARTS writes a whole driver: CHORD ARP, MINOR ARP, OCTAVE BOUNCE, S84 DRUM, S84 KICK, PWM SWEEP, FILTER PLUCK, FILTER SWEEP or VIBRATO. Hold AUDITION to hear a note with the tables running, and let go to hear its release. REMOVE takes the driver off the sound.

Commands: [`drv.preset`](cmd-chip.md#drv-preset), [`sound.audition`](cmd-sound.md#sound-audition), [`drv.remove`](cmd-chip.md#drv-remove).

### No driver yet

Place: the middle of the page, when the sound has no driver.

ADD A DRIVER gives the sound four empty tables. STARTS, in the top bar, gives it tables that are already filled.

Commands: [`drv.add`](cmd-chip.md#drv-add).

### A table's tools

Place: the top of each of the four tables.

The first button adds a row after the chosen one. LOOP adds a row that jumps back, END adds one that stops the table, and the bin deletes the chosen row. TO sets what the table drives: A to D, or ALL. ARP always moves the whole note, and FILTER the filter of the sound.

Commands: [`drv.row.add`](cmd-chip.md#drv-row-add), [`drv.row.del`](cmd-chip.md#drv-row-del), [`drv.ops`](cmd-chip.md#drv-ops).

### The picture

Place: under each table's tools.

The values of the table over its ticks. The first pass is bright and the rounds after a LOOP are fainter. A LOOP is drawn as an arrow back and an END as a bar. Click a part of the picture to choose its row.

Commands: [`drv.row.sel`](cmd-chip.md#drv-row-sel).

### The rows

Place: the lower part of each table.

The column # is the number of the row. TICKS is how long it lasts, 1 to 64, normally 1. The value comes next. Turn the wheel over a long table to scroll it. CLEAR empties the table.

Commands: [`drv.row.value`](cmd-chip.md#drv-row-value), [`drv.row.flag`](cmd-chip.md#drv-row-flag), [`drv.scroll`](cmd-chip.md#drv-scroll), [`drv.clear`](cmd-chip.md#drv-clear).

### The values of a row

Place: the third column, and those after it.

ARP: REL is semitones from the note, -48 to 48, and NOTE a fixed key. WAVE: a wave or KEEP, with S (sync), R (ring), T (hold silent) and M (mute). PULSE: SET a width, 0 to 4095, or ADD -512 to 512 each tick. FILTER: SET a cutoff, 0 to 127, or ADD -32 to 32, and a resonance or KEEP.

### Rate and speed

Place: the bottom left.

RATE is how many ticks there are in a second: 50 HZ, 60 HZ, 2X (100), 4X (200) or SYNC, which follows the tempo. It is normally 50 HZ. With SYNC, A 16TH sets the ticks in a sixteenth note, 1 to 24, normally 6. SPEED makes every tick shorter or longer: 25 to 400%, normally 100.

Commands: [`drv.value`](cmd-chip.md#drv-value).

### Vibrato, glide and chord

Place: the bottom, with more under MORE.

VIBRATO is 0 to 400 cents, VIB SPEED 2 to 64 ticks a round, normally 8, and VIB DELAY 0 to 255 ticks. PORTA slides between notes, 0 to 400 cents a tick. RESTART ends the last note 0 to 3 ticks early. CHORD plays held notes in turn on one voice, 1 to 8 ticks each, or OFF. DIGI 4 BIT plays the sound in 16 levels.

### Chip tricks

Place: the bottom right, under MORE.

A line for each operator, A to D. SYNC FROM starts it again each time the chosen operator completes a cycle, which gives a hard, vocal tone. RING FROM turns its sign over with the chosen operator, which gives a metallic one. Both are normally OFF.

Commands: [`op.trick`](cmd-op.md#op-trick).

## Related topics

- [The sound of a track](../sound.md)
- [Chip sounds and the music driver](../chips.md)
- [Modulation](../modulation.md)
- [Models of instruments](../models.md)
- [The SOUND page](page-sound.md)
- [The CHIP page](page-chip.md)
