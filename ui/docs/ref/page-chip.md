# The CHIP page

<!-- reference -->

CHIP plays a sound the way the old 8-bit and 16-bit sound chips did: macros a tick at a time, and chip voices.

A chip belongs to one sound: the track's sound, or on a drum track the pad picked. You reach this page from SOUND, and the SOUND button at the top takes you back.

The MACROS are five lists of values, one value a tick: ARP, PITCH, VOL, DUTY and NOISE. As a note plays, each steps along its list. A loop point sends it back; a release point holds it there until the key is let go.

The CHIP VOICES make an operator sound like a chip's channel: a pulse at four duties, a stepped triangle, a wave drawn in 32 steps, the noise, or the buzzer. Without a chip the sound plays as before.

## Fake a chord with a fast arp

To do this:

1. On SOUND, open CHIP.
2. Open STARTS and choose MAJOR ARP.
3. Hold AUDITION to hear one voice play the chord.
4. Draw other bars in ARP to change the chord.

## Make a chip snare

To do this:

1. Open STARTS and choose NOISE SNARE.
2. Look at NOISE: noise for the first ticks, then the tone.
3. Draw VOL lower at the end for a shorter hit.

## Hold a note at the release point

To do this:

1. Pick VOL and draw a fall over a few ticks.
2. Set REL to the tick it should wait on.
3. Hold AUDITION: it waits there, and falls when you let go.

## The parts of the page

### The top bar

Place: across the top, after the page's name.

The sound's name, then STARTS, which sets the whole chip from a program (MAJOR ARP, DUTY SWEEP, NOISE SNARE, BUZZ BASS and more). Hold AUDITION to hear a note; let go to hear its release. REMOVE takes the chip off. SOUND goes back.

Commands: [`chip.start`](cmd-chip.md#chip-start), [`chip.remove`](cmd-chip.md#chip-remove).

### No chip yet

Place: the middle of the page, when the sound has no chip.

ADD A CHIP gives the sound empty macros and no chip voices. STARTS fills them from a program instead.

Commands: [`chip.add`](cmd-chip.md#chip-add).

### Macros

Place: the large panel at the left.

A tab for each macro. The one picked is drawn as bars, a tick each: drag across them to draw. The arrow along the top is the loop; the white bar is the release point. The tick a note is on is lit amber. + and - add or drop a tick at the end; CLEAR empties it. A script writes one with chip.set.

Commands: [`chip.mac`](cmd-chip.md#chip-mac), [`chip.bar`](cmd-chip.md#chip-bar), [`chip.tick`](cmd-chip.md#chip-tick), [`chip.clear`](cmd-chip.md#chip-clear), [`chip.set`](cmd-chip.md#chip-set).

### Cube

Place: the last macro tab.

CUBE, CUBE Y and CUBE Z are one path through the sound's cube, a tick a place: where its cube oscillators stand, tick by tick. Click in the cube to add a tick after the one chosen, drag a place, Delete drops it; LOOP and REL go on all three. The newest tick is the point: REC takes a drag of it as ticks, WANDER walks sixteen. MORE shows the three as bars.

Commands: [`chip.place`](cmd-chip.md#chip-place), [`chip.unplace`](cmd-chip.md#chip-unplace), [`chip.record`](cmd-chip.md#chip-record), [`chip.wander`](cmd-chip.md#chip-wander).

### Loop, rel, mode

Place: under the bars.

LOOP is the tick the macro goes back to at its end (OFF: the last value holds). REL is the release point: a held note waits there, or loops back to LOOP if it comes first; let go, the macro goes on. ARP is REL (semitones) or FIXED (a note); PITCH ADDs cents each tick or SETs them.

Commands: [`chip.point`](cmd-chip.md#chip-point), [`chip.mode`](cmd-chip.md#chip-mode).

### Voices

Place: the panel at the right.

On SOUND, CHIP is a kind of operator. A voice for each operator, A to D: OFF plays it as ever; PULSE, TRI, WAVE, NOISE or BUZZ make it a chip channel with a 4-bit level. CLOCK sets the period register: high notes go out of tune as on the chips. MIX CONSOLE squeezes the voices together. RATE is the ticks a second. BUS puts the track on the CONSOLE bus, mixed with the others there.

Commands: [`chip.voice`](cmd-chip.md#chip-voice), [`chip.op`](cmd-chip.md#chip-op), [`chip.value`](cmd-chip.md#chip-value), [`chip.bus`](cmd-chip.md#chip-bus).

### Wave ram

Place: the bottom left.

Up to eight waves of 32 steps, 0 to 15. Drag across the bars to draw the one shown; + adds a copy. A WAVE voice plays wave 0, or the one the DUTY macro names each tick. On SOUND an oscillator's shape menu offers CHIP RAM: these waves as a cube's frames. CUBE, under MORE, reads cubes MIXED or STEPPED (on a frame, never between two).

Commands: [`chip.wave`](cmd-chip.md#chip-wave), [`chip.wram`](cmd-chip.md#chip-wram).

### Buzzer

Place: the bottom right.

A BUZZ voice plays an envelope over and over, fast enough to be the wave. SHAPE picks it (the saws and triangles repeat, the others run once and hold). RATIO sets its period against the note. SQUARE gates it with a square at the note plus SEMI.

Commands: [`chip.ratio`](cmd-chip.md#chip-ratio).
