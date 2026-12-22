# The AUDIO page

<!-- reference -->

An AUDIO track plays clips of recorded sound instead of notes. A take is one recording kept in the machine; a clip is a take placed on the track at a bar. The same take can sit on the track more than once.,Edits to a take do not destroy it. Each cut, fade or effect makes a new take and points the clip at it, so UNDO brings the old one back.,If the track in front is not an AUDIO track, the page says so. The AUDIO button at the top right makes it one.

## Record a part

To do this:

1. Pick the track and press AUDIO at the top right if it is not an AUDIO track yet.
2. Set IN to the bar to start on, and OUT to the bar to stop on (or leave it on STOP).
3. Set COUNT to the bars of click you want first.
4. Press RECORD and play. Press STOP when you are done; the take goes on the track at the IN bar.

## Bring in a sound file

To do this:

1. Press IMPORT and choose a WAV, AIFF or FLAC file.
2. The file becomes a take and a clip on the next free bar.
3. Drag the clip along THE BARS to where it belongs.

## Cut out a mistake

To do this:

1. Click the clip to choose it.
2. Drag across the waveform over the mistake.
3. Press CUT to take it out, or SILENCE to leave a gap of the same length.
4. Press UNDO if you want the old take back.

## Play only part of a take

To do this:

1. Choose the clip and select the part you want in the waveform.
2. Press TRIM. The clip plays the selection; the take is kept whole.
3. Press WHOLE to hear all of it again.

## Print an insert into the audio

To do this:

1. Set the insert on the track's strip on MIX.
2. Back on AUDIO, choose the clip and select a part, or select nothing for the whole take.
3. Pick the insert in EFFECT and press APPLY.

## Build a loop

To do this:

1. Press the loop button by the keyboard.
2. Press FOOTSWITCH (F2) and play: the first loop sets the tempo.
3. Press it again to close the loop, and again to overdub.
4. Press KEEP on an AUDIO track to save the loop with the song.

## Areas and controls

### THE HEADER

the top of the page.

The track's name and kind, IMPORT, and the AUDIO button that makes the track an AUDIO track. IMPORT reads a WAV, AIFF or FLAC file as a new take and puts it on the next free bar.

See also: [`audio.import`](cmd-audio.md#audio-import).

### THE BARS

the strip under the header.

The track's clips laid along the song's bars, each with its take's name and waveform. Click a clip to choose it; the chosen one is lit in the track's colour. Drag a clip left or right to move it; it moves by the beat. While the song plays, a white line shows where it is.

See also: [`audio.clip`](cmd-audio.md#audio-clip), [`audio.move`](cmd-audio.md#audio-move).

### THE WAVEFORM

the large box in the middle.

The chosen clip's whole take, drawn large. Drag across it to select part of it; the selection is shaded amber. The parts of the take the clip does not play are shaded dark. The line above names the take, its length, its size and the length of the selection.

See also: [`audio.select`](cmd-audio.md#audio-select).

### THE TOOLS

the row of buttons under the waveform.

CUT, COPY, PASTE, SILENCE, REVERSE, NORMALISE, FADE IN, FADE OUT, GAIN, CROP and STRETCH work on the selection. REVERSE, NORMALISE, GAIN and STRETCH work on the whole take when nothing is selected. ALL selects the whole take; NONE clears the selection.

See also: [`audio.edit`](cmd-audio.md#audio-edit), [`audio.selectAll`](cmd-audio.md#audio-selectall), [`audio.selectNone`](cmd-audio.md#audio-selectnone).

### EFFECT, TRIM AND CUBE

the row under the tools.

GAIN sets how many dB the GAIN tool adds or takes away. STRETCH and WINDOW set how much longer the STRETCH tool makes the sound, and how smooth. EFFECT picks one of the track's inserts or its EQ, and APPLY records it into the selection or the take. TRIM plays only the selection; WHOLE plays all of the take. REMOVE takes the clip off. CUBE makes it into a wave cube the song keeps.

See also: [`audio.gain`](cmd-audio.md#audio-gain), [`audio.stretchBy`](cmd-audio.md#audio-stretchby), [`audio.window`](cmd-audio.md#audio-window), [`audio.fx`](cmd-audio.md#audio-fx), [`audio.effect`](cmd-audio.md#audio-effect), [`audio.trim`](cmd-audio.md#audio-trim), [`audio.untrim`](cmd-audio.md#audio-untrim), [`audio.remove`](cmd-audio.md#audio-remove).

### THE CLIP'S SETTINGS

the row of fields under that.

AT is where the clip starts, by the beat. LOOPS is how many times it plays end to end. GAIN is its level in dB; FADE IN and FADE OUT fade its start and end. LOCKED keeps the clip to its bars at any tempo; FREE lets it play at its own speed.

See also: [`audio.value`](cmd-audio.md#audio-value).

### THE RECORDER

the row near the foot.

IN is the bar the recording starts on, OUT the bar it stops on (STOP: it runs until you press STOP). COUNT is the bars of click before IN. RECORD starts it; STOP ends it and puts the take on the track from the IN bar. The meter shows the input level, and the line under it says INPUT, COUNTING IN or RECORDING.

See also: [`audio.recIn`](cmd-audio.md#audio-recin), [`audio.recOut`](cmd-audio.md#audio-recout), [`audio.recCount`](cmd-audio.md#audio-reccount), [`audio.record`](cmd-audio.md#audio-record), [`audio.recStop`](cmd-audio.md#audio-recstop).

### THE TAKES

the list at the foot.

Every audio take the machine holds, with its length and size. A take not used in the song says NOT IN THE SONG. Click a take to put it on the track after its last clip.

See also: [`audio.place`](cmd-audio.md#audio-place).

### THE LOOPER

the loop button under OCT, by the keyboard.

Set Steps to 1 through 64 to record in time, or 0 for Free. When stopped, the first free take sets the tempo. During playback, REC starts at the next bar and PLAY closes a free take on a bar line. DUB adds a layer. UNDO and REDO work up to eight layers deep. STOP silences the loop at the bar. CLEAR empties it. The meter shows the input. Loops save with the song.

See also: [`go.looper`](cmd-view.md#go-looper), [`loop.pick`](cmd-loop.md#loop-pick), [`loop.length`](cmd-loop.md#loop-length), [`loop.rec`](cmd-loop.md#loop-rec), [`loop.play`](cmd-loop.md#loop-play), [`loop.dub`](cmd-loop.md#loop-dub), [`loop.stop`](cmd-loop.md#loop-stop), [`loop.undo`](cmd-loop.md#loop-undo).

### LOSS STUDIO

Looper, beside the loop controls.

Send a track to two loops. Each send takes the sound after the track fader. Choose TRACKS for a mix or EXTERNAL for the input. Use INPUT and SOLO to check a blend before recording. BYPASS silences a return while its clock runs. STOP ALL stops the track loops, cancels unfinished captures and keeps finished takes. SONG sets how loud the song plays under the loops.

See also: [`loss.view`](cmd-loop.md#loss-view), [`loss.source`](cmd-loop.md#loss-source), [`loss.send`](cmd-loop.md#loss-send), [`loss.listen`](cmd-loop.md#loss-listen), [`loss.stopAll`](cmd-loop.md#loss-stopall), [`loss.dry`](cmd-loop.md#loss-dry).

### TWO CLOCKS

Loss Studio, above the sends.

Choose Bar on both loops. Record three beats on one and a bar on the other. Raise a send on each loop. Choose REC 1+2 to start both together. Count the returns of the shorter loop. On its fourth return, both beginnings land together. Watch for Together after three bars. Try 15 steps against 16. How long does it take this time?

See also: [`loss.capture`](cmd-loop.md#loss-capture), [`loss.grid`](cmd-loop.md#loss-grid), [`loss.length`](cmd-loop.md#loss-length).

### WHAT SURVIVES TEN COPIES?

Loss Studio, DECK.

Record a pencil tap or a short word. Choose Digital, 12 kHz, 12 bit and Linear. Turn on RECOPY. Each pass records the previous copy. At ten passes, choose FREEZE. Compare ORIGINAL, FIRST and LATEST. Is the sharp edge of the sound still there? RESET discards the copies and keeps your recording. Try Tape or Room with the same sound.

See also: [`loss.deck`](cmd-loop.md#loss-deck), [`loss.set`](cmd-loop.md#loss-set), [`loss.reset`](cmd-loop.md#loss-reset).

### AGE TAPE

Loss Studio, DECK, at the lower right.

Record a loop and open its DECK. AGE TAPE shows when the take is finished and has room for copies. Press it. The loop plays alone and each pass is copied through tape. You hear the latest copy. Listen for the top end going soft. Raise SONG to bring the song back under it.

See also: [`loss.age`](cmd-loop.md#loss-age).

### INSERTS ON A LOOP

Loss Studio, Machine, under the settings.

Each loop takes up to three inserts. They run on every copy, so a filter or a drive builds up pass by pass. The first one added to a loop on Freeze turns Recopy on. Choose None to take one off. Inserts run in recorded time, so their delays and LFOs are on the tape and follow its playback speed. A LIMITER's look-ahead is given back, so the loop does not drift.

### A THREE-BEAT WAVE

Loss Studio, LFO.

Record a four-beat loop. Set the LFO to Feedback, 40% and three beats. Turn on RECOPY. Listen for the softest moment. On pass four the wave starts where it began, but the sound carries all three previous passes. FREEZE holds the sound. RESTART returns the clock to its starting phase and keeps the copies.

See also: [`loss.lfo`](cmd-loop.md#loss-lfo), [`loss.phase`](cmd-loop.md#loss-phase).

### LOOP SETTINGS

under each loop, and at the top right.

HALF, DOUBLE (to overdub), REVERSE. LEVEL: how loud; FADE: what an overdub keeps below it. THROUGH: through a track's inserts. KEEP: a clip on the AUDIO track at KEEP AT. FOOTSWITCH (F2, CC 80, LEARN): record, play, overdub. MONITOR: hear the input through the picked loop. TRIM: record earlier or later, in ms, past the computer's delay.

See also: [`loop.half`](cmd-loop.md#loop-half), [`loop.double`](cmd-loop.md#loop-double), [`loop.reverse`](cmd-loop.md#loop-reverse), [`loop.level`](cmd-loop.md#loop-level), [`loop.fade`](cmd-loop.md#loop-fade), [`loop.track`](cmd-loop.md#loop-track), [`loop.keep`](cmd-loop.md#loop-keep), [`loop.bar`](cmd-loop.md#loop-bar).
