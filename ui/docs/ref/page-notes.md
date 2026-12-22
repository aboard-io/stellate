# The NOTES page

<!-- reference -->

Choose EDIT NOTES in Arrange. The pattern stays open as the song plays. USES lists the sections that share it. Choose COPY FOR SECTION before changing one ending. BACK TO returns to that section. On touch, read the line above the grid. COPY NOTES gives this section its own notes. If it already has its own, VARIATION adds a new section for your next edit.,The middle of the page changes with the track. A track of notes shows the ROLL: the pattern's notes as bars, higher is higher in pitch, longer is longer. A drum track shows the DRUM GRID, a row a pad. A MONO track can also show STEPS, the acid way: a note, a gate, a tie, a slide and an accent on every step.,FOLD changes the rows you see. SCALE shows the song scale. CHORD shows the chord tones and bass notes for the section you opened. Both keep the notes you wrote visible. ACTIVE shows only pitches already in the pattern. Choose NONE for every pitch. On touch, tap the tool name to find FOLD.,Choose TRIAD and point at an empty row to see the chord and its notes. On touch, hold your finger on the grid. In a pentatonic scale, the picker lists the roots that work. If a chord cannot fit, try one of the suggested rows. Your pattern stays unchanged until you find a fit.,Choose SELECT and pick two notes. The distance between them appears in semitones. Select a whole chord and look at the lit keys. Which note is lowest? Select just the lowest note and press OCT with the up arrow. Select the chord again. Did its name change? Which note is lowest now?,Under the notes are the lanes. The first is VELOCITY, how hard each note is struck. Every other lane holds a value per step for any setting of the machine, so a filter can open and close in time with the notes.,Above the notes is the chain of MANGLES: generators that write notes as the pattern plays, and rewriters that change the notes going past. A singing track has WORDS there too, and its syllables sit over its notes.,Give a sound its own rhythm. Set a lane to 15 steps while the pattern plays 16. Watch the green line return one step earlier each time. Listen for the moment the movement lines up with the notes again. Set the lane length to 0 to follow the part.

## Move the accent without moving the beat

To do this:

1. Select some drum hits with a gap between them. In Notes, open Tools and choose Moving accents.
2. Compare Original and With accents. Every third attack gets a lift. The white marks show how hard you played each note.
3. Switch Count to Steps. A rest now counts too. Which hits lost their accent?
4. Move Skip by one. Listen again. Try a negative Strength to soften those hits.
5. Keep accents changes the notes. Accent alternate loops saves both versions in a SUB.

## Find the opening drums at the end of RIVER

To do this:

1. Open RIVER and stop playback. In NOTES, choose DRUMS and the INTRO pattern.
2. Open 2 USES. Section 2 is INTRO B. Where do the same drums come back?
3. Choose section 19, OUTRO. Look across the tracks in ARRANGE. What else came back with the drums?
4. Return to NOTES. Choose 2 USES, then COPY NOTES FOR and OUTRO.
5. The copy now says 1 USE. You can change the ending and leave the opening alone. Undo to share the drums again.

## Bring a part back

To do this:

1. In NOTES, choose a pattern you want to hear again. Open USES. A pattern outside the song says PLACE instead.
2. For four new bars, choose ADD SECTION. It takes the current pattern from every unmuted track. Undo to try a different entrance.
3. To use an existing section, choose USE IN. Look for REST to fill a gap. REPLACE swaps out the pattern in that section. The old pattern stays on the track.
4. Play across the entrance. Does the part arrive too soon? Undo and try a later section.
5. An edit to the notes follows the pattern everywhere. For a different ending, choose COPY NOTES FOR before editing.

## Keep one variation and change another

To do this:

1. Open a SUB made with Drifting rhythm. Let B play three times. Choose A, then SOURCE.
2. Run the script and change Step shift. Pick just C in the comparison.
3. Listen to both versions. Does B still play three times before C moves?
4. Choose UPDATE SUB to keep the new C. Undo brings back the old one.

## Write a bass line

To do this:

1. Pick the bass track, then press DRAW (or D).
2. Turn on SNAP TO SCALE so every note lands in the song's scale.
3. Drag across the ROLL where a note should start and stop.
4. Drag a note to move it, or its end to make it longer.
5. Press PLAY on the top bar to hear the loop as you work.

## Program a drum beat

To do this:

1. Pick a drum track. The DRUM GRID shows a row for each pad.
2. Click the squares where each pad should hit.
3. Shift-click a hit to accent it, or drag it up or down for its velocity.
4. Click a pad's name to hear it. Double-click to change its sound.

## Copy a phrase later in the pattern

To do this:

1. Press SELECT (or S) and drag a box around the notes.
2. Press Cmd-D, or the duplicate button, to put a copy right after them.
3. Nudge the copy with the arrow keys. Shift with up or down moves one octave. Shift with left or right moves one bar at the current step rate.

## Make a filter sweep with a lane

To do this:

1. On a track with a sustained sound, add a CUTOFF lane under the notes. On touch, open LANES and tap ADD.
2. Draw low bars on the left and high bars on the right. Listen to the jump in brightness with STEP.
3. Choose GLIDE and raise INTENSITY to 100%. Follow the white line. How slowly can you make the filter open?
4. Compare LOOP with PING-PONG. Does the sound jump back to dark or retrace the sweep?

## Vary part of a pattern each time round

To do this:

1. Find a pattern you like. Choose SUB and draw a box around its last few notes. This ending is A.
2. Copy A with the two sheets button. On touch, open SUBS and tap Copy. You are now editing B.
3. Change one note in B. Loop the pattern. Can you hear the endings take turns?
4. Choose A and set Repeats to 3. Now B comes around only once every four loops.
5. Choose B and try Keep B Only. Undo brings back both endings.

## Give a singer words

To do this:

1. Pick the singing track and draw its melody.
2. Open WORDS, then LYRIC, and type the words.
3. Use a hyphen to hold a vowel over the next note, an underline to breathe.
4. Press WRITE. To change one syllable later, click the word above its note.

## Areas and controls

### THE PATTERNS

along the top, beside the page's name.

The arrow beside USES lists every pattern on this track, up to 64. Pick one to edit. During playback it starts on the next bar. On the small display, open Pattern and tap Uses or Place. The buttons on the right start, duplicate, delete or clear a pattern. Grooves opens the library and saves a groove.

See also: [`pattern.launch`](cmd-pattern.md#pattern-launch), [`pattern.new`](cmd-pattern.md#pattern-new), [`pattern.dup`](cmd-pattern.md#pattern-dup), [`pattern.delete`](cmd-pattern.md#pattern-delete), [`pattern.clear`](cmd-pattern.md#pattern-clear), [`groove.save`](cmd-transport.md#groove-save), [`library.open`](cmd-view.md#library-open), [`library.keep`](cmd-view.md#library-keep).

### THE TRACK'S FEEL

HUMAN and GROOVE, before the pattern's small buttons.

HUMAN plays each note of the track a little off in time and level, the same on every play: 0 is exact. LATE plays the whole track late, up to half a step, or early below 0: a drummer behind the beat or pushing it.

See also: [`track.human`](cmd-track.md#track-human), [`track.groove`](cmd-track.md#track-groove).

### THE RHYTHM CUBE

RHYTHM, under MORE beside GROOVES: a panel at the right.

A row's bar is a place in a cube: HITS (how many of the row's steps), SYNC (toward the off-beats) and TURN. RHYTHM shows it at the right, every place drawn as its bar: drag the point and the bar is rewritten, one undo a drag. Under it the feel as a curve; a feel button retimes the notes. MORE has Euclid, the density swept and the clock.

See also: [`rhythm.show`](cmd-pattern.md#rhythm-show), [`rhythm.make`](cmd-pattern.md#rhythm-make), [`rhythm.density`](cmd-pattern.md#rhythm-density), [`rhythm.feel`](cmd-pattern.md#rhythm-feel).

### THE RHYTHM PATH

the rhythm cube's strip: REC and WANDER.

The rhythm cube's path is the row bar by bar, a place a bar. WANDER sweeps the density from where it is to the other end over the bars. REC, then a drag of the point, lays the drag over the bars. A pattern of one bar: a drum's pad is made four bars long for it; a pitched pattern needs two bars or more. Each is one undo step.

See also: [`rhythm.path`](cmd-pattern.md#rhythm-path).

### A PART'S OWN CLOCK

RHYTHM, under MORE.

A pattern keeps its own length: 7 steps against 16 come round together every 7 bars. At a new section a track's patterns start again (RESET), or carry on counting from the song's start (FREE), so a 7-step part keeps its cycle through the change.

See also: [`track.clock`](cmd-track.md#track-clock).

### THE TOOLS

the first row of the page.

Choose DRAW (D), SELECT (S) or SUB (B). On a poly track, switch NOTE to TRIAD. Move across empty cells and watch the keys light up. Drag right to set the length of the whole chord. On touch, tap the tool name, choose CHORDS and hold the grid to see the pitches before you lift your finger. Choose NOTE to draw one pitch again. COPY ABC copies the pattern as ABC notation.

See also: [`roll.draw`](cmd-pattern.md#roll-draw), [`roll.select`](cmd-pattern.md#roll-select), [`roll.sub`](cmd-pattern.md#roll-sub), [`pattern.name`](cmd-pattern.md#pattern-name), [`pattern.len`](cmd-pattern.md#pattern-len), [`track.div`](cmd-track.md#track-div), [`notes.view`](cmd-pattern.md#notes-view), [`notes.svg`](cmd-pattern.md#notes-svg).

### WORDS

the second row, at the left, on a singing track.

The WORDS menu opens the LYRIC box, speaks the pattern's words once with SAY IT, sets the LANGUAGE (English, church Latin or Japanese), and lets this track sing another track's words. With a word picked, the row shows how it is sung, how EARLY its consonants start, and SAY IT AS, to change how the word sounds everywhere in the song.

See also: [`words.open`](cmd-words.md#words-open), [`words.set`](cmd-words.md#words-set), [`voice.say`](cmd-voice.md#voice-say), [`track.lang`](cmd-track.md#track-lang), [`track.wordsFrom`](cmd-track.md#track-wordsfrom), [`words.pick`](cmd-words.md#words-pick), [`note.lead`](cmd-pattern.md#note-lead), [`words.pron`](cmd-words.md#words-pron).

### TOOLS

Beside NOTES or in the view menu on the small display.

Select a note with space after it. Open Tools and choose Ripple. Switch off the first hit. Can you still hear where the beat began? Compare Original and Hear the ripples. ALL USES changes every return. Choose ONE SECTION (SECTION on touch) and a bar range for just one return. KEEP THE RIPPLES writes the change. Close the panel to leave the notes alone.

### THE MANGLES

the second row, beside WORDS.

The pattern's chain of mangles, left to right in the order they play. + MANGLE adds one: a generator (EUCLID, ARP, ACID ...) or a rewriter (SCALE, HARMONY, OCTAVE ...). Click a mangle to show its settings underneath; there you can turn it off, move it earlier or later, or remove it. MANGLE SETS loads a saved chain or keeps this one.

See also: [`mangle.add`](cmd-mangle.md#mangle-add), [`mangle.saveSet`](cmd-mangle.md#mangle-saveset), [`mangle.select`](cmd-mangle.md#mangle-select), [`mangle.bypass`](cmd-mangle.md#mangle-bypass), [`mangle.left`](cmd-mangle.md#mangle-left), [`mangle.right`](cmd-mangle.md#mangle-right), [`mangle.remove`](cmd-mangle.md#mangle-remove), [`mangle.param`](cmd-mangle.md#mangle-param).

### ZOOM

the second row, at the far right.

Four small buttons: the first two make the steps narrower or wider, the other two make the rows shorter or taller.

See also: [`roll.zoom`](cmd-pattern.md#roll-zoom).

### THE ROLL

the middle of the page, on a track of notes.

Click a key to hear it. In DRAW, drag to add a note. Click to erase it. Drag its body to move it or its end to resize it. Box notes with SELECT or make a loop with SUB. Click a word to edit it. In touch EDIT, left and right move a selection one step. BEAT moves it one beat. SHORT and LONG move only the ends.

See also: [`note.add`](cmd-pattern.md#note-add), [`note.remove`](cmd-pattern.md#note-remove), [`note.edit`](cmd-pattern.md#note-edit), [`sel.set`](cmd-select.md#sel-set), [`sel.toggle`](cmd-select.md#sel-toggle), [`sel.move`](cmd-select.md#sel-move), [`sel.length`](cmd-select.md#sel-length), [`sub.add`](cmd-select.md#sub-add).

### THE DRUM GRID

the middle of the page, on a drum track.

Click a square to add or remove a hit. Drag up or down for strength. Shift-click to accent one drum. The ACCENT row brings out every drum on a step. On touch, tap HIT for ACCENT or ACCENT ALL. Set a pad's step count beside its name to loop it independently. Enter 0 to follow the kit. On touch, select the pad and open PATTERN for its length.

See also: [`drum.hit`](cmd-drum.md#drum-hit), [`drum.accent`](cmd-drum.md#drum-accent), [`drum.velocity`](cmd-drum.md#drum-velocity), [`drum.accentStep`](cmd-drum.md#drum-accentstep), [`drum.pad`](cmd-drum.md#drum-pad), [`drum.length`](cmd-drum.md#drum-length), [`drum.sound`](cmd-drum.md#drum-sound).

### THE STEPS

the middle of the page, on a MONO track in STEPS view.

Drag a note up or down to change pitch. GATE turns a step on or off. Try TIE to hold one note into the next step. Try SLIDE on the next note to hear the pitch glide into it. ACCENT gives the attack more bite. On touch, choose TIE, SLIDE or ACCENT at the top, then tap the row below the notes. Steps remembers this choice separately from the drum grid. A room's AC also sets how hard the note hits.

See also: [`step.pitch`](cmd-pattern.md#step-pitch), [`step.gate`](cmd-pattern.md#step-gate), [`step.tie`](cmd-pattern.md#step-tie), [`step.slide`](cmd-pattern.md#step-slide), [`step.accent`](cmd-pattern.md#step-accent), [`step.velocity`](cmd-pattern.md#step-velocity).

### THE SUB CHAIN

the strip under the notes, when the pattern has a SUB.

A SUB lets part of a pattern change each time it comes around. Numbers choose the box. Letters choose the variation you edit. A green bar shows which one is playing and fills up as it repeats. On touch, look for EDIT and PLAY. Drag a letter to change the order or use the arrows on touch. KEEP B ONLY leaves B as ordinary notes and removes the other variations.

See also: [`sub.pick`](cmd-select.md#sub-pick), [`sub.show`](cmd-select.md#sub-show), [`sub.moveVar`](cmd-select.md#sub-movevar), [`sub.rep`](cmd-select.md#sub-rep), [`sub.addVar`](cmd-select.md#sub-addvar), [`sub.dupVar`](cmd-select.md#sub-dupvar), [`sub.delVar`](cmd-select.md#sub-delvar), [`sub.dissolve`](cmd-select.md#sub-dissolve).

### VELOCITY AND THE LANES

the bottom of the page.

Velocity measures how hard you strike a note. Release Vel measures how fast you let go. Choose + Lane to move a setting. The numbered list reaches all 32 lanes. Draw by hand or use Line. Loop starts over. Once holds the last value. Ping-Pong reverses every other pass. Shape sets how values change between steps. Intensity controls how much you hear.

See also: [`lane.tab`](cmd-automation.md#lane-tab), [`lane.add`](cmd-automation.md#lane-add), [`lane.dst`](cmd-automation.md#lane-dst), [`lane.length`](cmd-automation.md#lane-length), [`lane.play`](cmd-automation.md#lane-play), [`lane.on`](cmd-automation.md#lane-on), [`lane.shape`](cmd-automation.md#lane-shape), [`lane.intensity`](cmd-automation.md#lane-intensity).

### THE SELECTION

the right end of the lane tabs, while notes are selected.

ALL includes notes beyond a shortened loop. NONE clears the selection. The bin deletes it. OCT moves 12 semitones even with scale snap on. Paste starts at the playhead or, when stopped, after the selection or at step 1. Duplicate repeats. Flip mirrors pitch. Backwards reverses time. Quantise aligns to the grid. Split cuts a note. Join connects touching notes of equal pitch.

See also: [`sel.copy`](cmd-select.md#sel-copy), [`sel.cut`](cmd-select.md#sel-cut), [`sel.paste`](cmd-select.md#sel-paste), [`sel.dup`](cmd-select.md#sel-dup), [`sel.delete`](cmd-select.md#sel-delete), [`sel.flip`](cmd-select.md#sel-flip), [`sel.reverse`](cmd-select.md#sel-reverse), [`sel.quantize`](cmd-select.md#sel-quantize).

### THE NOTE PANEL

beside the velocity lanes, while notes are selected.

The selected notes' settings, set for all of them together: VEL, REL VEL (its release velocity, 64 unless set), the CHANCE it plays, WHEN it plays (ALWAYS, 1 IN 2 to 1 IN 4, FILL or NOT FILL), RATCHET (repeats within its step), SLIDE and ACCENT.

See also: [`sel.field`](cmd-select.md#sel-field).
