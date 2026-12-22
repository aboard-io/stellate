# The AUDIO page

<!-- reference -->

AUDIO is the page of a track that plays recordings. A recording is a take, and a take is placed on the bars of the song as a clip. The page records, imports and edits takes, and its second page, the LOOPER, records loops while the song plays.

A clip points to a take and says where it starts, how often it repeats, how loud it is and which part it plays. The same take can be in several clips. TRIM and the clip settings change the clip only, and the take stays whole.

The tools under the waveform, such as CUT and REVERSE, change the sound itself. Undo brings the old sound back.

From the top the page has the bars with the clips, the waveform of the chosen clip and the tools. The settings of the clip, the recorder and the list of takes are below. A track of another kind shows one line in their place, and AUDIO turns it into an audio track.

The LOOPER opens from the loop button by the keyboard. It has four loops. LOSS STUDIO, its second tab, records tracks of the song into the loops and copies them again and again through a machine that wears the sound.

## Recording a part

To record a microphone or an instrument:

1. Click the track.
   If it is of another kind, click AUDIO at the top right.
2. Set IN to the bar where you want to start, and COUNT to 1.
3. Set OUT to the bar where you want to stop, or leave it on STOP.
4. Click RECORD.
   The browser asks for the microphone the first time. A bar of clicks plays, then the recording starts.
5. Press STOP.
   The take appears on the track at the IN bar.

## Bringing in a sound file

To use a WAV, AIFF or FLAC file:

1. Click IMPORT and choose the file.
   It becomes a clip on the next free bar.
2. Drag the clip to the beat where it belongs.
3. Choose LOCKED if it has to follow the tempo, or FREE if it does not.

## Removing a mistake

To take a noise or a wrong note out of a take:

1. Click the clip, then drag across the mistake in the waveform.
2. Click SILENCE to leave a gap of the same length, or CUT to close the gap.
3. Press Cmd-Z if you want the old sound back.

## Playing part of a take

To use four bars of a long recording:

1. Click the clip and drag across the part you want.
2. Click TRIM.
   The clip plays the selection, and the rest of the take is dark.
3. Raise LOOPS to repeat it.
4. Click WHOLE to play all of the take again.

## Writing an effect into the sound

To make an insert a permanent part of a take:

1. Add the insert to the track on MIX and set it.
2. Return to AUDIO and select a part of the waveform, or nothing for the whole take.
3. Choose the insert in EFFECT and click APPLY.
   The waveform changes.
4. Remove the insert on MIX, or the effect sounds twice.

## Stretching a sound into a texture

To turn a short sound into a long one:

1. Click the clip and select nothing.
2. Set STRETCH to 8 and WINDOW to LONG.
3. Click the STRETCH tool.
   A new sound eight times as long appears, at the same pitch.

## Building a loop

To record a loop and add layers to it:

1. Click the loop button by the keyboard.
2. Press F2 and play.
   The first loop sets the tempo if the song is stopped.
3. Press F2 again on the first beat.
   The loop closes and repeats.
4. Press F2 once more and play a second part over it.
   UNDO takes the layer back.
5. Click KEEP to put the loop on the audio track as a clip.

## Wearing out a loop on tape

To copy a part of the song until it decays:

1. Open the LOOPER and click LOSS STUDIO.
2. Raise the send of a track to loop 1, and click the capture button.
   The next bar is recorded.
3. Click DECK, then AGE TAPE.
   The loop plays alone, and PASS counts the copies.
4. Set COPY to Freeze when you like the sound.
   No more copies are made.
5. Raise SONG VOLUME to hear the song under it.

## The parts of the page

### The header

Place: the top of the page.

The name and kind of the track. SAMPLE takes a sound from the sample library as a take. IMPORT reads a WAV, AIFF or FLAC file as a new take and puts it on the next free bar. AUDIO turns the track into an audio track.

Commands: [`audio.import`](cmd-audio.md#audio-import).

### The bars

Place: the strip under the header.

The clips of the track along the bars of the song, each with the name of its take and its waveform. Click a clip to choose it. Drag it to move it, a beat at a time. A white line shows where the song is.

Commands: [`audio.clip`](cmd-audio.md#audio-clip), [`audio.move`](cmd-audio.md#audio-move).

### The waveform

Place: the large box in the middle.

The whole take of the chosen clip. Drag across it to select a part, which is shaded amber. The parts that the clip does not play are dark. The line above gives the name of the take, its length, its size and the length of the selection.

Commands: [`audio.select`](cmd-audio.md#audio-select).

### The tools

Place: the row of buttons under the waveform.

CUT, COPY, PASTE, SILENCE, FADE IN, FADE OUT and CROP work on the selection. REVERSE, NORMALISE, GAIN and STRETCH work on the selection, or on the whole take if nothing is selected. NORMALISE raises the loudest point to full level. ALL selects the take and NONE clears the selection.

Commands: [`audio.edit`](cmd-audio.md#audio-edit), [`audio.selectAll`](cmd-audio.md#audio-selectall), [`audio.selectNone`](cmd-audio.md#audio-selectnone).

### Effect, trim and cube

Place: the row under the tools.

GAIN is the change that the GAIN tool makes, -48 to 24 dB. EFFECT chooses an insert of the track or its EQ, and APPLY writes it into the sound. TRIM makes the clip play the selection only, and WHOLE plays all of the take again. REMOVE takes the clip off the track. CUBE makes a wave cube from the sound.

Commands: [`audio.gain`](cmd-audio.md#audio-gain), [`audio.fx`](cmd-audio.md#audio-fx), [`audio.effect`](cmd-audio.md#audio-effect), [`audio.trim`](cmd-audio.md#audio-trim), [`audio.untrim`](cmd-audio.md#audio-untrim), [`audio.remove`](cmd-audio.md#audio-remove), [`audio.cube`](cmd-audio.md#audio-cube).

### Stretch

Place: the row near the foot, under THE RAZOR BLADE.

STRETCH is how much longer the STRETCH tool makes the sound: 1.5 to 1000 times. The pitch stays. WINDOW is how smooth the result is. SHORT keeps some of the movement of the sound, MEDIUM is between, and LONG melts it into a steady wash.

Commands: [`audio.stretchBy`](cmd-audio.md#audio-stretchby), [`audio.window`](cmd-audio.md#audio-window).

### The clip's settings

Place: the row of fields under the tools.

AT is the beat where the clip starts. LOOPS is how many times it plays, 1 to 64, normally 1. GAIN is -60 to 24 dB, normally 0. FADE IN and FADE OUT are up to 30 seconds, normally 0. LOCKED, the normal choice, keeps the clip on its bars at any tempo. FREE plays it at its own speed.

Commands: [`audio.value`](cmd-audio.md#audio-value).

### The recorder

Place: the row near the foot.

IN is the bar where the recording starts, and OUT the bar where it stops. OUT is normally STOP: it runs until you press STOP. COUNT is the bars of clicks before it, 0 to 4. RECORD starts, and STOP ends the take and puts it on the track at the IN bar. The meter shows the input.

Commands: [`audio.recIn`](cmd-audio.md#audio-recin), [`audio.recOut`](cmd-audio.md#audio-recout), [`audio.recCount`](cmd-audio.md#audio-reccount), [`audio.record`](cmd-audio.md#audio-record), [`audio.recStop`](cmd-audio.md#audio-recstop).

### The takes

Place: the list at the foot.

Every take in the song, with its length and size. NOT IN THE SONG marks one that no clip uses. Click a take to put it on the track after the last clip.

Commands: [`audio.place`](cmd-audio.md#audio-place).

### The looper

Place: the loop button, under OCT, by the keyboard.

Four loops, each with REC, PLAY, DUB, STOP, UNDO, REDO and CLEAR. STEPS is the length, 1 to 64, or 0 for FREE. With the song stopped, the first free loop sets the tempo. While it plays, REC starts at the next bar. DUB adds a layer, and UNDO takes back up to eight. The loops are saved with the song.

Commands: [`go.looper`](cmd-view.md#go-looper), [`loop.pick`](cmd-loop.md#loop-pick), [`loop.length`](cmd-loop.md#loop-length), [`loop.rec`](cmd-loop.md#loop-rec), [`loop.play`](cmd-loop.md#loop-play), [`loop.dub`](cmd-loop.md#loop-dub), [`loop.stop`](cmd-loop.md#loop-stop), [`loop.undo`](cmd-loop.md#loop-undo), [`loop.redo`](cmd-loop.md#loop-redo), [`loop.clear`](cmd-loop.md#loop-clear).

### Loop settings

Place: under each loop.

HALF and DOUBLE change the length, and REVERSE plays backwards. LEVEL is 0 to 200%, normally 100. FADE is how much of the old layers each overdub keeps, 0 to 100%, normally 100. THROUGH plays the loop through the inserts of a track. KEEP makes it a clip on the selected audio track, at the bar in KEEP AT.

Commands: [`loop.half`](cmd-loop.md#loop-half), [`loop.double`](cmd-loop.md#loop-double), [`loop.reverse`](cmd-loop.md#loop-reverse), [`loop.level`](cmd-loop.md#loop-level), [`loop.fade`](cmd-loop.md#loop-fade), [`loop.track`](cmd-loop.md#loop-track), [`loop.keep`](cmd-loop.md#loop-keep), [`loop.bar`](cmd-loop.md#loop-bar).

### The footswitch

Place: the header of the LOOPER, and MORE.

FOOTSWITCH, or the F2 key, records, plays and overdubs the chosen loop in turn. CC is the MIDI controller that does the same, normally 80, and -1 is none. LEARN takes the next one you press. MONITOR lets you hear the input. TRIM moves new loops earlier or later, -100 to 100 ms, to correct the delay of the computer.

Commands: [`loop.cycle`](cmd-loop.md#loop-cycle), [`loop.cc`](cmd-loop.md#loop-cc), [`loop.learn`](cmd-loop.md#loop-learn), [`loop.monitor`](cmd-loop.md#loop-monitor), [`loop.trim`](cmd-loop.md#loop-trim).

### Loss studio

Place: the second tab of the LOOPER.

TRACK SENDS is a grid of the tracks and the four loops. Each send, 0 to 100, copies a track after its fader into a loop. TRACKS records the sends and EXTERNAL the input. INPUT lets you hear the source, SOLO only this loop, and BYPASS mutes it. STOP ALL stops every loop. SONG VOLUME is the level of the song under them, normally 100.

Commands: [`loss.view`](cmd-loop.md#loss-view), [`loss.source`](cmd-loop.md#loss-source), [`loss.send`](cmd-loop.md#loss-send), [`loss.listen`](cmd-loop.md#loss-listen), [`loss.stopAll`](cmd-loop.md#loss-stopall), [`loss.dry`](cmd-loop.md#loss-dry).

### Two clocks

Place: LOSS STUDIO, above the sends.

LENGTH is the length of the next capture, 1 to 64 sixteenths, normally 16. START is BAR or BEAT, the place where it begins. The capture button starts every empty loop that has a send, all at once. Loops of different lengths drift apart, and the line above says when they meet again.

Commands: [`loss.capture`](cmd-loop.md#loss-capture), [`loss.grid`](cmd-loop.md#loss-grid), [`loss.length`](cmd-loop.md#loss-length).

### The deck

Place: LOSS STUDIO, DECK.

MACHINE is what the loop is copied through: Digital, Tape, Room, Film or Disc. The settings below belong to it, such as the rate and bits of Digital. COPY is Freeze (no copies), Once or Recopy (one on each pass). LISTEN chooses the Original, the First copy or the Latest. PASS counts the copies, and RESET discards them.

Commands: [`loss.deck`](cmd-loop.md#loss-deck), [`loss.set`](cmd-loop.md#loss-set), [`loss.reset`](cmd-loop.md#loss-reset).

### Age tape

Place: LOSS STUDIO, DECK, at the lower right.

Sets the machine to Tape and COPY to Recopy, and plays this loop alone. Each pass is a copy of the one before, so the treble fades and the hiss grows. It works when the take is finished and has room for more copies. Raise SONG VOLUME to bring the song back.

Commands: [`loss.age`](cmd-loop.md#loss-age).

### Inserts on a loop

Place: LOSS STUDIO, DECK, under the settings.

Up to three inserts for each loop. They act on every copy, so a filter or a drive builds up from pass to pass. The first insert on a loop set to Freeze turns Recopy on. Choose None to remove one.

### The lfo of a loop

Place: LOSS STUDIO, LFO.

Moves one setting of the machine as each pass is recorded. Target is the setting: Feedback, Head, Drift, Filter, Colour or Playback. Amount is 0 to 100%. Cycle is 1/4 beat to 16 beats, or 0.05 to 8 Hz. Shape and Phase set the wave and where it starts. RESTART returns it to that start and keeps the copies.

Commands: [`loss.lfo`](cmd-loop.md#loss-lfo), [`loss.phase`](cmd-loop.md#loss-phase).

## Related topics

- [Recording audio](../recording.md)
- [Samples and slices](../samples.md)
- [Aging and loss](../aging.md)
- [Mixing](../mixing.md)
- [The timeline](../timeline.md)
- [The SAMPLE page](page-sample.md)
- [The MIX page](page-mix.md)
- [Audio track commands](cmd-audio.md)
- [Looper, tape and deck commands](cmd-loop.md)
