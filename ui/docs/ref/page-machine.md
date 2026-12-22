# The machine

<!-- reference -->

The full machine is one window with everything a song needs: up to 16 tracks, their notes and sounds, a mixer, video, and tools to make new parts. A frame of controls surrounds the page you work on, and stays the same on every page.

The frame has five parts. The top row plays the song and sets its tempo and key. The second row has the name of the song and the tabs of the pages. The tracks are on the left, the keyboard is along the bottom, and the status line is under it.

One track is always selected, and has a light background. NOTES, SOUND, MOD and other pages show that track, and the keyboard plays it. Click another track to change what the page shows.

Point at a control to read what it does in the status line. Drag a value up or down to change it, double-click it to return to its default, and right-click it to change it over time. Undo takes back every change to the song.

A song is a list of sections in a row, and each section plays one pattern on each track. ARRANGE has the sections, NOTES the patterns, and SOUND the instrument of the track. MIX balances the tracks.

## Playing and stopping

To hear the song or one section:

1. Click PLAY, or press Space.
   The song plays from the position.
2. Click SCENE.
   The current section repeats.
3. Press Space again.
   The song stops.

## Saving a song

To keep the song in this browser:

1. Click the name of the song in the second row.
2. Type a name and press Return.
3. Click the disk beside the name.
   The song has a disk on FILES.

## Adding a track

To add an instrument to the song:

1. Click + TRACK under the tracks.
2. Choose POLY TRACK, MONO TRACK or DRUM TRACK.
   The track appears at the end of the list and is selected.
3. Double-click its name.
4. Type a name and press Return.
5. Play the keyboard to hear the track.

## Making a track follow the chords

To move a part with the harmony:

1. Click the first button of the track.
2. Choose DEGREE.
   The button lights, and the notes move with each chord.
3. Click PLAY to hear the change.
4. Choose OFF to return to the notes as written.

## Changing a sound while it plays

To adjust a control and hear it at once:

1. Select the track.
2. Click the button under LOOP until it says ARP.
3. Click LOOP.
   The track repeats a chord.
4. Drag a control on SOUND.
   The next notes have the change.
5. Click LOOP again to stop.

## Moving a value over time

To let an LFO turn a control:

1. Right-click the value.
2. Choose MODULATE.
   MOD opens with an LFO on that value.
3. Drag its depth.
   The value moves further.
4. Click PLAY to hear it.

## Sending a song to another person

To give a song as one file:

1. Click the second disk in the second row.
2. Choose EXPORT PNG.
   The browser saves a picture of a disk that holds the song.
3. Send the file as it is, since a copy made by a photo program loses the song.
4. Choose IMPORT in the same menu to open a file you receive.

## Finding what a control does

To read about one control:

1. Point at the control.
   The status line says what it does.
2. Press F1.
   HELP opens at the control.
3. Press Escape.
   The page you were on returns.

## Taking the counterpoint course

To write a second voice with a check of each step:

1. Press the ` key.
   The console opens.
2. Type course counterpoint and press Return.
   NOTES opens with an example and its intervals.
3. Click HEAR.
   The two voices play.
4. Click WRITE.
   The fixed line shows, with room for yours above it.
5. Click the grid to write a note for each bar.
6. Click CHECK.
   A number marks each place to correct.
7. Click NEXT when the line passes.

## The parts of the page

### The front panel

Place: The top row, on the left.

The logo opens the keys and the credits. PLAY plays the song from the position. SCENE repeats the current section, and shows its name. The square stops, and releases every note. The red circle records into the repeated section. The window shows bar, beat and sixteenth note.

Commands: [`app.about`](cmd-view.md#app-about), [`transport.play`](cmd-transport.md#transport-play), [`transport.loop`](cmd-transport.md#transport-loop), [`transport.stop`](cmd-transport.md#transport-stop), [`transport.rec`](cmd-transport.md#transport-rec).

### Tempo and key

Place: The top row, after the transport.

BPM is the tempo in beats per minute. SWING delays every second step: 50% is straight and 66% is a triplet feel. KEY and the scale beside it are the key of the song, which chords and following tracks use.

Commands: [`song.bpm`](cmd-song.md#song-bpm), [`song.swing`](cmd-song.md#song-swing), [`song.key`](cmd-song.md#song-key), [`song.scale`](cmd-song.md#song-scale).

### Metronome, fill and undo

Place: The top row, on the right.

The metronome clicks on every beat. Hold FILL to play the steps of the patterns that are marked for a fill. The two arrows are Undo and Redo. After them come the console, a gauge of the memory in use, and VOL, the volume of the program.

Commands: [`transport.metro`](cmd-transport.md#transport-metro), [`transport.fill`](cmd-transport.md#transport-fill), [`edit.undo`](cmd-song.md#edit-undo), [`edit.redo`](cmd-song.md#edit-redo).

### The song

Place: The second row, on the left.

Click the name to type another. The disk saves the song, which then has a disk on FILES. The second disk opens a menu with NEW SONG, OPEN, SAVE, SAVE AS, RENAME, EXPORT PNG and IMPORT. EXPORT PNG writes the song as a picture of a disk, and IMPORT opens such a picture.

Commands: [`song.name`](cmd-song.md#song-name), [`file.save`](cmd-song.md#file-save), [`file.new`](cmd-song.md#file-new), [`file.open`](cmd-song.md#file-open), [`file.saveAs`](cmd-song.md#file-saveas), [`file.rename`](cmd-song.md#file-rename), [`file.export`](cmd-song.md#file-export), [`file.import`](cmd-song.md#file-import).

### Display settings

Place: The foot of the song menu.

LO-RES changes to the small screen, made for a phone, and HI-RES under MORE changes back. START-UP SCREEN is FULL, SHORT or OFF, from the next start. LOOK is PIXEL, with pixel type, or SMOOTH, with the type of the system. These settings stay in this browser.

Commands: [`view.lores`](cmd-view.md#view-lores), [`setup.boot`](cmd-room.md#setup-boot), [`setup.look`](cmd-room.md#setup-look).

### The workspace

Place: The song menu, and the foot of the window.

WORKSPACE chooses how the tabs are laid out. CLASSIC, the default, shows twelve tabs, and the button in the status line is ALL TABS. 5-LENS groups the pages under PLAY, COMPOSE, SOUND, MIX and VIDEO. The song does not change.

Commands: [`setup.workspace`](cmd-room.md#setup-workspace).

### Page tabs

Place: The second row.

One tab for each page, and the open one joins the page under it. A grey tab cannot open now, and the status line says why. Some pages open from another page: TABLE, DRIVER and CHIP from SOUND, AUDIO from SAMPLE, and MEMORY from the gauge at the top.

Commands: [`go.arrange`](cmd-view.md#go-arrange), [`go.chords`](cmd-view.md#go-chords), [`go.notes`](cmd-view.md#go-notes), [`go.sound`](cmd-view.md#go-sound), [`go.table`](cmd-view.md#go-table), [`go.driver`](cmd-view.md#go-driver), [`go.chip`](cmd-view.md#go-chip), [`go.mod`](cmd-view.md#go-mod), [`go.sample`](cmd-view.md#go-sample), [`go.audio`](cmd-view.md#go-audio), [`go.memory`](cmd-view.md#go-memory), [`go.mix`](cmd-view.md#go-mix), [`go.vid`](cmd-view.md#go-vid), [`go.band`](cmd-view.md#go-band), [`go.files`](cmd-view.md#go-files).

### Tracks

Place: The left side.

Each track shows its name, its pattern, its kind, eight lights for the notes that sound, and a level. Click a track to select it, drag it to move it, and double-click the name to rename it. The speaker is MUTE and the headphones are SOLO. Below are + TRACK, duplicate, remove and the count, up to 8.

Commands: [`track.select`](cmd-track.md#track-select), [`track.move`](cmd-track.md#track-move), [`track.rename`](cmd-track.md#track-rename), [`track.mute`](cmd-track.md#track-mute), [`track.solo`](cmd-track.md#track-solo), [`track.add`](cmd-track.md#track-add), [`track.addPreset`](cmd-track.md#track-addpreset), [`track.dup`](cmd-track.md#track-dup), [`track.remove`](cmd-track.md#track-remove).

### Follow

Place: The first button of a track.

Sets how the notes of the track move with the chords of the song. OFF plays them as written. DEGREE moves them within the scale, SEMITONE moves them by the root of the chord, and CHORD TONES moves them to notes of the chord. The last item follows, and keeps the notes that sound now.

Commands: [`track.follow`](cmd-track.md#track-follow), [`follow.adopt`](cmd-transport.md#follow-adopt).

### Perform rows

Place: ARRANGE, the view PERFORM.

One row for each track, with its name, MUTE, SOLO, pattern and FOLLOW. A drum track has PADS in place of FOLLOW, a list of the eight pads to mute or solo while the song plays. A small cube opens the wavetable of a track that has one. In an open row, EQ turns the equalizer of the track on or off.

Commands: [`pad.mute`](cmd-drum.md#pad-mute), [`pad.solo`](cmd-drum.md#pad-solo), [`table.open`](cmd-table.md#table-open), [`track.eqOn`](cmd-track.md#track-eqon).

### Keyboard

Place: Along the bottom.

Plays the selected track. A click near the front edge of a key is louder. The two arrows move the keyboard by an octave. The strip beside them is the mod wheel, and a double-click returns it to 0. Keys outside the scale have a grey mark. On a drum track, the keys play the pads.

Commands: [`keys.octDown`](cmd-transport.md#keys-octdown), [`keys.octUp`](cmd-transport.md#keys-octup), [`keys.modwheel`](cmd-transport.md#keys-modwheel), [`keys.play`](cmd-transport.md#keys-play).

### Loop

Place: Beside the keyboard.

Repeats a phrase on the track while you change its sound. The button under it chooses the phrase: NOTE holds one note, ARP plays a chord up and down, and PATTERN plays the pattern of the track. The phrase goes through the effects of the track. LOOP, STOP, Escape or another page ends it.

Commands: [`aud.loop`](cmd-audio.md#aud-loop), [`aud.kind`](cmd-audio.md#aud-kind), [`aud.stop`](cmd-audio.md#aud-stop).

### Computer keys

Place: The keyboard of the computer.

Space plays or stops. The rows from A and W play notes, as the white and black keys of a piano. Z and X move them by an octave. Cmd-Z or Ctrl-Z is Undo, and with Shift it is Redo.

Commands: [`transport.toggle`](cmd-transport.md#transport-toggle), [`keys.note`](cmd-transport.md#keys-note).

### Controls on every page

Place: Any page.

Right-click a value for MODULATE, which gives it an LFO on MOD, and AUTOMATE, which gives it a lane on NOTES. MORE shows the settings that a panel hides, and LESS hides them. Presets load from the list with a star. RESAMPLE TO CUBE records the sound of a track at 8 keys and 4 velocities.

Commands: [`mod.modulate`](cmd-modulation.md#mod-modulate), [`lane.automate`](cmd-automation.md#lane-automate), [`preset.load`](cmd-sound.md#preset-load), [`table.cube`](cmd-table.md#table-cube), [`view.more`](cmd-view.md#view-more).

### Status line

Place: The foot of the window.

Shows what the control under the pointer does, or what the last command did. LEARN opens the lessons. ALL TABS and PIXEL change the workspace and the look. OUT shows the level of the left and right channels, and red is too loud.

### Help and tutorials

Place: The book at the right of the tabs.

Opens this help. F1 or ? opens it at the control under the pointer. BACK or Escape returns to your work, and SHOW ME opens the page of a chapter. LEARN lists lessons that build a piece step by step. A strip at the bottom shows the step. Its arrow skips a step, and its X ends the lesson.

Commands: [`go.help`](cmd-view.md#go-help), [`tutorial.skip`](cmd-lesson.md#tutorial-skip), [`tutorial.stop`](cmd-lesson.md#tutorial-stop), [`tutorial.start`](cmd-lesson.md#tutorial-start).

### Edit icon

Place: HELP, the chapter THE ICONS.

Click an icon to draw your own. 12 and 24 are its two sizes. DRAW, LINE, FILL and PICK are the tools. INK follows the colour of the lettering, ACCENT that of the button, and ERASE makes a cell clear. APPLY saves the size on this device. ORIGINAL brings back the first drawing. DONE returns.

Commands: [`icon.edit`](cmd-view.md#icon-edit), [`icon.tool`](cmd-view.md#icon-tool), [`icon.ink`](cmd-view.md#icon-ink), [`icon.stroke`](cmd-view.md#icon-stroke), [`icon.action`](cmd-view.md#icon-action).

### The blocks

Place: HELP, a chapter.

One entry for each kind of node in a design, for sound, notes and pictures, with its inputs, outputs and settings. HEAR, on a sound block, plays four notes through a small patch with the block. No track changes.

### Console

Place: The button with a prompt at the top, or the ` key.

A line to type commands and SPL. Return runs the line, as one step of undo. Tab completes a name, and Up recalls a line. Type help to list the topics, and help with a name for one command. Type lesson for the lessons, and trace 1 to see a pattern before and after each of its mangles.

Commands: [`phrase.put`](cmd-pattern.md#phrase-put), [`phrase.move`](cmd-pattern.md#phrase-move), [`phrase.fugue`](cmd-pattern.md#phrase-fugue).

### Recording a macro

Place: The console.

Type macro start turn, close the console and make some changes. Type macro stop to end. Then turn() repeats the changes on what is selected. The command macro save turn writes a file, and macro cancel ends without a macro. A macro lasts until you reload the program, unless you save it.

### Scripts in the console

Place: The console.

Type open to list the scripts that come with the program. Type open effects/tremolo to choose one, open show to read it, and open chip to see its controls and its cost. Type open run to make the design, and design.use to put it on the selected track.

### Courses

Place: The console, or COURSES under MORE in LO-RES.

Type course counterpoint for a course in nine phases, after Fux. You write a line for the oboe over a fixed line for the cello. HEAR plays the example, WRITE opens your line, and CHECK marks what to correct. NEXT goes on. STOP keeps your work, and a new start goes on from there.

Commands: [`course.open`](cmd-lesson.md#course-open), [`course.visit`](cmd-lesson.md#course-visit), [`course.next`](cmd-lesson.md#course-next), [`course.back`](cmd-lesson.md#course-back), [`course.hear`](cmd-lesson.md#course-hear), [`course.show`](cmd-lesson.md#course-show), [`course.check`](cmd-lesson.md#course-check), [`course.skip`](cmd-lesson.md#course-skip), [`course.stop`](cmd-lesson.md#course-stop), [`course.card`](cmd-lesson.md#course-card), [`course.resume`](cmd-lesson.md#course-resume), [`course.forget`](cmd-lesson.md#course-forget), [`course.cantus`](cmd-lesson.md#course-cantus), [`course.place`](cmd-lesson.md#course-place).

### The course map

Place: MAP, on the card of a course.

Lists the nine phases with four fixed melodies each, which makes 36 exercises. A tick marks one you have passed. Click a number to go to it. NEW CANTUS, on the card, changes the fixed melody and starts your line again.

Commands: [`course.map`](cmd-lesson.md#course-map).

### The staff of a course

Place: A course, on NOTES.

STAFF shows both voices as notation, and LANES returns to the lanes of the pattern. Drag over the staff to read the notes and the interval. The same place lights on the grid and on the keyboard. On the small screen, the arrows move by one bar.

Commands: [`course.staff`](cmd-lesson.md#course-staff), [`course.read`](cmd-lesson.md#course-read).

### The marks of a check

Place: A course, after CHECK.

Each number marks a place to correct, with the reason. FIND shows it on the grid and selects the note. MOVE NOTE moves the note as suggested, and checks again. RESTORE CELLO brings back the fixed melody and keeps your line.

Commands: [`course.mark`](cmd-lesson.md#course-mark), [`course.find`](cmd-lesson.md#course-find), [`course.restore`](cmd-lesson.md#course-restore), [`course.mend`](cmd-lesson.md#course-mend).

## Related topics

- [How these documents work](../documents.md)
- [Making changes](../making-changes.md)
- [Tracks](../tracks.md)
- [Commands and the console](../commands.md)
- [Using STELLATE by keyboard](../access.md)
