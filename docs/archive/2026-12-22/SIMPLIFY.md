# The simplification pass

One goal: simplicity and consistency. The rules are [HIG.md](HIG.md). This is the plan for applying them to the
whole machine, and the record of what was done.

## What the survey found

**The toolkit is already small; the pages go round it.** `kit.js` has one bar, one field, one button and one meter,
and every control can be bound to a command (`C.bind`), which knows its own label, range, tip and whether it can run.
But:

- 662 buttons are placed by hand in nine heights (18 at 256 places, 20 at 66, 16 at 34, 22, 24, 14, 30, 36, 28).
- `col: 'select'` is written 146 times and `'amber'` 101 times. Colour is chosen at the call site, so it means
  something different on each page.
- There are six kinds of heading. Page headers start their controls at seven different x offsets, all literals.
- A page's views are shown six ways: tabs, segments, rows of buttons, a toggle that renames the page, hidden child
  pages, and whole-page swaps.
- Two fonts are duplicates (`head` is `ui`, `label` is `small`).
- LO-RES already lays pages out as rows of commands (`LO.form`). HI-RES places every control by x and y.

**The command graph is large and flat.** 1,278 commands; 363 need another command first. The same thing is offered
in several places: the follow-chords menu four times, master level three times, the output meter twice in the
chrome, add-track three times, tuning twice, the console three times.

**Expert settings sit beside everyday ones.** SOUND shows DAC bits, rate and law next to cutoff. MIX's master strip
shows dither and tape. SAMPLE shows era, interpolation and codec. Empty things are drawn: SOUND's two unused
operators, DESIGN's empty node, knob and microcode panels, MOD's sixteen empty route groups.

**SPL can already do most of this.** A script can run 1,205 of the commands, and `C.describe` turns any command into
data. Panels, studios, rooms and loss panels are already declared as SPL or JSON and drawn by generic code.

## The idea

Three moves, in this order. Each makes the next one cheap.

1. **Make the element smart, not the page.** One call, `K.control`, draws the right element for a command and takes
   its colour from the panel it is in. `K.form` lays out rows of them. Then a panel is a list of command names.
2. **Declare what is pushed down in SPL.** A folded panel is a *face*: a script in `ui/spl/faces` that lists
   commands, rows and shapes. Pushing a control down is moving a line from a page's JavaScript into a face. The
   person can open the face and move it back.
3. **Replace groups of bars with a picture where one exists.** (The radar once planned for an operator's levels and a
   voice's character is retired: its axes were unrelated. Those stay bars; an effect draws what it does,
   docs/PICTURES.md.) An X-Y point for cutoff and resonance, the envelope's corners. Each handle stays a bound value, so
   MODULATE and AUTOMATE still work on it.

No new C++. New JavaScript only in the toolkit (the smart control, the form, the header, the fold, the two shapes)
and it replaces more page code than it adds.

## Stages

### 1. Institutions

- [x] `docs/HIG.md`: the rules.
- [ ] `tools/hig.mjs`: counts breaches per file (control heights off the scale, literal colours, literal header
      offsets, old font names, raw hex) against `tools/hig-baseline.json`; fails when a count rises. Run with the
      type check.
- [ ] Kit: a panel's colour reaches its bars, lit buttons and tabs.
- [ ] Kit: `K.control`, `K.form`, `K.more`.
- [ ] Kit: `V.header` lays out back, views and actions, and overflows into MORE.
- [ ] Kit: `K.xy` (`K.radar` retired; an effect's picture is `K.picture`).
- [ ] SPL: the `faces` library, `ui/spl/faces`, and the catalog's check of them.

### 2. Screens, worst first

Each page: header through `V.header`; views as tabs; expert controls into its face; empties removed; duplicates
turned into links; heights and colours onto the scale.

| Page | Keep on the page | Push down or remove |
|---|---|---|
| Chrome | transport, tempo, key, tabs, tracks, keys | the second output meter; ZONES and LOOPER shortcuts by the keyboard (they have pages) |
| SOUND | name, preset, operators in use, filter, envelope | DAC bits, rate, law, slop, age, cards, PARA, TRIG, tuning into VOICE's face; unused operators become one ADD; operator levels as bars; cutoff and resonance as one point |
| MOD | LFOs, the routes that exist | the sixteen empty groups become one ADD ROUTE; drag an LFO onto a control |
| MIX | strips, sends, master level | master's gain match, mono, dither, tape, ceiling into the master's face; MOVES stays on PERFORM only |
| NOTES | tools, pattern, grid, velocity | human, groove, the lane tools row, glide and accent (SOUND's) into faces |
| ARRANGE | sections, grid, add and copy | the monitor column's copies of VID and MIX; follow menus per row |
| VID | picture, timeline, layers | the nine views become tabs with the rest in MORE; per-layer expert settings into faces |
| DESIGN | tools, designs, the patch | the empty NODE, KNOBS and MICROCODE panels until a node is chosen; the second console button |
| SAMPLE | library, waveform, USE, chop | era, interpolation, codec, import era into its face |
| CHORDS | progressions, the sequence, follow | tuning and SCL (SOUND's face has them) |
| The rest | | headers, views, heights, colours |

### 3. Workflows

- A command that needs a table operator, a cube, a group or a selection makes it (HIG 11).
- Drag an LFO onto any bound control to route it (HIG 10).
- One home per command; the other places become links (HIG 7).
- No confirmation where undo restores it.

### 4. Follow the graph

Walk every scope of the registry against the rules: each command has one home, a label of at most 12 characters, a
tip, and is reachable in at most three presses from its page. Fix what the walk finds; record the counts here.

## Record

### Institutions
- `docs/HIG.md`, and `tools/hig.mjs` with its baseline, run with the type check (`npm run` typecheck chain).
- Kit (`ui/os/toolkit/form.js`): `K.control`, `K.form`, `K.more`, `K.xy`, `K.source` (`K.radar` retired: docs/PICTURES-SURVEY.md). A panel's `own`
  colour reaches its bars, lit buttons and shapes. `V.header` lays out back, views and actions, with MORE.
- Commands that know themselves: a value command may give `choices` and `fmtOf` by its arguments, so
  `patch.value` knows FILTER is a list and GLIDE reads in ms. `track.tuning` lists its tunings.
- Faces (`ui/os/app/faces.js`, `ui/spl/faces`, `use "faces"`): the VOICE panel is `faces/voice.spl`. RUN on a face
  keeps yours. The catalog checks every face.
- Pictures (`ui/os/core/defs.js`): `D.filterCurve`, `D.envFn`, `D.soundArt`, `D.lfoArt`. Drawn under the filter's
  point, in the filter, LFO and preset menus, on the LFO chips, beside the sound's name, on every track row, and
  (`D.eqArt`) beside each MIX strip's EQ switch.
- Moving pictures: `D.settingArt(key, value)` gives a setting's effect on a wave as a function of place and
  time (BITS in steps, RATE held, LAW, AGE, CARDS, DRIVE, GLIDE, ACCENT and more); the `patch.value` command
  carries it as `art`, so `K.control` draws it (`K.tiny`) in any cell wide enough. Still for a person who asks for
  less motion.

### Screens
| Page | What changed |
|---|---|
| Chrome | one output meter (the status line's); each track row shows its sound |
| SOUND | header through `V.header`, KIND one menu; VOICE is a face: cutoff and resonance one point over the filter's curve, six amounts bars in rows that share their columns, the converter, tuning, wear and PARA under MORE; LFO chips to drag onto controls |
| SOUND, operators | one MORE for all four cards: unison, sub, pitch mod, pan, velocity and the envelope's numbers under it; folded, the envelope is a picture as tall as the card, dragged by its corners; an empty slot is its tile alone; CHIP is a kind among the kinds (`chip.op`); the chip's and driver's tick tables sit beside the LFOs, one home each |
| MOD | only groups with a route are drawn; one ADD ROUTE; header through `V.header` |
| MIX | header actions; strips in their track's colour; the master's once-a-song settings under MORE; MOVES lives on PERFORM only |
| NOTES | one header (patterns as tabs), one tool row, one fold; glide and accent left to SOUND |
| VID | five views as tabs, the rest under MORE; one fold a panel; BLEND has one home; CLIPS lists what is there, with one ADD |
| SAMPLE, AUDIO, CHORDS, TABLE | headers through `V.header`; era and codec, tuning, under folds; empty rows and boxes gone; VOICES and FIFTHS are tabs |
| DESIGN | the seven tools are the header's tabs; NEW, USE, FACTORY, STUDIOS in the header; empty DESIGNS and NODE panels not drawn; knob names and microcode under one fold |
| ARRANGE | the monitor column removed, the timeline takes the width; ARRANGE and PERFORM as tabs; zoom, follow, track copy and delete under MORE |
| COMPOSE | its own UNDO button removed (the command stays); search over the list; one primary a panel |
| HELP, FILES, MIDI, LOOPER, MEMORY | tabs are the header's; ICONS under MORE; LOOPER's CC and LEARN in the body |
| CHIP, DRIVER, PLACE | back to their parent in the header; an empty page is one ADD button; the track's colour |
| STUDIOS, DJ, FM, VOICE, PAINT | one header; heights on the scale (lesson buttons were 44 and 48); empty captions gone |
| SOUND, cubes | an expanded cube is laid over the page (the four cards and the voice panel not drawn under it): its set, path, rule, wrap, origin and axes down the left, every view as tabs; a CUBE LFO's chip is its cube |
| CUBE (was TABLE) | the AUTOMORPH panel (AIM, ON, its loop, its legs, CLEAR) is gone from every view: beside the set is the song's PATHS, the one set of path tools; an automorph already there is a path on the cube in the cube's colour, named on the strip and edited there, and KEEP on the strip (`paths.fromMorph`) puts it in PATHS, the operator walking it (one undo step); AIM and the legs stay LO-RES MORPH's and commands. the CUBE view is four of the kit's views at once instead of its own turned picture; GALLERY a view of its own; GENERATE one menu for the ways a set is made |
| CHORDS | three views as tabs (CUBE, VOICES, FIFTHS); under CUBE the chord row's WALK buttons fold away, the arrows in the cube are them |
| NOTES | the RHYTHM menu becomes a panel (its menu kept as the panel's MORE) |
| MOD | the CUBE LFO's SHAPE and Y bars become its cube; PATHS one row of sources |
| CHIP, VOICE, ARRANGE, PERFORM | their own cube drawings (the tick bars alone, V.cubeView's wire, V.cubeGlyph) are K.cube |
| PLACE (HIG 13) | the stage is a cube, `pl.cube` in the track's colour: AZIMUTH (wrapped), DISTANCE (log metres), HEIGHT; every placed track a point of its own in its colour (the kit's several points: a press chooses the track, a drag moves its place, one undo step), the same points MIX's STAGE shows from the front; what is read there a wave quieter and duller further off. It replaces the hand-drawn room and the three fields (now under MORE). Its path is the track's motion: the pattern's three place lanes, one round a pattern (`place.orbit` WANDER, `place.path` REC and RETRACE, `place.still` STILL in the header); while the song plays the point is where the lanes have it (`A.placeAt`, the live point). The strip says where in degrees and metres. A drag on an OFF track puts it on PHONES. LO-RES PLACE keeps one point and the others as named places (`V.placeCube`) |
| MOD (HIG 13) | an LFO's RATE, DELAY and DEPTH are not one place (no corners to show), so bars. Its shape is: every LFO but a generator (S&H, SMOOTH RANDOM, GLIDE S&H, DRAWN) is a point in its cube, LFO SHAPES unless SET chose another. The closed-form shapes are that set's nine places (`M.LFO_PLACE_SHAPES`): a click on one's picture is that shape exactly, a drag between two blends them (CUBE), one undo step; the cube is drawn as SLICES' row (each frame's picture over the line the point rides, the cycle at the point a band over it), so the LFO's own picture and the shape bars are gone. SHAPE stays a menu: it lists the generators too. REC, RETRACE and WANDER (`lfo.record`, `lfo.wander`) make a sound path routed to LFO n SHAPE; the engine's place for each LFO (`lfoPos`) is the amber ring while it plays. One strip for the page (`md.k`) speaks for the LFO cube under the pointer, else the first. SOUND's LFO chips show the same cube as a glyph. PATHS is one line when the library is empty and tall enough for the chosen path's tools when not |
| MIX (HIG 13) | a second view, STAGE (`mix.view`): one cube, `mx.stage`, every track a point in its colour (the kit's several points: a press chooses the track, a drag moves it, one undo step): LEFT-RIGHT its pan, NEAR-FAR its level in dB (up is nearer), DRY-WET its send A. A track PLACE puts is PLACE's point (LEFT-RIGHT its azimuth in front, -90 to 90 degrees; NEAR-FAR its distance; `A.stageOwn`), so the stage and PLACE are one place seen twice. The chosen track's automation is its path (its PAN, LEVEL and SEND A lanes, or its place lanes; `A.stagePath`), made by REC or RETRACE (`mix.path`) or WANDER (`mix.wander`, a drift about where it stands, home again each round), each point live where its lanes have it while the song plays. Points that stand on one another (two tracks panned and levelled alike) fan out round where they stand while the pointer is over them, a 1 px line back to the place, each its own spot to press and drag (the kit's, any cube of several points). LEVEL, PAN and A faders stay under it, a column a track. STRIPS stays the first view. The send effects stay bars: a delay's TIME and a reverb's SIZE slide the pitch when swept (docs/CUBE.md, Kernel cubes), so a small move is not a small change until corners are crossfaded |
| MIX's desk (v-desk.js) | no cube: the master EQ's LOW, MID and HIGH are three gains of one curve, and the curve is the picture to drag (HIG 9); MONO, A/B and the phase meter are switches and a meter |
| AUDIO | no cube: clips on bars and a take's waveform are times, not places |
| DESIGN's GENRE (HIG 13) | FEEL is the cube, `dg.feel`: TEMPO, SWING, DENSITY (drum hits a bar of 16). The point is the genre's draft; DENSITY is a real value: read through the rhythm cube's RANK (`S88Rhythm.fromHits`), a step down takes the bar's weakest hit away, a step up fills its strongest empty step, so a small move is one hit (`design.genre.density`, the bar it began from kept while the drag lasts). The genres are marks you fly to (the set list's, the tradition's, then up to 40 spread over the cube, each named); a click on one adds it to the SET LIST, a path of the song's PATHS library (a set list or a lesson order), edited on the cube (added, moved, reordered, taken out); WANDER walks six genres near each other (`design.genre.wander`), REC snaps a gesture to the genres it passes (`design.genre.record`), each one undo step. The tradition by year is the other path, read-only. SETTINGS shows KEY, MODE, CHORDS, KIT; the other choices and the TEMPO and SWING bars are under MORE |
| DESIGN's effects, mixers, wipes and voices (HIG 13) | no cube: a design's knobs are whatever its SPL declares (BITS, RATE, DRIVE, TONE), not one place with corners to show; a kernel cube (corners as curves, read with MIX) needs the engine to mix kernels first (docs/CUBE.md, Kernel cubes: a design). The scope and harmonics are pictures of the signal, not paths |
| PAINT's PALETTE (HIG 13) | the colour cube is the face, `paint.pl.cube`: RED, GREEN, BLUE (0 to 15, the field's own guns), the corners black, the guns, their mixes, white; a drag of the point is one undo step. The run from the drawing colour to the background is the gradient, a path through the cube drawn and edited as one (ORIGINAL): a place dragged is that entry's colour, a click adds a place (sets the entry there), a double-click straightens one to its neighbours' mid colour, each one undo step; TRY RAMP shows it straight, TRY CYCLE looping, read-only. The GRADIENT tool fills from the drawing colour over its RANGE (paint-shapes.js), not yet to the background: when its range follows the run, the gradient edited here is the one it fills. The three bars are under MORE (the cube folds away for them) |
| PAINT's other panels, PHOTO, TEXT, MOVE, BRUSH | no cube: a brush, a word and a photo's retouch are pixels and choices; MOVE's steps are a path drawn on the canvas already |
| VID | no cube and no path, honestly: its views are a sequencer of clips on bars, and a transition is a kind (a wipe, a fade) and a length in beats, one number moving one way; a path through a cube would draw a line along one edge. A transition's curve, if it gets one, is a lane (HIG 9), not a cube |
| FILES, MEMORY, HELP | no cube: lists of files, counts of memory, pages of text. HELP's CUBES chapter has THE COLOUR CUBE and THE FEEL OF A GENRE, each with its moving picture |
| ART, FACEPLATE, ICON EDITOR | no cube: pixels and a faceplate's layout, places on a flat picture with no third value that is one place with them |
| VID's MOTION and SOLID (v-motion.js) | no cube: the stage is already the picture of a shape's two axes, its path drawn and edited by the PATH tool; a third axis (size, depth) would cover the picture it moves on |
| LO-RES (HIG 13) | one cube screen, `LO.cube` (lo-kit.js), for every card that has a cube on HI-RES: the kit's cube bare in SLICES (each pad two axes under a finger; the third is the next pad's, so no side strip says it again), its named places as big buttons (a tap goes there; a hold adds the place to the path walked, or starts one from the point), REC and WANDER under them, the sound's paths a row below (`LO.pathRow`: a tap walks one, again stops it; CLEAR; RETRACE). A path's places are not dragged one by one on LO-RES (11 px handles): a path is made by a gesture, a hold, WANDER |
| LO-RES SOUND | a TABLE operator's face is its cube, first on OPERATOR, in the operator's colour, its paths under it; X, Y, Z by number and MORPH folded under MORE. Other operators stay bars: FM, PD, PLUCK, SAMPLE have no place in a set. VOICE leads with THE FILTER, HI-RES's own description (`V.filterCube`, LO.cube, `lo.vc.k`): the point dragged one undo step, its places a tap, REC and WANDER (`filter.record`, `filter.wander`), the envelope and the path the filter walks drawn; the three bars under a fold. The envelope is edited by its bars there, and a library path laid on it is HI-RES's |
| LO-RES CUBE | the CUBE view is `LO.cube` with one VIEW button that turns through the views (the five buttons gone), the named places, REC, WANDER, the paths row; X, Y, Z and the 3D waterfall under MORE; the line of instructions gone |
| LO-RES NOTES | PATTERN leads with the rhythm cube (DENSITY, SYNCOPATION, TURN; the track's colour), Euclid's, the beat and the 3-3-2 its named places, each a picture of its bar; FEWER and MORE gone (they are the cube's X); the RHYTHM sheet is THE FEEL. REC and WANDER as HI-RES's (`rhythm.path`: the row bar by bar), the bar playing the path's point; too low for the tools under the places, they are a column of squares and the side widens so the places stay a finger wide |
| LO-RES MOD | an LFO's cube as HI-RES's (`LO.cube`), its nine shapes the named places, three by three, each a finger (the frames' own handles are narrower than a finger by touch, so none), REC and WANDER; a generator keeps its picture; a PATHS view: the song's library a row each (its ribbon, its name, LAY on the operator), NEW, MAKE (a sheet of the derive), DUP, DELETE, the chosen path's name, RESET/FREE, BARS, RATIO, colour; the sound's own paths with KEEP. `paths.*` leaves LO.EXCLUDE (only `paths.save`, a script's, stays) |
| LO-RES CHIP | as HI-RES: CUBE, CUBE Y and CUBE Z are one CUBE tab, its cube HI-RES's own (`V.chip.tickDesc`, LO.cube), the ticks a path; the newest tick is the point (dragged, one undo step), the corners named places (a tap moves the newest tick there, a hold adds a tick there, `chip.place`), REC (a drag a tick at a time, `chip.record`) and WANDER (sixteen ticks, looping, `chip.wander`). Under it each register's bars. TICK, CLEAR, LOOP and REL take the three at once |
| LO-RES CHORDS | held upright (the page 300 high and more) SEQUENCE draws the harmony cube under the tiles (HI-RES's description, `V.harmonyDesc`, bare, the whole width: a triad 35 by 42), the sequence its path, to see; WANDER and KEEP under it. A place's handle a finger's size would sit across the triads' names, so the path is edited by CHORD's WALK and NEXT. On its side (200 high) a triad would be 35 by 11 to 22 px: the tiles and the WALK buttons alone |
| LO-RES VOICE | no new cube: the sung vowel cube is a picture of where the singer is (no point to set), already THROAT's; VOWEL is two values, the vowel square an X-Y point with its path |
| LO-RES MIX, PLACE | PLACE is `LO.cube` with HI-RES's stage (`V.placeCube`): the point, AHEAD, LEFT, RIGHT and BEHIND as its named places, REC and WANDER (its motion, `place.path`, `place.orbit`), STILL while it moves; the three numbers under a fold. MIX's STRIP ends with THE STAGE, the same cube for the one track the strip is (`lo.mx.k`): the arrows over the strip choose another track, so one track is the point at a time |
| LO-RES ARRANGE | a FORM view: the scenes a map (the kit's cube in SLICES, the scenes its marks where what they play puts them, `A.formOf`; the sections in order its path; the section playing or chosen its live point), the scenes a button each (a tap adds a section of it after the chosen one, `section.scene`), the form a row of sections (a tap chooses one), EARLIER, LATER and TAKE OUT for it, WANDER beside the map (`form.wander`). Each one undo step |
| ARRANGE, FORM (HIG 13) | a third view, FORM: a map of the scenes, the song's form a path through them, `song.form.*` (WIRE, SLICES and RIBBON, one strip `song.form`). The scenes are fixed places (`lattice: 'marks'`), each where what it plays puts it (`A.formOf`: PARTS PLAYING, NOTES A BAR, the tune's PITCH, said in those units; scenes that play alike set a little apart, so each is its own place); nothing drags a place. The path is edited: a click on a scene adds a section of it after the chosen one (`section.scene`), a place dragged to another scene plays that scene, along the RIBBON a place dragged goes earlier or later (`section.move`), a double-click takes a section out; one undo each. While the song plays the point walks the form by the transport (`K.cube.songAt`); stopped, it is the chosen section. On the RIBBON each section is a block named by its scene, and the grip on a place's line drags the bars of the section before it (`section.bars`). The strip has WANDER (`form.wander`: eight sections walked over the map from the first, each a scene near the last, none twice running) and REC, PERFORM's take (`form.take`): while it records a click on a scene goes there (`form.go`) and is the take's next place, drawn over the form; REC again makes the take the form, one undo step. ARRANGE's view of bars stays: the grid is where patterns are chosen, and a pattern is not a place |
| PERFORM (HIG 13) | the rows stay bars: a row is a track's level, cutoff, resonance, drive, envelope and decay side by side, a column the same setting on every track, so a hand rides one column across the band; they are not one place with corners to show. Under the rows, FORM's map of scenes (`pf.map`, SLICES: under 110 px high): a tap on a scene goes there (`form.go`); REC on the map's strip (the kit's `take`, a cube with no point) records the scenes gone to and the bars between, and REC again makes the take the song's sections (`form.take`, one undo step). The take is drawn as the edited path, the song's form faint beside it |
| CHORDS (HIG 13) | the harmony cube was the face already (P, L, R and fifths as arrows, HOME dragged for a key change, one undo step; the third axis says KIND, MAJOR or MINOR). Now the sequence is a path of the song's PATHS library too: WANDER on the cube's strip (`prog.wander`, four chords walked from home a move at a time), KEEP on the strip (`prog.keep`, the sequence into the library, a chord a place, its beats the time) and a library path dropped on the cube (`prog.lay`, each place the nearest triad). The cube has a point of its own, a finger on the lattice (`U.chords.walk`, not the song's): dragged it reads the triad under it; REC and a drag of it (in FRAMES, from frame to frame) make the walk the sequence (`prog.record`), each triad held as many beats as it stayed. The PATHS panel sits under START FROM on the CUBE view, one line while the library is empty (as MOD's) |
| NOTES (HIG 13) | the rhythm cube takes the track's colour (it was amber) and says its axes in the row's units: HITS n OF m, SYNC in percent, TURN in steps. Its path is the row bar by bar, a place a bar (`A.rhythmPath`, RIBBON among its views): WANDER sweeps the density over the bars, REC lays a drag of the point over them (`rhythm.path`, one undo step); a drum's pad of one bar is made four bars long for it, a pitched pattern needs two bars. No pitch cube for a tune: a tune is mostly itself (docs/CUBE.md, case 5), so degree, octave and length as a place give no corners worth showing; the roll is the tune's path already, pitch against time |
| DJ (HIG 13) | the mixer is a cube, THE BLEND (`dj.blend`): CROSSFADE, BASS (A's alone, both, B's alone) and HIGHS the same, each a move from A to B, its corners mixes with names. The bars it stands for (each deck's HI, MID, LOW, fader; the crossfader) are under MORE. Its move is a path: WANDER (`dj.blendWander`, a blend over to the other deck, the bass swapped on the way, a bar a step) or REC and a drag (`dj.blendPath`), walked through once when made by a player in os/app/dj.js and again by PLAY MOVE (`dj.blendGo`) in the mixer's title. DJ state is the decks', not the song's: no undo |
| LOOPER (HIG 13) | no cube: four loops, each a level, a length and a source; the level is one value, the rest are choices and actions |
| COMPOSE (HIG 13) | no cube: the 523 genres are a catalogue in families, not three axes with corners; MIX IT IN is one amount. A genre as a place is DESIGN's GENRE cube (FEEL) |
| STUDIOS and their rooms (HIG 13) | no cube on STUDIOS: tiles to open rooms (each tile's words now end in an ellipsis when cut short). The rooms keep what they teach: the CUBES studio draws K.cube, the others teach bars and buttons |
| SOUND (HIG 13) | a cube oscillator's card shows its cube in WIRE with no strip and no SHAPE, Z or WIDTH bars (the point is them; the bars under MORE with the rest). One strip a page, `snd.k`, in the algorithm's row: it speaks for the cube under the pointer, else the chosen operator's. VOICE's filter is a cube (`v.cube`, ui/spl/faces/voice.spl `cube:`): CUT, RES, ENV in the track's colour, the response read at each place; KEY, DRIVE, WIDTH, ACCENT and GLIDE are bars in its rows (the radar retired). Its envelope is its path, edited on it (a path along CUT, `axis: 'x'`: rest, its height, its sustain, rest; the height drags ENV, the sustain S, the ends CUT, the RIBBON A, D and R; each drag one undo step), in every view: its four places are fixed (`pathEdit.fixed`: none added or taken off), so empty space still moves the point and takes an LFO's drop, and in a small view the point's handle is over its places. EXPAND (`filter.wide`) puts the cube over the page beside the song's PATHS. REC, RETRACE and WANDER on the page's strip make the path the filter walks (`filter.record`, `filter.wander`), and a library path dropped on the expanded cube is laid on it (`filter.lay`): no engine change, the engine's PATH n X, Y, Z sources routed by MOD to CUTOFF, RESONANCE and ENV at 100, CUT, RES and ENV set where the gesture is lowest and the path the motion above them (a route only adds; ENV moves at most half its range) |
| SOUND's EXPAND (HIG 13) | the three WHERE IT STANDS bars are gone (the point is where it stands); ITS PATH is the path walked alone (NEW and REMOVE were the PATHS panel's NEW and DEL twice); one NARROW (the panel's); the song's PATHS under the left column, one line with NEW while empty |
| FM (HIG 13) | no cube, tested: RATIO, INDEX and FEEDBACK as a cube with the spectrum read at the point (a carrier and a modulator, 64 half-harmonic bins, each axis eight places). One step along RATIO moves the spectrum a median 0.56 (0 the same, 1 nothing shared) where the mean between any two places of the whole cube is 0.61: a small move is a crossing of the cube. A fine ratio step (1 to 1.05) moves it 0.41, an index step of the same size 0.05. At INDEX 0 every RATIO and FEEDBACK is the same sine, so a quarter of the steps change nothing and the corners do not show. FEEDBACK is the voice's, not the modulator's, and there are six operators. So the algorithm stays a picture, the operators a row of envelopes and numbers |
| VOICE (HIG 13) | the sung vowel cube is the main picture, first of its tabs (CUBE, SQUARE, THROAT), in the track's colour; it shows where the singer is (no point to set). The vowel square stays the X-Y point (VOWEL is two values), the vibrato its own X-Y; THE CHOIR's and THE SINGER's many values are bars (the radar retired: no corners, axes unrelated) |
| CHIP (HIG 13) | CUBE, CUBE Y and CUBE Z are one path through a cube, the face of one CUBE tab: a place is a tick of all three (`chip.place`, `chip.unplace`, one undo), one loop and release. The newest tick is the point; REC (a drag a tick at a time, `chip.record`) and WANDER (sixteen ticks, looping, `chip.wander`) on its strip, the same on LO-RES (one description, `V.chip.tickDesc`). Their bars are under MORE. The other macros (ARP, PITCH, VOL, DUTY, NOISE) stay bars: each is one value over ticks, already drawn in time, not a place |
| DRIVER (HIG 13) | no cube: ARP, WAVE, PULSE and FILTER are tables of rows over ticks, already drawn as their steps in time; a row's note, wave and flags are choices, not one place |
| SAMPLE (HIG 13) | no cube: a sample's start, loop and end are times on its waveform, the picture to drag; ROOT is a key; the library is a list |
| ZONES (HIG 13) | no cube: a zone is a key range, a channel and a velocity range, numbers and choices, not a place. WEB MIDI is named (it was a blank button) and CLEAR shows only with a zone to clear |

### Workflows
- `table.place`, `table.playFrom`, `table.morphTo`, `table.aimAt`, `morph.on`, `morph.aimPoint`, `morph.from` make
  the TABLE operator or the cube they need.
- `lfo.step` and `lfo.steps` set the shape to DRAWN. `drv.row.add`, `drv.value`, `drv.ops` add the driver.
- `track.out` offers A NEW GROUP. Audio COPY, SILENCE and the fades take the whole take when nothing is selected.
- `mix.flat` and `spl.update` no longer ask (undo restores them). Five rename prompts come filled in.
- Drag an LFO onto a control (SOUND): `mod.modulate` with `src` and `stay`.

### Left for a later pass
- HIG 13, not built (docs/CUBE.md, "cubes and paths on the pages"): FORM has no WANDER, and no REC on its own strip
  (its path is the song's sections, recorded as a take on PERFORM's map, whose strip has REC); VOICE's vowel cube has
  no point and no path; LO-RES CHORDS edits its lattice's path only through WALK (by touch the kit's place handles in
  FRAMES are 26 px and cross the triads' names).
- HIG 13, forced cubes to decide: none left of GENRE's: DENSITY is now a real value (one hit a step). FORM's axes are
  read from what scenes play, so its scenes are fixed places and only its path is edited.
- HIG 13, one set of path tools: done on the CUBE page (AUTOMORPH's panel gone, KEEP puts one in PATHS). (SOUND's EXPAND keeps ITS PATH as the
  path walked alone; NEW and REMOVE are the PATHS panel's NEW and DEL.)
- HIG 13, SOUND, MOD, VOICE, CHIP (this pass's sound-mod stage, not done): MOD's LFO as a looping path, its envelope as a
  one-shot path and MSEG as a drawn path, shown as one family in PATHS with the same ribbon, want `K.paths` to take
  other chips than library paths (and its ribbon picture shared); VOICE's vowel cube has no point to set (REGISTER is
  the note sung, set by the notes, not a hand) and its path, a phrase's vowels, wants the lyric's phonemes laid against
  the pattern's notes; CHIP's other macros as one-axis paths over ticks on the chip cube are not built.
- PAINT: the GRADIENT tool still fills from the drawing colour over its RANGE, not to the background colour, so the
  gradient edited on the PALETTE cube is not yet exactly what it fills (a change to the tool and its tests).
- PERFORM's map: a take's places are changed in the decks' memory (`A.formTakeNow`), not undone; the map's tap on a
  scene goes there through the kit's `add` (a scene is a place to go, not a place added). MIX's STAGE has no WANDER.
- DJ: the blend's move lives with the decks, not the song: no undo, not saved.
- The walks were not run: folded controls may need their fold opened there.
- Families that could fold into one command with an argument: the 43 `menu.*` openers, the room players, the
  hear-once commands. Each is named in key bindings, scripts and the manual, so it is its own change.
- `init.part` still asks for all parts; only SONG needs to (needs `confirm` as a function in the registry).
- `v-desk.js` (shared by MIX's foot) and the LO-RES pages have not had this pass. LO-RES has no pages for the
  rooms or the decks (`room.*`, `dj.*`), so the parity test fails as it did before the pass.
- Stage 4 (every command: one home, a tip, three presses) was not walked as a whole.
- `V.header` cannot put an action under MORE on purpose (HELP makes its own); DESIGN has two microcode folds.
- Breaches left, by `tools/hig.mjs`: colour 31, text 62, height 23, font 5, offset 2 (673 at the start).
- Insert filters and the master EQ on MIX, and LO-RES, do not draw their curves yet (HIG 9). A strip's EQ does.
