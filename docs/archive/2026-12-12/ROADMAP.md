# STELLATE 88: the plan (sorted 2026-12-11)

What is still to do, in the order it will be done. Each item is one step: finished, checked and pushed before the next.
Nothing is live, so a step may break songs, presets, file formats or APIs: a breaking change goes in the spec, and the
demo songs are regenerated. Everything already made, and the history behind each item (Paul's words, the decisions,
what was tried), is in **docs/ROADMAP-DONE.md**. Its section numbers are the ones the code and the other docs cite,
and they are given here in brackets.

## Standing orders (Paul)

- **Focus (2026-12-08):** "Just work on the core product and the video product. Do anything that improves stability
  of the chip and the system." Stability work comes first wherever it turns up.
- **Parked (2026-12-09):** "Leave the alternate front ends alone and get everything else done": the many frontends,
  languages and right to left; LO-RES's own polish, accessibility and modern skins. LO-RES still gets the controls a
  new HI-RES feature adds, so parity holds (the LO-RES parity test and the touch walk).
- **Deferred (2026-12-09):** "Defer open source and plugins." No code signing until Paul asks (2026-12-08).
- **Last (2026-12-07):** the visual pass and the icons. After them, plugins people share as PNGs.
- **The architecture (2026-12-11):** "low level things expressed in microcode, high level things expressed in SPL, a
  rich development environment, and a rich, extensible component library. Then if we want a new frontend (i.e. to
  eject from the retro fiction) we simply make it. If we want to refactor out plugins, we can do that too. If we want
  to teach people how to compose a fugue or an acid track, we have an engine for making tutorials for building up
  songs from one note to a whole song." So: what runs per sample is microcode (and the engine's block instructions
  under it); what builds (songs, genres, designs, racks, voices, the composer, the demos, the tests' set-ups) is SPL
  over the commands; the screens are views of both and hold no logic of their own; the library is SPL functions and
  microcode blocks. A tutorial is an SPL program run a step at a time, each step said, heard and undoable.
  "Genres should also be written in SPL as should Mangles, etc, etc. Pretty much everything that can be should." A
  genre is a script the JSON is generated from; a mangle is SPL compiled to the note microcode, never run on the audio
  thread.
- **The aim now (2026-12-11):** "get the roadmap cleared and demo a stable system, then we can tweak." Breadth first:
  each item working and merged; polish after the demo.
- **Kept (2026-12-08):** the ROM cards' CUBE patches keep the sound the long-frame fix gave them (88211c4).

## Built on 2026-12-11, for the demo: where each item below stands

All of this is merged on the working branch with its own tests passing. None of it has been heard or judged by Paul,
and the walks have not been run over the new commands.

- **1.2 Mangles in SPL** (spec 55): `mangle NAME ... end` blocks, the machine's mangles as scripts. Left: nothing known.
- **1.3 / genres in SPL**: 516 genre scripts in ui/spl/genres with genres.spl and grooves.spl; tools/genres.js makes
  ui/genres.json from them, byte for byte. Left: THE LIBRARY reading from grooves.spl.
- **1.5 The console**: phrases, the roll, links, lessons, `sound`, `osc`, `fugue`, `rack`. Left: an `spl.open` for the
  shipped scripts; Tab completion for lesson, sound and osc.
- **1.6 THE RACKS**: ui/spl/racks.spl with east.spl and west.spl; the RACK, BOARD and AS A SCRIPT views. The block
  instructions are built (spec 49: VCO, LADDER, FOLD, LPG, FUNC, SH, SLEW, QUANT, AND, OR, GREATER, DRIFT; the core and
  the engine to the bit). Left: the rack modules' insides switched to these nodes; a gate and velocity into a LIVE
  design; the blocks as FORMULA functions; the microcode VERSION bumped.
- **1b THE STUDIOS** (spec 56): the tape, oscillator and granular cards as designs, the razor blade on AUDIO, four SPL
  studies, a manual chapter. Left: THE GM CARD (needs the instrument set, about 140 MB, downloaded); granular per voice
  with density and a random spray; band-limited squares; the menu on LO-RES.
- **1c Synthesis** (spec 57): items 2 to 10 as eight operator kinds, PHYS, ADD, SPECTRA, VECTOR, LA, SHAPER, FORMANT and
  CHAOS, with 29 presets. Left: item 11 (chorus by ratio, release velocity and pressure, FRAMES); resynthesis stored and
  editable; LPC for WORDS; JET's low register; measured slot prices; the kinds' own icons; unison for a kind.
- **Demo songs in SPL** (ui/spl/songs): CHANNEL 88 SIGN-OFF, KARAOKE AT THE MALL, NECKLACES, FUGUE FOR THREE, ACID LINE.
  Left: tools/doomed_songs.js is dead and still there; a MONO track's slid note at a section's end can sound on through
  the next (seen with the ACID mangle, seed 404); `track.follow` refuses a drum track the empty machine sets to DEGREE.
- **2.1 PAINT's photos**: done. **2.2 MOTION and 2.3 SOLID**: scenes in `song.video.motion`, drawn by the screen a frame
  at a time into a clip slot, two SPL scripts in ui/spl/pictures. Left: the spec's sections (the code cites 43.21 and
  43.22, and 43.21 is taken), the drawing moved into the chip with its cost in CHIP LOAD, camera keys, Newell's patches.
- **3 The singer**: THE CUBE tab, THE THROAT fitted. Left: a second recorded cube (needs a recording).
- **4 VSE-88 leftovers**: SING ALONG (tested with made tones only, never a voice), text on a cue, ad clips, BLOCKS'
  pager. RENDER KARAOKE (spec 43.30): a WebM film of the song from VID's SETUP, tried in Chromium only; the off-line
  engine has the ROMs only, so user samples and takes are not in it. FACES DISK 1 (43.32): eight original pixel faces,
  `vid.disk`; not yet in BLOCKS. NEW RIVER (43.31): the tour of the machine as an SPL song beside the old RIVER, mixed by
  meter, not heard; whether the old one retires is Paul's.
- **6 Native input**: written, tested with a fake device (ctest s88capture). Left: built with SDL3, a real device.
- **7 Code quality**: 14 of 23 LO-RES files strict, the loose baseline 169 to 108; fx, tables, mix and Morph.from
  typed; AUDIO's commands declare writes. Left: lo-voice, lo-arrange, lo-sound, lo-mix, lo-table, lo-notes, lo-vid,
  lo-paint, lo-console, lo-motion; a loaded and an unloaded Song, so fx, mix and progs can be required; the strict
  check's 57 optional-parameter errors under the installed checker.
- **8 The manual**: the karaoke effects and the studios chapters, MOTION and SOLID in VID's. Left: a picture of each
  page (static plates from a shots run, at release).
- **Tests**: several UI tests lean on what a test before left (a SOLO, a running transport, a 12-step pattern, a full
  history). Each found was fixed in the test; a reset between tests in the harness would end the class.

Then, the same day, a second round, merged:
- **1.6 THE RACKS** finished (spec 49.1): the modules made of the rack blocks; GATE and VELOCITY in a LIVE voice, so a
  rack releases on key-up; the blocks as FORMULA functions; microcode version 2. Left: a knob that drives two settings.
- **1c item 11** (spec 57.1 to 57.5): CHORUS as a frequency ratio; RELEASE VEL and PRESSURE as mod sources; FRAMES is
  MORPH ENV plus RESAMPLE TO CUBE; unison for SHAPER, LA, FOF, VOSIM and two VECTOR models; the kinds' own icons; JET in
  tune from C2. Left: a note editor for release velocity, keeping it in MIDI recording, slot prices measured.
- **2.2 / 2.3** (spec 43.33, 43.34): MOTION and SOLID drawn by the VSE-88 in fixed point, the JS a bit-exact reference,
  the cost in CHIP LOAD; camera, ambient and lights keyed. Left: GOURAUD's value renamed in the fiction, with a migration.
- **The songs' engine bugs**: a MONO slide onto a released note no longer hangs; a drum track follows nothing;
  `note.add words=`; `track.wordsFrom` counts from 1; SPL names its reserved words; tools/doomed_songs.js gone.
- **1.5 gaps**: `open` and OPEN for the shipped scripts, Tab completion, THE STUDIOS on LO-RES, FACES DISK 1 in BLOCKS
  and TEXT, a four-voice fugue example.
- **7** done: every LO-RES file strict, the loose baseline empty, a Song as it comes in (SongData) and loaded (Song).
- **Tests**: the harness resets every UI test to one known state (tests/ui/harness.js `H.reset`); `MODS=`, `ORDER=`.

And a third round, merged:
- **COURSES** (spec 54.7 to 54.23): the runner (progress kept, RESUME, a choice of cantus, the nearest mend, HEAR, LO-RES
  fit); HARMONY, BASS LINES and DRUM GROOVES, nine phases each, checked by S88Harmony, S88Bass and S88Drums. Left: HEAR
  on a drum track through the pads; courses in other keys; a fugue course; a lesson and a course at once.
- **1b THE STUDIOS** finished: GRAINS (a granular SPECTRA model), band-limited squares, varispeed keys, splice by drag.
  **THE GM CARD** (spec 58): 128 programs and a kit as an optional 8.9 MB card, `sound.gm`, MIDI program changes, the
  song GENERAL MIDI. Left: loudness-matched programs, hi-hat choke, the kit on a DRUMS track, the card in the plugin and
  iOS builds (not compiled here).
- **1.6 / 1c leftovers** (spec 49.2, 57.6 to 57.8): ENV's own RELEASE knob; RELEASE VEL drawn on NOTES and kept by MIDI
  recording; the band prices a kind's unison as the engine does; RESYNTH's analysis kept and edited as bars. Left:
  ratios editable, loop points, the analysis off the worklet thread.
- **Names**: the fiction's own names for the real ones (tools/real_names.js, run by check_copy). Paul's calls, done:
  EUCLID and PYTHAGOREAN kept (mathematics); the kind SPLICE (was LA), the chorus SPACE (was DIMENSION), the glottis
  PULSE (was LF); no 303/808/909 in a name the screen shows (ACID BOX and the ACID basses, the BOOM and CLUB kits and
  pads, BOOM SUB, the samples; checked by real_names' SHOWN), prose keeping them only as a genre's shorthand; the
  samples and set CLAV, WARM GRAND, ELEC GRAND CUBE; the GM card's source named only in ui/CREDITS.txt. Older songs
  load under the new names (S.RENAMED).
- **Demo** (docs/DEMO.md): a ten-minute path, and twelve fixes found walking it (the PRESET menu by category, 32
  tooltips, icons, the console's 24-character cap). Since fixed: CHIP LOAD (counted and mixed by what the chip draws,
  spec 43.35, all three video songs at 30 fps); `next` and `back` step a lesson or course; one at a time; COURSES' own
  icon; drum HEAR on its pads; THE GM CARD an extra. THE RACKS' round knobs: spec 14.2's one exception (the RACK view, a
  picture of the hardware), tested as such.

## Next, in order

### 0. COURSES: learning by phases [Paul, 2026-12-11: "How could we teach people? Start simple: Counterpoint. Modals pop
up and then I review an example, and then I do something, and go to the next phase."]

A course is an SPL script in phases: a CARD (one idea, a modal over the page), an EXAMPLE (built, heard, shown), a TASK
(the learner writes), a CHECK (rules run on what they wrote, marked on the notes), then NEXT. The checker is a library
of its own (S88Counterpoint first: the species of the old teaching books), so later courses (harmony, the fugue, an acid
line) reuse it. Built (spec 54.2 to 54.6): COUNTERPOINT, nine phases from the intervals heard to a two-voice piece of
one's own, on HI-RES, LO-RES and the console (`course counterpoint`), checked by S88Counterpoint, species 1 to 5.
Next: more courses (harmony, bass lines, drum grooves); a check that suggests the nearest mend; a choice of cantus;
progress kept between visits; LO-RES SHOW zoomed to fit; HEAR through the transport.

### 1. DESIGN, built out [ROADMAP-DONE 14's "Voices you design ...", item 6; spec 49]

Paul (2026-12-10): "Build out the design section! Nothing is done and I can't load existing things!" Each tool first
opens what the machine already has. Made so far: the microcode, the compiler, MUSIC EFFECT DESIGN's board and GENRE
DESIGN.

1. **MUSIC EFFECT DESIGN opens the machine's own effects.** Done (2026-12-11): OPEN THE MACHINE'S opens all 46
   inserts; the ECHO as its microcode, the rest as a native block (NATIVE, the insert in its C++, held sample for
   sample to the insert by s88micro) with the insert's settings on four knobs (spec 49). Still to do, one at a time:
   each factory effect ported to microcode and held bit for bit to its C++ by a test, as the ECHO is, its native block
   then retired. The C++ stays where the microcode can't match it (the spectral effects and the big reverbs keep
   their native blocks). *(2026-12-12, spec 49.3: the fourteen simple inserts ported, TRANCE GATE .. LO-FI and CHOPPER,
   with the instructions they needed; held to sound as their C++, most of them to its rounding. The native inserts
   still play songs: each port costs two to four times its insert's price, so retiring them would raise every song's
   DSP load. Left: the rest, a node for each new instruction on the board, and whether to retire the C++.)*
   *(2026-12-12, spec 49.4: a USER insert's KEY is its program's second input (BSIDE), the song's clock (BCLOCK) and a
   band bank on vector registers (VBANK and five more); the factory's own CHAOS VOCODER and BAND SHUFFLE on them.
   Natives stay in songs; the microcode is for what no insert does. Left: board nodes for these, more of the factory's
   own.)*
2. **MANGLER, WIPE, VOICE and VIDEO EFFECT DESIGN** made real, each opening the machine's own first: the mangles, the
   wipe ROM's families, the voices, and the VSE-88's effects. WIPE and VIDEO EFFECT DESIGN run on the microcode's pixel
   primitives, which gives a VSE-88 USER generator, a USER effect and a USER wipe.
   *Built (43.20): the pixel microcode in the chip and the core, VIDEO EFFECT DESIGN (CYCLE, MUNCHING SQUARES, MIRROR,
   FLIP, KALEIDOSCOPE) and WIPE DESIGN (every ROM family), USER sources, effects and wipes on VID. MANGLER DESIGN
   (spec 49): a note microcode in the engine and the core, USER mangles, EUCLID, ACID, OCTAVE, VELOCITY, THIN, HUMANIZE
   and SCALE opened as designs. VOICE DESIGN (spec 49): a DSP-88 patch run over a cycle and printed into a wavetable
   set a TABLE operator plays; the OSC's waves opened as designs. Done; the per-voice USER oscillator is item 4's.*
3. **THE LIBRARY of themes and drum patterns**: the factory's themes (three a genre) and its 404 drum patterns,
   browsed by genre, kind and feel, auditioned, and picked into a genre or a track's pattern. Your own patterns are
   saved into it too. GENRE DESIGN draws on it. A theme grows past one bar. A genre's colour, trim and tone are shown.
   *(2026-12-11, spec 50: the first part. The 307 different drum patterns (not 404: that many genres share them) and
   the 1548 themes, a kind of preset; LOAD puts one in the track's pattern, a theme in the song's key and scale; a
   search by genre, by feel and tempo, HEAR IT, yours kept into it, a pick's colour, trim and tone shown, and GENRE
   DESIGN's FROM THE LIBRARY; a theme of two bars, played in turn by the band. Done.)*
4. **THE BLOCKS**: every node kind with its page in the manual and a sound to hear it by. Blocks you make (a group of
   nodes saved as one, with its own inputs, outputs and knobs) can be used in any design. Then VOICE DESIGN and the
   **USER oscillator** (per voice, the harder one) are built from them.
   *(2026-12-11, spec 51: the first part. THE BLOCKS, a chapter of the manual read from the three microcodes' tables,
   a page a node kind; a sound block's HEAR, its own small patch round a test sound made on the screen.)*
   *(2026-12-11, spec 51: the second part. Your blocks: a sound design kept as one node, BLOCK, four knobs standing for
   the insert knobs inside; opened in place before compiling, sounding exactly as the design. Next: VOICE DESIGN and the
   USER oscillator from them.)*
   *(2026-12-11, spec 52: the USER oscillator. LIVE, a TABLE operator playing its set's voice design per voice as the
   note sounds: a filter's state and NOISE carried cycle to cycle, SHAPE moving smoothly. Item 4 done.)*
5. **SPL, the Stellate Programming Language, v1** (Paul, 2026-12-11: "a little scripting language that gives total
   access to the engine, video, etc. ... It should define not just outputs but the entire application state. There'd
   be an editor in utils"). A line language over the core's commands, not over the song's data: each statement a
   command by its id with its arguments (so every guard, refusal and tip holds, and each new feature is scriptable the
   day its command exists), with variables, arithmetic, bounded loops and reads of the song (`song.tracks[2].name`).
   A script RUN from an empty machine ends in a state: a song or a genre written as a program. A run is one undo
   step. Its editor on DESIGN (UTILS) with RUN, the line that failed and why, and the commands to insert by name.
   Sandboxed: no JavaScript, only commands and reads. Off the audio thread: the microcode stays the real-time layer.
   Versioned and frozen at a release, as the microcode is. Later (not v1): handlers (`on beat`, `on note`, `on bar
   17`) run at frame rate, and scripts kept with a song and shared.
   Designs written in it too (Paul, 2026-12-11: "maybe we could embed that language in SPL"): an `effect`,
   `source`, `effect` on the picture or `wipe` block of formulas (`out = in * (1 + sine(RATE) * DEPTH)`, `out = (x xor
   y) + t`) compiled to DESIGN's graph, then to the microcode as a patch is; the graph shown on the board as if
   patched. This is also the EXPR node Pd has and DESIGN lacks.
   *(2026-12-11, spec 53: SPL v1, SCRIPT on DESIGN: commands, LET, REPEAT, IF, SAY, reads of the song, one undo step. Then
   the FORMULA node (EXPR): A, B and K1..K4 with + - * / and the nodes as functions, LOWPASS(A, HZ) and the rest, compiled
   to the nodes it spells (S88Micro.flatten), bit for bit as patched by hand. Next: a whole design as a block of
   formulas, and the picture's.)*
   *(2026-12-11, spec 54, Paul: "port as much of the system to it as possible ... porting gets easier and
   accessibility gets easier". SPL 2: lists, maps, functions, FOR, WHILE, libraries (ui/spl/, euclid first), a seeded
   random source. The order of the port: the headless scripts and three voices done; the demo songs next (EUCLID), then
   the designs and genres, the tests' set-ups, THE CONSOLE for every surface, then the composer.)*
   *(THE CONSOLE built, 2026-12-11: HI-RES's strip on the backtick, LO-RES's card, `tools/spl.js --repl`; spec 54 step 5.)*
   *(THE CONSOLE as composition, 2026-12-11: a phrase as a line (os/music/phrase.js: the pattern languages' way,
   intervals, a tracker's rows); a cursor heard where it lands, sel, hear, show, `=`, the moves (up, step, inv, rev,
   harm ...), what next as numbered links, the little roll with the line typed as ghosts; `fugue [2-4] [develop]` from a
   figure. Next: `osc` and `sound` as links heard as you land on them, phrases as values (`x = sel`), a line re-run
   live while the part loops, `fugue` callable from SPL; then the demo songs in SPL.)*

6. **THE RACKS: modular synths, EAST, WEST and the big 70s system** (Paul, 2026-12-11: "Could we build modular synths
   of the west coast, east coast, and emu styles?" "It'd be nice if they were visual with wires"). Built on the USER
   oscillator (a design run once a voice, its inputs the voice's pitch, gate and velocity). New block instructions
   where a chunk of 64 cannot do it from the ones there (each a loop over the samples inside, priced): band-limited
   saw, pulse and triangle (PolyBLEP) with hard sync and through-zero FM from an audio-rate input; the ladder filter
   (four one-poles, tanh in the feedback, per sample); the wavefolder (Fold.cpp's, oversampled); the low-pass gate
   (a vactrol's fast attack and slow, level-dependent fall on a filter and a VCA together); function generators that
   cycle or fire; sample and hold, slew, a quantiser to a scale, logic; drift (a slow random detune a voice). EAST: VCOs,
   the ladder, ADSRs, a step sequencer. WEST: the complex oscillator, the folder, the low-pass gate, function
   generators, the random source. The 70s system: the big rack's sample and hold, quantiser, sequencers and noise.
   Seen as a rack: each module a faceplate with its jacks and knobs, the cables drooping between jacks in colours,
   the jacks' lights showing the signal; the same graph as DESIGN's board, two views of one patch. Before them, from
   what Pd has and DESIGN lacks: notes and gates into a design, tables (wavetables, samples), per-sample logic and an
   EXPR node, buses between designs.
   *(2026-12-11, Paul: a rack is an SPL program. The order: the block instructions in the engine; each module an SPL
   function in a library (ui/spl/racks/east.spl, west.spl, big70s.spl) that adds its nodes, wires them, names its
   knobs and returns its jacks; `patch(a.out, b.in)` a cable (design.wire); a rack a script ending in a playable patch,
   one undo step; the rack view and DESIGN's board two drawings of the graph it built, a hand re-patch writable back as
   a script; the console reading the cables aloud. First: `patch`, and one EAST voice from the nodes there today.)*

### 1b. THE STUDIOS: the research cards [Paul, 2026-12-11]

Paul (2026-12-11): the STELLATE 88, in its fiction, taken up in 1990 by music research studios to simulate the
classic tape and electronic studios ("granular oscillators and tape simulators and so forth"; "you could make whole
studios that way! Plan on that"). Each studio is a card of tools, most of them built in DESIGN's microcode (so each is
also a design anyone can open), with a manual chapter on the techniques and their history. The real studios and people
are the inspiration and the manual's history, never named as having adopted the machine, and no piece is recreated.

1. **THE TAPE STUDIO** (after the Paris school of musique concrete): a varispeed keyboard that plays a recording
   transposed by speed (as the phonogene); a tape loop with several playback heads (as the morphophone); reverse; the
   splice on the AUDIO track (cuts and joins, the splice's angle a crossfade); generation loss, wow and flutter
   (from VINYL's and TAPE DELAY's code).
2. **THE OSCILLATOR STUDIO** (after the radio workshops of London and Milan): a bank of nine sine, square and noise
   oscillators tuned by hand; the wobbulator (a swept oscillator); ring modulators; an octave filter bank; the echo
   chamber and the plate.
3. **THE GRANULAR OSCILLATOR**: grains from a recording or a cube (size, density, position, spray, pitch), the first
   USER oscillator or a native one (granular synthesis ran in real time by 1986).

4. **THE GM CARD** (Paul, 2026-12-11: "include all the fluid synth instruments"): the FluidR3 General MIDI set (MIT
   licence, its notice kept with the card) as a ROM card of cubes, the 128 programs and the drum kit, each made a
   wave cube across key and velocity by the SoundFont import and RESAMPLE TO CUBE (not single cycles: the attacks are
   kept). In the fiction a 1991 card, the year General MIDI came. About 140 MB whole: resampled to the machine's rates,
   compressed, and fetched an instrument at a time when a song uses it. Each sample's source checked first.

### 1c. SYNTHESIS: the kinds still missing [Paul, 2026-12-11: "Yes all of those. Anything from the synclavier"]

The machine has subtractive (the band-limited library, SUPERSAW), FM (operators with feedback, the FM cube),
wavetable (TABLE, the cubes), phase distortion (PD), Karplus-Strong (PLUCK), samples, drums, the singer's tract and
a fixed ADDITIVE wave. Still to come, most as microcode designs once DESIGN 1.4 brings tables, notes into a design
and the USER oscillator; physical models, resynthesis and spectral need a native block first:

1. **Granular** (with the studios, 1b.3).
2. **Physical models past the pluck**: waveguide wind and bowed strings; a modal bank of resonators for bells, bars
   and mallets.
3. **Additive in full, and resynthesis**: partials each with its own envelope; a sample analysed into partials,
   resynthesised and morphed.
4. **Spectral**: a phase vocoder (freeze, stretch, blur), on an FFT stage of its own block size.
5. **Vector synthesis and wave sequencing**: four sources mixed by a joystick; a chain of waves in time.
6. **Linear arithmetic**: a sampled attack joined to a synthesised sustain (1987, in the fiction's years).
7. **Waveshaping**: Chebyshev polynomials and drawn transfer curves, past FOLD.
8. **FOF and VOSIM**: the research studios' formant methods, a second singer engine beside the tract.
9. **LPC**: speech by linear prediction, for WORDS.
10. **Scanned synthesis and chaotic oscillators**: a slowly moving string read as a wave; Lorenz and logistic maps.
11. **After the late-1970s and 1980s additive-FM workstations** (described by technique, never by name or look; Paul,
    2026-12-11: "even though most of our stuff is weird it's pretty simple"), kept small:
    - *Chorus by ratio*: one setting on OSC and FM: the voice doubled at a ratio (1.005 thickens; 2.01 or 3.17 rings
      like a bell).
    - *Release velocity and pressure*: two more modulation sources.
    - *FRAMES*: timbre frames as a cube's motion, not an engine: the cube's position driven by an envelope through its
      frames. Resynthesis into frames is RESAMPLE TO CUBE with a harmonic analysis.
    - Not made: partial timbres (four layers a voice with their own envelopes are what the operators already are).
      Sampling to disk and recording direct to disk the machine has (SAMPLE, the AUDIO track).
    - *Parked: NOTATION*, made only if a score will be read or taught from. If it is, a 1988 printout, not an
      engraver: read-only, one pattern; a staff a track, drums on a percussion staff; bars of one width, the notes on
      the pattern's 1/16 grid; quarters, eighths and sixteenths (beamed by the beat), ties for the rest, no tuplets;
      the key from the genre's chords; noteheads and flags in the ROM font's pixels; PRINT saves a PNG.

### 2. VSE-88: the picture programs [ROADMAP-DONE "three picture programs"; spec 43.18, 43.19]

Each program makes a source for a channel, layered and blended in the mixer like any other, and read by the channel's
notes. What it makes is counted against the VSE-88's memory.

1. **PAINT's photos**: an image imported and quantised to the palette with a dither, then retouched (brightness and
   contrast, posterise, the palette remapped, crop and scale). This is the last part of PAINT.
2. **MOTION, a vector animation program**: shapes (lines, polygons, ellipses, text, a PAINT picture as a sprite) on a
   stage; keyframes on a timeline in bars and beats; tweens (linear, the eases, the lanes' shapes); a shape moved along
   a drawn path, turning to follow it if asked. Notes can drive it: a key waits for a note, a velocity scales a move,
   a pitch picks a position.
3. **SOLID, a low-poly 3D program**: the primitives, a lathe, an extruded letter and Newell's teapot; flat and Gouraud
   shading in the palette, wireframe, a light or two and a camera; keys and tweens as MOTION has them. The mid-1980s TV
   look only, with no existing character or show reproduced.

The three share one stage and timeline (MOTION's), one way of reading notes, and the chip's budget (pixels and
polygons priced against the frame). Each is a page of VID on HI-RES, with LO-RES rows for parity.

### 3. The singer [ROADMAP-DONE 14's "Voices you design ...", items 4 and 5]

1. **THE CUBE as a tab beside THE THROAT** (THROAT | CUBE | SQUARE): the vowel cube drawn in the retro style with its
   three axes named, and where the singer is in it, moving as it sings.
2. **THE THROAT fits its panel**: today it runs off the top and leaves the rest of the box mostly empty. Scale and
   centre the tract to fill the box, with its labels inside.
3. **Another singer's cube**: a second recorded cube, so a voice can choose its recorded vowels (needs a recording;
   VocalSet has more singers).

### 4. VSE-88 leftovers [ROADMAP-DONE "After that: the VSE-88", the cable channel, font cartridges, text]

1. **Karaoke's live line and score**: the microphone and a pitch tracker against the singer's notes.
2. **RENDER KARAOKE**: a video file out, through WebCodecs.
3. **Text on a cue**: a cue sets a WORDS channel's text, so titles change bar by bar without a track of words (a cue
   can only CUT or WIPE today).
4. **Ad clips** for BLOCKS and the cable channel (the ads are stills today).
5. **A disk of faces** beside TYPE CARTRIDGE 1.
6. **BLOCKS' pager**: with exactly 6, 12 or 18 boxes, the last page holds only the tile that adds a box, and the pager
   can't show it.
7. **The new RIVER**, rewritten to tour the whole machine, with its karaoke video (Paul to judge; see ROADMAP-DONE).

### 5. Sounds [ROADMAP-DONE 2b.5]

- **Real dynamics for the other cubes** and more velocity-layered instruments. These need more recordings (VCSL's
  percussion was skipped for now).

### 6. The engine and the native app

- **Native input**: STELLATE88_Native has no audio input (SDL's playback alone), so the AUDIO track can't record there.

### 7. Code quality [ROADMAP-DONE 6]

1. **Needs and effects as data, continued**: name the next shared needs as they turn up, declare `writes` for the
   commands that return ops, and draw the command graph (tests/ui/commands.dot) from the declarations.
2. **LO-RES under the strict checker**, as the rest of the screen is (its loose baseline goes).
3. **The honest `any`s** tightened where the schema could fill them (Song's progs, fx, tables, mix; Morph.from as a
   point).

### 8. The manual [ROADMAP-DONE 11]

- A picture of each page beside its chapter.
- A page for the doomed effects (PING-PONG II, MAIL ECHO, WIDER, SPONSOR DUCK, LAUGH TRACK, VHS, AUTO-TALENT, SHOEBOX).

## Waiting on Paul

To look at, hear or decide. The work around each one goes ahead meanwhile.

- **To look at**: the broadcast workstation look (the type ROM, the looks, GRID, SWOOP, GLOBE, FLARE, LASER, the 372
  wipes) [ROADMAP-DONE "VSE-88: the 1988 broadcast workstation look"]; the manual's chapters (drafted from the code).
- **To hear**: the new voices (SCREAMER to AUTOTUNE), and any voice's CUBE REG; the choirs' drift on held notes.
- **To decide**:
  - The SSE4.1 floor for x86-64 builds (S88_SSE41, on: a 2008 Intel or 2011 AMD at the least).
  - HUBBARD LEAD's name (a real composer's).
  - The accessible surface's open questions: sound on focus by default, and a musician to show it to.
  - The new RIVER and its karaoke video.

## At release

- `tools/check.sh full` run before the first proper release (tagged v0.x).
- **The microcode locked**: the instruction set frozen and versioned, so a song plays the same forever.
- The licence checked again (GPLv3 for our code; the plugins, built with JUCE, carry AGPLv3's terms too).

## Parked: other front ends [ROADMAP-DONE 8, and the very end's 3 and 9]

- **Layers and surfaces** (spec 48): LO-RES's 54 copied choices moved into their commands, the palette into the core,
  the file pickers into the host, then each page's layout as data.
- **Languages** (Mozilla's Fluent) and **right to left**.
- **LO-RES**: pages that use the extra height when upright (PLAY's TONE leaves it empty); LO-RES's own DESIGN.
- **An accessible STELLATE 88**: its own surface, browser first, as planned in docs/ACCESSIBLE.md.
- **Modern skins**: flat, light and dark, chosen in SETUP, on section 8's layers.

## STELLATE, the home of all of it [Paul, 2026-12-11]

"I also added a new repo. That's the future. It runs at stellate.app." The repository is aboard-io/stellate.

- **Its releases**: STELLATE 1.0, the star map (branch `legacy` at 63edebaf, the archive at /old/, reached as an
  easter egg), and STELLATE 2.0, the music box (`main` at 19bb23a, service worker v342), each a tagged release. Tags
  and releases cannot be made from a cloud session: they wait on Paul, or a session that may.
- **This branch is the new STELLATE**: pushed to aboard-io/stellate as `daw` (from the working branch, 2026-12-11), to
  become its `main` when Paul says.
- **EmuVST's `main`** (the C64 plugin this repository began as) is aboard-io/stellate's branch `emuvst`: a plugin to be
  released through stellate in time.
- **stellate.app, in time**: the DAW in the browser; the desktop and mobile apps to download, signed; a plugin
  installer that installs several plugins at once, and each plugin on its own; the documentation and guidance (the
  manual, the courses); a link to the Discord.

## Deferred [ROADMAP-DONE 12, 13]

- **Open source and stellate.app**: STELLATE 88 as a branch of the Stellate project with tagged releases, the C64
  plugin (EmuVST) in a repository of its own, README, LICENSE, CONTRIBUTING, the site on Cloudflare. Approved for when
  its turn comes.
- **A family of plugins and a downloader**: STELLATE 88, ISD-88, DSP-88, MXA-88, VOICE and the SEQUENCER as separate
  targets from one tree; Stellate Update, unsigned; macOS and Windows first, then Linux, then iOS and Android as LO-RES.

## Last [ROADMAP-DONE "Last", 10 and 10b]

1. **A visual pass**: every effect gets a playful picture that moves with its intensity (VINYL spinning, TAPE's reels,
   DELAY's repeats bouncing away); amounts become sliders or knobs, and choices become pictures.
2. **Icons, by hand**: a study of small-icon principles (docs/ICONS.md), an icon editor whose hand-drawn overrides win
   over the code-drawn icons, and the app's own icons in every platform's format.

## After that: plugins people make and share [ROADMAP-DONE "After Last"]

A plugin travels as a PNG and is data or our own verified microcode, never arbitrary code: a fixed cycle budget, a
verifier at load, the engine owning the output, the file treated as hostile until checked, and shown before it runs.
