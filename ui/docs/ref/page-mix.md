# The MIX page

<!-- reference -->

On touch, open INSERTS. The top card names the track, pad or group and the effect you are editing. Tap the name to switch tracks, groups or pads. Tap the green signal button to hear that strip without the effect. Tap again to bring it back. Mute and Solo beside it control the named strip.,Each track has a strip, and the sound runs down it from top to bottom: in through the converter (DAC), through up to three INSERTS, the EQ, the TRIM, the pan and LEVEL, then out by the SENDS and on to the master or a GROUP.,Every value on a strip is a bar. Drag it, or turn the mouse wheel over it. While RECORD is on, a move of a bar is written into the pattern as a lane, so the mix can change as the song plays. MOVES, on PERFORM, sets how a move is recorded and played back.,The master strip stands at the right end of the row of strips. Under the strips is the editor for the insert you picked; beside it are the master EQ and the listening tools. Down the right side are the DSP-88's three effects, A, B and C. MORE on the master strip opens what is set once a song: the converter, gain match, mono bass, the limiter, tape, dither and latency.,The readouts on the master strip show S (loudness now), I (loudness since you pressed PLAY), TP (the true peak) and LIM (how much the limiter is taking off). TP and LIM turn amber when they run hot.,Try a drum pad as the SIDECHAIN for a compressor or gate. The amber frame marks the track it listens to. Raise LOW CUT to keep deep hits from triggering the effect. The track itself keeps its bass. On a vocoder, the source is called VOICE.

## Find out why a track went quiet

To do this:

1. Look above the pan control. MUTED means the crossed speaker is on. Press it to unmute.
2. OUT OF SOLO or LEFT OUT means headphones are on elsewhere. Press this track's headphones to listen alongside the others.
3. BUS SOLO means its group is soloed. BUS MUTED or BUS OFF means its output is off. Follow TO at the foot of the strip to find that group.
4. If you hear only an echo, check the group mute. A track can send sound to an effect even while its group is muted.

## Get a quick mix

To do this:

1. Set each track's ROLE if AUTO has it wrong.
2. Press SMART MIX at the top right.
3. Read the report; hold the pointer over a change to see why.
4. Press UNDO in the report if you do not like it, or CLOSE to keep it.

## Add reverb to a track

To do this:

1. Find the effect (A, B or C) on the right that is a reverb, or pick one in its type.
2. On the track's strip, drag that effect's send bar up.
3. Raise TO MIX on the reverb. How far away does the track sound now?

## Send an echo into a hall

To do this:

1. Put ECHO in A and HALL in C. Turn B off. Set TO MIX halfway up on A and C.
2. Raise send A on a track with gaps. Listen for the separate repeats.
3. Raise FEED A INTO C HALL. Listen to the space between repeats.
4. Take TO MIX on A down to zero. Can you still hear the echoes through the hall?
5. Move C above A. The feed is now idle. Move it back to hear the same setting again.

## Leave just the echo

To do this:

1. Play a track with gaps between sounds. Choose ECHO for A and set TO MIX halfway up.
2. On the track, raise send A until you hear each sound answer itself.
3. With the arrow below the bar (POST), turn LEV down to zero. Wait for the last echo to fade.
4. Press the arrow beside A. It turns amber (PRE). Can you hear the echoes without the original sound?
5. Bring LEV back up slowly. Where does the original sound seem to sit in the room?

## Put a compressor on a track

To do this:

1. Click the empty + slot under INSERTS on the track's strip.
2. In the insert editor below, set TYPE to COMPRESSOR.
3. Set its settings and MIX; use BYPASS to hear it on and off.

## Group the drums and bass

To do this:

1. Press GROUP in the header.
2. On each track's strip, set TO at the foot to the new group.
3. Use the group's LEV, inserts and EQ to treat them as one.

## Compare two mixes

To do this:

1. Play a passage with a melody and drums. Press MIX B to start with two identical mixes.
2. Lower the drums a little. Can you hear the end of each melody note?
3. Switch between A and B. Which mix keeps the beat moving?
4. Press KEEP to keep the mix you hear and discard the other. Opening another song ends the comparison.

## Check the mix in mono

To do this:

1. Listen for a sound that stretches across both speakers. Watch MID and SIDE as it comes in.
2. Press MONO. Does the sound move to the centre or almost vanish? Try this when PHASE goes below zero.
3. Press MONO again to go back to stereo.

## Areas and controls

### THE HEADER

the top of the page, at the right.

SMART MIX sets each track's level, pan, EQ and sends by its role, in one step. FLAT MIX sets every track to level 80, centred, with no sends (it asks first). GROUP adds a group bus; it shows while there is room for one (two at most).

See also: [`mix.smart`](cmd-mix.md#mix-smart), [`mix.flat`](cmd-mix.md#mix-flat), [`group.add`](cmd-track.md#group-add).

### THE STAGE

STAGE, the second view.

STAGE puts every track on one stage: LEFT-RIGHT its pan, NEAR-FAR its level (up is nearer), DRY-WET its send A. Press a track's point to choose it; drag it. Points that overlap fan out under the pointer. A track PLACE puts is the same point there. REC, then a drag, makes its automation, one round a pattern; WANDER makes a drift around it. The faders under it set each exactly.

See also: [`mix.view`](cmd-mix.md#mix-view), [`mix.path`](cmd-mix.md#mix-path), [`mix.wander`](cmd-mix.md#mix-wander).

### THE STRIPS

the row across the page.

Click a track name to select it. Double-click to rename it. ROLE tells SMART MIX what the track plays. AUTO shows its guess. The slashed circle beside ROLE inverts the track's polarity. Try it on one of two similar sounds. Does the bass get stronger or disappear? The menu at the foot sends the track to MASTER or a GROUP.

See also: [`mix.scroll`](cmd-mix.md#mix-scroll), [`track.role`](cmd-track.md#track-role), [`track.phase`](cmd-track.md#track-phase), [`track.out`](cmd-track.md#track-out), [`mix.pads`](cmd-mix.md#mix-pads).

### INSERTS

the three slots near the top of each strip.

Up to three effects in a row on the track, run top to bottom. Click the empty slot marked + to add one, or click a slot to edit it below. Drag a slot to another place or another strip to move it; hold Alt as you drop to copy it. Right-click a slot to remove, move or copy it.

See also: [`mix.slot`](cmd-mix.md#mix-slot), [`insert.add`](cmd-insert.md#insert-add), [`insert.move`](cmd-insert.md#insert-move), [`insert.copy`](cmd-insert.md#insert-copy).

### EQ, LEVEL AND SENDS

the middle and lower part of each strip.

LC cuts low notes. LO, MID and HI shape the tone. MF sets the middle frequency. TRIM shows five bands from SUB to AIR. W sets stereo width (0 mono, 100 unchanged, 200 wide). LEV sets the level. Sends A, B and C feed effects. An arrow below the bar follows the level (POST). An amber arrow above it keeps sending as you fade (PRE).

See also: [`track.eqCut`](cmd-track.md#track-eqcut), [`track.pan`](cmd-track.md#track-pan), [`track.width`](cmd-track.md#track-width), [`track.level`](cmd-track.md#track-level), [`track.send`](cmd-track.md#track-send), [`track.sendPre`](cmd-track.md#track-sendpre).

### THE EQ BY BAND

a script's line (THE CONSOLE, SPL), not a knob.

STRIP EQ sets one band of a track's EQ to a tenth: the low shelf's gain and corner, the mid's gain, frequency and width, the high shelf's gain and corner, each 0 to 127 (64 flat for a gain). The corners and the width have no knob on the strip; the mixer's suggestions set them, and a song written in SPL.

See also: [`track.eq`](cmd-track.md#track-eq).

### PAD STRIPS

after a DRUMS track's strip, when opened.

Choose a drum in NOTES. On touch, open MIX and tap PADS to adjust that drum. On the large display, click the arrow beside the drum track name to see all eight strips. Each drum has its own level, pan, EQ, sends and one insert. The track controls the whole kit. MUTE and SOLO affect every section. To drop a drum from just one scene, use its pad in ARRANGE.

See also: [`pad.select`](cmd-drum.md#pad-select), [`pad.eqOn`](cmd-drum.md#pad-eqon), [`pad.eq`](cmd-drum.md#pad-eq), [`pad.pan`](cmd-drum.md#pad-pan), [`pad.level`](cmd-drum.md#pad-level), [`pad.send`](cmd-drum.md#pad-send), [`pad.sendPre`](cmd-drum.md#pad-sendpre), [`pad.reset`](cmd-drum.md#pad-reset).

### GROUP STRIPS

after the track strips, before the master.

Click the input count below a group name or tap TRACKS in GROUPS. Pick a track to route it through the group. Pick it again to return it to MASTER. Each track has one output. Double-click the group name to rename it. Mute cuts the group output while track sends can still feed effects. Removing a group returns its tracks to MASTER.

See also: [`group.select`](cmd-track.md#group-select), [`group.rename`](cmd-track.md#group-rename), [`group.remove`](cmd-track.md#group-remove), [`group.eqOn`](cmd-track.md#group-eqon), [`group.eq`](cmd-track.md#group-eq), [`group.pan`](cmd-track.md#group-pan), [`group.level`](cmd-track.md#group-level), [`group.send`](cmd-track.md#group-send).

### MASTER

the strip at the right end of the row.

GAIN MATCH steadies the level when you change drive or resonance. Use the gain beside it to adjust the whole mix. MONO BASS centres sounds below the frequency you set. Higher sounds keep their stereo positions. To check the whole mix in mono, use MONO under LISTEN instead.

See also: [`song.master`](cmd-song.md#song-master), [`mix.comp`](cmd-mix.md#mix-comp), [`mix.gain`](cmd-mix.md#mix-gain), [`mix.monoBass`](cmd-mix.md#mix-monobass), [`mix.monoHz`](cmd-mix.md#mix-monohz).

### LISTEN TO THE OUTPUT

below MONO BASS on the master strip.

GLUE gently compresses the mix. LIMITER catches peaks before TAPE adds colour. Watch GR to see how much the limiter turns down a peak. To hear DITHER, lower BITS to 8 and let a sound fade. Switch DITHER off and on. Listen for the rough edge of the fade to give way to soft noise. At 16 bits the switch has no effect.

See also: [`mix.glue`](cmd-mix.md#mix-glue), [`mix.limiter`](cmd-mix.md#mix-limiter), [`mix.ceiling`](cmd-mix.md#mix-ceiling), [`mix.tape`](cmd-mix.md#mix-tape), [`mix.dither`](cmd-mix.md#mix-dither), [`mix.bits`](cmd-mix.md#mix-bits).

### THE INSERT EDITOR

under the strips, at the left.

Choose an insert tab. A line through the box means the effect is on. A line over it means bypass. Click to compare. MIX blends dry and processed sound. The arrows change the order. For an SPL effect, choose a second track under INPUT B. B UNUSED means the effect ignores it. The mixer remembers your choice when you switch effects.

See also: [`insert.type`](cmd-insert.md#insert-type), [`insert.bypass`](cmd-insert.md#insert-bypass), [`insert.remove`](cmd-insert.md#insert-remove), [`insert.mix`](cmd-insert.md#insert-mix), [`insert.param`](cmd-insert.md#insert-param), [`insert.gate`](cmd-insert.md#insert-gate), [`insert.key`](cmd-insert.md#insert-key), [`insert.keyHp`](cmd-insert.md#insert-keyhp).

### THE PICTURE

the insert editor, at its left, for an effect that has one.

Most effects show what they do: an echo's repeats on the beat grid, a filter's curve, a drive's bend, a tremolo's swell, a widener's spread. Drag the point on the drawing. Across and up change the settings it names, and the drawing follows. One drag is one undo. The other settings sit beside it. EXPAND, at its corner, opens the effect's cube with its picture beside it.

### THE SETTING CUBE

the insert editor, at its left, or behind EXPAND.

An effect's three main settings are one point. An effect with no picture shows it in place; one with a picture keeps it behind EXPAND, the picture large beside it, drawn where the point is. Each axis counts as you hear it: octaves for a cutoff, decibels for a gain. REC records a drag as the effect's automation, one loop of the pattern. WANDER drifts it. Drop a path from PATHS to play it.

See also: [`insert.path`](cmd-insert.md#insert-path), [`insert.wander`](cmd-insert.md#insert-wander), [`insert.lay`](cmd-insert.md#insert-lay).

### A USER INSERT

the insert editor, with a USER insert in front.

Run Tremolo from Effects in Script. Add a USER insert in Mix. Pick TREMOLO beside USER, or under DESIGN on touch. Raise Depth and listen for a pulse. Lower MIX to bring back the steady sound. Switching designs resets the knobs and keeps MIX and bypass. Undo restores your settings. DRY passes sound through. The pencil opens the SPL source.

See also: [`insert.prog`](cmd-insert.md#insert-prog).

### TAPE LOOP

the insert editor, with a tape loop insert.

LOOP sets the length of one turn of the tape, from 1/16 to 1 BAR. The loop takes up to one bar, less at a slow tempo. Choose FREE MS to set the time by hand with the knob beside it. Try a short loop, then a long one, and listen to how soon the sound comes round again.

See also: [`insert.duration`](cmd-insert.md#insert-duration).

### FIR ECHO

the insert editor, with a FIR ECHO insert.

An early-90s console chip's echo. DELAY in 16 ms steps to 240 ms, FEEDBACK, LEVEL, and INVERT for a wide right side. The echo returns through eight taps of filter, heard and fed back. MODE picks the taps: CLEAR, DARK, WARM, THIN, HOLLOW, or OWN. TAPS sets each, -128 to 127; moving one makes them OWN.

See also: [`insert.fir`](cmd-insert.md#insert-fir).

### MASTER EQ, LISTEN

under the strips, beside the insert editor.

Use EQ to shape the whole mix. MONO lets you check the balance on one speaker without changing the song. MID measures the sum of left and right. SIDE measures their difference. When PHASE falls below zero, listen for parts that fade in mono. To compare two balances, press MIX B, make a change and switch between MIX A and MIX B. KEEP discards the other mix.

See also: [`mix.eqOn`](cmd-mix.md#mix-eqon), [`mix.eq`](cmd-mix.md#mix-eq), [`mix.mono`](cmd-mix.md#mix-mono), [`mix.ab`](cmd-mix.md#mix-ab), [`mix.abForget`](cmd-mix.md#mix-abforget).

### LATENCY

the master strip, under MORE.

Some inserts take time to process sound. Look beside INSERTS for the delay in milliseconds. The two pulses on PDC stand for delay compensation. Turn it on to line up the tracks, groups, sends and sidechains. Turn it off to hear the timing differences. LATENCY on the master includes the limiter's delay.

See also: [`mix.pdc`](cmd-mix.md#mix-pdc).

### THE SMART MIX REPORT

under the strips, after SMART MIX.

What SMART MIX changed, track by track, and the loudness before and after. Hold the pointer over a change to read why it was made. UNDO takes back every SMART MIX change; CLOSE, or a click outside the report, puts the insert editor back.

See also: [`mix.smartUndo`](cmd-mix.md#mix-smartundo), [`mix.smartClose`](cmd-mix.md#mix-smartclose).

### MOVES

PERFORM, beside the rows.

How a move of a bar is recorded and played back. The setting lives on PERFORM; MIX follows it.

### CHAIN

the bar over the effects.

Read down the stack, or left to right on touch. Drag a title to preview the new order and release to hear it. The arrows move one place. A track sent to B still goes to B. REVERB LAST moves the reverbs to the end and keeps the other effects in order. REV C changes SHIMMER and ENSEMBLE. DSP shows how busy the chip is.

See also: [`fx.reverbLast`](cmd-mix.md#fx-reverblast), [`machine.dsp`](cmd-view.md#machine-dsp).

### EFFECTS A, B AND C

down the right side.

TO MIX sets the return level. FEED sends sound to the next active effect, even with TO MIX at zero. A double arrow skips an empty slot. On touch, select a letter to see its destination. IDLE means the feed setting is saved until both a source and a later effect are on. SYNC locks timing to the beat. INIT turns the slot off.

See also: [`fx.type`](cmd-mix.md#fx-type), [`fx.init`](cmd-mix.md#fx-init), [`fx.ret`](cmd-mix.md#fx-ret), [`fx.sync`](cmd-mix.md#fx-sync), [`fx.div`](cmd-mix.md#fx-div), [`fx.param`](cmd-mix.md#fx-param), [`fx.feed`](cmd-mix.md#fx-feed), [`fx.order`](cmd-mix.md#fx-order).

### KEY ZONES

the piano button under OCT: the MIDI page's ZONES tab.

Which track a key plays. ADD ZONE gives a track keys LOW to HIGH (typed, or LEARN and press one): zones side by side split the keyboard, over the same keys they layer. CH: its channel; VEL: velocities taken; TR: transpose; PEDAL: sustain reaches it; THRU: a port its keys go out on. A key no zone takes plays the selected track. WEB MIDI listens to a keyboard on the computer.

See also: [`go.zones`](cmd-view.md#go-zones), [`zone.add`](cmd-track.md#zone-add), [`zone.remove`](cmd-track.md#zone-remove), [`zone.clear`](cmd-track.md#zone-clear), [`zone.track`](cmd-track.md#zone-track), [`zone.lo`](cmd-track.md#zone-lo), [`zone.hi`](cmd-track.md#zone-hi), [`zone.learn`](cmd-track.md#zone-learn).

### MIDI OUT

the MIDI page's OUT tab.

Other gear plays a track. OUT sends what the track plays, mangles, chords and follow included, to a port, A to D, on CH. LOCAL off: only the gear plays it. Velocity, length, bend, the mod wheel and the LEVEL, PAN, CUTOFF, RES, DECAY and SEND lanes go too. In a browser each port is a DEVICE; in the plugin every port is its MIDI out, for the host to route. OFFSET MS moves a port later or earlier.

See also: [`track.midiPort`](cmd-track.md#track-midiport), [`track.midiOutCh`](cmd-track.md#track-midioutch), [`track.midiLocal`](cmd-track.md#track-midilocal), [`midi.port`](cmd-track.md#midi-port), [`midi.offset`](cmd-track.md#midi-offset).

### CLOCK

the MIDI page's CLOCK tab.

Keep time with other gear. SOURCE: INTERNAL, the machine's own tempo; MIDI, another machine's clock from INPUT (a browser); HOST, the host's tempo and place (the plugin). LOCK lights when the clock in is steady, with its tempo. CLOCK OUT sends the clock, start, stop, continue and the song position to a port as the transport moves.

See also: [`midi.source`](cmd-track.md#midi-source), [`midi.clockIn`](cmd-track.md#midi-clockin), [`midi.clock`](cmd-track.md#midi-clock).

### PLACE

PLACE in the header opens its page.

The stage: a cube of where a track sits. Round the head is AZIMUTH, DISTANCE is how far, HEIGHT how high; the others are named places. Drag the point: an OFF track goes on PHONES. WANDER sends it round your head once a pattern; REC, or Cmd and a drag, makes your gesture its motion, as lanes. STILL stops it. DOPPLER bends a moving track, AIR dulls a far one, LED FILTER the whole output.

See also: [`go.place`](cmd-view.md#go-place), [`place.render`](cmd-arrange.md#place-render), [`place.value`](cmd-arrange.md#place-value), [`place.doppler`](cmd-arrange.md#place-doppler), [`place.air`](cmd-arrange.md#place-air), [`place.reset`](cmd-arrange.md#place-reset), [`place.orbit`](cmd-arrange.md#place-orbit), [`place.path`](cmd-arrange.md#place-path).
