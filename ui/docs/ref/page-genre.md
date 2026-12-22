# The GENRE DESIGN page

<!-- reference -->

Each genre starts with drums, bass, keys and lead. In CODE you can invite up to four more players. RIVER FORM brings in bells and a choir. Choose RETURNS to see what Mozart and Beethoven changed when a tune came back.,Open a factory genre to work on a copy. SAVE keeps your rules on this machine and adds the genre to COMPOSE. You can change or delete those rules later. Songs you already made keep their notes.,A theme uses numbers so it can travel from chord to chord. Start on 1, climb to 8 and you have an octave. For the three steps below 1, use A, B and C. FOLLOW controls how the line moves with the chords.

## When a tune returns

To do this:

1. Mozart, Piano Sonata K. 545, first movement. In bars 5-8 the right hand runs up and down. Tap once for each bar. Four taps and the run is over.
2. Start at bar 46. Keep tapping. In bars 50-53 the left hand takes the run down low. The right hand now plays short chords. Eight bars this time.
3. Beethoven, Piano Sonata Op. 2 No. 1, first movement. The opening climbs out of a quiet pickup. At bar 101 the left hand lands hard on the first beat.
4. Count bars 1-8 and 101-108. Both times the music stops on the eighth bar. Which change gave the return more weight, the new attack or the wait before it?
5. Try RIVER FORM. Follow the lead at bars 37-44 and 73-80. The call and reply still take eight bars. Who joins the lead the second time?
6. To see the parts, open CODE on the large display. Find CALL and ANSWER. Each name belongs to one player. Giving it to another player starts a separate part.

## Let the bells reply

To do this:

1. Save your piece. In GENRE, open SYNTHPOP. Choose CODE, RIVER FORM and HEAR IT.
2. Play from bar 37. Listen for the bells in the reply at bar 41. At bar 73 the choir joins the returning tune.
3. In players(), change FM BELL to HARP. Press HEAR IT again. Which reply leaves more room for the lead?

## Who gets the pause?

To do this:

1. In Beethoven's Fifth, first movement, compare measures 21 and 268. The violins hold a note. On the return, an oboe fills the pause.
2. Save your piece. In Genre, open Synthpop. Choose Code, River Form and Hear It.
3. Compare bars 41 and 77. Follow the bells through both replies. Which player joins the second time?
4. Find both ANSWER lines in Code. The bells keep ECHO. The choir joins with CROWN. Does the reply feel longer even though it still takes four bars?

## Change the chord under a returning tune

To do this:

1. Save your piece. In GENRE, open SYNTHPOP with seed 1. Choose CODE, RIVER FORM and HEAR IT.
2. Compare bars 73 and 81. The choir sings B-flat major first, then D minor. Can you hum the F that both chords share?
3. In CODE, change for landing in [0, 1] to for landing in [0, 0]. Press HEAR IT again. How does bar 81 feel now?
4. Try [0, 4]. The number in roots picks a scale degree from 1 to 7 for that bar. A zero keeps the original chord.

## Make a genre from one you like

To do this:

1. On DESIGN, click GENRE in the tools.
2. Type part of a genre's name in the box under GENRES, then click the genre.
3. Change its drums, its themes or its tempo.
4. Click HEAR IT: a new song in your genre plays.
5. Click SAVE and give it a name. COMPOSE lists it with the rest.

## Write a drum pattern

To do this:

1. Open a genre, or click NEW.
2. In DRUMS, click the steps of the KICK row where the kick falls.
3. Click a hit again to make it an accent, and once more to take it out.
4. Click HEAR IT.

## Write a bass line

To do this:

1. Open a genre, or click NEW.
2. In the form, click the section to write it for. In PARTS, click + beside BASS for a theme of its own.
3. In BASS, click the row of 1 where the bass plays the chord's root. Drag right to hold it.
4. Click the row of 5, or of A below the root, for the notes between.
5. Click HEAR IT: the line follows the chords.

## Change the chords of the chorus

To do this:

1. In the form, click a CHORUS.
2. In PARTS, click + beside PROGRESSIONS: a copy for the chorus alone.
3. Drag its chords up or down: try IV, V, I, I.
4. Click HEAR IT and listen for the chorus.

## Vary a theme across a song

To do this:

1. On VARY, click + beside LEAD and pick UP.
2. Click + again and pick EDIT, then click notes on its grid.
3. Set VARY to 50%.
4. On SKETCH, click EDIT FORM, choose a section, then on VARY pick what the lead plays IN it.
5. Click HEAR IT, then NEW SEED for another song.

## Make every song build up

To do this:

1. On RULES, pick ENERGY: RISE.
2. Set LEAST to 32 and MOST to 64.
3. Click CHORUS under ALWAYS, then NO REPEATS.
4. Pick KEY: UP 1.
5. Click HEAR IT; NEW SEED for another song.

## Choose the sections in code

To do this:

1. On CODE, click EXAMPLE.
2. Change the list sections returns.
3. Click HEAR IT: the song follows the list.

## Areas and controls

### THE GENRES

the left, under the tools.

Your genres first, each with a star, then the factory's. Type in the box to find one by name. Click a genre to open it: a factory genre opens as a copy of your own, named after it. NEW starts a plain genre. The bin deletes the genre picked, if it is yours, and asks first.

See also: [`design.genre.open`](cmd-design-genre.md#design-genre-open), [`design.genre.blank`](cmd-design-genre.md#design-genre-blank), [`design.genre.search`](cmd-design-genre.md#design-genre-search), [`design.genre.remove`](cmd-design-genre.md#design-genre-remove).

### HEAR IT AND SAVE

the top of the middle.

HEAR IT plays your draft in place of your song, the whole sketch or one section looped. STOP, Escape or another page brings your song back. MAKE THE SONG keeps it as your song, after asking. NEW GENRE FROM THIS SONG reads the open song as a draft. SAVE keeps the genre. The arrows beside SCRIPT undo and redo edits to the draft.

See also: [`design.genre.hear`](cmd-design-genre.md#design-genre-hear), [`design.genre.hearStop`](cmd-design-genre.md#design-genre-hearstop), [`design.genre.make`](cmd-design-genre.md#design-genre-make), [`design.genre.fromSong`](cmd-design-genre.md#design-genre-fromsong), [`design.genre.save`](cmd-design-genre.md#design-genre-save), [`design.genre.view`](cmd-design-genre.md#design-genre-view).

### FROM THE LIBRARY

beside SAVE.

A menu of THE LIBRARY's drum patterns and themes near this genre: its own family's first, then those of its feel and tempo, up to eight for each chair. Pick one and it replaces that chair's grid, fitted to the genre's steps. Any theme can go into any chair.

See also: [`design.genre.take`](cmd-design-genre.md#design-genre-take).

### DRUMS

SKETCH, the bottom.

The drum bar the chosen section plays. A row a drum, a column a step: 16 steps a bar, or 12 in 3/4 and 12/8. Click a step for a hit, again for an accent, again for nothing. Drag along a row to paint the same. Changing the meter cuts or pads every lane and theme to the new number of steps.

See also: [`design.genre.drum`](cmd-design-genre.md#design-genre-drum).

### THEMES

SKETCH, over the drums.

Three grids: bass, keys, lead, each in its player's colour. A row a degree of the scale, 9 at the top, 1 the chord's root, A to C below. Click for a note, again for a rest. Drag right from a note to hold it on. The button in the title makes the theme one bar or two.

See also: [`design.genre.note`](cmd-design-genre.md#design-genre-note).

### CHORDS

SKETCH, under the form.

The progression the chosen section plays, a block a chord, as wide as its beats. Drag a chord up or down to change its degree: I is the key's own chord, IV and V the usual others. Drag its right edge to make it longer or shorter, by half bars. Click it to pick its degree or its quality, or to delete it. + adds a chord, TYPE types them all as numerals.

See also: [`design.genre.bars`](cmd-design-genre.md#design-genre-bars), [`design.genre.cycle`](cmd-design-genre.md#design-genre-cycle).

### FEEL, SETTINGS AND SOUNDS

FEEL and CAST.

FEEL is a cube: TEMPO, SWING, DENSITY. The point is this genre. DENSITY thins or fills its own drums a hit at a time. The stones are genres: click one to add it to the set list, a path in PATHS. WANDER walks one, REC takes the genres a drag passes. CAST has TEMPO and SWING as numbers, every setting, and what each member plays.

See also: [`design.genre.density`](cmd-design-genre.md#design-genre-density), [`design.genre.wander`](cmd-design-genre.md#design-genre-wander), [`design.genre.record`](cmd-design-genre.md#design-genre-record), [`design.genre.num`](cmd-design-genre.md#design-genre-num), [`design.genre.pick`](cmd-design-genre.md#design-genre-pick), [`design.genre.sound`](cmd-design-genre.md#design-genre-sound).

### TUNING, ENSEMBLE AND TRADITION

the right, under the settings.

TUNING tunes the whole song with a preset from CHORDS. ENSEMBLE says how the players share space: a drone under the voice, lead and keys taking turns, or interlocking between each other's notes. In a script, tradition() groups related genres in the catalogue, dice_score() plays a printed historical score instead, and motion_insert() moves one member's insert between two amounts.

See also: [`design.genre.tuning`](cmd-design-genre.md#design-genre-tuning), [`design.genre.practice`](cmd-design-genre.md#design-genre-practice), [`design.genre.tradition`](cmd-design-genre.md#design-genre-tradition), [`design.genre.score`](cmd-design-genre.md#design-genre-score), [`design.genre.motion`](cmd-design-genre.md#design-genre-motion).

### THEMES AND VARIATIONS

VARY.

Left: each theme, the drums, and their variations. + adds one: UP, SHIFT, THIN, ORN, REV, FILL (a drum roll), EDIT (a copy). Right: the one picked, on a grid, what it was made from outlined. Click a note, drag right to hold it, click again for a rest. A drum step goes hit, accent, off. WEIGHT: how often. The speaker plays it alone. TEXT types it. IN picks what the chosen section plays of it.

See also: [`design.genre.seq`](cmd-design-genre.md#design-genre-seq), [`design.genre.var.add`](cmd-design-genre.md#design-genre-var-add), [`design.genre.var.remove`](cmd-design-genre.md#design-genre-var-remove), [`design.genre.var.kind`](cmd-design-genre.md#design-genre-var-kind), [`design.genre.var.n`](cmd-design-genre.md#design-genre-var-n), [`design.genre.var.w`](cmd-design-genre.md#design-genre-var-w), [`design.genre.cell`](cmd-design-genre.md#design-genre-cell), [`design.genre.zoom`](cmd-design-genre.md#design-genre-zoom).

### SONG

VARY, the top, and SKETCH's form.

How a song is made. VARY: the chance a section plays a variation, picked by weight. SEED: the same seed makes the same song. NEW SEED makes and plays the next. Beside them, the song the seed makes. Over the form: the chosen section's role, bars, times in a row and the chance it plays. EDIT FORM makes the form shown your own to change.

See also: [`design.genre.vary`](cmd-design-genre.md#design-genre-vary), [`design.genre.seed`](cmd-design-genre.md#design-genre-seed), [`design.genre.reseed`](cmd-design-genre.md#design-genre-reseed), [`design.genre.sec.add`](cmd-design-genre.md#design-genre-sec-add), [`design.genre.sec.fill`](cmd-design-genre.md#design-genre-sec-fill), [`design.genre.sec.clear`](cmd-design-genre.md#design-genre-sec-clear), [`design.genre.sec.remove`](cmd-design-genre.md#design-genre-sec-remove), [`design.genre.sec.move`](cmd-design-genre.md#design-genre-sec-move).

### A SKETCH SONG

SKETCH.

The genre as a song sketch on one screen. Across the top, the form: a block a section, in its role's colour. Click one to choose it, drag it to move it, drag its right end to resize it. Under it, the chords each plays. PARTS, down the right: click a progression, theme or drum bar to give it to the chosen section. + makes a copy to change. A drag is one undo step.

See also: [`design.genre.prog.add`](cmd-design-genre.md#design-genre-prog-add), [`design.genre.prog.set`](cmd-design-genre.md#design-genre-prog-set), [`design.genre.prog.rename`](cmd-design-genre.md#design-genre-prog-rename), [`design.genre.prog.remove`](cmd-design-genre.md#design-genre-prog-remove), [`design.genre.prog.chord`](cmd-design-genre.md#design-genre-prog-chord), [`design.genre.prog.chordAdd`](cmd-design-genre.md#design-genre-prog-chordadd), [`design.genre.prog.chordRemove`](cmd-design-genre.md#design-genre-prog-chordremove), [`design.genre.tune.add`](cmd-design-genre.md#design-genre-tune-add).

### RULES

RULES.

What every song must keep. CHANGE: a new variation every 1, 2 or 4 bars, not only per section. LEAST and MOST: the song's length in bars. ALWAYS: roles every song plays. NO REPEATS: never the same section twice in a row. ENERGY: how loud the sections run, from start to end. KEY: a key change up at the peak. On the right, the curve.

See also: [`design.genre.each`](cmd-design-genre.md#design-genre-each), [`design.genre.span`](cmd-design-genre.md#design-genre-span), [`design.genre.must`](cmd-design-genre.md#design-genre-must), [`design.genre.norep`](cmd-design-genre.md#design-genre-norep), [`design.genre.curve`](cmd-design-genre.md#design-genre-curve), [`design.genre.lift`](cmd-design-genre.md#design-genre-lift).

### CODE

CODE.

EXAMPLE and RIVER FORM replace the code in this draft. Save your edits first. Type def sec and press Tab to get def sections(form). Genre rules cannot run song commands. In sections(form), give a player a name for a pattern. Repeat the name to link it. REST silences that player. Use variation(part, section, bar, now) to choose a variation or bar(part, section, bar, steps) to edit the steps.

See also: [`design.genre.code`](cmd-design-genre.md#design-genre-code), [`design.genre.codeExample`](cmd-design-genre.md#design-genre-codeexample).

### ABOUT

ABOUT.

The year it began and the place, the slowest and fastest tempo (a song's tempo is picked between them by the seed; NONE keeps TEMPO), tags and notes. Saved with the genre.

See also: [`design.genre.year`](cmd-design-genre.md#design-genre-year), [`design.genre.place`](cmd-design-genre.md#design-genre-place), [`design.genre.range`](cmd-design-genre.md#design-genre-range), [`design.genre.tags`](cmd-design-genre.md#design-genre-tags), [`design.genre.notes`](cmd-design-genre.md#design-genre-notes).

### A GENRE AS A SCRIPT

SCRIPT, beside FROM THE LIBRARY.

Every factory genre is a program in SPL. SCRIPT opens the genre in DESIGN's SCRIPT tool as its program; RUN makes it again. Its lines are typed commands the grids share: name and family, drums or a lane as text, chords as numerals (II V I VI), a member's sound, level and colour, rules and habits, when and where it began, map place and kin, variations, form.

See also: [`design.genre.script`](cmd-design-genre.md#design-genre-script), [`design.genre.name`](cmd-design-genre.md#design-genre-name), [`design.genre.drums`](cmd-design-genre.md#design-genre-drums), [`design.genre.lane`](cmd-design-genre.md#design-genre-lane), [`design.genre.chords`](cmd-design-genre.md#design-genre-chords), [`design.genre.member`](cmd-design-genre.md#design-genre-member), [`design.genre.colour`](cmd-design-genre.md#design-genre-colour), [`design.genre.rule`](cmd-design-genre.md#design-genre-rule).
