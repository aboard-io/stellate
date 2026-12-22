# The GENRE DESIGN page

<!-- reference -->

GENRE is the tool of DESIGN that makes the rules of a kind of music. A genre holds drums, tunes, chords, a form and settings, and COMPOSE writes songs from them.

Open a genre, change it, hear a song of it, and save it. A saved genre is listed on COMPOSE with those of the program, and stays on this machine. A change to a genre does not change songs already made from it.

The genres are listed on the left. The middle has seven views. SKETCH has the music, VARY the variations, CAST the settings and sounds, and FEEL the tempo and density. RULES has what each song keeps, CODE the rules as text, and ABOUT the notes.

A tune is written in degrees and not in notes, so it can follow the chords. 1 is the root of the chord, 8 is the octave over it, and A, B and C are the three steps below 1. FOLLOW, on CAST, sets how a tune moves with the chords.

The seed is a number that decides every choice left to chance. The same genre with the same seed makes the same song. Another seed makes another song by the same rules.

## When a tune returns

To write a form in which a tune comes back changed:

1. Find a model, such as Mozart, Sonata K. 545, first movement: the run of bars 5 to 8 returns in the left hand at bars 50 to 53.
2. Compare Beethoven, Sonata Op. 2 No. 1, first movement.
   The quiet opening returns loud at bar 101.
3. Click CODE.
4. Click RIVER FORM.
   A form of 96 bars replaces the text.
5. Click HEAR IT.
   The lead plays its tune at bar 37, and the tune returns at bar 73 with a choir.
6. Find the name CALL in the text.
   Each time a player has the name, it plays the same pattern.
7. Change the name in the last section that has it.
   The player makes a new pattern there.

## Making a genre from another

To start from a genre of the program and keep your own:

1. Click GENRE at the top of DESIGN.
2. Type a part of a name in the find field.
3. Click the genre.
   A copy opens, with MINE in its name.
4. Drag TEMPO on CAST.
5. Click HEAR IT.
   A song of the genre plays.
6. Click SAVE.
7. Type a name and press Return.
   The genre joins the list on COMPOSE.

## Writing the drum bar

To change the drums of a genre:

1. Open a genre.
2. Click a step of the row KICK, on SKETCH.
   A hit appears.
3. Click it again.
   The hit becomes an accent.
4. Click it once more to remove it.
5. Drag along the row HAT to paint several hits.
6. Click HEAR IT.
   The song plays with the new bar.

## Writing a tune for one section

To give a section a bass line of its own:

1. Open a genre.
2. Click EDIT FORM on SKETCH.
3. Click the section in the form.
4. Click the plus beside BASS in PARTS.
   A copy of the tune opens, and the section plays it.
5. Click cells of the row 1 for the root of the chord.
6. Drag to the right from a note to hold it.
7. Click HEAR IT.
   The line follows the chords of the section.

## Changing the chords of the chorus

To write a progression for one section:

1. Click EDIT FORM on SKETCH.
2. Click a section in the form, such as CHORUS or DROP.
3. Click the plus beside PROGRESSIONS.
   A copy opens for the section.
4. Click TYPE.
5. Type II V VI IV and press Return.
   Four new chords show.
6. Click HEAR IT.
   The section plays the new chords.

## Adding a variation to a tune

To let a tune change from section to section:

1. Click VARY.
2. Click the plus beside LEAD.
3. Choose ADD UP.
   The variation opens, with outlines where the tune was.
4. Drag BY to set the number of degrees.
5. Drag WEIGHT to the right to have it chosen more often.
6. Click NEW SEED.
   Another song plays, with the variation in some sections.

## Making every song rise to its end

To set rules for the length and the loudness:

1. Click RULES.
2. Choose RISE under ENERGY.
   The bars of the drawing grow from left to right.
3. Type 32 in LEAST and 64 in MOST.
4. Click CHORUS beside ALWAYS.
5. Choose UP 1 under KEY.
   The key goes up one semitone at the peak.
6. Click HEAR IT to play a song of these rules.

## Making a genre from the open song

To use a song as a model for others:

1. Open the song.
2. Click GENRE at the top of DESIGN.
3. Click FROM SONG.
   The sections, chords, tunes and drums of the song become a genre.
4. Click NEW SEED on VARY.
   Another song in the same manner plays.
5. Click SAVE to keep the genre.

## The parts of the page

### The genres

Place: The left of the page.

The list has your genres first, with a star, and those of the program after them. The field finds one by name. Click a genre to open it. A genre of the program opens as a copy with MINE in its name. NEW starts a plain genre, and FROM SONG makes one from the open song. The bin deletes a genre of yours.

Commands: [`design.genre.open`](cmd-design-genre.md#design-genre-open), [`design.genre.blank`](cmd-design-genre.md#design-genre-blank), [`design.genre.search`](cmd-design-genre.md#design-genre-search), [`design.genre.remove`](cmd-design-genre.md#design-genre-remove), [`design.genre.fromSong`](cmd-design-genre.md#design-genre-fromsong).

### Hear it and save

Place: The bar over the middle.

HEAR IT plays a song of the genre in place of yours, which returns at STOP, at Escape or on another page. MAKE keeps that song as the open song, after a question. SAVE keeps the genre. The two arrows undo and redo changes to the genre. The buttons on the right choose the view.

Commands: [`design.genre.hear`](cmd-design-genre.md#design-genre-hear), [`design.genre.hearStop`](cmd-design-genre.md#design-genre-hearstop), [`design.genre.make`](cmd-design-genre.md#design-genre-make), [`design.genre.save`](cmd-design-genre.md#design-genre-save), [`design.genre.view`](cmd-design-genre.md#design-genre-view), [`design.genre.undo`](cmd-design-genre.md#design-genre-undo), [`design.genre.redo`](cmd-design-genre.md#design-genre-redo).

### Library

Place: The bar over the middle.

Lists drum patterns and themes of the library that are near this genre, up to eight for each player. A choice replaces the grid of that player, and is fitted to the steps of the genre. Any theme can go to any player.

Commands: [`design.genre.take`](cmd-design-genre.md#design-genre-take).

### Script

Place: The bar over the middle.

Opens the genre as text on SCRIPT. RUN there makes the genre again. One line sets each thing: the name, the drums, a tune, the chords as numerals, a player with its sound and colour, a rule, the origin, and related genres. MUSICAL TRADITION groups the genre in the catalogue.

Commands: [`design.genre.script`](cmd-design-genre.md#design-genre-script), [`design.genre.name`](cmd-design-genre.md#design-genre-name), [`design.genre.drums`](cmd-design-genre.md#design-genre-drums), [`design.genre.lane`](cmd-design-genre.md#design-genre-lane), [`design.genre.chords`](cmd-design-genre.md#design-genre-chords), [`design.genre.member`](cmd-design-genre.md#design-genre-member), [`design.genre.colour`](cmd-design-genre.md#design-genre-colour), [`design.genre.rule`](cmd-design-genre.md#design-genre-rule), [`design.genre.flag`](cmd-design-genre.md#design-genre-flag), [`design.genre.origin`](cmd-design-genre.md#design-genre-origin), [`design.genre.map`](cmd-design-genre.md#design-genre-map), [`design.genre.kin`](cmd-design-genre.md#design-genre-kin), [`design.genre.tradition`](cmd-design-genre.md#design-genre-tradition), [`design.genre.score`](cmd-design-genre.md#design-genre-score), [`design.genre.motion`](cmd-design-genre.md#design-genre-motion).

### Form

Place: SKETCH, the top.

One block for each section, with its bars and the chance that it plays. EDIT FORM makes the form your own. Click a block to choose the section, drag it to move it, and drag its right end to change its length. Role, bars, repeats and chance then have controls. The plus adds a section at the end.

Commands: [`design.genre.sec.add`](cmd-design-genre.md#design-genre-sec-add), [`design.genre.sec.fill`](cmd-design-genre.md#design-genre-sec-fill), [`design.genre.sec.clear`](cmd-design-genre.md#design-genre-sec-clear), [`design.genre.sec.remove`](cmd-design-genre.md#design-genre-sec-remove), [`design.genre.sec.move`](cmd-design-genre.md#design-genre-sec-move), [`design.genre.sec.role`](cmd-design-genre.md#design-genre-sec-role), [`design.genre.sec.bars`](cmd-design-genre.md#design-genre-sec-bars), [`design.genre.sec.reps`](cmd-design-genre.md#design-genre-sec-reps), [`design.genre.sec.keep`](cmd-design-genre.md#design-genre-sec-keep), [`design.genre.sec.to`](cmd-design-genre.md#design-genre-sec-to), [`design.genre.sec.size`](cmd-design-genre.md#design-genre-sec-size), [`design.genre.sec.copy`](cmd-design-genre.md#design-genre-sec-copy), [`design.genre.sec.pick`](cmd-design-genre.md#design-genre-sec-pick).

### Progression

Place: SKETCH, under the form.

The chords of the section, one block each. Drag a block up or down to change its degree, and drag its right edge to change its length by half bars. Click it for its degree, its quality and DELETE. The plus adds a chord. TYPE takes them all as numerals, such as II V VI IV.

Commands: [`design.genre.bars`](cmd-design-genre.md#design-genre-bars), [`design.genre.cycle`](cmd-design-genre.md#design-genre-cycle), [`design.genre.prog.chord`](cmd-design-genre.md#design-genre-prog-chord), [`design.genre.prog.chordAdd`](cmd-design-genre.md#design-genre-prog-chordadd), [`design.genre.prog.chordRemove`](cmd-design-genre.md#design-genre-prog-chordremove), [`design.genre.prog.set`](cmd-design-genre.md#design-genre-prog-set).

### Bass, keys and lead

Place: SKETCH, the middle.

Three grids, with a row for each degree and a column for each step. Click a cell for a note, and again for a rest. Drag to the right from a note to hold it. The button in the title makes the tune one bar or two. A second bar starts as a copy of the first.

Commands: [`design.genre.note`](cmd-design-genre.md#design-genre-note), [`design.genre.tune.cell`](cmd-design-genre.md#design-genre-tune-cell), [`design.genre.tune.length`](cmd-design-genre.md#design-genre-tune-length), [`design.genre.tune.set`](cmd-design-genre.md#design-genre-tune-set).

### Drums

Place: SKETCH, the bottom.

One bar, with a row for each drum and a column for each step. There are 16 steps, or 12 in 3/4 and 12/8. A click makes a hit, a second click an accent, and a third nothing. Drag along a row to paint the same. A change of meter cuts or fills every grid to the new number of steps.

Commands: [`design.genre.drum`](cmd-design-genre.md#design-genre-drum), [`design.genre.beat.hit`](cmd-design-genre.md#design-genre-beat-hit), [`design.genre.beat.set`](cmd-design-genre.md#design-genre-beat-set).

### Parts

Place: SKETCH, the right.

Every progression, tune and drum bar of the genre. Click one to give it to the chosen section. ANY lets the seed choose. The plus makes a copy to change, the pencil renames, and the bin deletes. Each player keeps one tune at least.

Commands: [`design.genre.prog.add`](cmd-design-genre.md#design-genre-prog-add), [`design.genre.prog.rename`](cmd-design-genre.md#design-genre-prog-rename), [`design.genre.prog.remove`](cmd-design-genre.md#design-genre-prog-remove), [`design.genre.tune.add`](cmd-design-genre.md#design-genre-tune-add), [`design.genre.tune.rename`](cmd-design-genre.md#design-genre-tune-rename), [`design.genre.tune.remove`](cmd-design-genre.md#design-genre-tune-remove), [`design.genre.beat.add`](cmd-design-genre.md#design-genre-beat-add), [`design.genre.beat.rename`](cmd-design-genre.md#design-genre-beat-rename), [`design.genre.beat.remove`](cmd-design-genre.md#design-genre-beat-remove), [`design.genre.sec.prog`](cmd-design-genre.md#design-genre-sec-prog), [`design.genre.sec.tune`](cmd-design-genre.md#design-genre-sec-tune), [`design.genre.sec.beat`](cmd-design-genre.md#design-genre-sec-beat), [`design.genre.sec.parts`](cmd-design-genre.md#design-genre-sec-parts).

### Chance

Place: VARY, the top.

VARY is the chance that a section plays a variation, 0% to 100%, and 50% by default. SEED is the number of the song. NEW SEED takes another seed and plays its song. The length and the tempo of the song show beside it.

Commands: [`design.genre.vary`](cmd-design-genre.md#design-genre-vary), [`design.genre.seed`](cmd-design-genre.md#design-genre-seed), [`design.genre.reseed`](cmd-design-genre.md#design-genre-reseed).

### Sequences

Place: VARY, the left.

Lists the tune of each player and the drums, with the variations under each. The plus adds one: UP moves it up, SHIFT makes it later, THIN removes notes, ORN adds ornaments, REV plays it backwards, and EDIT copies it for you to change. The drums have FILL, a roll. IN chooses what the section plays.

Commands: [`design.genre.seq`](cmd-design-genre.md#design-genre-seq), [`design.genre.var.add`](cmd-design-genre.md#design-genre-var-add), [`design.genre.sec.use`](cmd-design-genre.md#design-genre-sec-use).

### The variation

Place: VARY, the right.

The chosen tune on a large grid, with outlines where its source has notes. The list chooses the kind, and BY how far it goes. WEIGHT is how often the variation is chosen beside the others, and 0 is never. The bin deletes it. The speaker plays it alone. TEXT, on a tune, takes it as typed degrees.

Commands: [`design.genre.var.remove`](cmd-design-genre.md#design-genre-var-remove), [`design.genre.var.kind`](cmd-design-genre.md#design-genre-var-kind), [`design.genre.var.n`](cmd-design-genre.md#design-genre-var-n), [`design.genre.var.w`](cmd-design-genre.md#design-genre-var-w), [`design.genre.cell`](cmd-design-genre.md#design-genre-cell), [`design.genre.zoom`](cmd-design-genre.md#design-genre-zoom), [`design.genre.type`](cmd-design-genre.md#design-genre-type), [`design.genre.length`](cmd-design-genre.md#design-genre-length), [`design.genre.hit`](cmd-design-genre.md#design-genre-hit), [`design.genre.listen`](cmd-design-genre.md#design-genre-listen), [`design.genre.rows`](cmd-design-genre.md#design-genre-rows).

### Settings and sounds

Place: CAST.

TEMPO is in beats per minute, and SWING goes from 0 up. The lists choose METER, KEY, the MODE of the chords, the SCALE of the tunes, FOLLOW and the size of the CHORDS. The rest choose the FORM, the bars of a SECTION, how KEYS and LEAD play, the KIT and the AMP. SOUNDS chooses the instrument of each player.

Commands: [`design.genre.num`](cmd-design-genre.md#design-genre-num), [`design.genre.pick`](cmd-design-genre.md#design-genre-pick), [`design.genre.sound`](cmd-design-genre.md#design-genre-sound).

### The feel cube

Place: FEEL.

A cube of TEMPO, SWING and DENSITY, with a point for this genre. Drag the point to change all three. DENSITY removes the weakest drum hits or fills gaps. Each small square is a genre: click one to add it to a path. REC records the genres that a drag passes, and WANDER chooses six.

Commands: [`design.genre.density`](cmd-design-genre.md#design-genre-density), [`design.genre.wander`](cmd-design-genre.md#design-genre-wander), [`design.genre.record`](cmd-design-genre.md#design-genre-record).

### Rules

Place: RULES, the top.

CHANGE takes a new variation every section, bar, 2 bars or 4 bars. LEAST and MOST limit the length in bars. ALWAYS names the sections that every song must have. NO REPEATS stops a section from playing twice in a row. ENERGY is the loudness from start to end, drawn below. KEY raises the key at the peak.

Commands: [`design.genre.each`](cmd-design-genre.md#design-genre-each), [`design.genre.span`](cmd-design-genre.md#design-genre-span), [`design.genre.must`](cmd-design-genre.md#design-genre-must), [`design.genre.norep`](cmd-design-genre.md#design-genre-norep), [`design.genre.curve`](cmd-design-genre.md#design-genre-curve), [`design.genre.lift`](cmd-design-genre.md#design-genre-lift).

### Tuning and ensemble

Place: RULES, under ALWAYS.

TUNING takes a tuning from CHORDS for the whole song, and is EQUAL by default. ENSEMBLE says how the players share the space. DRONE holds the home note in the lowest part, and RESPONSE gives lead and keys a bar each in turn. INTERLOCK divides the eighth notes between them, and FLEXIBLE leans all ahead of the beat or behind it. AUTO is the default.

Commands: [`design.genre.tuning`](cmd-design-genre.md#design-genre-tuning), [`design.genre.practice`](cmd-design-genre.md#design-genre-practice).

### Code

Place: CODE.

Rules as SPL. EXAMPLE and RIVER FORM replace the text with a finished one. The function sections(form) returns the list of sections, and players() up to four more players. In a section, a name for a pattern brings back the same pattern, and REST silences a player. RETURNS opens the procedure on a tune that returns.

Commands: [`design.genre.code`](cmd-design-genre.md#design-genre-code), [`design.genre.codeExample`](cmd-design-genre.md#design-genre-codeexample).

### About

Place: ABOUT.

YEAR and PLACE say when and where the music began. SLOWEST and FASTEST limit the tempo, and the seed chooses between them. NONE keeps the tempo of CAST. TAGS and NOTES are free text. All of it is saved with the genre.

Commands: [`design.genre.year`](cmd-design-genre.md#design-genre-year), [`design.genre.place`](cmd-design-genre.md#design-genre-place), [`design.genre.range`](cmd-design-genre.md#design-genre-range), [`design.genre.tags`](cmd-design-genre.md#design-genre-tags), [`design.genre.notes`](cmd-design-genre.md#design-genre-notes).

## Related topics

- [Genres and the composer](../genres.md)
- [Generative music](../generative.md)
- [The Library](../library.md)
- [Studios and rooms](../studios.md)
