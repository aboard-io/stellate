# The machine

<!-- reference -->

Play a few notes, choose a sound and build a piece one part at a time.

Choose a track on the left. Play the keyboard along the bottom to hear its instrument. Open NOTES to write a melody or beat, then SOUND to change its tone.

Press PLAY to hear the parts together. The top row sets the tempo and key. Use Undo to try another idea.

Point to a control for a short explanation. Double-click a value to reset it or right-click to make it change over time.

## Play and stop

To do this:

1. Press PLAY, or the space bar.
2. Press SCENE to loop the scene you are on instead of playing the whole song.
3. Press STOP, or the space bar again.

## Save your song

To do this:

1. Click the song's name and type a name.
2. Click the disk button beside it.
3. The song is now a floppy in the disk box on FILES.

## Add a track

To do this:

1. Click + TRACK under the track list.
2. Choose POLY TRACK, MONO TRACK or DRUM TRACK, or a preset from the list below them.
3. Double-click the new track's name to rename it.

## Make a track follow the chords

To do this:

1. Click the track's amber FOLLOW button.
2. Choose DEGREE, SEMITONE or CHORD TONES; OFF plays the notes as written.
3. Or choose FOLLOW, KEEPING THE SOUND to follow while sounding as it does now.

## Share a song

To do this:

1. Open the SONGS menu (the folder button).
2. Choose EXPORT PNG: the song is written as a picture of a floppy disk.
3. To open one, choose IMPORT and pick the PNG.

## Take the counterpoint course

To do this:

1. Open the console with the ` key and type course counterpoint (in LO-RES: MORE, then COURSES).
2. Follow the pointer.
   Each number tells you how far apart the two pitches are. HEAR plays the example.
3. Choose WRITE and draw the oboe above the cello.
   Follow the highlighted note. Choose NEXT when the bar fills.
4. Choose CHECK for details.
   MOVE NOTE applies a suggested change. CARD opens the lesson and its map.

## The parts of the page

### The front panel

Place: the top row.

Click the STELLATE 88 name for keys and credits. PLAY plays the song from here, SCENE loops the scene you are on (it shows the scene's name while it loops), STOP stops and lets go of every note, RECORD records into the looping scene. The window beside them shows bar, beat and sixteenth.

Commands: [`app.about`](cmd-view.md#app-about), [`transport.play`](cmd-transport.md#transport-play), [`transport.loop`](cmd-transport.md#transport-loop), [`transport.stop`](cmd-transport.md#transport-stop), [`transport.rec`](cmd-transport.md#transport-rec).

### Tempo, key and the rest

Place: the top row, right of the transport.

BPM is the tempo, SWING how much the off-beats lag (50% is straight, 66% a triplet shuffle). KEY and the scale beside it set the song's key: chords and following tracks use them. Then the METRONOME, FILL (hold it to play the patterns' fill steps), UNDO and REDO, and the output meter.

Commands: [`song.bpm`](cmd-song.md#song-bpm), [`song.swing`](cmd-song.md#song-swing), [`song.key`](cmd-song.md#song-key), [`song.scale`](cmd-song.md#song-scale), [`transport.metro`](cmd-transport.md#transport-metro), [`transport.fill`](cmd-transport.md#transport-fill), [`edit.undo`](cmd-song.md#edit-undo), [`edit.redo`](cmd-song.md#edit-redo).

### The song

Place: the second row, on the left.

The song's name: click it to type a new one. The disk button saves the song to the disk box. The folder button opens the SONGS menu: NEW SONG, OPEN, SAVE AS, RENAME, EXPORT PNG, IMPORT, then the display settings.

Commands: [`song.name`](cmd-song.md#song-name), [`file.save`](cmd-song.md#file-save), [`file.new`](cmd-song.md#file-new), [`file.open`](cmd-song.md#file-open), [`file.saveAs`](cmd-song.md#file-saveas), [`file.rename`](cmd-song.md#file-rename), [`file.export`](cmd-song.md#file-export), [`file.import`](cmd-song.md#file-import).

### The display

Place: the foot of the SONGS menu; in LO-RES, MORE.

LO-RES switches to a small screen made for a phone (HI-RES in MORE switches back). START-UP SCREEN is FULL, SHORT or OFF, from the next start. LOOK is PIXEL, the machine's pixel type and lines on the dot grid, or SMOOTH, the system's type at a size that reads, with smooth lines and curves. Each press the next; each is kept.

Commands: [`view.lores`](cmd-view.md#view-lores), [`setup.boot`](cmd-room.md#setup-boot), [`setup.look`](cmd-room.md#setup-look).

### The page tabs

Place: the second row, across the screen.

One tab a page. The page you are on is lit and runs down into it. A tab that cannot open now is grey: point at it and the status line says why (TABLE opens once a sound has a TABLE operator).

Commands: [`go.arrange`](cmd-view.md#go-arrange), [`go.chords`](cmd-view.md#go-chords), [`go.notes`](cmd-view.md#go-notes), [`go.sound`](cmd-view.md#go-sound), [`go.table`](cmd-view.md#go-table), [`go.driver`](cmd-view.md#go-driver), [`go.chip`](cmd-view.md#go-chip), [`go.mod`](cmd-view.md#go-mod), [`go.sample`](cmd-view.md#go-sample), [`go.audio`](cmd-view.md#go-audio), [`go.memory`](cmd-view.md#go-memory), [`go.mix`](cmd-view.md#go-mix), [`go.vid`](cmd-view.md#go-vid), [`go.band`](cmd-view.md#go-band), [`go.files`](cmd-view.md#go-files).

### The tracks

Place: down the left side.

Each track in its colour: its kind, name, pattern, eight lights for the notes sounding and a level meter. Click a track to edit it, drag it to reorder, double-click to rename. The amber button is FOLLOW, then MUTE and SOLO. Under the list: + TRACK, duplicate, remove, and how many tracks there are.

Commands: [`track.select`](cmd-track.md#track-select), [`track.move`](cmd-track.md#track-move), [`track.rename`](cmd-track.md#track-rename), [`track.mute`](cmd-track.md#track-mute), [`track.solo`](cmd-track.md#track-solo), [`track.follow`](cmd-track.md#track-follow), [`follow.adopt`](cmd-transport.md#follow-adopt), [`track.add`](cmd-track.md#track-add), [`track.addPreset`](cmd-track.md#track-addpreset), [`track.dup`](cmd-track.md#track-dup), [`track.remove`](cmd-track.md#track-remove).

### The perform rows

Place: ARRANGE's PERFORM view, one row a track.

Each row has the track's name, MUTE, SOLO, its pattern and FOLLOW. A drum track has a PADS button instead of FOLLOW: it lists the eight pads to mute or solo while the song plays. A track with a TABLE operator shows a little cube: click it to open its wavetable. Open a row and EQ switches the track's EQ on or off.

Commands: [`pad.mute`](cmd-drum.md#pad-mute), [`pad.solo`](cmd-drum.md#pad-solo), [`table.open`](cmd-table.md#table-open), [`track.eqOn`](cmd-track.md#track-eqon).

### The keyboard

Place: along the bottom.

Play the selected track. Lower down a key is louder. The arrows move it an octave down or up, and the strip beside them is the mod wheel (drag it; double-click puts it back to 0). Keys outside the song's scale have a grey mark; on a drum track the keys play its pads.

Commands: [`keys.octDown`](cmd-transport.md#keys-octdown), [`keys.octUp`](cmd-transport.md#keys-octup), [`keys.modwheel`](cmd-transport.md#keys-modwheel), [`keys.play`](cmd-transport.md#keys-play).

### Loop

Place: left of the keyboard.

LOOP plays a phrase on the track over and over, so a knob you turn is heard at once: a held NOTE, an ARP up and down the chord, or the track's PATTERN (the button under it picks). It goes through the track's inserts and sends. LOOP again, STOP, Escape or another page stops it. LO-RES has LOOP and a row of keys on the operator, voice and insert views.

Commands: [`aud.loop`](cmd-audio.md#aud-loop), [`aud.kind`](cmd-audio.md#aud-kind), [`aud.stop`](cmd-audio.md#aud-stop).

### The computer keys

Place: your computer's keyboard.

Space plays or stops. A, W, S, E, D, F, T, G, Y, H, U, J, K, O, L and P play notes like a piano's keys, white and black. Z and X move them an octave. Cmd-Z undoes, Shift-Cmd-Z redoes.

Commands: [`transport.toggle`](cmd-transport.md#transport-toggle), [`keys.note`](cmd-transport.md#keys-note).

### On every page

Place: on the controls of any page.

Right-click a value to MODULATE it (an LFO moves it, and MOD opens) or AUTOMATE it (a lane for it, and NOTES opens). MORE opens what a panel folds away or a header has no room for; LESS shuts it. Presets load wherever a preset list is shown. RESAMPLE TO CUBE, on SAMPLE and TABLE, records a POLY or MONO track's sound at 8 keys and 4 velocities as a cube.

Commands: [`mod.modulate`](cmd-modulation.md#mod-modulate), [`lane.automate`](cmd-automation.md#lane-automate), [`preset.load`](cmd-sound.md#preset-load), [`table.cube`](cmd-table.md#table-cube), [`view.more`](cmd-view.md#view-more).

### The status line

Place: the very bottom.

What you point at, in words, or what the machine just did. On the right, OUT shows the level leaving the machine, left and right.

### Help and the tutorials

Place: the book on the top bar, and the status line.

Click the book to open the manual. Point at a control and press F1 or ? to find its entry. BACK or ESC returns to your work. Start THE RETURN in LEARN to build a piece from two notes. The strip at the bottom shows the next step. Click a page name there to go to it. In ARRANGE, look for the amber outline. Use the arrow to skip a step or X to end the tutorial and keep your song.

Commands: [`go.help`](cmd-view.md#go-help), [`tutorial.skip`](cmd-lesson.md#tutorial-skip), [`tutorial.stop`](cmd-lesson.md#tutorial-stop), [`tutorial.start`](cmd-lesson.md#tutorial-start).

### Draw an icon

Place: Help, The Icons.

Choose a picture and a size. Draw on the grid or pick a colour from the picture. Ink follows the button lettering. Erase leaves the button showing through. Apply saves this size on this device. To put the factory drawing back, choose Original and Apply. Done keeps your drafts until you close Stellate.

Commands: [`icon.edit`](cmd-view.md#icon-edit), [`icon.tool`](cmd-view.md#icon-tool), [`icon.ink`](cmd-view.md#icon-ink), [`icon.stroke`](cmd-view.md#icon-stroke), [`icon.action`](cmd-view.md#icon-action).

### The blocks

Place: a chapter of the manual.

Every kind of block a design is made of, for the sound, the notes and the pictures, has a page in THE BLOCKS: what it does, its sockets in and out, and its settings. A sound block's page has HEAR: four plucked notes through a small patch round the block, made on the screen. No track is touched.

### The console

Place: Design, SPL Console or the backtick key. On small screens choose More, Console.

Try let bars = 4 and press Enter. Type say bars * 2 to see 8. Type lesson one save to keep a copy and begin. SHOW opens the notes. SOURCE reveals the program. Choose LEAVE to keep your music or return to your previous song. If undo history runs out, choose RESTORE. Try trace 1 to hear a pattern before and after each transformation. Press Tab to complete a name.

Commands: [`phrase.put`](cmd-pattern.md#phrase-put), [`phrase.move`](cmd-pattern.md#phrase-move), [`phrase.fugue`](cmd-pattern.md#phrase-fugue).

### Record spl

Place: Console, then Sequence.

Select a clip. Type macro start turn. Close the console and choose Mirror and Bounce in Mangle. Return to the console and type macro stop. Select a different clip and type turn(). Undo restores it. Open Script to edit the steps, or type macro save turn for a file. Recordings last until you reload. Type macro cancel to stop recording and keep your edits.

### The console's scripts

Place: the ` key: open.

Type open to browse scripts. Try open effects/tremolo, then open show to read the source. Type open chip to see the controls, memory and cost of the first effect in the script. To use it, select a track, enter open run to build the design, then design.use to hear it.

### Read two voices

Place: Counterpoint, in Notes.

Choose STAFF to see the two lines together. Pick a place in the score. Find the same moment on the roll and look at the keys. Follow the cello through a long note. How many times does the oboe move before the cello moves again? On the small screen, use the arrows to turn the page one bar at a time. Drag across the staff to read the pitches and interval. Tap GRID to edit the selected note.

Commands: [`course.staff`](cmd-lesson.md#course-staff), [`course.read`](cmd-lesson.md#course-read).

### Follow a mark

Place: Counterpoint, after Check.

Choose a numbered mark and press FIND. Look one note before it. Did the two voices move in the same direction or apart? Try changing the approach, then check again. If you changed the fixed melody by accident, RESTORE CELLO keeps your oboe line. Undo brings the cello edit back.

Commands: [`course.mark`](cmd-lesson.md#course-mark), [`course.find`](cmd-lesson.md#course-find), [`course.restore`](cmd-lesson.md#course-restore).

### Courses

Place: the course word in the console, or COURSES in LO-RES's MORE.

In Counterpoint, follow the cello and write the oboe part through five species after Fux. Choose Map for all 36 exercises. A tick records a past pass. Hear plays the example. Show reveals intervals. Write opens your line. Check marks notes to revisit. New Cantus changes the melody. Stop keeps drafts on this device. Save the song for a separate copy. FUX writes on a grid, each tap checked at once.

Commands: [`course.open`](cmd-lesson.md#course-open), [`course.map`](cmd-lesson.md#course-map), [`course.visit`](cmd-lesson.md#course-visit), [`course.next`](cmd-lesson.md#course-next), [`course.back`](cmd-lesson.md#course-back), [`course.hear`](cmd-lesson.md#course-hear), [`course.show`](cmd-lesson.md#course-show), [`course.check`](cmd-lesson.md#course-check), [`course.skip`](cmd-lesson.md#course-skip), [`course.stop`](cmd-lesson.md#course-stop), [`course.card`](cmd-lesson.md#course-card), [`course.resume`](cmd-lesson.md#course-resume), [`course.forget`](cmd-lesson.md#course-forget), [`course.cantus`](cmd-lesson.md#course-cantus), [`course.mend`](cmd-lesson.md#course-mend), [`course.place`](cmd-lesson.md#course-place).

### The workspace

Place: SETUP, the WORKSPACE button.

WORKSPACE picks how the page tabs are laid out. 5-LENS groups the pages under PLAY, COMPOSE, SOUND, MIX and VIDEO. CLASSIC shows all twelve tabs at once. Nothing in the song changes.

Commands: [`setup.workspace`](cmd-room.md#setup-workspace).
