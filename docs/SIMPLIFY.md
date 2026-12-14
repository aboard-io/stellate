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
3. **Replace groups of bars with a picture where one exists.** A radar for an operator's levels and a voice's
   character, an X-Y point for cutoff and resonance, the envelope's corners. Each handle stays a bound value, so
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
- [ ] Kit: `K.radar`, `K.xy`.
- [ ] SPL: the `faces` library, `ui/spl/faces`, and the catalog's check of them.

### 2. Screens, worst first

Each page: header through `V.header`; views as tabs; expert controls into its face; empties removed; duplicates
turned into links; heights and colours onto the scale.

| Page | Keep on the page | Push down or remove |
|---|---|---|
| Chrome | transport, tempo, key, tabs, tracks, keys | the second output meter; ZONES and LOOPER shortcuts by the keyboard (they have pages) |
| SOUND | name, preset, operators in use, filter, envelope | DAC bits, rate, law, slop, age, cards, PARA, TRIG, tuning into VOICE's face; unused operators become one ADD; operator levels as a radar; cutoff and resonance as one point |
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
- Kit (`ui/os/toolkit/form.js`): `K.control`, `K.form`, `K.more`, `K.radar`, `K.xy`, `K.source`. A panel's `own`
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
  carries it as `art`, so `K.control` draws it (`K.tiny`) in any cell wide enough, and the radar shows the point
  in hand. Still for a person who asks for less motion.

### Screens
| Page | What changed |
|---|---|
| Chrome | one output meter (the status line's); each track row shows its sound |
| SOUND | header through `V.header`, KIND one menu; VOICE is a face: cutoff and resonance one point over the filter's curve, six amounts a radar, the converter, tuning, wear and PARA under MORE; LFO chips to drag onto controls |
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
| CUBE (was TABLE) | the CUBE view is four of the kit's views at once instead of its own turned picture; GALLERY a view of its own; GENERATE one menu for the ways a set is made |
| CHORDS | three views as tabs (CUBE, VOICES, FIFTHS); under CUBE the chord row's WALK buttons fold away, the arrows in the cube are them |
| NOTES | the RHYTHM menu becomes a panel (its menu kept as the panel's MORE) |
| MOD | the CUBE LFO's SHAPE and Y bars become its cube; PATHS one row of sources |
| CHIP, VOICE, ARRANGE, PERFORM | their own cube drawings (the tick bars alone, V.cubeView's wire, V.cubeGlyph) are K.cube |
| PLACE (HIG 13) | the stage is a cube, `pl.cube` in the track's colour: AZIMUTH (wrapped), DISTANCE (log metres), HEIGHT; the other placed tracks named places; what is read there a wave quieter and duller further off. It replaces the hand-drawn room and the three fields (now under MORE). Its path is the track's motion: the pattern's three place lanes, one round a pattern (`place.orbit` WANDER, `place.path` REC and RETRACE, `place.still` STILL in the header); while the song plays the point is where the lanes have it (`A.placeAt`, the live point). The strip says where in degrees and metres. A drag on an OFF track puts it on PHONES. The same cube is LO-RES PLACE's (`V.placeCube`) |
| MOD (HIG 13) | no cube of its own: an LFO's RATE, DELAY and DEPTH are not one place (no corners to show), so bars; a CUBE LFO keeps its small cube, with no strip of its own: one strip for the page (`md.k`) speaks for the CUBE LFO under the pointer, else the first. PATHS is one line when the library is empty and tall enough for the chosen path's tools when not |
| MIX (HIG 13) | no cube: a strip's level, pan and send would pass as a place, but eight strips of cubes are a wall; the one stage with every track a point needs K.cube to drag a named place (only the point drags now), so its home is PLACE, opened from the header. The send effects stay bars: a delay's TIME and a reverb's SIZE slide the pitch when swept (docs/CUBE.md, Kernel cubes), so a small move is not a small change until corners are crossfaded |
| MIX's desk (v-desk.js) | no cube: the master EQ's LOW, MID and HIGH are three gains of one curve, and the curve is the picture to drag (HIG 9); MONO, A/B and the phase meter are switches and a meter |
| AUDIO | no cube: clips on bars and a take's waveform are times, not places |
| DESIGN's GENRE (HIG 13) | FEEL is the cube, `dg.feel`: TEMPO, SWING, DENSITY (drum hits a bar of 16). The point is the genre (TEMPO and SWING its own numbers; along DENSITY it takes the drums of the factory genre nearest, `design.genre.density`); the twelve nearest genres are dots, the hover names them (HERE NEAR ...: named in the cube they crowd round the point); the strip says TEMPO in BPM; the genre's tradition by year is its path, read-only. SETTINGS shows KEY, MODE, CHORDS, KIT; the other choices and the TEMPO and SWING bars are under MORE (FEEL folds away for them). No path to lay: a genre is not played through time, so the PATHS library has nothing to drive here |
| DESIGN's effects, mixers, wipes and voices (HIG 13) | no cube: a design's knobs are whatever its SPL declares (BITS, RATE, DRIVE, TONE), not one place with corners to show; a kernel cube (corners as curves, read with MIX) needs the engine to mix kernels first (docs/CUBE.md, Kernel cubes: a design). The scope and harmonics are pictures of the signal, not paths |
| PAINT's PALETTE (HIG 13) | the colour cube is the face, `paint.pl.cube`: RED, GREEN, BLUE (0 to 15, the field's own guns), the corners black, the guns, their mixes, white; a drag of the point is one undo step. The run from the drawing colour to the background is its path (straight under TRY RAMP, looping under TRY CYCLE), read-only: its places are palette entries, which SPREAD sets. The three bars are under MORE (the cube folds away for them); the second colour swatch and the READY-MADE caption are gone (the toolbox has the colour) |
| PAINT's other panels, PHOTO, TEXT, MOVE, BRUSH | no cube: a brush, a word and a photo's retouch are pixels and choices; MOVE's steps are a path drawn on the canvas already |
| VID | no cube in this pass: its views are a sequencer of clips on bars; a wipe is a kind and a time. Transitions as paths are left (a wipe's progress over its beats could be a one-axis path) |
| FILES, MEMORY, HELP | no cube: lists of files, counts of memory, pages of text. HELP's CUBES chapter has THE COLOUR CUBE and THE FEEL OF A GENRE, each with its moving picture |
| ART, FACEPLATE, ICON EDITOR | no cube: pixels and a faceplate's layout, places on a flat picture with no third value that is one place with them |
| VID's MOTION and SOLID (v-motion.js) | no cube: the stage is already the picture of a shape's two axes, its path drawn and edited by the PATH tool; a third axis (size, depth) would cover the picture it moves on |
| LO-RES (HIG 13) | one cube screen, `LO.cube` (lo-kit.js), for every card that has a cube on HI-RES: the kit's cube bare in SLICES (each pad two axes under a finger; the third is the next pad's, so no side strip says it again), its named places as big buttons (a tap goes there; a hold adds the place to the path walked, or starts one from the point), REC and WANDER under them, the sound's paths a row below (`LO.pathRow`: a tap walks one, again stops it; CLEAR; RETRACE). A path's places are not dragged one by one on LO-RES (11 px handles): a path is made by a gesture, a hold, WANDER |
| LO-RES SOUND | a TABLE operator's face is its cube, first on OPERATOR, in the operator's colour, its paths under it; X, Y, Z by number and MORPH folded under MORE. Other operators stay bars: FM, PD, PLUCK, SAMPLE have no place in a set. VOICE's filter is still bars: HI-RES's is now a CUT, RES and ENV cube (`v.cube`), and LO-RES has not followed it (a breach, under "Left for a later pass") |
| LO-RES CUBE | the CUBE view is `LO.cube` with one VIEW button that turns through the views (the five buttons gone), the named places, REC, WANDER, the paths row; X, Y, Z and the 3D waterfall under MORE; the line of instructions gone |
| LO-RES NOTES | PATTERN leads with the rhythm cube (DENSITY, SYNCOPATION, TURN; the track's colour), Euclid's, the beat and the 3-3-2 its named places, each a picture of its bar; FEWER and MORE gone (they are the cube's X); the RHYTHM sheet is THE FEEL. No path yet: the engine has no rhythm path (a bar per place over a section would be one) |
| LO-RES MOD | a CUBE LFO's set is its cube (FRAMES: each frame a tap), the shape picture gone for it; a PATHS view: the song's library a row each (its ribbon, its name, LAY on the operator), NEW, MAKE (a sheet of the derive), DUP, DELETE, the chosen path's name, RESET/FREE, BARS, RATIO, colour; the sound's own paths with KEEP. `paths.*` leaves LO.EXCLUDE (only `paths.save`, a script's, stays) |
| LO-RES CHIP | as HI-RES: CUBE, CUBE Y and CUBE Z are one CUBE tab, its cube HI-RES's own (`V.chip.tickDesc`, LO.cube), the ticks a path, the tick playing the point; under it each register's bars, the way a finger sets a tick (a place dragged one by one is not a finger's: `chip.place` and `chip.unplace` are excused in LO.EXCLUDE). TICK, CLEAR, LOOP and REL take the three at once |
| LO-RES CHORDS | no cube on LO-RES at 320 by 200: the 24 triads tiled (FRAMES) are cells of 35 by 11 to 22 px, under a finger's 26; the sequence's tiles and CHORD's WALK buttons stay (the path in words and its steps). Upright (400 high and more) the tiling would fit: left for the frame's height to decide |
| LO-RES VOICE | no new cube: the sung vowel cube is a picture of where the singer is (no point to set), already THROAT's; VOWEL is two values, the vowel square an X-Y point with its path |
| LO-RES MIX, PLACE | PLACE is `LO.cube` with HI-RES's stage (`V.placeCube`): the point, AHEAD, LEFT, RIGHT and BEHIND as its named places, REC and WANDER (its motion, `place.path`, `place.orbit`), STILL while it moves; the three numbers under a fold. MIX has no cube on either display (see MIX) |
| ARRANGE, FORM (HIG 13) | a third view, FORM: the song's form is a path through its scenes, `song.form.*` (WIRE and SLICES, one strip `song.form`). Each scene is a place read from what it plays (`A.formOf`: DENSITY, the parts playing; ENERGY, notes a bar against the busiest scene; BRIGHTNESS, how high the tune sits), its name a mark; the sections in order are the path; the point is the section playing or chosen. A section's place dragged onto another scene's plays that scene (`section.scene`, one undo), a click adds a section, a double-click takes one out. Past eight scenes the axes no longer tell every scene apart (docs/CUBE.md, case 4), so the scenes are named marks and the path is the scene list with its journeys. ARRANGE's view of bars stays: the grid is where patterns are chosen, and a pattern is not a place |
| PERFORM (HIG 13) | no cube: a row is a track's level, cutoff, resonance, drive, envelope and decay side by side, a column the same setting on every track, so a hand rides one column across the band; they are not one place with corners to show. Cutoff and resonance would pass as an X-Y, but an X-Y a row breaks the columns that make the rows playable. Scenes as places to play between are FORM's (a click on a section launches it there); a held gesture between scenes recorded as the song's form is left |
| CHORDS (HIG 13) | the harmony cube was the face already (P, L, R and fifths as arrows, HOME dragged for a key change). Now the sequence is a path of the song's PATHS library too: WANDER on the cube's strip (`prog.wander`, four chords walked from home a move at a time), KEEP on the strip (`prog.keep`, the sequence into the library, a chord a place, its beats the time) and a library path dropped on the cube (`prog.lay`, each place the nearest triad). The PATHS panel sits under START FROM on the CUBE view, one line while the library is empty (as MOD's) |
| NOTES (HIG 13) | the rhythm cube takes the track's colour (it was amber). No pitch cube for a tune: a tune is mostly itself (docs/CUBE.md, case 5), so degree, octave and length as a place give no corners worth showing; the roll is the tune's path already, pitch against time. The rhythm cube's path (a row's place changing by section) is left |
| DJ (HIG 13) | the mixer is a cube, THE BLEND (`dj.blend`): CROSSFADE, BASS (A's alone, both, B's alone) and HIGHS the same, each a move from A to B, its corners mixes with names. The bars it stands for (each deck's HI, MID, LOW, fader; the crossfader) are under MORE. No path yet: a transition played back as a path wants a player in os/app/dj.js; the trail shows where the hand went. DJ state is the decks', not the song's: no undo |
| LOOPER (HIG 13) | no cube: four loops, each a level, a length and a source; the level is one value, the rest are choices and actions |
| COMPOSE (HIG 13) | no cube: the 523 genres are a catalogue in families, not three axes with corners; MIX IT IN is one amount. A genre as a place is DESIGN's GENRE cube (FEEL) |
| STUDIOS and their rooms (HIG 13) | no cube on STUDIOS: tiles to open rooms (each tile's words now end in an ellipsis when cut short). The rooms keep what they teach: the CUBES studio draws K.cube, the others teach bars and buttons |
| SOUND (HIG 13) | a cube oscillator's card shows its cube in WIRE with no strip and no SHAPE, Z or WIDTH bars (the point is them; the bars under MORE with the rest). One strip a page, `snd.k`, in the algorithm's row: it speaks for the cube under the pointer, else the chosen operator's. VOICE's filter is a cube (`v.cube`, ui/spl/faces/voice.spl `cube:`): CUT, RES, ENV in the track's colour, the response read at each place, the filter envelope a path along CUT (rest, its height, its sustain, rest); the radar keeps KEY, DRIVE, WIDTH, ACCENT, GLIDE |
| SOUND's EXPAND (HIG 13) | the three WHERE IT STANDS bars are gone (the point is where it stands); ITS PATH is the path walked alone (NEW and REMOVE were the PATHS panel's NEW and DEL twice); one NARROW (the panel's); the song's PATHS under the left column, one line with NEW while empty |
| FM (HIG 13) | no cube: a ratio is a step (0.5, 1, 2, 3...), not a small move, there are six of them, and FEEDBACK is the voice's, not an operator's; the algorithm stays a picture, the operators a row of envelopes and numbers |
| VOICE (HIG 13) | the sung vowel cube is the main picture, first of its tabs (CUBE, SQUARE, THROAT), in the track's colour; it shows where the singer is (no point to set). The vowel square stays the X-Y point (VOWEL is two values), the vibrato its own X-Y; THE CHOIR's and THE SINGER's radars stay (many values, no corners) |
| CHIP (HIG 13) | CUBE, CUBE Y and CUBE Z are one path through a cube, the face of one CUBE tab: a place is a tick of all three (`chip.place`, `chip.unplace`, one undo), one loop and release. Their bars are under MORE. The other macros (ARP, PITCH, VOL, DUTY, NOISE) stay bars: each is one value over ticks, already drawn in time, not a place |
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
- HIG 13, not built (docs/CUBE.md, "cubes and paths on the pages"): MIX as a stage and PLACE's other tracks as points
  (the kit has several points now: the pages have not taken them up); the filter envelope edited on the filter cube (the
  kit has paths along one axis: the page has not bound its stages); a recorded path with no operator (DJ's BLEND, FORM,
  GENRE and PALETTE take no gesture or library path); LO-RES CHORDS and MIX. These are
  breaches of HIG 13, not passes: DJ's BLEND, GENRE FEEL, PAINT's PALETTE and FORM have no WANDER or REC; GENRE,
  PALETTE and the filter draw a path but make none (the filter has no engine path of its own, so REC on SOUND's strip
  records the oscillators' cubes only); VOICE's vowel cube has no point and no path; LO-RES CHIP's cube has no named
  places, REC or WANDER; LO-RES VOICE's filter is bars where HI-RES's is a cube.
- HIG 13, forced cubes to decide: FORM's DENSITY, ENERGY and BRIGHTNESS are read from what scenes play, not set, so a
  small drag of a section changes nothing and then a whole scene; GENRE FEEL's DENSITY swaps in the nearest factory
  genre's drums. Each fails "a small move makes a small change"; to become bars (or go) unless their axes become values.
- HIG 13, one set of path tools: the CUBE page has PATHS and AUTOMORPH's AIM. (SOUND's EXPAND keeps ITS PATH as the
  path walked alone; NEW and REMOVE are the PATHS panel's NEW and DEL.)
- The walks were not run: folded controls may need their fold opened there.
- Families that could fold into one command with an argument: the 43 `menu.*` openers, the room players, the
  hear-once commands. Each is named in key bindings, scripts and the manual, so it is its own change.
- `init.part` still asks for all parts; only SONG needs to (needs `confirm` as a function in the registry).
- `v-desk.js` (shared by MIX's foot) and the LO-RES pages have not had this pass. LO-RES has no pages for the
  rooms or the decks (`room.*`, `dj.*`), so the parity test fails as it did before the pass.
- Stage 4 (every command: one home, a tip, three presses) was not walked as a whole.
- `V.header` cannot put an action under MORE on purpose (HELP makes its own); DESIGN has two microcode folds.
- Breaches left, by `tools/hig.mjs`: colour 31, text 62, height 23, font 6, offset 5 (673 at the start).
- Insert filters and the master EQ on MIX, and LO-RES, do not draw their curves yet (HIG 9). A strip's EQ does.
