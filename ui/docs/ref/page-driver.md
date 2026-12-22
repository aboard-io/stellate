# The DRIVER page

<!-- reference -->

A driver belongs to one sound: the track's sound, or on a drum track the pad picked. It runs every time a note of that sound plays. You reach this page from SOUND, and the SOUND button at the top takes you back.,The driver is four tables side by side: ARP, WAVE, PULSE and FILTER. Each is a list of rows, and each row lasts a number of ticks. As a note plays, each table steps down its rows, so a note can change pitch, wave, pulse width or cutoff many times a second. A LOOP row sends a table back to an earlier row; an END row stops it and holds the last.,Above each table's rows is a picture of what it does over time: the ARP as a staircase of notes, the WAVE as the waves it sets, the PULSE narrowing and widening, the FILTER as the cutoff's curve. While a note sounds, the row it is on is lit in amber in both.,Without a driver a sound plays exactly as it did before. Taking the driver off brings it back as it was.

## Fake a chord with a fast arp

To do this:

1. On SOUND, open the DRIVER.
2. Open STARTS and choose CHORD ARP (or MINOR ARP).
3. Hold AUDITION to hear one voice play the whole chord.
4. Change a row's value in the ARP table to change the chord.

## Build an arp by hand

To do this:

1. Press ADD A DRIVER.
2. In the ARP table, add three rows of 1 tick: 0, 4 and 7.
3. Add a LOOP and set it to go back to row 00.
4. Hold AUDITION to hear it.

## Make a drum from waves

To do this:

1. Open STARTS and choose S84 DRUM or S84 KICK.
2. Look at the WAVE table: a noise for the hit, then a tone.
3. Change the TICKS of the first rows to make the hit longer or shorter.

## Sweep a pulse or a filter

To do this:

1. Open STARTS and choose PWM SWEEP or FILTER SWEEP.
2. Set a row to ADD to move the value a little every tick.
3. Make its TICKS longer for a slower sweep.

## Add vibrato to a lead

To do this:

1. Give the sound a driver, then set VIBRATO to how far it bends, in cents.
2. Set VIB SPEED for how fast, and VIB DELAY for how long before it starts.

## Areas and controls

### THE TOP BAR

across the top, after the page's name.

The sound's name, then STARTS, which sets the whole driver from a program (CHORD ARP, S84 DRUM, PWM SWEEP, FILTER PLUCK, VIBRATO and more). Hold AUDITION to hear a note with the tables running; let go to hear its release. REMOVE takes the driver off. SOUND goes back to the sound.

See also: [`drv.preset`](cmd-chip.md#drv-preset), [`sound.audition`](cmd-sound.md#sound-audition), [`drv.remove`](cmd-chip.md#drv-remove).

### NO DRIVER YET

the middle of the page, when the sound has no driver.

ADD A DRIVER gives the sound four empty tables. START FROM A PRESET fills them from a program instead.

See also: [`drv.add`](cmd-chip.md#drv-add).

### A TABLE'S TOOLS

the top of each of the four tables.

Four buttons: add a row after the one picked, add a LOOP, add an END, and delete the row picked. Under them, what the table drives. ARP moves the whole note and FILTER the sound's filter. WAVE and PULSE drive the operators you light, A to D, or ALL of those they can.

See also: [`drv.row.add`](cmd-chip.md#drv-row-add), [`drv.row.del`](cmd-chip.md#drv-row-del), [`drv.ops`](cmd-chip.md#drv-ops).

### THE PICTURE

under each table's tools.

What the table does over its ticks, its first time through bright and the rounds after its loop fainter. A LOOP shows as an arrow back, an END as a bar. Click a stretch of the picture to pick its row.

See also: [`drv.row.sel`](cmd-chip.md#drv-row-sel).

### THE ROWS

the lower part of each table.

A row each line: its number, its TICKS, then its value. ARP rows are REL (semitones over the note) or NOTE (a note of its own). PULSE and FILTER rows SET a value or ADD to it every tick; FILTER rows also set the resonance. WAVE rows pick a wave, with flags S (sync), R (ring), T (test) and M (mute). CLEAR empties the table.

See also: [`drv.row.value`](cmd-chip.md#drv-row-value), [`drv.row.flag`](cmd-chip.md#drv-row-flag), [`drv.scroll`](cmd-chip.md#drv-scroll), [`drv.clear`](cmd-chip.md#drv-clear).

### TICKS, VIBRATO, GLIDE, TRICKS

the bottom left.

RATE is the ticks a second (50 HZ, 60 HZ, 2X, 4X, or SYNC with the tempo, A 16TH ticks to a sixteenth note); SPEED makes every tick faster or slower. VIBRATO, VIB SPEED and VIB DELAY; PORTA slides between notes; RESTART lets the note before go a few ticks early; CHORD plays notes struck together on one voice, in turn; DIGI 4 BIT plays it in sixteen levels, the old sample trick.

See also: [`drv.value`](cmd-chip.md#drv-value).

### CHIP TRICKS

the bottom right.

A line for each operator, A to D. SYNC FROM restarts it each time the operator chosen comes round. RING FROM flips its sign with the operator chosen, the STELLATE 84 way.

See also: [`op.trick`](cmd-op.md#op-trick).
