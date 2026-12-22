# The MIX page

<!-- reference -->

MIX is the page where the tracks are balanced and joined into one stereo sound. Each track has a strip with its inserts, tone, place, level and sends. The three effects, the insert editor and the master are on the same page.

Sound goes down a strip from the top: up to three inserts, the EQ, the width and pan, and the level. An insert changes the whole sound of the track. A send copies part of it to one of three effects that all the tracks share.

The output of each strip goes to the master, or first to a group. A group is a strip that several tracks go through, so that one fader or one compressor acts on all of them.

LEVEL, the first view, shows the strips. STAGE, the second, shows the tracks as points in a room. PLACE opens a page that puts a track around the head. ZONES opens a page for keyboards and other MIDI gear.

The mix belongs to the song and is the same in every section. To change it over time, draw a lane on NOTES or automation on ARRANGE.

## Balancing the tracks

To set the levels of a song by hand:

1. Click FLAT MIX and confirm.
   Every track is at level 80, in the centre.
2. Press PLAY and lower LEV on every track but the drums and the bass.
3. Raise the others one at a time until you hear each clearly.
4. Set PAN on the tracks that hide each other, to opposite sides.
5. Watch GR on the master.
   If it moves all the time, lower OUT.

## Getting a quick mix

To let the program make a first mix:

1. Set the ROLE of each track where AUTO has the wrong one.
2. Click SMART MIX.
   The levels, pans, EQ and sends change, and a report opens.
3. Hold the pointer over a change to read the reason.
4. Click CLOSE to keep the mix, or UNDO to go back.

## Adding reverb to a track

To put a track in a room:

1. Set the type of effect C to a reverb, such as HALL.
2. Raise send C on the strip of the track to about 30.
   The track moves back into the room.
3. Set TO MIX on the effect for the amount of reverb in the whole mix.
4. Raise send C on other tracks.
   They share the same room.

## Sending an echo into a reverb

To join two effects:

1. Set effect A to ECHO and effect C to HALL.
2. Raise send A on a track.
   The echo repeats it.
3. Raise FEED on effect A.
   The repeats now go into the hall as well.
4. Lower TO MIX on A to 0 to hear the hall alone.

## Putting a compressor on a track

To make a track more even:

1. Click + in the first slot of the strip.
2. Set TYPE to COMPRESSOR in the editor below.
3. Lower the threshold until the loudest notes are held back.
4. Click the bypass button to compare.

## Making the bass give way to the kick

To use a sidechain:

1. Put a COMPRESSOR on the bass track.
2. Set SIDECHAIN to the drum track.
   The bass now drops each time the drums play.
3. Set the release of the compressor so that the bass returns before the next beat.

## Grouping tracks

To treat the drums and the bass as one:

1. Click GROUP.
   A new strip appears before the master.
2. Click the count under its name and pick the two tracks.
3. Set LEV on the group.
   Both tracks move together.
4. Add an insert to the group to join their sound.

## Comparing two mixes

To try a change and keep the better one:

1. Click MIX B.
   It starts as a copy of the mix you have.
2. Change what you want to try.
3. Click MIX A and MIX B in turn to compare.
4. Click KEEP while the better one plays.
   The other is dropped.

## Checking the mix in mono

To hear the song as one loudspeaker plays it:

1. Click MONO under LISTEN.
   The song itself does not change.
2. Listen for parts that become quiet.
   PHASE is below 0 while they play.
3. Lower W on those tracks, or turn over the polarity of one.
4. Click MONO again to return to stereo.

## Splitting the keyboard

To play a bass and a lead from one keyboard:

1. Click the piano button by the keyboard and choose ZONES.
2. Click ADD ZONE, set its track to the bass, and set HIGH to 59.
3. Click ADD ZONE again, set the track to the lead, and set LOW to 60.
4. Play.
   The keys below middle C sound the bass and the others the lead.

## The parts of the page

### The header

Place: the top of the page.

LEVEL and STAGE choose the view. SMART MIX sets the level, pan, EQ and sends of every track from its ROLE, in one undo step. FLAT MIX sets every track to level 80, in the centre, with no sends. It asks first. GROUP adds a group, two at most. PLACE opens the page of that name.

Commands: [`mix.smart`](cmd-mix.md#mix-smart), [`mix.flat`](cmd-mix.md#mix-flat), [`group.add`](cmd-track.md#group-add).

### The stage

Place: STAGE, the second view.

Each track is a point. LEFT-RIGHT is its pan, NEAR-FAR its level and DRY-WET its send A. Drag a point to change all three. Points that overlap spread out under the pointer. REC, then a drag, records a move that repeats with the pattern. WANDER makes a slow drift. The faders below set each value exactly.

Commands: [`mix.view`](cmd-mix.md#mix-view), [`mix.path`](cmd-mix.md#mix-path), [`mix.wander`](cmd-mix.md#mix-wander).

### The strips

Place: the row across the page.

Click a name to select the track and double-click it to rename it. ROLE tells SMART MIX what the track plays: AUTO, DRUMS, BASS, LEAD, VOICE, PAD, KEYS or OTHER. The crossed circle turns the polarity over, for two sounds that cancel each other. TO, at the foot, sends the strip to MASTER or a group.

Commands: [`mix.scroll`](cmd-mix.md#mix-scroll), [`track.role`](cmd-track.md#track-role), [`track.phase`](cmd-track.md#track-phase), [`track.out`](cmd-track.md#track-out), [`mix.pads`](cmd-mix.md#mix-pads).

### Inserts

Place: the three slots near the top of each strip.

Up to three effects in a row, which run from top to bottom. Click + to add one. Click a slot to edit it below. Drag a slot to move it to another place or strip, and hold Alt to copy it. Right-click for a menu that removes, moves or copies it.

Commands: [`mix.slot`](cmd-mix.md#mix-slot), [`insert.add`](cmd-insert.md#insert-add), [`insert.move`](cmd-insert.md#insert-move), [`insert.copy`](cmd-insert.md#insert-copy).

### Eq, level and sends

Place: the middle and lower part of each strip.

LC removes low notes. LO, MID and HI are 0 to 127, with 64 flat, and MF puts MID between 200 Hz and 8 kHz. PAN is -100 to 100. W is the width, 0 (mono) to 200, normally 100. LEV is 0 to 100, normally 80. A, B and C are sends, 0 to 100, normally 0. The arrow at a send is POST, after LEV, or PRE, before it.

Commands: [`track.eqCut`](cmd-track.md#track-eqcut), [`track.pan`](cmd-track.md#track-pan), [`track.width`](cmd-track.md#track-width), [`track.level`](cmd-track.md#track-level), [`track.send`](cmd-track.md#track-send), [`track.sendPre`](cmd-track.md#track-sendpre).

### The eq by band

Place: no control: a script (SPL) or the console.

The command track.eq sets one part of the EQ of a track. The low and high shelves have a gain and a corner. The middle has a gain, a frequency and a width. Each is 0 to 127, and a gain is flat at 64. The corners and the width have no knob on the strip. TRIM on the strip has five further bands, from SUB to AIR.

Commands: [`track.eq`](cmd-track.md#track-eq).

### Pad strips

Place: after the strip of a DRUMS track, when opened.

The arrow beside the name of a DRUMS track opens a strip for each pad. It has one insert, the EQ, pan, level, sends, mute and solo. The strip of the track then acts on the whole kit. Mute and solo here hold for the whole song. To rest a drum in one scene only, use PADS in the cell on ARRANGE.

Commands: [`pad.select`](cmd-drum.md#pad-select), [`pad.eqOn`](cmd-drum.md#pad-eqon), [`pad.eq`](cmd-drum.md#pad-eq), [`pad.pan`](cmd-drum.md#pad-pan), [`pad.level`](cmd-drum.md#pad-level), [`pad.send`](cmd-drum.md#pad-send), [`pad.sendPre`](cmd-drum.md#pad-sendpre), [`pad.reset`](cmd-drum.md#pad-reset).

### Group strips

Place: after the track strips, before the master.

The count under the name opens the list of tracks. Pick one to send it through the group, and pick it again to return it to MASTER. The strip has inserts, EQ, pan, level (normally 80), sends, mute and solo. The sends of the tracks still sound when the group is muted. The bin removes the group and returns its tracks to MASTER.

Commands: [`group.select`](cmd-track.md#group-select), [`group.rename`](cmd-track.md#group-rename), [`group.remove`](cmd-track.md#group-remove), [`group.eqOn`](cmd-track.md#group-eqon), [`group.eq`](cmd-track.md#group-eq), [`group.pan`](cmd-track.md#group-pan), [`group.level`](cmd-track.md#group-level), [`group.send`](cmd-track.md#group-send), [`group.sendPre`](cmd-track.md#group-sendpre), [`group.mute`](cmd-track.md#group-mute), [`group.solo`](cmd-track.md#group-solo).

### Master

Place: the strip at the right end of the row.

OUT is the level of the whole song, 0 to 100, normally 85. GLUE is a gentle compressor over the mix, 0 to 100%, normally 30. The meters show loudness now ("S") and over the song ("I"), the true peak (TP) and how much the limiter works (GR).

Commands: [`song.master`](cmd-song.md#song-master), [`mix.glue`](cmd-mix.md#mix-glue).

### More on the master

Place: the master strip, under MORE.

CHIPS is the converter of the song. GAIN MATCH holds the level steady when a drive or resonance changes. GAIN is -24 to 24 dB, normally 0. MONO BASS puts everything below 40 to 300 Hz in the centre, normally 120. LIMITER holds the peaks under a ceiling of -12 to 0 dB, normally -1. TAPE adds a soft saturation, 0 to 100, normally 20.

Commands: [`mix.comp`](cmd-mix.md#mix-comp), [`mix.gain`](cmd-mix.md#mix-gain), [`mix.monoBass`](cmd-mix.md#mix-monobass), [`mix.monoHz`](cmd-mix.md#mix-monohz), [`mix.limiter`](cmd-mix.md#mix-limiter), [`mix.ceiling`](cmd-mix.md#mix-ceiling), [`mix.tape`](cmd-mix.md#mix-tape).

### Dither and bits

Place: the master strip, under MORE.

BITS is the word length of the output, 4 to 16, normally 16. Few bits make quiet sounds rough. DITHER adds a soft noise that hides that roughness. It has no effect at 16 bits.

Commands: [`mix.dither`](cmd-mix.md#mix-dither), [`mix.bits`](cmd-mix.md#mix-bits).

### Latency

Place: the master strip, under MORE.

Some inserts need time to work, and the delay is shown in milliseconds beside INSERTS. PDC delays the other tracks by the same time so that all stay together. It includes groups, sends and sidechains. LATENCY is the total, with that of the limiter.

Commands: [`mix.pdc`](cmd-mix.md#mix-pdc).

### Master eq, listen

Place: under the strips, beside the insert editor.

LO, MID, HI and LC shape the whole mix while EQ is on. LISTEN does not change the song. MONO plays both sides as one. MID and SIDE are the levels of what the sides share and what differs. PHASE below 0 warns that parts fade in mono. MIX A and MIX B hold two mixes to compare, and KEEP drops the other one.

Commands: [`mix.eqOn`](cmd-mix.md#mix-eqon), [`mix.eq`](cmd-mix.md#mix-eq), [`mix.mono`](cmd-mix.md#mix-mono), [`mix.ab`](cmd-mix.md#mix-ab), [`mix.abForget`](cmd-mix.md#mix-abforget).

### The insert editor

Place: under the strips, at the left.

A tab for each insert of the strip. TYPE is the effect. The star loads a preset. The other buttons bypass it, move it earlier or later, and remove it. Its own settings follow, and MIX blends it with the plain sound. A compressor or gate has SIDECHAIN, the track that controls it, with a LOW CUT for that signal.

Commands: [`insert.type`](cmd-insert.md#insert-type), [`insert.bypass`](cmd-insert.md#insert-bypass), [`insert.remove`](cmd-insert.md#insert-remove), [`insert.mix`](cmd-insert.md#insert-mix), [`insert.param`](cmd-insert.md#insert-param), [`insert.gate`](cmd-insert.md#insert-gate), [`insert.key`](cmd-insert.md#insert-key), [`insert.keyHp`](cmd-insert.md#insert-keyhp), [`insert.mode`](cmd-insert.md#insert-mode).

### The picture

Place: the insert editor, at its left.

Most effects draw what they do: the repeats of an echo on the beats, the curve of a filter or a drive, the swell of a tremolo. Drag the point on the picture to set the two controls it names. EXPAND, at the corner, opens the cube of the effect with the picture beside it.

### The setting cube

Place: the insert editor, for an effect with no picture, or EXPAND.

The three main settings of the effect as one point. Drag it to change them together. REC, then a drag, records a move as automation that repeats with the pattern. WANDER makes a slow drift. Drop a path from PATHS on the cube and the point follows it.

Commands: [`insert.path`](cmd-insert.md#insert-path), [`insert.wander`](cmd-insert.md#insert-wander), [`insert.lay`](cmd-insert.md#insert-lay).

### A user insert

Place: the insert editor, with a USER insert.

A USER insert runs an effect written in SPL. The menu beside USER chooses the script, and DRY passes the sound through. The knobs are those the script gives. The pencil opens the script on DESIGN. A script with two inputs has INPUT B, where you choose a second track.

Commands: [`insert.prog`](cmd-insert.md#insert-prog).

### Tape loop

Place: the insert editor, with a TAPE LOOP insert.

LOOP is the length of one turn of the tape, from 1/16 to 1 BAR. At a slow tempo the longest lengths are cut short. FREE MS takes the time from the knob beside it in place of the tempo.

Commands: [`insert.duration`](cmd-insert.md#insert-duration).

### Fir echo

Place: the insert editor, with a FIR ECHO insert.

The echo of a games console of the early 90s. DELAY is up to 240 ms, in steps of 16. FEEDBACK repeats it, LEVEL is its volume and INVERT widens it. MODE is its tone: CLEAR, DARK, WARM, THIN, HOLLOW or OWN. TAPS are the eight numbers of that filter, -128 to 127, and a change to one sets MODE to OWN.

Commands: [`insert.fir`](cmd-insert.md#insert-fir).

### Chain

Place: the bar over the effects, at the right.

The order in which the three effects run. Drag a title, or use its arrows, to change the order. A track that sends to B still sends to B. REVERB LAST moves the reverbs to the end. REV C or REV B is the version of the reverb chip, which changes SHIMMER and ENSEMBLE. DSP shows how busy the effects are.

Commands: [`fx.reverbLast`](cmd-mix.md#fx-reverblast), [`machine.dsp`](cmd-view.md#machine-dsp).

### Effects a, b and c

Place: down the right side.

Each slot has a type, presets and INIT, which empties it. TO MIX is how much of the effect reaches the mix, 0 to 100, normally 70. SYNC locks its time to a length of the song. The other bars belong to the type. FEED sends the effect on into the next active one, 0 to 100%, normally 0. It works even when TO MIX is 0.

Commands: [`fx.type`](cmd-mix.md#fx-type), [`fx.init`](cmd-mix.md#fx-init), [`fx.ret`](cmd-mix.md#fx-ret), [`fx.sync`](cmd-mix.md#fx-sync), [`fx.div`](cmd-mix.md#fx-div), [`fx.param`](cmd-mix.md#fx-param), [`fx.feed`](cmd-mix.md#fx-feed), [`fx.order`](cmd-mix.md#fx-order).

### The smart mix report

Place: under the strips, after SMART MIX.

A row for each track: its ROLE, its loudness in LUFS before and after, and the changes to EQ and inserts. Hold the pointer over a change to read the reason. UNDO takes every change back. CLOSE keeps them and returns to the insert editor.

Commands: [`mix.smartUndo`](cmd-mix.md#mix-smartundo), [`mix.smartClose`](cmd-mix.md#mix-smartclose).

### Place

Place: PLACE, in the header, opens its page.

Puts a track around the listener. AZIMUTH is the angle, -180 to 180, DISTANCE how far and HEIGHT how high. OFF, PHONES and SPEAKERS choose how it is made. CENTRE brings it back. WANDER circles the head once a pattern. REC records your drag, and STILL removes the motion. DOPPLER bends the pitch as a track moves, and AIR dulls a far one.

Commands: [`go.place`](cmd-view.md#go-place), [`place.render`](cmd-arrange.md#place-render), [`place.value`](cmd-arrange.md#place-value), [`place.doppler`](cmd-arrange.md#place-doppler), [`place.air`](cmd-arrange.md#place-air), [`place.reset`](cmd-arrange.md#place-reset), [`place.orbit`](cmd-arrange.md#place-orbit), [`place.path`](cmd-arrange.md#place-path), [`place.still`](cmd-arrange.md#place-still), [`machine.led`](cmd-view.md#machine-led).

### Key zones

Place: the piano button by the keyboard: the MIDI page, ZONES.

A zone gives a range of keys to a track. ADD ZONE makes one. LOW and HIGH are its keys, typed or taken with LEARN. TRANSPOSE is -48 to 48. VEL LOW and HIGH limit the velocity, 1 to 127. CHANNEL is ALL or 1 to 16. PEDAL lets the sustain pedal through, and THRU sends the keys to a port. WEB MIDI finds the keyboards on the computer.

Commands: [`go.zones`](cmd-view.md#go-zones), [`zone.add`](cmd-track.md#zone-add), [`zone.remove`](cmd-track.md#zone-remove), [`zone.clear`](cmd-track.md#zone-clear), [`zone.track`](cmd-track.md#zone-track), [`zone.lo`](cmd-track.md#zone-lo), [`zone.hi`](cmd-track.md#zone-hi), [`zone.learn`](cmd-track.md#zone-learn), [`zone.ch`](cmd-track.md#zone-ch), [`zone.tr`](cmd-track.md#zone-tr), [`zone.vlo`](cmd-track.md#zone-vlo), [`zone.vhi`](cmd-track.md#zone-vhi), [`zone.pedal`](cmd-track.md#zone-pedal), [`zone.thru`](cmd-track.md#zone-thru), [`track.midiCh`](cmd-track.md#track-midich), [`midi.web`](cmd-track.md#midi-web), [`midi.tab`](cmd-track.md#midi-tab).

### Midi out

Place: the MIDI page, OUT.

Lets a track play another instrument. The port, A to D, and the channel, 1 to 16, are set for each track. With LOCAL off, only the other instrument sounds. DEVICE says where a port goes, and OFFSET MS moves it earlier or later. The notes go out after mangles and chords, with bend, the mod wheel and the main lanes.

Commands: [`track.midiPort`](cmd-track.md#track-midiport), [`track.midiOutCh`](cmd-track.md#track-midioutch), [`track.midiLocal`](cmd-track.md#track-midilocal), [`midi.port`](cmd-track.md#midi-port), [`midi.offset`](cmd-track.md#midi-offset).

### Clock

Place: the MIDI page, CLOCK.

SOURCE is the clock that the song follows: INTERNAL, MIDI from the chosen INPUT, or HOST in the plug-in. LOCK is lit when the incoming clock is steady. CLOCK OUT sends the tempo, start, stop and song position to a port, so that other gear follows.

Commands: [`midi.source`](cmd-track.md#midi-source), [`midi.clockIn`](cmd-track.md#midi-clockin), [`midi.clock`](cmd-track.md#midi-clock).

## Related topics

- [Mixing](../mixing.md)
- [The effects rack](../effects-rack.md)
- [Ageing and loss](../aging.md)
- [Automation](../automation.md)
- [MIDI](../midi.md)
- [Limits](../limits.md)
- [Insert effects](ref-inserts.md)
- [Send effects](ref-effects.md)
- [The SOUND page](page-sound.md)
- [Mixer commands](cmd-mix.md)
- [Insert commands](cmd-insert.md)
- [Room and studio commands](cmd-room.md)
