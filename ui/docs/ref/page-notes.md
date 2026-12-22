# The NOTES page

<!-- reference -->

NOTES is the page where you write the notes of a pattern. A pattern is a loop of notes on one track, 1 to 256 steps long. The page shows a piano roll on a pitched track, a grid of pads on a DRUMS track, and a row of steps on a MONO track.

Every track has its own patterns, up to 64. ARRANGE chooses which pattern a track plays in each section of the song. A change to a pattern is heard in every section that uses it.

The page is laid out from the top down: the patterns, the tools, the mangles, the notes, the SUB chain if there is one, and the lanes. The notes and the lanes share the same steps, so a value in a lane stands under the note it moves.

A mangle is a rule that makes or changes notes as the pattern plays. The notes you wrote stay as they are. A lane is a row of values, one a step, that moves one setting of the sound or the mix.

The MORE button at the right of the tools opens the mangles, the feel of the track, transpose and FOLLOW. LESS folds them away.

## Writing a bass line

To write notes on a bass track:

1. Click the bass track, then DRAW, or press D.
2. Turn on the scale button in the first row.
   Every note you draw is then in the song's scale.
3. Drag across the roll from where a note starts to where it stops.
4. Drag the note to move it, or its right end to change its length.
5. Press PLAY in the top bar.
   The pattern plays round and round.

## Programming a drum beat

To write a beat on a drum track:

1. Click a DRUMS track.
   The grid shows a row for each pad.
2. Click the steps where each pad plays.
   A second click removes the hit.
3. Drag a hit up or down for its velocity, or Shift-click it to accent it.
4. Double-click a pad's name to change its sound.
   The SOUND page opens on that pad.

## Giving one drum its own length

To make a pad repeat on a different count from the kit:

1. Click the field beside the pad's name.
   It says KIT while the pad follows the pattern.
2. Type a number of steps, for example 12.
   The pad now repeats every 12 steps while the others keep the length of the pattern.
3. Type 0 to follow the kit again.

## Copying a phrase

To repeat a phrase later in the pattern:

1. Click SELECT, or press S, and drag a box around the notes.
2. Press Cmd-D.
   A copy appears after the notes and is selected.
3. Press the arrow keys to move the copy.
   With Shift they move it a bar or an octave.
4. Press Escape to select nothing.

## Varying the end of a pattern

To play a different ending every other time:

1. Click SUB, or press B, and drag a box around the last notes.
2. Click the duplicate button in the chain under the notes.
   Version B is a copy of A, and it is the one you now edit.
3. Change the notes in B.
   The pattern plays A the first time and B the second.
4. Set REPEATS on A to 3.
   Three plain rounds now come before the variation.

## Drawing a filter sweep

To open the filter over the length of a pattern:

1. Click + LANE and choose the cutoff in the FILTER group.
2. Choose LINE and drag from low at the left to high at the right.
3. Set the shape to GLIDE.
   The filter moves between the steps and does not jump.

## Adding an arpeggio

To turn held chords into a run of notes:

1. Click a track that holds chords, then + MANGLE and choose ARP.
2. Set MODE, RATE and OCTAVES in the row that opens.
   The chord plays one note at a time, and the notes you wrote do not change.
3. Click the bypass button to compare with the held chord.

## Giving a singer words

To make a singing track sing a line:

1. Draw the melody on a track whose sound has a VOICE operator.
2. Open WORDS and choose LYRIC.
3. Type the words.
   A hyphen holds the vowel over the next note, and an underline is a breath.
4. Click WRITE.
   Each note shows its syllable.
5. Click a word above a note to change it.

## Changing one section only

To vary a pattern in one section and keep the others:

1. Open the USES menu and find COPY NOTES FOR.
2. Choose the section.
   It gets a pattern of its own with the same notes.
3. Change the notes.
   The other sections still play the first pattern.

## Moving the accent without moving the beat

To accent every third hit of a rhythm:

1. Open TOOLS and choose Moving accents.
   A panel opens at the right.
2. Set Every to 3, and Strength to how much harder those hits are.
3. Click Original, then With accents, to compare.
   White marks show the velocities you wrote.
4. Click Keep accents to write the change, or CLOSE to leave the notes alone.

## The parts of the page

### The patterns

Place: along the top, beside the page's name.

Each tab is a pattern of the track. Click one to edit it. While the song plays, it starts on the next bar. The arrow after USES lists every pattern, up to 64. The + makes an empty pattern and the two sheets duplicate this one. MORE, at the right, has DELETE PATTERN and INIT PATTERN, which clears the notes.

Commands: [`pattern.launch`](cmd-pattern.md#pattern-launch), [`pattern.new`](cmd-pattern.md#pattern-new), [`pattern.dup`](cmd-pattern.md#pattern-dup), [`pattern.delete`](cmd-pattern.md#pattern-delete), [`pattern.clear`](cmd-pattern.md#pattern-clear).

### Uses

Place: after the pattern tabs.

The button counts the sections that play the pattern, for example 2 USES. It says PLACE if no section plays it. Its menu has COPY NOTES FOR, a private copy for one section, and USE IN, which gives the pattern to another section. ADD SECTION puts it in a new section. SHOW IN ARRANGE opens the song there. The list below names each section.

### Tools

Place: after USES.

A menu of small tools that change notes and let you compare before you keep: Moving accents, Drifting rhythm, Fold the melody, Name the interval, Pitch orbit, Ripple and Motif shapes. Each opens a panel at the right. ALL USES changes the pattern itself. ONE SECTION changes one section only. The last button of the panel keeps the change, and CLOSE leaves the notes as they were.

### The tools

Place: the first row of the page.

DRAW (D) adds and removes notes, SELECT (S) boxes them, and SUB (B) draws a SUB. The name is next, then STEPS, the length: 1 to 256, normally 16. STEP is the size of a step: 1/8, 1/16, 1/32, 1/8 T or 1/16 T. On a MONO track, ROLL and STEPS choose the view.

Commands: [`roll.draw`](cmd-pattern.md#roll-draw), [`roll.select`](cmd-pattern.md#roll-select), [`roll.sub`](cmd-pattern.md#roll-sub), [`pattern.name`](cmd-pattern.md#pattern-name), [`pattern.len`](cmd-pattern.md#pattern-len), [`track.div`](cmd-track.md#track-div).

### Fold, chords and scale

Place: the first row, on a pitched track.

FOLD hides rows: NONE shows all, SCALE the scale, CHORD the chord, ACTIVE the pitches in use. On a POLY track the next menu sets what one click draws: NOTE, TRIAD, SEVENTH, SUS, OPEN, OCTAVE or POWER. The scale button keeps drawn notes in the song's scale. The staff button shows staff notation, and ABC there copies the pattern as text.

Commands: [`notes.view`](cmd-pattern.md#notes-view), [`notes.svg`](cmd-pattern.md#notes-svg), [`notes.abc`](cmd-pattern.md#notes-abc), [`roll.fold`](cmd-pattern.md#roll-fold), [`roll.chord`](cmd-pattern.md#roll-chord), [`track.snap`](cmd-track.md#track-snap).

### Zoom

Place: the first row, at the far right.

Four small buttons. The first two make the steps narrower or wider. The other two make the rows shorter or taller.

Commands: [`roll.zoom`](cmd-pattern.md#roll-zoom).

### Words

Place: the second row, at the left, on a singing track.

The WORDS menu has LYRIC, the box for the words, and SAY IT, which speaks them once. LANGUAGE is ENGLISH, CHURCH LATIN or JAPANESE. SAME WORDS AS sings another track's words. With a word chosen, EARLY starts its consonants before the note, 0 to 400 ms. SAY IT AS changes the word everywhere in the song.

Commands: [`words.open`](cmd-words.md#words-open), [`words.set`](cmd-words.md#words-set), [`voice.say`](cmd-voice.md#voice-say), [`track.lang`](cmd-track.md#track-lang), [`track.wordsFrom`](cmd-track.md#track-wordsfrom), [`words.pick`](cmd-words.md#words-pick), [`note.lead`](cmd-pattern.md#note-lead), [`words.pron`](cmd-words.md#words-pron), [`words.unpron`](cmd-words.md#words-unpron).

### The mangles

Place: the second row.

The chain plays from left to right. + MANGLE adds a generator (EUCLID, ARP, PROGRESSION, THEME, and ACID on MONO) or a rewriter: FOLLOW, SCALE, CHORD, HARMONY, STRUM, OCTAVE, VELOCITY, HUMANIZE, THIN, ROLL, ECHO, DEVELOP, JOIN and SPLIT. Click one to see its settings below, with buttons to bypass, move and remove it. The star loads or saves a set of mangles.

Commands: [`mangle.add`](cmd-mangle.md#mangle-add), [`mangle.saveSet`](cmd-mangle.md#mangle-saveset), [`mangle.select`](cmd-mangle.md#mangle-select), [`mangle.bypass`](cmd-mangle.md#mangle-bypass), [`mangle.left`](cmd-mangle.md#mangle-left), [`mangle.right`](cmd-mangle.md#mangle-right), [`mangle.remove`](cmd-mangle.md#mangle-remove), [`mangle.param`](cmd-mangle.md#mangle-param).

### The track's feel

Place: the second row, when MORE is open.

HUMAN moves each note a little in time and level, the same way on every play: 0 to 100, normally 0. LATE moves the whole track by up to half a step, -100 to 100, and below 0 is early. PRESET lists grooves. SAVE AS GROOVE keeps your own, THE LIBRARY opens the shared list, and KEEP IN THE LIBRARY puts this one there.

Commands: [`track.human`](cmd-track.md#track-human), [`track.groove`](cmd-track.md#track-groove), [`groove.save`](cmd-transport.md#groove-save), [`library.open`](cmd-view.md#library-open), [`library.keep`](cmd-view.md#library-keep).

### Transpose and follow

Place: the second row, at the right, when MORE is open.

-1 and +1 move every note of the pattern by a semitone. FOLLOW sets how the track follows the song's chords. OFF plays the notes as written. DEGREE moves them by steps of the scale, SEMITONE by semitones, and CHORD TONES to the nearest note of the chord.

Commands: [`notes.transpose`](cmd-pattern.md#notes-transpose).

### The rhythm cube

Place: RHYTHM, when MORE is open: a panel at the right.

The panel shows one bar of a row as a place in a cube. HITS is how many steps sound, SYNC how far they lean to the off-beats, and TURN where the bar starts. Drag the point and the bar is written again. The menu has EUCLID 3, 5 and 7, ON THE BEAT and THE 3-3-2, and the feels STRAIGHT, SWING, PUSH, LAID BACK, ACCENT and HALF SWING.

Commands: [`rhythm.show`](cmd-pattern.md#rhythm-show), [`rhythm.make`](cmd-pattern.md#rhythm-make), [`rhythm.density`](cmd-pattern.md#rhythm-density), [`rhythm.feel`](cmd-pattern.md#rhythm-feel).

### The rhythm path

Place: the rhythm panel's strip: REC and WANDER.

The path of the rhythm cube is the row, one place a bar. WANDER moves the density from its value now to the other end, over the bars of the pattern. REC, then a drag of the point, writes the drag over the bars. A pad shorter than two bars is first made four bars long. A pitched pattern needs two bars or more.

Commands: [`rhythm.path`](cmd-pattern.md#rhythm-path).

### A part's own clock

Place: the rhythm panel's menu, under AT A SECTION.

START AGAIN (RESET) starts the track's pattern from step 1 at each new section. CARRY ON (FREE) keeps counting from the start of the song. A pattern of 7 steps against 16 meets it again every 7 bars, and CARRY ON keeps that cycle through a section.

Commands: [`track.clock`](cmd-track.md#track-clock).

### The roll

Place: the middle of the page, on a pitched track.

Time goes across and pitch goes up. Click a key at the left to hear it. In DRAW, click an empty place to add a note, drag to set its length, and click a note to remove it. Drag a note to move it, or its end to change its length. In SELECT, drag a box around notes. In SUB, drag a box to make a SUB. Click a word to change it.

Commands: [`note.add`](cmd-pattern.md#note-add), [`note.remove`](cmd-pattern.md#note-remove), [`note.edit`](cmd-pattern.md#note-edit), [`sel.set`](cmd-select.md#sel-set), [`sel.toggle`](cmd-select.md#sel-toggle), [`sel.move`](cmd-select.md#sel-move), [`sel.length`](cmd-select.md#sel-length), [`sub.add`](cmd-select.md#sub-add), [`sub.resize`](cmd-select.md#sub-resize), [`sub.move`](cmd-select.md#sub-move), [`words.edit`](cmd-words.md#words-edit), [`note.word`](cmd-pattern.md#note-word), [`roll.scrollx`](cmd-pattern.md#roll-scrollx).

### The drum grid

Place: the middle of the page, on a DRUMS track.

Each row is a pad. Click a step to add or remove a hit, drag up or down for its velocity, and Shift-click to accent it. Click a pad's name to hear and select it. Double-click to open its sound. The field beside the name sets the pad's own length, 1 to 256 steps, or 0 to follow the KIT. The ACCENT row accents every pad on a step.

Commands: [`drum.hit`](cmd-drum.md#drum-hit), [`drum.accent`](cmd-drum.md#drum-accent), [`drum.velocity`](cmd-drum.md#drum-velocity), [`drum.accentStep`](cmd-drum.md#drum-accentstep), [`drum.pad`](cmd-drum.md#drum-pad), [`drum.length`](cmd-drum.md#drum-length), [`drum.sound`](cmd-drum.md#drum-sound).

### The steps

Place: the middle of the page, on a MONO track in STEPS view.

Each column is a step. Drag the note up or down for its pitch. GATE turns the step on or off. TIE holds the note into the next step. SLIDE moves the pitch to the next note without a new attack. ACCENT plays the step harder. This is the way of writing of an old bass sequencer, and it suits the ACID mangle.

Commands: [`step.pitch`](cmd-pattern.md#step-pitch), [`step.gate`](cmd-pattern.md#step-gate), [`step.tie`](cmd-pattern.md#step-tie), [`step.slide`](cmd-pattern.md#step-slide), [`step.accent`](cmd-pattern.md#step-accent), [`step.velocity`](cmd-pattern.md#step-velocity).

### The sub chain

Place: the strip under the notes, when the pattern has a SUB.

A SUB is a box of steps with several versions, which play in turn as the pattern repeats. The numbers choose the SUB and the letters the version to edit. Drag a letter to change the order. REPEATS plays a version 1 to 16 times, normally 1. The buttons add an empty version, duplicate one or delete one. KEEP A ONLY turns version A into ordinary notes.

Commands: [`sub.pick`](cmd-select.md#sub-pick), [`sub.show`](cmd-select.md#sub-show), [`sub.moveVar`](cmd-select.md#sub-movevar), [`sub.rep`](cmd-select.md#sub-rep), [`sub.addVar`](cmd-select.md#sub-addvar), [`sub.dupVar`](cmd-select.md#sub-dupvar), [`sub.delVar`](cmd-select.md#sub-delvar), [`sub.dissolve`](cmd-select.md#sub-dissolve).

### Velocity and the lanes

Place: the bottom of the page.

VELOCITY is how hard each note is struck, and RELEASE VEL how fast its key comes up. Each further tab is a lane, up to 32. + LANE adds one for the voice, the filter, an envelope, the mix, an effect or a picture. Drag across the lane to draw. The last two buttons make the lanes shorter or taller.

Commands: [`lane.tab`](cmd-automation.md#lane-tab), [`lane.add`](cmd-automation.md#lane-add), [`lane.dst`](cmd-automation.md#lane-dst), [`lane.set`](cmd-automation.md#lane-set), [`lane.zoom`](cmd-automation.md#lane-zoom), [`sel.velocity`](cmd-select.md#sel-velocity).

### A lane's settings

Place: the row above a lane.

STEPS is the lane's own length: 1 to 256, or 0 for the pattern's. LOOP repeats it, ONCE holds the last value, and PING-PONG turns back at each end. The switch turns the lane on or off. The shape between steps is STEP, GLIDE, CURVE, RISE or FALL. INT sets how strongly the shape acts: 0 to 100%, normally 50.

Commands: [`lane.length`](cmd-automation.md#lane-length), [`lane.play`](cmd-automation.md#lane-play), [`lane.on`](cmd-automation.md#lane-on), [`lane.shape`](cmd-automation.md#lane-shape), [`lane.intensity`](cmd-automation.md#lane-intensity).

### A lane's tools

Place: beside the lane's settings.

DRAW and LINE choose what a drag does: free values or a straight line. RAMP writes a rise from end to end. SMOOTH evens the steps, INVERT turns the lane upside down, RANDOM writes new values and HUMAN moves each a little. CLEAR empties the lane. The bin removes it.

Commands: [`lane.tool`](cmd-automation.md#lane-tool), [`lane.line`](cmd-automation.md#lane-line), [`lane.ramp`](cmd-automation.md#lane-ramp), [`lane.smooth`](cmd-automation.md#lane-smooth), [`lane.invert`](cmd-automation.md#lane-invert), [`lane.randomize`](cmd-automation.md#lane-randomize), [`lane.humanize`](cmd-automation.md#lane-humanize), [`lane.clear`](cmd-automation.md#lane-clear), [`lane.remove`](cmd-automation.md#lane-remove).

### The selection

Place: the right end of the lane tabs, while notes are selected.

Copy, cut, paste, duplicate, delete, flip (pitch upside down), reverse (backwards), quantise (onto the grid), split and join. The keys are Cmd-C, X, V, D and A, Backspace, and Escape for none. The left and right arrows move the notes a step, and up and down a step of the scale. With Shift they move a bar or an octave.

Commands: [`sel.copy`](cmd-select.md#sel-copy), [`sel.cut`](cmd-select.md#sel-cut), [`sel.paste`](cmd-select.md#sel-paste), [`sel.dup`](cmd-select.md#sel-dup), [`sel.delete`](cmd-select.md#sel-delete), [`sel.flip`](cmd-select.md#sel-flip), [`sel.reverse`](cmd-select.md#sel-reverse), [`sel.quantize`](cmd-select.md#sel-quantize), [`sel.split`](cmd-select.md#sel-split), [`sel.join`](cmd-select.md#sel-join), [`sel.all`](cmd-select.md#sel-all), [`sel.none`](cmd-select.md#sel-none), [`sel.nudge`](cmd-select.md#sel-nudge).

### The note panel

Place: beside the velocity lane, while notes are selected.

These settings apply to every selected note. VEL is 1 to 127. REL VEL is the release, normally 64. CHANCE is the chance that the note plays, in percent. WHEN is ALWAYS, 1 IN 2, 1 IN 3, 1 IN 4, FILL or NOT FILL. RATCHET repeats the note within its step. SLIDE and ACCENT are switches. The OCT buttons move the notes an octave.

Commands: [`sel.field`](cmd-select.md#sel-field).

## Related topics

- [Notes and the note editor](../notes.md)
- [Chords and voices](../chords.md)
- [Rhythm from numbers](../rhythm.md)
- [Mangles and transform lanes](../mangles.md)
- [Modulation](../modulation.md)
- [The score](../score.md)
- [The timeline](../timeline.md)
- [Mangles](ref-mangles.md)
- [Keyboard shortcuts](ref-keys.md)
- [The ARRANGE page](page-arrange.md)
- [Pattern and note commands](cmd-pattern.md)
